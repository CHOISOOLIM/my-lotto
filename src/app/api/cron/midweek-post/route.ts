import { runSocialPost } from '@/lib/socialCron';

// 매주 수요일 낮 12시(KST)쯤: 재미 통계 글(주제가 매주 바뀜)을 스레드·인스타에 올린다.
export const maxDuration = 60;

export async function GET(request: Request) {
  return runSocialPost(request, 'stats');
}
