import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createHandler } from '../api/rpc.js';

const env={GAS_WEB_APP_URL:'https://script.google.com/macros/s/TEST_DEPLOYMENT/exec',API_SHARED_SECRET:'test-only-secret-012345678901234567890123456789'};
function request(body={action:'products',args:['test-token']},options={}){return {method:'POST',headers:{host:'shop.example','content-type':'application/json',origin:'https://shop.example'},body,...options};}
async function invoke(handler,req=request()){
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=JSON.parse(v);}};
  await handler(req,res);return res;
}
test('proxy signs the exact payload, follows Google redirects and never returns shared secret',async()=>{
  let calls=0;
  const handler=createHandler({env,fetchImpl:async(url,options)=>{
    calls++;assert.equal(url,env.GAS_WEB_APP_URL);assert.equal(options.redirect,'follow');
    const signed=JSON.parse(options.body),expected=createHmac('sha256',env.API_SHARED_SECRET).update(`${signed.timestamp}.${signed.nonce}.${signed.payload}`).digest('hex');
    assert.equal(signed.signature,expected);assert.deepEqual(JSON.parse(signed.payload),{action:'products',args:['test-token']});
    return new Response(JSON.stringify({ok:true,data:[{id:'p1',price:12}]}));
  }});
  const res=await invoke(handler);assert.equal(res.statusCode,200);assert.equal(calls,1);assert.equal(res.headers['Cache-Control'],'no-store');assert(!JSON.stringify(res.body).includes(env.API_SHARED_SECRET));
});
test('Thai product names and image payload use ASCII wire HMAC while Unicode round-trips exactly',async()=>{
  const product={name:'สินค้าทดสอบ ภาษาไทย 🛒',image:'data:image/jpeg;base64,'+'AA+/'.repeat(11000),price:'10',cost:'5',stock:'1'};
  const body={action:'saveProduct',args:['fixture-token',product]};
  const handler=createHandler({env,fetchImpl:async(_url,options)=>{
    const request=JSON.parse(options.body);assert([...request.payload].every(c=>c.charCodeAt(0)<128));assert.deepEqual(JSON.parse(request.payload),body);
    // Simulate an Apps Script default charset that cannot encode Thai.
    const actual=createHmac('sha256',env.API_SHARED_SECRET).update(`${request.timestamp}.${request.nonce}.${request.payload}`,'latin1').digest('hex');assert.equal(request.signature,actual);
    return new Response(JSON.stringify({ok:true,data:[]}));
  }});
  const res=await invoke(handler,request(body));assert.equal(res.statusCode,200);
});
test('proxy rejects methods, foreign origins, invalid content type and non-allowlisted calls before contacting GAS',async()=>{
  const handler=createHandler({env,fetchImpl:()=>{throw Error('must not call');}});
  assert.equal((await invoke(handler,request(undefined,{method:'GET'}))).statusCode,405);
  assert.equal((await invoke(handler,request(undefined,{headers:{host:'shop.example','content-type':'application/json',origin:'https://evil.example'}}))).statusCode,403);
  assert.equal((await invoke(handler,request(undefined,{headers:{host:'shop.example','content-type':'text/plain'}}))).statusCode,415);
  for(const action of ['setup','setOwnerPin','setOwnerPin_','migrateDatabase','migrateDatabase_','auth_','__proto__','constructor'])assert.equal((await invoke(handler,request({action,args:[]}))).statusCode,400);
  assert.equal((await invoke(handler,request({action:'login',args:['owner','old-password']}))).statusCode,400);
  assert.equal((await invoke(handler,request('{bad JSON'))).statusCode,400);
  assert.equal((await invoke(handler,request('x'.repeat(300000)))).statusCode,413);
});
test('proxy refuses arbitrary backend URLs or missing secrets',async()=>{
  for(const change of [{API_SHARED_SECRET:''},{GAS_WEB_APP_URL:'https://evil.example/exec'},{GAS_WEB_APP_URL:'http://script.google.com/macros/s/test/exec'}]){
    const res=await invoke(createHandler({env:{...env,...change}}));assert.equal(res.statusCode,503);
  }
});
test('proxy handles Apps Script login HTML, gateway secret mismatch and API validation errors',async()=>{
  for(const [body,status,code] of [
    ['<html>Google sign in</html>',502,'UPSTREAM_FORMAT'],
    [JSON.stringify({ok:false,error:{code:'GATEWAY_UNAUTHORIZED',message:'invalid signature'}}),502,'GATEWAY_SIGNATURE_REJECTED'],
    [JSON.stringify({ok:false,error:{code:'GATEWAY_NOT_CONFIGURED',message:'missing secret'}}),502,'GAS_SECRET_NOT_CONFIGURED'],
    [JSON.stringify({ok:false,error:{code:'API_ERROR',message:'stock changed'}}),400,'API_ERROR'],
    [JSON.stringify({unexpected:true}),502,'UPSTREAM_FORMAT']
  ]){const res=await invoke(createHandler({env,fetchImpl:async()=>new Response(body)}));assert.equal(res.statusCode,status);assert.equal(res.body.error.code,code);}
});
test('proxy timeouts and transport failures never auto-retry a sale',async()=>{
  for(const name of ['TimeoutError','TypeError']){
    let calls=0;const handler=createHandler({env,fetchImpl:async()=>{calls++;throw Object.assign(Error('private upstream details'),{name});}});
    const res=await invoke(handler,request({action:'checkout',args:['token',{id:'same-bill-id'}]}));assert.equal(calls,1);assert.equal(res.statusCode,name==='TimeoutError'?504:502);assert(!JSON.stringify(res.body).includes('private upstream details'));
  }
});
test('PIN-only login identifies an Apps Script deployment that still expects the old login arguments',async()=>{
  const handler=createHandler({env,fetchImpl:async()=>new Response(JSON.stringify({ok:false,error:{code:'BAD_REQUEST',message:'old API'}}))});
  const res=await invoke(handler,request({action:'login',args:['0246']}));assert.equal(res.statusCode,502);assert.equal(res.body.error.code,'BACKEND_UPDATE_REQUIRED');assert(!JSON.stringify(res.body).includes('0246'));
});
test('production origin override is exact, and successful logout normalizes undefined data to null',async()=>{
  const handler=createHandler({env:{...env,APP_ORIGIN:'https://custom.example'},fetchImpl:async()=>new Response('{"ok":true}')});
  assert.equal((await invoke(handler)).statusCode,403);
  const res=await invoke(handler,request({action:'logout',args:['token']},{headers:{host:'custom.example','content-type':'application/json',origin:'https://custom.example'}}));assert.equal(res.body.data,null);
});
