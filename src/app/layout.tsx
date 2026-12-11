import type { Metadata } from 'next';
import './globals.css';
import { Analytics } from "@vercel/analytics/next";
import SiteFooter from "../components/SiteFooter";
import { SITE_URL } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'AI 로또 분석기 v3 | 목표 등수별 조합 & 당첨금 독식 지수',
  description:
    '역대 전체 회차 장단기 통계와 독식 배당 지수(S/A/B)로 최적의 로또 조합을 추출하고, 최근 100회 많이 나온 번호 TOP 10까지 무료로 확인하세요.',
  openGraph: {
    title: '🎯 AI 로또 분석기 v3 — 이번 주 독식 S등급 조합 뽑기',
    description:
      '장단기 통계 + 당첨금 독식 지수 분석 + 최근 100회 많이 나온 번호 TOP 10 무료 제공',
    url: 'https://my-lotto-iota.vercel.app',
    siteName: 'AI 로또 분석기 v3',
    locale: 'ko_KR',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7260186338959787"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-[#070b14] text-slate-100 antialiased">
        {children}
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}