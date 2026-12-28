import { runSocialPost } from '@/lib/socialCron';

// 일요일 9시·14시·20시, 월요일 14시(KST)쯤: 토요일 추첨 결과를 스레드·인스타에 올린다.
// 이미 올린 회차는 건너뛰므로 보통 9시에 한 번만 올라가고, 나머지는 번호나 영상이 늦을 때를 위한 재시도다.
// (당첨번호는 일요일 새벽 1시 update-lotto 크론이 먼저 저장해 둔다)
export const maxDuration = 300; // 인스타·스레드의 영상 처리를 기다린다

export async function GET(request: Request) {
  return runSocialPost(request, 'result');
}
