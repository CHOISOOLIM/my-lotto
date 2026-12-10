import type { Metadata } from 'next';
import InfoPage, { Section } from '../../components/InfoPage';
import { CONTACT_EMAIL, SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `사이트 소개 | ${SITE_NAME}`,
  description: '역대 로또 당첨번호 통계를 바탕으로 번호 조합을 만들어 보고, 당첨번호와 당첨 판매점을 확인할 수 있는 무료 사이트입니다.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <InfoPage title="사이트 소개">
      <p>
        {SITE_NAME}는 로또 6/45의 역대 당첨번호를 정리하고, 그 통계를 바탕으로 번호 조합을 재미있게
        만들어 볼 수 있는 무료 사이트입니다. 회원가입 없이 누구나 사용할 수 있습니다.
      </p>

      <Section title="제공하는 기능">
        <ul className="list-disc pl-5 space-y-1">
          <li>목표 등수별 번호 조합 만들기 (역대 전체 회차 통계와 최근 추세 반영)</li>
          <li>당첨금 독식 지수(S/A/B): 많은 사람이 고르는 번호 패턴을 피했는지 알려주는 지표</li>
          <li>AI 조합과 자동 번호를 과거 회차에 넣어 비교해 보는 모의 시뮬레이터</li>
          <li>회차별 당첨번호 조회, 구매 용지 QR 스캔으로 내 번호 맞춰보기</li>
          <li>1·2등 당첨 판매점 조회</li>
        </ul>
      </Section>

      <Section title="데이터 출처와 업데이트">
        <p>
          당첨번호와 당첨 판매점 정보는 공개된 추첨 결과를 모아 정리한 것이며, 매주 토요일 추첨 후
          자동으로 업데이트됩니다. 정확한 정보는 동행복권 공식 홈페이지에서 한 번 더 확인해 주세요.
        </p>
      </Section>

      <Section title="꼭 알아두세요">
        <p>
          로또 추첨은 매 회차 완전히 무작위로 진행되며, 과거 통계가 다음 회차 결과를 예측하지는 못합니다.
          이 사이트의 모든 분석과 조합은 재미와 참고용이며 당첨을 보장하지 않습니다. 복권은 여유 자금
          안에서 즐겨 주세요. 도박 문제로 어려움이 있다면 한국도박문제예방치유원(국번 없이 1336)에서
          무료 상담을 받을 수 있습니다.
        </p>
        <p>이 사이트는 동행복권 및 복권위원회와 관련 없는 개인이 운영합니다.</p>
      </Section>

      <Section title="운영 및 수익">
        <p>
          서버 운영비 마련을 위해 Google 애드센스 광고와 쿠팡 파트너스 제휴 링크를 사용합니다. 제휴 링크를
          통해 구매하시면 운영자가 일정액의 수수료를 받을 수 있으며, 구매자에게 추가 비용은 없습니다.
        </p>
      </Section>

      <Section title="문의">
        <p>
          오류 제보나 제안은 <a className="text-amber-400 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          로 보내 주세요.
        </p>
      </Section>
    </InfoPage>
  );
}
