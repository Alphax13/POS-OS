import { createHmac, randomUUID } from 'node:crypto';

const ACTIONS = Object.freeze({ login:1, logout:1, products:1, lookupProduct:2, saveProduct:2, saveProducts:2, setProductBarcode:3, createSeller:3, setSellerPin:3, checkout:2, cancelCheckout:2, report:1, reportUnknown:2, unknownBarcodes:1 });
const MAX_REQUEST = 256 * 1024, MAX_RESPONSE = 3_800_000;
function send(res,status,body) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(body));
}
function fail(res,status,code,message){return send(res,status,{ok:false,error:{code,message}});}
async function readBody(req){
  let value=req.body;
  if(value===undefined){
    const chunks=[];let size=0;
    for await(const chunk of req){size+=Buffer.byteLength(chunk);if(size>MAX_REQUEST)throw Object.assign(Error(),{status:413});chunks.push(chunk);}
    value=Buffer.concat(chunks.map(c=>Buffer.from(c))).toString('utf8');
  }
  if(Buffer.isBuffer(value))value=value.toString('utf8');
  const raw=typeof value==='string'?value:JSON.stringify(value);
  if(!raw||Buffer.byteLength(raw)>MAX_REQUEST)throw Object.assign(Error(),{status:413});
  return typeof value==='string'?JSON.parse(value):value;
}

// Injection is used only by automated tests; the deployed handler reads server env.
export function createHandler({env=process.env,fetchImpl=globalThis.fetch,timeoutMs=50000}={}){
  return async function handler(req,res){
    if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(res,405,'METHOD_NOT_ALLOWED','ใช้ POST สำหรับ API นี้');}
    const contentType=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
    if(contentType!=='application/json')return fail(res,415,'UNSUPPORTED_MEDIA_TYPE','คำขอต้องเป็น JSON');
    const origin=req.headers.origin;
    if(origin){
      const local=/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'');
      const expected=env.APP_ORIGIN||`${local?'http':'https'}://${req.headers.host}`;
      if(origin!==expected)return fail(res,403,'ORIGIN_DENIED','ไม่อนุญาตให้เรียก API จากเว็บไซต์นี้');
    }
    let body;try{body=await readBody(req);}catch(e){return fail(res,e.status||400,'INVALID_BODY',e.status===413?'ข้อมูลในคำขอมากเกินกำหนด':'รูปแบบ JSON ไม่ถูกต้อง');}
    if(!body||!Object.hasOwn(ACTIONS,body.action)||!Array.isArray(body.args)||body.args.length!==ACTIONS[body.action])return fail(res,400,'INVALID_ACTION','คำสั่งหรือจำนวนพารามิเตอร์ไม่ถูกต้อง');
    const url=env.GAS_WEB_APP_URL,secret=env.API_SHARED_SECRET;
    if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url||'')||typeof secret!=='string'||secret.length<32)return fail(res,503,'NOT_CONFIGURED','กรุณาตั้งค่า GAS_WEB_APP_URL และ API_SHARED_SECRET บน Vercel');
    // Sign an ASCII-only JSON string. Apps Script's default string HMAC encoding
    // can differ for non-ASCII input; JSON.parse restores Thai and surrogate pairs unchanged.
    const payload=JSON.stringify({action:body.action,args:body.args}).replace(/[\u0080-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    if(payload.length>300000)return fail(res,413,'PAYLOAD_TOO_LARGE','ข้อมูลในคำขอมากเกินกำหนด กรุณาลดขนาดข้อมูลหรือแบ่งรายการ');
    const timestamp=Date.now(),nonce=randomUUID();
    const signature=createHmac('sha256',secret).update(`${timestamp}.${nonce}.${payload}`).digest('hex');
    try{
      const upstream=await fetchImpl(url,{method:'POST',headers:{'Content-Type':'application/json'},redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({payload,timestamp,nonce,signature})});
      if(!upstream.ok)return fail(res,502,'UPSTREAM_HTTP','Google Apps Script ไม่พร้อมใช้งาน กรุณาตรวจ Deployment และสิทธิ์เข้าถึง');
      const text=await upstream.text();
      if(Buffer.byteLength(text)>MAX_RESPONSE)return fail(res,502,'RESPONSE_TOO_LARGE','รายการสินค้ามีข้อมูลหรือรูปภาพมากเกินไป กรุณาลดขนาดข้อมูล');
      let result;try{result=JSON.parse(text);}catch(_){return fail(res,502,'UPSTREAM_FORMAT','Backend ไม่ได้ตอบเป็น JSON กรุณาอัปเดต Apps Script doPost และตั้ง Web App ให้เข้าถึงได้');}
      if(!result||typeof result.ok!=='boolean')return fail(res,502,'UPSTREAM_FORMAT','รูปแบบการตอบกลับของ Backend ไม่ถูกต้อง');
      if(!result.ok){
        const code=String(result.error?.code||'API_ERROR');
        // Configuration/authentication of the gateway is not a user-session failure.
        if(code==='GATEWAY_NOT_CONFIGURED')return fail(res,502,'GAS_SECRET_NOT_CONFIGURED','Apps Script ยังไม่มี Script Property ชื่อ API_SHARED_SECRET หรือค่าสั้นกว่า 32 ตัว กรุณาตั้งใน Project Settings → Script Properties ให้ตรงกับ Vercel');
        if(code==='GATEWAY_UNAUTHORIZED')return fail(res,502,'GATEWAY_SIGNATURE_REJECTED','Apps Script ปฏิเสธลายเซ็นคำขอ กรุณาตรวจ API_SHARED_SECRET ทั้งสองฝั่งให้ตรงกัน และตรวจว่า GAS_WEB_APP_URL ชี้ Deployment ที่ถูกต้อง');
        if(code==='BAD_REQUEST'&&body.action==='login')return fail(res,502,'BACKEND_UPDATE_REQUIRED','กรุณาอัปเดต Code.gs และ Apps Script Deployment เป็นรุ่น PIN 4 หลักก่อนเข้าสู่ระบบ');
        if(code==='BAD_REQUEST'&&['saveProducts','setProductBarcode'].includes(body.action))return fail(res,502,'BACKEND_UPDATE_REQUIRED','กรุณาอัปเดต Code.gs และ Deploy เวอร์ชันใหม่ก่อนใช้เพิ่มหลายรายการหรือผูกบาร์โค้ด ข้อมูลเดิมยังอยู่ครบ');
        if(code==='VALIDATION_ERROR')return fail(res,400,'VALIDATION_ERROR',String(result.error?.message||'ข้อมูลไม่ถูกต้อง').slice(0,1000));
        return fail(res,400,'API_ERROR',String(result.error?.message||'Backend ปฏิเสธคำขอ').slice(0,1000));
      }
      return send(res,200,{ok:true,data:result.data??null});
    }catch(e){
      if(['TimeoutError','AbortError'].includes(e.name))return fail(res,504,'UPSTREAM_TIMEOUT','Backend ตอบช้า หากบันทึกบิลอยู่ให้ลองยืนยันบิลเดิมซ้ำ');
      return fail(res,502,'UPSTREAM_UNREACHABLE','เชื่อมต่อ Google Apps Script ไม่สำเร็จ หากบันทึกบิลอยู่ให้ลองยืนยันบิลเดิมซ้ำ');
    }
  };
}
export default createHandler();
