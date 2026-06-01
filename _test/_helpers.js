// 공통 e2e / unit 테스트 헬퍼 — Playwright 라이프사이클, 결과 누적, __mp_debug 대기
// Shared helpers for e2e / unit tests — Playwright lifecycle, result aggregation, __mp_debug wait
//
// test_features.js 와 test_units.js 가 동일 함수를 중복 정의하던 부담 제거
// (각 파일은 별도 node 프로세스로 실행되므로 모듈 스코프의 `results` 배열은 파일 단위로 격리됨)
// Eliminates duplication between test_features.js and test_units.js.
// (Each file runs as a separate node process, so the module-scoped `results` array stays isolated per file)

const { chromium } = require('playwright');

const BASE_URL = 'http://127.0.0.1:5500';
const DEBUG_URL = `${BASE_URL}/?debug=1`;

// LWC v4 차트 dispose 중 pending 콜백이 disposed series 에 접근하면서 발생하는 vendor race.
// 우리 코드는 모든 차트 작업을 try/catch 로 감싸 사용자 영향 0 — 회귀 노이즈만 차단.
// Known LWC v4 vendor race during chart disposal while a pending callback hits a removed series.
// Our code already wraps every chart op in try/catch, so user impact is nil — just suppress the noise.
const BENIGN_PAGEERRORS = [
  /Object is disposed/i
];

// 모든 assert 결과 누적 — runner 가 마지막에 요약 출력
// Aggregate every assertion result so the runner can summarize at the end
const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: !!cond, detail: detail || '' });
}

// Playwright 브라우저를 열어 fn 을 실행한 뒤 반드시 닫음. pageerror 는 allow-list 외엔 회귀로 기록
// Open a Playwright browser, run fn, always close. Page errors fail the test unless allow-listed
async function with_browser(fn) {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    const page = await context.newPage();
    // networkidle 도달이 Yahoo fetch (17 카드) 지연으로 30s 임박 → 60s 로 여유
    // networkidle can stack 17 Yahoo fetches near 30s; raise default to 60s
    page.setDefaultNavigationTimeout(60000);
    page.on('pageerror', (err) => {
      const msg = err && err.message ? err.message : String(err);
      if (BENIGN_PAGEERRORS.some((re) => re.test(msg))) return;
      check(`pageerror: ${msg}`, false);
    });
    await fn(page);
  } finally {
    await browser.close();
  }
}

// __mp_debug 가 노출될 때까지 대기 — unit 테스트 공통 진입점 (?debug=1 게이트)
// Wait until __mp_debug is exposed — common entry for unit tests (requires ?debug=1)
async function wait_for_debug(page) {
  await page.goto(DEBUG_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mp_debug && typeof window.__mp_debug.compute_sma === 'function',
    { timeout: 10000 }
  );
}

module.exports = {
  BASE_URL,
  DEBUG_URL,
  BENIGN_PAGEERRORS,
  results,
  check,
  with_browser,
  wait_for_debug
};
