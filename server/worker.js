// 방문자 수를 세는 Cloudflare Worker. 날짜별 숫자만 남기고 IP, 쿠키, 브라우저 정보는 저장하지 않습니다.
// POST /today 는 하나 더하고, GET /today 는 읽기만 합니다. 둘 다 { today, total } 을 돌려줍니다.
const BOT = /bot|crawl|spider|slurp|headless|preview|lighthouse|facebookexternalhit/i;
const ADD = "INSERT INTO visits (day, n) VALUES (?1, 1), ('all', 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 RETURNING day, n";
const READ = "SELECT day, n FROM visits WHERE day IN (?1, 'all')";

// 하루는 한국 시간 자정에 바뀝니다.
const dayOf = (now) => new Date(now + 9 * 36e5).toISOString().slice(0, 10);

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': env.ORIGIN, Vary: 'Origin', 'Cache-Control': 'no-store' };
    const reply = (body, status = 200) => Response.json(body, { status, headers });
    if (new URL(request.url).pathname !== '/today') return reply({ error: 'not found' }, 404);
    if (request.method !== 'GET' && request.method !== 'POST') return reply({ error: 'method' }, 405);

    const day = dayOf(Date.now());
    const add = request.method === 'POST'
      && request.headers.get('Origin') === env.ORIGIN
      && !BOT.test(request.headers.get('User-Agent') || 'bot');
    try {
      // 한 주소에서 1분에 열 번까지만 더합니다. 횟수는 Cloudflare가 잠깐 세고 버립니다.
      const ok = add && (await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || '' })).success;
      const { results } = await env.DB.prepare(ok ? ADD : READ).bind(day).all();
      const n = (key) => results.find((row) => row.day === key)?.n || 0;
      return reply({ today: n(day), total: n('all') });
    } catch {
      return reply({ error: 'unavailable' }, 503);
    }
  },
};
