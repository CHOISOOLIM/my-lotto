// "어제의 숫자" 카드뉴스. 이슈마다 숫자 하나를 로또 공에 담는다.
// frame(t): 표지 영상의 t초 그림 / card(i): i번째 장(0~2 이슈, 3 로또)의 그림. 둘 다 JPEG(base64)를 돌려준다.
const W = 1080, H = 1350, M = 84;
const c = document.getElementById('c'), g = c.getContext('2d');
const INK = '#14161b', PAPER = '#ffffff';
// 로또 공 색: 1번 노랑, 2번 파랑, 3번 빨강
const TONES = [
  { bg: '#fbc400', ball: '#ffdc5e', ink: INK },
  { bg: '#69c8f2', ball: '#a5e0fa', ink: INK },
  { bg: '#ff7467', ball: '#ffa99f', ink: INK },
];
const COVER = [[275, 610, 215], [748, 640, 245], [420, 1070, 240]];
const INTRO = 1.8, EACH = 3, OUTRO = 1.8;
export const DUR = INTRO + EACH * 3 + OUTRO;

const D = await (await fetch('data.json')).json();
for (const w of [900, 700, 500]) await document.fonts.load(`${w} 40px P`, '가A1');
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
  font(900, 100); const nw = g.measureText(num).width; font(900, 42); const uw = g.measureText(unit).width + 6;
  const k = Math.min((r * 1.56) / (nw + uw), (r * 0.9) / 74), left = x - ((nw + uw) * k) / 2, base = y + 36 * k;
  g.globalAlpha = alpha; text(num, left, base, 900, 100 * k, color); text(unit, left + (nw + 6) * k, base, 900, 42 * k, color); g.globalAlpha = 1;
}
function countUp(num, p) {
  if (p >= 1) return num;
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

const BALL = [676, 432, 344];
function issue(i, t, detail) {
  const d = D.issues[i], tone = TONES[i];
  g.fillStyle = tone.bg; g.fillRect(0, 0, W, H);
  if (!detail) motif(d.motif, t, tone.ink);
  sphere(...BALL, tone);
  numberIn(...BALL, detail ? d.number : countUp(d.number, out(t / 0.9)), d.unit, tone.ink);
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
  text(`출처  ${d.sources.join(', ')}`, M, H - 58, 500, 29, tone.ink);
}

function cover(t, hide = -1, end = 0) {
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  text('어제의 숫자', M - 8, 236, 900, 186, PAPER);
  COVER.forEach(([x, y, r], i) => {
    if (i === hide) return;
    const yy = y + Math.sin(t * 3.49 + i * 2.1) * 9 - Math.sin(i * 2.1) * 9;
    sphere(x, yy, r, { ball: TONES[i].bg }); numberIn(x, yy, r, D.issues[i].number, D.issues[i].unit, INK);
  });
  const first = end < 0.5, a = Math.abs(1 - end * 2); g.globalAlpha = end ? a : 1;
  if (first) { text(dateText, 712, 1112, 700, 38, PAPER); text('많이 이야기된', 712, 1172, 700, 38, PAPER); text('세 가지', 712, 1224, 700, 38, PAPER); }
  else { text('옆으로 넘기면', 712, 1112, 700, 38, PAPER); text('자세히 볼 수', 712, 1164, 700, 38, PAPER); text('있어요', 712, 1216, 700, 38, PAPER); }
  g.globalAlpha = 1;
}
// 공이 커지면서 다음 장면으로 바뀐다
function iris(x, y, r, p, draw) {
  g.save(); g.beginPath(); g.arc(x, y, r + (1700 - r) * p, 0, 7); g.clip(); draw(); g.restore();
}
const LOTTO_COL = (n) => (n <= 10 ? '#fbc400' : n <= 20 ? '#69c8f2' : n <= 30 ? '#ff7467' : n <= 40 ? '#b9bec8' : '#b0d840');
function lotto() {
  const d = D.lotto, nums = [...d.numbers].sort((a, b) => a - b);
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  text('그리고 로또', M, 142, 700, 44, PAPER); text(`${d.drawNo}회`, M, 200, 700, 44, PAPER);
  const r = 142;
  nums.forEach((n, i) => {
    const x = M + r + (i % 3) * (r * 2 + 30), y = 410 + Math.floor(i / 3) * (r * 2 + 26);
    sphere(x, y, r, { ball: LOTTO_COL(n) }); text(String(n), x, y + 47, 900, 132, INK, 'center');
  });
  let s = 82; font(900, s); let l = wrap(d.headline, W - M * 2);
  while (l.length > 1 && s > 62) { s -= 2; font(900, s); l = wrap(d.headline, W - M * 2); }
  let y = 962; for (const k of l) { text(k, M, y, 900, s, PAPER); y += s * 1.2; }
  font(500, 41); y -= 8; for (const k of wrap(d.body, W - M * 2, false)) { text(k, M, y, 500, 41, '#d5d9e2'); y += 60; }
  g.fillStyle = '#fbc400'; g.fillRect(M, 1196, W - M * 2, 3);
  text('회차별 통계는 프로필 링크에서', M, 1252, 700, 38, '#fbc400');
  text(`보너스 ${d.bonus}`, W - M, 200, 700, 44, PAPER, 'right');
  text('재미로 보는 통계예요. 번호마다 당첨 확률은 같아요.', M, H - 50, 500, 29, '#b9bec8');
}
const shot = () => c.toDataURL('image/jpeg', 0.95).split(',')[1];
window.card = (i) => { if (i < 3) issue(i, 9, true); else lotto(); return shot(); };
window.frame = (t) => {
  const X = 0.55;
  if (t < INTRO) cover(t);
  else if (t < INTRO + EACH * 3) {
    const i = Math.floor((t - INTRO) / EACH), u = t - INTRO - i * EACH;
    if (u < X) {
      if (i === 0) { cover(t); iris(...COVER[0], inOut(u / X), () => issue(0, u, false)); }
      else { issue(i - 1, EACH + u, false); iris(...BALL, inOut(u / X), () => issue(i, u, false)); if (u < 0.02) issue(i - 1, EACH + u, false); }
    } else issue(i, u, false);
  } else {
    const u = t - INTRO - EACH * 3;
    if (u < X) { issue(2, EACH + u, false); iris(540, 1350, 0, inOut(u / X), () => cover(0, -1, 1)); } else cover(u - X, -1, 1);
  }
  return shot();
};
window.DUR = DUR; window.ready = true;
