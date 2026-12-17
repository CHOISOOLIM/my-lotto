import { runSocialPost } from '@/lib/socialCron';

// 매주 일요일 오전 9시(KST)쯤: 토요일 추첨 결과를 스레드·인스타에 올린다.
// (당첨번호는 일요일 새벽 1시 update-lotto 크론이 먼저 저장해 둔다)
export const maxDuration = 60;

export async function GET(request: Request) {
  return runSocialPost(request, 'result');
}
