// Market Point — chart compute pure functions
// Market Point — 차트 계산 순수 함수 모음
//
// widgets.js 4,300+ 줄 모놀리스의 Phase 1 분리 — 외부 의존 없는 순수 수치 함수만 추출
// (단, compute_robust_high_low 는 active_chart_type 의존을 usesWick 파라미터로 외부화)
// Phase 1 split from the widgets.js monolith — only pure numerical helpers live here.
// (compute_robust_high_low takes `usesWick` as a parameter instead of reading active_chart_type)
//
// vanilla `<script>` 로 로드되어 모든 함수가 전역 노출됨 (widgets.js 가 직접 호출)
// Loaded as a vanilla <script>; all functions are global so widgets.js can call them directly

// VWAP 거래일 경계 감지 — 봉 사이 갭이 이 임계를 초과하면 새 세션으로 간주
// Bar gap that marks a new trading session (longer than any market lunch break)
const VWAP_SESSION_GAP_SEC = 4 * 60 * 60;

// Compute a "soft" cap for volume display so a few outlier bars don't crush
// all the others into sub-pixel height. Uses the larger of
//   (Q3 + 1.5 * IQR)  ← classic Tukey outlier threshold
//   (median * 10)     ← floor that keeps the visual ratio meaningful
// Returns Infinity when sample size is too small to estimate.
// 거래량 outlier cap. Tukey 임계와 median*10 중 큰 값으로 보수적 적용.
function compute_volume_cap(nonZeroVolumes) {
  if (nonZeroVolumes.length < 4) return Infinity;
  const sorted = nonZeroVolumes.slice().sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const median = q(0.5);
  const q1 = q(0.25);
  const q3 = q(0.75);
  const iqr = q3 - q1;
  return Math.max(q3 + 1.5 * iqr, median * 10);
}

// Outlier-aware 범위 H/L 계산.
// usesWick=true (candle/bar) 이면 wick high/low — 봉의 실제 범위 반영
// usesWick=false (line/area) 이면 close — 시각과 일치
// Tukey IQR (median ± 4·IQR) 로 outlier 봉 제외; 데이터 부족 시 raw fallback.
// Outlier-filtered range H/L. usesWick=true → wick high/low (candle/bar); false → close (line/area).
// Outliers via Tukey IQR; fall back to raw extents if too few samples.
function compute_robust_high_low(ohlcData, usesWick) {
  if (!Array.isArray(ohlcData) || !ohlcData.length) {
    return { hi: -Infinity, lo: Infinity, hiTime: null, loTime: null };
  }
  const hi_of = (b) => (usesWick ? b.high : b.close);
  const lo_of = (b) => (usesWick ? b.low : b.close);

  // raw max/min — 차트 형태에 맞춘 필드 기준
  // Raw extents on the same field the chart is rendering
  let rawHi = -Infinity, rawLo = Infinity, rawHiTime = null, rawLoTime = null;
  for (const b of ohlcData) {
    const h = hi_of(b);
    const l = lo_of(b);
    if (h != null && h > rawHi) { rawHi = h; rawHiTime = b.time; }
    if (l != null && l < rawLo) { rawLo = l; rawLoTime = b.time; }
  }
  // close 분포로 outlier 임계 계산 — close 가 가장 안정된 신호
  // Outlier bounds from the close distribution (most stable signal)
  const closes = ohlcData.map((b) => b.close).filter((v) => v != null);
  if (closes.length < 4) {
    return { hi: rawHi, lo: rawLo, hiTime: rawHiTime, loTime: rawLoTime };
  }
  const sorted = closes.slice().sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const median = q(0.5);
  const q1 = q(0.25);
  const q3 = q(0.75);
  const iqr = q3 - q1;
  const minAccept = median - 4 * iqr;
  const maxAccept = median + 4 * iqr;
  let hi = -Infinity, lo = Infinity, hiTime = null, loTime = null;
  for (const b of ohlcData) {
    const h = hi_of(b);
    const l = lo_of(b);
    if (h != null && h <= maxAccept && h > hi) { hi = h; hiTime = b.time; }
    if (l != null && l >= minAccept && l < lo) { lo = l; loTime = b.time; }
  }
  if (!isFinite(hi)) { hi = rawHi; hiTime = rawHiTime; }
  if (!isFinite(lo)) { lo = rawLo; loTime = rawLoTime; }
  return { hi, lo, hiTime, loTime };
}

// Yahoo 의 tradingPeriods.pre/post 에 포함되는 봉이면 'PRE'/'POST' 반환
// Returns 'PRE' or 'POST' when the bar falls inside Yahoo's extended-hours periods
function classify_bar_period(unixSec, tradingPeriods) {
  if (!tradingPeriods || typeof unixSec !== 'number') return null;
  const inAnySeg = (segs) => {
    if (!Array.isArray(segs)) return false;
    return segs.some((dayArr) => {
      if (!Array.isArray(dayArr)) return false;
      return dayArr.some((p) => p && unixSec >= p.start && unixSec < p.end);
    });
  };
  if (inAnySeg(tradingPeriods.pre)) return 'PRE';
  if (inAnySeg(tradingPeriods.post)) return 'POST';
  return null;
}

// Simple Moving Average over the trailing window of `period` bars
// 단순 이동평균 — i 시점에서 직전 period 봉 평균
function compute_sma(allData, period) {
  if (!Array.isArray(allData) || allData.length < period) return [];
  const out = [];
  let sum = 0;
  for (let i = 0; i < allData.length; i++) {
    const v = allData[i] && allData[i].value;
    if (v == null) continue;
    sum += v;
    if (i >= period) {
      const old = allData[i - period] && allData[i - period].value;
      if (old != null) sum -= old;
    }
    if (i >= period - 1) {
      out.push({ time: allData[i].time, value: sum / period });
    }
  }
  return out;
}

// Volume-Weighted Moving Average — Σ(price·volume) / Σ(volume) over trailing period
// 거래량 가중 이동평균. volumeData 의 _raw (cap 이전 원본) 사용
function compute_vwma(allData, volumeData, period) {
  if (!Array.isArray(allData) || allData.length < period) return [];
  // time → raw volume 인덱싱
  // Index raw volume by time for O(1) lookup
  const volByTime = new Map();
  if (Array.isArray(volumeData)) {
    for (const v of volumeData) {
      if (!v) continue;
      const raw = v._raw != null ? v._raw : (v.value != null ? v.value : 0);
      volByTime.set(v.time, raw);
    }
  }
  const out = [];
  for (let i = period - 1; i < allData.length; i++) {
    let numer = 0;
    let denom = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const p = allData[j];
      if (!p || p.value == null) continue;
      const vol = volByTime.get(p.time) || 0;
      numer += p.value * vol;
      denom += vol;
    }
    if (denom > 0) {
      out.push({ time: allData[i].time, value: numer / denom });
    }
  }
  return out;
}

// VWAP (Volume Weighted Average Price) — 거래일 단위 누적
// typical price = (high+low+close)/3, 누적 (typical*vol) / 누적 vol
// 봉 간격이 VWAP_SESSION_GAP_SEC 초과 시 새 거래일로 reset (장 종료 갭 감지)
// VWAP — per-trading-day cumulative typical-price × volume, resets when bar gap > VWAP_SESSION_GAP_SEC
function compute_vwap(ohlcData, volumeData) {
  if (!Array.isArray(ohlcData) || !ohlcData.length) return [];
  // time → raw volume O(1) 조회
  // Index raw volume by time for O(1) lookup
  const volByTime = new Map();
  if (Array.isArray(volumeData)) {
    for (const v of volumeData) {
      if (!v) continue;
      const raw = v._raw != null ? v._raw : (v.value != null ? v.value : 0);
      volByTime.set(v.time, raw);
    }
  }
  const out = [];
  let cumPV = 0;
  let cumV = 0;
  let prevTime = null;
  for (const bar of ohlcData) {
    if (!bar || bar.high == null || bar.low == null || bar.close == null) continue;
    // 봉 간격 갭 > 4h → 새 거래일로 reset
    // Gap > 4h → reset for a new trading day
    if (prevTime != null && bar.time - prevTime > VWAP_SESSION_GAP_SEC) {
      cumPV = 0;
      cumV = 0;
    }
    const typical = (bar.high + bar.low + bar.close) / 3;
    const vol = volByTime.get(bar.time) || 0;
    cumPV += typical * vol;
    cumV += vol;
    if (cumV > 0) {
      out.push({ time: bar.time, value: cumPV / cumV });
    }
    prevTime = bar.time;
  }
  return out;
}

// Bollinger Bands — middle = SMA(period), upper/lower = middle ± stdDev·σ
// stdDev 기본 2 → 약 95% 신뢰구간
function compute_bollinger(allData, period, stdDev) {
  const empty = { upper: [], middle: [], lower: [] };
  if (!Array.isArray(allData) || allData.length < period) return empty;
  // stdDev = 0 도 유효한 입력; null/undefined/NaN 만 기본값(2)으로 fallback
  // stdDev=0 is valid; only null/undefined/NaN reset to the default of 2
  const k = (typeof stdDev === 'number' && !Number.isNaN(stdDev)) ? stdDev : 2;
  const upper = [];
  const middle = [];
  const lower = [];
  for (let i = period - 1; i < allData.length; i++) {
    let sum = 0;
    let count = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const v = allData[j] && allData[j].value;
      if (v != null) { sum += v; count++; }
    }
    if (count !== period) continue;
    const mean = sum / period;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const v = allData[j].value;
      sqSum += (v - mean) * (v - mean);
    }
    const sd = Math.sqrt(sqSum / period);
    const t = allData[i].time;
    middle.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + k * sd });
    lower.push({ time: t, value: mean - k * sd });
  }
  return { upper, middle, lower };
}

// Exponential Moving Average — alpha = 2 / (period + 1)
// 첫 점은 raw value 로 seeding
function compute_ema(allData, period) {
  if (!Array.isArray(allData) || allData.length === 0) return [];
  const alpha = 2 / (period + 1);
  const out = [];
  let prev = null;
  for (let i = 0; i < allData.length; i++) {
    const v = allData[i] && allData[i].value;
    if (v == null) continue;
    prev = prev == null ? v : (alpha * v + (1 - alpha) * prev);
    out.push({ time: allData[i].time, value: prev });
  }
  return out;
}

// 상대강도지수 (Wilder smoothing) — 0~100 oscillator
// 표준 공식: 첫 period 봉으로 평균 gain/loss seed → 이후 Wilder 평활화
//   avg_gain' = (avg_gain * (N-1) + gain) / N
//   RS = avg_gain / avg_loss, RSI = 100 - 100 / (1 + RS)
// 첫 RSI 출력 시점 = period (warmup 동안 출력 없음, allData 길이 ≤ period 면 빈 배열)
// avg_loss == 0 (모두 상승) → RSI = 100, avg_gain == 0 (모두 하락) → RSI = 0
// Relative Strength Index (Wilder smoothing) — 0~100 oscillator.
// Seeds avg gain/loss over the first `period` bars, then applies Wilder smoothing.
// First output bar = index `period`; returns [] if data length ≤ period.
// All-up → RSI 100; all-down → RSI 0 (zero-division guard).
function compute_rsi(allData, period) {
  const n = period || 14;
  if (!Array.isArray(allData) || allData.length <= n) return [];
  // null/undefined .value 가 있는 항목 사전 제거 — Yahoo 정지 종목 등 sparse 데이터에서 NaN 전파 방어
  // compute_ema 와 동일한 null-skip 정책 (line 233 참고)
  // Drop entries with null/undefined .value before computing — prevents NaN propagation
  // when Yahoo returns sparse data (halted symbols). Matches compute_ema's null-skip policy.
  const clean = allData.filter((p) => p && p.value != null);
  if (clean.length <= n) return [];
  let avg_gain = 0;
  let avg_loss = 0;
  // Seed: 첫 n 기간 평균 — diff[1..n]
  // Seed averages over the first n bars (diff[1..n])
  for (let i = 1; i <= n; i++) {
    const change = clean[i].value - clean[i - 1].value;
    if (change > 0) avg_gain += change;
    else avg_loss -= change;
  }
  avg_gain /= n;
  avg_loss /= n;
  const out = [];
  // 첫 RSI 출력 — index = n
  // First RSI output at index n
  let rsi = avg_loss === 0
    ? (avg_gain === 0 ? 50 : 100)
    : 100 - 100 / (1 + avg_gain / avg_loss);
  out.push({ time: clean[n].time, value: rsi });
  for (let i = n + 1; i < clean.length; i++) {
    const change = clean[i].value - clean[i - 1].value;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avg_gain = (avg_gain * (n - 1) + gain) / n;
    avg_loss = (avg_loss * (n - 1) + loss) / n;
    rsi = avg_loss === 0
      ? (avg_gain === 0 ? 50 : 100)
      : 100 - 100 / (1 + avg_gain / avg_loss);
    out.push({ time: clean[i].time, value: rsi });
  }
  return out;
}

// MACD (Moving Average Convergence Divergence) — 3 series:
//   MACD line     = EMA(fast)  - EMA(slow)
//   Signal line   = EMA(MACD, signal)
//   Histogram     = MACD - Signal  (양/음 색 구분은 호출처에서)
// compute_ema 는 입력 길이 그대로 출력 (seed from index 0) — 길이 일치 보장
// 데이터 < slow 면 모든 배열 빈 [] 반환 (조기 종료)
// MACD — three series (MACD line, Signal line, Histogram).
// Histogram coloring (positive/negative) is decided by the caller.
// compute_ema returns the same length as its input (seeded at index 0), so all three series align.
// Returns empty arrays when data length < slow period.
function compute_macd(allData, fast, slow, signal) {
  const f = fast || 12;
  const s = slow || 26;
  const g = signal || 9;
  if (!Array.isArray(allData) || allData.length < s) return { macd: [], signal: [], histogram: [] };
  const ema_fast = compute_ema(allData, f);
  const ema_slow = compute_ema(allData, s);
  const macd = [];
  for (let i = 0; i < ema_fast.length; i++) {
    macd.push({ time: ema_fast[i].time, value: ema_fast[i].value - ema_slow[i].value });
  }
  const signal_line = compute_ema(macd, g);
  const histogram = [];
  for (let i = 0; i < macd.length; i++) {
    histogram.push({ time: macd[i].time, value: macd[i].value - signal_line[i].value });
  }
  return { macd, signal: signal_line, histogram };
}

// 비교 모드 정규화 — 첫 값 기준 base 배율로 환산. 첫 값이 0 또는 누락이면 빈 배열 (0-나누기 방어)
// Normalize a series so the first defined value equals `base`. Returns [] if first is 0 or absent (div-by-zero guard)
function normalize_series(allData, base) {
  if (!Array.isArray(allData) || !allData.length) return [];
  let first = null;
  for (const p of allData) {
    if (p && p.value != null) { first = p.value; break; }
  }
  if (first == null || first === 0) return [];
  return allData
    .filter((p) => p && p.value != null)
    .map((p) => ({ time: p.time, value: (p.value / first) * base }));
}

// 기간별 수익률 (1D/1W/1M/YTD) — 일봉 종가 배열로 계산. C5 수익률 막대 비교용.
// bars: [{ time(unix초), value(종가) }] 오름차순. 반환: { d1, w1, m1, ytd } (분수, 부족하면 null)
// Period returns (1D/1W/1M/YTD) from a daily-close series — for the C5 performance bars.
// bars: [{ time(unix sec), value(close) }] ascending. Returns { d1, w1, m1, ytd } as fractions (null when insufficient).
function compute_period_returns(bars) {
  const empty = { d1: null, w1: null, m1: null, ytd: null };
  if (!Array.isArray(bars)) return empty;
  const vals = bars.filter((b) => b && b.value != null);
  if (vals.length < 2) return empty;
  const n = vals.length;
  const last = vals[n - 1].value;
  if (last == null || last === 0) return empty;
  // 거래일 오프셋 기준 과거 종가 (1주≈5, 1개월≈21 거래일)
  // Close at a trading-day offset back from the latest bar (1W≈5, 1M≈21 trading days)
  const at = (back) => {
    const idx = n - 1 - back;
    return idx >= 0 ? vals[idx].value : null;
  };
  const ret = (base) => (base == null || base === 0) ? null : (last / base - 1);
  // YTD — 직전 연도 마지막 종가 기준 (없으면 올해 첫 종가)
  // YTD — versus the previous calendar year's last close (or this year's first close if none)
  const currentYear = new Date(vals[n - 1].time * 1000).getUTCFullYear();
  let ytdBase = vals[0].value;
  for (let i = n - 1; i >= 0; i--) {
    if (new Date(vals[i].time * 1000).getUTCFullYear() < currentYear) {
      ytdBase = vals[i].value;
      break;
    }
  }
  return {
    d1: ret(at(1)),
    w1: ret(at(5)),
    m1: ret(at(21)),
    ytd: ret(ytdBase)
  };
}
