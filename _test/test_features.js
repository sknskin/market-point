// Playwright e2e for the post-B3 Market Point feature set.
// Market Point 의 테마/언어/탭/즐겨찾기/모달 기능 e2e
//
// Run: node test_features.js  (server must be live at 127.0.0.1:5500)
// 실행: node test_features.js  (서버가 127.0.0.1:5500 에 떠있어야 함)

// 공통 헬퍼 — _test/_helpers.js 에서 with_browser / check / results / BENIGN_PAGEERRORS / URL 제공
// Shared helpers — _test/_helpers.js provides with_browser, check, results, BENIGN_PAGEERRORS, URL
const { BASE_URL: URL, DEBUG_URL, results, check, with_browser } = require('./_helpers');

async function test_theme_toggle(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  const initial = await page.getAttribute('html', 'data-theme');
  check('theme:initial-attr-present', initial === 'dark' || initial === 'light', `got=${initial}`);

  await page.click('#theme-toggle');
  await page.waitForFunction((prev) => document.documentElement.getAttribute('data-theme') !== prev, initial);
  const after = await page.getAttribute('html', 'data-theme');
  check('theme:toggled', after !== initial, `${initial} → ${after}`);

  const stored = await page.evaluate(() => localStorage.getItem('mp-theme'));
  check('theme:persisted', stored === after, `stored=${stored}`);
}

async function test_lang_toggle(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  const langBefore = await page.getAttribute('html', 'lang');
  const subtitleBefore = await page.textContent('[data-i18n="subtitle"]');
  const metaDescBefore = await page.getAttribute('meta[name="description"]', 'content');
  await page.click('#lang-toggle');
  await page.waitForFunction((prev) => document.documentElement.getAttribute('lang') !== prev, langBefore);
  const langAfter = await page.getAttribute('html', 'lang');
  const subtitleAfter = await page.textContent('[data-i18n="subtitle"]');
  const metaDescAfter = await page.getAttribute('meta[name="description"]', 'content');
  check('lang:html-attr-changed', langAfter !== langBefore, `${langBefore} → ${langAfter}`);
  check('lang:subtitle-text-changed', subtitleAfter !== subtitleBefore, `"${subtitleBefore}" → "${subtitleAfter}"`);
  // Bundle F: meta description 도 언어와 함께 갱신되어야 함 (사회적 공유 시 노출)
  // Bundle F: meta description must follow the language toggle (for social shares)
  check('lang:meta-description-updated', metaDescAfter !== metaDescBefore, `"${metaDescBefore}" → "${metaDescAfter}"`);
  const stored = await page.evaluate(() => localStorage.getItem('mp-lang'));
  check('lang:persisted', stored === langAfter, `stored=${stored}`);
}

async function test_tab_keyboard_nav(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  // 초기 탭 (지수) 에 포커스
  // Focus initial tab (Indices)
  await page.focus('.tab[data-tab="indices"]');
  await page.keyboard.press('ArrowRight');
  const active = await page.evaluate(() => document.activeElement && document.activeElement.dataset.tab);
  check('tabs:arrow-right-moved-focus', active === 'fx', `got=${active}`);
  // 활성 탭도 변경됐는지 (aria-selected)
  // Selected tab should have moved as well
  const selected = await page.getAttribute('[aria-selected="true"]', 'data-tab');
  check('tabs:arrow-right-activated', selected === 'fx', `selected=${selected}`);
}

async function test_favorite_toggle(page) {
  // 시작 전 localStorage 정리
  // Clear before run
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-watchlist'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // 지수 탭의 첫 카드의 ★ 클릭
  // Click the first card's star in the indices tab
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__fav');
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__fav');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-watchlist') || '[]'));
  check('favorites:added-to-localStorage', Array.isArray(stored) && stored.length === 1, `len=${stored.length}`);

  // 즐겨찾기 탭으로 이동 — 1개 카드 보여야 함
  // Switch to favorites tab — should render 1 card
  await page.click('.tab[data-tab="favorites"]');
  await page.waitForSelector('[data-grid="favorites"] .chart-card', { timeout: 5000 });
  const favCount = await page.$$eval('[data-grid="favorites"] .chart-card', (els) => els.length);
  check('favorites:rendered-card-count', favCount === 1, `count=${favCount}`);

  // ★ 다시 클릭 → 카드 제거 + empty-state 표시
  // Click ★ again → card removed + empty-state shown
  await page.click('[data-grid="favorites"] .chart-card__fav');
  await page.waitForSelector('[data-grid="favorites"] .empty-state', { timeout: 5000 });
  const emptyText = await page.textContent('[data-grid="favorites"] .empty-state');
  check('favorites:empty-state-after-remove', !!(emptyText && emptyText.length > 0), `text="${emptyText}"`);
}

async function test_modal_open_close(page) {
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  // 모달이 보여야 함
  // Modal should be visible
  await page.waitForSelector('#chart-modal:not([hidden])', { timeout: 3000 });
  const visibleAfterOpen = await page.$eval('#chart-modal', (el) => !el.hidden);
  check('modal:opens-on-expand-click', visibleAfterOpen === true);
  // ESC 로 닫힘
  // ESC closes
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('chart-modal').hidden === true, { timeout: 3000 });
  const visibleAfterEsc = await page.$eval('#chart-modal', (el) => !el.hidden);
  check('modal:closes-on-esc', visibleAfterEsc === false);
}

async function test_modal_csv_download(page) {
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  await page.waitForSelector('#chart-modal:not([hidden]) #chart-modal-download', { timeout: 3000 });

  // 다운로드 이벤트를 기다리는 Promise 를 클릭 이전에 준비
  // Set up the download-event waiter before clicking
  const downloadPromise = page.waitForEvent('download', { timeout: 5000 });
  await page.click('#chart-modal-download');
  const download = await downloadPromise;
  const filename = download.suggestedFilename();
  check('csv:downloaded-filename-format', /^[A-Za-z0-9._-]+_[A-Za-z0-9]+_\d{4}-\d{2}-\d{2}\.csv$/.test(filename), `got=${filename}`);

  // 파일 내용 검사 — 헤더 라인 + 최소 1개 데이터 라인
  // Inspect file contents — header line + at least one data line
  const fs = require('fs');
  const path = await download.path();
  const body = path ? fs.readFileSync(path, 'utf8') : '';
  check('csv:header-row-present', body.includes('time_iso,time_unix,open,high,low,close,volume'), `firstLine=${body.split('\n')[0].slice(0, 80)}`);
  const lineCount = body.split('\n').filter((l) => l.trim().length > 0).length;
  check('csv:has-data-rows', lineCount >= 2, `lines=${lineCount}`);
}

async function test_watchlist_reorder_persisted(page) {
  // 사전 정리 + 2개 즐겨찾기 강제 주입 (load_watchlist 가 받아들이는 형식: title 필요)
  // Seed 2 watchlist items in the shape load_watchlist accepts (must have `title`)
  await page.goto(URL);
  await page.evaluate(() => {
    localStorage.setItem('mp-watchlist', JSON.stringify([
      { symbol: '^GSPC', title: 'S&P 500', unit: 'pt' },
      { symbol: '^IXIC', title: 'NASDAQ', unit: 'pt' }
    ]));
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('.tab[data-tab="favorites"]');
  await page.waitForSelector('[data-grid="favorites"] .chart-card', { timeout: 10000 });

  // 초기 순서 확인
  // Verify initial order
  const initialOrder = await page.$$eval('[data-grid="favorites"] .chart-card', (els) => els.map((e) => e.dataset.symbol));
  check('reorder:seed-2-cards', initialOrder.length === 2 && initialOrder[0] === '^GSPC' && initialOrder[1] === '^IXIC', `got=${initialOrder.join(',')}`);

  // 드래그-드롭 대신 직접 DOM 재정렬 + persist 트리거 (HTML5 drag 는 Playwright 에서 흉내가 불안정)
  // Skip real HTML5 drag (unreliable in Playwright); call the persistence path directly via DOM manipulation + drop event
  await page.evaluate(() => {
    const grid = document.querySelector('[data-grid="favorites"]');
    const cards = Array.from(grid.querySelectorAll('.chart-card'));
    // 두 번째 카드를 맨 앞으로 이동
    // Move the second card to the front
    grid.insertBefore(cards[1], cards[0]);
    // drop 이벤트를 dispatch 하여 persist_favorites_dom_order 가 실행되도록
    // Dispatch drop so persist_favorites_dom_order runs
    const ev = new Event('drop', { bubbles: true, cancelable: true });
    grid.dispatchEvent(ev);
  });

  const newOrder = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-watchlist') || '[]').map((s) => s.symbol));
  check('reorder:localStorage-reflects-new-order', newOrder[0] === '^IXIC' && newOrder[1] === '^GSPC', `got=${newOrder.join(',')}`);

  // 새 페이지 로드해도 순서가 유지되는지 확인
  // After reload, the new order should still apply
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('.tab[data-tab="favorites"]');
  await page.waitForSelector('[data-grid="favorites"] .chart-card', { timeout: 5000 });
  const reloaded = await page.$$eval('[data-grid="favorites"] .chart-card', (els) => els.map((e) => e.dataset.symbol));
  check('reorder:order-persists-after-reload', reloaded[0] === '^IXIC' && reloaded[1] === '^GSPC', `got=${reloaded.join(',')}`);
}

async function test_i18n_instrument_titles_localized(page) {
  // 한국어 기본 → 카드 제목이 "코스피"
  // Default Korean → card title reads "코스피" (KOSPI)
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('mp-lang'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__title');
  const titleKo = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');
    return card ? card.textContent : null;
  });
  check('i18n:card-title-ko', titleKo === '코스피', `got=${titleKo}`);

  // 영어 토글 후 동일 카드가 "KOSPI" 로 갱신
  // After EN toggle, the same card should render "KOSPI"
  await page.click('#lang-toggle');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');
    return el && el.textContent === 'KOSPI';
  }, { timeout: 3000 });
  const titleEn = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');
    return card ? card.textContent : null;
  });
  check('i18n:card-title-en', titleEn === 'KOSPI', `got=${titleEn}`);
}

async function test_i18n_aria_labels_localized(page) {
  // ko 시 nav aria-label = "시장 카테고리", en 토글 후 "Market categories"
  // Korean: nav aria-label === '시장 카테고리'; English: 'Market categories'
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('mp-lang'));
  await page.goto(URL, { waitUntil: 'networkidle' });
  const navAriaKo = await page.getAttribute('nav.toolbar__row--primary', 'aria-label');
  check('i18n:nav-aria-ko', navAriaKo === '시장 카테고리', `got=${navAriaKo}`);

  await page.click('#lang-toggle');
  await page.waitForFunction(() => {
    const el = document.querySelector('nav.toolbar__row--primary');
    return el && el.getAttribute('aria-label') === 'Market categories';
  }, { timeout: 3000 });
  const navAriaEn = await page.getAttribute('nav.toolbar__row--primary', 'aria-label');
  check('i18n:nav-aria-en', navAriaEn === 'Market categories', `got=${navAriaEn}`);

  // poll select 의 aria-label 도 같이 검증
  // Also verify the poll select's aria-label updates
  const pollAriaEn = await page.getAttribute('#poll-trigger', 'aria-label');
  check('i18n:poll-aria-en', pollAriaEn === 'Auto-refresh interval', `got=${pollAriaEn}`);
}

async function test_indicators_toggle_persisted(page) {
  // 사전 정리 — 비어있는 active_indicators 로 시작
  // Start from a clean indicator state
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-indicators'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // 9개 토글 버튼 (SMA20/50/200, EMA20, VWMA20, BB, VWAP, RSI, MACD) 존재 확인
  // 9 toggle buttons (SMA20/50/200, EMA20, VWMA20, BB, VWAP, RSI, MACD) should be present in DOM
  const btnCount = await page.$$eval('.indicator-btn[data-indicator]', (els) => els.length);
  check('indicators:9-buttons-rendered', btnCount === 9, `count=${btnCount}`);
  const keys = await page.$$eval('.indicator-btn[data-indicator]', (els) => els.map((e) => e.dataset.indicator));
  const hasNewOnes = keys.includes('vwma20') && keys.includes('bb') && keys.includes('vwap') && keys.includes('rsi') && keys.includes('macd');
  check('indicators:vwma-bb-vwap-rsi-macd-buttons-present', hasNewOnes, `keys=${keys.join(',')}`);
  // VWAP 은 intraday-only — 초기 1d 활성 상태에서 숨김 (hidden 속성)
  // VWAP is intraday-only — hidden by default on initial 1d timeframe
  const vwapHidden = await page.$eval('.indicator-btn[data-indicator="vwap"]', (el) => el.hidden);
  check('indicators:vwap-hidden-on-1d', vwapHidden === true, `hidden=${vwapHidden}`);

  // SMA20 클릭 → 활성화 + localStorage 저장
  // Click SMA20 → active class + localStorage
  await page.click('.indicator-btn[data-indicator="sma20"]');
  const pressed = await page.getAttribute('.indicator-btn[data-indicator="sma20"]', 'aria-pressed');
  check('indicators:sma20-aria-pressed', pressed === 'true', `got=${pressed}`);
  const hasActiveClass = await page.$eval('.indicator-btn[data-indicator="sma20"]', (el) => el.classList.contains('indicator-btn--active'));
  check('indicators:sma20-active-class', hasActiveClass === true);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('indicators:sma20-persisted', Array.isArray(stored) && stored.includes('sma20'), `got=${JSON.stringify(stored)}`);

  // 다시 클릭 → 비활성화
  // Click again → off
  await page.click('.indicator-btn[data-indicator="sma20"]');
  const pressed2 = await page.getAttribute('.indicator-btn[data-indicator="sma20"]', 'aria-pressed');
  check('indicators:sma20-toggled-off', pressed2 === 'false', `got=${pressed2}`);
  const stored2 = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('indicators:sma20-removed-from-storage', Array.isArray(stored2) && !stored2.includes('sma20'), `got=${JSON.stringify(stored2)}`);

  // EMA20 + SMA50 활성 후 새로고침 → 둘 다 유지되는지
  // Activate EMA20 + SMA50, reload, verify both persist
  await page.click('.indicator-btn[data-indicator="ema20"]');
  await page.click('.indicator-btn[data-indicator="sma50"]');
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  const emaPressed = await page.getAttribute('.indicator-btn[data-indicator="ema20"]', 'aria-pressed');
  const smaPressed = await page.getAttribute('.indicator-btn[data-indicator="sma50"]', 'aria-pressed');
  check('indicators:state-survives-reload', emaPressed === 'true' && smaPressed === 'true', `ema=${emaPressed} sma=${smaPressed}`);
}

// RSI 토글 — 별도 priceScaleId('rsi') 분리, 70/30 horizontal lines.
// 기존 sma20 토글 케이스와 같은 패턴으로 aria-pressed + localStorage 영속화 검증
// RSI toggle — uses separate priceScaleId('rsi') with 70/30 reference lines.
// Mirrors the sma20 case: verifies aria-pressed + localStorage persistence
async function test_indicators_rsi_toggle(page) {
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-indicators'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // RSI 버튼이 DOM 에 존재하는지
  // RSI button is present in the DOM
  const rsiBtn = await page.$('.indicator-btn[data-indicator="rsi"]');
  check('rsi:button-present', rsiBtn !== null, `found=${rsiBtn !== null}`);

  // RSI 클릭 → aria-pressed=true + localStorage 저장
  // Click RSI → aria-pressed=true + localStorage persisted
  await page.click('.indicator-btn[data-indicator="rsi"]');
  const pressed = await page.getAttribute('.indicator-btn[data-indicator="rsi"]', 'aria-pressed');
  check('rsi:aria-pressed-after-click', pressed === 'true', `got=${pressed}`);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('rsi:persisted', Array.isArray(stored) && stored.includes('rsi'), `got=${JSON.stringify(stored)}`);

  // 다시 클릭 → off + localStorage 제거
  // Click again → off + localStorage removed
  await page.click('.indicator-btn[data-indicator="rsi"]');
  const pressed2 = await page.getAttribute('.indicator-btn[data-indicator="rsi"]', 'aria-pressed');
  check('rsi:toggled-off', pressed2 === 'false', `got=${pressed2}`);
  const stored2 = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('rsi:removed-from-storage', Array.isArray(stored2) && !stored2.includes('rsi'), `got=${JSON.stringify(stored2)}`);
}

// MACD 토글 + 상호 배타 — RSI 와 같은 sub-pane 을 공유하므로 그룹 내 1개만 활성
// MACD toggle + exclusive group — RSI and MACD share the same sub-pane, only one can be active at a time
async function test_indicators_macd_toggle(page) {
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-indicators'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // MACD 버튼 존재
  // MACD button present
  const macdBtn = await page.$('.indicator-btn[data-indicator="macd"]');
  check('macd:button-present', macdBtn !== null, `found=${macdBtn !== null}`);

  // MACD 클릭 → on + persisted
  // Click MACD → on + persisted
  await page.click('.indicator-btn[data-indicator="macd"]');
  const pressed = await page.getAttribute('.indicator-btn[data-indicator="macd"]', 'aria-pressed');
  check('macd:aria-pressed-after-click', pressed === 'true', `got=${pressed}`);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('macd:persisted', Array.isArray(stored) && stored.includes('macd'), `got=${JSON.stringify(stored)}`);

  // RSI 클릭 → MACD 자동 OFF (상호 배타)
  // Click RSI → MACD auto-off (mutually exclusive)
  await page.click('.indicator-btn[data-indicator="rsi"]');
  const macdAfterRsi = await page.getAttribute('.indicator-btn[data-indicator="macd"]', 'aria-pressed');
  check('macd:auto-off-when-rsi-activated', macdAfterRsi === 'false', `got=${macdAfterRsi}`);
  const rsiAfter = await page.getAttribute('.indicator-btn[data-indicator="rsi"]', 'aria-pressed');
  check('macd-rsi:rsi-now-active-after-exclusion', rsiAfter === 'true', `got=${rsiAfter}`);

  // localStorage 에도 rsi 만 남고 macd 는 빠짐
  // Only rsi remains in localStorage, macd was removed
  const stored2 = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-indicators') || '[]'));
  check('macd-rsi:storage-reflects-exclusion', stored2.includes('rsi') && !stored2.includes('macd'), `got=${JSON.stringify(stored2)}`);
}

// crypto 탭 — 8번째 탭. WIDGET_CONFIG.crypto 6 종목 렌더 + Yahoo BTC-USD live API
// crypto tab — 8th tab. WIDGET_CONFIG.crypto renders 6 cards + live Yahoo BTC-USD API
async function test_crypto_tab(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });

  // 10개 탭 (favorites + indices + fx + commodities + futures + treasuries + stocks + crypto + performance + compare)
  // 10 tabs total (비주얼은 탭이 아닌 로고 진입 홈으로 분리됨 / visual moved out to the logo-entry home)
  const tabCount = await page.$$eval('.tab[data-tab]', (els) => els.length);
  check('crypto:10-tabs-rendered', tabCount === 10, `count=${tabCount}`);

  // crypto 탭 클릭 → 6 카드 렌더 (lazy build)
  // Click crypto tab → 6 cards build
  await page.click('.tab[data-tab="crypto"]');
  await page.waitForSelector('[data-tab-section="crypto"]:not([hidden]) .chart-card', { timeout: 15000 });
  const cardCount = await page.$$eval('[data-tab-section="crypto"]:not([hidden]) .chart-card', (els) => els.length);
  check('crypto:6-cards-rendered', cardCount === 6, `count=${cardCount}`);

  // Yahoo BTC-USD API 200 + chart payload (instrumentType=CRYPTOCURRENCY)
  // Live Yahoo BTC-USD API smoke
  const resp = await page.request.get(`${URL}/api/quote?symbol=BTC-USD&range=1d&interval=15m`);
  check('crypto:btc-usd-api-200', resp.status() === 200, `status=${resp.status()}`);
}

// 국채 탭 + 1분 간격 deeplink → yield index (^IRX 등) 는 Yahoo 1분봉 미제공 → 일봉 폴백 + 배지 (회귀 방어)
// Treasuries tab + 1m interval deeplink → yield indices (^IRX etc.) lack 1-min bars on Yahoo → daily fallback + badge (regression guard)
async function test_treasuries_intraday_fallback(page) {
  await page.goto(`${URL}/?tab=treasuries&i=1m`, { waitUntil: 'networkidle' });
  // ^IRX 카드 렌더 대기
  // Wait for the ^IRX card to render
  const card = page.locator('.chart-card[data-symbol="^IRX"]');
  await card.waitFor({ state: 'visible', timeout: 15000 });
  // 폴백은 비동기 (빈 1분 응답 → 일봉 재fetch) — 배지 또는 에러가 확정될 때까지 대기
  // Fallback is async (empty 1m → daily refetch) — wait until the badge or an error settles
  // 섹션 전체가 일봉으로 통일될 때까지 대기 — 모든 국채 카드가 일봉 배지를 가져야 함 (월/일 혼재 0)
  // Wait until the whole section unifies to daily — every treasury card must carry the daily badge (no month/day mix)
  await page.waitForFunction(() => {
    const cards = document.querySelectorAll('[data-tab-section="treasuries"] .chart-card');
    const badged = document.querySelectorAll('[data-tab-section="treasuries"] .chart-card .chart-card__badge--fallback');
    return cards.length > 0 && cards.length === badged.length;
  }, { timeout: 25000 });
  // ^IRX (1분봉 없음) — 에러 아님 + 일봉 배지
  // ^IRX (no 1m data) — not an error, shows the daily badge
  const hasError = await card.evaluate((el) => el.classList.contains('chart-card--error'));
  check('treasuries-fallback:irx-not-error', hasError === false, `hasError=${hasError}`);
  const hasBadge = await card.evaluate((el) => !!el.querySelector('.chart-card__badge--fallback'));
  check('treasuries-fallback:irx-daily-badge', hasBadge === true, `hasBadge=${hasBadge}`);
  // 통일 핵심: 1분봉을 지원하는 종목(ZN=F)도 섹션 통일로 일봉이 되어야 함 (월/일 혼재 방지)
  // Core of unification: a symbol that DOES support 1m (ZN=F) must also become daily for section uniformity
  const znBadge = await page.evaluate(() => {
    const c = document.querySelector('.chart-card[data-symbol="ZN=F"]');
    return c ? !!c.querySelector('.chart-card__badge--fallback') : null;
  });
  check('treasuries-uniform:zn-also-daily', znBadge === true, `znBadge=${znBadge}`);
  // 전 카드 통일 — 일봉 배지 개수 === 카드 개수
  // All cards unified — daily-badge count equals card count
  const counts = await page.evaluate(() => ({
    cards: document.querySelectorAll('[data-tab-section="treasuries"] .chart-card').length,
    badged: document.querySelectorAll('[data-tab-section="treasuries"] .chart-card .chart-card__badge--fallback').length
  }));
  check('treasuries-uniform:all-cards-daily', counts.cards > 0 && counts.cards === counts.badged, `cards=${counts.cards} badged=${counts.badged}`);
}

// C5 수익률 탭 — 진입 시 막대 렌더 + 기간 토글(1D→YTD) 동작 (§2.63)
// C5 performance tab — bars render on entry + period toggle (1D→YTD) works (§2.63)
async function test_performance_tab(page) {
  await page.goto(`${URL}/?tab=performance`, { waitUntil: 'networkidle' });
  const tabSel = await page.getAttribute('.tab[data-tab="performance"]', 'aria-selected');
  check('perf-tab:selected', tabSel === 'true', `got=${tabSel}`);
  // 큐레이션 종목 fetch 후 막대 행 렌더 대기
  // Wait for bars to render after the curated set is fetched
  await page.waitForSelector('[data-tab-section="performance"] .perf__row', { timeout: 25000 });
  const rowCount = await page.locator('[data-tab-section="performance"] .perf__row').count();
  check('perf-tab:rows-rendered', rowCount > 0, `rows=${rowCount}`);
  // 기본 기간 1D active
  // Default period 1D is active
  const d1Class = await page.getAttribute('[data-tab-section="performance"] .perf__period[data-period="d1"]', 'class');
  check('perf-tab:d1-default-active', d1Class.includes('perf__period--active'), `class=${d1Class}`);
  // YTD 클릭 → YTD active 전환 (캐시 재정렬)
  // Click YTD → YTD becomes active (re-sorts cached data)
  await page.click('[data-tab-section="performance"] .perf__period[data-period="ytd"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-tab-section="performance"] .perf__period[data-period="ytd"]').classList.contains('perf__period--active'),
  { timeout: 3000 });
  const ytdClass = await page.getAttribute('[data-tab-section="performance"] .perf__period[data-period="ytd"]', 'class');
  check('perf-tab:ytd-toggle-active', ytdClass.includes('perf__period--active'), `class=${ytdClass}`);
}

// C4 비교 탭 — 진입 시 정규화 오버레이 차트 + 범례 렌더 (§2.64)
// C4 compare tab — normalized overlay chart + legend render on entry (§2.64)
async function test_compare_tab(page) {
  await page.goto(`${URL}/?tab=compare`, { waitUntil: 'networkidle' });
  const tabSel = await page.getAttribute('.tab[data-tab="compare"]', 'aria-selected');
  check('compare-tab:selected', tabSel === 'true', `got=${tabSel}`);
  // 정규화 시리즈 fetch 후 범례 항목 렌더 대기
  // Wait for legend items after the normalized series are fetched
  await page.waitForSelector('[data-tab-section="compare"] .cmp__legend-item', { timeout: 25000 });
  const legendCount = await page.locator('[data-tab-section="compare"] .cmp__legend-item').count();
  check('compare-tab:legend-rendered', legendCount > 0, `legend=${legendCount}`);
  // LWC 차트 canvas 생성 확인
  // The LWC chart canvas must be created
  const canvasCount = await page.locator('[data-tab-section="compare"] .cmp__chart canvas').count();
  check('compare-tab:chart-canvas-present', canvasCount > 0, `canvas=${canvasCount}`);
  // 비교 탭 이탈 시 차트/observer 해제 + 그리드 리셋 (메모리 잔존 회귀 방어)
  // Leaving the compare tab disposes the chart/observer and resets the grid (leak regression guard)
  await page.click('.tab[data-tab="fx"]');
  await page.waitForFunction(() =>
    document.querySelectorAll('[data-tab-section="compare"] .cmp__chart canvas').length === 0,
  { timeout: 5000 });
  const afterLeaveCanvas = await page.locator('[data-tab-section="compare"] .cmp__chart canvas').count();
  check('compare-tab:torn-down-on-leave', afterLeaveCanvas === 0, `canvas=${afterLeaveCanvas}`);
  const builtAfterLeave = await page.getAttribute('[data-grid="compare"]', 'data-built');
  check('compare-tab:guard-cleared-on-leave', builtAfterLeave === null, `data-built=${builtAfterLeave}`);
  // 재진입 시 차트 재빌드
  // Re-entry rebuilds the chart
  await page.click('.tab[data-tab="compare"]');
  await page.waitForSelector('[data-tab-section="compare"] .cmp__chart canvas', { timeout: 25000 });
  const rebuildCanvas = await page.locator('[data-tab-section="compare"] .cmp__chart canvas').count();
  check('compare-tab:rebuilds-on-return', rebuildCanvas > 0, `canvas=${rebuildCanvas}`);
}

// Helios 홈(메인) 화면 — 기본 진입이 홈, 로고 클릭으로 복귀, Three.js lazy-load 씬, 스크롤 트랙, 이탈 시 해제
// Helios home (main) screen — default entry is home, logo returns to it, lazy-loaded scene, scroll track, releases on leave
async function test_visual_tab(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  // 기본 진입 = 홈(비주얼): body.is-home + 시장 탭 바엔 visual 탭 없음
  // Default entry = home (visual): body.is-home + no visual tab in the market tab bar
  const isHome = await page.evaluate(() => document.body.classList.contains('is-home'));
  check('home:default-landing', isHome === true, `is-home=${isHome}`);
  const visualTabBtn = await page.locator('.tab[data-tab="visual"]').count();
  check('home:no-visual-tab', visualTabBtn === 0, `count=${visualTabBtn}`);
  // Three.js lazy-load 후 씬 canvas 또는 (WebGL 미지원 시) 실패 안내가 나타날 때까지 대기
  // Wait until the scene canvas or (if WebGL unavailable) a failure status appears after the lazy-load
  await page.waitForSelector('[data-tab-section="visual"] .helios__canvas, [data-tab-section="visual"] .helios__status', { timeout: 30000 });
  const canvasCount = await page.locator('[data-tab-section="visual"] .helios__canvas').count();
  const statusCount = await page.locator('[data-tab-section="visual"] .helios__status').count();
  check('home:scene-or-fallback', canvasCount > 0 || statusCount > 0, `canvas=${canvasCount} status=${statusCount}`);
  // 스크롤 구동 모핑용 트랙 존재 (씬이 떴을 때)
  // The scroll track for scroll-driven morphing exists (when the scene renders)
  const trackCount = await page.locator('[data-tab-section="visual"] .helios__track').count();
  check('home:scroll-track-present', canvasCount === 0 || trackCount > 0, `track=${trackCount}`);
  // 타이틀 "Market Point" + 스크롤 내러티브 챕터(히어로+설명) 존재 (WebGL 없으면 skip)
  // Title "Market Point" + scroll-narrative chapters (hero + descriptions) exist (skipped without WebGL)
  if (canvasCount > 0) {
    const heroTitle = await page.textContent('[data-tab-section="visual"] .helios__chapter--hero .helios__title');
    check('home:title-market-point', (heroTitle || '').trim() === 'Market Point', `title=${heroTitle}`);
    const chapterCount = await page.locator('[data-tab-section="visual"] .helios__chapter').count();
    check('home:narrative-chapters', chapterCount >= 4, `chapters=${chapterCount}`);
  } else {
    check('home:title-market-point', true, 'skipped (no WebGL)');
    check('home:narrative-chapters', true, 'skipped (no WebGL)');
  }
  // 시장 탭 클릭 → 홈 이탈: is-home 제거 + 씬 teardown(canvas 0, data-built null)
  // Click a market tab → leave home: is-home removed + scene torn down (canvas 0, data-built null)
  await page.click('.tab[data-tab="fx"]');
  await page.waitForFunction(() =>
    !document.body.classList.contains('is-home')
    && document.querySelectorAll('[data-tab-section="visual"] .helios__canvas').length === 0,
  { timeout: 5000 });
  const builtAfterLeave = await page.getAttribute('[data-grid="visual"]', 'data-built');
  check('home:torn-down-on-leave', builtAfterLeave === null, `data-built=${builtAfterLeave}`);
  // 로고 클릭 → 홈 복귀
  // Logo click → return to home
  await page.click('#home-link');
  await page.waitForFunction(() => document.body.classList.contains('is-home'), { timeout: 5000 });
  const backHome = await page.evaluate(() => document.body.classList.contains('is-home'));
  check('home:logo-returns', backHome === true, `is-home=${backHome}`);
}

// 기본 range='3mo' — clean URL 진입 시 active_range 와 dropdown active 옵션이 일치하는지 (§2.57 회귀 방어)
// Default range='3mo' — active_range and the dropdown's active option must agree on clean URL (§2.57 regression guard)
async function test_default_range_3mo(page) {
  await page.goto(DEBUG_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.__mp_debug && typeof window.__mp_debug.get_active_range === 'function',
    { timeout: 10000 }
  );
  const range = await page.evaluate(() => window.__mp_debug.get_active_range());
  check('3mo:active-range-after-init', range === '3mo', `got=${range}`);

  // 마크업의 active dropdown 옵션도 3mo 와 일치 (initialize_timeframes override 정합성)
  // The markup's active dropdown option must also map to 3mo so initialize_timeframes doesn't override
  const markupRange = await page.getAttribute('#timeframe-menu .dropdown__option--active', 'data-range');
  check('3mo:markup-active-option-matches', markupRange === '3mo', `got=${markupRange}`);
}

async function test_modal_compare_mode(page) {
  // 모달 열기 후 compare select 가 옵션을 가지는지 + 선택 시 compare 상태가 활성화되는지
  // After opening the modal, the compare select must be populated and selection must engage compare mode
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__expand');
  await page.waitForSelector('#chart-modal:not([hidden]) #chart-modal-compare-select');
  // 옵션이 placeholder + 실제 종목들로 구성됨 (최소 5개 이상)
  // Options should include placeholder + many real symbols
  const optCount = await page.$$eval('#chart-modal-compare-select option', (els) => els.length);
  check('compare:select-has-options', optCount > 5, `count=${optCount}`);

  // 비교용 심볼 (예: ^GSPC) 선택
  // Pick a known compare symbol
  await page.selectOption('#chart-modal-compare-select', '^GSPC');
  // 데이터 페치 + sync 시간을 위해 잠시 대기 (data-empty 가 false 로 바뀌면 활성)
  // Wait for fetch + sync — data-empty=false signals active compare mode
  await page.waitForFunction(() => {
    const sel = document.getElementById('chart-modal-compare-select');
    return sel && sel.getAttribute('data-empty') === 'false';
  }, { timeout: 8000 });
  const empty = await page.getAttribute('#chart-modal-compare-select', 'data-empty');
  check('compare:active-after-select', empty === 'false', `data-empty=${empty}`);

  // placeholder 로 되돌리면 비교 해제
  // Selecting the placeholder clears compare mode
  await page.selectOption('#chart-modal-compare-select', '');
  await page.waitForFunction(() => {
    const sel = document.getElementById('chart-modal-compare-select');
    return sel && sel.getAttribute('data-empty') === 'true';
  }, { timeout: 3000 });
  const emptyAfter = await page.getAttribute('#chart-modal-compare-select', 'data-empty');
  check('compare:cleared-on-placeholder', emptyAfter === 'true', `data-empty=${emptyAfter}`);
}

async function test_url_deeplink_read_and_write(page) {
  // URL 에 deep-link state 를 넣고 진입 → DOM 이 그 상태로 시작
  // Open with deep-link state in the URL → DOM should reflect it on first paint
  await page.goto(URL);
  await page.evaluate(() => {
    localStorage.removeItem('mp-indicators');
    localStorage.removeItem('mp-lang');
    localStorage.removeItem('mp-theme');
  });
  await page.goto(`${URL}/?tab=fx&i=1m&t=line&ind=sma20`, { waitUntil: 'networkidle' });

  const tabSelected = await page.getAttribute('.tab[data-tab="fx"]', 'aria-selected');
  check('deeplink:read-tab-fx', tabSelected === 'true', `got=${tabSelected}`);

  const tfPressed = await page.getAttribute('.dropdown__option[data-interval="1m"]', 'aria-selected');
  check('deeplink:read-interval-1m', tfPressed === 'true', `got=${tfPressed}`);

  const ctPressed = await page.getAttribute('.dropdown__option[data-chart-type="line"]', 'aria-selected');
  check('deeplink:read-chartType-line', ctPressed === 'true', `got=${ctPressed}`);

  const sma20Pressed = await page.getAttribute('.indicator-btn[data-indicator="sma20"]', 'aria-pressed');
  check('deeplink:read-indicator-sma20', sma20Pressed === 'true', `got=${sma20Pressed}`);

  // chart-type 은 이제 dropdown — trigger 먼저 열고 옵션 클릭
  // chart-type is now a dropdown — open the trigger first, then click an option
  await page.click('#chart-type-trigger');
  await page.click('.dropdown__option[data-chart-type="candle"]');
  await page.waitForFunction(() => new URLSearchParams(window.location.search).get('t') === 'candle', { timeout: 2000 });
  const urlT = await page.evaluate(() => new URLSearchParams(window.location.search).get('t'));
  check('deeplink:write-chartType-candle', urlT === 'candle', `got=${urlT}`);

  // 기본값(area) 으로 돌아가면 파라미터 제거되는지 (clean URL)
  // Returning to defaults (area) should drop the param (clean URL)
  await page.click('#chart-type-trigger');
  await page.click('.dropdown__option[data-chart-type="area"]');
  await page.waitForFunction(() => new URLSearchParams(window.location.search).get('t') === null, { timeout: 2000 });
  const urlTAfter = await page.evaluate(() => new URLSearchParams(window.location.search).get('t'));
  check('deeplink:clean-url-on-default', urlTAfter === null, `got=${urlTAfter}`);
}

async function test_bar_chart_type_available(page) {
  // chart-type dropdown 에 4개 옵션 (line/area/candle/bar) 모두 존재
  // All 4 chart-type dropdown options exist
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  const count = await page.$$eval('.dropdown__option[data-chart-type]', (els) => els.length);
  check('bar-chart:4-types-rendered', count === 4, `count=${count}`);
  const types = await page.$$eval('.dropdown__option[data-chart-type]', (els) => els.map((e) => e.dataset.chartType));
  const hasBar = types.includes('bar');
  check('bar-chart:bar-button-present', hasBar, `types=${types.join(',')}`);

  // trigger 열고 bar 옵션 클릭 → aria-selected=true + URL ?t=bar
  // Open trigger, click 'bar' option → aria-selected + URL deeplink write
  await page.click('#chart-type-trigger');
  await page.click('.dropdown__option[data-chart-type="bar"]');
  await page.waitForFunction(() => document.querySelector('.dropdown__option[data-chart-type="bar"]').getAttribute('aria-selected') === 'true', { timeout: 2000 });
  const pressed = await page.getAttribute('.dropdown__option[data-chart-type="bar"]', 'aria-selected');
  check('bar-chart:active-after-click', pressed === 'true', `got=${pressed}`);
  const urlT = await page.evaluate(() => new URLSearchParams(window.location.search).get('t'));
  check('bar-chart:deeplink-write', urlT === 'bar', `got=${urlT}`);
}

async function test_indicator_hover_tooltip_i18n(page) {
  // 기본 ko 에서 SMA20 호버 → 한글 설명 노출
  // Default ko: hovering SMA20 should reveal Korean description
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-lang'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.hover('.indicator-btn[data-indicator="sma20"]');
  await page.waitForFunction(() => {
    const b = document.querySelector('.tooltip-bubble');
    return b && !b.hidden && /단순 이동평균/.test(b.textContent);
  }, { timeout: 2000 });
  const koText = await page.textContent('.tooltip-bubble');
  check('tooltip:ko-text', /단순 이동평균/.test(koText), `got="${koText}"`);

  // 마우스 떼고 lang 토글 후 다시 호버 → 영어
  // Move mouse away, toggle to EN, hover again → English text
  await page.mouse.move(0, 0);
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'en', { timeout: 2000 });
  await page.hover('.indicator-btn[data-indicator="sma20"]');
  await page.waitForFunction(() => {
    const b = document.querySelector('.tooltip-bubble');
    return b && !b.hidden && /Simple Moving Average/.test(b.textContent);
  }, { timeout: 2000 });
  const enText = await page.textContent('.tooltip-bubble');
  check('tooltip:en-text', /Simple Moving Average/.test(enText), `got="${enText}"`);
}

async function test_range_high_low_consistency(page) {
  // 카드 데이터 로드 후 H/L 가 ohlcData 의 max(high)/min(low) 와 일치하고 priceLine 2개 부착
  // After cards load, range H/L must equal max(high)/min(low) of ohlcData and 2 priceLines attached
  // __mp_debug 는 ?debug=1 일 때만 노출되므로 명시적으로 enable
  // __mp_debug is only exposed with ?debug=1, so opt in explicitly
  await page.goto(`${URL}/?debug=1&tab=indices`, { waitUntil: 'networkidle' });
  // 데이터 로드 완료까지 대기 (skeleton 사라짐 기준)
  // Wait for at least one card to finish loading (skeleton gone)
  await page.waitForFunction(() => {
    const d = window.__mp_debug && window.__mp_debug.get_card_data('indices');
    return Array.isArray(d) && d.length > 0 && d.some((c) => c.ohlcCount > 0);
  }, { timeout: 30000 });

  const cards = await page.evaluate(() => window.__mp_debug.get_card_data('indices'));
  // 1) 최소 1개 카드는 ohlcData 있음
  // 1) At least one card has ohlc data
  const loaded = cards.filter((c) => c.ohlcCount > 0);
  check('rangeHL:cards-loaded', loaded.length > 0, `loaded=${loaded.length}/${cards.length}`);

  // 2) 로드된 카드들은 priceLine 2개 (H, L) 부착 + hi > lo
  // 2) Loaded cards have 2 priceLines and hi > lo
  const allHaveTwoLines = loaded.every((c) => c.priceLineCount === 2);
  check('rangeHL:two-pricelines-per-card', allHaveTwoLines, `lines=${loaded.map((c) => c.priceLineCount).join(',')}`);
  const allWellOrdered = loaded.every((c) => c.rangeHigh != null && c.rangeLow != null && c.rangeHigh > c.rangeLow);
  check('rangeHL:hi-greater-than-lo', allWellOrdered, `pairs=${loaded.map((c) => `${c.symbol}:${c.rangeLow}->${c.rangeHigh}`).slice(0, 3).join('|')}`);

  // 3) 자동 lazy-load 가 차단되어 1mo timeframe (≈21 봉) 만 로드돼야 함 — 100 봉 초과면 회귀
  // 3) Auto lazy-load must NOT fire on init — 1mo timeframe should stay around 21 bars.
  //    Anything over 100 means history was auto-loaded (regression we just fixed).
  const oversized = loaded.filter((c) => c.ohlcCount > 100);
  check('rangeHL:no-auto-lazy-load', oversized.length === 0, `oversized=${oversized.map((c) => `${c.symbol}:${c.ohlcCount}`).join(',') || 'none'}`);
}

async function test_i18n_external_file_loaded(page) {
  // i18n.js 가 widgets.js 보다 먼저 로드되어 window.MP_I18N 노출되는지
  // i18n.js must load before widgets.js and expose window.MP_I18N
  await page.goto(URL, { waitUntil: 'networkidle' });
  const summary = await page.evaluate(() => ({
    hasMpI18n: typeof window.MP_I18N === 'object' && window.MP_I18N != null,
    koKeyCount: window.MP_I18N && window.MP_I18N.ko ? Object.keys(window.MP_I18N.ko).length : 0,
    enKeyCount: window.MP_I18N && window.MP_I18N.en ? Object.keys(window.MP_I18N.en).length : 0
  }));
  check('i18n:external-loaded', summary.hasMpI18n === true, JSON.stringify(summary));
  check('i18n:ko-keys-count', summary.koKeyCount > 100, `ko=${summary.koKeyCount}`);
  check('i18n:en-keys-count', summary.enKeyCount > 100, `en=${summary.enKeyCount}`);
}

async function test_toast_show_and_dismiss(page) {
  // show_toast 호출 → .toast 가 .toast--show 클래스로 표시, durationMs 후 제거
  // show_toast → .toast renders with .toast--show, removes after duration
  // __mp_debug 는 ?debug=1 일 때만 노출되므로 명시적으로 enable
  // __mp_debug is only exposed with ?debug=1, so opt in explicitly
  await page.goto(`${URL}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__mp_debug && typeof window.__mp_debug.show_toast === 'function');
  await page.evaluate(() => window.__mp_debug.show_toast('테스트 메시지', 'warn', 800));
  // 짧은 시간 후 toast 가 보여야 함
  // Toast should be visible shortly after
  await page.waitForFunction(() => {
    const t = document.querySelector('.toast');
    return t && t.classList.contains('toast--show') && /테스트 메시지/.test(t.textContent);
  }, { timeout: 1000 });
  const visible = await page.evaluate(() => {
    const t = document.querySelector('.toast');
    return { text: t && t.textContent, hasShow: t && t.classList.contains('toast--show'), hasWarn: t && t.classList.contains('toast--warn') };
  });
  check('toast:shown-with-text', visible.text === '테스트 메시지' && visible.hasShow === true, JSON.stringify(visible));
  check('toast:type-class-applied', visible.hasWarn === true);

  // duration 후 사라짐 (800ms + 250ms transition)
  // Toast removed after duration
  await page.waitForFunction(() => document.querySelectorAll('.toast').length === 0, { timeout: 3000 });
  const remaining = await page.evaluate(() => document.querySelectorAll('.toast').length);
  check('toast:auto-removed', remaining === 0, `remaining=${remaining}`);
}

async function test_card_minimize_toggle(page) {
  // 사전 정리 — minimized 상태 초기화
  // Clear persisted minimize state before run
  await page.goto(`${URL}/?debug=1`);
  await page.evaluate(() => localStorage.removeItem('mp-minimized-cards'));
  await page.goto(`${URL}/?debug=1&tab=indices`, { waitUntil: 'networkidle' });

  // indices 탭 첫 카드의 minimize 버튼 클릭
  // Click the minimize button on the first card in the indices tab
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card__minimize');
  const firstCardSymbol = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
    return card ? card.dataset.symbol : null;
  });
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__minimize');

  // 해당 카드에 minimized 클래스가 붙었는지 확인
  // Verify chart-card--minimized class is attached to the card
  await page.waitForFunction(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
    return card && card.classList.contains('chart-card--minimized');
  }, { timeout: 2000 });
  const hasMinimizedClass = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
    return card && card.classList.contains('chart-card--minimized');
  });
  check('minimize:class-added-on-click', hasMinimizedClass === true);

  // chart-card__body 가 display: none 인지 CSS computed style 로 확인
  // Check via computed style that chart-card__body is display:none
  const bodyDisplay = await page.evaluate(() => {
    const body = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card--minimized .chart-card__body');
    return body ? window.getComputedStyle(body).display : null;
  });
  check('minimize:body-display-none', bodyDisplay === 'none', `display=${bodyDisplay}`);

  // localStorage 에 해당 symbol 이 저장됐는지 확인
  // Verify the card's symbol is persisted in localStorage
  const storedMin = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('mp-minimized-cards') || '[]'); } catch (_) { return []; }
  });
  check('minimize:symbol-saved-to-localStorage', Array.isArray(storedMin) && storedMin.includes(firstCardSymbol), `stored=${JSON.stringify(storedMin)}, symbol=${firstCardSymbol}`);

  // 다시 클릭 → minimize 해제
  // Click again to expand (remove minimized state)
  await page.click('[data-tab-section="indices"]:not([hidden]) .chart-card__minimize');
  await page.waitForFunction(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
    return card && !card.classList.contains('chart-card--minimized');
  }, { timeout: 2000 });
  const expandedClass = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
    return card && !card.classList.contains('chart-card--minimized');
  });
  check('minimize:class-removed-on-second-click', expandedClass === true);

  // localStorage 에서 symbol 이 제거됐는지 확인
  // Symbol must be removed from localStorage after expand
  const storedAfterExpand = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('mp-minimized-cards') || '[]'); } catch (_) { return []; }
  });
  check('minimize:symbol-removed-from-localStorage', Array.isArray(storedAfterExpand) && !storedAfterExpand.includes(firstCardSymbol), `stored=${JSON.stringify(storedAfterExpand)}`);

  // localStorage 비어있으면 새 로드 시 모든 카드가 expand 상태여야 함
  // On fresh load with empty localStorage, all cards must be in expanded state (no minimized class)
  await page.goto(`${URL}/?debug=1&tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) .chart-card');
  const anyMinimized = await page.evaluate(() => {
    return document.querySelectorAll('.chart-card--minimized').length;
  });
  check('minimize:all-expanded-after-clean-reload', anyMinimized === 0, `minimizedCount=${anyMinimized}`);
}

async function test_lang_4way_cycle(page) {
  // 사전 정리 — lang 상태 초기화 후 로드
  // Clear lang state then load
  await page.goto(`${URL}/?debug=1`);
  await page.evaluate(() => localStorage.removeItem('mp-lang'));
  await page.goto(`${URL}/?debug=1`, { waitUntil: 'networkidle' });

  // 초기 lang 이 'ko' 인지 확인
  // Verify initial lang is 'ko'
  const initLang = await page.getAttribute('html', 'lang');
  check('lang4way:initial-lang-ko', initLang === 'ko', `got=${initLang}`);

  // 1번 클릭 → en
  // 1st click → en
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'en', { timeout: 3000 });
  const langEn = await page.getAttribute('html', 'lang');
  const subtitleEn = await page.textContent('[data-i18n="subtitle"]');
  check('lang4way:click1-lang-en', langEn === 'en', `got=${langEn}`);
  check('lang4way:click1-subtitle-en', subtitleEn === 'Real-time market overview', `got="${subtitleEn}"`);

  // 2번 클릭 → ja
  // 2nd click → ja
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'ja', { timeout: 3000 });
  const langJa = await page.getAttribute('html', 'lang');
  const subtitleJa = await page.textContent('[data-i18n="subtitle"]');
  check('lang4way:click2-lang-ja', langJa === 'ja', `got=${langJa}`);
  check('lang4way:click2-subtitle-ja', subtitleJa === 'リアルタイム市場を一目で', `got="${subtitleJa}"`);

  // 3번 클릭 → zh
  // 3rd click → zh
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'zh', { timeout: 3000 });
  const langZh = await page.getAttribute('html', 'lang');
  const subtitleZh = await page.textContent('[data-i18n="subtitle"]');
  check('lang4way:click3-lang-zh', langZh === 'zh', `got=${langZh}`);
  check('lang4way:click3-subtitle-zh', subtitleZh === '实时市场总览', `got="${subtitleZh}"`);

  // 4번 클릭 → ko 복귀
  // 4th click → back to ko
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'ko', { timeout: 3000 });
  const langKoBack = await page.getAttribute('html', 'lang');
  const subtitleKoBack = await page.textContent('[data-i18n="subtitle"]');
  check('lang4way:click4-lang-ko', langKoBack === 'ko', `got=${langKoBack}`);
  check('lang4way:click4-subtitle-ko', subtitleKoBack === '실시간 시장 한눈에 보기', `got="${subtitleKoBack}"`);
}

async function test_security_headers(page) {
  const resp = await page.goto(URL);
  const csp = resp.headers()['content-security-policy'];
  const cto = resp.headers()['x-content-type-options'];
  const fopts = resp.headers()['x-frame-options'];
  check('security:csp-present', !!csp, `csp len=${csp ? csp.length : 0}`);
  check('security:x-content-type-options', cto === 'nosniff', `got=${cto}`);
  check('security:x-frame-options', fopts === 'DENY', `got=${fopts}`);
}

// 차트 색상 스킴 토글 (한국식 ↔ 미국식) — 초기 us / 클릭 후 kr / localStorage 영속 / data-color-scheme 속성
// Chart color scheme toggle (Korean ↔ US) — initial us / toggle to kr / persist / html attr
async function test_color_scheme_toggle(page) {
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  // 초기 기본값 'kr' (한국식) — FOUC 스크립트 + load_color_scheme 둘 다 default kr
  // Initial default 'kr' (Korean) — both FOUC script and load_color_scheme default to kr
  const initial = await page.getAttribute('html', 'data-color-scheme');
  check('color-scheme:initial-kr', initial === 'kr', `attr=${initial}`);
  // KR 초기 CSS — up 은 빨강 (다크 #ef4444 / 라이트 #cf222e)
  // Initial CSS — up is red (dark #ef4444 / light #cf222e)
  const krUp = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-up').trim());
  check('color-scheme:kr-css-up-is-red', krUp === '#ef4444' || krUp === '#cf222e', `up=${krUp}`);
  // 토글 클릭 → us 로 전환
  // Click toggle → switch to us
  await page.click('#color-scheme-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-color-scheme') === 'us');
  const afterUs = await page.getAttribute('html', 'data-color-scheme');
  check('color-scheme:toggled-to-us', afterUs === 'us', `attr=${afterUs}`);
  const storedUs = await page.evaluate(() => localStorage.getItem('mp-color-scheme'));
  check('color-scheme:persisted-us', storedUs === 'us', `stored=${storedUs}`);
  // 다시 클릭 → kr 복귀
  // Click again → back to kr
  await page.click('#color-scheme-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-color-scheme') === 'kr');
  const afterKr = await page.getAttribute('html', 'data-color-scheme');
  check('color-scheme:back-to-kr', afterKr === 'kr', `attr=${afterKr}`);
}

// §2.30 즐겨찾기 검색 input 완전 제거 — favorites 섹션에 input 없어야 함
// §2.30 favorites tab must not contain any search input (fully removed)
async function test_favorites_no_search(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('.tab[data-tab="favorites"]');
  await page.waitForTimeout(200);
  const search = await page.$('[data-tab-section="favorites"] input[type="search"]');
  check('favorites:search-input-removed', search === null, `search=${search}`);
}

// §2.31 개별종목 탭 + 기본 6개 카드 + 검색 input + i18n 키 존재 검증
// §2.31 stocks tab existence + 6 default cards + search input + i18n key check
async function test_stocks_tab(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  // 탭 버튼 존재
  // Tab button exists
  const tabBtn = await page.$('.tab[data-tab="stocks"]');
  check('stocks:tab-exists', tabBtn !== null);
  // 탭 클릭 후 기본 6개 카드 (정적 WIDGET_CONFIG.stocks)
  // Switch to tab and verify the 6 default cards
  await page.click('.tab[data-tab="stocks"]');
  await page.waitForSelector('[data-tab-section="stocks"]:not([hidden]) .chart-card', { timeout: 10000 });
  const stockCount = await page.$$eval('[data-tab-section="stocks"]:not([hidden]) .chart-card', (els) => els.length);
  check('stocks:default-6-cards', stockCount === 6, `count=${stockCount}`);
  // 검색 input 이 stocks 섹션 안에 있음
  // Search input lives inside the stocks section
  const searchInStocks = await page.$('[data-tab-section="stocks"] #watchlist-search-input');
  check('stocks:search-input-present', searchInStocks !== null);
  // §2.34 신규 i18n 키 'error.historyLimitReached' 가 4언어 모두 존재
  // §2.34 new i18n key 'error.historyLimitReached' is defined in all 4 langs
  const langKeyCheck = await page.evaluate(() => {
    const langs = ['ko', 'en', 'ja', 'zh'];
    return langs.every((lang) =>
      window.MP_I18N && window.MP_I18N[lang] && typeof window.MP_I18N[lang]['error.historyLimitReached'] === 'string'
    );
  });
  check('toast:historyLimitReached-key-exists', langKeyCheck === true);
}

// A12 밀집도 토글 — 초기값 / 클릭 후 토글 / localStorage 저장 검증 (§2.28 stale 정정 후 회귀 안전망)
// A12 density toggle — initial value / toggle on click / localStorage persistence (regression safety added in §2.28)
async function test_density_toggle(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  const initial = await page.getAttribute('html', 'data-density');
  check('density:initial-value', initial === 'comfortable' || initial === 'compact', `value=${initial}`);
  await page.click('#density-toggle');
  await page.waitForFunction((prev) => document.documentElement.getAttribute('data-density') !== prev, initial);
  const after = await page.getAttribute('html', 'data-density');
  check('density:toggled', after !== initial, `${initial} → ${after}`);
  const stored = await page.evaluate(() => localStorage.getItem('mp-density'));
  check('density:persisted', stored === after, `stored=${stored} after=${after}`);
}

// A11 모바일 swipe 제스처 — __mp_debug.shift_timeframe(±1) 로 timeframe 이동 회귀 검증
// initialize_swipe_timeframe 자체는 touch event 시뮬레이션이 까다로워 핵심 비즈니스 로직 (shift_timeframe) 만 검증
// A11 mobile swipe gesture regression — checks the core shift_timeframe(±1) wiring via __mp_debug
// (initialize_swipe_timeframe touch listeners are bound but simulating touch events robustly in Playwright is brittle)
async function test_a11_swipe_timeframe(page) {
  await page.goto(`${URL}/?debug=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__mp_debug?.shift_timeframe === 'function');
  // 초기 active timeframe 은 '1d' (markup 의 dropdown__option--active)
  // Initial active timeframe is '1d' (marked active in markup)
  const initial = await page.evaluate(() => window.__mp_debug.get_active_interval());
  check('a11:initial-interval-1d', initial === '1d', `initial=${initial}`);
  // direction -1 → 이전 옵션 ('1h')
  // direction -1 → previous option ('1h')
  const movedPrev = await page.evaluate(() => window.__mp_debug.shift_timeframe(-1));
  check('a11:shift--1-returns-true', movedPrev === true, `moved=${movedPrev}`);
  const afterPrev = await page.evaluate(() => window.__mp_debug.get_active_interval());
  check('a11:after-shift--1-is-1h', afterPrev === '1h', `interval=${afterPrev}`);
  // direction +1 → 다음 옵션 (다시 '1d')
  // direction +1 → next option (back to '1d')
  const movedNext = await page.evaluate(() => window.__mp_debug.shift_timeframe(1));
  check('a11:shift-+1-returns-true', movedNext === true, `moved=${movedNext}`);
  const afterNext = await page.evaluate(() => window.__mp_debug.get_active_interval());
  check('a11:after-shift-+1-is-1d', afterNext === '1d', `interval=${afterNext}`);
  // 좌측 경계 검증 — 1m 에서 -1 더 시도하면 false 반환 (경계 보호)
  // Boundary check — at '1m', another -1 should return false (no wrap-around)
  await page.evaluate(() => window.__mp_debug.shift_timeframe(-1)); // 1d → 1h
  await page.evaluate(() => window.__mp_debug.shift_timeframe(-1)); // 1h → 15m
  await page.evaluate(() => window.__mp_debug.shift_timeframe(-1)); // 15m → 5m
  await page.evaluate(() => window.__mp_debug.shift_timeframe(-1)); // 5m → 1m
  const atFirst = await page.evaluate(() => window.__mp_debug.get_active_interval());
  check('a11:reached-leftmost-1m', atFirst === '1m', `interval=${atFirst}`);
  const boundary = await page.evaluate(() => window.__mp_debug.shift_timeframe(-1));
  check('a11:left-boundary-blocked', boundary === false, `boundary=${boundary}`);
}

// Crosshair sync 토글 — aria-checked / localStorage 'mp-crosshair-sync' 영속화 + 초기 활성
// Crosshair sync toggle — aria-checked / localStorage 'mp-crosshair-sync' persistence + default-on
async function test_crosshair_sync_toggle(page) {
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-crosshair-sync'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // [1] 기본값은 활성 (aria-checked=true) — 저장된 값 없을 때 default on
  // [1] Default is on (aria-checked=true) when nothing was stored
  const initial = await page.getAttribute('#crosshair-sync-toggle', 'aria-checked');
  check('crosshair-sync:initial-aria-checked-true', initial === 'true', `got=${initial}`);

  // [2] 토글 클릭 → false 로 전환 + localStorage 에 'off' 저장
  // [2] Click toggle → false + localStorage 'off'
  await page.click('#crosshair-sync-toggle');
  await page.waitForFunction(() => document.getElementById('crosshair-sync-toggle').getAttribute('aria-checked') === 'false', { timeout: 2000 });
  const afterOff = await page.getAttribute('#crosshair-sync-toggle', 'aria-checked');
  check('crosshair-sync:toggled-to-off', afterOff === 'false', `got=${afterOff}`);
  const storedOff = await page.evaluate(() => localStorage.getItem('mp-crosshair-sync'));
  check('crosshair-sync:localStorage-off-persisted', storedOff === 'off', `stored=${storedOff}`);

  // [3] 새 페이지 로드 후에도 off 유지 (FOUC 회피용 직접 ㅂ복원이 아니라 모듈 변수 초기화 검증)
  // [3] After reload, the off state must still apply (module-level state seeded from storage)
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  const reloadedAria = await page.getAttribute('#crosshair-sync-toggle', 'aria-checked');
  check('crosshair-sync:off-survives-reload', reloadedAria === 'false', `got=${reloadedAria}`);
}

// 폴링 selector — trigger 클릭 → 옵션 선택 → label/aria-selected 동기화
// Poll selector — click trigger → pick option → label + aria-selected sync
async function test_poll_selector_change(page) {
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });

  // [1] 초기 active 옵션은 1분 (60000)
  // [1] Initial active option is 1m (60000)
  const initActive = await page.getAttribute('#poll-menu .dropdown__option--active', 'data-value');
  check('poll:initial-active-1m', initActive === '60000', `value=${initActive}`);

  // [2] trigger 열고 15초 옵션 클릭 → 해당 옵션이 active + 라벨 변경
  // [2] Open trigger, pick 15s → option becomes active + label updates
  await page.click('#poll-trigger');
  await page.click('#poll-menu .dropdown__option[data-value="15000"]');
  await page.waitForFunction(() => {
    const opt = document.querySelector('#poll-menu .dropdown__option[data-value="15000"]');
    return opt && opt.getAttribute('aria-selected') === 'true';
  }, { timeout: 2000 });
  const newActive = await page.getAttribute('#poll-menu .dropdown__option--active', 'data-value');
  check('poll:active-moved-to-15s', newActive === '15000', `value=${newActive}`);
  const labelText = await page.textContent('#poll-label');
  check('poll:trigger-label-reflects-15s', /15/.test(labelText), `label="${labelText}"`);
}

// 종목 탭 add/remove 플로우 — Yahoo 검색에 의존하지 않고 mp-stocks 직접 주입으로 결정적 검증
// Stocks add/remove flow — deterministic test via direct mp-stocks injection (avoids Yahoo search flakiness)
async function test_stocks_add_remove(page) {
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-stocks'));
  await page.goto(URL, { waitUntil: 'networkidle' });

  // [1] 정적 6개만 있을 때 stocks 탭 카드 = 6
  // [1] With no user stocks, stocks tab shows 6 default cards
  await page.click('.tab[data-tab="stocks"]');
  await page.waitForSelector('[data-tab-section="stocks"]:not([hidden]) .chart-card', { timeout: 10000 });
  const baseline = await page.$$eval('[data-tab-section="stocks"]:not([hidden]) .chart-card', (els) => els.length);
  check('stocks-flow:baseline-6-cards', baseline === 6, `count=${baseline}`);

  // [2] mp-stocks 에 1개 주입 + 새로고침 → 카드 = 7
  //     localStorage 가 정적 6개와 중복되지 않는 임의 심볼 사용
  // [2] Inject one extra stock + reload → 7 cards
  await page.evaluate(() => {
    localStorage.setItem('mp-stocks', JSON.stringify([
      { symbol: 'AAPL', title: 'Apple' }
    ]));
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('.tab[data-tab="stocks"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-tab-section="stocks"]:not([hidden]) .chart-card').length === 7, { timeout: 10000 });
  const afterAdd = await page.$$eval('[data-tab-section="stocks"]:not([hidden]) .chart-card', (els) => els.length);
  check('stocks-flow:7-cards-after-inject', afterAdd === 7, `count=${afterAdd}`);

  // [3] AAPL 카드에는 ✕ 제거 버튼이 있어야 하지만 정적 6개에는 없어야 함
  // [3] The injected AAPL card has a remove button; the static 6 do not
  const aaplHasRemove = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="stocks"]:not([hidden]) [data-symbol="AAPL"]');
    return !!(card && card.querySelector('.chart-card__remove'));
  });
  check('stocks-flow:aapl-has-remove-btn', aaplHasRemove === true);
  const staticHasNoRemove = await page.evaluate(() => {
    const card = document.querySelector('[data-tab-section="stocks"]:not([hidden]) [data-symbol="005930.KS"]');
    return !!(card && !card.querySelector('.chart-card__remove'));
  });
  check('stocks-flow:static-card-no-remove-btn', staticHasNoRemove === true);

  // [4] ✕ 제거 클릭 → AAPL 카드 사라짐 + localStorage 비어있음
  // [4] Click ✕ → AAPL card removed + localStorage cleared
  await page.click('[data-tab-section="stocks"]:not([hidden]) [data-symbol="AAPL"] .chart-card__remove');
  await page.waitForFunction(() => !document.querySelector('[data-tab-section="stocks"]:not([hidden]) [data-symbol="AAPL"]'), { timeout: 3000 });
  const afterRemove = await page.$$eval('[data-tab-section="stocks"]:not([hidden]) .chart-card', (els) => els.length);
  check('stocks-flow:back-to-6-after-remove', afterRemove === 6, `count=${afterRemove}`);
  const storedAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('mp-stocks') || '[]'));
  check('stocks-flow:localStorage-cleared-after-remove', Array.isArray(storedAfter) && storedAfter.length === 0, `stored=${JSON.stringify(storedAfter)}`);
}

// ja / zh 인스트루먼트 타이틀 (4언어 cycle 통해 KS11 카드 표시 검증)
// ja / zh instrument titles via 4-way lang cycle on the KS11 card
async function test_i18n_instrument_titles_ja_zh(page) {
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem('mp-lang'));
  await page.goto(`${URL}/?tab=indices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');

  // ko → en (1 click) → ja (2 clicks) → zh (3 clicks) — 명시 toggle 횟수로 도달
  // From ko: 2 clicks reach ja, 3 clicks reach zh
  await page.click('#lang-toggle');
  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'ja', { timeout: 3000 });
  const titleJa = await page.evaluate(() => {
    const el = document.querySelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');
    return el ? el.textContent : null;
  });
  check('i18n-jazh:ja-KS11-title', titleJa === 'コスピ', `got="${titleJa}"`);

  await page.click('#lang-toggle');
  await page.waitForFunction(() => document.documentElement.getAttribute('lang') === 'zh', { timeout: 3000 });
  const titleZh = await page.evaluate(() => {
    const el = document.querySelector('[data-tab-section="indices"]:not([hidden]) [data-symbol="^KS11"] .chart-card__title');
    return el ? el.textContent : null;
  });
  check('i18n-jazh:zh-KS11-title', titleZh === '韩国综合指数 (KOSPI)', `got="${titleZh}"`);
}

// Yahoo 미인식 심볼 → 502 가 아니라 200 + `{ error, symbol }` 로 응답해야 함
// 브라우저 콘솔의 빨간 GET 노이즈 차단 (§2.20 fix)
// Unknown symbols must respond 200 + `{ error, symbol }` (not 502) to keep the browser console clean (§2.20 fix)
async function test_quote_error_payload(page) {
  const resp = await page.request.get(`${URL}/api/quote?symbol=__INVALID_TICKER_XYZ__&range=1d&interval=15m`);
  check('error-payload:status-200', resp.status() === 200, `status=${resp.status()}`);
  const json = await resp.json();
  check('error-payload:has-error-field', typeof json.error === 'string' && json.error.length > 0, `error=${json.error}`);
  check('error-payload:no-chart-result', !(json.chart && json.chart.result), `chart=${JSON.stringify(json.chart || null).slice(0, 80)}`);
}

// /api/quote 입력 검증 — SSRF/injection 1차 방어선이므로 회귀가 가장 위험
// 5가지 invalid path (missing symbol / bad symbol / bad interval / bad range / bad period) 모두 400 + error
// /api/quote input validation — first line of defense against SSRF/injection; regressions here are highest-risk.
// All five invalid paths (missing / bad symbol / bad interval / bad range / bad period) must reply 400 + error
async function test_quote_input_validation(page) {
  // [1] symbol 누락 → 400
  // [1] missing symbol → 400
  const r1 = await page.request.get(`${URL}/api/quote`);
  check('validate:missing-symbol-400', r1.status() === 400, `status=${r1.status()}`);

  // [2] SYMBOL_PATTERN 불일치 (특수문자) → 400 invalid symbol
  // [2] symbol fails SYMBOL_PATTERN (special chars) → 400 invalid symbol
  const r2 = await page.request.get(`${URL}/api/quote?symbol=${encodeURIComponent('<>bad<>')}`);
  check('validate:invalid-symbol-400', r2.status() === 400, `status=${r2.status()}`);

  // [3] interval 화이트리스트 외 → 400 + 거부된 입력값을 응답에 echo 하지 않음 (M1 보안)
  // [3] interval not in whitelist → 400, and the rejected input is NOT echoed back (M1 security)
  const r3 = await page.request.get(`${URL}/api/quote?symbol=AAPL&range=1d&interval=${encodeURIComponent('<x>999h')}`);
  check('validate:invalid-interval-400', r3.status() === 400, `status=${r3.status()}`);
  const r3body = await r3.text();
  check('validate:interval-no-echo', !r3body.includes('999h') && !r3body.includes('<x>'), `body=${r3body}`);

  // [4] range 화이트리스트 외 (period1/2 미지정) → 400 + 거부된 입력값 echo 없음 (M1 보안)
  // [4] range not in whitelist (no period1/2 override) → 400, and the rejected input is NOT echoed back (M1 security)
  const r4 = await page.request.get(`${URL}/api/quote?symbol=AAPL&interval=1d&range=${encodeURIComponent('<x>99y')}`);
  check('validate:invalid-range-400', r4.status() === 400, `status=${r4.status()}`);
  const r4body = await r4.text();
  check('validate:range-no-echo', !r4body.includes('99y') && !r4body.includes('<x>'), `body=${r4body}`);

  // [5] period1/period2 가 숫자가 아님 → 400 invalid period1/period2
  // [5] period1/period2 non-numeric → 400 invalid period1/period2
  const r5 = await page.request.get(`${URL}/api/quote?symbol=AAPL&interval=1d&period1=abc&period2=xyz`);
  check('validate:invalid-period-400', r5.status() === 400, `status=${r5.status()}`);
}

(async () => {
  await with_browser(test_security_headers);
  await with_browser(test_quote_error_payload);
  await with_browser(test_quote_input_validation);
  await with_browser(test_crosshair_sync_toggle);
  await with_browser(test_poll_selector_change);
  await with_browser(test_stocks_add_remove);
  await with_browser(test_i18n_instrument_titles_ja_zh);
  await with_browser(test_a11_swipe_timeframe);
  await with_browser(test_density_toggle);
  await with_browser(test_color_scheme_toggle);
  await with_browser(test_favorites_no_search);
  await with_browser(test_stocks_tab);
  await with_browser(test_theme_toggle);
  await with_browser(test_lang_toggle);
  await with_browser(test_tab_keyboard_nav);
  await with_browser(test_favorite_toggle);
  await with_browser(test_modal_open_close);
  await with_browser(test_modal_csv_download);
  await with_browser(test_watchlist_reorder_persisted);
  await with_browser(test_i18n_instrument_titles_localized);
  await with_browser(test_i18n_aria_labels_localized);
  await with_browser(test_indicators_toggle_persisted);
  await with_browser(test_indicators_rsi_toggle);
  await with_browser(test_indicators_macd_toggle);
  await with_browser(test_crypto_tab);
  await with_browser(test_treasuries_intraday_fallback);
  await with_browser(test_performance_tab);
  await with_browser(test_compare_tab);
  await with_browser(test_visual_tab);
  await with_browser(test_default_range_3mo);
  await with_browser(test_modal_compare_mode);
  await with_browser(test_url_deeplink_read_and_write);
  await with_browser(test_bar_chart_type_available);
  await with_browser(test_indicator_hover_tooltip_i18n);
  await with_browser(test_range_high_low_consistency);
  await with_browser(test_i18n_external_file_loaded);
  await with_browser(test_toast_show_and_dismiss);
  await with_browser(test_card_minimize_toggle);
  await with_browser(test_lang_4way_cycle);

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log('\n=== Results ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
  }
  console.log(`\nTotal: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((err) => {
  console.error('Suite error:', err);
  process.exit(2);
});
