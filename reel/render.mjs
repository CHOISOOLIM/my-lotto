// node render.mjs still 0,1.2,...  |  node render.mjs video
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import{createRequire}from'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(process.cwd(),decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0);
const url=`http://127.0.0.1:${srv.address().port}/index.html`;
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const [mode,arg]=process.argv.slice(2);const dir=mode==='still'?'stills':'frames';if(!process.argv[4])fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const t0=Date.now();let done=0;
async function run(ts){const p=await br.newPage();p.on('console',m=>{if(!m.text().includes('GL Driver'))console.log(m.text().slice(0,400))});p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(url);await p.waitForFunction('window.ready',null,{timeout:120000});
 for(const [n,t] of ts){fs.writeFileSync(`${dir}/${n}.jpg`,Buffer.from(await p.evaluate(t=>frame(t),t),'base64'));if(++done%20===0)console.log(done,'장',Math.round((Date.now()-t0)/1000)+'초')}await p.close()}
if(mode==='still')await run(arg.split(',').map(t=>[t,+t]));
else{const N=432,K=+arg||2,[A,B]=(process.argv[4]||'0-431').split('-').map(Number),all=[...Array(N)].map((_,i)=>[String(i).padStart(4,'0'),i/30]).slice(A,B+1);await Promise.all([...Array(K)].map((_,k)=>run(all.filter((_,i)=>i%K===k))))}
console.log('sec',(Date.now()-t0)/1000);await br.close();srv.close();
