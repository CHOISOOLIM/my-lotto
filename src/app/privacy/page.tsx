import type { Metadata } from 'next';
import InfoPage, { Section } from '../../components/InfoPage';
import { CONTACT_EMAIL, SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `개인정보처리방침 | ${SITE_NAME}`,
  description: `${SITE_NAME}의 개인정보 처리, 쿠키 및 광고에 관한 안내`,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <InfoPage title="개인정보처리방침">
      <p>
        {SITE_NAME}(이하 &quot;사이트&quot;)는 이용자의 개인정보를 소중히 여기며, 「개인정보 보호법」 등
        관련 법령을 지킵니다. 이 방침은 사이트가 어떤 정보를 어떻게 다루는지 알려 드립니다.
      </p>

      <Section title="1. 수집하는 개인정보">
        <p>
          사이트는 회원가입이 없으며, 이름·전화번호 같은 개인정보를 직접 입력받지 않습니다. 다만 다음 정보가
          자동으로 만들어지거나 이용자가 보낼 때 처리될 수 있습니다.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>접속 기록: IP 주소, 브라우저 종류, 방문 일시 (서비스 운영과 보안을 위한 서버 기록)</li>
          <li>문의 양식 이용 시: 문의 종류, 문의 내용, (적으신 경우) 답장 받을 이메일 주소</li>
        </ul>
      </Section>

      <Section title="2. 이용자 기기에만 저장되는 정보">
        <ul className="list-disc pl-5 space-y-1">
          <li>
            저장한 번호 조합: 이용자 브라우저(localStorage)에만 저장되며 사이트 서버로 전송되지 않습니다.
            브라우저 데이터를 지우면 함께 삭제됩니다.
          </li>
          <li>
            QR 스캔: 카메라 영상은 이용자 기기 안에서만 처리되며 저장하거나 서버로 전송하지 않습니다.
          </li>
        </ul>
      </Section>

      <Section title="3. 이용 목적">
        <ul className="list-disc pl-5 space-y-1">
          <li>사이트 제공, 오류 확인 및 보안 유지</li>
          <li>방문 통계 확인을 통한 서비스 개선</li>
          <li>문의에 대한 답변</li>
        </ul>
      </Section>

      <Section title="4. 보관 기간">
        <p>
          문의 내용은 답변 완료 후 1년 이내에 삭제합니다. 접속 기록은 아래 호스팅 업체의 보관 정책에 따라
          처리됩니다. 법령에 따라 보관해야 하는 경우에는 그 기간 동안 보관합니다.
        </p>
      </Section>

      <Section title="5. 외부 서비스와 쿠키">
        <p>사이트는 운영을 위해 다음 외부 서비스를 이용합니다.</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong className="text-white">Google 애드센스</strong>: 광고를 보여 주기 위해 Google과 그 파트너가
            쿠키를 사용해 이 사이트와 다른 사이트 방문 기록을 바탕으로 광고를 게재할 수 있습니다. 맞춤 광고는{' '}
            <a className="text-amber-400 underline" href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
              Google 광고 설정
            </a>
            에서 끌 수 있습니다. 자세한 내용은{' '}
            <a className="text-amber-400 underline" href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">
              Google 광고 정책
            </a>
            을 참고해 주세요.
          </li>
          <li>
            <strong className="text-white">쿠팡 파트너스</strong>: 제휴 링크를 누르면 쿠팡으로 이동하며, 쿠팡이
            구매 연결 여부를 확인하기 위해 쿠키를 사용할 수 있습니다.
          </li>
          <li>
            <strong className="text-white">Vercel</strong>(사이트 호스팅, 방문 통계): 쿠키 없이 익명 통계를 수집합니다.
          </li>
          <li>
            <strong className="text-white">텔레그램</strong>(문의 전달): 문의 양식에 적은 내용은 운영자가 확인할 수 있도록
            텔레그램 메신저(Telegram FZ-LLC, 해외 서버)를 통해 운영자에게 전달·보관됩니다.
          </li>
          <li>
            <strong className="text-white">Supabase</strong>(당첨번호 데이터베이스): 공개 당첨 정보만 저장하며
            이용자 개인정보는 저장하지 않습니다.
          </li>
        </ul>
        <p>
          쿠키는 브라우저 설정에서 거부하거나 삭제할 수 있습니다. 쿠키를 거부해도 사이트의 주요 기능은 이용할 수
          있습니다.
        </p>
      </Section>

      <Section title="6. 제3자 제공">
        <p>사이트는 법령에 따른 요청이 있는 경우를 제외하고 이용자의 개인정보를 제3자에게 제공하지 않습니다.</p>
      </Section>

      <Section title="7. 이용자의 권리">
        <p>
          이용자는 언제든지 자신의 개인정보 열람, 정정, 삭제, 처리 정지를 요청할 수 있습니다. 아래 연락처로
          요청하시면 지체 없이 처리하겠습니다.
        </p>
      </Section>

      <Section title="8. 개인정보 보호책임자 및 문의">
        <p>
          개인정보 관련 문의:{' '}
          <a className="text-amber-400 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
        <p className="text-xs text-slate-500">
          개인정보 침해 신고·상담: 개인정보침해신고센터(국번 없이 118), 개인정보분쟁조정위원회(1833-6972)
        </p>
      </Section>

      <Section title="9. 방침 변경">
        <p>이 방침이 바뀌면 이 페이지를 통해 알려 드립니다.</p>
        <p className="text-xs text-slate-500">시행일: 2026년 12월 10일</p>
      </Section>
    </InfoPage>
  );
}
