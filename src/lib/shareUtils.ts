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
  if (num <= 10) return { bg: '#fbbf24', fg: '#020617' };
  if (num <= 20) return { bg: '#38bdf8', fg: '#020617' };
  if (num <= 30) return { bg: '#fb7185', fg: '#ffffff' };
  if (num <= 40) return { bg: '#94a3b8', fg: '#020617' };
  return { bg: '#34d399', fg: '#020617' };
}

function showMobileImageModal(dataUrl: string) {
  const existing = document.getElementById('lotto-mobile-save-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'lotto-mobile-save-modal';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;gap:14px;';

  const guide = document.createElement('div');
  guide.textContent = '📱 아래 이미지를 꾹 눌러서 [사진 저장]을 선택하세요';
  guide.style.cssText =
    'color:#fcd34d;font-size:14px;font-weight:700;text-align:center;';

  const img = document.createElement('img');
  img.src = dataUrl;
  img.alt = 'AI 로또 추천 조합 이미지';
  img.style.cssText =
    'max-width:92vw;max-height:72vh;border-radius:12px;border:1px solid #334155;box-shadow:0 10px 30px rgba(0,0,0,0.6);';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '닫기';
  closeBtn.style.cssText =
    'padding:10px 28px;border-radius:10px;background:#334155;color:#fff;font-size:14px;font-weight:700;border:none;cursor:pointer;';
  closeBtn.onclick = () => overlay.remove();

  overlay.onclick = (e) => {
    if (e.target === overlay) overlay.remove();
  };

  overlay.appendChild(guide);
  overlay.appendChild(img);
  overlay.appendChild(closeBtn);
  document.body.appendChild(overlay);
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

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, width - 32, height - 32);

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

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(44, 130);
  ctx.lineTo(width - 44, 130);
  ctx.stroke();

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

  const footerY = height - 42;
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    '무료 AI 로또 분석 & 당첨금 독식 지수 확인 👉 my-lotto-iota.vercel.app',
    width / 2,
    footerY
  );

  const fileName = `my-lotto-v3-${nextDrawNo || 'pick'}.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const isMobile =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  if (!isMobile) {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    link.click();
    return;
  }

  // 모바일: 1순위 네이티브 파일 공유(이미지 저장 포함), 2순위 꾹 눌러 저장 팝업
  canvas.toBlob(async (blob) => {
    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: title,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }
    }
    showMobileImageModal(dataUrl);
  }, 'image/png');
}