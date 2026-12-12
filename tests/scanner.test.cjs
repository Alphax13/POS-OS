'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const elements=new Map();function node(){return {textContent:'',disabled:false,srcObject:null,classList:{toggle(){},add(){},remove(){}},pause(){},play:async()=>{}};}
const doc={getElementById:id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id);},permissionsPolicy:{allowsFeature:()=>true}};
let time=10000,queued=[],mediaResolve,stopped=0,received=[];
const track={stop(){stopped++;},getCapabilities:()=>({torch:true}),applyConstraints:async()=>{}};const stream={getTracks:()=>[track],getVideoTracks:()=>[track]};
const formats=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','qr_code'];
class Detector{static async getSupportedFormats(){return formats;}async detect(){return [];}}
const win={isSecureContext:true,BarcodeDetector:Detector};win.self=win.top=win;
const ctx=vm.createContext({window:win,BarcodeDetector:Detector,document:doc,navigator:{userAgent:'test',mediaDevices:{getUserMedia:()=>new Promise(r=>mediaResolve=r)},permissions:{query:async()=>({state:'prompt'})}},Date:{now:()=>time},setTimeout:fn=>(queued.push(fn),queued.length),clearTimeout(){},console});
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../Scanner.html'),'utf8').replace(/^\uFEFF/,'').replace(/^<script>\s*/,'').replace(/\s*<\/script>\s*$/,'' )+'\nglobalThis.Scanner=MobileScanner;',ctx);
(async()=>{
 const scanner=new ctx.Scanner(async code=>received.push(code));
 await scanner.accept('0012');time+=100;await scanner.accept('0012');assert.equal(received.length,1);time+=100;await scanner.accept('0012');assert.equal(received.length,1);time+=1700;await scanner.accept('0012');assert.equal(received.length,2);await scanner.accept('0012','manual');assert.equal(received.length,3);console.log('PASS held barcode suppressed, removal interval and explicit manual re-entry accepted');
 const start=scanner.start();for(let i=0;i<10&&!mediaResolve;i++)await Promise.resolve();assert(mediaResolve);await scanner.stop();mediaResolve(stream);await start;assert.equal(stopped,1);assert.equal(scanner.running,false);assert.equal(scanner.stream,null);console.log('PASS closing during camera permission request stops late-arriving stream');
 ctx.navigator.mediaDevices.getUserMedia=async()=>stream;await scanner.start();assert.equal(scanner.running,true);assert.equal(doc.getElementById('torch').disabled,false);await scanner.toggleTorch();assert.equal(scanner.torchOn,true);await scanner.stop();assert.equal(scanner.torchOn,false);assert.equal(stopped,2);console.log('PASS camera lifecycle, torch and stream cleanup');
 doc.permissionsPolicy.allowsFeature=()=>false;await scanner.start();assert.equal(scanner.running,false);assert.match(scanner.lastError,/PolicyBlocked/);console.log('PASS iframe policy denial is diagnosed without claiming camera is open');
 scanner.cameraError('NotAllowedError: Permission denied');assert.match(scanner.lastError,/NotAllowedError/);assert.match(doc.getElementById('scannerStatus').textContent,/ปฏิเสธ/);console.log('PASS library string errors map to Thai permission guidance');
 assert.equal(await scanner.detector() instanceof Detector,true);Detector.getSupportedFormats=async()=>['qr_code'];assert.equal(await scanner.detector(),null);console.log('PASS incomplete native format support selects library fallback');
 Detector.getSupportedFormats=async()=>formats;doc.permissionsPolicy.allowsFeature=()=>true;mediaResolve=null;ctx.navigator.mediaDevices.getUserMedia=()=>new Promise(r=>mediaResolve=r);const waiting=scanner.start();for(let i=0;i<10&&!mediaResolve;i++)await Promise.resolve();assert(mediaResolve);scanner.makeQr=()=>({scanFile:async()=> 'FILE-WITH-PROMPT-PENDING',clear(){}});await scanner.file({size:100});assert.equal(received.at(-1),'FILE-WITH-PROMPT-PENDING');mediaResolve(stream);await waiting;assert.equal(scanner.stream,null);console.log('PASS image fallback works while camera permission request is still unanswered');
})().catch(e=>{console.error(e);process.exitCode=1;});
