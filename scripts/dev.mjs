import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from './build.mjs';
import handler from '../api/rpc.js';

const output=await build(),port=Number(process.env.PORT||3000);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
http.createServer(async(req,res)=>{
  if(req.url?.split('?')[0]==='/api/rpc')return handler(req,res);
  try{
    const url=new URL(req.url,'http://localhost'),file=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).slice(1);
    if(file!=='index.html'&&!/^assets\/[a-z]+\.(js|css)$/.test(file)){res.writeHead(404);res.end('Not found');return;}
    const content=await readFile(path.join(output,file));res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store'});res.end(content);
  }catch(_){res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`SMART SHOP POS: http://127.0.0.1:${port} (restart after source changes)`));
