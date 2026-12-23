import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer, getServerPort, reddit, redis, scheduler, settings } from '@devvit/web/server';
import { start, step, type Deps } from './collect';
import subreddits from './generated/subreddits.json';

const deps: Deps = {
  subreddits,
  store: {
    get: (key) => redis.get(key),
    set: (key, value) => redis.set(key, value),
    count: async (key) => {
      const n = await redis.incrBy(key, 1);
      await redis.expire(key, 86400);
      return n;
    },
  },
  listNew: (subredditName, limit) => reddit.getNewPosts({ subredditName, limit, pageSize: 100 }),
  getPost: (id) => reddit.getPostById(id as `t3_${string}`),
  schedule: (data, runAt) => scheduler.runJob({ name: 'collect-step', data, runAt }),
  token: () => settings.get<string>('githubToken'),
  fetch: (...args) => fetch(...args),
  now: () => Date.now(),
  sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  log: (line) => console.log(`[수집] ${line}`),
};

async function readJSON(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// Devvit 은 Content-Length 가 없는 응답을 오류로 처리한다.
function writeJSON(res: ServerResponse, status: number, body: object): void {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(json) });
  res.end(json);
}

const routes: Record<string, (body: any) => Promise<object>> = {
  '/internal/triggers/changed': async () => { await start(deps, { force: true }); return { status: 'ok' }; },
  '/internal/scheduler/start': async () => { await start(deps); return {}; },
  '/internal/scheduler/step': async (body) => { await step(deps, body.data); return {}; },
  '/internal/menu/collect': async () => ({ showToast: (await start(deps)) ? 'Collection started. See the app logs.' : 'A collection is already running.' }),
};

const server = createServer(async (req, res) => {
  try {
    const body = await readJSON(req);
    const route = req.method === 'POST' ? routes[req.url ?? ''] : undefined;
    if (route) writeJSON(res, 200, await route(body));
    else writeJSON(res, 404, { status: 'not found' });
  } catch (err) {
    console.error('[수집] 처리 오류', err instanceof Error ? err.message : err);
    writeJSON(res, 500, { status: 'error' });
  }
});

server.on('error', (err) => console.error('[수집] 서버 오류', err.message));
server.listen(getServerPort());
