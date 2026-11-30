import { GeneratedGame } from './lottoEngine';

export const SITE_URL = 'https://my-lotto-iota.vercel.app';

export function buildGamesShareText(
  games: GeneratedGame[],
  targetRank: number,
  nextDrawNo?: number
): string {
  const header = nextDrawNo
    ? `🎯 제 ${nextDrawNo}회 AI 로또 v3 (${targetRank}등 전략)`
    : `🎯 AI 로또 v3 (${targetRank}등 전략)`;

  const lines = games.map((g, idx) => {
    const label = String.fromCharCode(65 + (idx % 26));
    const nums = g.numbers.map((n) => String(n).padStart(2, '0')).join(' · ');
    return `${label}) ${nums} [독식 ${g.monopolyGrade}]`;
  });

  return [
    header,
    '━━━━━━━━━━━━━━━━━━',
    ...lines,
    '━━━━━━━━━━━━━━━━━━',
    '💡 당첨금 독식 지수(S/A/B) 분석 무료 체험:',
    `${SITE_URL}/?utm_source=share&utm_medium=ticket`,
  ].join('\n');
}

export async function shareOrCopyText(
  title: string,
  text: string
): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // 사용자가 공유 창을 닫은 경우 무시
      return 'failed';
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

function getBallHex(num: number): { bg: string; fg: string } {
  if (num <= 10) return { bg: '#fbbf24', fg: '#020617' }; // amber-400
  if (num <= 20) return { bg: '#38bdf8', fg: '#020617' }; // sky-400
  if (num <= 30) return { bg: '#fb7185', fg: '#ffffff' }; // rose-400
  if (num <= 40) return { bg: '#94a3b8', fg: '#020617' }; // slate-400
  return { bg: '#34d399', fg: '#020617' }; // emerald-400
}

export function downloadTicketImage(
  games: GeneratedGame[],
  targetRank: number,
  nextDrawNo?: number
) {
  const rowHeight = 64;
  const width = 680;
  const height = 190 + games.length * rowHeight + 70;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 배경
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, width, height);

  // 외곽 카드 프레임
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  // 상단 헤더
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  const title = nextDrawNo
    ? `제 ${nextDrawNo}회 AI 로또 v3 추천 조합`
    : 'AI 로또 v3 추천 조합';
  ctx.fillText(title, width / 2, 74);

  ctx.fillStyle = '#a5b4fc';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(
    `${targetRank}등 공략 전략 · 장단기 통계 & 독식 배당 지수 분석`,
    width / 2,
    106
  );

  // 구분선
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(44, 130);
  ctx.lineTo(width - 44, 130);
  ctx.stroke();

  // 게임 행 그리기
  games.forEach((game, idx) => {
    const y = 172 + idx * rowHeight;
    const label = String.fromCharCode(65 + (idx % 26));

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 52, y + 6);

    game.numbers.forEach((num, nIdx) => {
      const cx = 115 + nIdx * 62;
      const { bg, fg } = getBallHex(num);

      ctx.beginPath();
      ctx.arc(cx, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();

      ctx.fillStyle = fg;
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(num), cx, y + 6);
    });

    // 독식 등급 배지
    const badgeX = 505;
    ctx.fillStyle =
      game.monopolyGrade === 'S'
        ? 'rgba(251, 191, 36, 0.2)'
        : game.monopolyGrade === 'A'
        ? 'rgba(56, 189, 248, 0.2)'
        : '#1e293b';
    ctx.fillRect(badgeX, y - 16, 118, 32);

    ctx.fillStyle =
      game.monopolyGrade === 'S'
        ? '#fcd34d'
        : game.monopolyGrade === 'A'
        ? '#7dd3fc'
        : '#94a3b8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`독식 ${game.monopolyGrade}등급`, badgeX + 59, y + 5);
  });

  // 하단 워터마크 (자연 유입 핵심)
  const footerY = height - 42;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    '무료 AI 로또 분석 & 당첨금 독식 지수 확인 👉 my-lotto-iota.vercel.app',
    width / 2,
    footerY
  );

  const link = document.createElement('a');
  link.download = `my-lotto-v3-${nextDrawNo || 'pick'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}