// Unit tests for pure functions in widgets.js via window.__mp_debug.
// widgets.js 의 순수 함수들에 대한 unit test (브라우저 환경 의존 없는 로직만 검증).
//
// Run: node test_units.js  (server must be live at 127.0.0.1:5500)
// 실행: node test_units.js  (서버가 127.0.0.1:5500 에 떠있어야 함)
//
// Agent A 의존성: window.__mp_debug 에 아래 8개 함수가 노출되어 있어야 함.
// Agent A dependency: the following 8 functions must be exposed on window.__mp_debug:
//   compute_sma, compute_ema, compute_vwma, compute_bollinger,
//   compute_robust_high_low, normalize_series, compute_volume_cap,
//   classify_bar_period

// 공통 헬퍼 — _test/_helpers.js 에서 with_browser / check / results / wait_for_debug 제공
// Shared helpers — _test/_helpers.js provides with_browser, check, results, wait_for_debug
const { results, check, with_browser, wait_for_debug } = require('./_helpers');

// ─── compute_sma ──────────────────────────────────────────────
// Simple Moving Average 정확도 및 엣지 케이스 검증
// Verify SMA accuracy and edge cases
async function test_compute_sma(page) {
  await wait_for_debug(page);

  // [1] period=3, 데이터 5개 → 결과 3개 (인덱스 2,3,4)
  // [1] period=3, 5 data points → 3 results (indices 2,3,4)
  const r1 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 1 },
      { time: 2, value: 2 },
      { time: 3, value: 3 },
      { time: 4, value: 4 },
      { time: 5, value: 5 }
    ];
    return window.__mp_debug.compute_sma(d, 3);
  });
  check('sma:result-count-period3-data5', r1.length === 3, `len=${r1.length}`);
  check('sma:first-value-avg-1-2-3', Math.abs(r1[0].value - 2) < 1e-9, `got=${r1[0] && r1[0].value}`);
  check('sma:last-value-avg-3-4-5', Math.abs(r1[2].value - 4) < 1e-9, `got=${r1[2] && r1[2].value}`);

  // [2] 데이터 수 < period → 빈 배열
  // [2] data length < period → empty array
  const r2 = await page.evaluate(() => {
    const d = [{ time: 1, value: 10 }, { time: 2, value: 20 }];
    return window.__mp_debug.compute_sma(d, 3);
  });
  check('sma:empty-when-data-shorter-than-period', r2.length === 0, `len=${r2.length}`);

  // [3] 빈 배열 입력 → 빈 배열
  // [3] empty input → empty array
  const r3 = await page.evaluate(() => window.__mp_debug.compute_sma([], 3));
  check('sma:empty-input-returns-empty', r3.length === 0, `len=${r3.length}`);

  // [4] period=1 → 모든 값 그대로
  // [4] period=1 → each value passes through unchanged
  const r4 = await page.evaluate(() => {
    const d = [{ time: 1, value: 7 }, { time: 2, value: 14 }];
    return window.__mp_debug.compute_sma(d, 1);
  });
  check('sma:period1-returns-all-values', r4.length === 2 && r4[0].value === 7 && r4[1].value === 14, `got=${JSON.stringify(r4)}`);

  // [5] 균등 값 → SMA = 그 값
  // [5] uniform values → SMA equals that value
  const r5 = await page.evaluate(() => {
    const d = Array.from({ length: 5 }, (_, i) => ({ time: i + 1, value: 10 }));
    return window.__mp_debug.compute_sma(d, 3);
  });
  check('sma:uniform-values-equal-value', r5.every((p) => Math.abs(p.value - 10) < 1e-9), `got=${JSON.stringify(r5)}`);

  // [6] time 필드가 결과에 유지됨
  // [6] time field is preserved in output
  const r6 = await page.evaluate(() => {
    const d = [{ time: 100, value: 1 }, { time: 200, value: 2 }, { time: 300, value: 3 }];
    return window.__mp_debug.compute_sma(d, 3);
  });
  check('sma:time-field-preserved', r6.length === 1 && r6[0].time === 300, `got=${r6[0] && r6[0].time}`);
}

// ─── compute_ema ──────────────────────────────────────────────
// Exponential Moving Average — alpha 공식, seed, 안정 수렴 검증
// Verify EMA formula (alpha), seeding, and convergence on stable input
async function test_compute_ema(page) {
  await wait_for_debug(page);

  // [1] 빈 배열 → 빈 배열
  // [1] empty input → empty array
  const r1 = await page.evaluate(() => window.__mp_debug.compute_ema([], 3));
  check('ema:empty-input-returns-empty', r1.length === 0, `len=${r1.length}`);

  // [2] 균등 값 → 모든 EMA = 그 값 (수렴 확인)
  // [2] uniform values → all EMA points equal that value
  const r2 = await page.evaluate(() => {
    const d = Array.from({ length: 10 }, (_, i) => ({ time: i + 1, value: 10 }));
    return window.__mp_debug.compute_ema(d, 3);
  });
  check('ema:uniform-stable-equals-value', r2.length === 10 && r2.every((p) => Math.abs(p.value - 10) < 1e-9), `got=${JSON.stringify(r2.slice(0, 3))}`);

  // [3] 첫 점 seed = raw value (period=3, alpha=0.5)
  // [3] first output is the raw value (seeded from first point)
  const r3 = await page.evaluate(() => {
    const d = [{ time: 1, value: 42 }, { time: 2, value: 0 }];
    return window.__mp_debug.compute_ema(d, 3);
  });
  check('ema:first-point-seeded-as-raw', r3.length >= 1 && r3[0].value === 42, `got=${r3[0] && r3[0].value}`);

  // [4] alpha = 2/(period+1) — period=3 → alpha=0.5
  // [4] alpha = 2/(period+1): period=3 → alpha=0.5, verify second point manually
  const r4 = await page.evaluate(() => {
    // 첫 점 seed=100, 두 번째 값 200 → EMA = 0.5*200 + 0.5*100 = 150
    // first seed=100, second value=200 → EMA = 0.5*200 + 0.5*100 = 150
    const d = [{ time: 1, value: 100 }, { time: 2, value: 200 }];
    return window.__mp_debug.compute_ema(d, 3);
  });
  check('ema:alpha-formula-period3', r4.length === 2 && Math.abs(r4[1].value - 150) < 1e-9, `got=${r4[1] && r4[1].value}`);

  // [5] 데이터 1개 → 결과 1개 (seed 만)
  // [5] single data point → 1 result (only seed)
  const r5 = await page.evaluate(() => window.__mp_debug.compute_ema([{ time: 1, value: 55 }], 10));
  check('ema:single-point-returns-one', r5.length === 1 && r5[0].value === 55, `got=${JSON.stringify(r5)}`);

  // [6] time 필드 유지
  // [6] time fields are preserved
  const r6 = await page.evaluate(() => {
    const d = [{ time: 999, value: 5 }, { time: 1000, value: 5 }];
    return window.__mp_debug.compute_ema(d, 3);
  });
  check('ema:time-field-preserved', r6.length === 2 && r6[0].time === 999 && r6[1].time === 1000, `got=${JSON.stringify(r6)}`);
}

// ─── compute_vwma ─────────────────────────────────────────────
// 거래량 가중 이동평균 — 균등 거래량 시 SMA 와 동일, volume=0 케이스
// Volume-Weighted MA: equals SMA when volumes are equal; handles zero volumes
async function test_compute_vwma(page) {
  await wait_for_debug(page);

  // [1] 모든 volume 동일 → VWMA = SMA 와 같음
  // [1] equal volumes → VWMA equals SMA
  const r1 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: 20 },
      { time: 3, value: 30 }
    ];
    const vol = [
      { time: 1, value: 100, _raw: 100 },
      { time: 2, value: 100, _raw: 100 },
      { time: 3, value: 100, _raw: 100 }
    ];
    const vwma = window.__mp_debug.compute_vwma(d, vol, 3);
    const sma = window.__mp_debug.compute_sma(d, 3);
    return { vwmaVal: vwma[0] && vwma[0].value, smaVal: sma[0] && sma[0].value };
  });
  check('vwma:equal-volumes-matches-sma', Math.abs(r1.vwmaVal - r1.smaVal) < 1e-9, `vwma=${r1.vwmaVal} sma=${r1.smaVal}`);

  // [2] volume 0 봉만 있으면 결과 없음 (denom=0 → skip)
  // [2] all-zero volumes → no output (denom=0 → skipped)
  const r2 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: 20 },
      { time: 3, value: 30 }
    ];
    const vol = [
      { time: 1, value: 0, _raw: 0 },
      { time: 2, value: 0, _raw: 0 },
      { time: 3, value: 0, _raw: 0 }
    ];
    return window.__mp_debug.compute_vwma(d, vol, 3);
  });
  check('vwma:zero-volumes-produces-no-output', r2.length === 0, `len=${r2.length}`);

  // [3] 데이터 수 < period → 빈 배열
  // [3] data shorter than period → empty array
  const r3 = await page.evaluate(() => {
    const d = [{ time: 1, value: 5 }, { time: 2, value: 5 }];
    return window.__mp_debug.compute_vwma(d, [], 3);
  });
  check('vwma:empty-when-data-shorter-than-period', r3.length === 0, `len=${r3.length}`);

  // [4] _raw 필드가 없어도 value 를 거래량으로 사용
  // [4] falls back to .value when ._raw is absent
  const r4 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 100 },
      { time: 2, value: 200 },
      { time: 3, value: 300 }
    ];
    // _raw 없음, value 로만 — 모두 동일하므로 VWMA = SMA
    // no _raw field; uses .value → equal volumes → VWMA = SMA
    const vol = [
      { time: 1, value: 1 },
      { time: 2, value: 1 },
      { time: 3, value: 1 }
    ];
    return window.__mp_debug.compute_vwma(d, vol, 3);
  });
  check('vwma:fallback-to-value-when-no-raw', r4.length === 1 && Math.abs(r4[0].value - 200) < 1e-9, `got=${r4[0] && r4[0].value}`);

  // [5] 거래량 가중 — 마지막 봉의 volume 을 높이면 마지막 가격 쪽으로 편향
  // [5] high volume on last bar biases VWMA toward that bar's price
  const r5 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 100 },
      { time: 2, value: 100 },
      { time: 3, value: 200 }
    ];
    const vol = [
      { time: 1, value: 1, _raw: 1 },
      { time: 2, value: 1, _raw: 1 },
      { time: 3, value: 100, _raw: 100 }
    ];
    // 기대: (100*1 + 100*1 + 200*100) / (1+1+100) ≈ 197.09...
    // expected: (100*1 + 100*1 + 200*100) / 102 ≈ 197.09
    return window.__mp_debug.compute_vwma(d, vol, 3);
  });
  check('vwma:high-volume-bar-biases-result', r5.length === 1 && r5[0].value > 150, `got=${r5[0] && r5[0].value}`);
}

// ─── compute_vwap ─────────────────────────────────────────────
// VWAP — typical price × volume 누적 / 거래일 단위 reset (봉 갭 > 4h)
// VWAP — cumulative typical-price × volume, resets per trading day (bar gap > 4h)
async function test_compute_vwap(page) {
  await wait_for_debug(page);

  // [1] 단일 봉 — VWAP = typical price ((h+l+c)/3)
  // [1] Single bar — VWAP equals the typical price (h+l+c)/3
  const r1 = await page.evaluate(() => {
    const ohlc = [{ time: 60, open: 10, high: 12, low: 8, close: 10 }];
    const vol = [{ time: 60, value: 100, _raw: 100 }];
    return window.__mp_debug.compute_vwap(ohlc, vol);
  });
  check('vwap:single-bar-equals-typical-price', r1.length === 1 && Math.abs(r1[0].value - 10) < 1e-9, `got=${r1[0] && r1[0].value}`);

  // [2] 거래일 경계 감지 — 4h 초과 갭이 있으면 cumulative reset
  // [2] Session boundary — gap > 4h resets cumulative sums
  const r2 = await page.evaluate(() => {
    // 두 봉 사이 5h 갭 (5*3600=18000s) → 두 번째 봉에서 reset → VWAP = typical price 만
    // 5h gap between bars → reset on second bar → VWAP equals the second typical price alone
    const ohlc = [
      { time: 0,     open: 10, high: 10, low: 10, close: 10 },
      { time: 18000, open: 50, high: 60, low: 40, close: 50 }
    ];
    const vol = [
      { time: 0,     value: 100, _raw: 100 },
      { time: 18000, value: 100, _raw: 100 }
    ];
    return window.__mp_debug.compute_vwap(ohlc, vol);
  });
  check('vwap:session-reset-on-4h-gap', r2.length === 2 && Math.abs(r2[1].value - 50) < 1e-9, `got=${r2[1] && r2[1].value}`);

  // [3] volume 0 봉은 출력 없음 (cumV 가 0 인 동안 push 안 함)
  // [3] Zero-volume bars don't emit output (push only when cumV > 0)
  const r3 = await page.evaluate(() => {
    const ohlc = [
      { time: 0,  open: 10, high: 10, low: 10, close: 10 },
      { time: 60, open: 20, high: 20, low: 20, close: 20 }
    ];
    const vol = [
      { time: 0,  value: 0, _raw: 0 },
      { time: 60, value: 0, _raw: 0 }
    ];
    return window.__mp_debug.compute_vwap(ohlc, vol);
  });
  check('vwap:zero-volume-produces-no-output', r3.length === 0, `len=${r3.length}`);

  // [4] 같은 거래일 (gap ≤ 4h) 내에선 누적 — 두 번째 봉 VWAP 가중평균 검증
  // [4] Same session (gap ≤ 4h) — second bar value is the cumulative weighted average
  const r4 = await page.evaluate(() => {
    // 두 봉 간격 60s (4h 이내) → 누적
    // 60s spacing → same session → cumulative
    // bar0: typical=10, vol=100 → cumPV=1000, cumV=100, VWAP=10
    // bar1: typical=20, vol=100 → cumPV=3000, cumV=200, VWAP=15
    const ohlc = [
      { time: 0,  open: 10, high: 10, low: 10, close: 10 },
      { time: 60, open: 20, high: 20, low: 20, close: 20 }
    ];
    const vol = [
      { time: 0,  value: 100, _raw: 100 },
      { time: 60, value: 100, _raw: 100 }
    ];
    return window.__mp_debug.compute_vwap(ohlc, vol);
  });
  check('vwap:intraday-cumulative-average', r4.length === 2 && Math.abs(r4[1].value - 15) < 1e-9, `got=${r4[1] && r4[1].value}`);
}

// ─── compute_bollinger ────────────────────────────────────────
// Bollinger Bands — middle=SMA, upper-middle=lower-middle=k*σ
// Bollinger Bands: middle equals SMA; bands symmetric around it
async function test_compute_bollinger(page) {
  await wait_for_debug(page);

  // [1] 데이터 수 < period → 빈 {upper,middle,lower}
  // [1] data shorter than period → empty result object
  const r1 = await page.evaluate(() => {
    const d = [{ time: 1, value: 1 }, { time: 2, value: 2 }];
    return window.__mp_debug.compute_bollinger(d, 5, 2);
  });
  check('bb:empty-when-data-shorter-than-period', r1.middle.length === 0 && r1.upper.length === 0 && r1.lower.length === 0, `mid=${r1.middle.length}`);

  // [2] 균등 값 → σ=0 이므로 upper=middle=lower
  // [2] uniform values → σ=0 so upper=middle=lower
  const r2 = await page.evaluate(() => {
    const d = Array.from({ length: 5 }, (_, i) => ({ time: i + 1, value: 50 }));
    return window.__mp_debug.compute_bollinger(d, 5, 2);
  });
  check('bb:zero-stddev-upper-equals-middle', r2.upper.length > 0 && Math.abs(r2.upper[0].value - r2.middle[0].value) < 1e-9, `upper=${r2.upper[0] && r2.upper[0].value} mid=${r2.middle[0] && r2.middle[0].value}`);
  check('bb:zero-stddev-lower-equals-middle', r2.lower.length > 0 && Math.abs(r2.lower[0].value - r2.middle[0].value) < 1e-9, `lower=${r2.lower[0] && r2.lower[0].value} mid=${r2.middle[0] && r2.middle[0].value}`);

  // [3] middle = SMA(period) 와 동일
  // [3] middle band equals SMA(period)
  const r3 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: 20 },
      { time: 3, value: 30 }
    ];
    const bb = window.__mp_debug.compute_bollinger(d, 3, 2);
    const sma = window.__mp_debug.compute_sma(d, 3);
    return { bbMid: bb.middle[0] && bb.middle[0].value, smaVal: sma[0] && sma[0].value };
  });
  check('bb:middle-equals-sma', Math.abs(r3.bbMid - r3.smaVal) < 1e-9, `bbMid=${r3.bbMid} smaVal=${r3.smaVal}`);

  // [4] upper-middle 과 middle-lower 는 대칭 (= k*σ)
  // [4] upper-middle equals middle-lower (symmetric bands)
  const r4 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: 20 },
      { time: 3, value: 15 },
      { time: 4, value: 25 },
      { time: 5, value: 5 }
    ];
    const bb = window.__mp_debug.compute_bollinger(d, 5, 2);
    if (!bb.upper.length) return { ok: false };
    const upperDiff = bb.upper[0].value - bb.middle[0].value;
    const lowerDiff = bb.middle[0].value - bb.lower[0].value;
    return { ok: Math.abs(upperDiff - lowerDiff) < 1e-9, upperDiff, lowerDiff };
  });
  check('bb:bands-symmetric-around-middle', r4.ok === true, `upperDiff=${r4.upperDiff} lowerDiff=${r4.lowerDiff}`);

  // [5] stdDev=0 → 사실상 upper=middle=lower (k=0 이므로)
  // [5] stdDev=0 argument → bands collapse to middle
  const r5 = await page.evaluate(() => {
    const d = [{ time: 1, value: 1 }, { time: 2, value: 2 }, { time: 3, value: 3 }];
    const bb = window.__mp_debug.compute_bollinger(d, 3, 0);
    if (!bb.upper.length) return { ok: false };
    return {
      ok: Math.abs(bb.upper[0].value - bb.middle[0].value) < 1e-9 &&
          Math.abs(bb.lower[0].value - bb.middle[0].value) < 1e-9
    };
  });
  check('bb:stddev-arg-0-collapses-bands', r5.ok === true, JSON.stringify(r5));

  // [6] 결과 배열 3개의 길이가 모두 동일
  // [6] upper, middle, lower arrays all have equal length
  const r6 = await page.evaluate(() => {
    const d = Array.from({ length: 10 }, (_, i) => ({ time: i + 1, value: i * 3 }));
    const bb = window.__mp_debug.compute_bollinger(d, 5, 2);
    return { u: bb.upper.length, m: bb.middle.length, l: bb.lower.length };
  });
  check('bb:all-three-arrays-same-length', r6.u === r6.m && r6.m === r6.l, `u=${r6.u} m=${r6.m} l=${r6.l}`);
}

// ─── compute_robust_high_low ──────────────────────────────────
// Tukey IQR outlier 제거 후 H/L 산출 검증
// Verify outlier-filtered H/L via Tukey IQR method
async function test_compute_robust_high_low(page) {
  await wait_for_debug(page);

  // [1] 빈 배열 → {hi:-Infinity, lo:Infinity}
  // [1] empty → sentinel infinities
  // usesWick=false (line/area 차트 기본값) — close 기반 H/L
  // usesWick=false matches the default 'area' chart type — close-based H/L
  const r1 = await page.evaluate(() => window.__mp_debug.compute_robust_high_low([], false));
  check('robust:empty-returns-sentinel', !isFinite(r1.hi) && !isFinite(r1.lo), `hi=${r1.hi} lo=${r1.lo}`);

  // [2] outlier 없는 단순 데이터 → rawHi/rawLo 와 동일
  // [2] no outliers → result equals raw max/min
  const r2 = await page.evaluate(() => {
    const d = [
      { time: 1, close: 100, high: 105, low: 95 },
      { time: 2, close: 110, high: 115, low: 105 },
      { time: 3, close: 105, high: 108, low: 102 },
      { time: 4, close: 108, high: 112, low: 104 }
    ];
    return window.__mp_debug.compute_robust_high_low(d, false);
  });
  // active_chart_type 은 기본적으로 area 계열 → close 사용 → hi=110, lo=100
  // default chart type is area → uses close field → hi=110, lo=100
  check('robust:no-outlier-hi-matches-max-close', r2.hi === 110, `hi=${r2.hi}`);
  check('robust:no-outlier-lo-matches-min-close', r2.lo === 100, `lo=${r2.lo}`);

  // [3] 데이터 3개 미만 (closes < 4) → IQR 건너뛰고 rawHi/rawLo 반환
  // [3] fewer than 4 closes → skip IQR, return raw hi/lo
  const r3 = await page.evaluate(() => {
    const d = [
      { time: 1, close: 50, high: 55, low: 45 },
      { time: 2, close: 60, high: 65, low: 55 },
      { time: 3, close: 70, high: 75, low: 65 }
    ];
    return window.__mp_debug.compute_robust_high_low(d, false);
  });
  check('robust:lt4-closes-returns-raw-hi', isFinite(r3.hi), `hi=${r3.hi}`);
  check('robust:lt4-closes-returns-raw-lo', isFinite(r3.lo), `lo=${r3.lo}`);

  // [4] hiTime/loTime 이 존재하며 입력 time 중 하나임
  // [4] hiTime and loTime are non-null and belong to input times
  const r4 = await page.evaluate(() => {
    const d = [
      { time: 10, close: 100, high: 100, low: 100 },
      { time: 20, close: 200, high: 200, low: 200 },
      { time: 30, close: 150, high: 150, low: 150 },
      { time: 40, close: 120, high: 120, low: 120 }
    ];
    return window.__mp_debug.compute_robust_high_low(d, false);
  });
  const validTimes = [10, 20, 30, 40];
  check('robust:hiTime-in-input-times', validTimes.includes(r4.hiTime), `hiTime=${r4.hiTime}`);
  check('robust:loTime-in-input-times', validTimes.includes(r4.loTime), `loTime=${r4.loTime}`);

  // [5] hi > lo (단순 데이터 4개 이상)
  // [5] hi is strictly greater than lo for normal data
  const r5 = await page.evaluate(() => {
    const d = Array.from({ length: 6 }, (_, i) => ({
      time: i + 1,
      close: 100 + i * 5,
      high: 100 + i * 5 + 3,
      low: 100 + i * 5 - 3
    }));
    return window.__mp_debug.compute_robust_high_low(d, false);
  });
  check('robust:hi-greater-than-lo', r5.hi > r5.lo, `hi=${r5.hi} lo=${r5.lo}`);
}

// ─── normalize_series ─────────────────────────────────────────
// 첫 값 기준 정규화 — 비율 계산 및 엣지 케이스
// Normalization relative to first value; edge cases
async function test_normalize_series(page) {
  await wait_for_debug(page);

  // [1] 빈 배열 → 빈 배열
  // [1] empty input → empty array
  const r1 = await page.evaluate(() => window.__mp_debug.normalize_series([], 100));
  check('normalize:empty-returns-empty', r1.length === 0, `len=${r1.length}`);

  // [2] 첫 값 = base → 모든 출력이 base 배율 유지
  // [2] first value equals base → output series starts at base
  const r2 = await page.evaluate(() => {
    const d = [{ time: 1, value: 100 }, { time: 2, value: 100 }, { time: 3, value: 100 }];
    return window.__mp_debug.normalize_series(d, 100);
  });
  check('normalize:all-same-first-equals-base-all-100', r2.length === 3 && r2.every((p) => Math.abs(p.value - 100) < 1e-9), `got=${JSON.stringify(r2)}`);

  // [3] 첫 값 50, base 100 → 두 번째 값 100 이면 200 으로
  // [3] first=50, base=100: a point with value=100 becomes 200
  const r3 = await page.evaluate(() => {
    const d = [{ time: 1, value: 50 }, { time: 2, value: 100 }];
    return window.__mp_debug.normalize_series(d, 100);
  });
  check('normalize:ratio-scaled-correctly', r3.length === 2 && Math.abs(r3[1].value - 200) < 1e-9, `got=${r3[1] && r3[1].value}`);

  // [4] 첫 값 0 → 빈 배열 반환 (0으로 나누기 방지)
  // [4] first value is 0 → empty array (prevents division by zero)
  const r4 = await page.evaluate(() => {
    const d = [{ time: 1, value: 0 }, { time: 2, value: 50 }];
    return window.__mp_debug.normalize_series(d, 100);
  });
  check('normalize:zero-first-returns-empty', r4.length === 0, `len=${r4.length}`);

  // [5] null 값인 점은 필터됨
  // [5] points with null value are filtered out of output
  const r5 = await page.evaluate(() => {
    const d = [{ time: 1, value: 100 }, { time: 2, value: null }, { time: 3, value: 200 }];
    return window.__mp_debug.normalize_series(d, 100);
  });
  check('normalize:null-values-filtered', r5.length === 2, `len=${r5.length}`);

  // [6] base 파라미터가 출력 스케일에 반영됨 (base=200)
  // [6] base parameter scales the output (base=200)
  const r6 = await page.evaluate(() => {
    const d = [{ time: 1, value: 50 }, { time: 2, value: 100 }];
    return window.__mp_debug.normalize_series(d, 200);
  });
  check('normalize:base-param-scales-output', r6.length === 2 && Math.abs(r6[0].value - 200) < 1e-9 && Math.abs(r6[1].value - 400) < 1e-9, `got=${JSON.stringify(r6)}`);
}

// ─── compute_volume_cap ───────────────────────────────────────
// IQR 기반 cap 임계 계산 — 데이터 부족/충분 케이스
// IQR-based volume cap threshold; insufficient/sufficient data cases
async function test_compute_volume_cap(page) {
  await wait_for_debug(page);

  // [1] 데이터 4개 미만 → Infinity
  // [1] fewer than 4 values → Infinity
  const r1 = await page.evaluate(() => window.__mp_debug.compute_volume_cap([100, 200, 300]));
  check('volcap:lt4-returns-infinity', r1 === Infinity, `got=${r1}`);

  // [2] 빈 배열 → Infinity
  // [2] empty array → Infinity
  const r2 = await page.evaluate(() => window.__mp_debug.compute_volume_cap([]));
  check('volcap:empty-returns-infinity', r2 === Infinity, `got=${r2}`);

  // [3] 균등 값 4개 → cap = max(q3+1.5*iqr, median*10) = median*10 (iqr=0 이므로)
  // [3] equal values → cap = median*10 because iqr=0
  const r3 = await page.evaluate(() => window.__mp_debug.compute_volume_cap([100, 100, 100, 100]));
  // iqr=0 → q3+1.5*iqr = 100, median*10 = 1000 → max = 1000
  check('volcap:equal-values-cap-is-median-times-10', r3 === 1000, `got=${r3}`);

  // [4] 큰 outlier 가 있는 분포에서 cap 이 유한수
  // [4] distribution with large outlier yields finite cap
  const r4 = await page.evaluate(() => {
    const vols = [100, 110, 90, 105, 1000000];
    return window.__mp_debug.compute_volume_cap(vols);
  });
  check('volcap:finite-cap-with-outlier', isFinite(r4), `got=${r4}`);

  // [5] 정상 분포 데이터 → cap = max(q3+1.5*iqr, median*10) 계산 일치
  // [5] known distribution → verify cap equals max(q3+1.5*iqr, median*10)
  const r5 = await page.evaluate(() => {
    // sorted: [10,20,30,40,50,60,70,80] (8개)
    // q(0.25)=sorted[2]=30, q(0.5)=sorted[4]=50, q(0.75)=sorted[6]=70
    // iqr=40, q3+1.5*40=70+60=130, median*10=500 → cap=500
    const vols = [10, 20, 30, 40, 50, 60, 70, 80];
    return window.__mp_debug.compute_volume_cap(vols);
  });
  check('volcap:formula-matches-expected', r5 === 500, `got=${r5}`);
}

// ─── classify_bar_period ──────────────────────────────────────
// Pre/Post/Regular 분류 — tradingPeriods 구조 기반
// Classify bars as PRE, POST, or null (regular) based on tradingPeriods
async function test_classify_bar_period(page) {
  await wait_for_debug(page);

  // tradingPeriods 는 Yahoo 구조: { pre: [[{start, end}]], post: [[{start, end}]] }
  // tradingPeriods follows Yahoo structure: { pre: [[{start, end}]], post: [[{start, end}]] }
  const BASE_PERIODS = {
    pre: [[{ start: 1000, end: 1400 }]],
    post: [[{ start: 1600, end: 2000 }]]
  };

  // [1] pre 범위 내 → 'PRE'
  // [1] time within pre range → 'PRE'
  const r1 = await page.evaluate((periods) => {
    return window.__mp_debug.classify_bar_period(1200, periods);
  }, BASE_PERIODS);
  check('classify:inside-pre-returns-PRE', r1 === 'PRE', `got=${r1}`);

  // [2] post 범위 내 → 'POST'
  // [2] time within post range → 'POST'
  const r2 = await page.evaluate((periods) => {
    return window.__mp_debug.classify_bar_period(1800, periods);
  }, BASE_PERIODS);
  check('classify:inside-post-returns-POST', r2 === 'POST', `got=${r2}`);

  // [3] pre/post 둘 다 밖 → null (regular)
  // [3] time outside both ranges → null (regular hours)
  const r3 = await page.evaluate((periods) => {
    return window.__mp_debug.classify_bar_period(1500, periods);
  }, BASE_PERIODS);
  check('classify:outside-both-ranges-returns-null', r3 === null, `got=${r3}`);

  // [4] tradingPeriods 자체가 null → null
  // [4] tradingPeriods is null → null
  const r4 = await page.evaluate(() => window.__mp_debug.classify_bar_period(1200, null));
  check('classify:null-periods-returns-null', r4 === null, `got=${r4}`);

  // [5] unixSec 이 number 아닌 타입 → null
  // [5] non-number unixSec → null
  const r5 = await page.evaluate((periods) => {
    return window.__mp_debug.classify_bar_period('not-a-number', periods);
  }, BASE_PERIODS);
  check('classify:non-number-time-returns-null', r5 === null, `got=${r5}`);

  // [6] pre 범위의 경계: start 포함, end 미포함 (start <= t < end)
  // [6] boundary: start is inclusive, end is exclusive
  const r6 = await page.evaluate((periods) => {
    const atStart = window.__mp_debug.classify_bar_period(1000, periods);
    const atEnd = window.__mp_debug.classify_bar_period(1400, periods);
    return { atStart, atEnd };
  }, BASE_PERIODS);
  check('classify:start-inclusive', r6.atStart === 'PRE', `atStart=${r6.atStart}`);
  check('classify:end-exclusive', r6.atEnd === null, `atEnd=${r6.atEnd}`);

  // [7] tradingPeriods 에 pre/post 중 하나만 있어도 동작
  // [7] works when only one of pre/post is present
  const r7 = await page.evaluate(() => {
    const postOnly = { post: [[{ start: 2000, end: 2400 }]] };
    return {
      inPost: window.__mp_debug.classify_bar_period(2100, postOnly),
      noPre: window.__mp_debug.classify_bar_period(1200, postOnly)
    };
  });
  check('classify:post-only-periods-inPost', r7.inPost === 'POST', `got=${r7.inPost}`);
  check('classify:post-only-periods-no-pre-match', r7.noPre === null, `got=${r7.noPre}`);
}

// ─── Main entry point ─────────────────────────────────────────
// ─── format_volume (Bundle F — locale-aware number units) ──────────────────
// 12_345_678_900 →  ko: "1234.57억" / en: "12.35B" / ja: "123.46億" / zh: "123.46亿"
// 12,345,678,900 base for cross-language sanity check
async function test_format_volume(page) {
  await wait_for_debug(page);
  const VAL = 12345678900;
  const langs = ['ko', 'en', 'ja', 'zh'];
  // 로컬 변수명을 `formatted` 로 — 모듈 스코프의 results 와 shadow 회피
  // Use `formatted` locally to avoid shadowing the module-level `results` aggregator
  const formatted = await page.evaluate(([val, langs]) => {
    const out = {};
    for (const lang of langs) {
      window.__mp_debug.set_test_lang(lang);
      out[lang] = window.__mp_debug.format_volume(val);
    }
    return out;
  }, [VAL, langs]);
  // ko: 1.234e10 / 1e8 = 123.45억 → 123.46 (rounding) 또는 1234.57 → check 단위 character only
  // 단위 문자 매핑만 확인 (정확한 숫자값 변동 가능성 회피)
  // Verify the unit suffix only (the numeric part can vary by rounding)
  check('format_volume:ko-has-억-or-조', /[억조]/.test(formatted.ko), `ko=${formatted.ko}`);
  check('format_volume:en-has-B-or-T', /[BT]$/.test(formatted.en), `en=${formatted.en}`);
  check('format_volume:ja-has-億-or-兆', /[億兆]/.test(formatted.ja), `ja=${formatted.ja}`);
  check('format_volume:zh-has-亿-or-万亿', /(亿|万亿)/.test(formatted.zh), `zh=${formatted.zh}`);
}

// ─── format_price ──────────────────────────────────────────────
// 가격 포맷 — null/NaN, 소수 자리수 자동 결정 (abs<1 → 4 자리, 이상 → 2 자리), unit suffix
// Price formatter — null/NaN handling, digit rule (abs<1 → 4 digits, else 2), unit suffix
async function test_format_price(page) {
  await wait_for_debug(page);

  // [1] null → '-'
  // [1] null → '-'
  const r1 = await page.evaluate(() => window.__mp_debug.format_price(null));
  check('price:null-returns-dash', r1 === '-', `got=${r1}`);

  // [2] NaN → '-'
  // [2] NaN → '-'
  const r2 = await page.evaluate(() => window.__mp_debug.format_price(NaN));
  check('price:nan-returns-dash', r2 === '-', `got=${r2}`);

  // [3] abs < 1 → 소수점 4 자리 (en 로케일에서 안정적인 비교)
  // [3] abs < 1 → 4 fractional digits (compare under en for stable output)
  const r3 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_price(0.1234);
  });
  check('price:lt1-has-4-digits', r3 === '0.1234', `got=${r3}`);

  // [4] abs >= 1 → 소수점 2 자리
  // [4] abs >= 1 → 2 fractional digits
  const r4 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_price(1234.5);
  });
  check('price:gte1-has-2-digits', r4 === '1,234.50', `got=${r4}`);

  // [5] unit 인자가 suffix 로 붙음
  // [5] unit argument is appended as suffix
  const r5 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_price(3.5, '%');
  });
  check('price:unit-suffix-appended', r5 === '3.50%', `got=${r5}`);

  // [6] 음수도 동일 규칙 (abs 기준 digit 결정)
  // [6] negative numbers follow the same rule (digits based on abs)
  const r6 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_price(-0.5);
  });
  check('price:negative-abs-decides-digits', r6 === '-0.5000', `got=${r6}`);
}

// ─── format_change ─────────────────────────────────────────────
// 변동값 포맷 — 부호 처리, percent 괄호 포맷, null/NaN
// Change formatter — sign handling, percent parens, null/NaN
async function test_format_change(page) {
  await wait_for_debug(page);

  // [1] null → '' (빈 문자열)
  // [1] null → '' (empty string)
  const r1 = await page.evaluate(() => window.__mp_debug.format_change(null, null));
  check('change:null-returns-empty', r1 === '', `got="${r1}"`);

  // [2] 양수 → '+' prefix
  // [2] positive → '+' prefix
  const r2 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_change(1.5, 2.0);
  });
  check('change:positive-has-plus-sign', /^\+/.test(r2), `got="${r2}"`);
  check('change:positive-has-percent-parens', /\(\+2\.00%\)$/.test(r2), `got="${r2}"`);

  // [3] 음수 → 자동 '-' 만 (추가 '+' 없음)
  // [3] negative → keeps its own '-' (no leading '+')
  const r3 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_change(-2.5, -1.0);
  });
  check('change:negative-no-extra-plus', /^-2\.50/.test(r3), `got="${r3}"`);

  // [4] percent 가 null → delta 만 노출 (괄호 없음)
  // [4] percent null → only delta is shown (no parens)
  const r4 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_change(0.5, null);
  });
  check('change:no-percent-no-parens', !/\(/.test(r4) && /^\+/.test(r4), `got="${r4}"`);
}

// ─── format_tooltip_time ───────────────────────────────────────
// 툴팁 시각 포맷 — 일봉 이상은 날짜만, intraday 는 날짜+시:분, en 은 12h
// Tooltip time formatter — daily+ shows date only, intraday adds HH:mm, en uses 12h
async function test_format_tooltip_time(page) {
  await wait_for_debug(page);

  // 2024-06-15 10:30:00 UTC (epoch sec 1718447400) — 브라우저 TZ 영향을 받지만
  // 결과 문자열 길이/포맷 구조만 검증하여 TZ 무관하게 동작
  // Use 2024-06-15 10:30 UTC; only test structural shape so result is TZ-independent
  const TS = 1718447400;

  // [1] 일봉 (1d) → 시:분 미포함 (날짜만)
  // [1] 1d interval → no HH:mm (date only)
  const r1 = await page.evaluate((ts) => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_tooltip_time(ts, '1d');
  }, TS);
  check('time:daily-no-time-part', !/\d{1,2}:\d{2}/.test(r1), `got="${r1}"`);

  // [2] 1m intraday → 시:분 포함
  // [2] 1m intraday → contains HH:mm
  const r2 = await page.evaluate((ts) => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_tooltip_time(ts, '1m');
  }, TS);
  check('time:intraday-has-time-part', /\d{1,2}:\d{2}/.test(r2), `got="${r2}"`);

  // [3] en intraday → AM/PM 표기 (12h)
  // [3] en intraday → AM/PM marker (12h)
  const r3 = await page.evaluate((ts) => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_tooltip_time(ts, '15m');
  }, TS);
  check('time:en-intraday-has-am-or-pm', /(AM|PM)/i.test(r3), `got="${r3}"`);

  // [4] ko intraday → AM/PM 표기 없음 (24h)
  // [4] ko intraday → no AM/PM (24h)
  const r4 = await page.evaluate((ts) => {
    window.__mp_debug.set_test_lang('ko');
    return window.__mp_debug.format_tooltip_time(ts, '15m');
  }, TS);
  check('time:ko-intraday-24h-no-meridiem', !/AM|PM/i.test(r4), `got="${r4}"`);

  // [5] 1wk 도 daily 취급 (HH:mm 없음)
  // [5] 1wk also treated as daily (no HH:mm)
  const r5 = await page.evaluate((ts) => {
    window.__mp_debug.set_test_lang('en');
    return window.__mp_debug.format_tooltip_time(ts, '1wk');
  }, TS);
  check('time:weekly-no-time-part', !/\d{1,2}:\d{2}/.test(r5), `got="${r5}"`);
}

// ─── reorder_watchlist ─────────────────────────────────────────
// 즐겨찾기 재정렬 — 사용자 순서 우선, 누락 항목은 원래 순서로 뒤에, 잘못된 입력 no-op
// Watchlist reorder — honour user order, append missing items in original order, no-op on bad input
async function test_reorder_watchlist(page) {
  await wait_for_debug(page);

  // [1] 사용자가 지정한 순서대로 재배치
  // [1] Reordered according to user input
  const r1 = await page.evaluate(() => {
    localStorage.setItem('mp-watchlist', JSON.stringify([
      { symbol: 'A', title: 'A' },
      { symbol: 'B', title: 'B' },
      { symbol: 'C', title: 'C' }
    ]));
    window.__mp_debug.reorder_watchlist(['C', 'A', 'B']);
    return JSON.parse(localStorage.getItem('mp-watchlist')).map((s) => s.symbol);
  });
  check('reorder:user-order-applied', r1.join(',') === 'C,A,B', `got=${r1.join(',')}`);

  // [2] 누락된 항목은 원래 순서를 유지해 뒤에 붙음 (안전망)
  // [2] Missing items keep original order, appended to the end (safety net)
  const r2 = await page.evaluate(() => {
    localStorage.setItem('mp-watchlist', JSON.stringify([
      { symbol: 'A', title: 'A' },
      { symbol: 'B', title: 'B' },
      { symbol: 'C', title: 'C' },
      { symbol: 'D', title: 'D' }
    ]));
    // C 만 위로 올리고 나머지는 명시 안 함 → A, B, D 가 뒤에 원래 순서로 붙어야 함
    // Promote only C; A,B,D should remain in original order behind it
    window.__mp_debug.reorder_watchlist(['C']);
    return JSON.parse(localStorage.getItem('mp-watchlist')).map((s) => s.symbol);
  });
  check('reorder:missing-items-preserve-order', r2.join(',') === 'C,A,B,D', `got=${r2.join(',')}`);

  // [3] 빈 배열 입력 → 변화 없음
  // [3] Empty input → no-op
  const r3 = await page.evaluate(() => {
    localStorage.setItem('mp-watchlist', JSON.stringify([
      { symbol: 'A', title: 'A' },
      { symbol: 'B', title: 'B' }
    ]));
    window.__mp_debug.reorder_watchlist([]);
    return JSON.parse(localStorage.getItem('mp-watchlist')).map((s) => s.symbol);
  });
  check('reorder:empty-array-noop', r3.join(',') === 'A,B', `got=${r3.join(',')}`);

  // [4] 비배열 입력 → no-op (방어 코드 검증)
  // [4] Non-array input → no-op (defensive guard)
  const r4 = await page.evaluate(() => {
    localStorage.setItem('mp-watchlist', JSON.stringify([
      { symbol: 'X', title: 'X' }
    ]));
    window.__mp_debug.reorder_watchlist(null);
    return JSON.parse(localStorage.getItem('mp-watchlist')).map((s) => s.symbol);
  });
  check('reorder:non-array-input-noop', r4.join(',') === 'X', `got=${r4.join(',')}`);
}

// ─── escape_html ───────────────────────────────────────────────
// XSS 방어 유틸 — 5종 메타문자 (& < > " ') 모두 escape, null safe
// XSS defense utility — escapes & < > " ' and treats null as empty
async function test_escape_html(page) {
  await wait_for_debug(page);

  // [1] null → 빈 문자열
  // [1] null → empty string
  const r1 = await page.evaluate(() => window.__mp_debug.escape_html(null));
  check('escape_html:null-returns-empty', r1 === '', `got="${r1}"`);

  // [2] script 태그 escape
  // [2] script tag is escaped
  const r2 = await page.evaluate(() => window.__mp_debug.escape_html('<script>alert(1)</script>'));
  check('escape_html:script-tag-escaped', !/[<>]/.test(r2) && /&lt;script&gt;/.test(r2), `got="${r2}"`);

  // [3] 큰따옴표 / 작은따옴표 escape (attribute 컨텍스트 보호)
  // [3] Quotes are escaped (protects attribute contexts)
  const r3 = await page.evaluate(() => window.__mp_debug.escape_html(`"hi" 'there'`));
  check('escape_html:quotes-escaped', /&quot;/.test(r3) && /&#039;/.test(r3), `got="${r3}"`);

  // [4] 앰퍼샌드는 첫 단계에서 escape — 이중 escape 회귀 방지 위해 명시 검증
  // [4] Ampersand is escaped first (guards against double-escape regression)
  const r4 = await page.evaluate(() => window.__mp_debug.escape_html('A & B'));
  check('escape_html:ampersand-escaped', r4 === 'A &amp; B', `got="${r4}"`);

  // [5] 백틱 escape — template literal attribute 컨텍스트(예: <a href=`...`>) 방어
  // [5] Backtick is escaped — protects template-literal attribute contexts
  const r5 = await page.evaluate(() => window.__mp_debug.escape_html('a`b'));
  check('escape_html:backtick-escaped', r5 === 'a&#x60;b', `got="${r5}"`);
}

// ─── escape_csv_cell ───────────────────────────────────────────
// RFC 4180 CSV 셀 이스케이프 — 쉼표/큰따옴표/개행 포함 시 따옴표 wrap + 내부 따옴표 2배
// RFC 4180 CSV cell escape — wraps in quotes when needed, doubles internal quotes
async function test_escape_csv_cell(page) {
  await wait_for_debug(page);

  // [1] null → '' (빈 셀)
  // [1] null → '' (empty cell)
  const r1 = await page.evaluate(() => window.__mp_debug.escape_csv_cell(null));
  check('csv_cell:null-returns-empty', r1 === '', `got="${r1}"`);

  // [2] 일반 텍스트 → unchanged
  // [2] Plain text → unchanged
  const r2 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('hello'));
  check('csv_cell:plain-text-unchanged', r2 === 'hello', `got="${r2}"`);

  // [3] 쉼표 포함 → quote wrap
  // [3] Comma → wrapped in quotes
  const r3 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('a,b'));
  check('csv_cell:comma-wraps-in-quotes', r3 === '"a,b"', `got="${r3}"`);

  // [4] 큰따옴표 포함 → 따옴표 2배 + wrap
  // [4] Internal quote → doubled, then wrapped
  const r4 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('he said "hi"'));
  check('csv_cell:quote-doubled-and-wrapped', r4 === '"he said ""hi"""', `got="${r4}"`);

  // [5] 개행 (\n) 포함 → wrap (Excel 호환)
  // [5] Newline → wrapped (Excel compatibility)
  const r5 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('line1\nline2'));
  check('csv_cell:newline-wraps-in-quotes', r5 === '"line1\nline2"', `got="${r5}"`);

  // [6] Formula injection — `=`로 시작 → single-quote prefix (Excel 자동 수식 실행 방어)
  // [6] Formula injection — leading `=` gets a `'` prefix (blocks Excel auto-execute)
  const r6 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('=HYPERLINK("http://evil","X")'));
  check('csv_cell:formula-equals-prefixed', r6.startsWith(`"'=HYPERLINK`) || r6.startsWith(`'=HYPERLINK`), `got="${r6}"`);

  // [7] `+` `-` `@` 도 동일 처리
  // [7] `+` `-` `@` are guarded the same way
  const r7 = await page.evaluate(() => [
    window.__mp_debug.escape_csv_cell('+evil'),
    window.__mp_debug.escape_csv_cell('-evil'),
    window.__mp_debug.escape_csv_cell('@evil')
  ]);
  check('csv_cell:formula-plus-prefixed', r7[0].startsWith("'+"), `got="${r7[0]}"`);
  check('csv_cell:formula-minus-prefixed', r7[1].startsWith("'-"), `got="${r7[1]}"`);
  check('csv_cell:formula-at-prefixed', r7[2].startsWith("'@"), `got="${r7[2]}"`);

  // [8] 정상 텍스트 (수식 prefix 없음) 는 unchanged
  // [8] Plain text without formula prefix is unchanged
  const r8 = await page.evaluate(() => window.__mp_debug.escape_csv_cell('normal'));
  check('csv_cell:plain-no-prefix-added', r8 === 'normal', `got="${r8}"`);
}

// ─── t() + escape_regex ────────────────────────────────────────
// i18n 보간 + 정규식 메타문자 이스케이프 — vars 가 ReDoS 패턴이어도 안전한 치환
// i18n interpolation + regex metachar escape — safe substitution even when vars look like regex patterns
async function test_t_and_escape_regex(page) {
  await wait_for_debug(page);

  // [1] 기본 조회 — 키 존재 시 사전 값 반환
  // [1] Basic lookup — returns dict value when key exists
  const r1 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('ko');
    return window.__mp_debug.t('tab.indices');
  });
  check('t:basic-lookup-ko', r1 === '지수', `got="${r1}"`);

  // [2] 미존재 키 → 키 자체를 fallback 으로 반환
  // [2] Missing key → returns the key string itself as fallback
  const r2 = await page.evaluate(() => window.__mp_debug.t('nonexistent.key.xyz'));
  check('t:missing-key-returns-key', r2 === 'nonexistent.key.xyz', `got="${r2}"`);

  // [3] {symbol} 변수 보간 — error.historyFailed 같은 실사용 패턴
  // [3] {symbol} interpolation — real-world pattern like error.historyFailed
  const r3 = await page.evaluate(() => {
    window.__mp_debug.set_test_lang('ko');
    return window.__mp_debug.t('error.historyFailed', { symbol: '^GSPC' });
  });
  check('t:vars-symbol-substituted', /\^GSPC/.test(r3) && !/\{symbol\}/.test(r3), `got="${r3}"`);

  // [4] escape_regex — 정규식 메타문자 모두 백슬래시 escape
  // [4] escape_regex — all regex metachars receive backslash escape
  const r4 = await page.evaluate(() => window.__mp_debug.escape_regex('a.b+c*d?'));
  check('escape_regex:metachars-escaped', r4 === 'a\\.b\\+c\\*d\\?', `got="${r4}"`);

  // [5] vars key 가 정규식 메타문자를 포함해도 안전 (ReDoS / 잘못된 매칭 방어)
  // [5] vars key with regex metachars stays safe (no ReDoS / no mis-match)
  const r5 = await page.evaluate(() => {
    // 동일 lang 사전에 임시 키 주입 후 같은 lang 으로 조회 (앞 케이스 ko 누적 회피)
    // Inject the test key into the active lang's dict, then read it under the same lang
    window.__mp_debug.set_test_lang('en');
    window.MP_I18N.en['__test.regex'] = 'X-{a.b}-Y';
    return window.__mp_debug.t('__test.regex', { 'a.b': 'OK' });
  });
  check('t:regex-metachar-key-substituted-safely', r5 === 'X-OK-Y', `got="${r5}"`);

  // [6] prototype-pollution 가드 — `__proto__` / `constructor` 같은 키는 Object.prototype 값이 아닌 key 자체 반환
  // [6] Prototype-pollution guard — `__proto__` / `constructor` keys must NOT return Object.prototype values
  const r6 = await page.evaluate(() => ({
    proto: window.__mp_debug.t('__proto__'),
    ctor: window.__mp_debug.t('constructor'),
    toStr: window.__mp_debug.t('toString')
  }));
  check('t:proto-key-returns-key-not-prototype', r6.proto === '__proto__', `got="${r6.proto}"`);
  check('t:constructor-key-returns-key-not-Function', r6.ctor === 'constructor', `got="${r6.ctor}"`);
  check('t:toString-key-returns-key', r6.toStr === 'toString', `got="${r6.toStr}"`);
}

// ─── compute_rsi ──────────────────────────────────────────────
// Wilder RSI — seed 평균, 단조 증감 한계값, 영-영 분기, 시간 보존
// Wilder RSI — seed averages, monotonic-edge limits, zero-zero branch, time preservation
async function test_compute_rsi(page) {
  await wait_for_debug(page);

  // [1] 데이터 수 ≤ period → 빈 배열 (period=3 시 data 길이 4 이상 필요)
  // [1] data length ≤ period → empty array
  const r1 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: 11 },
      { time: 3, value: 12 }
    ];
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:empty-when-data-shorter-than-period', r1.length === 0, `len=${r1.length}`);

  // [2] 단조 증가 (모두 상승) → loss=0 → RSI=100
  // [2] Monotonic increasing (all gains) → loss=0 → RSI=100
  const r2 = await page.evaluate(() => {
    const d = Array.from({ length: 6 }, (_, i) => ({ time: i + 1, value: i + 1 }));
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:all-up-returns-100', r2.length === 3 && r2.every((p) => Math.abs(p.value - 100) < 1e-9), `got=${JSON.stringify(r2)}`);

  // [3] 단조 감소 (모두 하락) → gain=0 → RSI=0
  // [3] Monotonic decreasing (all losses) → gain=0 → RSI=0
  const r3 = await page.evaluate(() => {
    const d = Array.from({ length: 6 }, (_, i) => ({ time: i + 1, value: 10 - i }));
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:all-down-returns-0', r3.length === 3 && r3.every((p) => Math.abs(p.value) < 1e-9), `got=${JSON.stringify(r3)}`);

  // [4] 균등 값 (변동 없음, gain=0 && loss=0) → RSI=50 (0/0 분기)
  // [4] Uniform values (gain=0 and loss=0) → RSI=50 (zero-over-zero branch)
  const r4 = await page.evaluate(() => {
    const d = Array.from({ length: 5 }, (_, i) => ({ time: i + 1, value: 100 }));
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:uniform-returns-50', r4.length === 2 && r4.every((p) => Math.abs(p.value - 50) < 1e-9), `got=${JSON.stringify(r4)}`);

  // [5] 첫 RSI 출력 시점 = index period 의 time 값
  // [5] First RSI output time equals allData[period].time
  const r5 = await page.evaluate(() => {
    const d = [
      { time: 100, value: 1 },
      { time: 200, value: 2 },
      { time: 300, value: 3 },
      { time: 400, value: 4 },
      { time: 500, value: 5 }
    ];
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:first-output-at-period-index-time', r5.length > 0 && r5[0].time === 400, `got=${r5[0] && r5[0].time}`);

  // [6] 기본 period 14 — 데이터 16개 시 결과 2개 (index 14, 15)
  // [6] Default period 14 — 16 data points → 2 results (indices 14, 15)
  const r6 = await page.evaluate(() => {
    const d = Array.from({ length: 16 }, (_, i) => ({ time: i + 1, value: i + 1 }));
    return window.__mp_debug.compute_rsi(d);
  });
  check('rsi:default-period-14-output-count', r6.length === 2, `len=${r6.length}`);

  // [7] Wilder reference — d=[1,2,3,4,5,3], period=3 → 마지막 RSI = 50
  //     Seed: 모두 상승 → avg_gain=1, avg_loss=0 → RSI[0]=100
  //     i=4 (+1) → avg_gain=1, avg_loss=0 → RSI=100
  //     i=5 (-2) → avg_gain=2/3, avg_loss=2/3 → RS=1 → RSI=50
  // [7] Wilder reference value — last RSI of [1,2,3,4,5,3] period=3 = 50 (RS=1 after a single loss bar)
  const r7 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 1 },
      { time: 2, value: 2 },
      { time: 3, value: 3 },
      { time: 4, value: 4 },
      { time: 5, value: 5 },
      { time: 6, value: 3 }
    ];
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:wilder-reference-value-50', r7.length === 3 && Math.abs(r7[2].value - 50) < 1e-9, `got=${JSON.stringify(r7)}`);

  // [8] null value 입력 — sparse 데이터 (Yahoo 정지 종목 시뮬레이션). null 항목 제거 후 정상 계산
  // [8] Sparse data with null values (e.g., Yahoo halted symbols) — nulls dropped, no NaN propagation
  const r8 = await page.evaluate(() => {
    const d = [
      { time: 1, value: 10 },
      { time: 2, value: null },
      { time: 3, value: 11 },
      { time: 4, value: 12 },
      { time: 5, value: 13 }
    ];
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:null-value-dropped-no-NaN', r8.length === 1 && Number.isFinite(r8[0].value) && Math.abs(r8[0].value - 100) < 1e-9, `got=${JSON.stringify(r8)}`);

  // [9] 모든 값이 null → 빈 배열 (clean 후 길이 ≤ period)
  // [9] All-null input → empty array (post-filter length ≤ period)
  const r9 = await page.evaluate(() => {
    const d = Array.from({ length: 10 }, (_, i) => ({ time: i + 1, value: null }));
    return window.__mp_debug.compute_rsi(d, 3);
  });
  check('rsi:all-null-input-returns-empty', r9.length === 0, `len=${r9.length}`);
}

// ─── compute_macd ─────────────────────────────────────────────
// MACD(12,26,9) — line/signal/histogram 길이, 균등 값, histogram=macd-signal 항등식, time 보존
// MACD(12,26,9) — length parity, uniform-input zero output, histogram=macd-signal identity, time preservation
async function test_compute_macd(page) {
  await wait_for_debug(page);

  // [1] 데이터 < slow → 모든 배열 빈
  // [1] data length < slow → all arrays empty
  const r1 = await page.evaluate(() => {
    const d = Array.from({ length: 10 }, (_, i) => ({ time: i + 1, value: i + 1 }));
    return window.__mp_debug.compute_macd(d, 12, 26, 9);
  });
  check('macd:empty-when-data-shorter-than-slow', r1.macd.length === 0 && r1.signal.length === 0 && r1.histogram.length === 0, `macd=${r1.macd.length}`);

  // [2] 균등 값 → EMA 수렴 → macd ≡ 0, signal ≡ 0, histogram ≡ 0
  // [2] Uniform values → EMAs converge → macd ≡ 0, signal ≡ 0, histogram ≡ 0
  const r2 = await page.evaluate(() => {
    const d = Array.from({ length: 30 }, (_, i) => ({ time: i + 1, value: 100 }));
    return window.__mp_debug.compute_macd(d, 12, 26, 9);
  });
  check('macd:uniform-input-yields-zero-line', r2.macd.length === 30 && r2.macd.every((p) => Math.abs(p.value) < 1e-9), `len=${r2.macd.length}`);
  check('macd:uniform-input-yields-zero-histogram', r2.histogram.every((p) => Math.abs(p.value) < 1e-9), `first=${r2.histogram[0] && r2.histogram[0].value}`);

  // [3] 세 배열 길이가 모두 동일 (= allData.length)
  // [3] macd, signal, histogram all share the same length (= allData.length)
  const r3 = await page.evaluate(() => {
    const d = Array.from({ length: 40 }, (_, i) => ({ time: i + 1, value: 100 + Math.sin(i / 3) * 10 }));
    return window.__mp_debug.compute_macd(d, 12, 26, 9);
  });
  check('macd:all-three-arrays-same-length', r3.macd.length === r3.signal.length && r3.signal.length === r3.histogram.length, `m=${r3.macd.length} s=${r3.signal.length} h=${r3.histogram.length}`);

  // [4] histogram[i] === macd[i] - signal[i] (정의 항등성)
  // [4] histogram[i] === macd[i] - signal[i] (definition identity)
  const r4 = await page.evaluate(() => {
    const d = Array.from({ length: 40 }, (_, i) => ({ time: i + 1, value: 100 + Math.sin(i / 3) * 10 }));
    const m = window.__mp_debug.compute_macd(d, 12, 26, 9);
    const diffs = m.macd.map((p, i) => Math.abs(p.value - m.signal[i].value - m.histogram[i].value));
    return Math.max(...diffs);
  });
  check('macd:histogram-equals-macd-minus-signal', r4 < 1e-9, `maxDiff=${r4}`);

  // [5] time 필드 보존 (allData 의 time 과 일치)
  // [5] time field preserved (matches allData times)
  const r5 = await page.evaluate(() => {
    const d = [
      { time: 100, value: 1 },
      { time: 200, value: 2 },
      { time: 300, value: 3 }
    ].concat(Array.from({ length: 25 }, (_, i) => ({ time: 400 + i * 100, value: 4 + i })));
    const m = window.__mp_debug.compute_macd(d, 12, 26, 9);
    return { firstT: m.macd[0] && m.macd[0].time, lastT: m.macd[m.macd.length - 1] && m.macd[m.macd.length - 1].time };
  });
  check('macd:time-preserved-first', r5.firstT === 100, `got=${r5.firstT}`);
  check('macd:time-preserved-last', r5.lastT === 400 + 24 * 100, `got=${r5.lastT}`);

  // [6] 기본 파라미터 (fast=12, slow=26, signal=9) — 모두 생략 시 데이터 26 미만이면 빈, 26 이상이면 결과
  // [6] Default parameters (fast=12, slow=26, signal=9) — empty if <26, populated otherwise
  const r6 = await page.evaluate(() => {
    const d = Array.from({ length: 30 }, (_, i) => ({ time: i + 1, value: 100 + i }));
    return window.__mp_debug.compute_macd(d);
  });
  check('macd:default-params-output-count', r6.macd.length === 30, `len=${r6.macd.length}`);

  // [7] Crossover 부호 검증 — 30봉 상승 후 30봉 하락 시 histogram 양→음 전환
  //   상승 구간 평균 histogram > 0, 하락 구간 평균 histogram < 0 — MACD 의 핵심 시그널 확인
  // [7] Crossover sign — uptrend → downtrend reversal flips histogram sign.
  //   Average histogram in the up phase > 0, in the down phase < 0 (the core MACD signal).
  const r7 = await page.evaluate(() => {
    const d = [];
    for (let i = 0; i < 30; i++) d.push({ time: i + 1, value: 100 + i });
    for (let i = 0; i < 30; i++) d.push({ time: 31 + i, value: 130 - i });
    const m = window.__mp_debug.compute_macd(d, 12, 26, 9);
    // 25~30 인덱스 (상승 후반) 평균 vs 50~60 인덱스 (하락 후반) 평균
    // Compare late-uptrend average vs late-downtrend average
    const upPhase = m.histogram.slice(25, 30).reduce((s, p) => s + p.value, 0) / 5;
    const downPhase = m.histogram.slice(50, 60).reduce((s, p) => s + p.value, 0) / 10;
    // 부호 전환 존재 — 양수가 먼저 나오고 그 뒤에 음수가 등장하는지
    // A positive value precedes a negative one somewhere in the histogram
    let saw_pos = false, saw_neg_after_pos = false;
    for (const p of m.histogram) {
      if (p.value > 0) saw_pos = true;
      else if (saw_pos && p.value < 0) { saw_neg_after_pos = true; break; }
    }
    return { upPhase, downPhase, saw_neg_after_pos };
  });
  check('macd:uptrend-histogram-positive', r7.upPhase > 0, `upPhase=${r7.upPhase}`);
  check('macd:downtrend-histogram-negative', r7.downPhase < 0, `downPhase=${r7.downPhase}`);
  check('macd:histogram-crosses-zero-on-reversal', r7.saw_neg_after_pos === true, `got=${r7.saw_neg_after_pos}`);
}

// nonce 정규식 단위 테스트 — server.js:476 의 negative lookahead 가 의도대로 동작하는지 직접 검증
// 향후 server-side templating 도입 시 double-inject 회귀를 잡음 (현재 source 에는 pre-nonced 태그 없음)
// node-only — Playwright 불필요. 정규식은 server.js 와 동기 유지 (변경 시 양쪽 갱신 필요)
// Nonce regex unit test — verifies server.js:476 negative lookahead is exercise as intended.
// Catches future double-inject regressions if server-side templating is introduced.
// node-only (no Playwright). Regex literal must stay in sync with server.js.
function test_nonce_regex() {
  const NONCE_REGEX = /<script(?!\s+nonce=)([\s>])/gi;
  const inject = (html, nonce) => html.replace(NONCE_REGEX, `<script nonce="${nonce}"$1`);

  // [1] 일반 <script> → nonce 삽입
  // [1] Bare <script> tag → nonce injected
  const r1 = inject('<script>console.log(1)</script>', 'N1');
  check('nonce:bare-script-injected', r1.includes('<script nonce="N1">'), `got=${r1.slice(0, 60)}`);

  // [2] 이미 nonce 가 있는 태그는 건너뜀 (double-inject 방지)
  // [2] Pre-nonced tag is skipped (no double inject)
  const r2 = inject('<script nonce="old">x</script>', 'N1');
  check('nonce:pre-nonced-skipped', !r2.includes('nonce="N1"') && r2.includes('nonce="old"'), `got=${r2.slice(0, 80)}`);

  // [3] src 속성 있는 외부 스크립트도 nonce 삽입
  // [3] External <script src=...> still gets nonce
  const r3 = inject('<script src="cdn.js" integrity="sha384-X"></script>', 'N1');
  check('nonce:external-script-injected', r3.includes('<script nonce="N1" src='), `got=${r3.slice(0, 80)}`);
}

// C5 compute_period_returns — 1D/1W/1M/YTD 수익률 (거래일 오프셋 + 연도 경계 YTD)
// C5 compute_period_returns — 1D/1W/1M/YTD returns (trading-day offsets + year-boundary YTD)
async function test_compute_period_returns(page) {
  await wait_for_debug(page);
  const r = await page.evaluate(() => {
    const mp = window.__mp_debug;
    const DAY = 86400;
    const base = Math.floor(Date.UTC(2026, 0, 1) / 1000); // 2026-01-01
    // 25 일봉, value = 100 + i, 전부 2026년 → YTD 는 첫 종가(100) 기준
    const bars = [];
    for (let i = 0; i < 25; i++) bars.push({ time: base + i * DAY, value: 100 + i });
    // 3봉 — w1/m1 데이터 부족 → null
    const short = mp.compute_period_returns([
      { time: base, value: 100 },
      { time: base + DAY, value: 110 },
      { time: base + 2 * DAY, value: 121 }
    ]);
    // 연도 경계 — 직전 연도(2025) 마지막 종가 200 기준
    const py = Math.floor(Date.UTC(2025, 11, 30) / 1000); // 2025-12-30
    const crossOut = mp.compute_period_returns([
      { time: py, value: 190 },
      { time: py + DAY, value: 200 },        // 2025-12-31 (직전 연도 마지막)
      { time: py + 2 * DAY, value: 250 }     // 2026-01-01
    ]);
    return {
      out: mp.compute_period_returns(bars),
      short,
      crossOut,
      empty: mp.compute_period_returns([]),
      one: mp.compute_period_returns([{ time: base, value: 100 }])
    };
  });
  const approx = (a, b) => a != null && Math.abs(a - b) < 1e-6;
  check('perf-returns:d1', approx(r.out.d1, 124 / 123 - 1), `d1=${r.out.d1}`);
  check('perf-returns:w1', approx(r.out.w1, 124 / 119 - 1), `w1=${r.out.w1}`);
  check('perf-returns:m1', approx(r.out.m1, 124 / 103 - 1), `m1=${r.out.m1}`);
  check('perf-returns:ytd-same-year', approx(r.out.ytd, 124 / 100 - 1), `ytd=${r.out.ytd}`);
  check('perf-returns:short-w1-m1-null', r.short.w1 === null && r.short.m1 === null, `w1=${r.short.w1} m1=${r.short.m1}`);
  check('perf-returns:short-d1', approx(r.short.d1, 121 / 110 - 1), `d1=${r.short.d1}`);
  check('perf-returns:ytd-prev-year-base', approx(r.crossOut.ytd, 250 / 200 - 1), `ytd=${r.crossOut.ytd}`);
  check('perf-returns:empty-and-one-null', r.empty.d1 === null && r.one.d1 === null, `empty=${r.empty.d1} one=${r.one.d1}`);
}

(async () => {
  // node-only — Playwright 없이 직접 실행 (server.js 정규식 패턴 검증)
  // Run the node-only nonce-regex test directly (no Playwright needed)
  test_nonce_regex();

  // 각 테스트 함수는 독립 브라우저를 사용해 상태 격리
  // Each test function uses its own browser instance for state isolation
  await with_browser(test_compute_sma);
  await with_browser(test_compute_ema);
  await with_browser(test_compute_vwma);
  await with_browser(test_compute_vwap);
  await with_browser(test_compute_bollinger);
  await with_browser(test_compute_rsi);
  await with_browser(test_compute_macd);
  await with_browser(test_compute_robust_high_low);
  await with_browser(test_normalize_series);
  await with_browser(test_compute_period_returns);
  await with_browser(test_compute_volume_cap);
  await with_browser(test_classify_bar_period);
  await with_browser(test_format_volume);
  await with_browser(test_format_price);
  await with_browser(test_format_change);
  await with_browser(test_format_tooltip_time);
  await with_browser(test_reorder_watchlist);
  await with_browser(test_escape_html);
  await with_browser(test_escape_csv_cell);
  await with_browser(test_t_and_escape_regex);

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log('\n=== Unit Tests ===');
  for (const r of results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
  }
  console.log(`\nTotal: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((err) => {
  console.error('Suite error:', err);
  process.exit(2);
});
