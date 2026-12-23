// 1단계 시험판: 앱이 설치되지 않은 게시판의 새 글을 읽을 수 있는지 로그로만 확인한다.
// 저장하거나 밖으로 보내는 것은 없다. 설치·업그레이드될 때 한 번씩 실행된다.
import { context, createServer, getServerPort, reddit } from '@devvit/web/server';

const SUBREDDITS = ['LocalLLaMA', 'StableDiffusion', 'singularity'];
const LIMIT = 5;

async function readTest(): Promise<void> {
  console.log(`[시험] 시작. 앱이 설치된 곳: r/${context.subredditName}`);
  let ok = 0;
  for (const name of SUBREDDITS) {
    try {
      const posts = await reddit.getNewPosts({ subredditName: name, limit: LIMIT, pageSize: LIMIT }).all();
      console.log(`[시험] r/${name}: ${posts.length}개 읽음`);
      for (const post of posts) console.log(`[시험]   ${post.createdAt.toISOString()} ${post.title}`);
      if (posts.length > 0) ok++;
    } catch (err) {
      console.error(`[시험] r/${name}: 실패 - ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  console.log(`[시험] 끝. ${SUBREDDITS.length}곳 중 ${ok}곳 성공`);
}

const server = createServer(async (req, res) => {
  req.resume();
  const known = req.method === 'POST' && req.url === '/internal/triggers/read-test';
  if (known) await readTest();
  res.writeHead(known ? 200 : 404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: known ? 'ok' : 'not found' }));
});

server.listen(getServerPort());
