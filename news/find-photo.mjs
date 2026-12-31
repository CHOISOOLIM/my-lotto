// 위키미디어 공용에서 카드에 쓸 사진 후보를 살펴보는 도구.
//   node news/find-photo.mjs <저장할 폴더> "Category:Snow in Seoul" "File:Example.jpg" ...
// 후보 사진을 <폴더>/<번호>.jpg 로 받고, 허락 조건과 작가를 화면과 <폴더>/list.json 에 남긴다.
// 자유롭게 고쳐 쓸 수 있는 조건(CC0, 퍼블릭 도메인, CC BY, 공공누리 1유형)만 남긴다. BY-SA, NC, ND 는 버린다.
// 검색 API 는 쓰지 않는다. 누구나 보는 일반 페이지만 천천히 읽는다.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const UA = process.env.PHOTO_UA || 'card-news/1.0 (https://my-lotto-iota.vercel.app)';
const MAX = Number(process.env.PHOTO_MAX || 24);
const [out, ...asks] = process.argv.slice(2);
if (!out || !asks.length) throw new Error('폴더와 "Category:..." 또는 "File:..." 을 적어 주세요');
fs.mkdirSync(out, { recursive: true });

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const get = async (url) => {
  // 너무 자주 읽으면 429 로 막힌다. 막히면 알려 준 시간만큼 쉬고 한 번만 다시 읽는다.
  await wait(url.includes('/thumb/') ? 500 : 3000);
  const ask = () => fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
  let r = await ask();
  if (r.status === 429) {
    await wait(Math.min(Number(r.headers.get('retry-after')) || 15, 40) * 1000);
    r = await ask();
  }
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const wiki = (t) => 'https://commons.wikimedia.org/wiki/' + encodeURIComponent(t.replaceAll(' ', '_')).replaceAll('%3A', ':');
const plain = (s) => s.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#160;|&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// "Jens Kreuter jenskreuter"처럼 이름 뒤에 붙은 아이디는 뺀다
const NAME = (s) => { const m = s.match(/^(.+) (\S+)$/); return (m && m[1].replaceAll(' ', '').toLowerCase() === m[2].toLowerCase() ? m[1] : s).slice(0, 24).trim(); };
const LABEL = (l) => (/^KOGL/i.test(l) ? '공공누리 1유형' : /^Public/i.test(l) ? '퍼블릭 도메인' : l.trim());
const thumb = (title, w) => {
  const n = title.replace(/^File:/, '').replaceAll(' ', '_');
  const h = crypto.createHash('md5').update(n).digest('hex');
  const e = encodeURIComponent(n);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${e}/${w}px-${e}`;
};

const titles = [];
for (const a of asks) {
  if (a.startsWith('File:')) { titles.push(a); continue; }
  const html = await (await get(wiki(a))).text();
  for (const m of html.matchAll(/title="(File:[^"]+\.jpe?g)"/gi)) titles.push(plain(m[1]));
}
const seen = [...new Set(titles)];
const list = [];
let looked = 0;
for (const title of seen) {
  if (looked++ >= MAX) break;
  try {
    const html = (await (await get(wiki(title))).text()).replaceAll('&#95;', '_');
    const lic = [...html.matchAll(/class="licensetpl_short"[^>]*>([^<]+)</g)].map((m) => plain(m[1]));
    const good = lic.find((l) => /^(CC0|Public domain|CC BY \d(\.\d)?|KOGL Type 1$)/i.test(l) && !/SA|NC|ND/i.test(l.replace(/^CC BY/i, '')));
    const size = html.match(/([\d,]+) × ([\d,]+) pixels/);
    if (!good) { console.log(`-  ${lic.join('/') || '조건 모름'} | ${title}`); continue; }
    const author = html.match(/id="fileinfotpl_aut"[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/);
    const i = list.length;
    const url = thumb(title, 1280);
    fs.writeFileSync(path.join(out, `${i}.jpg`), Buffer.from(await (await get(url)).arrayBuffer()));
    const row = { i, title, license: good, by: author ? plain(author[1]) : '', size: size ? `${size[1]}x${size[2]}` : '', page: wiki(title), photo: { url, by: author ? NAME(plain(author[1])) : '', license: LABEL(good), focus: [0.5, 0.5] } };
    list.push(row);
    console.log(`${i}  ${good} | ${row.by.slice(0, 60)} | ${row.size} | ${title}`);
  } catch (e) { console.log(`x  ${e.message.slice(0, 120)} | ${title}`); }
}
fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(list, null, 1));
console.log(`살펴본 ${Math.min(looked, seen.length)}장 가운데 쓸 수 있는 사진 ${list.length}장`);
