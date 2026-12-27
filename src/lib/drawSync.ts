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
async function fromOfficial(drawNo: number): Promise<DrawRow | null> {
  try {
    const res = await fetch(`https://www.dhlottery.co.kr/common.do?method=getLottoNumber&drwNo=${drawNo}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    if (!j || j.returnValue !== 'success') return null;
    const numbers = [j.drwtNo1, j.drwtNo2, j.drwtNo3, j.drwtNo4, j.drwtNo5, j.drwtNo6].map(Number);
    if (numbers.some((n) => !n) || !j.bnusNo || !j.drwNoDate) return null;
    return {
      draw_no: Number(j.drwNo) || drawNo,
      draw_date: String(j.drwNoDate).slice(0, 10),
      numbers: numbers.sort((a, b) => a - b),
      bonus_no: Number(j.bnusNo),
    };
  } catch {
    return null;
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
      const row = await fromOfficial(n);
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
