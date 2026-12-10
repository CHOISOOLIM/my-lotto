'use client';

import { useState } from 'react';

const CATEGORIES = ['오류 제보', '데이터 정정 요청', '기능 제안', '광고·제휴', '기타'];

export default function ContactForm() {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [reply, setReply] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setErrorMsg('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, reply, message, website }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || '전송에 실패했습니다.');
      setStatus('done');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : '전송에 실패했습니다.');
    }
  }

  if (status === 'done') {
    return (
      <div className="bg-emerald-500/10 border border-emerald-400/40 rounded-xl p-4 text-sm text-emerald-200">
        문의가 접수되었습니다. 확인 후 답변드릴게요. 감사합니다!
      </div>
    );
  }

  const input =
    'w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400';

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label className="block space-y-1">
        <span className="text-xs text-slate-400">문의 종류</span>
        <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-slate-400">답장 받을 이메일 (선택)</span>
        <input
          className={input}
          type="email"
          maxLength={100}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="답장이 필요하면 적어 주세요"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-slate-400">문의 내용</span>
        <textarea
          className={`${input} min-h-32`}
          required
          minLength={5}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="회차 번호, 사용한 기기 등을 함께 적어 주시면 빠르게 확인할 수 있어요."
        />
      </label>
      {/* 스팸 방지용 숨김 칸 (사람은 보이지 않음) */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />
      {status === 'error' && <p className="text-xs text-rose-300">{errorMsg}</p>}
      <button
        type="submit"
        disabled={status === 'sending'}
        className="w-full bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm rounded-xl py-2.5"
      >
        {status === 'sending' ? '보내는 중...' : '문의 보내기'}
      </button>
      <p className="text-[11px] text-slate-500">
        보내신 내용은 답변을 위해서만 사용하며, 자세한 내용은{' '}
        <a href="/privacy" className="underline">개인정보처리방침</a>을 참고해 주세요.
      </p>
    </form>
  );
}
