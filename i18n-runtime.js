// Market Point — i18n runtime (lang state + translation + DOM application)
//
// widgets.js Phase 3 분리 — current_lang 을 script-scope 로 캡슐화
// 외부 의존: window.MP_I18N (i18n.js), escape_regex (escape-utils.js), localStorage, document
// apply_lang_to_dom 내부 의존 (widgets.js): refresh_last_update_label
//   / update_header_quote / SECTION_CARDS — DOMContentLoaded 이후 호출되므로 로딩 순서로 안전
// Phase 3 split from widgets.js — current_lang now lives in this script's lexical scope
// External deps: window.MP_I18N (i18n.js), escape_regex (escape-utils.js), localStorage, document
// apply_lang_to_dom relies on widgets.js helpers (refresh_last_update_label
//   / update_header_quote / SECTION_CARDS) — only invoked post-DOMContentLoaded, so load order is safe

// localStorage 키 — 사용자가 선택한 UI 언어 영속화
// localStorage key — persists the user's chosen UI language
const LANG_STORAGE_KEY = 'mp-lang';

// 지원 언어 목록 (검증 / 토글 사이클 양쪽에 사용)
// Supported languages (validation and toggle cycle)
const SUPPORTED_LANGS = ['ko', 'en', 'ja', 'zh'];

// 다국어 사전 — t('key') 또는 data-i18n 속성으로 사용
// Translation dict — used via t('key') or data-i18n attribute
const I18N = (typeof window !== 'undefined' && window.MP_I18N) || { ko: {}, en: {} };

// 모듈-스코프 캡슐화 — script 의 lexical scope 에 갇혀 widgets.js 가 직접 못 봄
// Module-scoped encapsulation — script-scoped `let` is invisible to other scripts
let current_lang = 'ko';

// 다른 스크립트가 현재 언어를 읽을 때 사용 — 함수 선언은 전역 노출
// Read accessor for other scripts — function declarations remain global
function get_lang() { return current_lang; }

// 테스트 및 set_lang() 내부 가변 — __mp_debug.set_test_lang 과 짝
// Mutator used by tests and set_lang() — paired with __mp_debug.set_test_lang
function set_lang_internal(v) { current_lang = v; }

// 로드 시 저장된 lang 을 먼저 읽어 초기 렌더에 반영
// Read saved lang at load time so initial render uses the right strings
function _init_lang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (SUPPORTED_LANGS.indexOf(saved) !== -1) {
      current_lang = saved;
      return;
    }
  } catch (_) {}
  // 첫 방문 시 브라우저 언어로 추정
  // First visit — guess from browser language
  if (typeof navigator !== 'undefined' && navigator.language) {
    const nav = navigator.language.toLowerCase();
    if (nav.startsWith('zh')) current_lang = 'zh';
    else if (nav.startsWith('ja')) current_lang = 'ja';
    else if (nav.startsWith('en')) current_lang = 'en';
  }
}
_init_lang();

// 정규식 메타문자 이스케이프 — vars key 가 향후 사용자 입력이 될 경우의 ReDoS 방어
// Escape regex metachars in vars keys (defensive — future-proofs against user-controlled keys)
function t(key, vars) {
  const dict = I18N[current_lang] || I18N.ko;
  // hasOwnProperty 가드 — `__proto__`, `constructor` 같은 prototype 키가 들어와도 사전 값만 반환
  // hasOwnProperty guard — `__proto__`, `constructor` etc. fall back to key itself, never Object.prototype refs
  let str = Object.prototype.hasOwnProperty.call(dict, key) && dict[key] != null
    ? dict[key]
    : key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      str = str.replace(new RegExp(`\\{${escape_regex(k)}\\}`, 'g'), String(vars[k]));
    }
  }
  return str;
}

// Apply current language to every element with data-i18n / data-i18n-attr.
// data-i18n="key"          → textContent = t(key)
// data-i18n-attr="attr:key" → element.setAttribute(attr, t(key))
// 페이지의 data-i18n 요소들에 현재 언어 적용
function apply_lang_to_dom() {
  document.documentElement.setAttribute('lang', current_lang);
  // 메타 description (description / og:description / twitter:description) 동기화 — 사회적 공유 시 현재 언어 노출
  // Sync meta description (description / og:description / twitter:description) so social shares reflect current language
  const metaDesc = t('meta.description');
  ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el) el.setAttribute('content', metaDesc);
  });
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.getAttribute('data-i18n-attr').split(',').forEach((pair) => {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
  // 다이나믹 텍스트 즉시 갱신
  // Update dynamic strings immediately
  refresh_last_update_label();
  // 검색 입력란 placeholder 등 동적 속성
  // Refresh dynamic attributes
  const searchInput = document.getElementById('watchlist-search-input');
  if (searchInput) searchInput.placeholder = t('search.placeholder');
  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    // 다음 언어를 안내하는 라벨 (ko→EN, en→日, ja→中, zh→한)
    // Label hints the next language in the cycle (ko→EN, en→日, ja→中, zh→한)
    if (current_lang === 'ko') langBtn.textContent = 'EN';
    else if (current_lang === 'en') langBtn.textContent = '日';
    else if (current_lang === 'ja') langBtn.textContent = '中';
    else langBtn.textContent = '한';
  }
  // 즐겨찾기 빈 상태 메시지가 떠있으면 그것도 갱신
  // Refresh the empty favorites placeholder if visible
  const favGrid = document.querySelector('[data-grid="favorites"]');
  if (favGrid) {
    const empty = favGrid.querySelector('.empty-state');
    if (empty) empty.textContent = t('fav.empty');
  }
  // 카드 favorite 버튼 aria-label/title 갱신
  // Refresh favorite-button labels on all built cards
  document.querySelectorAll('.chart-card__fav').forEach((btn) => {
    const isOn = btn.classList.contains('chart-card__fav--on');
    btn.setAttribute('aria-label', isOn ? t('card.favoriteRemove') : t('card.favoriteAdd'));
    btn.title = isOn ? t('card.favoriteRemove') : t('card.favoriteAdd');
  });
  // 새 locale 로 모든 카드 가격/변동값 재포맷
  // Re-format every card's price/change with the new locale
  SECTION_CARDS.forEach((cards) => {
    cards.forEach((c) => {
      if (c.lastMeta && c.allData && c.allData.length) {
        update_header_quote(c, c.lastMeta, c.allData[c.allData.length - 1].value);
      }
    });
  });
}

function set_lang(lang) {
  // 허용 언어: ko / en / ja / zh (그 외는 ko 로 폴백)
  // Accepted languages: ko / en / ja / zh (otherwise fall back to ko)
  const next = (lang === 'en' || lang === 'ja' || lang === 'zh') ? lang : 'ko';
  current_lang = next;
  try { localStorage.setItem(LANG_STORAGE_KEY, next); } catch (_) {}
  apply_lang_to_dom();
}

function initialize_lang_toggle() {
  const btn = document.getElementById('lang-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    // 4-way cycle: ko → en → ja → zh → ko
    const next = current_lang === 'ko' ? 'en'
      : (current_lang === 'en' ? 'ja'
        : (current_lang === 'ja' ? 'zh' : 'ko'));
    set_lang(next);
  });
}
