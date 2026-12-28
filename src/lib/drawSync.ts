import type { SupabaseClient } from '@supabase/supabase-js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

interface DrawRow {
  draw_no: number;
  draw_date: string;
  numbers: number[];
  bonus_no: number;
}

// 1) 공개 미러(smok95.github.io)에서 새 회차를 찾는다.
async function fromMirror(latestInDb: number): Promise<DrawRow[]> {
  const res = await fetch('https://smok95.github.io/lotto/results/all.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`미러 응답 ${res.status}`);
  const all: Array<{ draw_no: number; date: string; numbers: number[]; bonus_no: number }> = await res.json();
  return all
    .filter((d) => d.draw_no > latestInDb)
    .sort((a, b) => a.draw_no - b.draw_no)
    .map((d) => ({
      draw_no: d.draw_no,
      draw_date: d.date.slice(0, 10),
      numbers: [...d.numbers].sort((a, b) => a - b),
      bonus_no: d.bonus_no,
    }));
}

// 2) 미러가 아직 갱신되지 않았으면 동행복권 회차 조회로 다음 회차를 직접 받아 본다.
// (예전 주소 common.do?method=getLottoNumber 는 2026년 개편 뒤로 JSON을 주지 않는다)
async function fromOfficial(drawNo: number): Promise<{ row: DrawRow | null; note?: string }> {
  try {
    const res = await fetch(`https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=${drawNo}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        Referer: 'https://www.dhlottery.co.kr/lt645/result',
        'X-Requested-With': 'XMLHttpRequest',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { row: null, note: `동행복권 응답 ${res.status}` };
    const json = await res.json();
    const d = (json?.data?.list ?? []).find((x: { ltEpsd?: number }) => Number(x.ltEpsd) === drawNo);
    if (!d) return { row: null }; // 아직 추첨 전이거나 결과가 올라오지 않음
    const numbers = [d.tm1WnNo, d.tm2WnNo, d.tm3WnNo, d.tm4WnNo, d.tm5WnNo, d.tm6WnNo].map(Number);
    const bonus = Number(d.bnsWnNo);
    const date = String(d.ltRflYmd ?? '');
    const valid = [...numbers, bonus].every((n) => Number.isInteger(n) && n >= 1 && n <= 45) && new Set([...numbers, bonus]).size === 7;
    if (!valid || !/^\d{8}$/.test(date)) return { row: null, note: '동행복권 응답 형식이 달라졌어요.' };
    return {
      row: {
        draw_no: drawNo,
        draw_date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}`,
        numbers: numbers.sort((a, b) => a - b),
        bonus_no: bonus,
      },
    };
  } catch (e) {
    return { row: null, note: `동행복권 연결 실패: ${e instanceof Error ? e.message : e}` };
  }
}

// 새 회차를 찾아 lotto_draws에 저장하고, 새로 저장한 회차들을 돌려준다.
export async function syncNewDraws(supabase: Db): Promise<{ latestInDb: number; added: DrawRow[]; notes: string[] }> {
  const notes: string[] = [];
  const { data: latestRow, error } = await supabase
    .from('lotto_draws')
    .select('draw_no')
    .order('draw_no', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const latestInDb: number = latestRow ? latestRow.draw_no : 0;

  let rows: DrawRow[] = [];
  try {
    rows = await fromMirror(latestInDb);
  } catch (e) {
    notes.push(`미러 실패: ${e instanceof Error ? e.message : e}`);
  }

  if (rows.length === 0 && latestInDb > 0) {
    for (let n = latestInDb + 1; n <= latestInDb + 3; n++) {
      const { row, note } = await fromOfficial(n);
      if (note) notes.push(note);
      if (!row) break;
      rows.push(row);
    }
    if (rows.length > 0) notes.push('미러에 아직 없어 동행복권에서 직접 받았어요.');
  }

  if (rows.length > 0) {
    const { error: upErr } = await supabase.from('lotto_draws').upsert(rows, { onConflict: 'draw_no' });
    if (upErr) throw upErr;
  }
  return { latestInDb, added: rows, notes };
}
