// node render.mjs cards            -> out/2.jpg부터 (이슈 카드들 + 로또 1장)
// node render.mjs video            -> frames/*.jpg
// node render.mjs still 0,1.9,3    -> out/still-*.jpg
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
const root = path.dirname(new URL(import.meta.url).pathname);
// 이슈 그림: Microsoft Fluent Emoji (MIT). /art/이름.svg 로 내어 준다. 없는 이름이면 404이고, 그 자리는 그림 없이 그려진다.
let icons; const art = (name) => { icons ??= JSON.parse(fs.readFileSync(path.join(root, 'node_modules/@iconify-json/fluent-emoji/icons.json'), 'utf8')); return icons.icons[name]; };
const srv = http.createServer((q, r) => {
  const m = q.url.match(/^\/art\/([a-z0-9-]+)\.svg$/), a = m && art(m[1]);
  if (m && !a) { r.writeHead(404); return r.end(); }
  if (a) { r.writeHead(200, { 'content-type': 'image/svg+xml' }); return r.end(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 ${a.width || 32} ${a.height || 32}">${a.body}</svg>`); }
  send(q, r);
}).listen(0, '127.0.0.1');
const send = (q, r) => fs.readFile(path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))), (e, b) => {
  if (e) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': T[path.extname(q.url)] || 'application/octet-stream' }); r.end(b);
});
await new Promise((r) => srv.once('listening', r));
// 이슈 사진(photo.url, 위키미디어 공용)을 내려받아 photos/에 둔다. 못 받으면 그 이슈는 그림(art)이나 글자만으로 만든다.
const PHOTOS = path.join(root, 'photos');
if (!process.env.KEEP_PHOTOS) { // KEEP_PHOTOS=1: 이미 받아 둔 사진을 그대로 쓴다
  fs.rmSync(PHOTOS, { recursive: true, force: true }); fs.mkdirSync(PHOTOS);
  const rest = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const [i, d] of JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8')).issues.entries()) {
    for (let k = 0, pause; d.photo && k < 5; k++) {
      pause = 5000 * (k + 1);
      try {
        if (!d.photo.url.startsWith('https://upload.wikimedia.org/wikipedia/commons/')) throw new Error('위키미디어 공용 주소가 아님');
        const res = await fetch(d.photo.url, { headers: { 'user-agent': process.env.PHOTO_UA || 'card-news/1.0 (https://my-lotto-iota.vercel.app)' }, signal: AbortSignal.timeout(30000) });
        if (res.status === 429) pause = Math.max(10000 * (k + 1), Math.min(Number(res.headers.get('retry-after')) || 0, 60) * 1000); // 너무 잦다고 막히면 더 오래 쉰다
        if (!res.ok || !/^image\/jpeg/.test(res.headers.get('content-type') || '')) throw new Error(`HTTP ${res.status}`);
        fs.writeFileSync(path.join(PHOTOS, `${i}.jpg`), Buffer.from(await res.arrayBuffer())); break;
      } catch (e) { console.warn(`이슈 ${i + 1} 사진 받기 실패: ${e.message}`); if (k < 4) await rest(pause); }
    }
  }
}
const br = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const [mode, arg] = process.argv.slice(2);
const open = async () => {
  const p = await br.newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); return p;
};
const save = (f, b64) => fs.writeFileSync(path.join(root, f), Buffer.from(b64, 'base64'));
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
if (mode === 'video') {
  fs.rmSync(path.join(root, 'frames'), { recursive: true, force: true }); fs.mkdirSync(path.join(root, 'frames'));
  await Promise.all([0, 1].map(async (k) => {
    const p = await open(), n = Math.round((await p.evaluate('DUR')) * 30);
    for (let i = k; i < n; i += 2) save(`frames/${String(i).padStart(4, '0')}.jpg`, await p.evaluate((t) => frame(t), i / 30));
  }));
} else {
  const p = await open();
  if (mode === 'still') for (const t of arg.split(',')) save(`out/still-${t}.jpg`, await p.evaluate((t) => frame(t), +t));
  else for (let i = 0, n = await p.evaluate('CARDS'); i < n; i++) save(`out/${i + 2}.jpg`, await p.evaluate((i) => card(i), i));
}
await br.close(); srv.close();
