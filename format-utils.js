// Market Point — locale-aware number/date formatters
//
// widgets.js Phase 3 분리 — get_lang() (i18n-runtime.js) 만 외부 의존
// 동양 단위 (만/억/조) 와 SI (K/M/B/T) 양쪽 지원
// Phase 3 split from widgets.js — only external dep is get_lang() from i18n-runtime.js
// Supports both East-Asian units (만/억/조) and SI (K/M/B/T)

// 큰 숫자 단위 표기 — 언어별로 base 가 다름
// - en: SI (10^3): K / M / B / T
// - ko/ja/zh: 만(10^4) base — 만/억/조 family
// Large-number units — base differs by locale:
// - en: SI (10^3): K / M / B / T
// - ko/ja/zh: 10^4 base — 만/억/조 family
const VOLUME_UNITS = {
  ko: [
    { v: 1e12, s: '조' },
    { v: 1e8,  s: '억' },
    { v: 1e4,  s: '만' }
  ],
  ja: [
    { v: 1e12, s: '兆' },
    { v: 1e8,  s: '億' },
    { v: 1e4,  s: '万' }
  ],
  zh: [
    { v: 1e12, s: '万亿' },
    { v: 1e8,  s: '亿' },
    { v: 1e4,  s: '万' }
  ],
  en: [
    { v: 1e12, s: 'T' },
    { v: 1e9,  s: 'B' },
    { v: 1e6,  s: 'M' },
    { v: 1e3,  s: 'K' }
  ]
};

// Resolve the BCP-47 locale tag for current UI language
// 현재 UI 언어에 맞는 BCP-47 locale 태그
function number_locale() {
  const lang = get_lang();
  if (lang === 'en') return 'en-US';
  if (lang === 'ja') return 'ja-JP';
  if (lang === 'zh') return 'zh-CN';
  return 'ko-KR';
}

// Format price for the header badge
// 헤더 가격 뱃지 포맷
function format_price(value, unit) {
  if (value == null || Number.isNaN(value)) return '-';
  const abs = Math.abs(value);
  const digits = abs < 1 ? 4 : 2;
  const formatted = value.toLocaleString(number_locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
  return unit ? `${formatted}${unit}` : formatted;
}

// Format change delta with sign
// 변동값 포맷 (부호 포함)
function format_change(delta, percent) {
  if (delta == null || Number.isNaN(delta)) return '';
  const sign = delta > 0 ? '+' : '';
  const dStr = sign + delta.toLocaleString(number_locale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  if (percent == null || Number.isNaN(percent)) return dStr;
  const pStr = sign + percent.toFixed(2) + '%';
  return `${dStr} (${pStr})`;
}

// Format volume value for tooltip (K / M / B)
// 거래량을 K/M/B 단위로 포맷
function format_volume(v) {
  if (v == null || !Number.isFinite(v)) return '-';
  const units = VOLUME_UNITS[get_lang()] || VOLUME_UNITS.en;
  for (const u of units) {
    if (v >= u.v) return (v / u.v).toFixed(2) + u.s;
  }
  return v.toLocaleString(number_locale());
}

// Format a Date object for tooltip header, scaled to active interval and locale.
// 일봉 이상은 날짜만, 그 외는 날짜+시:분. ko 는 24시간 표기, en 은 12시간(am/pm)
// Daily+ intervals show date only; intraday adds HH:mm.
// ko uses 24h format, en uses 12h (am/pm) per locale convention.
function format_tooltip_time(unixSec, interval) {
  const d = new Date(unixSec * 1000);
  const locale = number_locale();
  const isDaily = interval === '1d' || interval === '1wk' || interval === '1mo';
  try {
    if (isDaily) {
      return d.toLocaleDateString(locale, { year: 'numeric', month: '2-digit', day: '2-digit' });
    }
    return d.toLocaleString(locale, {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
      hour12: locale === 'en-US'
    });
  } catch (_) {
    // Intl 미지원 환경: 기존 ISO 스타일 폴백
    // Intl unsupported: fall back to the original ISO-style format
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return isDaily ? `${y}-${m}-${day}` : `${y}-${m}-${day} ${hh}:${mm}`;
  }
}
