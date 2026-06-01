// Market Point local server
// Market Point 로컬 서버
//
// Responsibilities / 역할:
//   1) Serve static files (index.html, styles.css, widgets.js)
//   2) Proxy Yahoo Finance chart API to bypass CORS
//   3) Simple in-memory cache to avoid hammering Yahoo
//
// Run with: node server.js
// 실행: node server.js

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = 5500;
const HOST = '127.0.0.1';
const ROOT = __dirname;

// Static MIME map / 정적 파일 MIME 매핑
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// In-memory LRU cache: key = `${symbol}|${range}|${interval}` → { ts, payload }
// Map iteration order = insertion order, so deleting the first key evicts LRU.
// 인메모리 LRU 캐시. Map 의 insertion order 를 이용해 가장 오래된 키를 제거.
const CACHE = new Map();
const CACHE_TTL_MS = 30 * 1000;
const CACHE_MAX_ENTRIES = 500;

// 임의 TTL 로 LRU touch 동반 조회 — quote/search 가 각자의 TTL 로 공유 사용
// TTL-parameterized LRU-touch lookup — quote/search share this with their own TTLs
function cache_get_with_ttl(key, ttlMs) {
  const entry = CACHE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ttlMs) {
    CACHE.delete(key);
    return null;
  }
  // touch — 최근 사용으로 재정렬
  // Refresh insertion order so LRU eviction works
  CACHE.delete(key);
  CACHE.set(key, entry);
  return entry.payload;
}

function cache_get(key) {
  return cache_get_with_ttl(key, CACHE_TTL_MS);
}

function cache_set(key, payload) {
  CACHE.set(key, { ts: Date.now(), payload });
  if (CACHE.size > CACHE_MAX_ENTRIES) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
}

// Per-IP sliding-window rate limit for /api/quote and /api/search.
// Loopback (127.0.0.1 / ::1) is exempt — dev usage hits the cap easily and
// the rate-limit exists to protect Yahoo, not the local dev.
// 로컬(127.0.0.1/::1)은 면제. rate limit 의 목적은 Yahoo 차단 방지지 로컬 보호 X.
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 600;
const RATE_LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const RATE_HITS = new Map(); // ip → number[] of request timestamps
// IP 키 수가 임계치 초과 시 만료된 항목 일괄 정리 (메모리 누수 방지)
// Prune expired entries when the IP-key count exceeds this threshold
const RATE_CLEANUP_THRESHOLD = 256;

// Yahoo Finance 심볼 패턴 — 영숫자/^/=/./_/- + 30자 상한
// Yahoo Finance symbol pattern: alnum + ^ = . _ - / 30-char cap
const SYMBOL_PATTERN = /^[A-Za-z0-9^=._-]{1,30}$/;

function rate_limit_check(ip) {
  if (RATE_LOOPBACK.has(ip)) return true;
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const hits = RATE_HITS.get(ip) || [];
  // 슬라이딩 윈도우: cutoff 이전 호출 폐기
  // Drop hits older than the window
  let i = 0;
  while (i < hits.length && hits[i] < cutoff) i++;
  const recent = i > 0 ? hits.slice(i) : hits;
  if (recent.length >= RATE_MAX) {
    RATE_HITS.set(ip, recent);
    return false;
  }
  recent.push(now);
  RATE_HITS.set(ip, recent);

  // 윈도우 외 IP 누적 방지 — 주기적으로 빈/오래된 키 청소
  // Prevent IP-key buildup: periodically prune empty/expired entries
  if (RATE_HITS.size > RATE_CLEANUP_THRESHOLD) {
    for (const [k, v] of RATE_HITS) {
      if (k === ip) continue;
      let j = 0;
      while (j < v.length && v[j] < cutoff) j++;
      if (j >= v.length) RATE_HITS.delete(k);
    }
  }
  return true;
}

// CSP 제외한 정적 보안 헤더 — CSP 는 nonce 가 들어가므로 매 요청마다 동적으로 빌드
// Static security headers (CSP built per-request with a nonce)
const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

// strict CSP: 인라인 script 는 'nonce-...' 로만 허용 ('unsafe-inline' 제거)
// style 은 LWC 가 inline style 을 다수 생성하므로 'unsafe-inline' 유지
// Strict CSP: inline scripts allowed only via nonce; style inline kept (LWC injects)
function build_csp(nonce) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://unpkg.com`,
    // Pretendard 폰트 CSS (cdn.jsdelivr.net) 허용 — woff2 파일도 같은 origin
    // Allow Pretendard font CSS from cdn.jsdelivr.net (woff2 files served from same origin)
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "font-src 'self' https://cdn.jsdelivr.net data:",
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    // object/embed 차단 + form action 자기 origin 으로 제한 (CSP 강화)
    // Block object/embed + restrict form actions to same origin (CSP hardening)
    "object-src 'none'",
    "form-action 'self'"
  ].join('; ');
}

// 매 요청마다 base64 nonce 생성 — CSP 와 HTML 인라인 script 둘 다 같은 값 사용
// Per-request base64 nonce (shared between CSP header and inline script attribute)
function generate_nonce() {
  return crypto.randomBytes(16).toString('base64');
}

function apply_security_headers(res, nonce) {
  for (const [k, v] of Object.entries(BASE_SECURITY_HEADERS)) {
    res.setHeader(k, v);
  }
  if (nonce) {
    res.setHeader('Content-Security-Policy', build_csp(nonce));
  }
}

// Accept-Encoding 에 gzip 있으면 압축 — 1KB 미만은 오버헤드라 그대로
// gzip-compress when client supports it; skip for tiny payloads (overhead > savings)
const GZIP_MIN_BYTES = 1024;
function maybe_gzip(req, body) {
  const accept = req && req.headers && req.headers['accept-encoding'] ? String(req.headers['accept-encoding']) : '';
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  if (buf.length < GZIP_MIN_BYTES || !/\bgzip\b/.test(accept)) {
    return { body: buf, encoding: null };
  }
  try {
    return { body: zlib.gzipSync(buf), encoding: 'gzip' };
  } catch (err) {
    console.error('[gzip] 압축 실패', err);
    return { body: buf, encoding: null };
  }
}

// Yahoo Finance chart API base
// 야후 파이낸스 차트 API 베이스
const YAHOO_HOST = 'query1.finance.yahoo.com';
const YAHOO_PATH = '/v8/finance/chart/';

// Yahoo Finance search API — 개별종목 탭의 티커 검색에서 사용
// Yahoo Finance search API — powers the ticker search in the Stocks tab
const YAHOO_SEARCH_HOST = 'query2.finance.yahoo.com';
const YAHOO_SEARCH_PATH = '/v1/finance/search';
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_QUERY_MAX_LEN = 50;

// Allowed query parameters with sane defaults
// 허용 쿼리 파라미터 + 기본값
const ALLOWED_RANGES = new Set([
  '1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'ytd', 'max'
]);
const ALLOWED_INTERVALS = new Set([
  '1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h',
  '1d', '5d', '1wk', '1mo', '3mo'
]);

// Fetch JSON from Yahoo
// 야후에서 JSON 가져오기
// rangeSpec is either { range } or { period1, period2 } - mutually exclusive
// rangeSpec 은 { range } 또는 { period1, period2 } 중 하나
function fetch_yahoo(symbol, rangeSpec, interval) {
  return new Promise((resolve, reject) => {
    let query = `?interval=${encodeURIComponent(interval)}`;
    if (rangeSpec.range) {
      query += `&range=${encodeURIComponent(rangeSpec.range)}`;
    } else {
      query += `&period1=${rangeSpec.period1}&period2=${rangeSpec.period2}`;
    }
    // Pre/post 마켓 tradingPeriods 를 응답에 포함 — intraday tooltip 의 PRE/POST 라벨용 (A5)
    // Include pre/post tradingPeriods so the intraday tooltip can show PRE/POST (A5)
    query += '&includePrePost=true';
    const pathPart = YAHOO_PATH + encodeURIComponent(symbol) + query;
    const options = {
      hostname: YAHOO_HOST,
      path: pathPart,
      method: 'GET',
      headers: {
        // Yahoo blocks default Node UA; pretend to be a browser
        // Yahoo 가 기본 Node UA 차단하므로 브라우저 UA 위장
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    };
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`Yahoo HTTP ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error('Yahoo response parse error'));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => {
      req.destroy(new Error('Yahoo request timeout'));
    });
    req.end();
  });
}

// Fetch ticker search results from Yahoo
// Yahoo 에서 종목 검색 결과 가져오기
function fetch_yahoo_search(query) {
  return new Promise((resolve, reject) => {
    const params = `?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0&lang=en-US&region=US`;
    const options = {
      hostname: YAHOO_SEARCH_HOST,
      path: YAHOO_SEARCH_PATH + params,
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    };
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`Yahoo search HTTP ${res.statusCode}`));
          return;
        }
        try { resolve(JSON.parse(body)); }
        catch (err) { reject(new Error('Yahoo search response parse error')); }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => {
      req.destroy(new Error('Yahoo search request timeout'));
    });
    req.end();
  });
}

// JSON response helper — nonce 생성 + Accept-Encoding 따라 gzip 적용
// JSON helper: generates a nonce, applies CSP, and gzips when supported
function send_json(req, res, status, payload) {
  const raw = JSON.stringify(payload);
  const nonce = generate_nonce();
  apply_security_headers(res, nonce);
  const { body, encoding } = maybe_gzip(req, raw);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'Vary': 'Accept-Encoding'
  };
  if (encoding) headers['Content-Encoding'] = encoding;
  res.writeHead(status, headers);
  res.end(body);
}

// API: /api/quote?symbol=^GSPC&range=1mo&interval=1d
//      /api/quote?symbol=^GSPC&period1=171...&period2=172...&interval=1h
// 차트 데이터 프록시 - range 또는 period1/period2 둘 중 하나 사용
async function handle_quote(req, res, query) {
  // Rate limit per remote IP — guards Yahoo from us being blocked
  // 원격 IP 별 rate limit — Yahoo 차단 방지
  const ip = req.socket.remoteAddress || 'unknown';
  if (!rate_limit_check(ip)) {
    res.setHeader('Retry-After', String(Math.ceil(RATE_WINDOW_MS / 1000)));
    send_json(req, res, 429, { error: 'rate limited' });
    return;
  }

  const symbol = (query.symbol || '').trim();
  const interval = (query.interval || '1d').trim();
  const rawPeriod1 = query.period1;
  const rawPeriod2 = query.period2;

  // 심볼 화이트리스트 패턴 — Yahoo 가 허용하는 모든 케이스 커버 (^GSPC, NQ=F, 005930.KS 등)
  // 길이 30자 상한 + 영숫자/^/=/./_/- 만 허용 (SSRF/이상 호출 방어)
  // Whitelist pattern covering all Yahoo symbols (^GSPC, NQ=F, 005930.KS, etc.)
  // 30-char cap + alnum/^/=/./_/- only (defends against SSRF / abnormal calls)
  if (symbol && !SYMBOL_PATTERN.test(symbol)) {
    send_json(req, res, 400, { error: 'invalid symbol' });
    return;
  }

  if (!symbol) {
    send_json(req, res, 400, { error: 'symbol parameter required' });
    return;
  }
  if (!ALLOWED_INTERVALS.has(interval)) {
    // 거부된 입력값을 그대로 응답에 echo 하지 않음 (정보노출/반사 방어 — 404 path echo 회피와 동일 정책)
    // Do not echo the rejected input back (info-disclosure / reflection guard — same policy as the 404 path echo avoidance)
    send_json(req, res, 400, { error: 'unsupported interval' });
    return;
  }

  // Prefer period1/period2 when both provided; otherwise fall back to range
  // period1/period2 가 모두 주어지면 우선 사용, 아니면 range 사용
  let rangeSpec;
  let cacheKey;
  if (rawPeriod1 && rawPeriod2) {
    const p1 = Math.floor(Number(rawPeriod1));
    const p2 = Math.floor(Number(rawPeriod2));
    if (!Number.isFinite(p1) || !Number.isFinite(p2) || p1 >= p2 || p1 < 0) {
      send_json(req, res, 400, { error: 'invalid period1/period2' });
      return;
    }
    rangeSpec = { period1: p1, period2: p2 };
    cacheKey = `${symbol}|p${p1}-${p2}|${interval}`;
  } else {
    const range = (query.range || '1mo').trim();
    if (!ALLOWED_RANGES.has(range)) {
      // 거부된 입력값 echo 안 함 (위 interval 과 동일 정책)
      // Do not echo the rejected input back (same policy as interval above)
      send_json(req, res, 400, { error: 'unsupported range' });
      return;
    }
    rangeSpec = { range };
    cacheKey = `${symbol}|${range}|${interval}`;
  }

  const cached = cache_get(cacheKey);
  if (cached) {
    send_json(req, res, 200, cached);
    return;
  }

  try {
    const data = await fetch_yahoo(symbol, rangeSpec, interval);
    cache_set(cacheKey, data);
    send_json(req, res, 200, data);
  } catch (err) {
    // Server-side: full error log for debugging.
    // Client-side: opaque error to avoid leaking upstream behaviour.
    // 200 + error payload — 브라우저 콘솔에 빨간 GET error 가 표시되지 않도록.
    // 클라이언트가 json.error 를 검사해 retry/exhausted 처리.
    // 200 with error payload keeps the browser console clean of red GET errors;
    // client inspects json.error and triggers retry/exhausted logic.
    console.error(`[quote] ${symbol} failed: ${err.message}`);
    send_json(req, res, 200, { error: 'upstream_fetch_failed', symbol });
  }
}

// API: /api/search?q=AAPL
// 종목 검색 프록시 — 결과는 5분 캐시 (LRU 공용)
async function handle_search(req, res, query) {
  // 동일 rate limit bucket 사용 (Yahoo 차단 방지 공통 정책)
  // Share the same per-IP rate limit pool as /api/quote
  const ip = req.socket.remoteAddress || 'unknown';
  if (!rate_limit_check(ip)) {
    res.setHeader('Retry-After', String(Math.ceil(RATE_WINDOW_MS / 1000)));
    send_json(req, res, 429, { error: 'rate limited' });
    return;
  }

  const q = (query.q || '').trim();
  if (!q) {
    send_json(req, res, 400, { error: 'q parameter required' });
    return;
  }
  if (q.length > SEARCH_QUERY_MAX_LEN) {
    send_json(req, res, 400, { error: 'q too long' });
    return;
  }

  const cacheKey = `search|${q.toLowerCase()}`;
  // SEARCH_CACHE_TTL_MS 로 LRU touch 동반 조회 — quote/search 모두 동일 cache 정책 (이전엔 search 만 touch 누락)
  // Same LRU-touch path as quote (uses SEARCH_CACHE_TTL_MS); previously search skipped the touch
  const cached = cache_get_with_ttl(cacheKey, SEARCH_CACHE_TTL_MS);
  if (cached) {
    send_json(req, res, 200, cached);
    return;
  }

  try {
    const data = await fetch_yahoo_search(q);
    // 응답 슬림화: 클라이언트가 쓰는 필드만 노출
    // Slim payload — expose only fields the client uses
    const quotes = Array.isArray(data && data.quotes) ? data.quotes : [];
    const slim = quotes
      .filter((it) => it && typeof it.symbol === 'string')
      .slice(0, 10)
      .map((it) => ({
        symbol: it.symbol,
        shortname: it.shortname || null,
        longname: it.longname || null,
        exchange: it.exchange || null,
        quoteType: it.quoteType || null
      }));
    const payload = { query: q, results: slim };
    cache_set(cacheKey, payload);
    send_json(req, res, 200, payload);
  } catch (err) {
    // 200 + error payload — 브라우저 콘솔 GET error 회피 (quote 와 동일 패턴)
    // 200 with error payload to keep the browser console clean (same as quote)
    console.error(`[search] "${q}" failed: ${err.message}`);
    send_json(req, res, 200, { error: 'upstream_fetch_failed', query: q });
  }
}

// Static file handler with simple path traversal guard
// 정적 파일 핸들러 + path traversal 방어 + nonce 주입 + gzip
function serve_static(req, res, pathname) {
  let safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(ROOT, safePath));

  // Reject paths that escape ROOT
  // ROOT 밖으로 벗어나는 경로 차단
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    const nonce = generate_nonce();
    apply_security_headers(res, nonce);
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      // 요청 경로를 응답에 반영하지 않음 (정보 노출 방지)
      // Do not echo the requested path back (information disclosure)
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    let payload = data;
    // HTML 의 모든 <script> 태그에 nonce 속성 주입 (인라인 + 외부 모두)
    // case-insensitive + 공백/개행/탭 모두 허용 (예: `<SCRIPT\n  src=…>` 형태도 처리)
    // Inject nonce attribute into every <script> tag (inline + external).
    // Case-insensitive + tolerates any whitespace before attributes (e.g. `<SCRIPT\n  src=…>`)
    if (ext === '.html') {
      // negative lookahead — 이미 nonce 속성이 있는 `<script nonce="...">` 태그는 건너뜀
      // (현재 source 에는 pre-nonced 태그 없음. 향후 server-side templating 도입 시 double-inject 차단)
      // Negative lookahead skips tags that already have a nonce attribute
      // (no pre-nonced tags in current source — guards against future server-side templating that might embed one)
      const html = data.toString('utf8').replace(/<script(?!\s+nonce=)([\s>])/gi, `<script nonce="${nonce}"$1`);
      payload = Buffer.from(html, 'utf8');
    }
    const { body, encoding } = maybe_gzip(req, payload);
    const headers = {
      'Content-Type': mime,
      'Content-Length': body.length,
      'Vary': 'Accept-Encoding'
    };
    if (encoding) headers['Content-Encoding'] = encoding;
    // HTML 은 매 요청 nonce 가 달라야 하므로 no-store
    // HTML must not be cached (nonce changes per response)
    if (ext === '.html') headers['Cache-Control'] = 'no-store';
    res.writeHead(200, headers);
    res.end(body);
  });
}

const server = http.createServer((req, res) => {
  // WHATWG URL — req.url 은 path-only 라 dummy origin 으로 합성
  // WHATWG URL needs an origin; req.url is path-only so use a dummy base
  const parsed = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsed.pathname || '/';
  const query = Object.fromEntries(parsed.searchParams);

  if (pathname === '/api/quote') {
    handle_quote(req, res, query).catch((err) => {
      console.error('[quote] unhandled', err);
      send_json(req, res, 500, { error: 'internal error' });
    });
    return;
  }

  if (pathname === '/api/search') {
    handle_search(req, res, query).catch((err) => {
      console.error('[search] unhandled', err);
      send_json(req, res, 500, { error: 'internal error' });
    });
    return;
  }

  serve_static(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`Market Point server running at http://${HOST}:${PORT}`);
  console.log('Press Ctrl+C to stop');
});
