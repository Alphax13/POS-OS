'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const path=require('node:path'),root=path.resolve(__dirname,'..');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
for(const f of ['Code.gs','App.html','Scanner.html']){let src=fs.readFileSync(path.join(root,f),'utf8').replace(/^\uFEFF/,'');if(f.endsWith('.html'))src=src.replace(/^<script>\s*/,'').replace(/\s*<\/script>\s*$/,'');new vm.Script(src,{filename:f});}console.log('PASS JavaScript syntax: backend + frontend + scanner');
const sheets={},props=new Map([['DB','test-db']]),cache=new Map();let failStock=0,locked=false;
class Sheet{
  constructor(data=[]){this.data=structuredClone(data);}
  getLastRow(){return this.data.length;}getLastColumn(){return Math.max(0,...this.data.map(r=>r.length));}getMaxColumns(){return 26;}insertColumnsAfter(){}setFrozenRows(){}
  getDataRange(){return {getValues:()=>structuredClone(this.data)};}
  getRange(row,col,n=1,m=1){if(typeof row==='string')return {setNumberFormat:()=>{}};return {
    getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>this.data[row-1+i]?.[col-1+j]??'')),
    setValues:v=>{v.forEach((r,i)=>r.forEach((val,j)=>{this.data[row-1+i]??=[];this.data[row-1+i][col-1+j]=val;}));},
    setValue:v=>{if(this===sheets.Products&&col===6&&failStock>0){if(--failStock===0)throw Error('simulated Sheets write failure');}this.data[row-1]??=[];this.data[row-1][col-1]=v;}
  };}
  appendRow(row){this.data.push(structuredClone(row));}deleteRow(i){this.data.splice(i-1,1);}
}
const ss={getSheetByName:n=>sheets[n],insertSheet:n=>(sheets[n]=new Sheet()),getId:()=> 'test-db',getSpreadsheetTimeZone:()=> 'Asia/Bangkok'};
const ctx=vm.createContext({console,Date,JSON,Map,Set,Error,Number,String,Array,Object,RegExp,Math,
  SpreadsheetApp:{openById:()=>ss,getActiveSpreadsheet:()=>ss,flush(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  LockService:{getScriptLock:()=>({waitLock(){assert.equal(locked,false);locked=true;},releaseLock(){locked=false;}})},
  Utilities:{getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],newBlob:s=>({getBytes:()=>Buffer.from(s)}),formatDate:d=>d.toISOString().slice(0,10)}
});
vm.runInContext(fs.readFileSync(path.join(root,'Code.gs'),'utf8'),ctx);
const oldHeaders={Products:['id','barcode','name','price','cost','stock','active'],Sales:['id','date','seller','method','total','cash','change','items_json'],Users:['username','salt','hash','role'],Sessions:['token','username','role','expires']};
for(const [n,h] of Object.entries(oldHeaders))sheets[n]=new Sheet([h]);
sheets.Users.appendRow(['legacy_seller','legacy-salt',ctx.hash_('legacy-salt','old-test-password'),'seller']);
sheets.Products.appendRow(['p1','0012345678905','น้ำดื่ม',12,5,30,true]);
sheets.Products.appendRow(['p2','0002','ขนม',20,7,10,true]);
sheets.Sales.appendRow(['legacy-sale-id-0001',new Date(),'seller','cash',12,20,8,JSON.stringify([{price:12,cost:5,qty:1}])]);
test('migration retains original rows, columns and sales; can run twice',()=>{const original=structuredClone(sheets.Products.data);ctx.migrateDatabase_();const snapshot=JSON.stringify(Object.fromEntries(Object.entries(sheets).map(([k,v])=>[k,v.data])));ctx.migrateDatabase_();assert.equal(JSON.stringify(Object.fromEntries(Object.entries(sheets).map(([k,v])=>[k,v.data]))),snapshot);assert.deepEqual(sheets.Products.data[1],original[1]);assert.equal(sheets.Sales.data.length,2);});
ctx.addUser_('owner','0137','owner');ctx.addUser_('seller','0246','seller');
const owner=ctx.login('0137'),seller=ctx.login('0246');
test('PIN-only login preserves leading zero, returns correct identity/role and stores only salted hash',()=>{assert.equal(owner.user,'owner');assert.equal(owner.role,'owner');assert.equal(seller.user,'seller');const row=sheets.Users.data.find(x=>x[0]==='owner');assert.equal(row[4],'pin');assert.equal(row[2].length,64);assert.notEqual(row[2],'0137');for(const pin of [1234,'123','12345','abcd',' 0137'])assert.throws(()=>ctx.pin_(pin));});
test('authentication rejects invalid/expired sessions',()=>{assert.throws(()=>ctx.products('bad'));sheets.Sessions.appendRow(['expired','seller','seller',1]);assert.throws(()=>ctx.products('expired'));});
test('seller never receives cost or profit in products/lookup',()=>{const list=ctx.products(seller.token);assert.equal(list[0].barcode,'0012345678905');assert(!('cost' in list[0]));assert(!('cost' in ctx.lookupProduct(seller.token,'0012345678905')));assert.throws(()=>ctx.report(seller.token));assert.throws(()=>ctx.saveProduct(seller.token,{}));assert.throws(()=>ctx.unknownBarcodes(seller.token));assert.throws(()=>ctx.createSeller(seller.token,'other','password'));});
let p=ctx.products(owner.token)[0];
test('save validates duplicate barcode, numeric barcode, stock and image URL',()=>{assert.throws(()=>ctx.saveProduct(owner.token,{...p,id:'',barcode:p.barcode}));assert.throws(()=>ctx.saveProduct(owner.token,{...p,barcode:123}));assert.throws(()=>ctx.saveProduct(owner.token,{...p,stock:-1}));assert.throws(()=>ctx.saveProduct(owner.token,{...p,image:'javascript:alert(1)'}));});
test('cache invalidation, pack fields and price audit',()=>{ctx.products(seller.token);ctx.saveProduct(owner.token,{...p,price:15,packSize:6,packPrice:80,lowStock:3});assert.equal(ctx.lookupProduct(seller.token,p.barcode).price,15);assert.equal(sheets.PriceHistory.data.length,2);p=ctx.products(owner.token)[0];});
test('stale owner form cannot overwrite stock changed after editing began',()=>{assert.throws(()=>ctx.saveProduct(owner.token,{...p,expectedStock:p.stock+1,expectedUpdated:p.updated}));});
test('unknown barcode reports deduplicate, preserve leading zeros',()=>{ctx.reportUnknown(seller.token,'000009');ctx.reportUnknown(seller.token,'000009');assert.equal(ctx.unknownBarcodes(owner.token).length,1);assert.equal(ctx.unknownBarcodes(owner.token)[0].barcode,'000009');});
const makeOrder=(items,extra={})=>({id:crypto.randomUUID(),items,method:'cash',cash:200,...extra});
test('price check has no sales or stock effects',()=>{const n=sheets.Sales.data.length,stock=sheets.Products.data[1][5];ctx.lookupProduct(seller.token,p.barcode);assert.equal(sheets.Sales.data.length,n);assert.equal(sheets.Products.data[1][5],stock);});
test('checkout rejects stale prices, insufficient stock and duplicate lines',()=>{assert.throws(()=>ctx.checkout(seller.token,makeOrder([{id:'p1',qty:1,price:12}])));assert.throws(()=>ctx.checkout(seller.token,makeOrder([{id:'p1',qty:99,price:15}])));assert.throws(()=>ctx.checkout(seller.token,makeOrder([{id:'p1',qty:1,price:15},{id:'p1',qty:1,price:15}])));});
const paid=makeOrder([{id:'p1',qty:1,price:15},{id:'p1',qty:2,price:80,mode:'pack'}]);
test('retail + pack checkout decrements unit stock, calculates change and retries once',()=>{const before=sheets.Products.data[1][5],n=sheets.Sales.data.length;const r=ctx.checkout(seller.token,paid);assert.equal(r.total,175);assert.equal(r.change,25);assert.equal(sheets.Products.data[1][5],before-13);ctx.checkout(seller.token,paid);assert.equal(sheets.Sales.data.length,n+1);assert.equal(sheets.Products.data[1][5],before-13);assert.throws(()=>ctx.checkout(seller.token,{...paid,cash:999}));assert.throws(()=>ctx.checkout(owner.token,paid));});
const crashOrder=makeOrder([{id:'p1',qty:1,price:15},{id:'p2',qty:1,price:20}]);
test('partial stock write recovers from journal without double decrement',()=>{const before1=sheets.Products.data[1][5],before2=sheets.Products.data[2][5];failStock=2;assert.throws(()=>ctx.checkout(seller.token,crashOrder),/simulated/);assert.equal(sheets.Sales.data.at(-1)[8],'pending');ctx.checkout(seller.token,crashOrder);assert.equal(sheets.Products.data[1][5],before1-1);assert.equal(sheets.Products.data[2][5],before2-1);assert.equal(sheets.Sales.data.at(-1)[8],'committed');});
test('cancelled uncertain request cannot later create a sale',()=>{const o=makeOrder([{id:'p2',qty:1,price:20}]);assert(ctx.cancelCheckout(seller.token,o.id).cancelled);assert.throws(()=>ctx.checkout(seller.token,o),/ยกเลิก/);assert(ctx.cancelCheckout(seller.token,paid.id).receipt);});
test('deactivated products hidden from seller and cannot be sold',()=>{const item=ctx.products(owner.token).find(p=>p.id==='p2');ctx.saveProduct(owner.token,{...item,active:false});assert(!ctx.products(seller.token).some(p=>p.id==='p2'));assert.equal(ctx.lookupProduct(seller.token,'0002'),null);assert.throws(()=>ctx.checkout(seller.token,makeOrder([{id:'p2',qty:1,price:20}])));});
test('formula injection escaped, role revocation checked, logout invalidates session',()=>{for(const value of ['=1+1','+SUM(A1)','-1','@SUM(A1)'])assert.equal(ctx.safe_(value)[0],"'");const row=sheets.Users.data.find(x=>x[0]==='seller');row[3]='owner';assert.throws(()=>ctx.products(seller.token));row[3]='seller';ctx.logout(seller.token);assert.throws(()=>ctx.products(seller.token));});
test('legacy reports remain compatible and exclude cancelled bills',()=>{const report=ctx.report(owner.token);assert.equal(report.count,3);assert.equal(report.total,222);});
test('owner creates unique seller PINs, duplicate PINs and usernames are rejected',()=>{assert.throws(()=>ctx.createSeller(owner.token,'new_seller','0137'));assert.throws(()=>ctx.createSeller(owner.token,'new_seller','0246'));assert.throws(()=>ctx.createSeller(owner.token,'seller','0042'));ctx.createSeller(owner.token,'new_seller','0042');assert.equal(ctx.login('0042').user,'new_seller');});
test('legacy user stays intact until owner assigns a PIN; old password no longer logs in',()=>{const row=sheets.Users.data.find(x=>x[0]==='legacy_seller');assert.equal(row[2],ctx.hash_('legacy-salt','old-test-password'));assert.throws(()=>ctx.login('old-test-password'));ctx.setSellerPin(owner.token,'legacy_seller','0473');assert.equal(ctx.login('0473').user,'legacy_seller');assert.equal(sheets.Users.data.find(x=>x[0]==='legacy_seller')[3],'seller');});
test('only owner resets seller PIN; reset revokes old sessions and rejects owner PIN collisions',()=>{const old=ctx.login('0042');assert.throws(()=>ctx.setSellerPin(old.token,'seller','0778'));assert.throws(()=>ctx.setSellerPin(owner.token,'new_seller','0137'));ctx.setSellerPin(owner.token,'new_seller','0778');assert.throws(()=>ctx.products(old.token));assert.throws(()=>ctx.login('0042'));assert.equal(ctx.login('0778').user,'new_seller');assert.throws(()=>ctx.setSellerPin(owner.token,'owner','0998'));});
test('editor-only owner PIN recovery preserves data, clears bootstrap property and revokes old session',()=>{const n=sheets.Users.data.length,stock=sheets.Products.data[1][5];props.set('INITIAL_OWNER_PIN','0379');ctx.setOwnerPin_();assert.equal(props.has('INITIAL_OWNER_PIN'),false);assert.equal(sheets.Users.data.length,n);assert.equal(sheets.Products.data[1][5],stock);assert.throws(()=>ctx.products(owner.token));assert.equal(ctx.login('0379').role,'owner');});
test('five failed PINs lock shop logins for 15 minutes, valid PIN and cache eviction cannot reset guard',()=>{props.delete('PIN_LOGIN_GUARD');for(let i=0;i<4;i++)assert.throws(()=>ctx.login('9999'));ctx.login('0246');assert.equal(JSON.parse(props.get('PIN_LOGIN_GUARD')).attempts,4);assert.throws(()=>ctx.login('9999'));cache.clear();assert.throws(()=>ctx.login('0246'),/15/);const guard=JSON.parse(props.get('PIN_LOGIN_GUARD'));assert(guard.lockedUntil>Date.now()+890000);props.set('PIN_LOGIN_GUARD',JSON.stringify({...guard,lockedUntil:Date.now()-1,windowUntil:Date.now()-1}));assert.equal(ctx.login('0246').user,'seller');});
console.log(`\n${count} backend tests passed. Test fixtures are isolated in memory; no Google Sheets connection.`);
