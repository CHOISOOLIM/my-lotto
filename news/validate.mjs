// node validate.mjs 파일.json  : 카드뉴스 자료가 규칙에 맞는지 확인한다. 어긋나면 이유를 모두 적고 실패한다.
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), bad = [];
const no = (cond, msg) => cond && bad.push(msg);
const str = (v, name, max) => { no(typeof v !== 'string' || !v.trim(), `${name}: 비어 있음`); no(typeof v === 'string' && v.length > max, `${name}: ${v?.length}자 (최대 ${max}자)`); };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
no(!DATE.test(d.date) || !DATE.test(d.postDate), 'date, postDate: YYYY-MM-DD 형식이어야 함');
no(Date.parse(d.postDate) - Date.parse(d.date) !== 86400000, 'date는 postDate의 전날이어야 함');
no(new Date(d.postDate).getUTCDay() === 0, '일요일에는 카드뉴스를 올리지 않음');
str(d.question, 'question', 45);
no(!Array.isArray(d.issues) || d.issues.length < 2 || d.issues.length > 3, 'issues: 2개 또는 3개여야 함');
for (const [i, x] of (d.issues || []).entries()) {
  const n = `이슈 ${i + 1}`;
  const time = /^\d{1,2}:\d{2}$/.test(x.number || ''); // 시각은 7:26처럼 쓰고 unit은 빈 칸
  no(!time && !/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d{1,4}(\.\d+)?$/.test(x.number || ''), `${n} number: 숫자만 (예: 6, 5.7, 10,700, 시각은 7:26)`);
  no((x.number || '').length > 7, `${n} number: 7자까지`);
  if (time) no(x.unit !== '', `${n} unit: 시각이면 빈 칸("")이어야 함`); else str(x.unit, `${n} unit`, 3);
  str(x.headline, `${n} headline`, 34); str(x.body, `${n} body`, 95); str(x.short, `${n} short`, 60);
  no(!['confetti', 'snow', 'rise', 'none'].includes(x.motif), `${n} motif: confetti, snow, rise, none 중 하나`);
  no(x.art !== undefined && (!Array.isArray(x.art) || x.art.length > 2 || x.art.some((a) => !/^[a-z0-9-]{2,60}$/.test(a))), `${n} art: 그림 이름 2개까지 (예: ["trophy", "volleyball"])`);
  if (x.photo !== undefined) {
    const p = x.photo || {};
    no(!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\.jpe?g$/i.test(p.url || ''), `${n} photo.url: find-photo.mjs가 알려 준 주소를 그대로 써야 함`);
    str(p.by, `${n} photo.by`, 24);
    no(!/^(CC0|퍼블릭 도메인|공공누리 1유형|CC BY \d\.\d)$/.test(p.license || ''), `${n} photo.license: CC0, 퍼블릭 도메인, 공공누리 1유형, CC BY 숫자 중 하나`);
    no(!Array.isArray(p.focus) || p.focus.length !== 2 || p.focus.some((v) => typeof v !== 'number' || v < 0 || v > 1), `${n} photo.focus: 0~1 숫자 2개 (예: [0.5, 0.5])`);
  }
  no(!Array.isArray(x.sources) || x.sources.length < 2 || x.sources.length > 3, `${n} sources: 언론사·기관 이름 2~3개`);
  no(!Array.isArray(x.urls) || new Set(x.urls.map((u) => { try { return new URL(u).hostname; } catch { return ''; } }).filter(Boolean)).size < 2, `${n} urls: 서로 다른 사이트 주소 2개 이상`);
  const all = [x.headline, x.body, x.short].join(' ');
  no(/https?:|www\.|[@#<>]/.test(all), `${n}: 글 안에 링크, @, #, <> 금지`);
  no(/사망|숨진|숨져|자살|극단적 선택|시신|피살|살해|성폭|성추행|참사/.test(all), `${n}: 다루지 않기로 한 주제`);
  no(/당첨\s*(보장|확실|예상)|확률.{0,6}(높|올라)/.test(all), `${n}: 당첨을 약속하는 듯한 표현 금지`);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('자료가 규칙에 맞습니다.');
