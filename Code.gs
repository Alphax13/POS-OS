const HEAD = {
  Products: ['id','barcode','name','price','cost','stock','active','unit','category','image','packSize','packPrice','lowStock','updated'],
  Sales: ['id','date','seller','method','total','cash','change','items_json','status','request_hash'],
  Users: ['username','salt','hash','role','auth_type'], Sessions: ['token','username','role','expires'],
  PriceHistory: ['id','date','productId','actor','oldPrice','newPrice','oldPackPrice','newPackPrice'],
  UnknownBarcodes: ['id','date','barcode','seller','status']
};
function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('DB');
  if (!id) throw Error('กรุณาตั้งค่าฐานข้อมูลก่อนใช้งาน');
  return SpreadsheetApp.openById(id);
}
function sheet_(n) { const s=db_().getSheetByName(n); if(!s) throw Error('กรุณารัน migrateDatabase ก่อนอัปเดตระบบ'); return s; }
function rows_(n) { return sheet_(n).getDataRange().getValues().slice(1); }
function withLock_(fn) { const l=LockService.getScriptLock(); l.waitLock(20000); try{return fn();}finally{l.releaseLock();} }
// Visible admin entry points require an authenticated active identity matching the executor.
// Anonymous execute-as-owner web requests cannot pass this check; doPost never exposes these actions.
function assertAdminExecution_() {
  const active=Session.getActiveUser().getEmail(),effective=Session.getEffectiveUser().getEmail();
  if(!active||!effective||active!==effective)throw Error('กรุณารันฟังก์ชันนี้จาก Apps Script editor ด้วยบัญชีเจ้าของสคริปต์');
}
function migrateDatabase() {assertAdminExecution_();return migrateDatabase_();}
function setOwnerPin() {assertAdminExecution_();return setOwnerPin_();}
// Private helpers remain unavailable to google.script.run and the editor Run dropdown.
function migrateDatabase_() { return withLock_(()=>migrate_()); }
function migrate_() {
  const ss=db_();
  for(const [n,h] of Object.entries(HEAD)) {
    const s=ss.getSheetByName(n)||ss.insertSheet(n), width=s.getLastColumn();
    const existing=s.getLastRow()?s.getRange(1,1,1,width).getValues()[0]:[];
    if(existing.some((v,i)=>v!==h[i])) throw Error('หัวตารางไม่ตรง: '+n+' กรุณาตรวจสอบก่อนย้ายข้อมูล');
    if(s.getMaxColumns()<h.length)s.insertColumnsAfter(s.getMaxColumns(),h.length-s.getMaxColumns());
    if(existing.length<h.length)s.getRange(1,existing.length+1,1,h.length-existing.length).setValues([h.slice(existing.length)]);
    s.setFrozenRows(1);
  }
  sheet_('Products').getRange('B:B').setNumberFormat('@');
  sheet_('UnknownBarcodes').getRange('C:C').setNumberFormat('@');
  invalidate_();
  return 'ย้ายโครงสร้างเป็น V1.2 สำเร็จ โดยเก็บข้อมูลเดิมทั้งหมด';
}
function setup() {
  return withLock_(()=>{
    const p=PropertiesService.getScriptProperties(),ss=SpreadsheetApp.getActiveSpreadsheet();
    if(p.getProperty('DB'))throw Error('ตั้งค่าแล้ว ให้รัน migrateDatabase สำหรับ V1.2');
    if(!ss)throw Error('เปิด Apps Script จาก Google Sheets');
    const pin=pin_(p.getProperty('INITIAL_OWNER_PIN'));
    p.setProperty('DB',ss.getId()); migrate_();
    if(!rows_('Users').some(x=>x[0]==='owner'))addUser_('owner',pin,'owner');
    p.deleteProperty('INITIAL_OWNER_PIN');
    return 'ตั้งค่าสำเร็จ เข้าสู่ระบบด้วย PIN ที่ตั้งไว้';
  });
}
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }
function doGet() { return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('SMART SHOP POS V1.2').addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover'); }
// Vercel -> Apps Script only. No arbitrary function dispatch and no credentials in URLs.
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function gatewayError_(code,message){const e=Error(message);e.gatewayCode=code;return e;}
function verifyGateway_(e){
  const secret=PropertiesService.getScriptProperties().getProperty('API_SHARED_SECRET');
  if(!secret||secret.length<32)throw gatewayError_('GATEWAY_NOT_CONFIGURED','ยังไม่ได้ตั้งค่าการเชื่อมต่อ API');
  const raw=e&&e.postData&&e.postData.contents;
  if(typeof raw!=='string'||raw.length>600000)throw gatewayError_('BAD_REQUEST','คำขอไม่ถูกต้อง');
  let request;try{request=JSON.parse(raw);}catch(_){throw gatewayError_('BAD_REQUEST','รูปแบบ JSON ไม่ถูกต้อง');}
  if(!request||typeof request.payload!=='string'||request.payload.length>300000||!Number.isSafeInteger(request.timestamp)||Math.abs(Date.now()-request.timestamp)>300000||typeof request.nonce!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(request.nonce)||typeof request.signature!=='string'||!/^[a-f0-9]{64}$/.test(request.signature))throw gatewayError_('GATEWAY_UNAUTHORIZED','คำขอไม่ผ่านการตรวจสอบ');
  const message=request.timestamp+'.'+request.nonce+'.'+request.payload;
  const expected=Utilities.computeHmacSha256Signature(message,secret).map(x=>('0'+(x&255).toString(16)).slice(-2)).join('');
  let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^request.signature.charCodeAt(i);
  if(diff)throw gatewayError_('GATEWAY_UNAUTHORIZED','คำขอไม่ผ่านการตรวจสอบ');
  withLock_(()=>{const cache=CacheService.getScriptCache(),key='api-nonce:'+request.nonce;if(cache.get(key))throw gatewayError_('GATEWAY_UNAUTHORIZED','คำขอนี้ถูกส่งแล้ว');cache.put(key,'1',600);});
  try{return JSON.parse(request.payload);}catch(_){throw gatewayError_('BAD_REQUEST','ข้อมูลคำขอไม่ถูกต้อง');}
}
function doPost(e){
  try{
    const request=verifyGateway_(e);
    const actions={login:[login,1],logout:[logout,1],products:[products,1],lookupProduct:[lookupProduct,2],saveProduct:[saveProduct,2],saveProducts:[saveProducts,2],setProductBarcode:[setProductBarcode,3],createSeller:[createSeller,3],setSellerPin:[setSellerPin,3],checkout:[checkout,2],cancelCheckout:[cancelCheckout,2],report:[report,1],reportUnknown:[reportUnknown,2],unknownBarcodes:[unknownBarcodes,1]};
    if(!request||!Object.prototype.hasOwnProperty.call(actions,request.action)||!Array.isArray(request.args)||request.args.length!==actions[request.action][1])throw gatewayError_('BAD_REQUEST','คำสั่ง API ไม่ถูกต้อง');
    const data=actions[request.action][0].apply(null,request.args);
    return json_({ok:true,data:data===undefined?null:data});
  }catch(error){return json_({ok:false,error:{code:error.gatewayCode||'API_ERROR',message:String(error.message||'ไม่สามารถดำเนินการได้')}});}
}
function hash_(s,p) {return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s+':'+p).map(x=>('0'+(x&255).toString(16)).slice(-2)).join('');}
function safe_(v) {return String(v==null?'':v).trim().replace(/^[=+\-@]/,"'$&");}
function text_(v,max) {const s=String(v==null?'':v).trim();if(s.length>max)throw Error('ข้อความยาวเกินกำหนด');return s;}
function barcode_(v) {if(v!=null&&typeof v!=='string')throw Error('บาร์โค้ดต้องเป็นข้อความ');return text_(v,256);}
function num_(v,integer) {const n=Number(v);if(v===''||v==null||!Number.isFinite(n)||n<0||(integer&&!Number.isSafeInteger(n)))throw Error('ข้อมูลตัวเลขไม่ถูกต้อง');return n;}
function cents_(n){const v=Math.round(num_(n)*100);if(!Number.isSafeInteger(v))throw Error('จำนวนเงินมากเกินกำหนด');return v;}
function pin_(value) {if(typeof value!=='string'||!/^\d{4}$/.test(value))throw Error('PIN ต้องเป็นตัวเลข 4 หลัก เช่น มีศูนย์นำหน้าได้');return value;}
function pinUser_(users,pin,exclude) {return users.find((x,i)=>i!==exclude&&x[4]==='pin'&&x[2]===hash_(x[1],pin));}
function addUser_(u,p,r) {
  const pin=pin_(p);if(pinUser_(rows_('Users'),pin,-1))throw Error('PIN นี้ถูกใช้งานแล้ว กรุณาใช้ PIN อื่น');
  const salt=Utilities.getUuid();sheet_('Users').appendRow([u,salt,hash_(salt,pin),r,'pin']);
}
function revokeUserSessions_(username) {
  const sessions=rows_('Sessions');for(let i=sessions.length-1;i>=0;i--)if(sessions[i][1]===username)sheet_('Sessions').deleteRow(i+2);
}
function assignPin_(users,index,pin) {
  pin_(pin);if(pinUser_(users,pin,index))throw Error('PIN นี้ถูกใช้งานแล้ว กรุณาใช้ PIN อื่น');
  const u=users[index],salt=Utilities.getUuid();
  // Revoke before changing the credential so a failed revocation never leaves an old session active.
  revokeUserSessions_(u[0]);sheet_('Users').getRange(index+2,1,1,5).setValues([[u[0],salt,hash_(salt,pin),u[3],'pin']]);
}
// Editor-only bootstrap/recovery. PIN is read from a private Script Property, never logged.
function setOwnerPin_() {
  return withLock_(()=>{
    const props=PropertiesService.getScriptProperties(),pin=pin_(props.getProperty('INITIAL_OWNER_PIN'));
    migrate_();const users=rows_('Users'),index=users.findIndex(x=>x[0]==='owner'&&x[3]==='owner');
    if(index<0)throw Error('ไม่พบบัญชี owner กรุณาตรวจ Users ก่อนตั้ง PIN');
    assignPin_(users,index,pin);props.deleteProperty('INITIAL_OWNER_PIN');props.deleteProperty('PIN_LOGIN_GUARD');
    return 'ตั้ง PIN เจ้าของร้านสำเร็จ โดยเก็บข้อมูลร้านและบัญชีเดิมไว้';
  });
}
function login(pin) {
  return withLock_(()=>{
    const props=PropertiesService.getScriptProperties(),now=Date.now(),raw=props.getProperty('PIN_LOGIN_GUARD');
    let guard=raw?JSON.parse(raw):{attempts:0,windowUntil:now+900000,lockedUntil:0};
    if(guard.lockedUntil>now)throw Error('กรอก PIN ผิดครบ 5 ครั้ง กรุณารอ 15 นาทีแล้วลองใหม่');
    if(guard.windowUntil<=now)guard={attempts:0,windowUntil:now+900000,lockedUntil:0};
    const users=rows_('Users');
    if(sheet_('Users').getRange(1,5).getValues()[0][0]!=='auth_type')throw Error('กรุณารัน migrateDatabase และตั้ง PIN เจ้าของร้านก่อนใช้งาน');
    const a=typeof pin==='string'&&/^\d{4}$/.test(pin)?pinUser_(users,pin,-1):null;
    if(!a||!['owner','seller'].includes(a[3])){
      guard.attempts++;if(guard.attempts>=5)guard.lockedUntil=now+900000;
      props.setProperty('PIN_LOGIN_GUARD',JSON.stringify(guard));
      throw Error(guard.lockedUntil?'กรอก PIN ผิดครบ 5 ครั้ง กรุณารอ 15 นาทีแล้วลองใหม่':'PIN ไม่ถูกต้อง หรือบัญชียังไม่ได้ตั้ง PIN');
    }
    // Valid logins do not reset failed attempts: a known seller PIN cannot bypass shop-wide throttling.
    const token=Utilities.getUuid()+Utilities.getUuid();
    sheet_('Sessions').appendRow([token,a[0],a[3],now+8*3600000]);return {token,role:a[3],user:a[0]};
  });
}
function auth_(t,owner) {
  if(typeof t!=='string'||!t)throw Error('กรุณาเข้าสู่ระบบ');
  const a=rows_('Sessions').find(x=>x[0]===t&&Number(x[3])>Date.now());
  if(!a||!['owner','seller'].includes(a[2])||(owner&&a[2]!=='owner'))throw Error('ไม่มีสิทธิ์หรือเซสชันหมดอายุ');
  const u=rows_('Users').find(x=>x[0]===a[1]);
  if(!u||u[3]!==a[2])throw Error('บัญชีถูกเปลี่ยนสิทธิ์ กรุณาเข้าสู่ระบบใหม่');return a;
}
function logout(t) {auth_(t);return withLock_(()=>{const s=sheet_('Sessions'),a=rows_('Sessions');for(let i=a.length-1;i>=0;i--)if(a[i][0]===t)s.deleteRow(i+2);});}
function createSeller(t,u,p) {
  auth_(t,true);u=text_(u,30);pin_(p);if(!/^[a-zA-Z0-9_]{3,30}$/.test(u))throw Error('ชื่อบัญชีต้องเป็นภาษาอังกฤษ 3–30 ตัว');
  return withLock_(()=>{auth_(t,true);if(rows_('Users').some(x=>x[0]===u))throw Error('บัญชีซ้ำ');addUser_(u,p,'seller');return true;});
}
function setSellerPin(t,u,pin) {
  auth_(t,true);u=text_(u,30);pin_(pin);
  return withLock_(()=>{auth_(t,true);const users=rows_('Users'),index=users.findIndex(x=>x[0]===u&&x[3]==='seller');
    if(index<0)throw Error('ไม่พบบัญชีคนขายนี้');assignPin_(users,index,pin);return true;
  });
}
function invalidate_() {PropertiesService.getScriptProperties().setProperty('PRODUCT_VERSION',Utilities.getUuid());}
function productObjects_() {
  const v=PropertiesService.getScriptProperties().getProperty('PRODUCT_VERSION')||'initial',key='products:'+v,c=CacheService.getScriptCache();
  const hit=c.get(key);if(hit)return JSON.parse(hit);
  const result=rows_('Products').map(x=>({id:String(x[0]),barcode:String(x[1]),name:String(x[2]),price:Number(x[3]),cost:Number(x[4]),stock:Number(x[5]),active:String(x[6]).toLowerCase()==='true',unit:String(x[7]||'ชิ้น'),category:String(x[8]||'ทั่วไป'),image:String(x[9]||''),packSize:Number(x[10])||1,packPrice:x[11]===''||x[11]==null?Number(x[3]):Number(x[11]),lowStock:Number(x[12])||0,updated:String(x[13]||'')}));
  const data=JSON.stringify(result);if(Utilities.newBlob(data).getBytes().length<95000)c.put(key,data,120);return result;
}
function publicProduct_(p,owner) {const {cost,...publicFields}=p;return owner?p:publicFields;}
function products(t) {const a=auth_(t);return withLock_(()=>{recover_();return productObjects_().filter(p=>a[2]==='owner'||p.active).map(p=>publicProduct_(p,a[2]==='owner'));});}
function lookupProduct(t,barcode) {const a=auth_(t),b=barcode_(barcode);return withLock_(()=>{recover_();const p=productObjects_().find(p=>p.active&&p.barcode===b&&b);return p?publicProduct_(p,a[2]==='owner'):null;});}
function saveProduct(t,p) {
  auth_(t,true);return withLock_(()=>{
    auth_(t,true);recover_();if(!p||typeof p!=='object')throw Error('ข้อมูลสินค้าไม่ถูกต้อง');
    const a=rows_('Products'),i=a.findIndex(x=>String(x[0])===p.id),b=barcode_(p.barcode),name=text_(p.name,200);
    if(!name)throw Error('กรุณาระบุชื่อสินค้า');
    if(i>=0&&p.expectedStock!=null&&(Number(a[i][5])!==Number(p.expectedStock)||String(a[i][13]||'')!==String(p.expectedUpdated||'')))throw Error('สินค้าเปลี่ยนระหว่างแก้ไข กรุณาโหลดข้อมูลใหม่ก่อนบันทึก');
    if(b&&a.some((x,j)=>j!==i&&String(x[1])===b))throw Error('บาร์โค้ดซ้ำ');
    const price=cents_(p.price)/100,cost=cents_(p.cost)/100,stock=num_(p.stock,true),packSize=num_(p.packSize==null?1:p.packSize,true),packPrice=cents_(p.packPrice==null?price:p.packPrice)/100,lowStock=num_(p.lowStock==null?0:p.lowStock,true);
    if(packSize<1)throw Error('จำนวนต่อแพ็กต้องมากกว่าศูนย์');
    const image=text_(p.image,70000);if(image&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)&&!/^https:\/\/[^\s]+$/.test(image))throw Error('รูปภาพต้องเป็น HTTPS หรือรูปที่อัปโหลด');
    // Sheets cells have a 50,000 character limit. Client compresses uploads below this bound.
    if(image.length>45000)throw Error('รูปภาพใหญ่เกินไป กรุณาลดขนาด');
    const id=i<0?Utilities.getUuid():String(a[i][0]),v=[id,safe_(b),safe_(name),price,cost,stock,p.active!==false,safe_(text_(p.unit||'ชิ้น',40)),safe_(text_(p.category||'ทั่วไป',80)),image,packSize,packPrice,lowStock,new Date().toISOString()];
    if(i>=0&&(Number(a[i][3])!==price||Number(a[i][11]||a[i][3])!==packPrice))sheet_('PriceHistory').appendRow([Utilities.getUuid(),new Date(),id,safe_(auth_(t,true)[1]),Number(a[i][3]),price,Number(a[i][11]||a[i][3]),packPrice]);
    invalidate_();if(i<0)sheet_('Products').appendRow(v);else sheet_('Products').getRange(i+2,1,1,v.length).setValues([v]);
    if(b){const reports=rows_('UnknownBarcodes');for(let j=0;j<reports.length;j++)if(String(reports[j][2])===b&&reports[j][4]==='open')sheet_('UnknownBarcodes').getRange(j+2,5).setValue('resolved');}
    invalidate_();return productObjects_();
  });
}
function reportUnknown(t,barcode) {
  const a=auth_(t),b=barcode_(barcode);if(!b)throw Error('กรุณาระบุบาร์โค้ด');
  return withLock_(()=>{if(!rows_('UnknownBarcodes').some(x=>String(x[2])===b&&x[3]===a[1]&&x[4]==='open'))sheet_('UnknownBarcodes').appendRow([Utilities.getUuid(),new Date(),safe_(b),safe_(a[1]),'open']);return true;});
}
// Create a catalog in one Sheets write. Stable client IDs make retries safe after a lost response.
function saveProducts(t,items) {
  auth_(t,true);return withLock_(()=>{
    auth_(t,true);recover_();
    if(!Array.isArray(items)||!items.length||items.length>50)throw gatewayError_('VALIDATION_ERROR','เพิ่มสินค้าได้ครั้งละ 1–50 รายการ');
    const existing=rows_('Products'),byId=new Map(existing.map(x=>[String(x[0]),x])),barcodes=new Map(existing.filter(x=>String(x[1])).map(x=>[String(x[1]),String(x[0])])),seen=new Set(),values=[];
    try{for(const p of items){
      if(!p||typeof p.id!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(p.id)||seen.has(p.id))throw Error('รหัสรายการสินค้าไม่ถูกต้อง กรุณาเปิดรายการอีกครั้ง');
      seen.add(p.id);const name=text_(p.name,200),barcode=barcode_(p.barcode),price=cents_(p.price)/100,stock=num_(p.stock,true),cost=cents_(p.cost==null?0:p.cost)/100;
      if(!name)throw Error('กรุณากรอกชื่อสินค้าให้ครบ');
      if(byId.has(p.id)){
        const old=byId.get(p.id);if(safe_(old[2])!==safe_(name)||safe_(old[1])!==safe_(barcode))throw Error('รายการนี้ถูกบันทึกแล้ว กรุณาตรวจรายการสินค้า');
        continue; // Never overwrite stock/price on a retried batch, including sales made since creation.
      }
      if(barcode&&barcodes.has(barcode))throw Error('บาร์โค้ดซ้ำ: '+barcode);
      if(barcode)barcodes.set(barcode,p.id);
      values.push([p.id,safe_(barcode),safe_(name),price,cost,stock,true,safe_(text_(p.unit||'ชิ้น',40)),safe_(text_(p.category||'ทั่วไป',80)),'',1,price,0,new Date().toISOString()]);
    }}catch(error){throw gatewayError_('VALIDATION_ERROR',String(error.message||'ข้อมูลสินค้าไม่ถูกต้อง'));}
    if(values.length){invalidate_();const sheet=sheet_('Products');sheet.getRange(sheet.getLastRow()+1,1,values.length,HEAD.Products.length).setValues(values);SpreadsheetApp.flush();invalidate_();}
    return {savedIds:items.map(p=>p.id)};
  });
}
function setProductBarcode(t,id,barcode) {
  auth_(t,true);id=text_(id,80);const b=barcode_(barcode);if(!b)throw Error('กรุณาสแกนหรือกรอกบาร์โค้ด');
  return withLock_(()=>{
    auth_(t,true);recover_();const products=rows_('Products'),i=products.findIndex(x=>String(x[0])===id);
    if(i<0)throw Error('ไม่พบสินค้า');if(products.some((x,j)=>j!==i&&String(x[1])===b))throw Error('บาร์โค้ดนี้อยู่กับสินค้าอื่นแล้ว');
    if(String(products[i][1])===b)return {id,barcode:b,updated:String(products[i][13]||'')};
    const updated=new Date().toISOString();invalidate_();
    // Update the version first; existing edit forms cannot overwrite a newly assigned barcode.
    sheet_('Products').getRange(i+2,14).setValue(updated);sheet_('Products').getRange(i+2,2).setValue(safe_(b));invalidate_();
    return {id,barcode:b,updated};
  });
}
function unknownBarcodes(t) {auth_(t,true);return rows_('UnknownBarcodes').filter(x=>x[4]==='open').map(x=>({id:String(x[0]),barcode:String(x[2]),seller:String(x[3]),date:new Date(x[1]).toISOString()}));}
// Durable write-ahead journal: all stock writers/readers share the script lock.
// Absolute target stocks make replay safe after timeout/crash, including a partially applied sale.
function recover_() {
  const sales=rows_('Sales');for(let i=0;i<sales.length;i++)if(sales[i][8]==='pending'){
    const items=JSON.parse(sales[i][7]),ps=rows_('Products');
    for(const it of items){const row=ps.findIndex(x=>String(x[0])===it.id);if(row<0)throw Error('กู้คืนบิลไม่สำเร็จ: ไม่พบสินค้า กรุณาติดต่อเจ้าของร้าน');sheet_('Products').getRange(row+2,6).setValue(it.after);}
    SpreadsheetApp.flush();invalidate_();sheet_('Sales').getRange(i+2,9).setValue('committed');SpreadsheetApp.flush();
  }
}
function checkout(t,o) {
  auth_(t);return withLock_(()=>{
    const a=auth_(t);recover_();
    if(!o||!/^[a-zA-Z0-9-]{16,80}$/.test(o.id))throw Error('เลขบิลผิด');
    if(!Array.isArray(o.items)||!o.items.length||o.items.length>200||!['cash','transfer'].includes(o.method))throw Error('ข้อมูลบิลผิด');
    const fingerprint=hash_('',JSON.stringify({items:o.items,method:o.method,cash:o.cash}));
    const old=rows_('Sales').find(x=>x[0]===o.id);
    if(old){if(old[8]==='cancelled')throw Error('บิลนี้ถูกยกเลิกแล้ว กรุณาสร้างบิลใหม่');if(old[2]!==a[1]||(old[9]&&old[9]!==fingerprint))throw Error('เลขบิลซ้ำกับรายการอื่น');return {id:old[0],total:Number(old[4]),change:Number(old[6])};}
    const ps=rows_('Products'),items=[],seen=new Set();let sum=0;
    for(const it of o.items){
      const i=ps.findIndex(x=>String(x[0])===it.id),q=num_(it.qty,true),mode=it.mode||'retail',key=it.id+':'+mode;
      if(i<0||seen.has(key)||q<1||!['retail','pack'].includes(mode)||String(ps[i][6]).toLowerCase()!=='true')throw Error('สินค้าไม่ถูกต้อง');
      seen.add(key);const x=ps[i],size=mode==='pack'?num_(x[10]||1,true):1,units=q*size;
      const price=mode==='pack'?(x[11]===''||x[11]==null?Number(x[3]):Number(x[11])):Number(x[3]);
      if(cents_(price)!==cents_(it.price))throw Error('ราคาเปลี่ยน กรุณารีเฟรชสินค้าแล้วตรวจบิลใหม่');
      const prior=items.filter(y=>y.id===it.id).reduce((s,y)=>s+y.units,0),before=num_(x[5],true);
      if(!Number.isSafeInteger(units)||before<prior+units)throw Error('สต๊อกไม่พอ: '+x[2]);
      sum+=cents_(price)*q;if(!Number.isSafeInteger(sum))throw Error('ยอดขายมากเกินกำหนด');
      items.push({id:it.id,name:String(x[2]),qty:q,units,mode,price,cost:num_(x[4])*size,before,after:before-prior-units});
    }
    // Multiple retail/pack lines for one product must replay the same final target.
    for(const it of items)it.after=it.before-items.filter(y=>y.id===it.id).reduce((s,y)=>s+y.units,0);
    const received=o.method==='cash'?cents_(o.cash):sum;if(received<sum)throw Error('เงินไม่พอ');
    const change=(received-sum)/100;
    if(JSON.stringify(items).length>45000)throw Error('รายการในบิลมากเกินไป กรุณาแบ่งบิล');
    sheet_('Sales').appendRow([o.id,new Date(),a[1],o.method,sum/100,received/100,change,JSON.stringify(items),'pending',fingerprint]);
    SpreadsheetApp.flush();recover_();return {id:o.id,total:sum/100,change};
  });
}
function report(t) {
  auth_(t,true);return withLock_(()=>{recover_();const tz=db_().getSpreadsheetTimeZone(),day=Utilities.formatDate(new Date(),tz,'yyyy-MM-dd');
    const r=rows_('Sales').filter(x=>x[8]!=='pending'&&x[8]!=='cancelled'&&x[1] instanceof Date&&Utilities.formatDate(x[1],tz,'yyyy-MM-dd')===day);
    return {count:r.length,total:r.reduce((s,x)=>s+Number(x[4]),0),cash:r.filter(x=>x[3]==='cash').reduce((s,x)=>s+Number(x[4]),0),transfer:r.filter(x=>x[3]==='transfer').reduce((s,x)=>s+Number(x[4]),0),profit:r.reduce((s,x)=>s+JSON.parse(x[7]).reduce((z,i)=>z+(i.price-i.cost)*i.qty,0),0)};
  });
}

// Cancel under the same lock as checkout. A tombstone prevents a delayed request
// from recording a sale after the user has already cancelled an uncertain retry.
function cancelCheckout(t,id) {
  auth_(t);if(!/^[a-zA-Z0-9-]{16,80}$/.test(id))throw Error('เลขบิลผิด');
  return withLock_(()=>{
    const a=auth_(t);recover_();const old=rows_('Sales').find(x=>x[0]===id);
    if(old){if(old[2]!==a[1])throw Error('ไม่มีสิทธิ์จัดการบิลนี้');
      if(old[8]==='cancelled')return {cancelled:true};
      return {receipt:{id:old[0],total:Number(old[4]),change:Number(old[6])}};
    }
    sheet_('Sales').appendRow([id,new Date(),a[1],'',0,0,0,'[]','cancelled','']);SpreadsheetApp.flush();return {cancelled:true};
  });
}
