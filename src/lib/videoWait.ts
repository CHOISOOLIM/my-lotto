// 인스타·스레드가 영상을 받아 처리할 때까지 기다린다 (보통 30초~1분).

// 게시 전 단계에서 실패했다는 뜻. 아직 아무것도 올라가지 않았으므로 사진·글로 대신 올려도 중복되지 않는다.
export class VideoNotReadyError extends Error {}

const STEP = 5_000;
const LIMIT = 110_000; // 묶음 게시는 두 번 기다리므로 함수 제한(300초) 안에 들도록

export async function waitForVideo(check: () => Promise<{ state?: string; detail?: string }>): Promise<void> {
  for (let waited = 0; waited < LIMIT; waited += STEP) {
    await new Promise((r) => setTimeout(r, STEP));
    const { state, detail } = await check();
    if (state === 'FINISHED') return;
    if (state === 'ERROR' || state === 'EXPIRED') throw new Error(`영상 준비 실패: ${detail || state}`);
  }
  throw new Error('영상 준비 시간이 너무 오래 걸려요.');
}
