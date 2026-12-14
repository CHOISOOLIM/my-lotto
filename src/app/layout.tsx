import type { Metadata } from 'next';
import './globals.css';
import { Analytics } from "@vercel/analytics/next";
import SiteFooter from "../components/SiteFooter";
import { SITE_NAME, SITE_URL } from "../lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${SITE_NAME} | 목표 등수별 번호 조합 & 당첨번호 조회`,
  description:
    '역대 로또 당첨번호 통계로 목표 등수별 번호 조합을 만들어 보고, 최근 100회 많이 나온 번호 TOP 15와 회차별 당첨번호를 무료로 확인하세요.',
  openGraph: {
    title: `🎯 ${SITE_NAME} — 이번 주 번호 조합 만들어 보기`,
    description:
      '역대 당첨번호 통계 + 독식 지수 + 최근 100회 많이 나온 번호 TOP 15',
    url: 'https://my-lotto-iota.vercel.app',
    siteName: SITE_NAME,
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