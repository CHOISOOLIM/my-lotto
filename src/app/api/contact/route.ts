import { NextResponse } from 'next/server';

// 문의 양식 → 운영자 텔레그램으로 전달
// 필요한 환경변수(Vercel): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
// 토큰은 서버에서만 쓰이고 방문자 브라우저에는 절대 전달되지 않는다.

const MAX_MESSAGE = 2000;
const MAX_SHORT = 100;
const WINDOW_MS = 10 * 60 * 1000; // 10분
const MAX_PER_WINDOW = 3; // 같은 IP는 10분에 3번까지

const recent = new Map<string, number[]>();

function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    recent.set(ip, list);
    return true;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return false;
}

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return NextResponse.json({ error: '문의 접수가 아직 준비되지 않았습니다.' }, { status: 503 });
  }

  // 흔한 실수: 채팅 ID 칸에 봇 토큰 앞부분(봇 자신의 번호)을 넣은 경우
  if (chatId === token.split(':')[0]) {
    console.error('[contact] TELEGRAM_CHAT_ID is the bot id, not your user id');
    return NextResponse.json(
      { error: '전송에 실패했습니다. 잠시 후 다시 시도해 주세요. (오류 코드: T403-BOTID)' },
      { status: 502 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  // 스팸 방지: 사람에게는 보이지 않는 칸이 채워져 있으면 봇으로 보고 조용히 무시
  if (clean(body.website, MAX_SHORT)) {
    return NextResponse.json({ ok: true });
  }

  const category = clean(body.category, MAX_SHORT) || '기타';
  const reply = clean(body.reply, MAX_SHORT);
  const message = clean(body.message, MAX_MESSAGE);
  if (message.length < 5) {
    return NextResponse.json({ error: '문의 내용을 5자 이상 적어 주세요.' }, { status: 400 });
  }

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) {
    return NextResponse.json({ error: '잠시 후 다시 시도해 주세요.' }, { status: 429 });
  }

  const text = [
    '📮 로또 사이트 새 문의',
    `종류: ${category}`,
    `답장 받을 곳: ${reply || '(없음)'}`,
    '',
    message,
  ].join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      console.error('[contact] Telegram error', res.status, detail?.description);
      // 원인 파악용 짧은 코드 (토큰 등 비밀 정보는 포함하지 않음)
      // T401: 봇 토큰이 틀렸거나 폐기됨 · T400/T403: 채팅 ID가 틀렸거나 봇에서 '시작'을 누르지 않음
      const desc = String(detail?.description || '').toLowerCase();
      let code = `T${res.status}`;
      if (desc.includes("can't initiate")) code = 'T403-START'; // 봇 대화방에서 '시작'을 누르지 않음
      else if (desc.includes('blocked')) code = 'T403-BLOCKED'; // 봇을 차단함
      else if (desc.includes('bots can')) code = 'T403-BOTID'; // 채팅 ID에 봇 자신의 번호를 넣음
      else if (desc.includes('chat not found')) code = 'T400-CHATID'; // 채팅 ID가 틀림
      return NextResponse.json(
        { error: `전송에 실패했습니다. 잠시 후 다시 시도해 주세요. (오류 코드: ${code})` },
        { status: 502 }
      );
    }
  } catch (err) {
    console.error('[contact] Telegram request failed', err);
    return NextResponse.json({ error: '전송에 실패했습니다. 잠시 후 다시 시도해 주세요. (오류 코드: TNET)' }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
