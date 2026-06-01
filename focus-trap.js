// Market Point — WAI-ARIA Dialog focus trap helper
// Market Point — WAI-ARIA Dialog focus trap helper
//
// widgets.js Phase 2 분리 — DOM API 만 사용하는 순수 헬퍼
// 모달 / kbd-overlay 양쪽이 동일 trap 함수를 공유
// Phase 2 split from widgets.js — DOM-only helper, no other dependency
// Shared by the chart modal and the kbd-overlay

// Tab 키 이동 시 포커스가 패널 외부로 탈출하지 못하게 순환시키는 selector
// 매 키 입력마다 tabbable 재계산 → 동적 DOM 변경 (예: 모달 내 옵션 추가) 대응
// Tabbable selector used to recompute the focusable set on every keystroke
// (handles dynamic content like added modal options)
const TRAP_TABBABLE_SELECTOR =
  'button:not([disabled]):not([hidden]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// 다이얼로그 패널 내부 Tab/Shift+Tab 순환 — WAI-ARIA Dialog 패턴
// Cycle Tab/Shift+Tab within the panel — WAI-ARIA Dialog pattern
function trap_focus_within(panel, ev) {
  if (!panel || !ev || ev.key !== 'Tab') return;
  const tabbables = Array.from(panel.querySelectorAll(TRAP_TABBABLE_SELECTOR))
    .filter((el) => !el.hidden && el.offsetParent !== null);
  if (!tabbables.length) return;
  const first = tabbables[0];
  const last = tabbables[tabbables.length - 1];
  const active = document.activeElement;
  // 포커스가 패널 밖이거나 경계 요소에서 wrap 방향으로 Tab 하면 반대편 경계로 점프
  // If focus is outside the panel, or about to wrap past either edge, snap to the opposite edge
  if (ev.shiftKey && (active === first || !panel.contains(active))) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && (active === last || !panel.contains(active))) {
    ev.preventDefault();
    first.focus();
  }
}
