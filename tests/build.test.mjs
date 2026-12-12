import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {build} from '../scripts/build.mjs';
test('static build resolves templates and ships only browser assets with no server configuration',async()=>{
  const output=await mkdtemp(path.join(os.tmpdir(),'pos-build-test-'));
  try{
    await build(output);const html=await readFile(path.join(output,'index.html'),'utf8');assert(!html.includes('<?'));assert(html.includes('viewport-fit=cover'));assert(html.includes('<title>SMART SHOP POS'));assert(!html.includes('<base'));
    assert.deepEqual((await readdir(output)).sort(),['assets','index.html']);
    assert.deepEqual((await readdir(path.join(output,'assets'))).sort(),['app.js','scanner.js','styles.css','transport.js']);
    for(const filename of ['app.js','scanner.js','transport.js']){const js=await readFile(path.join(output,'assets',filename),'utf8');new vm.Script(js);assert(!js.includes('API_SHARED_SECRET'));assert(!js.includes('GAS_WEB_APP_URL'));}
    assert(html.indexOf('transport.js')<html.indexOf('app.js'));
  }finally{
    assert(path.resolve(output).startsWith(path.join(os.tmpdir(),'pos-build-test-')));
    await rm(output,{recursive:true,force:true});
  }
});
