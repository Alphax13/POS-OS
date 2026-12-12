const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{createHmac,randomUUID}=require('node:crypto');
const secret='test-only-gateway-secret-01234567890123456789',cache=new Map();let configured=secret,calls=[];
const context=vm.createContext({console,Date,JSON,Math,Number,String,Array,Object,Error,RegExp,
  PropertiesService:{getScriptProperties:()=>({getProperty:()=>configured})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:text=>({text,setMimeType(){return this;}})},
  Utilities:{computeHmacSha256Signature:(message,key)=>[...createHmac('sha256',key).update(message).digest()]}
});
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../Code.gs'),'utf8'),context);
// Keep the real gateway/signature checks; isolate database logic, tested in backend.test.cjs.
context.login=(...args)=>(calls.push(['login',...args]),{token:'fixture-token',role:'seller',user:'seller'});
context.products=(token)=>{calls.push(['products',token]);if(token!=='fixture-token')throw Error('session expired');return [{id:'p1',price:15}];};
function signed(action='products',args=['fixture-token'],extra={}){
  const request={timestamp:Date.now(),nonce:randomUUID(),payload:JSON.stringify({action,args}),...extra};
  request.signature=createHmac('sha256',secret).update(`${request.timestamp}.${request.nonce}.${request.payload}`).digest('hex');return request;
}
function post(request){return JSON.parse(context.doPost({postData:{contents:typeof request==='string'?request:JSON.stringify(request)}}).text);}
test('signed gateway dispatches allowlisted actions only, preserving session checks',()=>{
  assert.equal(post(signed()).ok,true);assert.equal(post(signed('login',['0246'])).data.user,'seller');
  const bad=post(signed('products',['invalid-token']));assert.equal(bad.error.code,'API_ERROR');assert.equal(bad.error.message,'session expired');
  for(const action of ['setup','setOwnerPin','setOwnerPin_','migrateDatabase','migrateDatabase_','constructor','__proto__'])assert.equal(post(signed(action,[])).error.code,'BAD_REQUEST');
});
test('signature tampering, expired timestamps, missing signature and replay do not dispatch',()=>{
  const before=calls.length,r=signed();r.payload=JSON.stringify({action:'login',args:['owner','changed']});assert.equal(post(r).error.code,'GATEWAY_UNAUTHORIZED');
  assert.equal(post(signed('products',['fixture-token'],{timestamp:Date.now()-301000})).error.code,'GATEWAY_UNAUTHORIZED');
  const noSignature=signed();delete noSignature.signature;assert.equal(post(noSignature).error.code,'GATEWAY_UNAUTHORIZED');assert.equal(calls.length,before);
  const once=signed();assert.equal(post(once).ok,true);assert.equal(post(once).error.code,'GATEWAY_UNAUTHORIZED');
});
test('gateway rejects malformed bodies and missing configuration without secret details',()=>{
  assert.equal(post('{bad').error.code,'BAD_REQUEST');assert.equal(post('null').error.code,'GATEWAY_UNAUTHORIZED');
  configured='';const result=post(signed());assert.equal(result.error.code,'GATEWAY_NOT_CONFIGURED');assert(!JSON.stringify(result).includes(secret));configured=secret;
});
