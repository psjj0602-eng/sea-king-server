// 승레거시 멀티플레이 서버 (Node 기본 기능만 사용, 외부 패키지 없음)
// 플레이어가 주기적으로 자기 상태를 POST하고, GET으로 다른 플레이어 목록을 받습니다.
const http = require('http');

const PORT = process.env.PORT || 3000;
const TTL = 5000; // 5초 동안 소식이 없으면 접속 끊김으로 간주
const peers = new Map(); // id -> { data, seen }

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function send(res, code, obj) {
  cors(res);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function prune() {
  const now = Date.now();
  for (const [id, p] of peers) if (now - p.seen > TTL) peers.delete(id);
}
setInterval(prune, 2000);

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); return res.end(); }

  // 상태 확인용
  if (req.method === 'GET' && req.url === '/') {
    return send(res, 200, { ok: true, online: peers.size });
  }

  // 내 상태 보내기: { id, name, x, y, ... }
  if (req.method === 'POST' && req.url === '/presence') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 300000) req.destroy(); });
    req.on('end', () => {
      let d;
      try { d = JSON.parse(body); } catch { return send(res, 400, { error: 'bad json' }); }
      if (typeof d.id !== 'string' || !/^[a-z0-9]{3,16}$/.test(d.id)) {
        return send(res, 400, { error: 'bad id' });
      }
      peers.set(d.id, { data: d, seen: Date.now() });
      send(res, 200, { ok: true });
    });
    return;
  }

  // 접속 중인 다른 플레이어 목록
  if (req.method === 'GET' && req.url === '/peers') {
    prune();
    return send(res, 200, { peers: [...peers.values()].map((p) => p.data) });
  }

  send(res, 404, { error: 'not found' });
});

server.listen(PORT, () => console.log('sea-king server on port ' + PORT));
