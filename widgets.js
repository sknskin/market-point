// Market Point - Lightweight Charts edition
// Market Point - 라이트웨이트 차트 버전
//
// Data flow / 데이터 흐름:
//   browser -> /api/quote -> server.js -> Yahoo Finance -> Lightweight Charts
//
// All symbols use Yahoo Finance naming. No TradingView widget popups.
// 모든 심볼은 Yahoo Finance 표기. TradingView 위젯 팝업 없음.

// Polling interval for refreshing chart data (ms).
// 0 means polling is paused. Mutable via the toolbar selector.
// 차트 데이터 갱신 주기 (ms). 0 = 일시정지. 툴바 selector 로 변경됨.
let active_refresh_ms = 60 * 1000;
// 1초 글로벌 last-update 라벨 갱신 타이머 — bootstrap 에서 setInterval ID 저장
// Global 1-second tick that refreshes the last-update label; ID stored at bootstrap
let last_update_timer = null;

// Active OHLC range and interval (mutable - changed by timeframe bar)
// 활성 OHLC 범위와 간격 (timeframe 바에서 변경됨)
let active_interval = '1d';
// 기본 range — 일봉(1d) 에서 약 65 거래일 (≈2~3개월) 보이도록 '3mo' 채택
// Yahoo 표준 옵션은 [1d/5d/1mo/3mo/6mo/1y/2y/5y/10y/ytd/max] — '2mo' 는 비표준이므로 가장 가까운 '3mo' 사용
// Default range — '3mo' shows ~65 trading days (≈2-3 months) on the daily interval.
// Yahoo only allows [1d/5d/1mo/3mo/6mo/1y/2y/5y/10y/ytd/max]; '2mo' is non-standard, so '3mo' is the closest fit.
let active_range = '3mo';

// Active main-series chart type: 'line' | 'area' | 'candle'
// 활성 메인 시리즈 차트 형태. initialize_chart_types() 가 마크업의 활성
// 버튼을 읽어 최종 값을 결정하므로 여기 디폴트는 HTML 과 일관시키기 위함.
let active_chart_type = 'area';

// Registry of built cards per section, used to reload on timeframe change
// 섹션별 빌드된 카드 등록부, timeframe 변경 시 리로드용
const SECTION_CARDS = new Map();
const SECTION_TIMERS = new Map();

// Lightweight Charts CDN expects the global `LightweightCharts`
// Lightweight Charts CDN 은 전역 `LightweightCharts` 를 노출

// Widget specs grouped by tab section
// 섹션별 위젯 정의 (Yahoo Finance 심볼)
// delayed: true 이면 헤더에 "지연" 뱃지 표시
const WIDGET_CONFIG = {
  indices: [
    { symbol: '^KS11', titleKey: 'instrument.KS11', delayed: true },
    { symbol: '^KQ11', titleKey: 'instrument.KQ11', delayed: true },
    { symbol: '^KS200', titleKey: 'instrument.KS200', delayed: true },
    { symbol: '^SOX', titleKey: 'instrument.SOX' },
    { symbol: '^NDX', titleKey: 'instrument.NDX' },
    { symbol: '^IXIC', titleKey: 'instrument.IXIC' },
    { symbol: '^GSPC', titleKey: 'instrument.GSPC' },
    { symbol: '^DJI', titleKey: 'instrument.DJI' },
    { symbol: '^RUT', titleKey: 'instrument.RUT' },
    { symbol: '^VIX', titleKey: 'instrument.VIX' },
    { symbol: '^N225', titleKey: 'instrument.N225' },
    { symbol: '^HSI', titleKey: 'instrument.HSI' },
    { symbol: '000001.SS', titleKey: 'instrument.SSEC' },
    { symbol: '^STOXX50E', titleKey: 'instrument.STOXX50E' },
    { symbol: '^GDAXI', titleKey: 'instrument.GDAXI' },
    { symbol: '^FTSE', titleKey: 'instrument.FTSE' },
    { symbol: '^FCHI', titleKey: 'instrument.FCHI' }
  ],
  fx: [
    { symbol: 'KRW=X', titleKey: 'instrument.USD_KRW' },
    { symbol: 'EURKRW=X', titleKey: 'instrument.EUR_KRW' },
    { symbol: 'JPYKRW=X', titleKey: 'instrument.JPY_KRW' },
    { symbol: 'CNYKRW=X', titleKey: 'instrument.CNY_KRW' },
    { symbol: 'DX-Y.NYB', titleKey: 'instrument.DXY' },
    { symbol: 'EURUSD=X', titleKey: 'instrument.EUR_USD' },
    { symbol: 'JPY=X', titleKey: 'instrument.USD_JPY' },
    { symbol: 'GBPUSD=X', titleKey: 'instrument.GBP_USD' },
    { symbol: 'CNY=X', titleKey: 'instrument.USD_CNY' },
    { symbol: 'CHF=X', titleKey: 'instrument.USD_CHF' },
    { symbol: 'AUDUSD=X', titleKey: 'instrument.AUD_USD' },
    { symbol: 'CAD=X', titleKey: 'instrument.USD_CAD' },
    { symbol: 'NZDUSD=X', titleKey: 'instrument.NZD_USD' }
  ],
  commodities: [
    { symbol: 'CL=F', titleKey: 'instrument.WTI' },
    { symbol: 'BZ=F', titleKey: 'instrument.BRENT' },
    { symbol: 'NG=F', titleKey: 'instrument.NATGAS' },
    { symbol: 'GC=F', titleKey: 'instrument.GOLD' },
    { symbol: 'SI=F', titleKey: 'instrument.SILVER' },
    { symbol: 'PL=F', titleKey: 'instrument.PLATINUM' },
    { symbol: 'PA=F', titleKey: 'instrument.PALLADIUM' },
    { symbol: 'HG=F', titleKey: 'instrument.COPPER' },
    { symbol: 'ZC=F', titleKey: 'instrument.CORN' },
    { symbol: 'ZS=F', titleKey: 'instrument.SOYBEAN' },
    { symbol: 'ZW=F', titleKey: 'instrument.WHEAT' },
    { symbol: 'KC=F', titleKey: 'instrument.COFFEE' },
    { symbol: 'SB=F', titleKey: 'instrument.SUGAR' },
    { symbol: 'CC=F', titleKey: 'instrument.COCOA' },
    { symbol: 'CT=F', titleKey: 'instrument.COTTON' }
  ],
  futures: [
    { symbol: 'NQ=F', titleKey: 'instrument.NQ_FUT' },
    { symbol: 'ES=F', titleKey: 'instrument.ES_FUT' },
    { symbol: 'YM=F', titleKey: 'instrument.YM_FUT' },
    { symbol: 'RTY=F', titleKey: 'instrument.RTY_FUT' },
    { symbol: 'CL=F', titleKey: 'instrument.CL_FUT' },
    { symbol: 'GC=F', titleKey: 'instrument.GC_FUT' },
    { symbol: 'SI=F', titleKey: 'instrument.SI_FUT' },
    { symbol: '6E=F', titleKey: 'instrument.EURO_FUT' },
    { symbol: '6J=F', titleKey: 'instrument.YEN_FUT' }
  ],
  treasuries: [
    { symbol: '^IRX', titleKey: 'instrument.IRX', unit: '%' },
    { symbol: '^FVX', titleKey: 'instrument.FVX', unit: '%' },
    { symbol: '^TNX', titleKey: 'instrument.TNX', unit: '%' },
    { symbol: '^TYX', titleKey: 'instrument.TYX', unit: '%' },
    { symbol: 'ZT=F', titleKey: 'instrument.ZT_FUT' },
    { symbol: 'ZF=F', titleKey: 'instrument.ZF_FUT' },
    { symbol: 'ZN=F', titleKey: 'instrument.ZN_FUT' },
    { symbol: 'ZB=F', titleKey: 'instrument.ZB_FUT' },
    { symbol: 'TN=F', titleKey: 'instrument.TN_FUT' },
    { symbol: 'UB=F', titleKey: 'instrument.UB_FUT' }
  ],
  // 개별종목 탭 — 기본 6개는 고정, 사용자는 검색으로 추가 (mp-stocks localStorage)
  // Stocks tab — 6 default tickers (fixed), users append via search (mp-stocks localStorage)
  stocks: [
    { symbol: '005930.KS', titleKey: 'instrument.005930.KS' },
    { symbol: '000660.KS', titleKey: 'instrument.000660.KS' },
    { symbol: 'NVDA',      titleKey: 'instrument.NVDA' },
    { symbol: 'GOOGL',     titleKey: 'instrument.GOOGL' },
    { symbol: 'MU',        titleKey: 'instrument.MU' },
    { symbol: 'MSFT',      titleKey: 'instrument.MSFT' }
  ],
  // 가상자산 탭 — Yahoo USD 페어. KRW 페어는 직접 지원 안 함
  // Crypto tab — Yahoo USD pairs. KRW pairs are not directly supported by Yahoo
  crypto: [
    { symbol: 'BTC-USD',  titleKey: 'instrument.BTC-USD' },
    { symbol: 'ETH-USD',  titleKey: 'instrument.ETH-USD' },
    { symbol: 'SOL-USD',  titleKey: 'instrument.SOL-USD' },
    { symbol: 'BNB-USD',  titleKey: 'instrument.BNB-USD' },
    { symbol: 'XRP-USD',  titleKey: 'instrument.XRP-USD' },
    { symbol: 'DOGE-USD', titleKey: 'instrument.DOGE-USD' }
  ]
};

// C5 수익률 탭 — 시장 대표 12종목 (기존 instrument titleKey 재사용, 신규 i18n 키 없음).
// 전역 timeframe 과 무관하게 1y/1d 로 fetch 해 1D/1W/1M/YTD 수익률을 막대로 비교.
// C5 performance tab — 12 headline instruments (reuse existing instrument titleKeys, no new i18n keys).
// Fetched at 1y/1d independent of the global timeframe to compare 1D/1W/1M/YTD returns as bars.
const PERF_SYMBOLS = [
  { symbol: '^GSPC', titleKey: 'instrument.GSPC' },
  { symbol: '^IXIC', titleKey: 'instrument.IXIC' },
  { symbol: '^DJI', titleKey: 'instrument.DJI' },
  { symbol: '^KS11', titleKey: 'instrument.KS11' },
  { symbol: '^N225', titleKey: 'instrument.N225' },
  { symbol: '^HSI', titleKey: 'instrument.HSI' },
  { symbol: 'KRW=X', titleKey: 'instrument.USD_KRW' },
  { symbol: 'DX-Y.NYB', titleKey: 'instrument.DXY' },
  { symbol: 'CL=F', titleKey: 'instrument.WTI' },
  { symbol: 'GC=F', titleKey: 'instrument.GOLD' },
  { symbol: '^TNX', titleKey: 'instrument.TNX' },
  { symbol: 'BTC-USD', titleKey: 'instrument.BTC-USD' }
];

// Marker attribute used to remember which grids have been built
// 빌드된 그리드를 표시하는 속성
const BUILT_ATTR = 'data-built';

// ─── Indicators (B1) ───────────────────────────────────────
// 이동평균선 정의 — 색상은 테마 무관 고정 (가독성 우선)
// MA definitions; colors are theme-agnostic for readability
const INDICATORS = {
  // 색상: Tailwind 500 톤 — 다크/라이트 테마 모두 가독성 확보
  // Colors: Tailwind 500 tier — better legibility under both dark and light themes
  sma20: { label: 'SMA 20', color: '#f59e0b', kind: 'sma', period: 20 },
  sma50: { label: 'SMA 50', color: '#06b6d4', kind: 'sma', period: 50 },
  sma200: { label: 'SMA 200', color: '#f43f5e', kind: 'sma', period: 200 },
  ema20: { label: 'EMA 20', color: '#f97316', kind: 'ema', period: 20 },
  vwma20: { label: 'VWMA 20', color: '#8b5cf6', kind: 'vwma', period: 20 },
  bb: { label: 'BB(20,2)', color: '#10b981', kind: 'bb', period: 20, stdDev: 2 },
  // VWAP — 거래일 단위 누적 (intraday 전용). 1d/1wk 에서는 토글 자동 숨김
  // VWAP — per-trading-day cumulative (intraday only). Hidden for 1d/1wk
  vwap: { label: 'VWAP', color: '#0ea5e9', kind: 'vwap', intradayOnly: true },
  // RSI — 별도 priceScaleId 로 sub-pane 구현 (LWC v4 multi-pane 미지원 우회)
  // RSI — separate priceScaleId emulates a sub-pane (LWC v4 has no native multi-pane support)
  rsi: { label: 'RSI 14', color: '#a855f7', kind: 'rsi', period: 14 },
  // MACD(12,26,9) — RSI 와 같은 sub-pane 패턴 (3 series: macd/signal/histogram)
  // RSI 와 같은 영역을 공유하므로 상호 배타 (EXCLUSIVE_INDICATOR_GROUPS)
  // MACD(12,26,9) — same sub-pane pattern as RSI (3 series: macd/signal/histogram).
  // Mutually exclusive with RSI because they share the same band (see EXCLUSIVE_INDICATOR_GROUPS).
  macd: { label: 'MACD(12,26,9)', color: '#3b82f6', signalColor: '#eab308', kind: 'macd', fast: 12, slow: 26, signal: 9 }
};
// VWAP 가 의미 있는 intraday timeframe 화이트리스트
// Intraday timeframes where VWAP makes sense
const INTRADAY_INTERVALS = new Set(['1m', '5m', '15m', '1h']);
// 일부 종목(예: yield index ^IRX/^TNX)은 Yahoo 가 intraday(특히 1분)봉을 제공하지 않음.
// 그런 카드는 요청한 intraday 간격에서 빈 응답이 오면 아래 일봉 간격으로 폴백한다.
// Some symbols (e.g. yield indices ^IRX/^TNX) have no intraday (esp. 1-min) bars on Yahoo.
// Such cards fall back to this daily interval when the requested intraday interval returns empty.
const FALLBACK_INTERVAL = '1d';
const FALLBACK_RANGE = '3mo';
// Yahoo 가 1분봉(interval=1m)을 제공하지 않는 종목 — 수익률 지수 + soft commodities (5분 이상은 지원).
// 1분 기간에서 이런 종목이 섹션에 하나라도 있으면 섹션 전체를 일봉으로 통일해 시간축 혼재(월/일)를 막는다.
// Symbols Yahoo serves no 1-minute bars for — yield indices + soft commodities (5m+ works fine).
// At the 1m timeframe, if a section holds any of these, the whole section unifies to daily to avoid a mixed (month/day) axis.
const NO_1M_DATA_SYMBOLS = new Set([
  '^IRX', '^FVX', '^TNX', '^TYX',
  'KC=F', 'SB=F', 'CC=F', 'CT=F'
]);
const INDICATOR_LINE_WIDTH = 3;
const INDICATORS_KEY = 'mp-indicators';

// 차트 봉 간격 (px) — TradingView 기본값과 유사. daily 65봉(3mo) 기준일자가 빽빽하게 보이도록
// Chart bar spacing (px) — mirrors TradingView's default; keeps daily 65-bar (3mo) date labels dense
const DEFAULT_BAR_SPACING = 4;

// Sub-pane (oscillator) 분할 상수 — LWC v4 priceScaleId 트릭으로 한 캔버스 3-zone 구성
// Price (top) / Oscillator (middle, RSI or MACD) / Volume (bottom). 토글 off 시 price margin 복원
// Sub-pane split via priceScaleId trick — Price (top) / Oscillator (middle, RSI or MACD) / Volume (bottom)
// RSI / MACD share the middle band; restore price margin when both are off
const RSI_PRICE_SCALE_ID = 'rsi';
const MACD_PRICE_SCALE_ID = 'macd';
const RSI_BAND_COLOR = '#9ca3af';
const RSI_OVERBOUGHT = 70;
const RSI_OVERSOLD = 30;
const PRICE_SCALE_MARGINS_DEFAULT = { top: 0.05, bottom: 0.28 };
const PRICE_SCALE_MARGINS_WITH_OSCILLATOR = { top: 0.05, bottom: 0.55 };
const OSCILLATOR_SCALE_MARGINS = { top: 0.5, bottom: 0.28 };
// 한 그룹 안에서는 동시에 하나만 활성 (sub-pane 공유 충돌 방지)
// Only one indicator per group can be active at a time (avoids sub-pane conflict)
const EXCLUSIVE_INDICATOR_GROUPS = [['rsi', 'macd']];

function load_active_indicators() {
  try {
    const raw = localStorage.getItem(INDICATORS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((k) => INDICATORS[k]));
    }
  } catch (_) {
    // localStorage 접근 실패 — 빈 set 으로 시작
  }
  return new Set();
}

function save_active_indicators() {
  try {
    localStorage.setItem(INDICATORS_KEY, JSON.stringify([...active_indicators]));
  } catch (_) {
    // localStorage 사용 불가 환경에서는 메모리 상태만 유지
  }
}

let active_indicators = load_active_indicators();
let modal_indicator_series = null;

// ─── URL deep-link (A7) ────────────────────────────────────
// URL ?tab=…&i=…&t=…&ind=…  ↔  current UI state
// 기본값(indices/1d/area/no indicators)이면 파라미터 생략 → clean URL
// Default values produce a clean URL (no query string)
const URL_PARAM = { tab: 'tab', interval: 'i', chartType: 't', indicators: 'ind' };

// 홈(메인) 화면 섹션 — 로고 클릭/기본 진입 시 표시되는 Helios 비주얼. 시장 탭 바에는 없음.
// Home (main) screen section — the Helios visual shown on logo click / default entry. Not in the market tab bar.
const HOME_SECTION = 'visual';

function read_state_from_url() {
  if (typeof window === 'undefined' || !window.URLSearchParams) return {};
  const params = new URLSearchParams(window.location.search);
  const state = {};
  const tab = params.get(URL_PARAM.tab);
  if (tab) state.tab = tab;
  const i = params.get(URL_PARAM.interval);
  if (i) state.interval = i;
  const t = params.get(URL_PARAM.chartType);
  if (t) state.chartType = t;
  const ind = params.get(URL_PARAM.indicators);
  if (ind) state.indicators = ind.split(',').filter((k) => INDICATORS[k]);
  return state;
}

// 마크업의 active 클래스/aria + active_* 모듈 변수를 URL state 로 미리 정렬.
// initialize_* 들이 이 상태를 그대로 읽어 자연스러운 초기 동작을 함.
// Pre-align DOM and module state with the URL so initializers pick it up.
function apply_state_to_dom(state) {
  if (!state) return;
  if (state.interval) {
    const opt = document.querySelector(`.dropdown__option[data-interval="${CSS.escape(state.interval)}"]`);
    if (opt) {
      document.querySelectorAll('.dropdown__option[data-interval]').forEach((o) => {
        o.classList.remove('dropdown__option--active');
        o.setAttribute('aria-selected', 'false');
      });
      opt.classList.add('dropdown__option--active');
      opt.setAttribute('aria-selected', 'true');
      active_interval = opt.dataset.interval || active_interval;
      active_range = opt.dataset.range || active_range;
      // trigger 라벨도 같이 동기화
      // Mirror the label into the trigger right away
      const labelEl = document.getElementById('timeframe-label');
      if (labelEl) {
        const key = opt.getAttribute('data-i18n');
        if (key) labelEl.setAttribute('data-i18n', key);
        labelEl.textContent = opt.textContent.trim();
      }
    }
  }
  if (state.chartType) {
    const opt = document.querySelector(`#chart-type-menu .dropdown__option[data-chart-type="${CSS.escape(state.chartType)}"]`);
    if (opt) {
      document.querySelectorAll('#chart-type-menu .dropdown__option[data-chart-type]').forEach((o) => {
        o.classList.remove('dropdown__option--active');
        o.setAttribute('aria-selected', 'false');
      });
      opt.classList.add('dropdown__option--active');
      opt.setAttribute('aria-selected', 'true');
      active_chart_type = opt.dataset.chartType || active_chart_type;
      // trigger 라벨 동기화
      // Mirror the label into the trigger
      const labelEl = document.getElementById('chart-type-label');
      if (labelEl) {
        const key = opt.getAttribute('data-i18n');
        if (key) labelEl.setAttribute('data-i18n', key);
        labelEl.textContent = opt.textContent.trim();
      }
    }
  }
  if (state.indicators) {
    active_indicators = new Set(state.indicators);
    save_active_indicators();
  }
  if (state.tab) {
    const tabBtn = document.querySelector(`.tab[data-tab="${CSS.escape(state.tab)}"]`);
    if (tabBtn) {
      document.querySelectorAll('.tab[data-tab]').forEach((b) => b.setAttribute('aria-selected', 'false'));
      tabBtn.setAttribute('aria-selected', 'true');
    }
  }
}

function write_state_to_url() {
  if (typeof window === 'undefined' || !window.history || !window.history.replaceState) return;
  const params = new URLSearchParams();
  // 홈(비주얼)이 기본 진입이므로 홈일 때는 tab 파라미터 생략 (clean URL). 그 외 탭만 기록.
  // Home (visual) is the default entry, so omit the tab param on home (clean URL); record other tabs only.
  if (current_active_section && current_active_section !== HOME_SECTION) {
    params.set(URL_PARAM.tab, current_active_section);
  }
  if (active_interval && active_interval !== '1d') {
    params.set(URL_PARAM.interval, active_interval);
  }
  if (active_chart_type && active_chart_type !== 'area') {
    params.set(URL_PARAM.chartType, active_chart_type);
  }
  if (active_indicators && active_indicators.size > 0) {
    params.set(URL_PARAM.indicators, [...active_indicators].join(','));
  }
  const qs = params.toString();
  const url = qs ? `?${qs}` : window.location.pathname;
  try {
    window.history.replaceState({}, '', url);
  } catch (_) {
    // history API 사용 불가 환경 — 무시
  }
}

// ─── Watchlist (favorites) ─────────────────────────────────
// 즐겨찾기 — localStorage 기반 사용자 정의 종목 목록
const WATCHLIST_KEY = 'mp-watchlist';

function load_watchlist() {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // 호환성: spec 형식 검증 — symbol 필수, title 또는 titleKey 중 하나 이상 필요
    // Validate shape: symbol required; title OR titleKey accepted (post-i18n migration)
    return parsed.filter((s) =>
      s && typeof s.symbol === 'string'
      && (typeof s.title === 'string' || typeof s.titleKey === 'string')
    );
  } catch (_) {
    return [];
  }
}

function save_watchlist(list) {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list));
  } catch (_) {
    // localStorage 사용 불가 환경에서는 메모리 변경만 (다음 새로고침에 손실)
  }
}

function is_favorite(symbol) {
  return load_watchlist().some((s) => s.symbol === symbol);
}

// DOM 순서대로 watchlist 를 재정렬해 저장
// Reorder the saved watchlist to match a provided symbol order
function reorder_watchlist(orderedSymbols) {
  if (!Array.isArray(orderedSymbols) || !orderedSymbols.length) return;
  const list = load_watchlist();
  const bySymbol = new Map(list.map((s) => [s.symbol, s]));
  const next = [];
  const seen = new Set();
  // 1) 사용자가 지정한 순서를 우선
  // 1) Honour the user-provided order first
  for (const sym of orderedSymbols) {
    const item = bySymbol.get(sym);
    if (item && !seen.has(sym)) {
      next.push(item);
      seen.add(sym);
    }
  }
  // 2) 누락된 기존 항목은 원래 순서를 유지하며 뒤에 붙임 (정합성 안전망)
  // 2) Append any items missing from the new order, preserving original order (safety net)
  for (const item of list) {
    if (!seen.has(item.symbol)) next.push(item);
  }
  save_watchlist(next);
}

function toggle_favorite(spec) {
  const list = load_watchlist();
  const idx = list.findIndex((s) => s.symbol === spec.symbol);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push({
      symbol: spec.symbol,
      title: spec.title,
      titleKey: spec.titleKey,
      unit: spec.unit,
      delayed: spec.delayed
    });
  }
  save_watchlist(list);
  return idx < 0;  // 새로 추가됐는지 여부 반환
}

// ─── 개별종목 탭 (Stocks) — 사용자 추가 종목 저장 ──────────
// stocks 섹션은 WIDGET_CONFIG.stocks (정적 6개) + USER_STOCKS_KEY localStorage 합쳐 표시
// Stocks tab — merges WIDGET_CONFIG.stocks (6 fixed) with user-added entries (USER_STOCKS_KEY)
const USER_STOCKS_KEY = 'mp-stocks';

function load_user_stocks() {
  try {
    const raw = localStorage.getItem(USER_STOCKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => s && typeof s.symbol === 'string') : [];
  } catch (_) {
    return [];
  }
}

function save_user_stocks(arr) {
  try {
    localStorage.setItem(USER_STOCKS_KEY, JSON.stringify(arr));
  } catch (_) {
    // localStorage 사용 불가 환경 무시
    // Ignore when localStorage is unavailable
  }
}

function add_user_stock(spec) {
  const list = load_user_stocks();
  // 정적 6개 + 기존 사용자 추가 종목 중복 차단
  // Reject duplicates against the static 6 + already-added user entries
  const staticSymbols = (WIDGET_CONFIG.stocks || []).map((s) => s.symbol);
  if (staticSymbols.includes(spec.symbol)) return false;
  if (list.some((s) => s.symbol === spec.symbol)) return false;
  list.push({ symbol: spec.symbol, title: spec.title, titleKey: spec.titleKey });
  save_user_stocks(list);
  return true;
}

function remove_user_stock(symbol) {
  const list = load_user_stocks();
  save_user_stocks(list.filter((s) => s.symbol !== symbol));
}

function is_user_added_stock(symbol) {
  return load_user_stocks().some((s) => s.symbol === symbol);
}

// ─── Card minimize (collapse) state ────────────────────────
// 카드 접기 상태 — symbol 단위로 localStorage 영속화
const MINIMIZED_KEY = 'mp-minimized-cards';

function load_minimized_set() {
  try {
    const raw = localStorage.getItem(MINIMIZED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    // 문자열 symbol 만 통과시켜 손상된 데이터로부터 보호
    // Filter to string symbols to guard against corrupted entries
    return new Set(Array.isArray(arr) ? arr.filter((s) => typeof s === 'string') : []);
  } catch (_) {
    return new Set();
  }
}

function save_minimized_set(set) {
  try {
    localStorage.setItem(MINIMIZED_KEY, JSON.stringify([...set]));
  } catch (_) {
    // localStorage 사용 불가 환경에서는 메모리 변경만 (다음 새로고침에 손실)
    // Storage unavailable — memory-only (lost on reload)
  }
}

let minimized_cards = load_minimized_set();

// 카드 접기/펼치기 토글 + 영속화 + 버튼 라벨 갱신
// Toggle the card's collapsed state, persist it, and refresh button labels
function toggle_card_minimize(spec, cardEl, btn) {
  if (!spec || !spec.symbol) return;
  const isMin = minimized_cards.has(spec.symbol);
  if (isMin) {
    minimized_cards.delete(spec.symbol);
    cardEl.classList.remove('chart-card--minimized');
    btn.setAttribute('aria-label', t('card.collapse'));
    btn.title = t('card.collapse');
    // display:none 해제 후 ResizeObserver 가 0x0 을 캐시했을 수 있으므로 강제 resize
    // Force resize after unhide — ResizeObserver may have cached 0x0 while hidden
    SECTION_CARDS.forEach((cards) => {
      cards.forEach((c) => {
        if (c.spec && c.spec.symbol === spec.symbol && c.chart && c.bodyEl) {
          requestAnimationFrame(() => {
            try {
              c.chart.resize(c.bodyEl.clientWidth, c.bodyEl.clientHeight);
            } catch (resizeErr) {
              // resize 실패는 무시 — 차트가 이미 제거된 경우 등
              // Ignore resize failure — chart may have been removed already
              console.warn('[market-point] chart resize 실패', resizeErr);
            }
          });
        }
      });
    });
  } else {
    minimized_cards.add(spec.symbol);
    cardEl.classList.add('chart-card--minimized');
    btn.setAttribute('aria-label', t('card.uncollapse'));
    btn.title = t('card.uncollapse');
  }
  save_minimized_set(minimized_cards);
}

// Track the timestamp of the last successful data fetch (any card)
// 가장 최근 성공한 데이터 fetch 시각 추적 (어느 카드든)
let last_update_ts = 0;

// Chart color theme — values resolved from CSS variables so the same
// palette is used by both stylesheet and Lightweight Charts options.
// 차트 색상 테마 — CSS 변수에서 값을 읽어 스타일시트와 LWC 옵션이 같은 팔레트 사용
// `refresh_chart_theme()` updates these in place after a theme switch.
const CHART_THEME = {
  background: '#0e1421',
  text: '#e6edf3',
  grid: '#1a2235',
  border: '#30363d',
  up: '#3fb950',
  down: '#f85149',
  neutral: '#58a6ff',
  volumeUp: 'rgba(63, 185, 80, 0.4)',
  volumeDown: 'rgba(248, 81, 73, 0.4)'
};

// Read a CSS variable from :root, trimmed
// 루트에서 CSS 변수 읽기 (공백 제거)
function read_css_var(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Refresh CHART_THEME values from the current CSS variables.
// 현재 CSS 변수 값으로 CHART_THEME 갱신
function refresh_chart_theme() {
  const bg = read_css_var('--chart-bg');
  const text = read_css_var('--text-primary');
  const grid = read_css_var('--chart-grid');
  const border = read_css_var('--chart-border');
  const up = read_css_var('--color-up');
  const down = read_css_var('--color-down');
  const neutral = read_css_var('--accent-blue');
  if (bg) CHART_THEME.background = bg;
  if (text) CHART_THEME.text = text;
  if (grid) CHART_THEME.grid = grid;
  if (border) CHART_THEME.border = border;
  if (up) CHART_THEME.up = up;
  if (down) CHART_THEME.down = down;
  if (neutral) CHART_THEME.neutral = neutral;
  // Volume colors derived from up/down so opacity stays consistent
  // 거래량 색상은 up/down 에서 파생 (투명도 일관)
  CHART_THEME.volumeUp = rgba_with_alpha(CHART_THEME.up, 0.4);
  CHART_THEME.volumeDown = rgba_with_alpha(CHART_THEME.down, 0.4);
}

// Decide line color based on the latest price change direction
// 최근 가격 변동 방향에 따라 라인 색상 결정
function determine_trend_color(card, meta) {
  const lastClose = card.allData.length ? card.allData[card.allData.length - 1].value : null;
  const prevClose = meta && meta.chartPreviousClose != null
    ? meta.chartPreviousClose
    : (card.allData.length > 1 ? card.allData[card.allData.length - 2].value : null);
  if (lastClose == null || prevClose == null) return CHART_THEME.neutral;
  if (lastClose > prevClose) return CHART_THEME.up;
  if (lastClose < prevClose) return CHART_THEME.down;
  return CHART_THEME.neutral;
}

// Parse Yahoo chart response into Lightweight Charts data + meta.
// Each volume point carries `_raw` so the tooltip can show the original value
// even when the displayed bar height has been capped.
// Yahoo 응답을 LWC 데이터로 변환. _raw 필드에 원본 거래량 보존
function parse_yahoo(json) {
  const result = json && json.chart && json.chart.result && json.chart.result[0];
  if (!result) {
    throw new Error(t('error.yahooEmpty'));
  }
  const meta = result.meta || {};
  const ts = result.timestamp || [];
  const q = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
  const opens = q.open || [];
  const closes = q.close || [];
  const volumes = q.volume || [];

  const highs = q.high || [];
  const lows = q.low || [];

  // 사전에 cap 임계 계산 (한 응답 단위)
  // Pre-compute cap from the response's own volume distribution
  const nonZeroVols = [];
  for (let i = 0; i < ts.length; i++) {
    const v = volumes[i];
    if (v != null && v > 0) nonZeroVols.push(v);
  }
  const volCap = compute_volume_cap(nonZeroVols);

  const lineData = [];
  const ohlcData = [];
  const volumeData = [];
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (c == null) continue;
    const o = opens[i] != null ? opens[i] : c;
    const h = highs[i] != null ? highs[i] : Math.max(o, c);
    const l = lows[i] != null ? lows[i] : Math.min(o, c);
    lineData.push({ time: ts[i], value: c });
    ohlcData.push({ time: ts[i], open: o, high: h, low: l, close: c });
    const v = volumes[i];
    if (v != null && v > 0) {
      const color = c >= o ? CHART_THEME.volumeUp : CHART_THEME.volumeDown;
      const displayed = v > volCap ? volCap : v;
      volumeData.push({ time: ts[i], value: displayed, color, _raw: v });
    }
  }
  return { data: lineData, ohlc: ohlcData, volume: volumeData, meta };
}

// ─── Toast notifications ───────────────────────────────────
// toast 기본 표시 시간 (ms)
// Default display duration for toast notifications (ms)
const TOAST_DEFAULT_DURATION_MS = 4000;
// 긴 안내문 (interval 변경 안내 등) 용 — 기본보다 2초 길게
// Longer duration for verbose advice messages (e.g., interval switch hint) — 2s longer
const TOAST_LONG_DURATION_MS = 6000;
// fade-out 완료 후 DOM 에서 제거까지 대기 시간 (ms) — CSS transition 과 맞춤
// Delay before removing toast from DOM after fade-out (ms) — matches CSS transition
const TOAST_FADE_OUT_MS = 250;

// 우측 하단 fade toast — 사용자가 알아야 할 일시적 사건 (fetch 실패 등) 알림
// Floating toast: surface transient events the user should notice (fetch fails, etc.)
function show_toast(message, type, durationMs) {
  if (typeof document === 'undefined') return;
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = 'toast toast--' + (type || 'info');
  el.setAttribute('role', 'status');
  el.textContent = String(message);
  container.appendChild(el);
  // 다음 프레임에 show 클래스 추가 → CSS transition 발화
  // Add the show class on the next frame so the CSS transition fires
  requestAnimationFrame(() => el.classList.add('toast--show'));
  const ms = typeof durationMs === 'number' && durationMs > 0 ? durationMs : TOAST_DEFAULT_DURATION_MS;
  setTimeout(() => {
    el.classList.remove('toast--show');
    setTimeout(() => { try { el.remove(); } catch (_) { /* 이미 제거된 경우 무시 / already removed */ } }, TOAST_FADE_OUT_MS);
  }, ms);
}

// ─── Watermark (A6) ────────────────────────────────────────
// 차트 중앙에 옅은 텍스트 워터마크 — 스크린샷 시 어느 종목인지 명확
// Faint center watermark so screenshots clearly identify the symbol
function apply_watermark(chart, text, fontSize) {
  if (!chart || typeof chart.applyOptions !== 'function' || !text) return;
  try {
    chart.applyOptions({
      watermark: {
        color: 'rgba(150, 150, 150, 0.10)',
        visible: true,
        text: String(text),
        fontSize: fontSize || 18,
        horzAlign: 'center',
        vertAlign: 'center'
      }
    });
  } catch (err) {
    console.error('[market-point] watermark 적용 실패', err);
  }
}

// ─── Crosshair sync (A1) ───────────────────────────────────
// 같은 timeframe 의 다른 카드 + 모달의 crosshair 위치를 함께 이동
// Broadcast crosshair time to other cards (same timeframe) and the modal
const CROSSHAIR_SYNC_KEY = 'mp-crosshair-sync';
let crosshair_sync_enabled = (() => {
  try {
    const v = localStorage.getItem(CROSSHAIR_SYNC_KEY);
    // 저장된 값이 명시적 'off' 일 때만 비활성, 그 외 (없음 포함) 는 활성 기본값
    // Off only when explicitly stored as 'off'; default on
    return v !== 'off';
  } catch (_) {
    return true;
  }
})();

// tooltip 과 차트 경계 사이의 여백 (px)
// Margin between tooltip and chart boundary (px)
const TOOLTIP_MARGIN = 12;

// 시각(time) 기반 O(1) 조회용 Map 캐시 재빌드 — crosshair/tooltip hot path 가속
// 200+ 봉 차트에서 매 mouse 이동마다 .find() 선형 탐색 비용을 제거
// Rebuild time-keyed Map caches for O(1) lookup — accelerates crosshair/tooltip hot paths
// (eliminates O(n) .find() scans on every mouse move for 200+ bar charts)
function rebuild_card_time_index(card) {
  if (!card) return;
  card.allDataByTime = Array.isArray(card.allData)
    ? new Map(card.allData.map((p) => [p.time, p]))
    : null;
  card.volumeDataByTime = Array.isArray(card.volumeData)
    ? new Map(card.volumeData.map((p) => [p.time, p]))
    : null;
}

// time → point 조회 헬퍼 — Map 캐시 우선, fallback 으로 .find() (캐시 미빌드 시 안전)
// Time→point lookup helper — prefers Map cache, falls back to .find() if cache absent
function lookup_point_by_time(card, time) {
  if (!card) return null;
  if (card.allDataByTime && card.allDataByTime.has(time)) return card.allDataByTime.get(time);
  return (card.allData && card.allData.find((p) => p.time === time)) || null;
}

function lookup_volume_by_time(card, time) {
  if (!card) return null;
  if (card.volumeDataByTime && card.volumeDataByTime.has(time)) return card.volumeDataByTime.get(time);
  return (card.volumeData && card.volumeData.find((p) => p.time === time)) || null;
}

// 다른 카드 / 모달에 tooltip 직접 그리기 — LWC v4 의 setCrosshairPosition 은
// subscribeCrosshairMove 콜백을 발화하지 않으므로 tooltip 도 직접 조작해야 함.
// LWC v4's setCrosshairPosition doesn't fire the crosshair-move callback,
// so we manually paint the synced tooltip on each target card.
function render_synced_tooltip(card, time) {
  if (!card || !card.tooltip || !card.bodyEl || !card.series || !card.chart) return;
  const tooltip = card.tooltip;
  const point = lookup_point_by_time(card, time);
  if (!point || point.value == null) {
    tooltip.style.display = 'none';
    return;
  }
  const ts = card.chart.timeScale();
  let x, y;
  try {
    x = typeof ts.timeToCoordinate === 'function' ? ts.timeToCoordinate(time) : null;
    y = typeof card.series.priceToCoordinate === 'function' ? card.series.priceToCoordinate(point.value) : null;
  } catch (_) { x = null; y = null; }
  if (x == null || y == null) {
    tooltip.style.display = 'none';
    return;
  }
  const timeStr = format_tooltip_time(time, card.interval || active_interval);
  const parts = [`<span class="tt-time-inline">${escape_html(timeStr)}</span>`,
                 `<span><b>${format_price(point.value, card.spec && card.spec.unit)}</b></span>`];
  const vp = lookup_volume_by_time(card, time);
  if (vp) {
    const raw = vp._raw != null ? vp._raw : vp.value;
    if (raw != null) parts.push(`<span>V<b>${format_volume(raw)}</b></span>`);
  }
  tooltip.innerHTML = `<div class="tt-line">${parts.join('')}</div>`;
  const bodyRect = card.bodyEl.getBoundingClientRect();
  const ttRect = tooltip.getBoundingClientRect();
  let tx = x + TOOLTIP_MARGIN, ty = y + TOOLTIP_MARGIN;
  if (tx + ttRect.width > bodyRect.width) tx = x - ttRect.width - TOOLTIP_MARGIN;
  if (ty + ttRect.height > bodyRect.height) ty = y - ttRect.height - TOOLTIP_MARGIN;
  if (tx < 0) tx = TOOLTIP_MARGIN;
  if (ty < 0) ty = TOOLTIP_MARGIN;
  tooltip.style.left = tx + 'px';
  tooltip.style.top = ty + 'px';
  tooltip.style.display = 'block';
}

let _crosshair_sync_in_progress = false;
function broadcast_crosshair(sourceChart, time) {
  if (!crosshair_sync_enabled) return;
  if (_crosshair_sync_in_progress) return;
  _crosshair_sync_in_progress = true;
  try {
    SECTION_CARDS.forEach((cards) => {
      cards.forEach((c) => {
        if (!c.chart || c.chart === sourceChart || c.interval !== active_interval) return;
        if (time == null) {
          try { c.chart.clearCrosshairPosition(); } catch (_) {}
          if (c.tooltip) c.tooltip.style.display = 'none';
          return;
        }
        // crosshair 시각 마커
        // Visual crosshair marker
        const point = lookup_point_by_time(c, time);
        if (point && c.series) {
          try { c.chart.setCrosshairPosition(point.value, time, c.series); } catch (_) {}
        }
        // tooltip 직접 그리기 (LWC 가 자동 발화 안 함)
        // Render tooltip manually (LWC won't fire it for programmatic crosshair)
        render_synced_tooltip(c, time);
      });
    });
    // 모달도 동기화 (source 가 모달 자신이 아닐 때만)
    // Sync modal too unless it's the source
    if (modal_chart && modal_chart !== sourceChart && modal_source_card && modal_series) {
      if (time == null) {
        try { modal_chart.clearCrosshairPosition(); } catch (_) {}
      } else {
        const point = lookup_point_by_time(modal_source_card, time);
        if (point) {
          try { modal_chart.setCrosshairPosition(point.value, time, modal_series); } catch (_) {}
        }
      }
    }
  } finally {
    _crosshair_sync_in_progress = false;
  }
}

// 현재 차트 타입에 따라 H/L 계산이 wick(candle/bar) 을 써야 하는지 close(line/area) 를 써야 하는지 판단.
// compute_robust_high_low (chart-compute.js) 의 usesWick 인자에 전달
// Tells compute_robust_high_low (chart-compute.js) whether to use wick or close fields based on the active chart type
function chart_uses_wick() {
  return active_chart_type === 'candle' || active_chart_type === 'bar';
}

// ─── Range high/low price lines (A2) ────────────────────────
// 현재 차트 데이터 범위의 최고/최저를 점선 priceLine 으로 표시
// Draw dashed priceLines at the high/low of the currently-loaded range
function apply_range_price_lines(series, ohlcData, existingLines) {
  if (existingLines && existingLines.length && series && typeof series.removePriceLine === 'function') {
    existingLines.forEach((pl) => { try { series.removePriceLine(pl); } catch (_) {} });
  }
  if (!series || typeof series.createPriceLine !== 'function' || !ohlcData || !ohlcData.length) {
    return [];
  }
  const { hi, lo } = compute_robust_high_low(ohlcData, chart_uses_wick());
  if (!isFinite(hi) || !isFinite(lo) || hi === lo) return [];
  const LwcLineStyle = window.LightweightCharts && window.LightweightCharts.LineStyle;
  const dashed = LwcLineStyle ? LwcLineStyle.Dashed : 2;
  try {
    const highLine = series.createPriceLine({
      price: hi,
      color: CHART_THEME.up,
      lineWidth: 1,
      lineStyle: dashed,
      axisLabelVisible: true,
      title: 'H'
    });
    const lowLine = series.createPriceLine({
      price: lo,
      color: CHART_THEME.down,
      lineWidth: 1,
      lineStyle: dashed,
      axisLabelVisible: true,
      title: 'L'
    });
    return [highLine, lowLine];
  } catch (err) {
    console.error('[market-point] priceLine 추가 실패', err);
    return [];
  }
}

// ─── Event markers (A3) ────────────────────────────────────
// 현재 데이터 범위의 max(high) / min(low) 시점에 화살표 마커 표시
// Place arrow markers at the bars holding the range high/low
function apply_event_markers(series, ohlcData) {
  if (!series || typeof series.setMarkers !== 'function') return;
  if (!ohlcData || !ohlcData.length) {
    try { series.setMarkers([]); } catch (_) {}
    return;
  }
  // outlier-aware H/L (priceLine 과 동일 산출치 사용 — 마커도 같은 봉을 가리킴)
  // Use the same robust H/L as priceLines so marker arrows land on the same bars
  const { hi, lo, hiTime, loTime } = compute_robust_high_low(ohlcData, chart_uses_wick());
  const markers = [];
  if (hiTime != null) {
    markers.push({
      time: hiTime,
      position: 'aboveBar',
      color: CHART_THEME.up,
      shape: 'arrowDown',
      text: 'H'
    });
  }
  if (loTime != null && loTime !== hiTime) {
    markers.push({
      time: loTime,
      position: 'belowBar',
      color: CHART_THEME.down,
      shape: 'arrowUp',
      text: 'L'
    });
  }
  // setMarkers 는 기존 마커 전체 교체
  // setMarkers replaces the entire marker set
  try { series.setMarkers(markers); } catch (err) {
    console.error('[market-point] event markers 적용 실패', err);
  }
}

// ─── Indicator render (B1) — 순수 계산 함수는 chart-compute.js 로 분리 ──
// (compute_sma / compute_ema / compute_vwma / compute_vwap / compute_bollinger 가 거기 정의)
// Indicator render (B1) — pure compute helpers live in chart-compute.js
// (compute_sma / compute_ema / compute_vwma / compute_vwap / compute_bollinger defined there)
// 차트의 indicator series 들을 active_indicators 와 동기화.
// existingSeriesMap 의 각 entry 는 array<series> — 단일 indicator 도 [series] 형태.
// BB 처럼 한 토글이 3개 series 를 만드는 경우도 같은 구조로 처리.
// source: { allData, volumeData } — VWMA 는 volumeData 필요
// Each entry in existingSeriesMap is an array (even single-series indicators use [series]).
// BB toggles 3 sub-series (upper/middle/lower) and lives under the same shape.
function apply_indicators_to(chart, source, existingSeriesMap) {
  if (existingSeriesMap && chart && typeof chart.removeSeries === 'function') {
    Object.values(existingSeriesMap).forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((s) => { try { chart.removeSeries(s); } catch (_) {} });
      } else if (arr) {
        try { chart.removeSeries(arr); } catch (_) {}
      }
    });
  }
  const next = {};
  if (!chart || typeof chart.addLineSeries !== 'function') return next;
  const allData = source && source.allData;
  if (!allData || !allData.length) return next;
  const volumeData = source && source.volumeData;
  const LwcLineStyle = window.LightweightCharts && window.LightweightCharts.LineStyle;
  const dashed = LwcLineStyle ? LwcLineStyle.Dashed : 2;

  const add_line = (options) => chart.addLineSeries({
    priceLineVisible: false,
    lastValueVisible: false,
    crosshairMarkerVisible: false,
    // 지표 series 는 메인 가격 스케일 autoscale 에서 제외 → 지표 토글/재적용 시 차트 점프 차단
    // Exclude indicator series from price-scale autoscale → prevent chart jump on toggle/re-apply
    autoscaleInfoProvider: () => null,
    ...options
  });

  active_indicators.forEach((key) => {
    const def = INDICATORS[key];
    if (!def) return;
    // intraday 전용 지표 (VWAP) 는 1d/1wk 등 비-intraday timeframe 에서 skip
    // Skip intraday-only indicators (VWAP) when timeframe is not intraday
    if (def.intradayOnly && !INTRADAY_INTERVALS.has(active_interval)) return;
    try {
      const series_list = [];
      if (def.kind === 'sma') {
        const data = compute_sma(allData, def.period);
        if (data.length) {
          const s = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          s.setData(data);
          series_list.push(s);
        }
      } else if (def.kind === 'ema') {
        const data = compute_ema(allData, def.period);
        if (data.length) {
          const s = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          s.setData(data);
          series_list.push(s);
        }
      } else if (def.kind === 'vwma') {
        const data = compute_vwma(allData, volumeData, def.period);
        if (data.length) {
          const s = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          s.setData(data);
          series_list.push(s);
        }
      } else if (def.kind === 'vwap') {
        // VWAP 은 ohlcData (HLC typical price) + volumeData 필요
        // VWAP needs ohlcData (HLC for typical price) + volumeData
        const ohlcData = source && source.ohlcData;
        const data = compute_vwap(ohlcData || [], volumeData);
        if (data.length) {
          const s = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          s.setData(data);
          series_list.push(s);
        }
      } else if (def.kind === 'bb') {
        const bb = compute_bollinger(allData, def.period, def.stdDev);
        if (bb.middle.length) {
          // upper / lower 는 solid, middle 은 dashed 로 구분
          // Upper/lower solid, middle dashed for visual distinction
          const upper = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          upper.setData(bb.upper);
          const middle = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH, lineStyle: dashed });
          middle.setData(bb.middle);
          const lower = add_line({ color: def.color, lineWidth: INDICATOR_LINE_WIDTH });
          lower.setData(bb.lower);
          series_list.push(upper, middle, lower);
        }
      } else if (def.kind === 'rsi') {
        const data = compute_rsi(allData, def.period);
        if (data.length) {
          // RSI 는 별도 scale (0~100) — autoscaleInfoProvider 는 메인 right scale 컨텍스트에서만 호출되므로 무영향
          // RSI lives on a separate scale (0~100); autoscaleInfoProvider only runs on the main 'right' scale, so this is harmless
          const s = add_line({
            color: def.color,
            lineWidth: INDICATOR_LINE_WIDTH,
            priceScaleId: RSI_PRICE_SCALE_ID
          });
          s.setData(data);
          // RSI scale: 50%~72% 영역 + 0~100 고정 범위 (autoScale 비활성)
          // RSI scale: occupies 50%~72% band with fixed 0~100 range (autoScale off)
          try {
            chart.priceScale(RSI_PRICE_SCALE_ID).applyOptions({
              scaleMargins: OSCILLATOR_SCALE_MARGINS,
              autoScale: false
            });
          } catch (_) {}
          // 70 (과매수) / 30 (과매도) 기준선 — 회색 dashed
          // 70 overbought / 30 oversold reference lines — gray dashed
          try {
            s.createPriceLine({ price: RSI_OVERBOUGHT, color: RSI_BAND_COLOR, lineWidth: 1, lineStyle: dashed, axisLabelVisible: false });
            s.createPriceLine({ price: RSI_OVERSOLD, color: RSI_BAND_COLOR, lineWidth: 1, lineStyle: dashed, axisLabelVisible: false });
          } catch (_) {}
          series_list.push(s);
        }
      } else if (def.kind === 'macd') {
        const m = compute_macd(allData, def.fast, def.slow, def.signal);
        if (m.macd.length) {
          // MACD line (fast EMA - slow EMA)
          const macd_line = add_line({
            color: def.color,
            lineWidth: INDICATOR_LINE_WIDTH,
            priceScaleId: MACD_PRICE_SCALE_ID
          });
          macd_line.setData(m.macd);
          // Signal line (EMA of MACD)
          const signal_line = add_line({
            color: def.signalColor,
            lineWidth: INDICATOR_LINE_WIDTH,
            priceScaleId: MACD_PRICE_SCALE_ID
          });
          signal_line.setData(m.signal);
          // Histogram — 양/음 색 분리 (CHART_THEME.volumeUp/Down 으로 한국식↔미국식 토글 자동 반영)
          // Histogram — positive/negative coloring (uses CHART_THEME.volumeUp/Down so ko/us palette toggle propagates)
          const hist = chart.addHistogramSeries({
            priceScaleId: MACD_PRICE_SCALE_ID,
            priceLineVisible: false,
            lastValueVisible: false
          });
          hist.setData(m.histogram.map((p) => ({
            time: p.time,
            value: p.value,
            color: p.value >= 0 ? CHART_THEME.volumeUp : CHART_THEME.volumeDown
          })));
          // Zero line — 회색 dashed (MACD line 에 부착해도 같은 scale 이므로 OK)
          // Zero reference line on the shared scale (attaching to macd_line is fine; same scale)
          try {
            macd_line.createPriceLine({ price: 0, color: RSI_BAND_COLOR, lineWidth: 1, lineStyle: dashed, axisLabelVisible: false });
          } catch (_) {}
          // MACD scale: RSI 와 동일 50%~72% 영역 (autoScale 활성 — MACD 값 범위가 가변)
          // MACD scale: same 50%~72% band as RSI (autoScale on because MACD range is variable)
          try {
            chart.priceScale(MACD_PRICE_SCALE_ID).applyOptions({
              scaleMargins: OSCILLATOR_SCALE_MARGINS
            });
          } catch (_) {}
          series_list.push(macd_line, signal_line, hist);
        }
      }
      if (series_list.length) next[key] = series_list;
    } catch (err) {
      console.error('[market-point] indicator 추가 실패', err);
    }
  });
  // RSI/MACD 활성 여부에 따라 메인 price scale margin 재배치 (price zone 압축/복원)
  // Resize main price scale margins so oscillator (RSI or MACD) gets a bottom band when active
  try {
    chart.priceScale('right').applyOptions({
      scaleMargins: (active_indicators.has('rsi') || active_indicators.has('macd'))
        ? PRICE_SCALE_MARGINS_WITH_OSCILLATOR
        : PRICE_SCALE_MARGINS_DEFAULT
    });
  } catch (_) {}
  return next;
}

// ─── Compare mode (C11) ───────────────────────────────────
// 두 시리즈의 첫 값(non-null)을 base 로 정규화 → 같은 시점부터 % 변화 비교
// Normalize so each series starts at `base`, enabling % comparison from the same point
// 비교 종목 데이터 fetch — source card 와 동일 timeframe/range 사용
// Fetch compare-symbol data using the source card's current timeframe/range
async function fetch_compare_data(symbol) {
  const params = new URLSearchParams({
    symbol,
    range: active_range,
    interval: active_interval
  });
  const resp = await fetch(`/api/quote?${params.toString()}`);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const json = await resp.json();
  // 서버가 upstream 실패 시 200 + error payload — 검사 후 throw
  // Server returns 200 + error payload on upstream failure; throw to propagate
  if (json && json.error) throw new Error(`upstream: ${json.error}`);
  const parsed = parse_yahoo(json);
  return { data: parsed.data || [], meta: parsed.meta };
}

// 모달 헤더의 compare select 옵션 빌드 — WIDGET_CONFIG 전체 + watchlist, source 제외
// Build the modal compare-select options from WIDGET_CONFIG + watchlist (excluding the source)
function populate_compare_select(sourceSymbol) {
  const select = document.getElementById('chart-modal-compare-select');
  if (!select) return;
  const seen = new Set();
  const items = [];
  Object.keys(WIDGET_CONFIG).forEach((section) => {
    WIDGET_CONFIG[section].forEach((spec) => {
      if (spec.symbol === sourceSymbol || seen.has(spec.symbol)) return;
      seen.add(spec.symbol);
      const label = spec.titleKey ? t(spec.titleKey) : (spec.title || spec.symbol);
      items.push({ value: spec.symbol, label });
    });
  });
  load_watchlist().forEach((spec) => {
    if (spec.symbol === sourceSymbol || seen.has(spec.symbol)) return;
    seen.add(spec.symbol);
    const label = spec.titleKey ? t(spec.titleKey) : (spec.title || spec.symbol);
    items.push({ value: spec.symbol, label });
  });
  // 첫 옵션(placeholder) 보존
  // Keep the first placeholder option
  const placeholderHtml = `<option value="" data-i18n="compare.placeholder">${escape_html(t('compare.placeholder'))}</option>`;
  const optionsHtml = items
    .map((it) => `<option value="${escape_html(it.value)}">${escape_html(it.label)}</option>`)
    .join('');
  select.innerHTML = placeholderHtml + optionsHtml;
  // 현재 선택 상태 반영
  // Reflect current selection
  select.value = modal_compare_symbol || '';
  select.setAttribute('data-empty', modal_compare_symbol ? 'false' : 'true');
}

// 비교 모드 해제 — series 제거 + state 초기화
// Clear compare mode: remove the compare series and reset state
function clear_compare_mode() {
  if (modal_compare_series && modal_chart) {
    try { modal_chart.removeSeries(modal_compare_series); } catch (_) {}
  }
  modal_compare_series = null;
  modal_compare_data = null;
  modal_compare_symbol = null;
  const select = document.getElementById('chart-modal-compare-select');
  if (select) {
    select.value = '';
    select.setAttribute('data-empty', 'true');
  }
  // 일반 모드로 돌아가면 source 데이터를 raw 값으로 다시 그림
  // Repaint the modal in single-symbol mode using raw source data
  sync_modal_with_source();
}

// 모든 카드 + 모달에 indicator 를 재적용 (토글 변경 직후 호출)
// Re-apply indicators across all cards + the modal (called right after a toggle)
function reapply_all_indicators() {
  SECTION_CARDS.forEach((cards) => {
    cards.forEach((c) => {
      c.indicatorSeries = apply_indicators_to(c.chart, c, c.indicatorSeries);
    });
  });
  if (modal_chart && modal_source_card) {
    modal_indicator_series = apply_indicators_to(modal_chart, modal_source_card, modal_indicator_series);
  }
}

// Attach a crosshair-driven tooltip to a card
// 카드에 crosshair 기반 툴팁 부착
function attach_tooltip(card) {
  if (typeof card.chart.subscribeCrosshairMove !== 'function') return;

  const tooltip = document.createElement('div');
  tooltip.className = 'chart-card__tooltip';
  card.bodyEl.appendChild(tooltip);
  card.tooltip = tooltip;

  card.chart.subscribeCrosshairMove((param) => {
    if (!param || !param.time || !param.point) {
      tooltip.style.display = 'none';
      broadcast_crosshair(card.chart, null);
      return;
    }
    if (param.point.x < 0 || param.point.y < 0) {
      tooltip.style.display = 'none';
      broadcast_crosshair(card.chart, null);
      return;
    }
    const seriesData = param.seriesData;
    const mainPoint = seriesData ? seriesData.get(card.series) : null;
    if (!mainPoint) {
      tooltip.style.display = 'none';
      broadcast_crosshair(card.chart, null);
      return;
    }
    broadcast_crosshair(card.chart, param.time);

    const timeStr = format_tooltip_time(param.time, card.interval || active_interval);
    const parts = [`<span class="tt-time-inline">${escape_html(timeStr)}</span>`];

    // 연장 거래 시간대 (pre/post) 봉이면 라벨로 구분 (A5)
    // Extended-hours bar gets a PRE/POST label
    const meta = card.lastMeta;
    if (meta && meta.tradingPeriods) {
      const period = classify_bar_period(param.time, meta.tradingPeriods);
      // 다른 tooltip 파트와 동일하게 escape — 현재는 'PRE'/'POST' 하드코딩이나 일관성·defense-in-depth
      // Escape like every other tooltip part — currently 'PRE'/'POST' literals, but keeps the pattern consistent (defense-in-depth)
      if (period) parts.push(`<span class="tt-period">${escape_html(period)}</span>`);
    }

    // For all chart types show only the price-at-cursor (close for candle)
    // 모든 차트 타입에서 커서 위치의 가격만 표시 (캔들은 종가)
    let priceVal;
    let upDownClass = '';
    if ((active_chart_type === 'candle' || active_chart_type === 'bar') && mainPoint.close != null) {
      priceVal = mainPoint.close;
      if (mainPoint.open != null) {
        upDownClass = mainPoint.close >= mainPoint.open ? 'up' : 'down';
      }
    } else {
      priceVal = mainPoint.value != null ? mainPoint.value : mainPoint.close;
    }
    parts.push(`<span><b${upDownClass ? ` class="${escape_html(upDownClass)}"` : ''}>${escape_html(format_price(priceVal))}</b></span>`);

    if (card.volumeSeries && seriesData) {
      const vp = seriesData.get(card.volumeSeries);
      if (vp && vp.value != null) {
        // cap 된 봉이라도 tooltip 에는 원본 거래량 표시
        // Show the original (uncapped) volume in the tooltip
        const cached = lookup_volume_by_time(card, param.time);
        const raw = cached && cached._raw != null ? cached._raw : vp.value;
        parts.push(`<span>V<b>${format_volume(raw)}</b></span>`);
      }
    }

    tooltip.innerHTML = `<div class="tt-line">${parts.join('')}</div>`;

    // Position tooltip near cursor, kept inside the chart body
    // 커서 근처에 툴팁 위치, 차트 본문 안쪽으로 조정
    const bodyRect = card.bodyEl.getBoundingClientRect();
    const ttRect = tooltip.getBoundingClientRect();
    let x = param.point.x + TOOLTIP_MARGIN;
    let y = param.point.y + TOOLTIP_MARGIN;
    if (x + ttRect.width > bodyRect.width) {
      x = param.point.x - ttRect.width - TOOLTIP_MARGIN;
    }
    if (y + ttRect.height > bodyRect.height) {
      y = param.point.y - ttRect.height - TOOLTIP_MARGIN;
    }
    if (x < 0) x = TOOLTIP_MARGIN;
    if (y < 0) y = TOOLTIP_MARGIN;
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
    tooltip.style.display = 'block';
  });
}

// Build a DOM card (header + body)
// 카드 DOM 생성 (헤더 + 본문)
function create_card(spec, gridName, index) {
  const containerId = `chart-${gridName}-${index}`;
  const card = document.createElement('article');
  card.className = 'chart-card';
  // 즐겨찾기 드래그 재정렬에서 카드 식별용
  // Used by favorites drag-reorder to identify the card
  if (spec && spec.symbol) card.dataset.symbol = spec.symbol;

  const header = document.createElement('header');
  header.className = 'chart-card__header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'chart-card__title-wrap';

  const title = document.createElement('h3');
  title.className = 'chart-card__title';
  // titleKey 가 있으면 i18n 사전에서 해석, 없으면 spec.title 폴백
  // data-i18n 도 부여해 언어 토글 시 apply_lang_to_dom 이 자동 갱신
  // Resolve via i18n key when present; fall back to spec.title.
  // data-i18n lets apply_lang_to_dom refresh the text on language toggle.
  if (spec.titleKey) {
    title.setAttribute('data-i18n', spec.titleKey);
    title.textContent = t(spec.titleKey);
  } else {
    title.textContent = spec.title;
  }
  titleWrap.appendChild(title);

  const sym = document.createElement('span');
  sym.className = 'chart-card__symbol';
  sym.textContent = spec.symbol;
  titleWrap.appendChild(sym);

  header.appendChild(titleWrap);

  const priceWrap = document.createElement('div');
  priceWrap.className = 'chart-card__price-wrap';

  const price = document.createElement('span');
  price.className = 'chart-card__price';
  price.textContent = '-';

  const change = document.createElement('span');
  change.className = 'chart-card__change';
  change.textContent = '';

  priceWrap.appendChild(price);
  priceWrap.appendChild(change);
  header.appendChild(priceWrap);

  if (spec.delayed) {
    const badge = document.createElement('span');
    badge.className = 'chart-card__badge';
    badge.textContent = t('card.delayed');
    header.appendChild(badge);
  }

  // Favorite (star) toggle — sync state across tabs via localStorage
  // 즐겨찾기 별 토글 — localStorage 로 탭 간 동기화
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'chart-card__fav';
  const initFav = is_favorite(spec.symbol);
  favBtn.classList.toggle('chart-card__fav--on', initFav);
  favBtn.setAttribute('aria-label', initFav ? t('card.favoriteRemove') : t('card.favoriteAdd'));
  favBtn.title = initFav ? t('card.favoriteRemove') : t('card.favoriteAdd');
  // Filled star when active, outline when inactive — toggled at click time
  // 활성 시 채워진 별, 비활성 시 윤곽 별
  favBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
  header.appendChild(favBtn);

  // Expand button — opens full-screen modal. Click handler attached later
  // in build_section once we have the full cardRef (chart, data, etc).
  // 확대 버튼 — 모달 핸들러는 build_section 에서 cardRef 가 만들어진 뒤 부착
  const expandBtn = document.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'chart-card__expand';
  expandBtn.setAttribute('aria-label', t('card.expandAria'));
  expandBtn.title = t('card.expand');
  expandBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  header.appendChild(expandBtn);

  // Minimize (collapse) toggle — hides chart body, leaves header visible
  // 접기 토글 — body 만 숨겨 헤더만 남김 (상태는 localStorage 영속화)
  const minimizeBtn = document.createElement('button');
  minimizeBtn.type = 'button';
  minimizeBtn.className = 'chart-card__minimize';
  const initMin = minimized_cards.has(spec.symbol);
  if (initMin) card.classList.add('chart-card--minimized');
  minimizeBtn.setAttribute('aria-label', initMin ? t('card.uncollapse') : t('card.collapse'));
  minimizeBtn.title = initMin ? t('card.uncollapse') : t('card.collapse');
  minimizeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
  minimizeBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggle_card_minimize(spec, card, minimizeBtn);
  });
  header.appendChild(minimizeBtn);

  card.appendChild(header);

  const body = document.createElement('div');
  body.className = 'chart-card__body';
  body.id = containerId;

  // Loading shimmer overlay (removed once first load succeeds)
  // 첫 로드 성공 시 제거되는 셔머 오버레이
  const skeleton = document.createElement('div');
  skeleton.className = 'chart-card__skeleton';
  body.appendChild(skeleton);

  card.appendChild(body);

  return { card, containerId, priceEl: price, changeEl: change, skeletonEl: skeleton, expandBtn, favBtn };
}

// Render fallback error UI
// 오류 UI 렌더
function render_chart_error(bodyEl, message) {
  bodyEl.innerHTML = '';
  const msg = document.createElement('p');
  msg.className = 'chart-card__error';
  msg.textContent = message;
  bodyEl.appendChild(msg);
  // 부모 카드에 에러 마커 추가 — CSS 가 body 높이를 auto 로 축소
  // Mark parent card so CSS shrinks body height to auto
  const cardEl = bodyEl.parentElement;
  if (cardEl) cardEl.classList.add('chart-card--error');
}

// 일봉 폴백 배지 토글 — intraday 미제공 종목이 일봉으로 표시 중임을 카드 헤더에 안내.
// on=true 면 배지 추가(중복 방지), on=false 면 제거. 매 load 마다 현재 상태로 호출돼 자동 동기화.
// Toggle the daily-fallback badge — flags that a card lacking intraday data is showing daily bars.
// on=true adds the badge (deduped), on=false removes it. Called on every load so it stays in sync.
function update_fallback_badge(card, on) {
  if (!card || !card.bodyEl) return;
  const cardEl = card.bodyEl.parentElement;
  if (!cardEl) return;
  const header = cardEl.querySelector('.chart-card__header');
  if (!header) return;
  let badge = header.querySelector('.chart-card__badge--fallback');
  if (on) {
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'chart-card__badge chart-card__badge--fallback';
      header.appendChild(badge);
    }
    badge.textContent = t('card.intervalFallback');
    badge.title = t('card.intervalFallbackTitle');
  } else if (badge) {
    badge.remove();
  }
}

// Create Lightweight Chart instance in container
// 컨테이너에 LWC 인스턴스 생성
function create_chart(bodyEl) {
  if (!window.LightweightCharts || typeof window.LightweightCharts.createChart !== 'function') {
    throw new Error(t('card.libError'));
  }
  const chart = window.LightweightCharts.createChart(bodyEl, {
    width: bodyEl.clientWidth,
    height: bodyEl.clientHeight,
    layout: {
      background: { color: CHART_THEME.background },
      textColor: CHART_THEME.text,
      fontSize: 11
    },
    grid: {
      vertLines: { color: CHART_THEME.grid },
      horzLines: { color: CHART_THEME.grid }
    },
    rightPriceScale: {
      borderColor: CHART_THEME.border
    },
    timeScale: {
      borderColor: CHART_THEME.border,
      timeVisible: true,
      secondsVisible: false,
      // 데이터 범위를 벗어나는 panning 을 허용해 lazy load 가 발화하도록
      // Allow panning past the loaded data range so lazy-load can trigger
      fixLeftEdge: false,
      fixRightEdge: false,
      rightOffset: 0,
      barSpacing: DEFAULT_BAR_SPACING
    },
    crosshair: { mode: 1 },
    handleScroll: {
      mouseWheel: true,
      pressedMouseMove: true,
      horzTouchDrag: true,
      vertTouchDrag: false
    },
    handleScale: {
      mouseWheel: true,
      pinch: true,
      axisPressedMouseMove: { time: true, price: false }
    }
  });

  if (typeof chart.addLineSeries !== 'function') {
    throw new Error(t('error.lwcSeriesUnavailable'));
  }

  // Main series whose type depends on active_chart_type
  // 활성 차트 형태에 따라 메인 시리즈 생성
  const series = create_main_series(chart, active_chart_type);

  // Volume histogram as an overlay (empty priceScaleId='').
  // 별도 'volume' priceScale 을 만들면 휠 줌 시 LWC v4 가 마진을 일시 재계산해서
  // 거래량 영역이 사라지는 버그가 있음. overlay 로 두고 시리즈 자체에서
  // scaleMargins 를 안정적으로 고정.
  // Using an overlay scale ('') avoids a v4 quirk where zooming briefly
  // collapses a custom-id price scale, causing the volume bars to flicker.
  const volumeSeries = chart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: '',
    color: CHART_THEME.volumeUp,
    lastValueVisible: false,
    priceLineVisible: false
  });

  // 가격 영역: 상단 5% ~ 하단 28% (총 67%)
  // Price area: top 5% to bottom 28%
  chart.priceScale('right').applyOptions({
    scaleMargins: { top: 0.05, bottom: 0.28 }
  });
  // 거래량 영역: 상단 78% 이후 (총 22%). linear 스케일 유지.
  // outlier 처리는 데이터 단에서 cap 적용 (parse_yahoo 의 95-percentile)
  // Linear scale. Outliers handled at data-cap layer in parse_yahoo.
  volumeSeries.priceScale().applyOptions({
    scaleMargins: { top: 0.78, bottom: 0 }
  });

  return { chart, series, volumeSeries };
}

// Create a main series matching the given chart type
// 주어진 차트 형태에 맞는 메인 시리즈 생성
function create_main_series(chart, type) {
  const common = {
    priceLineVisible: false,
    lastValueVisible: false,
    priceScaleId: 'right'
  };
  if (type === 'area') {
    return chart.addAreaSeries({
      ...common,
      lineColor: CHART_THEME.neutral,
      topColor: rgba_with_alpha(CHART_THEME.neutral, 0.35),
      bottomColor: rgba_with_alpha(CHART_THEME.neutral, 0.02),
      lineWidth: 2
    });
  }
  if (type === 'candle') {
    return chart.addCandlestickSeries({
      ...common,
      upColor: CHART_THEME.up,
      downColor: CHART_THEME.down,
      borderUpColor: CHART_THEME.up,
      borderDownColor: CHART_THEME.down,
      wickUpColor: CHART_THEME.up,
      wickDownColor: CHART_THEME.down
    });
  }
  if (type === 'bar') {
    // OHLC 바 — 좌측 tick=open, 우측 tick=close. up/down 색상은 series 자체 옵션
    // OHLC bar: left tick=open, right tick=close; per-bar colors via up/downColor
    return chart.addBarSeries({
      ...common,
      upColor: CHART_THEME.up,
      downColor: CHART_THEME.down,
      openVisible: true,
      thinBars: false
    });
  }
  return chart.addLineSeries({
    ...common,
    color: CHART_THEME.neutral,
    lineWidth: 2
  });
}

// Apply line/ohlc data to a series according to its chart type
// 차트 형태에 맞춰 시리즈에 데이터 적용
function apply_data_to_series(series, type, lineData, ohlcData) {
  if (type === 'candle' || type === 'bar') {
    series.setData(ohlcData);
  } else {
    series.setData(lineData);
  }
}

// Apply trend color to line/area series only (candles color per-bar)
// 추세 색상은 라인/영역에만 적용 (캔들은 봉별로 자동 색상)
function apply_trend_color(series, type, color) {
  if (type === 'line') {
    series.applyOptions({ color });
  } else if (type === 'area') {
    series.applyOptions({
      lineColor: color,
      topColor: rgba_with_alpha(color, 0.35),
      bottomColor: rgba_with_alpha(color, 0.02)
    });
  }
}

// Convert a #RRGGBB hex value into rgba(...) with given alpha
// #RRGGBB hex 를 주어진 alpha 의 rgba 문자열로 변환
function rgba_with_alpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Yahoo's hard limit on how far back each interval can go (days)
// Yahoo가 각 봉 단위로 제공하는 최대 과거 일수
const INTERVAL_HISTORY_DAYS = {
  '1m': 30,
  '2m': 60,
  '5m': 60,
  '15m': 60,
  '30m': 60,
  '60m': 730,
  '90m': 60,
  '1h': 730,
  '1d': 36500,
  '5d': 36500,
  '1wk': 36500,
  '1mo': 36500,
  '3mo': 36500
};

// Chunk size (seconds) when lazy-loading older history per interval
// 무한 스크롤로 과거를 가져올 때 한 번에 받아올 chunk (초)
const INTERVAL_CHUNK_SECONDS = {
  '1m': 5 * 86400,
  '5m': 30 * 86400,
  '15m': 30 * 86400,
  '30m': 30 * 86400,
  '1h': 90 * 86400,
  '1d': 365 * 86400,
  '1wk': 5 * 365 * 86400
};

// Update header price + change display
// 헤더 가격/변동값 표시 업데이트
function update_header_quote(card, meta, fallbackLast) {
  const last = fallbackLast;
  const previous = meta.chartPreviousClose != null
    ? meta.chartPreviousClose
    : (card.allData.length > 1 ? card.allData[card.allData.length - 2].value : null);
  const live = meta.regularMarketPrice != null ? meta.regularMarketPrice : last;

  card.priceEl.textContent = format_price(live, card.spec.unit);
  if (previous != null) {
    const delta = live - previous;
    // previous 가 0 이면 변동률은 정의 불가 — Infinity% 표시 방지
    // Guard against divide-by-zero — show 0% instead of Infinity%
    const pct = previous === 0 ? 0 : (delta / previous) * 100;
    card.changeEl.textContent = format_change(delta, pct);
    card.changeEl.classList.remove('chart-card__change--up', 'chart-card__change--down');
    if (delta > 0) card.changeEl.classList.add('chart-card__change--up');
    else if (delta < 0) card.changeEl.classList.add('chart-card__change--down');
  }
}

// Merge fresh refresh data into existing series without resetting view
// 기존 시리즈에 신선한 데이터를 병합 (뷰 리셋 없이)
function merge_refresh_data(card, freshData, freshOhlc, freshVolume) {
  if (!freshData.length) return;
  if (!card.allData.length) {
    card.allData = freshData.slice();
    card.ohlcData = (freshOhlc || []).slice();
    card.volumeData = (freshVolume || []).slice();
    apply_data_to_series(card.series, active_chart_type, card.allData, card.ohlcData);
    if (card.volumeSeries) card.volumeSeries.setData(card.volumeData);
    rebuild_card_time_index(card);
    return;
  }
  const latestStoredTs = card.allData[card.allData.length - 1].time;
  // freshData and freshOhlc are parallel arrays (same indices, same timestamps)
  // freshData 와 freshOhlc 는 같은 인덱스에 같은 시각을 가진 평행 배열
  for (let i = 0; i < freshData.length; i++) {
    const lp = freshData[i];
    const op = (freshOhlc && freshOhlc[i]) || null;
    const seriesPoint = (active_chart_type === 'candle' || active_chart_type === 'bar') && op ? op : lp;
    if (lp.time > latestStoredTs) {
      card.allData.push(lp);
      if (op) card.ohlcData.push(op);
      card.series.update(seriesPoint);
    } else if (lp.time === latestStoredTs) {
      card.allData[card.allData.length - 1] = lp;
      if (op && card.ohlcData.length) card.ohlcData[card.ohlcData.length - 1] = op;
      card.series.update(seriesPoint);
    }
  }
  // Merge volume in the same way
  // 거래량도 동일하게 병합
  if (card.volumeSeries && freshVolume && freshVolume.length) {
    const latestVolTs = card.volumeData.length
      ? card.volumeData[card.volumeData.length - 1].time
      : -Infinity;
    for (const point of freshVolume) {
      if (point.time > latestVolTs) {
        card.volumeData.push(point);
        card.volumeSeries.update(point);
      } else if (point.time === latestVolTs) {
        card.volumeData[card.volumeData.length - 1] = point;
        card.volumeSeries.update(point);
      }
    }
  }
  // 병합 후 time→point Map 캐시 1회 재빌드 (incremental update 보다 단순 + 안전)
  // Rebuild the time→point cache once after the merge (simpler + safer than incremental)
  rebuild_card_time_index(card);
}

// Fetch and render data for a single card
// 단일 카드의 데이터 가져오기 + 렌더
// `isInitial` 이 true 이면 setData + fitContent, 아니면 신규 봉만 update
// 섹션의 spec 배열 — build_section 과 동일 규칙 (favorites/stocks 동적, 그 외 WIDGET_CONFIG)
// Spec list for a section — same rule as build_section (favorites/stocks dynamic, others from WIDGET_CONFIG)
function specs_for_section(sectionName) {
  if (sectionName === 'favorites') return load_watchlist();
  if (sectionName === 'stocks') return [...(WIDGET_CONFIG.stocks || []), ...load_user_stocks()];
  return WIDGET_CONFIG[sectionName] || [];
}

// 해당 섹션이 주어진 간격에서 일봉으로 통일되어야 하는가 — 1분에서만 (대상 종목들은 5분 이상 지원).
// 섹션에 1분봉 미제공 종목이 하나라도 있으면 전 카드 일봉으로 통일 (시간축 월/일 혼재 방지).
// Whether the section must unify to daily at the given interval — only at 1m (listed symbols support 5m+).
// True if the section holds any 1m-less symbol, so every card renders daily (avoids a mixed month/day axis).
function section_forces_daily_at(sectionName, interval) {
  if (interval !== '1m') return false;
  return specs_for_section(sectionName).some((s) => s && NO_1M_DATA_SYMBOLS.has(s.symbol));
}

// /api/quote 호출 + parse_yahoo. fetch/HTTP/upstream 실패는 throw, 빈 데이터는 parse 결과 그대로 통과.
// Fetch /api/quote and parse_yahoo. fetch/HTTP/upstream errors throw; empty data passes through as parsed.
async function fetch_and_parse(symbol, interval, range) {
  const params = new URLSearchParams({ symbol, range, interval });
  const response = await fetch(`/api/quote?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const json = await response.json();
  // 서버가 upstream 실패 시 200 + error payload — 클라이언트가 검사
  // Server returns 200 + error payload on upstream failure; client must check
  if (json && json.error) throw new Error(`upstream: ${json.error}`);
  return parse_yahoo(json);
}

async function load_card(card, spec, isInitial) {
  // 효과적 fetch 간격/범위 — 과거에 이 intraday 간격에서 데이터가 없던 카드(예: yield index)는 일봉으로 폴백
  // Effective fetch interval/range — cards already known to lack data at this intraday interval (e.g. yield indices) fall back to daily
  let fetchInterval = active_interval;
  let fetchRange = active_range;
  // 섹션 통일 폴백(1분에 미지원 종목이 섞인 탭은 전 카드 일봉) 또는 과거 학습된 per-card 폴백
  // Section-wide unification (a tab mixing 1m-unsupported symbols → all cards daily) or the previously-learned per-card fallback
  if (section_forces_daily_at(card.section, active_interval) || card.intradayUnavailableFor === active_interval) {
    fetchInterval = FALLBACK_INTERVAL;
    fetchRange = FALLBACK_RANGE;
  }
  try {
    let parsed = await fetch_and_parse(spec.symbol, fetchInterval, fetchRange);
    // intraday 간격인데 빈 응답 (예: yield index 는 1분봉 미제공) → 일봉으로 1회 폴백 + 학습 플래그 기록
    // Empty data at an intraday interval (e.g. yield indices have no 1-min bars) → fall back to daily once, and remember
    if (!parsed.data.length && INTRADAY_INTERVALS.has(active_interval) && fetchInterval !== FALLBACK_INTERVAL) {
      card.intradayUnavailableFor = active_interval;
      fetchInterval = FALLBACK_INTERVAL;
      fetchRange = FALLBACK_RANGE;
      parsed = await fetch_and_parse(spec.symbol, fetchInterval, fetchRange);
    }
    if (!parsed.data.length) {
      throw new Error('데이터가 비어있습니다');
    }
    // 요청한 active_interval 과 다른 간격으로 받았으면 폴백 상태 (배지 안내)
    // If we ended up fetching at a different interval than active_interval, we're in fallback (show badge)
    const usingFallback = fetchInterval !== active_interval;

    if (isInitial || card.interval !== fetchInterval) {
      card.allData = parsed.data;
      card.ohlcData = parsed.ohlc;
      card.volumeData = parsed.volume;
      card.interval = fetchInterval;
      card.exhaustedHistory = false;
      apply_data_to_series(card.series, active_chart_type, card.allData, card.ohlcData);
      if (card.volumeSeries) {
        card.volumeSeries.setData(card.volumeData);
      }
      card.chart.timeScale().fitContent();
      rebuild_card_time_index(card);
    } else {
      merge_refresh_data(card, parsed.data, parsed.ohlc, parsed.volume);
    }
    card.lastMeta = parsed.meta;
    // 일봉 폴백 배지 동기화 — 폴백 중이면 표시, 아니면 제거
    // Sync the daily-fallback badge — show while in fallback, remove otherwise
    update_fallback_badge(card, usingFallback);

    // Apply trend color (line/area only - candles color per-bar)
    // 추세 색상 적용 (라인/영역만 - 캔들은 봉별 색상)
    const trendColor = determine_trend_color(card, parsed.meta);
    card.trendColor = trendColor;
    apply_trend_color(card.series, active_chart_type, trendColor);

    // 현재 데이터 범위의 H/L priceLine 재계산
    // Recompute range high/low priceLines for the new data
    card.priceLines = apply_range_price_lines(card.series, card.ohlcData, card.priceLines);

    // H/L 시점에 화살표 마커 (A3)
    // Arrow markers at the bars holding the range H/L (A3)
    apply_event_markers(card.series, card.ohlcData);

    // 활성 이동평균선 재계산
    // Recompute active moving averages
    card.indicatorSeries = apply_indicators_to(card.chart, card, card.indicatorSeries);

    const last = card.allData[card.allData.length - 1].value;
    update_header_quote(card, parsed.meta, last);

    // Remove the skeleton overlay once we have any data
    // 데이터가 들어오면 셔머 오버레이 제거
    if (card.skeletonEl && card.skeletonEl.parentNode) {
      card.skeletonEl.parentNode.removeChild(card.skeletonEl);
      card.skeletonEl = null;
    }
    last_update_ts = Date.now();
    // 모달이 이 카드를 미러링 중이면 즉시 동기화
    // Push fresh data into the open modal when it mirrors this card
    if (modal_source_card === card) sync_modal_with_source();
  } catch (err) {
    console.error(`[market-point] ${spec.symbol} 로드 실패`, err);
    if (!card.loaded) {
      render_chart_error(card.bodyEl, t('card.error', { symbol: spec.symbol }));
    }
    return;
  }
  card.loaded = true;
}

// Fetch an older chunk of history and prepend to series
// 과거 chunk 를 받아와 시리즈 앞부분에 붙임
// 카드 표시명 — "기업명(티커)" 형식. 두 값이 같으면 티커만 반환
// Card display name — "Name(TICKER)" form; collapses to ticker when name == symbol
function format_card_display_name(card) {
  const sym = card && card.spec && card.spec.symbol;
  if (!sym) return '';
  const titleKey = card.spec.titleKey;
  const title = card.spec.title;
  const name = titleKey ? t(titleKey) : (title || sym);
  return name === sym ? sym : `${name}(${sym})`;
}

// 더 이상 과거 데이터 fetch 가 불가능한 시점에 호출 — exhaustedHistory 마킹 + 좌측 드래그 차단
// 차단해야 사용자가 빈 영역 (데이터 범위 밖) 으로 드래그해서 차트가 사라지는 현상 회피
// 기본적으로 "interval 변경 안내" toast 표시. fetch 실패 케이스는 자체 historyFailed toast 가
// 별도로 호출되므로 showToast=false 로 중복 회피.
// Lock the left edge once history fetch is no longer possible — prevents the user from
// dragging past the data range into an empty zone where the chart appears to vanish.
// Shows an "switch to a longer interval" toast by default; callers that already raise
// their own historyFailed toast pass showToast=false to avoid duplication.
function lock_chart_left_edge(card, showToast) {
  card.exhaustedHistory = true;
  try {
    if (card.chart && typeof card.chart.timeScale === 'function') {
      card.chart.timeScale().applyOptions({ fixLeftEdge: true });
    }
  } catch (_) {
    // chart 가 이미 제거됐을 수 있음 — 무시
    // chart may have been removed already — ignore
  }
  if (showToast !== false) {
    // 한계 안내 메시지는 긴 안내문이라 기본 4s 보다 길게 표시
    // Limit-reached message is long, override default 4s with 6s for readability
    show_toast(t('error.historyLimitReached', {
      symbol: format_card_display_name(card),
      interval: card.interval || active_interval
    }), 'info', TOAST_LONG_DURATION_MS);
  }
}

// 과거 데이터 lazy-load 1차 실패 시 재시도 전 backoff (ms) — Yahoo rate-limit 회피
// Backoff before retrying lazy-load history fetch (avoids hammering Yahoo on transient errors)
const HISTORY_RETRY_BACKOFF_MS = 800;

async function load_more_history(card) {
  if (card.loadingMore || card.exhaustedHistory) return;
  if (!card.allData || !card.allData.length) return;

  const interval = card.interval || active_interval;
  const limitDays = INTERVAL_HISTORY_DAYS[interval] || 365;
  const chunkSec = INTERVAL_CHUNK_SECONDS[interval] || 30 * 86400;

  const nowSec = Math.floor(Date.now() / 1000);
  const oldestTs = card.allData[0].time;
  const earliestAllowed = nowSec - limitDays * 86400;

  if (oldestTs <= earliestAllowed) {
    lock_chart_left_edge(card);
    return;
  }

  const period2 = oldestTs;
  const period1 = Math.max(earliestAllowed, period2 - chunkSec);
  if (period1 >= period2) {
    lock_chart_left_edge(card);
    return;
  }

  card.loadingMore = true;
  // Capture current visible time range so we can restore it after setData
  // setData 호출 후 사용자의 보이는 시간 범위를 복원하기 위해 저장
  const ts = card.chart.timeScale();
  const visibleTimeBefore = typeof ts.getVisibleRange === 'function' ? ts.getVisibleRange() : null;
  // 1회 재시도 가능한 fetch — Yahoo 일시 502 대비
  // Fetch with one retry, designed for Yahoo's flaky 502 responses
  const params = new URLSearchParams({
    symbol: card.spec.symbol,
    interval: interval,
    period1: String(period1),
    period2: String(period2)
  });
  async function fetch_chunk() {
    const response = await fetch(`/api/quote?${params.toString()}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    // server 가 upstream 실패 시 200 + error payload 반환 — error 필드 검사
    // Server returns 200 + error payload on upstream failure; check the error field
    if (json && json.error) throw new Error(`upstream: ${json.error}`);
    return json;
  }
  let json;
  try {
    try {
      json = await fetch_chunk();
    } catch (firstErr) {
      // 단일 backoff 후 재시도 (HISTORY_RETRY_BACKOFF_MS 로 상수화)
      // Retry once after HISTORY_RETRY_BACKOFF_MS backoff
      await new Promise((r) => setTimeout(r, HISTORY_RETRY_BACKOFF_MS));
      try {
        json = await fetch_chunk();
      } catch (retryErr) {
        // 재시도도 실패 — 이 카드는 더 이상 자동 lazy-load 안 함 (Yahoo 부담 ↓)
        // 사용자에게 toast 로 알림 (i18n 메시지)
        // Retry also failed — stop auto lazy-load + notify user via toast (i18n)
        // showToast=false: 아래 historyFailed toast 가 별도로 표시되므로 중복 회피
        // showToast=false to skip the limit-reached toast — the failure toast below covers it
        lock_chart_left_edge(card, false);
        console.warn(`[market-point] ${card.spec.symbol} 과거 데이터 로드 단념 (재시도 실패): ${retryErr.message}`);
        show_toast(t('error.historyFailed', { symbol: format_card_display_name(card) }), 'warn');
        return;
      }
    }
    const parsed = parse_yahoo(json);
    // Drop any points that overlap with what we already have
    // 이미 가지고 있는 시점과 겹치는 부분은 버림
    const older = parsed.data.filter((p) => p.time < oldestTs);
    if (older.length === 0) {
      lock_chart_left_edge(card);
      return;
    }
    card.allData = older.concat(card.allData);
    // Prepend matching OHLC bars (parallel array with same timestamps)
    // 동일 시점의 OHLC 봉도 앞부분에 prepend
    if (parsed.ohlc && parsed.ohlc.length) {
      const olderOhlc = parsed.ohlc.filter((p) => p.time < oldestTs);
      card.ohlcData = olderOhlc.concat(card.ohlcData);
    }
    apply_data_to_series(card.series, active_chart_type, card.allData, card.ohlcData);

    // Prepend matching older volume bars
    // 과거 거래량 바도 prepend
    if (card.volumeSeries && parsed.volume && parsed.volume.length) {
      const olderVol = parsed.volume.filter((p) => p.time < oldestTs);
      if (olderVol.length) {
        card.volumeData = olderVol.concat(card.volumeData);
        card.volumeSeries.setData(card.volumeData);
      }
    }
    // prepend 후 time→point Map 캐시 재빌드 (older 봉들 추가됨)
    // Rebuild time→point cache after prepending older bars
    rebuild_card_time_index(card);
    // Restore visible time range so the user's current viewport stays put
    // 사용자의 현재 시야가 유지되도록 시간 범위 복원
    if (visibleTimeBefore && typeof ts.setVisibleRange === 'function') {
      try {
        ts.setVisibleRange(visibleTimeBefore);
      } catch (_) {
        // Restoring may fail if range is outside data; ignore
        // 데이터 밖 범위라 복원 실패할 수 있음; 무시
      }
    }
    // NOTE: 과거 데이터 prepend 후 H/L 재계산 의도적으로 생략.
    // 옛 가격 (1년 전 등) 까지 H/L 후보로 들어가면 priceLine/markers 가
    // 현재 차트 visible 범위 밖에 위치해 "떴다가 사라지는" 회귀 발생.
    // H/L 는 초기 1mo 범위 기준 유지 — 사용자가 timeframe 을 명시적으로
    // 바꿀 때만 (load_card 의 isInitial 경로) 재계산.
    // Intentionally do NOT recompute H/L after lazy-load: extending ohlcData
    // with year-old prices would push priceLines outside the current visible
    // range. H/L stays bound to the initial fetch; it only refreshes on explicit
    // timeframe change (load_card isInitial path).
  } catch (err) {
    console.error(`[market-point] ${card.spec.symbol} 과거 데이터 로드 실패`, err);
  } finally {
    card.loadingMore = false;
  }
}

// 차트 visible range 안의 봉만 기준으로 H/L priceLine + marker 재계산.
// debounce 로 panning/zoom 중 잦은 갱신 부담 완화.
// Recompute H/L using only bars within the visible time range; debounced.
function recompute_visible_hl(card, visibleRange) {
  if (!card || !card.ohlcData || !card.ohlcData.length || !visibleRange) return;
  const { from, to } = visibleRange;
  if (from == null || to == null) return;
  const visible = card.ohlcData.filter((b) => b.time >= from && b.time <= to);
  if (!visible.length) return;
  card.priceLines = apply_range_price_lines(card.series, visible, card.priceLines);
  apply_event_markers(card.series, visible);
  // 디버그/테스트 검증용 — visible 범위로 산출한 H/L 저장
  // Save the visible-aware H/L for test inspection
  const robust = compute_robust_high_low(visible, chart_uses_wick());
  card.lastVisibleHi = robust.hi;
  card.lastVisibleLo = robust.lo;
}

// visible time range 변경 시 visible-aware H/L 재계산을 debounce 로 트리거.
// 모달이 같은 카드를 미러링 중이면 모달도 함께 갱신.
// Debounced subscriber that recomputes visible-aware H/L when the time range changes.
function attach_visible_range_listener(card) {
  const ts = card.chart.timeScale();
  if (!ts || typeof ts.subscribeVisibleTimeRangeChange !== 'function') return;
  let timer = null;
  ts.subscribeVisibleTimeRangeChange((range) => {
    if (!range) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      recompute_visible_hl(card, range);
      if (modal_source_card === card && modal_series) {
        const visible = card.ohlcData.filter((b) => b.time >= range.from && b.time <= range.to);
        modal_price_lines = apply_range_price_lines(modal_series, visible, modal_price_lines);
        apply_event_markers(modal_series, visible);
      }
    }, VISIBLE_RANGE_DEBOUNCE_MS);
  });
}

// visible-range 재계산 디바운스 — 카드/모달 양쪽에서 동일 사용
// Debounce window for visible-range recompute — shared by card and modal
const VISIBLE_RANGE_DEBOUNCE_MS = 200;

// 좌측 끝 임계 — 사용자가 데이터 영역 좌측 너머로 panning 했을 때만 발화
// Trigger only when the user pans past the left edge of loaded data
const HISTORY_TRIGGER_BARS = 0;

// Attach a visible range listener that lazy-loads older data on left edge,
// but only after the user actually interacts (mousedown / wheel).
// fitContent 직후 자동 발화는 차단 — 사용자가 mousedown/wheel 한 다음부터 활성화
function attach_history_listener(card) {
  const ts = card.chart.timeScale();
  if (!ts || typeof ts.subscribeVisibleLogicalRangeChange !== 'function') return;
  let user_interacted = false;
  if (card.bodyEl) {
    const arm = () => { user_interacted = true; };
    card.bodyEl.addEventListener('mousedown', arm, { once: true });
    card.bodyEl.addEventListener('wheel', arm, { once: true, passive: true });
    card.bodyEl.addEventListener('touchstart', arm, { once: true, passive: true });
  }
  ts.subscribeVisibleLogicalRangeChange((range) => {
    if (!user_interacted || !range) return;
    if (range.from <= HISTORY_TRIGGER_BARS) {
      load_more_history(card);
    }
  });
}

// ResizeObserver to keep chart sized to container
// 컨테이너 크기 변경 시 차트 리사이즈
function watch_resize(card) {
  if (typeof ResizeObserver !== 'function') return;
  const observer = new ResizeObserver(() => {
    if (!card.bodyEl.isConnected) return;
    const w = card.bodyEl.clientWidth;
    const h = card.bodyEl.clientHeight;
    if (w > 0 && h > 0) {
      card.chart.resize(w, h);
    }
  });
  observer.observe(card.bodyEl);
  card.resizeObserver = observer;
}

// Dispose every chart/timer/observer attached to a section before re-rendering it.
// 섹션 리빌드 전 차트/타이머/observer 모두 정리
function teardown_section(sectionName) {
  stop_section_timer(sectionName);
  const cards = SECTION_CARDS.get(sectionName) || [];
  cards.forEach((c) => {
    if (c.resizeObserver) {
      try { c.resizeObserver.disconnect(); } catch (_) {}
    }
    if (c.chart) {
      try { c.chart.remove(); } catch (_) {}
    }
  });
  SECTION_CARDS.delete(sectionName);
}

// Build all charts for a given section (lazy invocation).
// 'favorites' is always dynamic — rebuilt every time so the latest
// localStorage list is reflected.
// 특정 섹션의 모든 차트 빌드. favorites 는 매번 동적 리빌드
// ─── C5 수익률 막대 (Performance bars) ──────────────────────
// 전역 timeframe 과 무관하게 항상 1y/1d 로 fetch. 기간 토글(1D/1W/1M/YTD)은 캐시 재정렬만 (재fetch 없음).
// Always fetched at 1y/1d regardless of the global timeframe; the period toggle just re-sorts cached data.
let perf_data = [];      // [{ symbol, title, returns:{d1,w1,m1,ytd} }]
let perf_period = 'd1';  // 활성 기간 키 / active period key

// 단일 종목 1y/1d fetch → compute_period_returns. 실패 시 throw (호출부가 skip).
// Fetch one symbol at 1y/1d and compute returns; throws on failure so the caller can skip it.
async function fetch_perf_returns(spec) {
  const parsed = await fetch_and_parse(spec.symbol, '1d', '1y');
  if (!parsed.data.length) throw new Error('empty');
  return {
    symbol: spec.symbol,
    title: spec.titleKey ? t(spec.titleKey) : spec.symbol,
    returns: compute_period_returns(parsed.data)
  };
}

// 현재 perf_period 로 내림차순 정렬 + 막대 렌더 + 기간 토글 바인딩. 값/심볼은 escape_html.
// Sort by the active period (desc), render bars, and wire the period toggle. Values/symbols are escaped.
function render_performance(grid) {
  const rows = perf_data
    .map((d) => ({ symbol: d.symbol, title: d.title, value: d.returns[perf_period] }))
    .filter((d) => d.value != null)
    .sort((a, b) => b.value - a.value);
  // 막대 폭 정규화 기준 — 최대 절대 수익률 (0 분모 방어)
  // Bar-width normalizer — the largest absolute return (guards div-by-zero)
  const maxAbs = rows.reduce((m, d) => Math.max(m, Math.abs(d.value)), 0) || 1;
  const periods = [['d1', '1D'], ['w1', '1W'], ['m1', '1M'], ['ytd', 'YTD']];
  const toolbar = periods.map(([key, label]) =>
    `<button type="button" class="perf__period${key === perf_period ? ' perf__period--active' : ''}" data-period="${key}">${label}</button>`
  ).join('');
  const list = rows.map((d) => {
    const pct = (d.value * 100).toFixed(2);
    const sign = d.value >= 0 ? '+' : '';
    const dir = d.value >= 0 ? 'up' : 'down';
    const width = (Math.abs(d.value) / maxAbs * 100).toFixed(1);
    return `<div class="perf__row">`
      + `<span class="perf__label" title="${escape_html(d.symbol)}">${escape_html(d.title)}</span>`
      + `<span class="perf__track"><span class="perf__bar perf__bar--${dir}" style="width:${width}%"></span></span>`
      + `<span class="perf__value perf__value--${dir}">${sign}${pct}%</span>`
      + `</div>`;
  }).join('');
  grid.innerHTML = `<div class="perf__toolbar" role="group">${toolbar}</div><div class="perf__list">${list}</div>`;
  grid.querySelectorAll('.perf__period').forEach((btn) => {
    btn.addEventListener('click', () => {
      perf_period = btn.dataset.period;
      render_performance(grid);
    });
  });
}

// 수익률 탭 빌드 — 큐레이션 종목 병렬 fetch (build-once). 카드/타이머 머신러리 미사용.
// Build the performance tab — parallel fetch of the curated set (build-once). No card/timer machinery.
async function build_performance_section(grid) {
  if (grid.getAttribute(BUILT_ATTR) === 'true') return;
  grid.setAttribute(BUILT_ATTR, 'true');
  grid.innerHTML = `<p class="perf__status">${escape_html(t('perf.loading'))}</p>`;
  const settled = await Promise.allSettled(PERF_SYMBOLS.map((s) => fetch_perf_returns(s)));
  perf_data = settled.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value);
  if (!perf_data.length) {
    // 전부 실패하면 build-once 가드 해제 — 다음 탭 진입 시 재시도
    // All fetches failed: clear the build-once guard so the next visit retries
    grid.removeAttribute(BUILT_ATTR);
    grid.innerHTML = `<p class="perf__status">${escape_html(t('perf.failed'))}</p>`;
    return;
  }
  render_performance(grid);
}

// ─── C4 비교 탭 (정규화 수익률 오버레이) ────────────────────
// PERF_SYMBOLS 를 1y/1d 로 받아 base=100 정규화 후 단일 LWC 차트에 멀티 라인. 범례는 1년 변화율 내림차순.
// Fetch PERF_SYMBOLS at 1y/1d, normalize to base=100, overlay as multiple lines on one LWC chart. Legend sorted by 1y change desc.
const COMPARE_PALETTE = [
  '#58a6ff', '#3fb950', '#f85149', '#d29922', '#bc8cff', '#ff7b72',
  '#39c5cf', '#db61a2', '#e3b341', '#a5d6ff', '#7ee787', '#ffa657'
];
let compare_chart = null;            // 정규화 오버레이 차트 인스턴스 / normalized overlay chart
let compare_resize_observer = null;

// 단일 종목 1y/1d fetch → base=100 정규화 시리즈 + 1년 변화율. 실패 시 throw (호출부 skip).
// Fetch one symbol at 1y/1d → base-100 normalized series + 1y change. Throws on failure so the caller skips it.
async function fetch_normalized_series(spec) {
  const parsed = await fetch_and_parse(spec.symbol, '1d', '1y');
  if (!parsed.data.length) throw new Error('empty');
  const normalized = normalize_series(parsed.data, 100);
  if (!normalized.length) throw new Error('normalize-failed');
  const last = normalized[normalized.length - 1].value;
  return {
    symbol: spec.symbol,
    title: spec.titleKey ? t(spec.titleKey) : spec.symbol,
    data: normalized,
    change: last - 100  // base=100 대비 1년 변화율(%) / 1y change vs base 100
  };
}

// 정규화 차트 + 범례 렌더. 재빌드 대비 이전 차트/observer 정리.
// Render the normalized chart + legend. Disposes the prior chart/observer in case of rebuild.
function render_compare(grid, seriesData) {
  if (compare_resize_observer) { try { compare_resize_observer.disconnect(); } catch (_) {} compare_resize_observer = null; }
  if (compare_chart) { try { compare_chart.remove(); } catch (_) {} compare_chart = null; }
  // 1년 변화율 내림차순 + 팔레트 색상 매핑
  // Sort by 1y change desc + map palette colors
  const rows = seriesData.slice().sort((a, b) => b.change - a.change);
  rows.forEach((d, i) => { d.color = COMPARE_PALETTE[i % COMPARE_PALETTE.length]; });
  const legend = rows.map((d) => {
    const sign = d.change >= 0 ? '+' : '';
    const dir = d.change >= 0 ? 'up' : 'down';
    return `<span class="cmp__legend-item">`
      + `<span class="cmp__swatch" style="background:${d.color}"></span>`
      + `<span class="cmp__legend-name" title="${escape_html(d.symbol)}">${escape_html(d.title)}</span>`
      + `<span class="cmp__legend-val cmp__legend-val--${dir}">${sign}${d.change.toFixed(2)}%</span>`
      + `</span>`;
  }).join('');
  grid.innerHTML = `<div class="cmp__chart" id="cmp-chart"></div><div class="cmp__legend">${legend}</div>`;
  const chartEl = grid.querySelector('#cmp-chart');
  // create_chart 옵션 미러 (단일 차트 + N 라인 시리즈)
  // Mirror create_chart options (one chart + N line series)
  compare_chart = window.LightweightCharts.createChart(chartEl, {
    width: chartEl.clientWidth,
    height: chartEl.clientHeight,
    layout: { background: { color: CHART_THEME.background }, textColor: CHART_THEME.text, fontSize: 11 },
    grid: { vertLines: { color: CHART_THEME.grid }, horzLines: { color: CHART_THEME.grid } },
    rightPriceScale: { borderColor: CHART_THEME.border },
    timeScale: { borderColor: CHART_THEME.border, timeVisible: false, secondsVisible: false },
    crosshair: { mode: 1 }
  });
  rows.forEach((d) => {
    const s = compare_chart.addLineSeries({ color: d.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
    s.setData(d.data);
  });
  compare_chart.timeScale().fitContent();
  if (typeof ResizeObserver === 'function') {
    compare_resize_observer = new ResizeObserver(() => {
      if (!chartEl.isConnected || !compare_chart) return;
      const w = chartEl.clientWidth, h = chartEl.clientHeight;
      if (w > 0 && h > 0) compare_chart.resize(w, h);
    });
    compare_resize_observer.observe(chartEl);
  }
}

// 비교 탭 빌드 — PERF_SYMBOLS 병렬 fetch (build-once). 전부 실패 시 가드 해제 재시도.
// Build the compare tab — parallel fetch of PERF_SYMBOLS (build-once). Clears guard for retry if all fail.
async function build_compare_section(grid) {
  if (grid.getAttribute(BUILT_ATTR) === 'true') return;
  grid.setAttribute(BUILT_ATTR, 'true');
  grid.innerHTML = `<p class="cmp__status">${escape_html(t('compare.loading'))}</p>`;
  const settled = await Promise.allSettled(PERF_SYMBOLS.map((s) => fetch_normalized_series(s)));
  const seriesData = settled.filter((r) => r.status === 'fulfilled' && r.value).map((r) => r.value);
  if (!seriesData.length) {
    grid.removeAttribute(BUILT_ATTR);
    grid.innerHTML = `<p class="cmp__status">${escape_html(t('compare.failed'))}</p>`;
    return;
  }
  render_compare(grid, seriesData);
}

// 비교 탭 이탈 시 LWC 차트+observer 해제 + 그리드 리셋 (build-once 가드 해제 → 재진입 시 재빌드).
// On leaving the compare tab: dispose the LWC chart+observer and reset the grid (clears the build-once guard so re-entry rebuilds).
function teardown_compare() {
  if (compare_resize_observer) { try { compare_resize_observer.disconnect(); } catch (_) {} compare_resize_observer = null; }
  if (compare_chart) { try { compare_chart.remove(); } catch (_) {} compare_chart = null; }
  const grid = document.querySelector('[data-grid="compare"]');
  if (grid) {
    grid.removeAttribute(BUILT_ATTR);
    grid.innerHTML = '';
  }
}

// ─── Helios 비주얼 탭 (Three.js 파티클) ─────────────────────────
// Three.js 를 lazy-load 후 create_helios_scene 으로 렌더. 카드/타이머 미사용, build-once.
// Lazy-load Three.js then render via create_helios_scene. No cards/timers, build-once.
let helios_handle = null;  // 활성 씬 핸들 (탭 이탈 시 destroy) / active scene handle (destroyed on tab leave)

function build_visual_section(grid) {
  if (grid.getAttribute(BUILT_ATTR) === 'true') return;
  grid.setAttribute(BUILT_ATTR, 'true');
  // 즉시 정적 포스터 표시 (Three.js 로드 전 첫 페인트) — 헤더/탭이 먼저 뜨도록
  // Show a static poster immediately (before Three.js) so the header/tabs paint first
  helios_render_poster(grid, { title: t('visual.title'), subtitle: t('visual.subtitle') });
  // 모션 감소 사용자: Three.js(~605KB) 다운로드 생략, 정적 포스터를 최종 화면으로 유지
  // Reduced-motion users: skip the ~605KB Three.js download; keep the static poster as the final screen
  const reduced = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;
  // 지연 로드 — 첫 페인트(헤더/탭) 양보 후 Three.js + bloom 로드, 이어서 씬 빌드
  // Deferred load — yield to first paint (header/tabs), then load Three.js + bloom, then build the scene
  const start_load = async () => {
    try {
      await ensure_three_loaded();
      await ensure_bloom_loaded(); // best-effort: 실패해도 씬은 bloom 없이 렌더 / never rejects
      // 로드 도중 다른 탭으로 이동했으면 중단 (그리드가 더 이상 홈이 아님)
      // Bail if the user navigated away while loading (grid no longer the home)
      if (grid.getAttribute(BUILT_ATTR) !== 'true') return;
      // palette 미지정 → helios-scene.js 의 지정 HEX 기본값(다크 테마 통일) 사용
      // palette omitted → helios-scene.js uses its specified HEX defaults (unified with dark theme)
      helios_handle = create_helios_scene(grid, {
        title: t('visual.title'),
        subtitle: t('visual.subtitle'),
        // 스크롤 내러티브 — 프로젝트 설명 챕터 (입자 배경 위에 크로스페이드)
        // Scroll narrative — project-description chapters (crossfade over the particle background)
        chapters: [
          { h: t('visual.ch1.h'), b: t('visual.ch1.b') },
          { h: t('visual.ch2.h'), b: t('visual.ch2.b') },
          { h: t('visual.ch3.h'), b: t('visual.ch3.b') }
        ]
      });
    } catch (err) {
      console.error('[market-point] Helios 비주얼 로드 실패', err);
      grid.removeAttribute(BUILT_ATTR);
      grid.innerHTML = `<p class="helios__status">${escape_html(t('visual.failed'))}</p>`;
    }
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(start_load, { timeout: 1500 });
  } else {
    setTimeout(start_load, 200);
  }
}

// 비주얼 탭 이탈 시 씬 자원 해제 (rAF/observer/GL) + 그리드 리셋 → 재진입 시 재빌드.
// On leaving the visual tab: release scene resources (rAF/observer/GL) + reset grid → rebuild on re-entry.
function teardown_visual() {
  if (helios_handle) {
    try { helios_handle.destroy(); } catch (_) {}
    helios_handle = null;
  }
  const grid = document.querySelector('[data-grid="visual"]');
  if (grid) {
    grid.removeAttribute(BUILT_ATTR);
    grid.innerHTML = '';
  }
}

// 특수 탭 — 카드/타이머 머신러리 대신 각자의 커스텀 렌더 경로 (build-once).
// Special tabs — custom render paths instead of card/timer machinery (build-once).
const SPECIAL_SECTION_BUILDERS = {
  performance: build_performance_section, // C5 수익률 막대 / returns bars
  compare: build_compare_section,         // C4 정규화 오버레이 / normalized overlay
  visual: build_visual_section            // Helios 파티클 / Helios particles
};

function build_section(sectionName) {
  const grid = document.querySelector(`[data-grid="${sectionName}"]`);
  if (!grid) return;

  // 특수 탭(수익률/비교/비주얼)은 전용 빌더로 위임 — 카드/타이머 경로를 타지 않음
  // Delegate special tabs (performance/compare/visual) to their dedicated builder — skip the card/timer path
  const special_builder = SPECIAL_SECTION_BUILDERS[sectionName];
  if (special_builder) {
    special_builder(grid);
    return;
  }

  const isFavorites = sectionName === 'favorites';
  const isStocks = sectionName === 'stocks';
  // Favorites/stocks: always rebuild (user can add/remove). Others: build once and skip.
  // favorites/stocks 는 항상 리빌드 (사용자 추가/제거 반영), 나머지는 한 번만
  if (isFavorites || isStocks) {
    teardown_section(sectionName);
    grid.removeAttribute(BUILT_ATTR);
  } else if (grid.getAttribute(BUILT_ATTR) === 'true') {
    return;
  }

  // spec 해석은 specs_for_section 단일 출처 사용 (favorites/stocks 동적, 그 외 WIDGET_CONFIG)
  // Resolve specs from the single source specs_for_section (favorites/stocks dynamic, others from WIDGET_CONFIG)
  const specs = specs_for_section(sectionName);

  // Empty favorites: show a friendly placeholder instead of nothing
  // 빈 즐겨찾기는 안내 메시지로 대체
  if (isFavorites && (!specs || specs.length === 0)) {
    grid.setAttribute(BUILT_ATTR, 'true');
    grid.innerHTML = `<p class="empty-state">${escape_html(t('fav.empty'))}</p>`;
    return;
  }

  if (!specs || !specs.length) return;

  grid.setAttribute(BUILT_ATTR, 'true');
  grid.innerHTML = '';

  const cards = [];
  specs.forEach((spec, index) => {
    const { card, containerId, priceEl, changeEl, skeletonEl, expandBtn, favBtn } = create_card(spec, sectionName, index);
    grid.appendChild(card);
    // stocks 섹션의 사용자 추가 종목에만 ✕ 제거 버튼 추가 (기본 6개는 고정)
    // Append ✕ remove button only to user-added stocks (the static 6 stay fixed)
    if (isStocks && is_user_added_stock(spec.symbol)) {
      const removeBtn = document.createElement('button');
      removeBtn.className = 'chart-card__remove';
      removeBtn.type = 'button';
      removeBtn.textContent = '✕';
      removeBtn.setAttribute('aria-label', t('stocks.removeAria'));
      removeBtn.setAttribute('title', t('stocks.remove'));
      removeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        remove_user_stock(spec.symbol);
        build_section('stocks');
        start_section_timer('stocks');
      });
      const header = card.querySelector('.chart-card__header');
      if (header) header.appendChild(removeBtn);
    }
    const bodyEl = document.getElementById(containerId);

    let chartObj;
    try {
      chartObj = create_chart(bodyEl);
    } catch (err) {
      console.error(`[market-point] 차트 생성 실패 (${spec.symbol})`, err);
      render_chart_error(bodyEl, t('card.libError'));
      return;
    }

    const cardRef = {
      spec,
      section: sectionName,
      chart: chartObj.chart,
      series: chartObj.series,
      volumeSeries: chartObj.volumeSeries,
      bodyEl,
      priceEl,
      changeEl,
      skeletonEl,
      loaded: false,
      allData: [],
      ohlcData: [],
      volumeData: [],
      lastMeta: null,
      interval: active_interval,
      loadingMore: false,
      exhaustedHistory: false
    };
    cards.push(cardRef);
    watch_resize(cardRef);
    attach_history_listener(cardRef);
    attach_tooltip(cardRef);
    // visible range 변경 시 H/L 자동 재계산
    // Recompute H/L on visible-range change (panning / zooming)
    attach_visible_range_listener(cardRef);
    // 카드 워터마크 — 심볼 표기 (작은 폰트)
    // Card watermark — symbol label, small font
    apply_watermark(cardRef.chart, spec.symbol, 16);
    if (expandBtn) {
      expandBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        open_chart_modal(cardRef);
      });
    }
    if (favBtn) {
      favBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nowOn = toggle_favorite(spec);
        favBtn.classList.toggle('chart-card__fav--on', nowOn);
        favBtn.setAttribute('aria-label', nowOn ? t('card.favoriteRemove') : t('card.favoriteAdd'));
        favBtn.title = nowOn ? t('card.favoriteRemove') : t('card.favoriteAdd');
        // 즐겨찾기 탭에서 해제 시 그 카드를 grid 에서 즉시 제거
        // In the favorites tab, removing toggles the card off immediately
        if (sectionName === 'favorites' && !nowOn) {
          if (cardRef.resizeObserver) {
            try { cardRef.resizeObserver.disconnect(); } catch (_) {}
          }
          if (cardRef.chart) {
            try { cardRef.chart.remove(); } catch (_) {}
          }
          card.remove();
          const list = SECTION_CARDS.get('favorites');
          if (list) {
            const idx = list.indexOf(cardRef);
            if (idx >= 0) list.splice(idx, 1);
            // 마지막 카드 제거 시 placeholder 표시
            // Show placeholder when last favorite is removed
            if (list.length === 0) {
              grid.innerHTML = `<p class="empty-state">${escape_html(t('fav.empty'))}</p>`;
              stop_section_timer('favorites');
            }
          }
        }
      });
    }
    load_card(cardRef, spec, true);
  });

  SECTION_CARDS.set(sectionName, cards);
  // 즐겨찾기 탭에서는 카드를 드래그로 재정렬 가능하게 설정
  // Enable drag-reorder on the favorites tab only
  if (isFavorites) setup_favorites_drag_reorder(grid);
  start_section_timer(sectionName);
}

// 즐겨찾기 그리드에 카드 드래그-드롭 재정렬을 부착.
// 카드 헤더만 draggable 로 두어 차트 본문(LWC pan/wheel) 과 충돌하지 않게 함.
// Wire drag-and-drop reordering on the favorites grid.
// Only the card header is draggable so it does not conflict with LWC chart pan/wheel.
function setup_favorites_drag_reorder(grid) {
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll('.chart-card'));
  cards.forEach((cardEl) => {
    const sym = cardEl.dataset.symbol;
    if (!sym) return;
    const header = cardEl.querySelector('.chart-card__header');
    if (!header) return;
    header.setAttribute('draggable', 'true');
    header.classList.add('chart-card__header--draggable');
    // 헤더 내부 버튼(★, 확대) 위에서 시작한 드래그는 무시 — 버튼 클릭이 우선
    // Suppress drag when initiated from header buttons so clicks still register
    header.addEventListener('mousedown', (ev) => {
      const t = ev.target;
      if (t && t.closest && t.closest('button')) {
        header.setAttribute('draggable', 'false');
      } else {
        header.setAttribute('draggable', 'true');
      }
    });
    header.addEventListener('dragstart', (ev) => {
      cardEl.classList.add('chart-card--dragging');
      try {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', sym);
      } catch (_) {
        // Safari 등 일부 환경에서 dataTransfer 설정 실패 가능 — 무시
        // Some browsers throw on setData; safe to ignore
      }
    });
    header.addEventListener('dragend', () => {
      cardEl.classList.remove('chart-card--dragging');
      grid.querySelectorAll('.chart-card--drop-target').forEach((el) => {
        el.classList.remove('chart-card--drop-target');
      });
      persist_favorites_dom_order(grid);
    });
  });

  grid.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    const dragging = grid.querySelector('.chart-card--dragging');
    if (!dragging) return;
    const target = ev.target.closest('.chart-card');
    if (!target || target === dragging) return;
    // 마우스가 카드 세로 중점보다 위면 앞에, 아래면 뒤에 삽입
    // Insert before/after the target based on whether the mouse is above its vertical midpoint
    const rect = target.getBoundingClientRect();
    const insertBefore = (ev.clientY - rect.top) < (rect.height / 2);
    grid.querySelectorAll('.chart-card--drop-target').forEach((el) => {
      el.classList.remove('chart-card--drop-target');
    });
    target.classList.add('chart-card--drop-target');
    if (insertBefore) {
      grid.insertBefore(dragging, target);
    } else {
      grid.insertBefore(dragging, target.nextSibling);
    }
  });

  grid.addEventListener('drop', (ev) => {
    ev.preventDefault();
    grid.querySelectorAll('.chart-card--drop-target').forEach((el) => {
      el.classList.remove('chart-card--drop-target');
    });
    persist_favorites_dom_order(grid);
  });
}

// 현재 DOM 순서를 읽어 watchlist 와 SECTION_CARDS 양쪽을 동기화
// Read the current DOM order and sync both the saved watchlist and SECTION_CARDS array
function persist_favorites_dom_order(grid) {
  const orderedSymbols = Array.from(grid.querySelectorAll('.chart-card'))
    .map((el) => el.dataset.symbol)
    .filter(Boolean);
  if (!orderedSymbols.length) return;
  reorder_watchlist(orderedSymbols);
  const cards = SECTION_CARDS.get('favorites');
  if (Array.isArray(cards)) {
    const bySymbol = new Map(cards.map((c) => [c.spec.symbol, c]));
    const next = [];
    for (const sym of orderedSymbols) {
      const c = bySymbol.get(sym);
      if (c) next.push(c);
    }
    // 누락 안전망
    // Safety net for cards that somehow were not in DOM
    for (const c of cards) {
      if (!next.includes(c)) next.push(c);
    }
    SECTION_CARDS.set('favorites', next);
  }
}

// Track the currently visible tab section so virtualization can pause
// polling for everything else and resume only the visible one.
// 현재 보이는 섹션을 기억해, 비활성 섹션의 폴링을 일시정지
let current_active_section = null;

// Stop the timer for a specific section (no-op if no timer)
// 특정 섹션의 타이머 중지 (없으면 no-op)
function stop_section_timer(sectionName) {
  const prev = SECTION_TIMERS.get(sectionName);
  if (prev) {
    clearInterval(prev);
    SECTION_TIMERS.delete(sectionName);
  }
}

// (Re)create the auto-refresh timer for a single section.
// Honors `active_refresh_ms` — 0 means no timer (paused).
// 섹션 1개의 자동 갱신 타이머 재설정. active_refresh_ms=0 이면 타이머 없음.
function start_section_timer(sectionName) {
  stop_section_timer(sectionName);
  if (active_refresh_ms <= 0) return;
  // Only the visible (active) section should poll; others stay frozen
  // 보이는 활성 섹션만 폴링. 나머지는 정지 상태 유지
  if (sectionName !== current_active_section) return;
  // 탭 자체가 background 면 폴링 X (visibilitychange 가 재개)
  // Skip when the tab itself is hidden — visibilitychange will resume
  if (typeof document !== 'undefined' && document.hidden) return;
  const cards = SECTION_CARDS.get(sectionName);
  if (!cards || cards.length === 0) return;
  const timer = setInterval(() => {
    cards.forEach((c) => load_card(c, c.spec, false));
  }, active_refresh_ms);
  SECTION_TIMERS.set(sectionName, timer);
}

// Re-evaluate which section should be polling after a state change
// (active tab change, refresh interval change, or document visibility change).
// 상태 변경 후 어느 섹션이 폴링해야 하는지 재계산
function restart_all_timers() {
  SECTION_CARDS.forEach((_cards, sectionName) => stop_section_timer(sectionName));
  if (current_active_section) start_section_timer(current_active_section);
}

function set_refresh_interval(ms) {
  active_refresh_ms = ms;
  restart_all_timers();
  update_live_dot_state();
}

// 일시정지 시 live-dot 펄스 애니메이션 정지 — 갱신 멈춤이 시각적으로 드러나도록
// Pause the live-dot pulse when polling is paused so the UI doesn't lie
function update_live_dot_state() {
  const dots = document.querySelectorAll('.live-dot');
  const state = active_refresh_ms === 0 ? 'paused' : 'running';
  dots.forEach((d) => { d.style.animationPlayState = state; });
}

function initialize_poll_selector() {
  // 마크업의 active 옵션 값으로 active_refresh_ms 초기화
  // Seed active_refresh_ms from the markup-active option
  const initActive = document.querySelector('#poll-menu .dropdown__option--active');
  if (initActive) {
    const v = Number(initActive.dataset.value);
    if (Number.isFinite(v) && v >= 0) active_refresh_ms = v;
  }
  update_live_dot_state();
  setup_dropdown({
    triggerId: 'poll-trigger',
    menuId: 'poll-menu',
    labelId: 'poll-label',
    onPick: (opt) => {
      const v = Number(opt.dataset.value);
      if (!Number.isFinite(v) || v < 0) return;
      // dropdown 옵션 active 클래스 갱신 (trigger 라벨은 setup_dropdown 의 pick 이 sync)
      // Mirror dropdown active class (label already synced by setup_dropdown.pick)
      document.querySelectorAll('#poll-menu .dropdown__option[data-value]').forEach((o) => {
        const isActive = o === opt;
        o.classList.toggle('dropdown__option--active', isActive);
        o.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      set_refresh_interval(v);
    }
  });
}

// Reload all already-built sections after timeframe change
// timeframe 변경 후 빌드된 모든 섹션의 차트 즉시 리로드
function reload_all_built_sections() {
  SECTION_CARDS.forEach((cards) => {
    cards.forEach((c) => load_card(c, c.spec, true));
  });
}

// Handle timeframe button click - update globals and reload visible charts
// timeframe 버튼 클릭 처리 - 전역 상태 변경 + 보이는 차트 리로드
function change_timeframe(interval, range) {
  if (interval === active_interval && range === active_range) return;
  active_interval = interval;
  active_range = range;
  update_intraday_only_buttons();

  // dropdown 옵션들의 active/aria-selected 갱신 + trigger 라벨 동기화
  // Update option states and mirror the active option's label into the trigger
  document.querySelectorAll('.dropdown__option[data-interval]').forEach((opt) => {
    const isActive = opt.dataset.interval === interval && opt.dataset.range === range;
    opt.classList.toggle('dropdown__option--active', isActive);
    opt.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      const labelEl = document.getElementById('timeframe-label');
      if (labelEl) {
        const key = opt.getAttribute('data-i18n');
        if (key) labelEl.setAttribute('data-i18n', key);
        labelEl.textContent = opt.textContent.trim();
      }
    }
  });

  reload_all_built_sections();
  // 모달이 비교 모드면 compare 데이터를 새 timeframe 으로 refetch
  // If the modal is in compare mode, refetch compare data for the new timeframe
  if (modal_compare_symbol && modal_chart) {
    const sym = modal_compare_symbol;
    fetch_compare_data(sym).then(({ data }) => {
      if (modal_compare_symbol !== sym) return;
      modal_compare_data = { data, title: sym };
      sync_modal_with_source();
    }).catch((err) => {
      console.error('[market-point] compare refetch 실패', err);
    });
  }
  write_state_to_url();
}

// Switch chart type across every built card (line / area / candle)
// 모든 빌드된 카드의 차트 형태 일괄 전환
function change_chart_type(newType) {
  if (newType === active_chart_type) return;
  active_chart_type = newType;

  // chart-type dropdown 옵션 active/aria-selected 갱신 + trigger 라벨 동기화
  // Update dropdown option active/aria-selected + mirror label into trigger
  document.querySelectorAll('#chart-type-menu .dropdown__option[data-chart-type]').forEach((opt) => {
    const isActive = opt.dataset.chartType === newType;
    opt.classList.toggle('dropdown__option--active', isActive);
    opt.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      const labelEl = document.getElementById('chart-type-label');
      if (labelEl) {
        const key = opt.getAttribute('data-i18n');
        if (key) labelEl.setAttribute('data-i18n', key);
        labelEl.textContent = opt.textContent.trim();
      }
    }
  });

  SECTION_CARDS.forEach((cards) => {
    cards.forEach((card) => {
      // Remove the old main series and build a new one with the new type
      // 기존 메인 시리즈 제거 후 새 형태로 재생성
      try {
        card.chart.removeSeries(card.series);
      } catch (err) {
        console.error(`[market-point] removeSeries 실패 (${card.spec.symbol})`, err);
      }
      card.series = create_main_series(card.chart, newType);
      apply_data_to_series(card.series, newType, card.allData, card.ohlcData);
      const color = card.trendColor || determine_trend_color(card, card.lastMeta);
      apply_trend_color(card.series, newType, color);
      // 기존 priceLine 참조는 제거된 series 와 함께 사라짐 — 새 series 에 재부착
      // Old priceLines died with the removed series; rebuild them on the new one
      card.priceLines = apply_range_price_lines(card.series, card.ohlcData, null);
      // 마커도 새 series 에 재부착
      // Markers also need to be re-attached to the new series
      apply_event_markers(card.series, card.ohlcData);
    });
  });
  // 모달이 열려있으면 동일 변경 반영
  // If a modal is open, mirror the chart-type change there too
  rebuild_modal_series();
  write_state_to_url();
}

// ─── Fullscreen modal ──────────────────────────────────────
// 풀스크린 모달
//
// 모달은 인스턴스 1개를 재사용한다. 카드의 expand 버튼이 source cardRef 를
// 넘겨주면, 그 데이터로 새 LWC 인스턴스를 띄운다. 닫을 때 인스턴스 dispose.
// Single modal instance reused across cards. Opening builds a new LWC instance
// over a clone of the source card's data; closing disposes it.

let modal_chart = null;     // 현재 모달 안에서 살아있는 LWC chart
let modal_series = null;
let modal_series_type = null;        // 'line' / 'area' / 'candle' — 현재 modal_series 의 형태
let modal_volume = null;
let modal_price_lines = null;
let modal_resize_unsub = null;
// 모달 visible-range 구독 unsub — close 시 명시적 해제 (방어 코드)
// Modal visible-range unsubscribe — explicit teardown on close (defensive)
let modal_visible_range_unsub = null;
// 모달 open 직전 활성 요소 — close 후 포커스 복귀 (a11y)
// Element focused before modal opened — restored on close (a11y)
let modal_opener_el = null;
let modal_keyhandler = null;
// 비교 모드 상태 — symbol 이 null 이면 일반 모드
// Compare-mode state — null symbol means single-symbol mode
let modal_compare_symbol = null;
let modal_compare_data = null;       // {data: [{time,value}], title: '...'}
let modal_compare_series = null;     // LWC line series for the compare symbol
const MODAL_COMPARE_COLOR = '#d36b8a';
const MODAL_COMPARE_BASE = 100;

// modal_series 의 형태가 target type 과 다르면 재생성. 비교 모드는 항상 line 필요.
// Recreate the modal main series only when its type differs from the target.
// Compare mode always needs a line series because normalized data is line-shaped.
function ensure_modal_series_type(type) {
  if (!modal_chart) return;
  if (modal_series_type === type && modal_series) return;
  if (modal_series) {
    try { modal_chart.removeSeries(modal_series); } catch (_) {}
  }
  modal_series = create_main_series(modal_chart, type);
  modal_series_type = type;
  // 기존 priceLines 는 제거된 series 와 함께 무효화
  // Old priceLines died with the previous series
  modal_price_lines = null;
}
// 모달이 열려있을 때 어느 카드의 데이터를 미러링하는지 — 폴링/timeframe 변경 시
// 모달 차트도 함께 갱신하기 위한 참조
// Source card being mirrored by the modal; lets polling/timeframe updates
// propagate into the open modal automatically.
let modal_source_card = null;

function open_chart_modal(sourceCard) {
  const modal = document.getElementById('chart-modal');
  if (!modal || !sourceCard) return;

  // 기존 모달이 떠있으면 먼저 닫음
  // Close existing modal first
  if (!modal.hidden) close_chart_modal();

  const titleEl = modal.querySelector('.chart-modal__title');
  const symbolEl = modal.querySelector('.chart-modal__symbol');
  const priceEl = modal.querySelector('.chart-modal__price');
  const changeEl = modal.querySelector('.chart-modal__change');
  const bodyEl = modal.querySelector('.chart-modal__body');
  if (!titleEl || !bodyEl) return;

  // 모달 타이틀도 titleKey 기반으로 i18n 처리 — apply_lang_to_dom 이 갱신할 수 있도록 data-i18n 동기화
  // Resolve via titleKey so apply_lang_to_dom can refresh when the user toggles language
  if (sourceCard.spec.titleKey) {
    titleEl.setAttribute('data-i18n', sourceCard.spec.titleKey);
    titleEl.textContent = t(sourceCard.spec.titleKey);
  } else {
    titleEl.removeAttribute('data-i18n');
    titleEl.textContent = sourceCard.spec.title || sourceCard.spec.symbol;
  }
  if (symbolEl) symbolEl.textContent = sourceCard.spec.symbol;

  // 가격/변동값 헤더를 source card 와 동일하게 복제
  // Mirror current price/change from the source card
  if (priceEl) priceEl.textContent = sourceCard.priceEl ? sourceCard.priceEl.textContent : '-';
  if (changeEl) {
    changeEl.textContent = sourceCard.changeEl ? sourceCard.changeEl.textContent : '';
    changeEl.className = 'chart-modal__change';
    if (sourceCard.changeEl) {
      if (sourceCard.changeEl.classList.contains('chart-card__change--up')) {
        changeEl.classList.add('chart-modal__change--up');
      } else if (sourceCard.changeEl.classList.contains('chart-card__change--down')) {
        changeEl.classList.add('chart-modal__change--down');
      }
    }
  }

  // 포커스 복귀 대상 저장 — close 시 trigger 로 포커스 반환 (a11y)
  // Save the trigger element so focus can return on close (a11y)
  modal_opener_el = document.activeElement;

  modal.hidden = false;
  document.body.classList.add('modal-open');

  // 모달 body 안에 새 chart 인스턴스 생성 + source 데이터 복제
  // Create a fresh LWC instance inside the modal body and clone source data
  bodyEl.innerHTML = '';
  try {
    const built = create_chart(bodyEl);
    modal_chart = built.chart;
    modal_series = built.series;
    modal_series_type = active_chart_type;
    modal_volume = built.volumeSeries;
  } catch (err) {
    console.error('[market-point] 모달 차트 생성 실패', err);
    bodyEl.textContent = t('error.modalChartBuild');
    return;
  }
  // 모달 워터마크 — 큰 폰트로 source 심볼 표기
  // Modal watermark with the source symbol (large font)
  apply_watermark(modal_chart, sourceCard.spec.symbol, 44);

  // 모달은 source card 데이터를 그대로 미러링. polling/timeframe/chart-type
  // 변경 시 sync_modal_with_source() 가 호출되어 자동 동기화됨.
  // Modal mirrors source card; sync_modal_with_source() pushes updates.
  modal_source_card = sourceCard;
  sync_modal_with_source();
  // 비교 select 옵션 빌드 — 매 open 마다 (source 와 watchlist 변경 반영)
  // Rebuild compare select options on each open (source + watchlist may change)
  populate_compare_select(sourceCard.spec.symbol);
  modal_chart.timeScale().fitContent();
  attach_tooltip({
    chart: modal_chart,
    // series/volumeSeries 도 getter — ensure_modal_series_type 으로 교체돼도
    // tooltip 이 항상 최신 series 를 참조하도록 (stale ref 회귀 fix)
    // series/volumeSeries are getters so tooltip stays valid after series swap
    get series() { return modal_series; },
    get volumeSeries() { return modal_volume; },
    bodyEl: bodyEl,
    interval: sourceCard.interval || active_interval,
    // 모달 tooltip 의 raw lookup 도 source card 의 최신 volumeData 를 직접 참조
    // Reference the live volumeData so refreshed raw values are picked up
    get volumeData() { return modal_source_card ? modal_source_card.volumeData : []; },
    // PRE/POST 라벨용 — source card 의 최신 meta 참조 (A5)
    // PRE/POST label needs the source card's latest meta (A5)
    get lastMeta() { return modal_source_card ? modal_source_card.lastMeta : null; }
  });

  // 모달 자체의 visible-range listener — 사용자가 모달에서 panning/zoom 시 H/L 재계산
  // Modal-side visible-range listener: panning/zoom inside the modal updates its own H/L
  (function attach_modal_visible_range() {
    const ts = modal_chart.timeScale();
    if (!ts || typeof ts.subscribeVisibleTimeRangeChange !== 'function') return;
    let timer = null;
    const handler = (range) => {
      if (!range || !modal_source_card || !modal_series) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const ohlc = modal_source_card.ohlcData || [];
        const visible = ohlc.filter((b) => b.time >= range.from && b.time <= range.to);
        if (!visible.length) return;
        modal_price_lines = apply_range_price_lines(modal_series, visible, modal_price_lines);
        apply_event_markers(modal_series, visible);
      }, VISIBLE_RANGE_DEBOUNCE_MS);
    };
    ts.subscribeVisibleTimeRangeChange(handler);
    // close 시 해제할 수 있도록 unsub 저장
    // Store unsub so close can detach
    modal_visible_range_unsub = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      try { ts.unsubscribeVisibleTimeRangeChange(handler); } catch (_) {}
    };
  })();

  // 윈도우 리사이즈 시 차트 크기 조정
  // Resize chart with the modal body
  const onResize = () => {
    if (!bodyEl.isConnected) return;
    const w = bodyEl.clientWidth;
    const h = bodyEl.clientHeight;
    if (w > 0 && h > 0) modal_chart.resize(w, h);
  };
  window.addEventListener('resize', onResize);
  modal_resize_unsub = () => window.removeEventListener('resize', onResize);

  // open 시 close 버튼으로 포커스 이동 — WAI-ARIA dialog 패턴
  // Move focus to close button on open — WAI-ARIA dialog pattern
  const closeBtn = modal.querySelector('.chart-modal__close');
  if (closeBtn && typeof closeBtn.focus === 'function') {
    try { closeBtn.focus(); } catch (_) {}
  }

  // ESC 로 닫기 + Tab 트랩 (포커스가 모달 패널 밖으로 탈출하지 못하게)
  // Close on ESC + Tab trap (keep focus within the modal panel)
  modal_keyhandler = (ev) => {
    if (ev.key === 'Escape') { close_chart_modal(); return; }
    if (ev.key === 'Tab') {
      const panel = modal.querySelector('.chart-modal__panel');
      trap_focus_within(panel, ev);
    }
  };
  document.addEventListener('keydown', modal_keyhandler);
}

function close_chart_modal() {
  const modal = document.getElementById('chart-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('modal-open');

  if (modal_resize_unsub) {
    modal_resize_unsub();
    modal_resize_unsub = null;
  }
  if (modal_keyhandler) {
    document.removeEventListener('keydown', modal_keyhandler);
    modal_keyhandler = null;
  }
  if (modal_visible_range_unsub) {
    try { modal_visible_range_unsub(); } catch (_) {}
    modal_visible_range_unsub = null;
  }
  if (modal_chart) {
    try { modal_chart.remove(); } catch (_) {}
  }
  modal_chart = null;
  modal_series = null;
  modal_series_type = null;
  modal_volume = null;
  modal_price_lines = null;
  modal_indicator_series = null;
  modal_compare_series = null;
  modal_compare_data = null;
  modal_compare_symbol = null;
  modal_source_card = null;

  const bodyEl = modal.querySelector('.chart-modal__body');
  if (bodyEl) bodyEl.innerHTML = '';

  // 포커스 복귀 — close 후 trigger 로 (a11y)
  // Restore focus to the opener (a11y)
  if (modal_opener_el && typeof modal_opener_el.focus === 'function') {
    try { modal_opener_el.focus(); } catch (_) {}
  }
  modal_opener_el = null;
}

// Push source-card state (data + price/change/trend color) into the open modal.
// Called from load_card after each poll, and after change_chart_type/timeframe.
// 모달이 열려있을 때 source card 의 최신 데이터를 모달에 반영
function sync_modal_with_source() {
  if (!modal_source_card || !modal_chart || !modal_series) return;
  const src = modal_source_card;

  // 비교 모드일 때는 source/compare 둘 다 base=100 normalize 해서 그림
  // 그리고 H/L priceLine, indicator, volume 은 의미 없으므로 모두 정리
  // In compare mode both series are normalized to base=100; H/L lines, indicators,
  // and volume don't make sense across scales, so suppress them.
  if (modal_compare_symbol && modal_compare_data) {
    // 비교 모드는 항상 line series 가 필요 (normalize 데이터는 line 형식)
    // Compare mode always needs a line series (normalized data is line-shaped)
    ensure_modal_series_type('line');
    const sourceNorm = normalize_series(src.allData, MODAL_COMPARE_BASE);
    try { modal_series.setData(sourceNorm); } catch (err) {
      console.warn('[market-point] modal_series.setData (compare source) 실패', err);
    }
    if (modal_volume) {
      try { modal_volume.setData([]); } catch (err) {
        console.warn('[market-point] modal_volume.setData ([]) 실패', err);
      }
    }
    modal_price_lines = apply_range_price_lines(modal_series, [], modal_price_lines);
    // 비교 모드에서는 H/L 마커도 의미 없음 — 비움
    // Markers don't make sense across normalized scales — clear
    apply_event_markers(modal_series, []);
    // indicator series 제거 — 새 set 으로 빈 set 적용
    // Drop indicator series by passing an empty active set
    const prevActive = active_indicators;
    active_indicators = new Set();
    modal_indicator_series = apply_indicators_to(modal_chart, { allData: [], volumeData: [] }, modal_indicator_series);
    active_indicators = prevActive;
    // compare series — 없으면 생성
    // Create compare series on demand
    if (!modal_compare_series) {
      try {
        modal_compare_series = modal_chart.addLineSeries({
          color: MODAL_COMPARE_COLOR,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: true,
          title: modal_compare_data.title || modal_compare_symbol
        });
      } catch (err) {
        console.error('[market-point] compare series 추가 실패', err);
      }
    }
    if (modal_compare_series) {
      const compareNorm = normalize_series(modal_compare_data.data, MODAL_COMPARE_BASE);
      try { modal_compare_series.setData(compareNorm); } catch (err) {
        console.warn('[market-point] modal_compare_series.setData 실패', err);
      }
    }
    return;
  }

  // 일반(단일) 모드 — raw 데이터 그대로 (chart-type 변경 시 series 재생성)
  // Single-symbol mode — raw data (recreate series if chart-type changed)
  ensure_modal_series_type(active_chart_type);
  apply_data_to_series(modal_series, active_chart_type, src.allData, src.ohlcData);
  if (modal_volume) {
    try { modal_volume.setData(src.volumeData || []); } catch (err) {
      console.warn('[market-point] modal_volume.setData (single) 실패', err);
    }
  }
  const trend = src.trendColor || determine_trend_color(src, src.lastMeta);
  apply_trend_color(modal_series, active_chart_type, trend);
  // 모달에도 동일 범위의 H/L priceLine 표시
  // Mirror the same H/L priceLines on the modal series
  modal_price_lines = apply_range_price_lines(modal_series, src.ohlcData, modal_price_lines);
  // 모달에도 동일 H/L 시점 마커
  // Mirror the same H/L event markers in the modal
  apply_event_markers(modal_series, src.ohlcData);
  // 모달 indicator 도 source 와 동일하게 적용
  // Mirror moving-average indicators in the modal
  modal_indicator_series = apply_indicators_to(modal_chart, src, modal_indicator_series);
  // 모달 헤더의 가격/변동도 source 와 일치
  // Mirror header price/change from source card
  const modal = document.getElementById('chart-modal');
  if (modal) {
    const priceEl = modal.querySelector('.chart-modal__price');
    const changeEl = modal.querySelector('.chart-modal__change');
    if (priceEl && src.priceEl) priceEl.textContent = src.priceEl.textContent;
    if (changeEl && src.changeEl) {
      changeEl.textContent = src.changeEl.textContent;
      changeEl.className = 'chart-modal__change';
      if (src.changeEl.classList.contains('chart-card__change--up')) changeEl.classList.add('chart-modal__change--up');
      else if (src.changeEl.classList.contains('chart-card__change--down')) changeEl.classList.add('chart-modal__change--down');
    }
  }
}

// Rebuild the modal's main series after a chart-type change (line/area/candle).
// 모달의 메인 시리즈를 새 chart-type 으로 재생성
function rebuild_modal_series() {
  if (!modal_chart || !modal_series || !modal_source_card) return;
  // 비교 모드면 line series 유지, 아니면 active_chart_type 으로
  // sync_modal_with_source 가 ensure_modal_series_type 으로 타입 일치를 보장
  // Compare mode keeps the line series; otherwise track active_chart_type.
  // sync_modal_with_source guarantees the right type via ensure_modal_series_type.
  sync_modal_with_source();
}


// ─── 개별종목 검색 (Stocks tab) ───────────────────────────
// 검색 input — debounce 300ms, 결과 클릭 시 stocks 섹션에 추가 (즐겨찾기와 별도)
// Search input — 300ms debounce; clicking a result appends to the stocks section (separate from favorites)
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MIN_LEN = 1;

function initialize_watchlist_search() {
  const input = document.getElementById('watchlist-search-input');
  const list = document.getElementById('watchlist-search-results');
  if (!input || !list) return;

  let timer = null;
  let activeRequestId = 0;

  function close_results() {
    list.hidden = true;
    list.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function render_results(results) {
    list.innerHTML = '';
    input.removeAttribute('aria-activedescendant');
    if (!results || results.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'watchlist-search__empty';
      empty.textContent = t('search.empty');
      list.appendChild(empty);
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      return;
    }
    // 정적 6개 심볼은 forEach 마다 재계산하지 말고 1회만 계산
    // Compute static symbols once outside the loop (not per result item)
    const staticSyms = (WIDGET_CONFIG.stocks || []).map((s) => s.symbol);
    results.forEach((r, idx) => {
      const item = document.createElement('li');
      item.className = 'watchlist-search__item';
      // aria-activedescendant 가 참조할 안정적 id (인덱스 기반)
      // Stable id for aria-activedescendant reference (index-based)
      item.id = `wsr-opt-${idx}`;
      item.setAttribute('role', 'option');
      const name = r.shortname || r.longname || r.symbol;
      const already = staticSyms.includes(r.symbol) || is_user_added_stock(r.symbol);
      item.innerHTML = `
        <div class="watchlist-search__item-text">
          <span class="watchlist-search__item-name">${escape_html(name)}</span>
          <span class="watchlist-search__item-meta">${escape_html(r.symbol)} · ${escape_html(r.exchange || '')}</span>
        </div>
        <span class="watchlist-search__item-action">${escape_html(already ? t('search.added') : t('search.add'))}</span>
      `;
      item.addEventListener('click', () => {
        // 클릭 시점에 다시 확인 — 더블클릭/연속 클릭 race 차단 (stale closure 회피)
        // Re-check at click time — guards against double-click race / stale closure
        if (staticSyms.includes(r.symbol) || is_user_added_stock(r.symbol)) return;
        const added = add_user_stock({ symbol: r.symbol, title: name });
        if (added && current_active_section === 'stocks') {
          build_section('stocks');
          start_section_timer('stocks');
        }
        item.querySelector('.watchlist-search__item-action').textContent = t('search.added');
      });
      list.appendChild(item);
    });
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  input.addEventListener('input', () => {
    const q = input.value.trim();
    if (timer) clearTimeout(timer);
    if (q.length < SEARCH_MIN_LEN) {
      close_results();
      return;
    }
    timer = setTimeout(async () => {
      const myReqId = ++activeRequestId;
      // 사용자 피드백 — fetch 동안 "검색 중…" 표시 (네트워크 지연 체감 감소)
      // User feedback — show "Searching…" during fetch (reduces perceived latency)
      list.innerHTML = `<li class="watchlist-search__empty">${escape_html(t('search.loading'))}</li>`;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      try {
        const resp = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        if (myReqId !== activeRequestId) return;
        // 서버가 upstream 실패 시 200 + error payload — 검색 실패 처리
        // Server returns 200 + error payload on upstream failure
        if (data && data.error) throw new Error(`upstream: ${data.error}`);
        render_results(data.results);
      } catch (err) {
        if (myReqId !== activeRequestId) return;
        console.error('[market-point] 검색 실패', err);
        list.innerHTML = `<li class="watchlist-search__empty">${escape_html(t('search.failed'))}</li>`;
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
      }
    }, SEARCH_DEBOUNCE_MS);
  });

  // 입력란 밖 클릭 시 dropdown 닫기
  // Close dropdown when clicking outside the search area
  document.addEventListener('click', (ev) => {
    if (!input.parentElement.contains(ev.target)) close_results();
  });

  // ArrowDown/Up/Enter/Escape 키보드 네비
  // Keyboard nav — ArrowDown/Up/Enter/Escape
  input.addEventListener('keydown', (ev) => {
    const items = Array.from(list.querySelectorAll('.watchlist-search__item'));
    if (ev.key === 'Escape') {
      close_results();
      return;
    }
    if (items.length === 0) return;
    const currentIdx = items.findIndex((el) => el.classList.contains('watchlist-search__item--active'));
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      const next = (currentIdx + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle('watchlist-search__item--active', i === next));
      items[next].scrollIntoView({ block: 'nearest' });
      if (items[next].id) input.setAttribute('aria-activedescendant', items[next].id);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      const prev = currentIdx <= 0 ? items.length - 1 : currentIdx - 1;
      items.forEach((el, i) => el.classList.toggle('watchlist-search__item--active', i === prev));
      items[prev].scrollIntoView({ block: 'nearest' });
      if (items[prev].id) input.setAttribute('aria-activedescendant', items[prev].id);
    } else if (ev.key === 'Enter') {
      if (currentIdx >= 0) {
        ev.preventDefault();
        items[currentIdx].click();
      }
    }
  });
}

// 모달에 표시 중인 source card 의 OHLC+volume 을 CSV Blob 으로 변환해 다운로드
// Convert the currently-modal source card's OHLC+volume data into a CSV Blob and trigger download
function download_modal_csv() {
  if (!modal_source_card) {
    alert(t('modal.downloadNoData'));
    return;
  }
  const card = modal_source_card;
  const ohlc = card.ohlcData || [];
  const volume = card.volumeData || [];
  if (!ohlc.length) {
    alert(t('modal.downloadNoData'));
    return;
  }
  // volumeData 와 ohlcData 는 동일한 timestamp 인덱스를 공유 — 빠른 lookup 을 위해 map 화
  // volumeData and ohlcData share the same timestamp keys — index them for O(1) lookup
  const volByTime = new Map();
  for (const v of volume) {
    if (v && v.time != null) volByTime.set(v.time, v);
  }
  const header = ['time_iso', 'time_unix', 'open', 'high', 'low', 'close', 'volume'];
  const rows = [header.join(',')];
  for (const bar of ohlc) {
    const v = volByTime.get(bar.time);
    // _raw 는 IQR cap 적용 전의 원본 거래량 — CSV 에는 원본 값을 기록
    // _raw is the pre-IQR-cap original volume — write the original to CSV
    const rawVolume = v ? (v._raw != null ? v._raw : v.value) : '';
    const iso = new Date(bar.time * 1000).toISOString();
    rows.push([
      escape_csv_cell(iso),
      escape_csv_cell(bar.time),
      escape_csv_cell(bar.open),
      escape_csv_cell(bar.high),
      escape_csv_cell(bar.low),
      escape_csv_cell(bar.close),
      escape_csv_cell(rawVolume)
    ].join(','));
  }
  // Excel 의 UTF-8 인식을 위해 BOM 추가
  // Prepend BOM so Excel detects UTF-8 correctly
  const csv = '﻿' + rows.join('\r\n') + '\r\n';
  const safeSymbol = String(card.spec.symbol || 'data').replace(/[^A-Za-z0-9._-]/g, '_');
  const interval = card.interval || active_interval || 'tf';
  const today = new Date().toISOString().slice(0, 10);
  const filename = `${safeSymbol}_${interval}_${today}.csv`;
  try {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // revoke 는 click 즉시 호출하면 브라우저별로 다운로드가 깨질 수 있어 약간 지연
    // Slight delay before revoke — some browsers cancel the download if revoked too eagerly
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.error('[market-point] CSV 다운로드 실패', err);
    alert(t('modal.downloadNoData'));
  }
}

function initialize_chart_modal() {
  const modal = document.getElementById('chart-modal');
  if (!modal) return;
  const backdrop = modal.querySelector('.chart-modal__backdrop');
  const closeBtn = modal.querySelector('.chart-modal__close');
  const downloadBtn = modal.querySelector('#chart-modal-download');
  if (backdrop) backdrop.addEventListener('click', close_chart_modal);
  if (closeBtn) closeBtn.addEventListener('click', close_chart_modal);
  if (downloadBtn) downloadBtn.addEventListener('click', download_modal_csv);
  const compareSelect = modal.querySelector('#chart-modal-compare-select');
  if (compareSelect) {
    compareSelect.addEventListener('change', async (ev) => {
      const sym = ev.target.value;
      if (!sym) {
        clear_compare_mode();
        return;
      }
      compareSelect.setAttribute('data-empty', 'false');
      modal_compare_symbol = sym;
      try {
        const { data } = await fetch_compare_data(sym);
        // 사용자가 fetch 중 다른 심볼로 바꿨으면 결과 폐기
        // Drop the result if the user switched symbol mid-fetch
        if (modal_compare_symbol !== sym) return;
        modal_compare_data = { data, title: sym };
        sync_modal_with_source();
      } catch (err) {
        console.error('[market-point] compare fetch 실패', err);
        clear_compare_mode();
      }
    });
  }
}

// Re-apply current CHART_THEME to every built chart (layout + grid + series).
// Modal is treated like an extra "card" so it follows theme changes too.
// 모든 빌드된 차트(카드 + 모달)에 현재 CHART_THEME 재적용
// 테마 변경 시 차트에 적용할 공통 옵션 (카드/모달/비교 차트가 동일하게 공유)
// Shared chart options applied on theme change (cards/modal/compare chart use the same set)
function theme_chart_options() {
  return {
    layout: { background: { color: CHART_THEME.background }, textColor: CHART_THEME.text },
    grid: { vertLines: { color: CHART_THEME.grid }, horzLines: { color: CHART_THEME.grid } },
    rightPriceScale: { borderColor: CHART_THEME.border },
    timeScale: { borderColor: CHART_THEME.border }
  };
}

function apply_theme_to_all_charts() {
  // C4 비교 탭의 정규화 차트도 테마 동기화 (카드가 아니므로 별도 처리)
  // Sync the C4 compare tab's normalized chart too (not a card, handled separately)
  if (compare_chart) {
    try {
      compare_chart.applyOptions(theme_chart_options());
    } catch (_) {}
  }
  if (modal_chart) {
    try {
      modal_chart.applyOptions(theme_chart_options());
      sync_modal_with_source();
      // modal_chart 가 닫혔거나 series 가 제거된 상태일 수 있음 — 테마 전환은 best-effort
      // modal_chart may have been closed or series removed — theme switch is best-effort
    } catch (_) {}
  }
  SECTION_CARDS.forEach((cards) => {
    cards.forEach((card) => {
      if (!card.chart) return;
      try {
        card.chart.applyOptions(theme_chart_options());
      } catch (err) {
        console.error(`[market-point] applyOptions 실패 (${card.spec.symbol})`, err);
      }
      // Recompute trend color and update main series with new palette
      // 새 팔레트로 추세 색상 재계산 + 메인 시리즈 갱신
      const trend = determine_trend_color(card, card.lastMeta);
      card.trendColor = trend;
      apply_trend_color(card.series, active_chart_type, trend);
      // For candle series the up/down/wick/border colors must be reset explicitly
      // bar series 는 border/wick 옵션이 없어 upColor/downColor 만 재설정
      // candle: reset up/down + border + wick. bar: only up/down (no border/wick)
      if (active_chart_type === 'candle') {
        try {
          card.series.applyOptions({
            upColor: CHART_THEME.up,
            downColor: CHART_THEME.down,
            borderUpColor: CHART_THEME.up,
            borderDownColor: CHART_THEME.down,
            wickUpColor: CHART_THEME.up,
            wickDownColor: CHART_THEME.down
          });
        } catch (_) {
          // Series may have been removed; ignore
          // 시리즈가 제거됐을 수 있음, 무시
        }
      } else if (active_chart_type === 'bar') {
        try {
          card.series.applyOptions({
            upColor: CHART_THEME.up,
            downColor: CHART_THEME.down
          });
        } catch (_) {
          // Series may have been removed; ignore
        }
      }
      // Re-color cached volume bars based on the new up/down hues
      // 새 up/down 색상으로 캐시된 거래량 바 색상 재적용
      if (card.volumeSeries && card.volumeData && card.volumeData.length && card.ohlcData) {
        const recolored = card.volumeData.map((point, i) => {
          const ohlc = card.ohlcData[i];
          const isUp = ohlc ? ohlc.close >= ohlc.open : true;
          return {
            time: point.time,
            value: point.value,
            color: isUp ? CHART_THEME.volumeUp : CHART_THEME.volumeDown,
            _raw: point._raw
          };
        });
        card.volumeData = recolored;
        // recolor 는 같은 time 키지만 새 객체 참조 — Map 캐시도 동기화 필요
        // Recolor reuses the same time keys but new object refs — sync the Map cache
        rebuild_card_time_index(card);
        try {
          card.volumeSeries.setData(recolored);
          // volumeSeries 가 chart 에서 이미 제거됐을 수 있음 — 테마 적용은 best-effort
          // volumeSeries may have been removed from the chart — theme recolor is best-effort
        } catch (_) {}
      }
    });
  });
}

// Switch between light and dark theme
// 라이트/다크 테마 전환
function set_theme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem('mp-theme', next);
  } catch (_) {
    // localStorage 사용 불가 환경에서는 메모리에만 적용
    // Without localStorage the change is in-memory only
  }
  refresh_chart_theme();
  apply_theme_to_all_charts();
}

function initialize_theme_toggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    set_theme(current === 'light' ? 'dark' : 'light');
  });
}

function initialize_chart_types() {
  // 마크업의 active 옵션을 기준으로 active_chart_type 초기화
  // Seed active_chart_type from the markup-active option
  const initActive = document.querySelector('#chart-type-menu .dropdown__option--active');
  if (initActive) {
    active_chart_type = initActive.dataset.chartType || active_chart_type;
  }
  setup_dropdown({
    triggerId: 'chart-type-trigger',
    menuId: 'chart-type-menu',
    labelId: 'chart-type-label',
    onPick: (opt) => change_chart_type(opt.dataset.chartType)
  });
}

// ─── Custom dropdown helper (used by timeframe / chart-type / poll) ─────
// WAI-ARIA listbox 패턴 — 키보드/마우스/바깥 클릭 모두 처리하는 공용 헬퍼
// Reusable listbox-pattern dropdown helper covering keyboard + mouse + outside click
function setup_dropdown(config) {
  const trigger = document.getElementById(config.triggerId);
  const menu = document.getElementById(config.menuId);
  if (!trigger || !menu) return;
  const labelEl = config.labelId ? document.getElementById(config.labelId) : null;
  const options = Array.from(menu.querySelectorAll('.dropdown__option'));
  if (!options.length) return;
  // 옵션에 안정 id 부여 — trigger 의 aria-activedescendant 가 가리킬 대상
  // Assign stable ids so trigger's aria-activedescendant can point to the focused option
  options.forEach((opt, idx) => {
    if (!opt.id) opt.id = `${config.menuId}-opt-${idx}`;
  });

  // 선택된 옵션의 텍스트/i18n 키를 trigger 라벨에 동기화
  // Mirror an option's text + i18n key into the trigger label
  function sync_label(opt) {
    if (!labelEl || !opt) return;
    const key = opt.getAttribute('data-i18n');
    if (key) labelEl.setAttribute('data-i18n', key);
    else labelEl.removeAttribute('data-i18n');
    labelEl.textContent = opt.textContent.trim();
  }

  // 초기 라벨 — 마크업의 active 옵션 (또는 첫 옵션) 으로 시드
  // Seed the initial label from the markup-active option (fallback: first)
  sync_label(menu.querySelector('.dropdown__option--active') || options[0]);

  let focused_index = -1;
  function open_menu() {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    focused_index = options.findIndex((o) => o.classList.contains('dropdown__option--active'));
    if (focused_index < 0) focused_index = 0;
    set_focused(focused_index);
    menu.focus();
  }
  function close_menu() {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    options.forEach((o) => o.classList.remove('dropdown__option--focused'));
  }
  function set_focused(idx) {
    options.forEach((o, i) => o.classList.toggle('dropdown__option--focused', i === idx));
    focused_index = idx;
    // 스크린리더에 현재 포커스된 옵션 알림 (WAI-ARIA listbox 패턴)
    // Surface the focused option to assistive tech (WAI-ARIA listbox pattern)
    const focusedOpt = options[idx];
    if (focusedOpt && focusedOpt.id) {
      trigger.setAttribute('aria-activedescendant', focusedOpt.id);
    }
  }
  function pick(idx) {
    const opt = options[idx];
    if (!opt) return;
    close_menu();
    trigger.focus();
    sync_label(opt);
    if (typeof config.onPick === 'function') config.onPick(opt);
  }

  trigger.addEventListener('click', () => {
    if (menu.hidden) open_menu();
    else close_menu();
  });
  trigger.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open_menu();
    }
  });
  options.forEach((opt, idx) => {
    opt.addEventListener('mouseenter', () => set_focused(idx));
    opt.addEventListener('click', () => pick(idx));
  });
  menu.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close_menu();
      trigger.focus();
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      set_focused((focused_index + 1) % options.length);
      return;
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      set_focused((focused_index - 1 + options.length) % options.length);
      return;
    }
    if (ev.key === 'Home') {
      ev.preventDefault();
      set_focused(0);
      return;
    }
    if (ev.key === 'End') {
      ev.preventDefault();
      set_focused(options.length - 1);
      return;
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      pick(focused_index);
    }
  });

  // 바깥 클릭 시 자동 닫기
  // Outside click closes the menu
  document.addEventListener('click', (ev) => {
    if (menu.hidden) return;
    if (trigger.contains(ev.target) || menu.contains(ev.target)) return;
    close_menu();
  });
}

function initialize_timeframes() {
  // 마크업의 active 옵션을 기준으로 active_interval/range 초기화
  // Seed active_interval/range from the markup-active option before helper wires events
  const initActive = document.querySelector('#timeframe-menu .dropdown__option--active');
  if (initActive) {
    active_interval = initActive.dataset.interval || active_interval;
    active_range = initActive.dataset.range || active_range;
  }
  setup_dropdown({
    triggerId: 'timeframe-trigger',
    menuId: 'timeframe-menu',
    labelId: 'timeframe-label',
    onPick: (opt) => change_timeframe(opt.dataset.interval, opt.dataset.range)
  });
  update_intraday_only_buttons();
}

// VWAP 같은 intraday 전용 지표 버튼을 timeframe 에 따라 보이기/숨기기
// Show/hide intraday-only indicator buttons (VWAP) based on current timeframe
function update_intraday_only_buttons() {
  const isIntraday = INTRADAY_INTERVALS.has(active_interval);
  document.querySelectorAll('.indicator-btn--intraday-only').forEach((btn) => {
    btn.hidden = !isIntraday;
  });
}

// ─── A11 모바일 터치 제스처 — 스와이프로 timeframe 전환 ──────
// 좌우 swipe → 인접 timeframe 옵션으로 이동. 차트 body / input / dropdown 위 swipe 는 무시
// Mobile swipe gesture — left/right swipe shifts to neighbouring timeframe option.
// Swipes inside chart bodies, inputs, or dropdowns are ignored (LWC pans / default input behaviour).

// 가로 스와이프 최소 거리 (px) — 우연한 탭/드래그 구분
// Min horizontal distance to count as a swipe (px)
const SWIPE_MIN_DISTANCE_PX = 60;
// 세로 이동이 가로의 60% 초과면 swipe 아닌 scroll 로 간주
// If vertical distance exceeds 60% of horizontal, treat as scroll (not swipe)
const SWIPE_AXIS_RATIO = 0.6;
// 600ms 초과 시 제스처 아님 (느린 드래그는 무시)
// Anything slower than 600ms is not a flick gesture
const SWIPE_MAX_DURATION_MS = 600;
// 스와이프 직후 timeframe 변경 안내 toast 표시 시간 (짧게)
// Brief toast confirming the new timeframe after a swipe
const SWIPE_TOAST_MS = 1500;

function shift_timeframe(direction) {
  const options = Array.from(document.querySelectorAll('#timeframe-menu .dropdown__option'));
  if (options.length === 0) return false;
  const currentIdx = options.findIndex((opt) => opt.classList.contains('dropdown__option--active'));
  if (currentIdx < 0) return false;
  const nextIdx = currentIdx + direction;
  if (nextIdx < 0 || nextIdx >= options.length) return false;
  const next = options[nextIdx];
  change_timeframe(next.dataset.interval, next.dataset.range);
  // 사용자 피드백 — 어떤 timeframe 으로 전환됐는지 toast
  // Feedback toast — surface the new timeframe label
  show_toast(next.textContent.trim(), 'info', SWIPE_TOAST_MS);
  return true;
}

function initialize_swipe_timeframe() {
  if (typeof document === 'undefined') return;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let active = false;

  document.addEventListener('touchstart', (ev) => {
    if (!ev.touches || ev.touches.length !== 1) { active = false; return; }
    const t = ev.target;
    // 차트 본문 / 입력류 / dropdown 메뉴 / 모달 / 검색 결과 위에서는 swipe 비활성
    // Disable swipe on chart body, inputs, dropdown menus, modal, search results
    if (t && t.closest && (
      t.closest('.chart-card__body') ||
      t.closest('input, select, textarea, .dropdown__menu, .chart-modal, .watchlist-search__results')
    )) {
      active = false;
      return;
    }
    startX = ev.touches[0].clientX;
    startY = ev.touches[0].clientY;
    startTime = Date.now();
    active = true;
  }, { passive: true });

  document.addEventListener('touchend', (ev) => {
    if (!active) return;
    active = false;
    if (!ev.changedTouches || ev.changedTouches.length === 0) return;
    const t = ev.changedTouches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    const dt = Date.now() - startTime;
    if (dt > SWIPE_MAX_DURATION_MS) return;
    if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX) return;
    if (Math.abs(dy) > Math.abs(dx) * SWIPE_AXIS_RATIO) return;
    // 오른쪽 swipe (dx > 0) → 짧은 timeframe (이전 옵션)
    // 왼쪽 swipe (dx < 0) → 긴 timeframe (다음 옵션)
    // Right swipe → previous (shorter) option, Left swipe → next (longer) option
    shift_timeframe(dx > 0 ? -1 : 1);
  }, { passive: true });
}

// ─── Custom hover tooltip (R2) ─────────────────────────────
// data-tip-key="..." 가 부여된 요소들에 호버/포커스 시 다국어 설명을 표시
// Show an i18n hover/focus tooltip for elements carrying data-tip-key
let _tooltip_bubble_el = null;
function get_tooltip_bubble() {
  if (_tooltip_bubble_el) return _tooltip_bubble_el;
  const el = document.createElement('div');
  el.className = 'tooltip-bubble';
  el.setAttribute('role', 'tooltip');
  el.hidden = true;
  document.body.appendChild(el);
  _tooltip_bubble_el = el;
  return el;
}

function show_hover_tooltip(target) {
  const key = target && target.getAttribute && target.getAttribute('data-tip-key');
  if (!key) return;
  const bubble = get_tooltip_bubble();
  bubble.textContent = t(key);
  // 대상 아래쪽 가운데 정렬 — 화면 우측 벗어나면 좌측으로 밀음
  // Anchor below the target, centred; flip leftward if it overflows the viewport
  bubble.hidden = false;
  const rect = target.getBoundingClientRect();
  const bubbleRect = bubble.getBoundingClientRect();
  let left = rect.left + (rect.width / 2) - (bubbleRect.width / 2);
  const margin = 8;
  left = Math.max(margin, Math.min(left, window.innerWidth - bubbleRect.width - margin));
  // 뷰포트 하단 벗어나면 위로 뒤집기 — 대상 위쪽에 배치
  // If the bubble overflows the viewport bottom, flip above the target
  const below = rect.bottom + 6;
  const above = rect.top - bubbleRect.height - 6;
  const top = (below + bubbleRect.height > window.innerHeight && above >= margin) ? above : below;
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
}

function hide_hover_tooltip() {
  if (_tooltip_bubble_el) _tooltip_bubble_el.hidden = true;
}

function initialize_hover_tooltips() {
  // data-tip-key 가 있는 모든 요소에 hover/focus 핸들러 부착
  // Attach hover/focus handlers to every element carrying data-tip-key
  const targets = document.querySelectorAll('[data-tip-key]');
  targets.forEach((el) => {
    el.addEventListener('mouseenter', () => show_hover_tooltip(el));
    el.addEventListener('mouseleave', hide_hover_tooltip);
    el.addEventListener('focus', () => show_hover_tooltip(el));
    el.addEventListener('blur', hide_hover_tooltip);
  });
  // 스크롤 발생 시 버블 숨김 (잘못된 좌표 방지)
  // Hide the bubble on scroll to avoid stale positioning
  window.addEventListener('scroll', hide_hover_tooltip, { passive: true });
}

// 차트 호버 동기화 토글 — localStorage 영속화
// Crosshair sync toggle, persisted in localStorage
function initialize_crosshair_sync_toggle() {
  const btn = document.getElementById('crosshair-sync-toggle');
  if (!btn) return;
  // 초기 상태 반영 — role="switch" 이므로 aria-checked 사용
  // Reflect initial state via aria-checked (role="switch")
  btn.setAttribute('aria-checked', crosshair_sync_enabled ? 'true' : 'false');
  btn.addEventListener('click', () => {
    crosshair_sync_enabled = !crosshair_sync_enabled;
    btn.setAttribute('aria-checked', crosshair_sync_enabled ? 'true' : 'false');
    try {
      localStorage.setItem(CROSSHAIR_SYNC_KEY, crosshair_sync_enabled ? 'on' : 'off');
    } catch (_) {
      // localStorage 접근 실패는 무시 — 메모리 상태만 유지
    }
    // 끄면 현재 떠있는 다른 카드/모달의 crosshair 즉시 정리
    // When turning off, clear any lingering crosshair on other charts immediately
    if (!crosshair_sync_enabled) {
      SECTION_CARDS.forEach((cards) => {
        cards.forEach((c) => {
          if (c.chart && typeof c.chart.clearCrosshairPosition === 'function') {
            try { c.chart.clearCrosshairPosition(); } catch (_) {}
          }
        });
      });
      if (modal_chart && typeof modal_chart.clearCrosshairPosition === 'function') {
        try { modal_chart.clearCrosshairPosition(); } catch (_) {}
      }
    }
  });
}

// EXCLUSIVE_INDICATOR_GROUPS 헬퍼 — 새 indicator 활성화 직전에 같은 그룹의 다른 활성을 끔
// Disables other active indicators in the same exclusive group (called right before activating a new one)
function disable_conflicting_indicators(newKey) {
  for (const group of EXCLUSIVE_INDICATOR_GROUPS) {
    if (!group.includes(newKey)) continue;
    group.forEach((k) => {
      if (k !== newKey && active_indicators.has(k)) {
        active_indicators.delete(k);
        // 다른 indicator-btn 의 UI 도 동기화
        // Sync the conflicting button's UI as well
        const otherBtn = document.querySelector(`.indicator-btn[data-indicator="${k}"]`);
        if (otherBtn) {
          otherBtn.classList.remove('indicator-btn--active');
          otherBtn.setAttribute('aria-pressed', 'false');
        }
        try { show_toast(t('indicator.exclusive')); } catch (_) {}
      }
    });
  }
}

// 이동평균선 토글 버튼들 — 클릭으로 on/off + 색상 도트로 시각 매핑
// MA toggle buttons: click to enable/disable; a color dot maps each to its series
function initialize_indicator_toggles() {
  const buttons = document.querySelectorAll('.indicator-btn[data-indicator]');
  if (!buttons.length) return;
  buttons.forEach((btn) => {
    const key = btn.dataset.indicator;
    const def = INDICATORS[key];
    if (def) {
      btn.style.setProperty('--indicator-dot', def.color);
    }
    const isOn = active_indicators.has(key);
    btn.classList.toggle('indicator-btn--active', isOn);
    btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    btn.addEventListener('click', () => {
      if (active_indicators.has(key)) {
        active_indicators.delete(key);
      } else {
        // 같은 EXCLUSIVE_INDICATOR_GROUPS 안의 다른 활성 indicator 를 자동 OFF + toast 안내
        // Turn off other actives in the same EXCLUSIVE_INDICATOR_GROUPS, with toast feedback
        disable_conflicting_indicators(key);
        active_indicators.add(key);
      }
      const nowOn = active_indicators.has(key);
      btn.classList.toggle('indicator-btn--active', nowOn);
      btn.setAttribute('aria-pressed', nowOn ? 'true' : 'false');
      save_active_indicators();
      reapply_all_indicators();
      write_state_to_url();
    });
  });
}

// Tab navigation
// 탭 네비게이션
function apply_active_tab(target) {
  const tabs = document.querySelectorAll('.tab[data-tab]');
  const sections = document.querySelectorAll('[data-tab-section]');

  tabs.forEach((tab) => {
    const isActive = tab.dataset.tab === target;
    tab.classList.toggle('tab--active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  sections.forEach((section) => {
    section.hidden = section.dataset.tabSection !== target;
  });

  // 홈(비주얼)에서는 차트 컨트롤(2차 툴바)이 무의미 → body.is-home 으로 CSS 가 숨김 + 스크롤 히어로 활성
  // On home (visual) the chart controls (secondary toolbar) are irrelevant → body.is-home lets CSS hide them + enable the scroll hero
  document.body.classList.toggle('is-home', target === HOME_SECTION);

  // 비교 탭을 벗어나면 보유 중인 차트 자원 해제 (메모리 잔존 방지)
  // Leaving the compare tab: release its retained chart resources (prevents the leak)
  if (target !== 'compare' && compare_chart) teardown_compare();
  // 비주얼 탭을 벗어나면 Three.js 씬 자원 해제 (rAF/GL 잔존 방지)
  // Leaving the visual tab: release the Three.js scene (prevents rAF/GL retention)
  if (target !== 'visual' && helios_handle) teardown_visual();

  build_section(target);
  // 활성 섹션 갱신 + 비활성 섹션 타이머 정지
  // Mark new active section + freeze timers for the rest
  current_active_section = target;
  restart_all_timers();
  // URL 동기화 (A7)
  // Sync URL with the new tab state
  write_state_to_url();
}

// When the browser tab regains focus, refresh the visible section immediately
// so the user sees fresh data without waiting for the next interval tick.
// 브라우저 탭이 다시 포커스를 받을 때 활성 섹션을 즉시 한 번 갱신
function initialize_visibility_handler() {
  if (typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', () => {
    restart_all_timers();
    if (!document.hidden && current_active_section) {
      const cards = SECTION_CARDS.get(current_active_section);
      if (cards) cards.forEach((c) => load_card(c, c.spec, false));
    }
  });
}

function initialize_tabs() {
  const tabs = Array.from(document.querySelectorAll('.tab[data-tab]'));
  if (!tabs.length) return;

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => {
      apply_active_tab(tab.dataset.tab);
    });
    // 키보드 네비게이션 (좌/우/Home/End) — WAI-ARIA tab pattern
    // Keyboard navigation per WAI-ARIA tab pattern
    tab.addEventListener('keydown', (ev) => {
      let nextIdx = -1;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') nextIdx = (idx + 1) % tabs.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (ev.key === 'Home') nextIdx = 0;
      else if (ev.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx < 0) return;
      ev.preventDefault();
      const nextTab = tabs[nextIdx];
      nextTab.focus();
      apply_active_tab(nextTab.dataset.tab);
    });
  });

  // 기본 진입은 홈(비주얼). URL ?tab= 으로 시장 탭을 지정했으면 apply_state_to_dom 이 그 탭에 aria-selected 를 달아둠.
  // Default entry is home (visual). If ?tab= selected a market tab, apply_state_to_dom already set its aria-selected.
  const initial = document.querySelector('.tab[aria-selected="true"]');
  const initialName = initial ? initial.dataset.tab : HOME_SECTION;
  apply_active_tab(initialName);
}

// 헤더 로고 클릭 → 홈(비주얼) 메인 화면으로 이동. 키보드(Enter/Space)도 지원.
// Header logo click → go to the home (visual) main screen. Keyboard (Enter/Space) supported too.
function initialize_home_link() {
  const link = document.getElementById('home-link');
  if (!link) return;
  const go_home = () => apply_active_tab(HOME_SECTION);
  link.addEventListener('click', go_home);
  link.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      go_home();
    }
  });
}

// ─── Density toggle (A12) ────────────────────────────────────────────────────
// compact / comfortable 두 모드 — localStorage 영속화, CSS data-density 속성으로 분기
// Two density modes: compact / comfortable. Persisted in localStorage, branched via CSS data-density.

const DENSITY_KEY = 'mp-density';

// localStorage 에서 현재 밀집도 로드 (기본값: comfortable)
// Load current density from localStorage (default: comfortable)
function load_density() {
  try {
    const v = localStorage.getItem(DENSITY_KEY);
    return v === 'compact' ? 'compact' : 'comfortable';
  } catch (_) {
    return 'comfortable';
  }
}

// 밀집도 값을 localStorage 에 저장
// Persist density value to localStorage
function save_density(d) {
  try {
    localStorage.setItem(DENSITY_KEY, d);
  } catch (err) {
    console.warn('[density] localStorage 저장 실패 / Failed to save density:', err);
  }
}

// 밀집도를 DOM 에 적용하고 버튼 상태 갱신 + 차트 resize 트리거
// Apply density to DOM, update button aria-pressed, and trigger chart resize
function set_density(d) {
  const next = d === 'compact' ? 'compact' : 'comfortable';
  document.documentElement.setAttribute('data-density', next);
  save_density(next);
  const btn = document.getElementById('density-toggle');
  if (btn) btn.setAttribute('aria-pressed', next === 'compact' ? 'true' : 'false');
  // 컨테이너 크기 변화를 차트가 인식하도록 resize 트리거
  // Trigger chart resize so LWC charts re-fit to the new container dimensions
  SECTION_CARDS.forEach((cards) => {
    cards.forEach((c) => {
      if (c.chart && c.bodyEl) {
        requestAnimationFrame(() => {
          try {
            c.chart.resize(c.bodyEl.clientWidth, c.bodyEl.clientHeight);
          } catch (err) {
            console.warn('[density] chart resize 실패 / chart resize failed:', err);
          }
        });
      }
    });
  });
}

// density-toggle 버튼 초기화 — 저장된 상태 복원 후 클릭 리스너 등록
// Initialize density toggle: restore saved state then wire click listener
// ─── 차트 색상 스킴 (한국식 ↔ 미국식) ──────────────────
// us (기본): up=녹색, down=빨강 / kr: up=빨강, down=파랑
// 색상은 styles.css 의 [data-color-scheme='kr'] 셀렉터에서 CSS 변수로 정의
// us (default): up=green, down=red / kr: up=red, down=blue
// Colors come from CSS via [data-color-scheme='kr'] — JS only flips the attribute
const COLOR_SCHEME_KEY = 'mp-color-scheme';

function load_color_scheme() {
  // 기본값 'kr' — 한국 사용자 위주 프로젝트, 미국식 원하면 명시적으로 'us' 저장
  // Default 'kr' — primarily Korean users; explicit 'us' opt-out is saved when toggled
  try {
    const v = localStorage.getItem(COLOR_SCHEME_KEY);
    return v === 'us' ? 'us' : 'kr';
  } catch (_) {
    return 'kr';
  }
}

function set_color_scheme(scheme) {
  const next = scheme === 'kr' ? 'kr' : 'us';
  document.documentElement.setAttribute('data-color-scheme', next);
  try { localStorage.setItem(COLOR_SCHEME_KEY, next); } catch (_) {
    // localStorage 사용 불가 환경에서는 메모리에만 적용
    // Without localStorage the change is in-memory only
  }
  // CSS 변수가 바뀌었으니 CHART_THEME 갱신 + 모든 차트 색상 재적용
  // CSS vars changed — refresh CHART_THEME and recolor every chart
  refresh_chart_theme();
  apply_theme_to_all_charts();
}

function initialize_color_scheme_toggle() {
  const btn = document.getElementById('color-scheme-toggle');
  if (!btn) return;
  const initial = load_color_scheme();
  document.documentElement.setAttribute('data-color-scheme', initial);
  btn.setAttribute('aria-checked', initial === 'kr' ? 'true' : 'false');
  btn.addEventListener('click', () => {
    const cur = load_color_scheme();
    const next = cur === 'kr' ? 'us' : 'kr';
    set_color_scheme(next);
    btn.setAttribute('aria-checked', next === 'kr' ? 'true' : 'false');
  });
}

function initialize_density_toggle() {
  const btn = document.getElementById('density-toggle');
  if (!btn) return;
  // 저장된 밀집도 복원
  // Restore saved density on load
  set_density(load_density());
  btn.addEventListener('click', () => {
    const next = load_density() === 'compact' ? 'comfortable' : 'compact';
    set_density(next);
  });
}


// Detect the browser's IANA timezone (e.g. "Asia/Seoul") with a UTC offset fallback
// 브라우저 IANA 타임존 감지 (없으면 UTC offset)
function detect_timezone_label() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Asia/Seoul') return 'KST';
    if (tz === 'Asia/Tokyo') return 'JST';
    if (tz === 'America/New_York') return 'EST/EDT';
    if (tz === 'Europe/London') return 'GMT/BST';
    if (tz) return tz;
  } catch (_) {}
  const min = new Date().getTimezoneOffset();
  const sign = min <= 0 ? '+' : '-';
  const h = Math.floor(Math.abs(min) / 60);
  return `UTC${sign}${h}`;
}

const TZ_LABEL = detect_timezone_label();

// Update the header "last updated X ago" label
// 헤더의 "X초 전 업데이트" 라벨 갱신
function refresh_last_update_label() {
  const el = document.getElementById('last-update-text');
  if (!el) return;
  if (!last_update_ts) {
    el.textContent = `${t('header.waiting')} · ${TZ_LABEL}`;
    return;
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - last_update_ts) / 1000));
  let text;
  if (diffSec < 5) text = t('header.justUpdated');
  else if (diffSec < 60) text = t('header.secondsAgo', { n: diffSec });
  else if (diffSec < 3600) text = t('header.minutesAgo', { n: Math.floor(diffSec / 60) });
  else text = t('header.hoursAgo', { n: Math.floor(diffSec / 3600) });
  el.textContent = `${text} · ${TZ_LABEL}`;
}

// 디버그/테스트용 hook — production 에서는 ?debug=1 일 때만 노출
// e2e 가 SECTION_CARDS 내부 상태 (ohlcData, priceLines) 와 순수 계산 함수를 검사할 수 있게 함
// Test/diagnostic hook — only exposed when URL has ?debug=1.
// Lets e2e inspect SECTION_CARDS internals and call pure compute_* helpers.
if (typeof window !== 'undefined') {
  const debug_enabled = (() => {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch (_) {
      return false;
    }
  })();
  if (debug_enabled) {
    // __mp_debug — `?debug=1` 게이트 안에서만 노출. 그룹별로 묶고, 그룹 내부는 알파벳 정렬.
    // Exposed only behind `?debug=1`. Grouped by concern, alphabetized within each group.
    window.__mp_debug = {
      // ── UI / state hooks (e2e 가 토글/탭/스와이프 회귀 검증 시 사용)
      // UI / state hooks used by e2e regression tests
      get_active_interval: () => active_interval,
      get_card_data: (sectionName) => {
        const cards = SECTION_CARDS.get(sectionName) || [];
        return cards.map((c) => {
          const ohlc = c.ohlcData || [];
          // raw max/min — 데이터 자체의 최대/최소
          let rawHi = -Infinity, rawLo = Infinity;
          for (const b of ohlc) {
            if (b.high != null && b.high > rawHi) rawHi = b.high;
            if (b.low != null && b.low < rawLo) rawLo = b.low;
          }
          // robust — outlier 제외 후 H/L (실제 priceLine/marker 가 사용하는 값)
          const robust = compute_robust_high_low(ohlc, chart_uses_wick());
          return {
            symbol: c.spec && c.spec.symbol,
            ohlcCount: ohlc.length,
            rawHigh: isFinite(rawHi) ? rawHi : null,
            rawLow: isFinite(rawLo) ? rawLo : null,
            rangeHigh: isFinite(robust.hi) ? robust.hi : null,
            rangeLow: isFinite(robust.lo) ? robust.lo : null,
            visibleHigh: isFinite(c.lastVisibleHi) ? c.lastVisibleHi : null,
            visibleLow: isFinite(c.lastVisibleLo) ? c.lastVisibleLo : null,
            priceLineCount: Array.isArray(c.priceLines) ? c.priceLines.length : 0
          };
        });
      },
      set_test_lang: (lang) => { set_lang_internal(lang); },
      shift_timeframe: (direction) => shift_timeframe(direction),
      show_toast: (message, type, ms) => show_toast(message, type, ms),

      // ── 수치 계산 (unit test 가 직접 호출)
      // Numerical computation (called directly by unit tests)
      classify_bar_period: classify_bar_period,
      compute_bollinger: compute_bollinger,
      compute_ema: compute_ema,
      // active state getters — e2e 가 active_interval/range 직접 확인
      // Active state getters — for e2e probing of active_interval/range
      get_active_interval: () => active_interval,
      get_active_range: () => active_range,

      compute_macd: compute_macd,
      compute_robust_high_low: compute_robust_high_low,
      compute_rsi: compute_rsi,
      compute_sma: compute_sma,
      compute_volume_cap: compute_volume_cap,
      compute_vwap: compute_vwap,
      compute_vwma: compute_vwma,
      compute_period_returns: compute_period_returns,
      normalize_series: normalize_series,

      // ── 포맷터 (current_lang 의존, set_test_lang 과 짝)
      // Formatters (depend on current_lang; pair with set_test_lang)
      format_change: format_change,
      format_price: format_price,
      format_tooltip_time: format_tooltip_time,
      format_volume: format_volume,

      // ── XSS / CSV / ReDoS 방어 유틸
      // Escape utilities (XSS / CSV / ReDoS guards)
      escape_csv_cell: escape_csv_cell,
      escape_html: escape_html,
      escape_regex: escape_regex,

      // ── i18n 보간
      // i18n interpolation
      t: t,

      // ── 즐겨찾기 재정렬
      // Watchlist reorder
      reorder_watchlist: reorder_watchlist
    };
  }
}

function bootstrap() {
  // 차트 생성 전에 CSS 변수에서 팔레트 읽기 + 토글 버튼 바인딩
  // Read palette from CSS vars before creating charts; bind theme toggle
  refresh_chart_theme();
  // 언어를 가장 먼저 DOM 에 반영 — initialize_tabs 가 탭 텍스트를 읽기 전에
  // Apply language to DOM first so subsequent initializers see localized text
  apply_lang_to_dom();
  // URL 의 deep-link state 를 마크업에 먼저 반영 — initialize_* 들이 그 상태를 자연스럽게 이어받음
  // Apply URL deep-link state to markup first so initializers pick up the right defaults
  apply_state_to_dom(read_state_from_url());
  initialize_lang_toggle();
  initialize_theme_toggle();
  initialize_density_toggle();
  initialize_color_scheme_toggle();
  initialize_poll_selector();
  initialize_chart_modal();
  initialize_watchlist_search();
  initialize_visibility_handler();
  initialize_chart_types();
  initialize_timeframes();
  initialize_indicator_toggles();
  initialize_crosshair_sync_toggle();
  initialize_hover_tooltips();
  initialize_swipe_timeframe();
  initialize_tabs();
  initialize_home_link();
  refresh_last_update_label();
  // 1초마다 last-update 라벨 갱신 — 글로벌 타이머이지만 ID 보존 (일관성)
  // Global 1-second tick refreshing last-update label; ID stored for consistency
  last_update_timer = setInterval(refresh_last_update_label, 1000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
