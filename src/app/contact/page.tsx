import type { Metadata } from 'next';
import InfoPage, { Section } from '../../components/InfoPage';
import ContactForm from '../../components/ContactForm';
import { SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `문의하기 | ${SITE_NAME}`,
  description: `${SITE_NAME} 이용 중 오류 제보, 데이터 정정 요청, 제휴 문의 안내`,
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <InfoPage title="문의하기">
      <p>사이트 이용 중 궁금한 점이나 불편한 점이 있다면 아래 양식으로 남겨 주세요. 운영자에게 바로 전달됩니다.</p>

      <Section title="이런 내용을 보내 주세요">
        <ul className="list-disc pl-5 space-y-1">
          <li>당첨번호나 판매점 정보가 실제와 다를 때 (회차 번호를 함께 적어 주세요)</li>
          <li>화면이 깨지거나 기능이 작동하지 않을 때 (사용한 기기와 브라우저를 알려 주세요)</li>
          <li>새로운 기능 제안, 광고·제휴 문의</li>
        </ul>
      </Section>

      <Section title="문의 남기기">
        <ContactForm />
      </Section>
    </InfoPage>
  );
}
