// 1단계 시험판: 앱이 설치되지 않은 게시판의 새 글을 읽을 수 있는지 로그로만 확인한다.
// 저장하거나 밖으로 보내는 것은 없다. 설치·업그레이드될 때와 게시판 메뉴를 누를 때 실행된다.
import type { ServerResponse } from 'node:http';
import { context, createServer, getServerPort, reddit } from '@devvit/web/server';

const SUBREDDITS = ['LocalLLaMA', 'StableDiffusion', 'singularity'];
const LIMIT = 5;
// 요청 하나는 30초까지다. 한 곳이 멈춰도 설치가 실패하지 않게 한다.
const READ_TIMEOUT_MS = 7000;

async function readNew(name: string) {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${READ_TIMEOUT_MS / 1000}초 안에 응답 없음`)), READ_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      reddit.getNewPosts({ subredditName: name, limit: LIMIT, pageSize: LIMIT }).all(),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function readTest(): Promise<string> {
  console.log(`[시험] 시작. 앱이 설치된 곳: r/${context.subredditName}`);
  let ok = 0;
  for (const name of SUBREDDITS) {
    try {
      const posts = await readNew(name);
      console.log(`[시험] r/${name}: ${posts.length}개 읽음`);
      for (const post of posts) console.log(`[시험]   ${post.createdAt.toISOString()} ${post.title}`);
      if (posts.length > 0) ok++;
    } catch (err) {
      console.error(`[시험] r/${name}: 실패 - ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const summary = `${SUBREDDITS.length}곳 중 ${ok}곳 성공`;
  console.log(`[시험] 끝. ${summary}`);
  return summary;
}

// Devvit 은 Content-Length 가 없는 응답을 오류로 처리한다.
function writeJSON(res: ServerResponse, status: number, body: object): void {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(json) });
  res.end(json);
}

const server = createServer(async (req, res) => {
  req.resume();
  try {
    if (req.method === 'POST' && req.url === '/internal/triggers/read-test') {
      await readTest();
      writeJSON(res, 200, { status: 'ok' });
    } else if (req.method === 'POST' && req.url === '/internal/menu/read-test') {
      writeJSON(res, 200, { showToast: `[시험] ${await readTest()}` });
    } else {
      writeJSON(res, 404, { status: 'not found' });
    }
  } catch (err) {
    console.error('[시험] 처리 오류', err);
    writeJSON(res, 500, { status: 'error' });
  }
});

server.on('error', (err) => console.error('[시험] 서버 오류', err));
server.listen(getServerPort());
