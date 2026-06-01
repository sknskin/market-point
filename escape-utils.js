// Market Point — escape utilities (XSS / CSV / ReDoS 방어)
// Market Point — escape utilities (XSS / CSV / ReDoS hardening)
//
// widgets.js Phase 2 분리 — 외부 의존 없는 순수 escape 함수만 추출
// 모든 함수가 전역 노출 (widgets.js 가 직접 호출)
// Phase 2 split from widgets.js — pure escape helpers with no external dependency
// All functions exposed as globals so widgets.js can call them directly

// HTML 이스케이프 (인용부호 + & < > + 백틱 — template-literal attribute 컨텍스트 방어)
// Escape HTML special chars before injecting into innerHTML (includes backtick for template-literal attribute contexts)
function escape_html(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/`/g, '&#x60;');
}

// CSV 셀 이스케이프 — RFC 4180 (쉼표/큰따옴표/개행 wrap + 내부 따옴표 2배)
// + Excel/Sheets formula injection 방어 — `= + - @ \t \r` 로 시작하는 셀에 single-quote prefix
//   (열렸을 때 수식이 자동 실행되지 못하도록 — Yahoo shortname 같은 외부 데이터가 미래 컬럼에 들어와도 안전)
// CSV cell escape per RFC 4180 + formula-injection guard (prefix `'` when cell starts with =, +, -, @, \t, \r)
// to prevent Excel/Sheets from auto-executing formulas in attacker-controlled fields.
const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
function escape_csv_cell(value) {
  if (value == null) return '';
  let s = String(value);
  if (CSV_FORMULA_PREFIX_RE.test(s)) {
    s = "'" + s;
  }
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

// 정규식 메타문자 escape — t() 의 vars key 가 사용자 입력일 경우 ReDoS 방어
// Escape regex metacharacters — defends against ReDoS when t() vars keys come from user input
function escape_regex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
