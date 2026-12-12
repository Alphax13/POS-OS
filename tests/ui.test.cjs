'use strict';
// Isolated UI/RPC fixtures are injected only by this test runner, never by production files.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const modules=process.env.QA_NODE_MODULES;if(!modules)throw Error('Set QA_NODE_MODULES to the test-only node_modules directory');
const {chromium}=require(path.join(modules,'playwright')),bwip=require(path.join(modules,'bwip-js'));
const root=path.resolve(__dirname,'..'),out=path.join(os.tmpdir(),'smartshop-qa-evidence');fs.mkdirSync(out,{recursive:true});
let server;
(async()=>{
  const {build}=await import('../scripts/build.mjs'),{createHandler}=await import('../api/rpc.js');
  const output=await build(),state={calls:[],receipts:{},failOnce:false};
  const products=[{id:'p1',barcode:'0012345678905',name:'น้ำดื่ม',price:15,stock:30,active:true,unit:'ขวด',category:'เครื่องดื่ม',image:'',packSize:6,packPrice:80,lowStock:5},{id:'p2',barcode:'0002',name:'<img src=x onerror=alert(1)>',price:20,stock:4,active:true,unit:'ชิ้น',category:'ทั่วไป',image:'',packSize:1,packPrice:20,lowStock:5}];
  const handler=createHandler({env:{GAS_WEB_APP_URL:'https://script.google.com/macros/s/TEST_UI/exec',API_SHARED_SECRET:'test-only-ui-secret-012345678901234567890'},fetchImpl:async(_url,options)=>{
    const {action:method,args}=JSON.parse(JSON.parse(options.body).payload);state.calls.push({method,args});let data;
    if(method==='login'){assert.equal(args.length,1);if(!['0137','0246'].includes(args[0]))return new Response(JSON.stringify({ok:false,error:{code:'API_ERROR',message:'PIN ไม่ถูกต้อง'}}));data={user:args[0]==='0137'?'owner':'seller',role:args[0]==='0137'?'owner':'seller',token:'test-only-session'};}
    else if(method==='products')data=products;
    else if(method==='lookupProduct')data=products.find(p=>p.barcode===args[1])||null;
    else if(method==='checkout'){const o=args[1];data=state.receipts[o.id]||{id:o.id,total:o.items.reduce((s,i)=>s+i.qty*i.price,0),change:0};state.receipts[o.id]=data;if(state.failOnce){state.failOnce=false;throw Error('simulated response lost');}}
    else if(method==='cancelCheckout')data=state.receipts[args[1]]?{receipt:state.receipts[args[1]]}:{cancelled:true};
    else if(method==='report')data={count:1,total:15,cash:15,transfer:0,profit:5};
    else data=true;
    return new Response(JSON.stringify({ok:true,data}));
  }});
  const headers=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8')).headers[0].headers;
  server=http.createServer((req,res)=>{
    for(const h of headers)res.setHeader(h.key,h.value);
    if(req.url==='/api/rpc')return handler(req,res);
    const file=req.url==='/'?'index.html':req.url.slice(1);
    if(file!=='index.html'&&!/^assets\/[a-z]+\.(js|css)$/.test(file)){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(path.join(output,file)));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);assert.equal(await page.locator('#user').count(),0);await page.locator('#pin').fill('9999');await page.locator('#loginBtn').click();await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('PIN ไม่ถูกต้อง'));assert.equal(await page.locator('#pin').inputValue(),'');await page.locator('#pin').fill('0246');await page.locator('#loginBtn').click();await page.locator('#app').waitFor({state:'visible'});console.log('PASS PIN-only login: incorrect PIN handled, leading zero preserved, no username/password field');
  assert.equal(await page.locator('#addProduct').isVisible(),false);await page.locator('[data-page="check"]').click();await page.locator('#priceCode').fill('0012345678905');await page.locator('#priceForm button').click();await page.locator('#priceResult .big').waitFor();assert.match(await page.locator('#priceResult').innerText(),/15\.00/);assert.equal(await page.locator('#priceResult button').count(),0);assert.equal(await page.evaluate(()=>cart.size),0);console.log('PASS seller price check: large price, no cart or stock mutation');
  await page.locator('#priceCode').fill('0002');await page.locator('#priceForm button').click();await page.waitForFunction(()=>document.querySelector('#priceResult h3')?.textContent.startsWith('<img'));assert.equal(await page.locator('#priceResult h3 img').count(),0);console.log('PASS untrusted product names rendered as text (XSS)');
  await page.locator('[data-page="sell"]').click();await page.locator('.product').filter({hasText:'น้ำดื่ม'}).click();assert.equal(await page.locator('#total').textContent(),'15.00');await page.locator('#cash').fill('20');assert.equal(await page.locator('#change').textContent(),'5.00');await page.screenshot({path:path.join(out,'desktop.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>PosTransport.mode),'vercel');
  await page.locator('#pay').click();await page.locator('#confirmation').waitFor({state:'visible'});state.failOnce=true;await page.locator('#confirmPay').click();await page.waitForFunction(()=>document.querySelector('#checkoutStatus').textContent.includes('ยืนยันบิลเดิม'));const savedId=await page.evaluate(()=>order.id);await page.locator('#confirmPay').click();await page.locator('#confirmation').waitFor({state:'hidden'});const calls=state.calls.filter(c=>c.method==='checkout');assert.equal(calls.length,2);assert.equal(calls[0].args[1].id,savedId);assert.equal(calls[1].args[1].id,savedId);assert.equal(await page.evaluate(()=>cart.size),0);console.log('PASS Vercel HTTP transport: sale confirmation + response lost + retry preserves exact bill ID');
  await page.setViewportSize({width:390,height:844});await page.locator('[data-page="check"]').click();await page.screenshot({path:path.join(out,'mobile.png'),fullPage:true});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#priceScan').click();await page.locator('#scanner').waitFor({state:'visible'});await page.locator('#scanManual').fill('0012345678905');await page.locator('#scanManualForm button').click();await page.locator('#scannerResult .big').waitFor();assert.equal(await page.locator('#autoLabel').isVisible(),false);assert.equal(await page.locator('#scannerResult button').count(),0);await page.screenshot({path:path.join(out,'scanner-mobile.png'),fullPage:true});assert(await page.evaluate(()=>document.querySelector('#scanner').scrollWidth<=innerWidth));console.log('PASS mobile 390px: navigation, full-screen scanner, manual input and price mode separation');
  // Real decoder and actual generated barcode pixels; no decoder mock.
  await page.waitForFunction(()=>typeof Html5Qrcode!=='undefined');
  for(const [bcid,text] of [['ean13','5901234123457'],['ean8','96385074'],['upca','012345678905'],['upce','01234565'],['code128','SHOP128'],['code39','SHOP39'],['qrcode','SMART-SHOP-QR']]){
    const image=await bwip.toBuffer({bcid,text,scale:3,height:18,includetext:false,padding:20,backgroundcolor:'FFFFFF'}),file=path.join(out,bcid+'.png');fs.writeFileSync(file,image);
    await page.locator('#scanImage').setInputFiles(file);await page.waitForFunction(()=>!document.querySelector('#startCamera').disabled);const result=await page.locator('#scannerStatus').innerText();assert.match(result,/อ่านภาพสำเร็จ/,bcid+': '+result);const decoded=await page.evaluate(()=>scanner.lastCode);assert(decoded.length>0);console.log('PASS actual html5-qrcode image decoding '+bcid+' -> '+decoded);
  }
  await page.locator('#closeScanner').click();assert.equal(await page.evaluate(()=>scanner.running),false);
  await page.locator('[data-page="more"]').click();await page.locator('#out').click();await page.locator('#login').waitFor({state:'visible'});await page.screenshot({path:path.join(out,'pin-login-mobile.png'),fullPage:true});await page.locator('#pin').fill('0137');await page.locator('#loginBtn').click();await page.locator('#app').waitFor({state:'visible'});await page.locator('[data-page="more"]').click();await page.locator('#sellerAction').selectOption('setSellerPin');await page.locator('#su').fill('legacy_seller');await page.locator('#sp').fill('0473');await page.locator('#spConfirm').fill('0473');await page.locator('#create').click();await page.waitForFunction(()=>document.querySelector('#su').value==='');const reset=state.calls.find(c=>c.method==='setSellerPin');assert.equal(reset.args[1],'legacy_seller');assert.equal(reset.args[2],'0473');assert.equal(await page.locator('#sp').inputValue(),'');console.log('PASS owner can assign PIN to existing seller; PIN fields clear after submit');
  assert.deepEqual(errors,[]);console.log('PASS browser runtime: no uncaught JavaScript errors');console.log('Evidence: '+out);
  await browser.close();server.close();
})().catch(e=>{console.error(e);server?.close();process.exit(1);});
