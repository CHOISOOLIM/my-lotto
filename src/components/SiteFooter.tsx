import Link from 'next/link';
import { SITE_NAME } from '../lib/site';

export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-800 mt-10 py-6 px-4 text-center text-xs text-slate-500 space-y-2">
      <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        <Link href="/draw" className="hover:text-slate-300">회차별 당첨번호</Link>
        <Link href="/guide" className="hover:text-slate-300">로또 안내</Link>
        <Link href="/about" className="hover:text-slate-300">사이트 소개</Link>
        <Link href="/privacy" className="hover:text-slate-300">개인정보처리방침</Link>
      </nav>
      <Link
        href="/contact"
        className="inline-block text-sm font-bold px-4 py-2 rounded-xl border border-indigo-400/50 bg-indigo-950/60 text-indigo-200 hover:bg-indigo-900/60"
      >
        💬 개발자에게 문의하기
      </Link>
      <p>
        로또 추첨은 완전한 무작위입니다. 이 사이트의 분석은 재미와 참고용이며 당첨을 보장하지 않습니다. 복권은 만 19세 이상만 구매할 수 있어요.
      </p>
      <p>
        © {SITE_NAME} · 동행복권과 관련 없는 개인 운영 사이트입니다.
      </p>
    </footer>
  );
}
