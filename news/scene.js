// "어제의 숫자" 카드뉴스. 이슈마다 숫자 하나를 로또 공에 담는다.
// frame(t): 표지 영상의 t초 그림 / card(i): i번째 장(이슈들, 마지막은 로또)의 그림. 둘 다 JPEG(base64)를 돌려준다.
const W = 1080, H = 1350, M = 84;
const c = document.getElementById('c'), g = c.getContext('2d');
const INK = '#14161b', PAPER = '#ffffff';
// 로또 공 색: 1번 노랑, 2번 파랑, 3번 빨강
const TONES = [
  { bg: '#fbc400', ball: '#ffdc5e', ink: INK },
  { bg: '#69c8f2', ball: '#a5e0fa', ink: INK },
  { bg: '#ff7467', ball: '#ffa99f', ink: INK },
];
const COVER3 = [[275, 610, 215], [748, 640, 245], [420, 1070, 240]];
const COVER2 = [[340, 610, 262], [700, 1010, 268]];
const D = await (await fetch('data.json')).json();
const N = D.issues.length; // 2개 또는 3개
const COVER = N === 2 ? COVER2 : COVER3;
const INTRO = 1.8, EACH = 3, OUTRO = 1.8;
const FIRST = D.lotto.today ? 1 : 0; // 오늘 추첨한 번호(토요일 밤)면 로또가 맨 앞
export const DUR = INTRO + EACH * N + OUTRO;


for (const w of [900, 700, 500]) await document.fonts.load(`${w} 40px P`, '가A1');
// 이슈 그림. art: ["주인공", "곁들임"] (Fluent Emoji 이름). 없거나 못 읽으면 그림 없이 그린다.
const load = (n) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = n; });
const ART = await Promise.all(D.issues.map(async (d) => (await Promise.all((d.art || []).slice(0, 2).map((n) => load(`art/${n}.svg`)))).filter(Boolean)));
// 이슈 사진. 있으면 카드 위쪽을 채우고, 없으면 그림(art)이나 숫자 공만으로 그린다.
const PHOTO = await Promise.all(D.issues.map((d, i) => (d.photo ? load(`photos/${i}.jpg`) : null)));
const day = new Date(`${D.date}T00:00:00Z`);
const dateText = `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일 ${'일월화수목금토'[day.getUTCDay()]}요일`;

const clamp = (x) => Math.min(1, Math.max(0, x));
const out = (x) => 1 - (1 - clamp(x)) ** 3;
const inOut = (x) => ((x = clamp(x)), x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const back = (x) => ((x = clamp(x)), 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const font = (w, s) => (g.font = `${w} ${s}px P`);

function text(s, x, y, w, size, color, align = 'left') {
  font(w, size); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}
// 낱말 단위 줄바꿈. 마지막 줄에 짧은 낱말 하나만 남으면 폭을 줄여 고르게 나눈다.
function wrap(s, max, even = true) {
  if (s.includes('\n')) return s.split('\n').flatMap((l) => wrap(l, max, false));
  const run = (m) => {
    const lines = []; let cur = '';
    for (const word of s.split(' ')) {
      const n = cur ? `${cur} ${word}` : word;
      if (cur && g.measureText(n).width > m) { lines.push(cur); cur = word; } else cur = n;
    }
    return [...lines, cur];
  };
  const base = run(max); let best = base; if (!even) return base;
  for (let m = max; m > max * 0.6; m -= 12) { const l = run(m); if (l.length > base.length) break; best = l; }
  return best;
}
function sphere(x, y, r, tone) {
  g.fillStyle = tone.ball; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  const s = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  s.addColorStop(0, 'rgba(255,255,255,.55)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); s.addColorStop(0.8, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = s; g.fill();
}
// 공 안에 숫자+단위를 꽉 차게
function numberIn(x, y, r, num, unit, color, alpha = 1) {
  font(900, 100); const nw = g.measureText(num).width; font(900, 42); const uw = unit ? g.measureText(unit).width + 6 : 0;
  const k = Math.min((r * 1.56) / (nw + uw), (r * 0.9) / 74), left = x - ((nw + uw) * k) / 2, base = y + 36 * k;
  g.globalAlpha = alpha; text(num, left, base, 900, 100 * k, color); text(unit, left + (nw + 6) * k, base, 900, 42 * k, color); g.globalAlpha = 1;
}
// 그림 하나. 바닥 그림자로 화면에서 떠 보이게 한다.
function pic(im, x, y, size, rot = 0, k = 1) {
  if (!im || k <= 0) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
  g.shadowColor = 'rgba(20,22,27,.28)'; g.shadowBlur = 46; g.shadowOffsetY = 26;
  g.drawImage(im, -size / 2, -size / 2, size, size); g.restore();
}
// 사진을 (0,0,W,h) 칸에 꽉 차게. focus는 남길 중심(가로, 세로 0~1), z는 확대
function photo(i, h, z = 1) {
  const im = PHOTO[i], [fx, fy] = D.issues[i].photo.focus || [0.5, 0.5];
  const k = Math.max(W / im.width, h / im.height) * z, sw = W / k, sh = h / k;
  g.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, 0, 0, W, h);
}
function countUp(num, p) {
  if (p >= 1 || num.includes(':')) return num;
  const v = parseFloat(num.replace(/,/g, '')); if (Number.isNaN(v)) return num;
  const dec = (num.split('.')[1] || '').length;
  return (v * p).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: num.includes(',') });
}
// 제목 글자 위로는 조각이 지나가지 않게 흐려진다
const clear = (y) => clamp((830 - y) / 90) + clamp((y - 1130) / 90);
function motif(kind, t, ink) {
  g.save();
  if (kind === 'snow') {
    g.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const r = 4 + rnd(i) * 11, y = ((rnd(i + 200) * 1500 + t * (90 + r * 14)) % 1500) - 60;
      g.globalAlpha = (0.55 + rnd(i + 9) * 0.45) * clear(y); g.beginPath(); g.arc(rnd(i + 90) * W + Math.sin(t * 1.4 + i) * 16, y, r, 0, 7); g.fill();
    }
  } else if (kind === 'confetti') {
    const cols = ['#ffffff', '#ff7467', '#2f9fd6', '#ffffff'];
    for (let i = 0; i < 46; i++) {
      const y = ((rnd(i + 60) * 1500 + t * (130 + rnd(i) * 160)) % 1500) - 70;
      g.save(); g.globalAlpha = clear(y); g.translate(rnd(i + 5) * W, y);
      g.rotate(rnd(i) * 6 + t * (1 + rnd(i + 3) * 2)); g.fillStyle = cols[i % 4]; g.fillRect(-15, -7, 30, 14); g.restore();
    }
  } else if (kind === 'rise') {
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.3;
    for (let i = 0; i < 6; i++) { const h = (150 + i * 118) * out((t - i * 0.07) / 0.7); g.fillRect(i * 180, H - h, 168, h); }
  }
  g.restore();
}

const PLAIN = [676, 432, 344], WITH_ART = [716, 356, 290], WITH_PHOTO = [772, 566, 262], PH = 742;
const ballOf = (i) => (PHOTO[i] ? WITH_PHOTO : ART[i].length ? WITH_ART : PLAIN);
function issue(i, t, detail) {
  const d = D.issues[i], tone = TONES[i], BALL = ballOf(i), [hero, side] = ART[i];
  g.fillStyle = tone.bg; g.fillRect(0, 0, W, H);
  if (PHOTO[i]) {
    photo(i, PH, detail ? 1 : 1.02 + t * 0.02);
    if (!detail && d.motif !== 'rise') { g.save(); g.beginPath(); g.rect(0, 0, W, PH); g.clip(); motif(d.motif, t, tone.ink); g.restore(); }
    g.fillStyle = tone.bg; g.fillRect(0, 0, 252, 340); // 번호표
    g.save(); g.shadowColor = 'rgba(20,22,27,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 18; g.fillStyle = tone.ball; g.beginPath(); g.arc(...BALL, 0, 7); g.fill(); g.restore();
  } else if (!detail) motif(d.motif, t, tone.ink);
  sphere(...BALL, tone);
  numberIn(...BALL, detail ? d.number : countUp(d.number, out(t / 0.9)), d.unit, tone.ink);
  if (hero && !PHOTO[i]) {
    const sway = detail ? 0 : Math.sin(t * 2.2) * 0.035, bob = detail ? 0 : Math.sin(t * 2.6) * 8;
    pic(side, 906, 662 - bob, 250, 0.16 - sway, detail ? 1 : back((t - 0.4) / 0.55));
    pic(hero, 300, 590 + bob, 440, -0.08 + sway, detail ? 1 : back((t - 0.15) / 0.6));
  }
  text(String(i + 1), M, 176, 900, 120, tone.ink);
  text('어제의', M, 252, 700, 40, tone.ink); text('숫자', M, 302, 700, 40, tone.ink);
  const size = detail ? 82 : 104; font(900, size);
  let s = size, lines = wrap(d.headline, W - M * 2);
  while (lines.length > (detail ? 2 : 3)) { s -= 4; font(900, s); lines = wrap(d.headline, W - M * 2); }
  let y = detail ? 888 : 930;
  lines.forEach((l, k) => {
    const p = detail ? 1 : back((t - 0.35 - k * 0.12) / 0.5);
    g.globalAlpha = clamp(p); text(l, M, y + (1 - p) * 70, 900, s, tone.ink); g.globalAlpha = 1; y += s * 1.2;
  });
  if (!detail) return;
  let b = 43; font(500, b); let body = wrap(d.body, W - M * 2, false);
  while (y + body.length * b * 1.48 > 1262) { b -= 1; font(500, b); body = wrap(d.body, W - M * 2, false); }
  y += b * 0.35;
  for (const l of body) { text(l, M, y, 500, b, tone.ink); y += b * 1.48; }
  // 맨 아랫줄: 출처와 사진 작가가 겹치지 않게 글자를 줄이고, 그래도 길면 작가 이름을 줄인다
  const src = `출처  ${d.sources.join(', ')}`;
  let by = PHOTO[i] ? d.photo.by : '', f = 29;
  const credit = (n) => `사진  ${n} (${d.photo.license})`, wide = (n) => { font(500, f); return g.measureText(src).width + g.measureText(credit(n)).width + 40 > W - M * 2; };
  if (by) {
    while (f > 23 && wide(by)) f--;
    if (wide(by)) while (by.length > 4 && wide(by + '…')) by = by.slice(0, -1).trimEnd();
    if (by !== d.photo.by) by += '…';
    text(credit(by), W - M, H - 58, 500, f, tone.ink, 'right');
  }
  text(src, M, H - 58, 500, f, tone.ink);
}

function cover(t, hide = -1, end = 0) {
  if (FIRST) return lottoCover(t, end);
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  const bg = PHOTO.findIndex(Boolean);
  if (bg >= 0) { // 표지 배경: 첫 사진을 어둡게
    photo(bg, H, 1.03 + (end ? 0.05 : t * 0.02));
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, 'rgba(20,22,27,.78)'); s.addColorStop(0.4, 'rgba(20,22,27,.42)'); s.addColorStop(1, 'rgba(20,22,27,.8)');
    g.fillStyle = s; g.fillRect(0, 0, W, H);
  }
  text('어제의 숫자', M - 8, 236, 900, 186, PAPER);
  COVER.forEach(([x, y, r], i) => {
    if (i === hide) return;
    const yy = y + Math.sin(t * 3.49 + i * 2.1) * 9 - Math.sin(i * 2.1) * 9;
    sphere(x, yy, r, { ball: TONES[i].bg }); numberIn(x, yy, r, D.issues[i].number, D.issues[i].unit, INK);
  });
  // 그림은 공을 모두 그린 뒤 가장자리에 얹는다 (숫자를 가리지 않는 쪽)
  COVER.forEach(([x, y, r], i) => {
    if (bg >= 0 || i === hide || !ART[i].length) return;
    const [dx, dy, rot] = (N === 2 ? [[-0.5, 0.9, -0.12], [-0.7, 0.8, -0.12]] : [[-0.42, 0.9, -0.12], [0.42, 0.9, 0.12], [-0.78, 0.74, -0.1]])[i];
    pic(ART[i][0], x + dx * r, y + dy * r + Math.sin(t * 3.49 + i * 2.1 + 0.6) * 9, r * 0.84, rot + Math.sin(t * 2.5 + i) * 0.04);
  });
  const TX = N === 2 ? M : 712, first = end < 0.5, a = Math.abs(1 - end * 2); g.globalAlpha = end ? a : 1;
  if (first) { text(dateText, TX, 1112, 700, 38, PAPER); text('많이 이야기된', TX, 1172, 700, 38, PAPER); text(N === 2 ? '두 가지' : '세 가지', TX, 1224, 700, 38, PAPER); }
  else { text('옆으로 넘기면', TX, 1112, 700, 38, PAPER); text('자세히 볼 수', TX, 1164, 700, 38, PAPER); text('있어요', TX, 1216, 700, 38, PAPER); }
  g.globalAlpha = 1;
}
// 공이 커지면서 다음 장면으로 바뀐다
function iris(x, y, r, p, draw) {
  g.save(); g.beginPath(); g.arc(x, y, r + (1700 - r) * p, 0, 7); g.clip(); draw(); g.restore();
}
const LOTTO_COL = (n) => (n <= 10 ? '#fbc400' : n <= 20 ? '#69c8f2' : n <= 30 ? '#ff7467' : n <= 40 ? '#b9bec8' : '#b0d840');
// 토요일 밤 표지: 오늘 당첨번호를 크게. 첫 화면(목록에 보이는 그림)부터 번호가 다 보인다.
function lottoCover(t, end) {
  const d = D.lotto, post = new Date(`${D.postDate}T00:00:00Z`);
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  text(`${post.getUTCMonth() + 1}월 ${post.getUTCDate()}일 ${'일월화수목금토'[post.getUTCDay()]}요일 추첨`, M, 128, 700, 46, '#fbc400');
  text(`로또 ${d.kicker}`, M - 6, 292, 900, 158, PAPER);
  const r = 142;
  d.numbers.forEach((n, i) => {
    const x = M + r + (i % 3) * (r * 2 + 30), y = 530 + Math.floor(i / 3) * (r * 2 + 26) + Math.sin(t * 3.49 + i * 1.1) * 7 - Math.sin(i * 1.1) * 7;
    sphere(x, y, r, { ball: LOTTO_COL(n) }); text(String(n), x, y + 47, 900, 132, INK, 'center');
  });
  const by = 1106, br = 64;
  text('보너스', M, by + 20, 900, 58, PAPER);
  sphere(M + 250, by, br, { ball: LOTTO_COL(d.bonus) }); text(String(d.bonus), M + 250, by + 22, 900, 62, INK, 'center');
  g.globalAlpha = end ? Math.abs(1 - end * 2) : 1;
  text(end < 0.5 ? `그리고 어제의 숫자 ${N === 2 ? '둘' : '셋'}` : '옆으로 넘기면 자세히 볼 수 있어요', M, H - 84, 700, 46, PAPER);
  g.globalAlpha = 1;
}
function lotto() {
  const d = D.lotto;
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  text(d.top || '그리고 로또', M, 142, 700, 44, PAPER); text(d.kicker, M, 200, 700, 44, PAPER);
  if (d.type === 'balls') {
    const r = 142;
    [...d.numbers].sort((a, b) => a - b).forEach((n, i) => {
      const x = M + r + (i % 3) * (r * 2 + 30), y = 410 + Math.floor(i / 3) * (r * 2 + 26);
      sphere(x, y, r, { ball: LOTTO_COL(n) }); text(String(n), x, y + 47, 900, 132, INK, 'center');
    });
    text(`보너스 ${d.bonus}`, W - M, 200, 700, 44, PAPER, 'right');
  } else {
    const h = Math.min(150, 590 / d.rows.length), top = Math.max(...d.rows.map((x) => parseFloat(x.value)));
    d.rows.forEach((row, i) => {
      const y = 262 + h * i + h / 2, r = 52; let x = M;
      if (/^\d+번$/.test(row.label) && row.ball) {
        sphere(M + r, y, r, { ball: LOTTO_COL(row.ball) }); text(String(row.ball), M + r, y + 18, 900, 50, INK, 'center');
      } else text(row.label, x, y + 20, 900, 58, PAPER);
      text(row.value, W - M, y + 20, 900, 58, parseFloat(row.value) === top ? '#fbc400' : PAPER, 'right');
    });
  }
  let s = 82; font(900, s); let l = wrap(d.headline, W - M * 2);
  while (l.length > 1 && s > 62) { s -= 2; font(900, s); l = wrap(d.headline, W - M * 2); }
  let y = 962; for (const k of l) { text(k, M, y, 900, s, PAPER); y += s * 1.2; }
  font(500, 41); y -= 8; for (const k of wrap(d.body, W - M * 2, false)) { text(k, M, y, 500, 41, '#d5d9e2'); y += 60; }
  g.fillStyle = '#fbc400'; g.fillRect(M, 1196, W - M * 2, 3);
  text('회차별 통계는 프로필 링크에서', M, 1252, 700, 38, '#fbc400');
  text('재미로 보는 통계예요. 번호마다 당첨 확률은 같아요.', M, H - 50, 500, 29, '#b9bec8');
}
const shot = () => c.toDataURL('image/jpeg', 0.95).split(',')[1];
window.card = (i) => { const k = i - FIRST; if (k >= 0 && k < N) issue(k, 9, true); else lotto(); return shot(); };
window.frame = (t) => {
  const X = 0.55;
  if (t < INTRO) cover(t);
  else if (t < INTRO + EACH * N) {
    const i = Math.floor((t - INTRO) / EACH), u = t - INTRO - i * EACH;
    if (u < X) {
      if (i === 0) { cover(t); iris(...(FIRST ? [540, 1350, 0] : COVER[0]), inOut(u / X), () => issue(0, u, false)); }
      else { issue(i - 1, EACH + u, false); iris(...ballOf(i), inOut(u / X), () => issue(i, u, false)); if (u < 0.02) issue(i - 1, EACH + u, false); }
    } else issue(i, u, false);
  } else {
    const u = t - INTRO - EACH * N;
    if (u < X) { issue(N - 1, EACH + u, false); iris(540, 1350, 0, inOut(u / X), () => cover(0, -1, 1)); } else cover(u - X, -1, 1);
  }
  return shot();
};
window.DUR = DUR; window.CARDS = N + 1; window.ready = true;
