import type { Metadata } from 'next';
import { Suspense } from 'react';
import PicksView from '../../components/PicksView';
import { SITE_NAME } from '../../lib/site';

// 버튼을 눌러 만든 개인별 결과 화면이라 검색 결과에는 올리지 않는다.
export const metadata: Metadata = {
  title: `목표 등수 스타일 번호 조합 | ${SITE_NAME}`,
  robots: { index: false, follow: true },
};

export default function PicksPage() {
  return (
    <main className="min-h-screen px-4 py-6">
      <div className="max-w-2xl mx-auto">
        <Suspense fallback={<p className="text-sm text-slate-400">불러오는 중...</p>}>
          <PicksView />
        </Suspense>
      </div>
    </main>
  );
}
