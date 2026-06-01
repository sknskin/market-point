# [프롬프트] Market Point 메인 랜딩 페이지 — 시네마틱 인터랙티브 파티클 화면

> 이 문서 하나로 "Market Point" 메인 랜딩(Helios 풍 파티클 + 스크롤 내러티브) 화면을
> 처음부터 개발할 수 있도록 만든 자족적(self-contained) 개발 프롬프트다.
> 대상: 시네마틱 인터랙티브 웹 비주얼에 능한 프론트엔드 개발자(또는 코딩 에이전트).

---

## 0. 역할 / 목표

기존 바닐라 JS 대시보드(`Market Point`)에, **로고 클릭/첫 진입 시 뜨는 풀스크린 메인 화면**을 만든다.
어두운 우주 같은 배경에 발광 입자가 구체를 이루고, **아래로 스크롤하면** 입자가 형태를 바꾸며(구체→은하→토러스)
그 위로 프로젝트 설명 문구가 크로스페이드로 나타난다. 큰 타이포 "Market Point" 가 히어로로 겹친다.

핵심 감각: **시네마틱(영화같은 발광/깊이) · 부드러움 · 자연스러움.** 데코레이션이지 차트가 아니다.

---

## 1. 컨텍스트 / 제약 (반드시 준수)

- **스택**: 순수 HTML + CSS + JS. **빌드 시스템 없음**(번들러/프레임워크 없음). 모든 함수는 전역, 플레인 `<script>` 로 로드.
- **네이밍**: 함수/변수 `snake_case`(이 프로젝트 기존 컨벤션). 2-space 인덴트. 주석은 한글/영어 줄 분리.
- **보안(CSP/SRI)**: 서버가 요청마다 CSP nonce 주입 + `script-src 'self' 'nonce-…' https://unpkg.com`.
  외부 스크립트는 **반드시 SRI(`integrity`) + `crossorigin="anonymous"`**. innerHTML 에 사용자/원격 데이터 금지(정적 리터럴만), 텍스트는 `textContent`.
- **격리(최우선)**: 비주얼 로직은 **신규 파일 1개**(`helios-scene.js`)에, CSS 는 `.helios*` 로 스코프. 전역 토큰/기존 컴포넌트 무수정.
  탭 등록 등 공유 지점은 "추가"만(기존 동작 변경 금지).
- **성능**: 메인 화면이 기본 진입이라 **무거운 의존성(Three.js ~605KB)은 지연 로드**해 헤더/탭이 먼저 렌더되게 한다.
- **접근성**: `prefers-reduced-motion` 존중(모션 생략 + Three.js 다운로드 자체를 생략하고 정적 화면). 로고는 키보드 접근 가능.

---

## 2. 디자인 레퍼런스 (Helios 풍)

- 어두운 배경 위 발광 입자(가산혼합)가 떠다니며 **구체/성운** 형태를 이룬다.
- 마우스 움직임에 부드럽게 반응(시차/기울기)하며 천천히 자전.
- 큰 타이포그래피 타이틀이 입자 위에 겹친다.
- **아래로 스크롤하면** 입자 배치가 다음 형태로 부드럽게 전이(morph)되고, 동시에 설명 문구가 바뀐다.
- 진입 시 **원형 프로그레스(퍼센트 카운트업)** 인트로.

---

## 3. 색상 팔레트 (★ 로그인 버튼 색 #6A61DE 기준 퍼플)

입자는 퍼플, 배경은 다크 테마와 **통일**(거의 검정). 녹색 등 하드코딩 금지 — palette prop 으로 주입, 아래를 기본값으로.

| 용도 | HEX | 비고 |
|------|-----|------|
| 입자 주조색 base | `#6A61DE` | 버튼 색 |
| 입자 발광 glow | `#8F88EE` | 밝은 변형(하이라이트) |
| 입자 딥 depth | `#4A43A8` | 멀리 있는 입자 |
| 배경 base | `#0a0e16` | 다크 테마 `--bg-page` 와 동일(통일) |
| 배경 보조 bgAlt | `#131927` | 다크 테마 `--bg-surface` 와 동일 |
| 텍스트 | `#FFFFFF` | |
| 텍스트 보조 | `#B8B2E6` | 주조색 옅은 변형 |

> 입자 색은 깊이(z)에 따라 `depth(#4A43A8) → base(#6A61DE) → glow(#8F88EE)` 3-stop 그라데이션.

---

## 4. 기능 요구사항 (구현된 스펙)

### 4.1 진입 / 내비게이션
- 메인 화면은 **기본 진입(랜딩)**. clean URL 로 열면 이 화면이 뜬다.
- 헤더 **로고 클릭(+Enter/Space)** → 메인 화면으로 복귀.
- 메인 화면은 시장 탭 바의 탭이 **아니다**(로고로만 진입). 시장 데이터는 별도 탭으로.
- 활성 시 `<body>` 에 `is-home` 클래스 → 메인에선 차트 컨트롤(2차 툴바) 숨김, 1차 툴바는 비고정(스크롤 시 자연스럽게 사라짐).

### 4.2 파티클 씬
- 입자 **~3600개**, `BufferGeometry` + `Points` + `PointsMaterial`(AdditiveBlending, `sizeAttenuation`, `vertexColors`, soft 가우시안 스프라이트 텍스처).
- 형태 3종: **구체(fibonacci sphere) ↔ 나선 은하 ↔ 토러스**. 모두 동일 개수의 `Float32Array(count*3)` 로 생성해 1:1 모핑.
- **시드 PRNG(mulberry32)** 로 형태 생성 → 재진입 시 입자 위치 튐(pop) 없음.
- 색은 구체 깊이(z)로 고정 그라데이션(회전해도 안정적 + 성능).
- 불투명 다크 배경(`renderer.setClearColor(bg)`) + `FogExp2`(깊이감).

### 4.3 인터랙션 / 모션
- **마우스 시차**: 포인터 위치를 기울기 목표로 lerp(자전과 분리: 안쪽 그룹=자전, 바깥 그룹=틸트).
- **자동 자전** + **미세 breathing**(`points.scale` 사인 펄스).
- 모두 부드럽게(보간). `prefers-reduced-motion` 이면 정적 1프레임만.

### 4.4 스크롤 구동 모핑 (영상의 "스크롤 시 변화")
- **스크롤 핀 히어로**: `.helios__track`(height 300vh, 스크롤 거리 확보) 안에 `.helios__stage`(`position: sticky; top:0; height:100vh`).
- 페이지 스크롤 진척도(트랙 rect 기반, 0..1)를 SCROLL_LERP 로 보간 → 형태 블렌딩 구동.
- **스태거 모핑**: 입자마다 약간의 지연(stagger)을 줘 우르르 흐르듯 자연스럽게 전이.
- 성능: 진척도가 의미있게 변할 때만 위치 재계산(dirty-check).

### 4.5 스크롤 내러티브 (프로젝트 설명)
- 입자 배경(sticky) 위에 **챕터 패널**이 스크롤 진척도에 따라 **크로스페이드**.
- 챕터 0 = 히어로(타이틀 **"Market Point"** + 태그라인). 챕터 1~N = 프로젝트 설명(제목+본문).
- 각 챕터는 자신의 center 진척도에서 가장 진하고 멀어질수록 사라진다(JS 가 opacity 구동, 스크롤 보간으로 부드럽게).
- 챕터 내용(예시, 실제 프로젝트 기능 기반):
  1. "한 곳에서 모든 시장" / "지수·환율·원자재·선물·국채·종목·코인을 실시간 차트로"
  2. "깊이 있는 분석" / "이동평균·볼린저·RSI·MACD, 수익률·비교, CSV 내보내기"
  3. "당신에게 맞게" / "즐겨찾기·URL 공유·4개 언어·다크 모드"

### 4.6 시네마틱(발광)
- **UnrealBloom 포스트프로세싱**(밝은 입자 주변 부드러운 번짐) — best-effort. 사용 가능하면 `EffectComposer + RenderPass + UnrealBloomPass`, 실패 시 직접 렌더로 폴백(씬은 항상 동작).
- 파라미터(기준): strength `0.82`, radius `0.55`, threshold `0.12`. bloom 사용 시 픽셀비 상한 2.

### 4.7 인트로
- 원형 프로그레스 링 + 퍼센트 0→100 카운트업 → 완료 시 인트로 페이드아웃 + 챕터(히어로) 페이드인. 스크롤 힌트 셰브론(스크롤 시작 시 숨김).

### 4.8 성능 / 격리 / 라이프사이클
- **지연 로드**: 진입 즉시 CSS **포스터**(배경+스피너+타이틀) 표시 → `requestIdleCallback`(폴백 `setTimeout`) 후 Three.js + bloom 로드 → 씬 빌드(포스터 교체). 첫 페인트(헤더/탭) 비차단.
- **reduced-motion**: Three.js(~605KB) **다운로드 생략**, 포스터를 최종 정적 화면으로 유지.
- **teardown**: 메인 화면 이탈 시 `destroy()` — rAF 취소, pointer/resize observer 해제, geometry/material/texture/renderer/composer dispose + `forceContextLoss()`, 컨테이너 비우기. (재진입 시 재빌드)

---

## 5. 의존성 / 로딩 (Three.js r137 UMD + 포스트프로세싱)

> ES 모듈 마이그레이션 없이 **글로벌 빌드**(window.THREE) 사용. 모두 unpkg + SRI 로 **동적 lazy-load**.

| 파일 | URL | 용도 |
|------|-----|------|
| three.min.js | `https://unpkg.com/three@0.137.5/build/three.min.js` | 코어(UMD, window.THREE) |
| CopyShader / LuminosityHighPassShader | `…/examples/js/shaders/*` | bloom 의존 셰이더 |
| Pass / ShaderPass / MaskPass / RenderPass / EffectComposer / UnrealBloomPass | `…/examples/js/postprocessing/*` | bloom 파이프라인 |

- 로드 순서: 코어 → (shaders → Pass → ShaderPass → MaskPass → RenderPass → EffectComposer → UnrealBloomPass).
- 각 스크립트에 **해당 버전의 SRI(sha384) + crossorigin** 필수. (버전 고정; CDN 변조 차단.)
- bloom 8개 파일은 **best-effort**: 하나라도 실패하면 bloom 없이 진행(씬 정상).

---

## 6. 파일 구조 / 통합 지점

- **`helios-scene.js`** (신규, 완전 격리)
  - `ensure_three_loaded()` → Promise<THREE> (1회 주입, 재시도 허용)
  - `ensure_bloom_loaded()` → Promise<boolean> (순차 로드, best-effort)
  - `helios_render_poster(container, {palette, title, subtitle})` — 지연 로드 전 정적 포스터
  - `create_helios_scene(container, options)` → `{ destroy() }` ← **유일한 씬 진입점**
  - 내부: 형태 생성(시드), 스프라이트, fog, bloom 셋업(try/catch), 스크롤 진척도, 챕터 opacity 구동, 인트로, rAF 루프.
- **`widgets.js`** (통합)
  - `HOME_SECTION = 'visual'` 상수. `build_section` dispatch map 에 등록.
  - `build_visual_section(grid)`: 포스터 표시 → (reduced 면 종료) → 지연 로드 → `create_helios_scene` 호출(+`teardown_visual`).
  - `initialize_home_link()`(로고 클릭→홈), `apply_active_tab` 에서 `body.is-home` 토글 + 이탈 시 teardown, 기본 진입을 홈으로.
- **`index.html`**: 클릭 가능한 로고(`#home-link` role=button), `data-tab-section="visual"` 섹션 + `data-grid="visual"`, `helios-scene.js` 스크립트(widgets.js 앞).
- **`styles.css`**: `.helios*` 스코프 — `.helios__track`/`.helios__stage`(sticky)/`.helios__canvas`/`.helios__chapters`/`.helios__chapter(-h/-b)`/`.helios__intro`/ring/`.helios__scroll-hint`/`.helios__poster`/상태. `.is-home` 규칙.
- **`i18n.js`**: 4개 언어(ko/en/ja/zh) — `nav.home`, `visual.title`(="Market Point"), `visual.subtitle`, `visual.ch1~3.h/.b`, `visual.loading`, `visual.failed`.

---

## 7. 진입점 인터페이스 (계약)

```js
// 색은 palette 로 주입(하드코딩 금지). 반환 핸들의 destroy() 로 자원 전량 해제.
create_helios_scene(container, {
  palette,            // { base, glow, depth, bg, bgAlt, text, textMuted } (생략 시 §3 기본값)
  title,              // 히어로 타이틀 (= "Market Point")
  subtitle,           // 히어로 태그라인
  chapters            // [{ h, b }, …] 스크롤 설명 챕터 (히어로 다음 균등 배치)
}) // → { destroy() }
```

---

## 8. 튜닝 상수 (기준값)

```
PARTICLE_COUNT 3600 · SPHERE_RADIUS 1.7 · PARTICLE_SIZE 0.05 · CAMERA_Z 4.4
AUTO_ROTATE_SPEED 0.0009 · TILT_STRENGTH 0.28 · POINTER_LERP 0.05
SCROLL_LERP 0.08 · SCROLLED_THRESHOLD 0.04 · MORPH_EPSILON 1e-4 · STAGGER_MAX 0.25
BREATHE_SPEED 0.00045 · BREATHE_AMP 0.018 · FOG_DENSITY 0.085 · MAX_PIXEL_RATIO 2
INTRO_DURATION_MS 1700 · SPRITE_SIZE 128
BLOOM_STRENGTH 0.82 · BLOOM_RADIUS 0.55 · BLOOM_THRESHOLD 0.12
CHAPTER_HALF 0.3 (챕터 크로스페이드 폭) · 트랙 height 300vh
```

---

## 9. 수용 기준 (검증)

Playwright e2e 로 다음을 보장(서버 떠있는 상태에서 `node test_features.js`):
- `home:default-landing` — clean 로드 시 `body.is-home`(메인 화면 기본 진입).
- `home:no-visual-tab` — 시장 탭 바에 visual 탭 없음.
- `home:scene-or-fallback` — Three.js 로드 후 `.helios__canvas` 생성(또는 WebGL 불가 시 안내).
- `home:scroll-track-present` — `.helios__track` 존재(스크롤 모핑용).
- `home:title-market-point` — 히어로 타이틀 === "Market Point".
- `home:narrative-chapters` — `.helios__chapter` ≥ 4 (히어로 + 설명 3).
- `home:torn-down-on-leave` — 시장 탭 이동 시 `is-home` 제거 + 씬 teardown(data-built null).
- `home:logo-returns` — 로고 클릭 시 홈 복귀.

품질: `node -c` 전체 통과, 회귀 0, CSP/SRI 무손상, reduced-motion 시 다운로드 생략.

---

## 10. 한계 / 후속 (선택 확장)

- 라이브 데이터 비연동(순수 데코). 라이트 테마에서도 히어로는 다크(의도) — 별도 라이트 변형은 후속.
- 더 사실적으로: GPU 셰이더 기반 **곡선노이즈(curl-noise) 유기적 드리프트**, **피사계심도(DoF/Bokeh)**, ES 모듈 + 최신 Three.js 포스트프로세싱.
- 형태/문구 추가 시: 형태 배열 + 챕터 배열 + i18n 키만 추가하면 균등 배치/크로스페이드 자동 확장.
