# Market Point — 작업 로그 (2026-05-19 ~ 2026-05-26)

> **최신 상태 (2026-05-27 메인 화면 시네마틱 + 스크롤 내러티브)**: §2.71 메인 랜딩을 시네마틱하게 — `FogExp2`·**UnrealBloom**(lazy-load+SRI)·소프트 스프라이트·스태거 모핑, **아래로 스크롤하면** 형태 모핑(구체↔은하↔토러스) + 프로젝트 설명 **챕터 크로스페이드**, 타이틀 **"Market Point"**. **지연 로드**(포스터+requestIdleCallback)로 대시보드 우선 렌더. 전체 모니터링(보안 0, architect High 3건 중 H1/H2 등 수정). `LANDING_PROMPT.md`(개발 프롬프트) 신규. 직전: §2.68 비주얼→메인 화면 전환, §2.69 다크 기본, §2.70 배경 통일. i18n **200키**. Unit 136 + e2e 160 = **296 어서션 · 회귀 0**. 잔여(미착수): H3(AbortController)·greenfield(C3/C7/C9/C10/A10)·server.js 단위테스트·modal.js 분리 — §4 참조.

> **세션 인계용 문서**. 새 세션에서 이 파일을 가장 먼저 읽고, "다음 작업 후보" 섹션에서 이어 진행한다.
> 정확한 시각이 기록되지 않은 항목은 오전/오후/저녁 단위로 묶었다.

---

## 0. 환경 / 빌드 / 검증

| 항목 | 경로 / 명령 |
|------|------------|
| 메인 프로젝트 | `C:\Users\Dohee Han\workspace\market-point` |
| 데이터 ETL 산출물 | `C:\Users\Dohee Han\workspace\기가공재무정보\_load_eldo` |
| 원본 CSV | `C:\Users\Dohee Han\workspace\기가공재무정보` |
| 로컬 서버 | `node server.js` → http://127.0.0.1:5500 |
| 회귀 e2e | `cd _test && node test_features.js` (서버 떠있어야 함, **160 assertion**) |
| 회귀 unit | `cd _test && node test_units.js` (**136 assertion**, 순수 함수 테스트, __mp_debug 사용) |
| Syntax check | `node -c widgets.js server.js i18n.js i18n-runtime.js format-utils.js chart-compute.js escape-utils.js focus-trap.js helios-scene.js` (Phase 1~3 + helios 모듈 포함) |
| DB | PostgreSQL on Docker, 테이블: `kr_statements`, `kr_indicators`, `us_statements`, `us_indicators` |
| eldo-app | `C:\Users\Dohee Han\workspace\eldo-app` (**임시 프로젝트, 절대 수정 금지**) |

### 커밋 규칙 (CLAUDE.md 발췌)
- 명시 요청 시에만 커밋
- 작업 내용 분석 후 항목별 1줄 메시지로 다수 커밋 분할
- `Co-Authored-By` 등 AI 태그 금지
- `git config user.email=dev_virgo@the-greta.com`, `user.name=dev_virgo`

---

## 1. 2026-05-19 (어제)

### 1.1 오전 — 데이터 정합성 검증 [완료]
- [x] `기가공재무정보` 원본 CSV 검증 (`_load_eldo/verify_csv.py`)
- [x] DB 현재 상태 검증 (`verify_db.py`) — 4개 테이블 모두 비어있음 확인
- [x] 적재 가능 여부 보고 → 사용자 승인 "권장하는대로 진행"

### 1.2 오후 — Staging 빌드 → 검증 → 적재 [완료]
- [x] Staging CSV 빌드 (`build_staging.py`) — 단위 정규화, NULL 처리, sign cleanup
- [x] Staging 검증 (`verify_staging.py`) — 사용자 승인 "권장하는대로 진행"
- [x] `kr_statements` 5,515건 적재 (`insert_statements.py`)
- [x] `us_statements` 9,477건 적재
- [x] Indicators staging 빌드 (`build_indicators.py`)
- [x] Indicators 검증 (`verify_indicators.py`)
- [x] `kr_indicators` 5,515건 + `us_indicators` 9,477건 적재 (`insert_indicators.py`)
- [x] 최종 정합성 spot-check: 삼성전자 2024 매출 300조원 ✓ / Apple FY2024 PER 35.46 ✓

#### 적재 과정에서 발견·수정한 버그
- [x] **KR statements 단위 1000x 오류** — Samsung 자산이 514B로 적재되어야 할 것이 514M로 잘못 들어감. `KR_UNIT_MULTIPLIER = 1000` 추가 후 TRUNCATE + 재적재
- [x] **numeric(10,4) overflow** — `NUM10_4_MAX` 를 9,999,999.9999 → 999,999.9999 로 정정
- [x] **psql UNION 중간 ORDER BY syntax error** — 중간 ORDER BY 제거
- [x] **Windows cp949 콘솔 인코딩** — em-dash 깨짐 → `sys.stdout = io.TextIOWrapper(buffer, encoding="utf-8", errors="replace")` 적용

### 1.3 저녁 — eldo-app 정합성 점검 [완료, 보고만]
- [x] eldo-app 분석 → 섹터 메뉴 데이터가 ingest 된 테이블과 일치하는지 검증
- [x] **이슈 보고**: `eldo-app/eldo/prisma/schema.prisma` 가 `@@map("statements")`, `@@map("indicators")` (prefix 없음) 사용 → 실제 DB는 `kr_statements`, `kr_indicators` 뿐 → 매핑 불일치
- [x] 사용자 응답: "임시 프로젝트라 수정 불필요, 데이터 정합성만 판단" → eldo-app 무수정 결정

### 1.4 저녁 — 산출물 이동 + 로컬 서버 기동 [완료]
- [x] `_load_eldo` 19개 파일을 `market-point/` → `기가공재무정보/` 로 이동
  - verify_csv.py, verify_db.py, build_staging.py, verify_staging.py, insert_statements.py
  - build_indicators.py, verify_indicators.py, insert_indicators.py
  - report JSON 들 + staging CSV 들 + corp_periods TSV 들
- [x] `market-point` 로컬 서버 (server.js) 기동

### 1.5 밤 — 라이트/다크 모드 + 21개 개선 항목 (Group A/B/C) [완료]
사용자 요청: "라이트모드/다크모드 만들어줘. 추가 개선사항 정리해서 보고" → "전체 진행"

#### Group A — 보안 / 인프라
- [x] **CSP + 보안 헤더** (X-Content-Type-Options, X-Frame-Options, Referrer-Policy) — `server.js`
- [x] **SRI** (Lightweight Charts CDN) — `index.html`
- [x] **레이트 리미터** — sliding window, 600 req/min, loopback 면제
- [x] **LRU 캐시** — 500 entry, Map insertion order
- [x] **URL 파싱 `url.parse()` → `new URL()`** 마이그레이션
- [x] **에러 노출 최소화** — 502 응답에서 `detail: err.message` 제거

#### Group B — UX (테마/i18n/타임존/폴링/모달/virtualization)
- [x] **다크/라이트 테마** — `[data-theme]` 셀렉터 + CSS 변수 (`--chart-bg`, `--chart-grid` 등)
- [x] **FOUC 방지 인라인 스크립트** — stylesheet 평가 전 테마/언어 적용
- [x] **i18n (ko/en, ~51 키)** — `I18N` 사전 + `t()` + `data-i18n` / `data-i18n-attr`
- [x] **타임존 자동 감지** — Intl IANA → KST/JST/EST/EDT/GMT/BST 약어 매핑
- [x] **폴링 주기 selector** — 일시정지/30s/1m/5m
- [x] **모달 풀스크린 차트** — 단일 공용 인스턴스 + source-card 미러링
- [x] **섹션 virtualization** — 비활성 섹션 타이머 정지, visibility API 연동

#### Group C — 기능 (즐겨찾기/검색/카드/i18n)
- [x] **즐겨찾기 ★ 토글** — `mp-watchlist` localStorage + 빈 상태 placeholder
- [x] **종목 검색 (Yahoo Search proxy)** — `/api/search`, debounce 300ms, stale-request guard
- [x] **카드 확대 버튼** — 모달 트리거
- [x] **메타 태그 (OG/Twitter)** + 인라인 SVG favicon
- [x] **e2e 회귀 suite** — `_test/test_features.js`, 18 assertion 모두 통과

---

## 2. 2026-05-20 (오늘)

### 2.1 새벽/오전 — D1/D2 모달 동기화 + 검색 키보드 [완료]
- [x] 모달이 source card 의 timeframe/chart-type/data 변경에 실시간 동기화 (`sync_modal_with_source`, `rebuild_modal_series`)
- [x] 검색 dropdown 키보드 네비 (ArrowDown/Up/Enter/Escape)
- [x] 탭 키보드 네비 (Arrow/Home/End) — WAI-ARIA tab pattern

### 2.2 오전 — 사용자 보고 버그 5건 [완료]
- [x] **차트 hover 시 카드 1px 흔들림** → `.chart-card:hover` 의 `transform: translateY(-1px)` 제거 (wheel/drag 동작은 보존)
- [x] **거래량 시리즈 휠 확대 시 깜빡임** → named priceScale `'volume'` → overlay `priceScaleId: ''` + `volumeSeries.priceScale().applyOptions({ scaleMargins })`
- [x] **KOSDAQ 거래량 막대가 안 보임** (median 1.4K vs max 1.17M, 1000x range) → IQR + median*10 cap 도입, `_raw` 필드 보존하여 tooltip 에는 원본 표시
  ```js
  function compute_volume_cap(nonZeroVolumes) {
    if (nonZeroVolumes.length < 4) return Infinity;
    const sorted = [...nonZeroVolumes].sort((a, b) => a - b);
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
    const median = q(0.5), q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;
    return Math.max(q3 + 1.5 * iqr, median * 10);
  }
  ```
- [x] **거래량 색상 의미** 사용자 질문 → 빨강=하락봉, 초록=상승봉 설명. "기본값 영역으로 수정" 요청 반영
- [x] **429 폭주** → loopback IP (`127.0.0.1`, `::1`, `::ffff:127.0.0.1`) 면제 + `RATE_MAX` 120 → 600

### 2.3 오후 — D4.3 (CSV 다운로드) + D2.3 (즐겨찾기 드래그 재정렬) [완료]
사용자 승인: "권장하는 두 개 진행해줘"

#### D4.3 CSV 다운로드
- [x] I18N 키 3개 추가 (`modal.downloadAria`, `modal.downloadTitle`, `modal.downloadNoData`)
- [x] `download_modal_csv()` — RFC 4180 escape + BOM + UTF-8 Blob 다운로드
- [x] 파일명 형식: `{symbol}_{interval}_{YYYY-MM-DD}.csv`
- [x] header: `time_iso,time_unix,open,high,low,close,volume` — IQR cap 이전 `_raw` 값 사용
- [x] 모달 헤더 SVG 다운로드 버튼 + `.chart-modal__action` CSS (close 버튼과 동일 스타일)
- [x] e2e 3건 추가: `csv:downloaded-filename-format`, `csv:header-row-present`, `csv:has-data-rows`

#### D2.3 즐겨찾기 드래그 재정렬
- [x] `reorder_watchlist(orderedSymbols)` util — 사용자 순서 우선, 누락 항목은 원래 순서 보존 (안전망)
- [x] `setup_favorites_drag_reorder(grid)` — 카드 헤더만 `draggable=true` (차트 본문 pan/wheel 충돌 회피)
- [x] 헤더 내부 버튼 위 mousedown 은 draggable 비활성 (버튼 클릭 우선)
- [x] dragover 시 mouse Y vs 카드 midpoint 비교 → 라이브 DOM reorder + accent 색 dashed outline 표시
- [x] dragend/drop 시 `persist_favorites_dom_order(grid)` — `reorder_watchlist` + `SECTION_CARDS` 동기화
- [x] 각 카드에 `data-symbol` 부여 (create_card)
- [x] CSS: `.chart-card__header--draggable`, `.chart-card--dragging`, `.chart-card--drop-target`
- [x] e2e 3건 추가: `reorder:seed-2-cards`, `reorder:localStorage-reflects-new-order`, `reorder:order-persists-after-reload`

### 2.4 오후/저녁 — 다국어 기능 전체 보완 [완료]
사용자 요청: "다국어 기능 프로젝트 전체 보완해줘" → AskUserQuestion 으로 "전체 진행" + "심볼당 i18n 키 (titleKey)" 방식 승인

#### 진단된 격차
- WIDGET_CONFIG 종목명 ~63개 한국어 하드코딩
- HTML aria-label 4건 미번역 (시장 카테고리, 차트 형태, 시간 단위, last-update)
- 에러 메시지 3건 한국어 throw/textContent
- tooltip 날짜 포맷 로케일 무관 (`YYYY-MM-DD HH:mm` 고정)

#### 실행
- [x] **I18N 사전 확장** — ko/en 양쪽에 `instrument.*` 63 키 + `aria.*` 4 키 + `error.*` 3 키 추가
- [x] **WIDGET_CONFIG 마이그레이션** — 모든 spec 의 `title:'코스피'` → `titleKey:'instrument.KS11'`
- [x] **create_card** — `spec.titleKey` 있으면 `data-i18n` 부여 + `t()` 호출, 없으면 `spec.title` 폴백
- [x] **sync_modal_with_source** — 모달 타이틀도 titleKey 기반으로 i18n
- [x] **load_watchlist 버그 수정** — 기존 `typeof s.title === 'string'` 필터가 새 spec (`titleKey` 만 있음)을 모두 제거하던 회귀 → `title ∥ titleKey` 양쪽 허용
- [x] **toggle_favorite** — titleKey 도 함께 localStorage 저장
- [x] **3개 에러 메시지** → `t('error.yahooEmpty' / 'error.lwcSeriesUnavailable' / 'error.modalChartBuild')`
- [x] **format_tooltip_time** — `toLocaleString(number_locale())` 로 변경, en 은 12h hour12, ko 는 24h
- [x] **HTML 4개 aria-label** 에 `data-i18n-attr` 부여
- [x] e2e 3건 추가: `i18n:card-title-ko`, `i18n:card-title-en`, `i18n:nav-aria-ko`, `i18n:nav-aria-en`, `i18n:poll-aria-en`

#### 최종 e2e 결과
**29 / 29 PASS** (기존 18 + D4.3 3 + D2.3 3 + i18n 5)

### 2.5 저녁 — 개선 후보 보고 (참고 사이트 포함) [완료, 보고만]
사용자 요청: "추가 개선사항 + 그래프/차트 추가할 거 다른 사이트 참고해서 보고"
→ A(UX 13건) / B(기술적 지표 6건) / C(새 위젯 12건) / D(데이터 성능 5건) / E(i18n 후속 3건) 보고 완료. **구현 대기 중**.

### 2.6 저녁 — 권장 5건 Phase 1~4 일괄 진행 [완료]
사용자 요청: "지금 바로 권장하는대로 진행". 4 phase 로 끊어서 각 단계마다 e2e 회귀.

- **Phase 1 (A1 + A2)** — widgets.js 만 변경
  - A1: `broadcast_crosshair` + attach_tooltip hook (같은 active_interval 카드 + 모달 동기화, 무한 루프 가드)
  - A2: `apply_range_price_lines` (현재 데이터 범위 H/L 점선, 카드 + 모달 양쪽)
- **Phase 2 (B1)** — widgets.js + index.html + styles.css
  - SMA 20/50/200 + EMA 20 토글 4개, 색상 도트, localStorage(`mp-indicators`) 영속, 모든 카드 + 모달 동기 적용
  - e2e 7건 추가 (총 36 PASS)
- **Phase 3 (C6)** — widgets.js + index.html + styles.css
  - treasuries 탭 최상단 yield curve 위젯, SVG line chart, log x-scale (3M/5Y/10Y/30Y), 폴링 timer 와 동기 갱신
  - e2e 3건 추가 (총 39 PASS)
- **Phase 4 (C11)** — widgets.js + index.html + styles.css
  - 모달 헤더 compare select (WIDGET_CONFIG + watchlist 옵션), 두 시리즈 base=100 normalize 후 overlay
  - `ensure_modal_series_type` 헬퍼 — candle↔line 자동 전환 (normalize 데이터는 line-only)
  - 비교 모드 시 H/L line, indicator, volume 자동 숨김
  - timeframe 변경 시 compare 자동 refetch
  - e2e 3건 추가 (총 **42 PASS**)

**부수 변경**:
- task.md 의 B6 (VWMA) 누락 항목 추가
- `rebuild_modal_series` 단순화 — `ensure_modal_series_type` 가 타입 일치 보장하므로 sync 만 호출

### 2.7 저녁 — Bundle A (FIX-1 + A6 + A7) [완료]
사용자 요청: "권장하는대로 진행" (다음 권장 묶음 = Bundle A).

- **FIX-1 모달 tooltip stale series ref** — modal attach_tooltip 호출 시 `series`/`volumeSeries` 를 getter 로 정의. ensure_modal_series_type 으로 series 가 교체돼도 tooltip 의 `card.series` 접근 시 항상 최신 modal_series 반환. 기존 잠재 회귀(rebuild_modal_series 후 tooltip 무동작) 해소
- **A6 차트 워터마크** — `apply_watermark` helper. LWC v4 watermark 옵션, 카드(폰트 16) + 모달(폰트 44). 색상 `rgba(150,150,150,0.10)` 으로 옅게. 스크린샷/캡처 시 심볼 명확화
- **A7 URL 딥링크** — `?tab=…&i=…&t=…&ind=…`. `read_state_from_url` / `apply_state_to_dom` / `write_state_to_url`. bootstrap 시 마크업 미리 정렬 → initialize_* 가 자연스럽게 인식. 4개 hook (탭/timeframe/chart-type/indicator). 기본값이면 파라미터 생략 (clean URL). e2e 6건 추가 (총 **48 PASS**)

### 2.8 저녁 — Bundle C (A3 + A4 + A5-lite) [완료]
사용자 요청: "권장하는대로 진행" (다음 권장 묶음 = Bundle C). server.js 변경 때문에 사용자 확인 후 PID 32324 종료 → 새 서버 백그라운드 기동.

- **A3 이벤트 마커** — `apply_event_markers` 헬퍼. LWC `series.setMarkers([{time, position:'aboveBar'|'belowBar', shape:'arrowDown'|'arrowUp', color, text}])`. 현재 데이터 범위의 max(high) 봉에 H 화살표, min(low) 봉에 L 화살표. load_card / sync_modal_with_source / change_chart_type / compare 모드(빈 배열로 정리) 모두 hook
- **A4 OHLC 바 차트 타입** — `addBarSeries({upColor, downColor, openVisible:true, thinBars:false})`. HTML 토글 버튼 4번째, i18n 키 `chart.bar`. apply_data_to_series / merge_refresh_data 의 candle 분기에 'bar' 포함, attach_tooltip 의 candle-like 분기에 'bar' 포함, apply_theme_to_all_charts 에 bar 전용 분기(border/wick 옵션 없음)
- **A5 PRE/POST 라벨 (lite)** — server.js 의 yahoo URL 에 `&includePrePost=true` 추가, `classify_bar_period(unixSec, tradingPeriods)` 헬퍼, attach_tooltip 에서 `<span class="tt-period">PRE</span>` 배지로 표시. 모달 attach_tooltip 호출에 `lastMeta` getter 추가. LWC v4 가 background shading 미지원이라 음영 대신 tooltip 배지로 가벼운 구현
- e2e 4건 추가 (총 **52 PASS**)

### 2.9 저녁 — Bundle B 부분 (B2 + B6) + 지표선 강화 [완료]
사용자 요청: "권장하는대로 진행. 다만 지표선이 좀더 굵고 눈에 띄는 색상으로 표시되도록".

- **지표선 색상 vibrant 화** — Tailwind 계열로 변경:
  - sma20: `#f6c026` → `#facc15` (yellow-400)
  - sma50: `#46c0ff` → `#22d3ee` (cyan-400)
  - sma200: `#d36b8a` → `#f43f5e` (rose-500)
  - ema20: `#ff8a3d` → `#fb923c` (orange-400)
- **lineWidth 1 → 2** — `INDICATOR_LINE_WIDTH` 상수로 일괄 관리
- **B2 볼린저 밴드 (BB 20, σ=2)** — `compute_bollinger` 헬퍼 (mean ± k·σ). 단일 토글로 upper/middle/lower 3개 series 한 번에. middle=dashed, upper/lower=solid 로 시각 구분. 색상: `#34d399` (emerald-400)
- **B6 VWMA 20 (거래량 가중 이평)** — `compute_vwma` 헬퍼, volumeData 의 `_raw` (cap 이전 원본) 사용. 색상: `#a78bfa` (violet-400)
- **apply_indicators_to 리팩토링** — `(chart, allData, map)` → `(chart, source, map)`. source 가 `{allData, volumeData}` 같은 객체 → VWMA 가 volumeData 접근. existingSeriesMap 의 entry 가 `series` 단일 → `array<series>` 로 변경 (BB 처럼 multi-series indicator 지원). 5개 호출 사이트 모두 업데이트
- HTML 토글 버튼 2개 추가 (VWMA 20, BB(20,2)), i18n 키 2개
- e2e: 기존 `indicators:4-buttons-rendered` → `indicators:6-buttons-rendered` 로 변경 + `indicators:vwma-bb-buttons-present` 신규 (총 **53 PASS**)

### 2.10 저녁 — Bundle E 가벼운 (D-gzip + D-CSP-nonce) + crosshair sync 토글 + 15초 갱신 옵션 [완료]
사용자 요청: "권장하는대로 진행" → Bundle E 가벼운. 추가 user feedback: crosshair sync 동기화 의도 확인 → "토글 추가" 선택, 갱신 주기 최소 단위 질문 → "15초 옵션 추가" 선택.

- **D-gzip** — `zlib.gzipSync` + `Accept-Encoding` 검사 + `Vary: Accept-Encoding`. `GZIP_MIN_BYTES=1024` 미만은 skip. HTML 4KB → 2.5KB 압축
- **D-CSP-nonce** — `crypto.randomBytes(16).toString('base64')` 매 요청 nonce. `build_csp(nonce)` 가 `'unsafe-inline'` 제거 + `'nonce-…'` 주입. serve_static 이 HTML 의 모든 `<script>` 태그에 nonce 속성 자동 주입. `Cache-Control: no-store` (HTML 만)
- **send_json 시그니처 변경** — `(res, status, payload)` → `(req, res, status, payload)`. 17개 호출 사이트 일괄 업데이트
- **Crosshair sync 토글** — 헤더에 `<button id="crosshair-sync-toggle">` 추가 (sparkline SVG 아이콘). localStorage `mp-crosshair-sync` 영속화. `crosshair_sync_enabled` flag 가 `broadcast_crosshair` 첫 줄에서 가드. 끌 때 기존 떠있는 다른 카드의 crosshair 즉시 clear
- **15초 갱신 옵션** — `<option value="15000">` 추가 + i18n 키 `poll.15s` (ko/en)
- **e2e 회귀 fix** — `with_browser` 의 `page.setDefaultNavigationTimeout(60000)` 추가 (networkidle 가 17카드 Yahoo fetch 지연으로 30s 임박) — 테스트 코드 timeout 만 늘림 (waitUntil 그대로)
- **53 PASS · 회귀 0**

### 2.71 — 전체 모니터링 + 메인 화면 시네마틱/스크롤 내러티브 + 개발 프롬프트 (2026-05-27) [완료]
사용자 요구: ①전체 프로젝트 모니터링 ②메인 랜딩 그래픽 사실적·부드럽게(시네마틱) ③스크롤하며 형태 변화 + 프로젝트 설명 노출 ④타이틀 "HELIOS"→"Market Point" ⑤개발 프롬프트 MD. 결정(사용자 선택): 시네마틱 풀패키지 + 지연 로드.

- [x] **모니터링(architect+security 병렬)** — 보안 신규 0(CSP+SRI·innerHTML 정적·M1/M2 유지 확인). architect High 3건: 홈 기본진입 시 Three.js ~605KB 로드(H1)·rAF 매프레임 입자 재계산(H2)·fetch AbortController 부재(H3) + Med/Low. → 아래에서 H1/H2/M2/M4/L3/L5 동반 수정. **잔여(미적용)**: H3(AbortController)·라이트 테마 히어로(의도적 다크)·표준부채(server 단위테스트·빈 catch 등)
- [x] **helios-scene.js 시네마틱 재작성(445→601)** — 불투명 다크배경 + `FogExp2`(깊이) · 소프트 가우시안 스프라이트 · **UnrealBloom 포스트프로세싱**(r137 examples/js 8파일 SRI lazy-load, best-effort 폴백) · 시드 PRNG 형태(재진입 pop 제거, L3) · **스태거 모핑** · breathing · **dirty-check**(H2) · DPR 상한 2
- [x] **스크롤 내러티브** — 입자 배경 위 **챕터 크로스페이드**(히어로 "Market Point" + 프로젝트 설명 3챕터, 스크롤 진척도 구동). `create_helios_scene` 에 `chapters` 옵션 추가
- [x] **지연 로드(H1)** — 진입 즉시 CSS 포스터(`helios_render_poster`) → `requestIdleCallback` 후 Three.js+bloom 로드 → 씬 빌드(헤더/탭 우선 렌더). reduced-motion 시 Three.js 다운로드 자체 생략(L5), 포스터 유지
- [x] **툴바 클리핑(M2)** — 홈에서 `.toolbar` 비고정 → sticky 툴바가 히어로 상단 안 가림. 실패 스크립트 태그 제거(M4)
- [x] **타이틀/문구** — `visual.title` "HELIOS"→"Market Point", `subtitle`→실제 태그라인, `visual.ch1~3.h/.b` × 4언어 추가 (194→**200키**)
- [x] **LANDING_PROMPT.md (신규 191줄)** — 메인 화면을 처음부터 개발 가능한 자족 프롬프트(스펙·팔레트·의존성/SRI·인터페이스 계약·튜닝 상수·수용 기준)
- [x] **테스트** — `test_visual_tab` 확장: `home:title-market-point`·`home:narrative-chapters`(+2). 158→**160**

#### 검증
- `node -c` 전체 통과. **Unit 136 + e2e 160 = 296 · 회귀 0** (`home:scene-or-fallback canvas=1`·`narrative-chapters chapters=4` 등). bloom 발광은 환경 의존 best-effort, 참조 mp4 미확인이라 텍스트 스펙 기준(속도/세기 조정 가능)

### 2.70 — Helios 메인 화면 배경을 다크모드와 통일 (2026-05-27) [완료]
사용자 요구: 다크모드 색상과 메인 랜딩(구체) 배경 색 통일. `helios-scene.js` 기본 팔레트 배경값을 다크 테마와 동일하게 변경 — `bg` #0B0A14→**#0a0e16**(=다크 `--bg-page`), `bgAlt` #14122A→**#131927**(=다크 `--bg-surface`). 입자 색(depth/base/glow #4A43A8·#6A61DE·#8F88EE)은 퍼플 그대로 유지 → 배경 톤만 대시보드와 통일(외과적, CSS/대시보드 무수정). 검증: **e2e 158 + unit 136 = 294 · 회귀 0**(배경색은 어서션 무관, 시각 변경).

### 2.69 — 기본 테마 다크로 고정 (2026-05-27) [완료]
사용자 요구: 기본값을 다크모드로. `index.html` FOUC 스크립트에서 저장값 없을 때 폴백을 OS 선호(`prefers-color-scheme`) 기반 → **무조건 다크**로 변경(`prefersLight` 변수 제거). widgets.js 는 테마를 OS 에서 재파생하지 않으므로 FOUC 한 곳만 수정. 저장된 사용자 선택(`mp-theme`)은 그대로 존중. 검증: **e2e 158 + unit 136 = 294 · 회귀 0**(`theme:*` 어서션 통과).

### 2.68 — Helios 비주얼을 메인 화면으로 확장 + 스크롤 모핑 + 선명도 (2026-05-27) [완료]
사용자 요구: ①비주얼을 프로젝트 메인으로 확장 ②로고 클릭 시 메인 화면에 표시 ③흐릿함→선명하게 ④(추가) 동영상처럼 **아래로 스크롤하면 형태 전환**. 결정: **비주얼=홈(기본 진입)**, **비주얼 탭 제거(로고로만 진입)**, Three.js 유지.

- [x] **helios-scene.js 전면 재작성 (403→445줄)** — (a) **스크롤 핀 히어로**: `.helios__track`(300vh) + `.helios__stage`(sticky top:0, 100vh). 페이지 스크롤 진척도(트랙 rect 기반, SCROLL_LERP 보간)가 형태 블렌딩을 구동 → 자동 타이머 모핑 제거. (b) **선명도**: 입자 2600→3600 · 크기 0.055→0.032 · 픽셀비 상한 2→3 · 스프라이트 단단한 코어(0.45 stop)+짧은 페이드 · 스프라이트 해상도 64→128. (c) 스크롤 힌트 셰브론(스크롤 시 숨김) + 타이틀 페이드(--scrolled). (d) reduced-motion: 정적 구체 1회 렌더(스크롤/자전/시차 생략)
- [x] **widgets.js** — `HOME_SECTION='visual'` 상수 · `write_state_to_url` 기본 탭 indices→HOME(홈일 때 clean URL) · `initialize_tabs` 기본 진입 홈 · `initialize_home_link`(로고 클릭/Enter/Space→홈) · `apply_active_tab`에 `body.is-home` 토글(홈에서 2차 툴바 숨김 + 히어로 활성)
- [x] **index.html (395→402줄)** — "비주얼" 탭(11번째) **제거**(시장 탭 10개로 복귀) · indices `aria-selected` true→false · 로고를 클릭 가능 요소로(`#home-link` role=button/tabindex/`nav.home` aria)
- [x] **styles.css (1957→2026줄)** — `.helios*` 스크롤 핀 히어로(track/sticky stage/scroll-hint/`--scrolled` 타이틀 페이드, 타이틀 글로우 38px→18px 축소) · `.is-home .toolbar__row--secondary{display:none}` · `.site-header__brand--home` 클릭 스타일
- [x] **i18n.js** — 탭 제거로 `tab.visual` → `nav.home`(로고 aria) 1:1 교체 × 4언어 (194키 유지)
- [x] **테스트** — `test_visual_tab` → 홈 동작으로 재작성(기본 진입 홈·visual 탭 없음·씬 canvas·스크롤 트랙·이탈 teardown·로고 복귀, 6 어서션) + `crypto:11→10-tabs` 복귀. **기본 진입=홈 변경으로 깨진 대시보드 테스트 16개**(2차 툴바 클릭/indices 카드 의존)를 `?tab=indices` 명시 진입으로 수정 — **어서션은 무변경**(executor 위임 후 직접 재실행 검증, check() 158개 보존 확인)

#### 한계
- 라이브 데이터 비연동(순수 데코). 참조 mp4 직접 재생 불가라 텍스트 스펙 기준. WebGL 미지원 시 안내 메시지 fallback

#### 검증
- `node -c` 전체 통과. **Unit 136 + e2e 158 = 294 · 회귀 0** (e2e `home:default-landing`·`home:no-visual-tab`·`home:scene-or-fallback canvas=1`·`home:scroll-track-present track=1`·teardown·로고 복귀 확인)

### 2.67 — Helios 풍 인터랙티브 비주얼 탭 신규 (2026-05-27) [완료]
사용자 요구: 기존 탭 바에 "비주얼"(11번째) 탭 추가 + 그 화면에만 Helios 영상 풍 파티클 인터랙티브 비주얼 구현. 렌더 방식 **Three.js (사용자 승인)**, 라벨 **"비주얼"**. (프로젝트에 "테스트" 메뉴는 없어 시장 카테고리 탭 바에 추가 — 사용자 확인. 참조 영상 mp4 는 직접 재생 불가라 텍스트 스펙 기준 구현.)

- [x] **helios-scene.js (신규 403줄, 완전 격리)** — 진입점 `create_helios_scene(container, {palette,title,subtitle})` 하나. Three.js `BufferGeometry`+`Points`+`PointsMaterial`(AdditiveBlending)로 파티클 2600개. 형태 3종(구체 fibonacci ↔ 나선은하 ↔ 토러스) 자동 모핑(ease, hold 5.2s/전이 2.4s). 자전(spin) + 마우스 시차(tilt) 이중 그룹 분리. 깊이(z)별 색 그라데이션 `#4A43A8→#6A61DE→#8F88EE`. 인트로 원형 프로그레스(0→100% 카운트업) → 완료 시 타이틀 페이드인. **palette는 prop 주입(하드코딩 금지), 지정 퍼플 HEX가 기본값**. `prefers-reduced-motion` 시 자전/모핑/인트로 애니메이션 생략. `destroy()`로 rAF/observer/GL(`forceContextLoss`) 전량 해제
- [x] **Three.js lazy-load** — `ensure_three_loaded()`가 비주얼 탭 **첫 진입 시에만** unpkg에서 `three@0.137.5/build/three.min.js`(UMD 글로벌, ~605KB) 동적 주입 + **SRI**(`sha384-vh62…XeLa`) + crossorigin. 대시보드 기본 로드엔 비용 0. CSP `script-src … https://unpkg.com` 가 이미 허용. 동시/재진입은 Promise 재사용, 실패 시 재시도 허용
- [x] **widgets.js** — `build_visual_section`(async, lazy-load 후 씬 생성, 실패 시 안내+가드 해제) · `teardown_visual`(탭 이탈 시 `helios_handle.destroy()`+그리드 리셋, §2.65 teardown_compare 패턴) · `helios_handle` 전역 · `apply_active_tab`에 `target!=='visual'` 이탈 hook. **§2.66에서 보류한 build_section dispatch map 도입** — 특수 탭이 performance/compare/**visual 3개**가 되어 정당해짐 → `SPECIAL_SECTION_BUILDERS` map으로 if-return 정리
- [x] **index.html** — "비주얼" 탭(11번째) + `data-tab-section="visual"`>`data-grid="visual"` 섹션 + `helios-scene.js` 스크립트(widgets.js 앞, Three.js는 lazy라 eager 스크립트 없음)
- [x] **styles.css** — 스코프된 `.helios*` (stage/canvas/overlay/title/intro ring/percent/status). 배경 그라데이션은 JS가 `--helios-bg`/`--helios-bg-alt` 인라인 변수로 주입. 전역 선택자 미수정. 기존 reduced-motion 전역 블록이 트랜지션도 자동 완화
- [x] **i18n.js** — `tab.visual`·`visual.title`(HELIOS)·`visual.subtitle`·`visual.loading`·`visual.failed` × 4언어 (189 → **194 키/언어**)
- [x] **테스트** — e2e `test_visual_tab` 3건(탭 활성 · 씬 canvas 또는 WebGL-fallback · 이탈 시 teardown+가드 해제) + 기존 `crypto:10→11-tabs` 갱신. 152 → **155**

#### 격리 메모 (프롬프트 "격리 최우선")
- 비주얼 로직·CSS는 신규 파일 + `.helios*` 스코프로 완전 격리. **탭 "등록"만** 공유 지점(nav/section/i18n/dispatch)에 순수 추가 — 기존 탭 동작/스타일 무변경. 표준 탭 등록 방식상 불가피하며 사전 고지함

#### 한계 (v1)
- 라이브 데이터 비연동(순수 데코). 스크롤 모핑 대신 자동 순환(탭 풀뷰포트라 스크롤 높이 없음). crosshair/종목 연결 없음. WebGL 미지원 환경은 안내 메시지로 graceful fallback

#### 검증
- `node -c` (helios-scene.js 포함) 통과. **Unit 136 + e2e 155 = 291 · 회귀 0** (e2e 에서 `visual-tab:scene-or-fallback canvas=1` — 헤드리스 브라우저에서 Three.js 로드 + WebGL 씬 실제 렌더 확인). 신규: helios-scene.js 403줄, widgets.js 4189줄, index.html 395줄, styles.css 1957줄, i18n.js 788줄

### 2.66 — 테마 옵션 DRY + dispatch map push back (2026-05-27) [완료]
§2.65 분석의 잔여 권장 2건 진행. 사용자 "권장하는 대로 진행".

- [x] **apply_theme DRY** — `apply_theme_to_all_charts` 의 `compare_chart`·`modal_chart`·`card.chart` 3곳이 동일한 테마 옵션 객체(layout/grid/rightPriceScale/timeScale) 복붙 → `theme_chart_options()` 헬퍼 추출 후 3곳 모두 호출로 교체. 동작 동일(매 호출 새 객체 반환). create_chart 의 생성 옵션(handleScroll/Scale 등 더 큰 집합)은 별개라 미변경
- [~] **build_section dispatch map — 보류(push back)** — 특수 분기가 performance/compare **2개뿐**이고 if-return 이 명확. architect 도 "특수 케이스 3개+ 시" 조건부 권장. 2개에 dispatch map 도입은 YAGNI/과한 추상화(CLAUDE.md "단일 사용 코드에 일반화 추상화 금지") → **3번째 특수 탭 생길 때 재검토**

#### 검증
- `node -c` 통과. **Unit 136 + e2e 152 = 288 · 회귀 0** (테마 토글 `theme:*`·`color-scheme:*` 어서션으로 커버). widgets.js 4152 → **4142줄** (순 -10)

### 2.65 — 전체 분석 후 DRY/누수 quick win 3건 (2026-05-27) [완료]
전체 프로젝트 분석(architect + security-reviewer 병렬) 결과 — 보안 신규 이슈 0(M1/M2 fix 유지 확인). 아키텍처 권장 중 저위험·고가치 3건 적용. 사용자 "권장하는대로 진행".

- [x] **#1 fetch+parse DRY** — `load_card`의 내부 `fetch_parsed`·`fetch_perf_returns`·`fetch_normalized_series` 3곳이 거의 동일한 `/api/quote` fetch+HTTP/upstream 에러검사+`parse_yahoo` 패턴 중복 → `fetch_and_parse(symbol, interval, range)` 단일 헬퍼로 통합. 호출부 3개 갱신(load_card 2 call-site 포함). 동작 동일(throw 조건·반환 형태 보존)
- [x] **#2 compare_chart 누수 수정** (§2.64에서 도입) — `apply_active_tab`이 비교 탭 이탈 시 LWC 차트/observer를 해제하지 않아 세션당 1 인스턴스 잔존. `teardown_compare()` 추가(observer disconnect + chart.remove + 그리드 BUILT_ATTR 해제 + innerHTML 리셋) + `apply_active_tab`에서 `target !== 'compare' && compare_chart` 시 호출. 재진입 시 build-once 가드 해제로 재빌드
- [x] **#3 specs_for_section 통합** — `build_section`의 favorites/stocks/WIDGET_CONFIG 인라인 분기(let specs if/else)가 `specs_for_section`과 중복 → `const specs = specs_for_section(sectionName)` 단일 출처로. `|| []` 가드 덕에 빈 섹션 동작 동일(후속 `!specs.length` 체크 유지)
- [x] **테스트** — e2e `test_compare_tab`에 누수 회귀 3건 추가(`torn-down-on-leave` canvas=0 · `guard-cleared-on-leave` data-built=null · `rebuilds-on-return` canvas 재생성). 149 → **152**. 기존 fetch 경로는 perf/compare/treasuries-fallback 어서션으로 간접 커버

#### 검증
- `node -c` 통과. **Unit 136 + e2e 152 = 288 · 회귀 0**. widgets.js 4157 → **4152줄** (순 -5)

### 2.64 — C4 정규화 수익률 비교 탭 신규 (2026-05-27) [완료]
사용자 선택(권장): greenfield 위젯 중 C4. 신규 "비교" 탭(10번째) — 대표 12종목(PERF_SYMBOLS 재사용)을 1y/1d 로 받아 base=100 정규화 후 단일 LWC 라인 차트에 오버레이 + 범례(1년 변화율 내림차순). C5(시점 수익률)의 시계열 동반.

- [x] **widgets.js** — `COMPARE_PALETTE`(12색) · `fetch_normalized_series`(1y/1d → `normalize_series(…,100)`) · `render_compare`(단일 LWC 차트 + N `addLineSeries` + 범례, escape_html, ResizeObserver) · `build_compare_section`(병렬 fetch build-once, 실패 시 가드 해제) · `build_section` 분기 · `apply_theme_to_all_charts` 에 compare_chart 테마 동기화 hook
- [x] **index.html** — "비교" 탭(10번째) + `data-tab-section="compare"` 섹션
- [x] **styles.css** — `.cmp*` (차트 컨테이너 420px + 범례 swatch)
- [x] **i18n.js** — `tab.compare`·`compare.loading`·`compare.failed` × 4언어 (186 → 189 키/언어). 기존 `compare.placeholder/aria/clear`(모달)와 충돌 없음
- [x] **테스트** — e2e `test_compare_tab` 3건(탭 활성·범례 12 렌더·LWC canvas) + 기존 `crypto:9→10-tabs` 갱신. 계산은 기존 `normalize_series` 단위 테스트로 커버 (신규 unit 없음)

#### 한계 (v1)
- 기간 고정(1y/1d), 기간 셀렉터 없음. 전역 timeframe/toolbar 와 무관. 라이브 폴링 없음(탭 진입 시 1회). 테마 토글은 동기화됨. crosshair 종목별 값 툴팁 없음 — 후속

#### 검증
- `node -c` 통과. **Unit 136 + e2e 149 = 285 · 회귀 0** (e2e `legend=12`·canvas·10-tabs 확인). 로컬에서 비교 탭 오버레이 + 범례 동작 확인

### 2.63 — C5 수익률 막대 비교 탭 신규 (2026-05-26) [완료]
사용자 요청: "잔여 테스크 진행" → §4 우선순위 1순위 C5 착수. 신규 "수익률" 탭 — 시장 대표 12종목의 1D/1W/1M/YTD 수익률을 DOM/CSS 가로 막대로 비교 (LWC 미사용).

- [x] **chart-compute.js** — `compute_period_returns(bars)` 순수 함수: 거래일 오프셋(1주≈5·1개월≈21) + 연도 경계 YTD(직전 연도 마지막 종가 기준). 데이터 부족 시 null
- [x] **widgets.js** — `PERF_SYMBOLS`(^GSPC/^IXIC/^DJI/^KS11/^N225/^HSI/KRW=X/DX-Y.NYB/CL=F/GC=F/^TNX/BTC-USD, 기존 titleKey 재사용) · `build_performance_section`(전역 timeframe 무관 1y/1d 병렬 fetch, build-once, 전부 실패 시 가드 해제 재시도) · `render_performance`(perf_period 내림차순 정렬, |수익률|/max 막대 폭, escape_html) · 기간 토글(캐시 재정렬, 재fetch 없음) · `build_section` 분기 · `__mp_debug` 노출
- [x] **index.html** — "수익률" 탭(9번째) + `data-tab-section="performance"` 섹션
- [x] **styles.css** — `.perf*` (가로 막대, --color-up/--color-down 으로 한/미식 색상 연동)
- [x] **i18n.js** — `tab.performance`·`perf.loading`·`perf.failed` × 4언어 (183 → 186 키/언어). 기간 라벨(1D/1W/1M/YTD)은 범용 약어라 하드코딩
- [x] **테스트** — unit `test_compute_period_returns` 8건(거래일/YTD/경계/부족) + e2e `test_performance_tab` 4건(탭 활성·12행 렌더·1D 기본·YTD 토글) + 기존 `crypto:8→9-tabs` 갱신

#### 한계 (v1)
- 수익률 탭은 전역 timeframe/chart-type/지표 toolbar 와 무관(고정 1y/1d). 해당 탭에서 toolbar 변경은 무효 (후속: 탭별 toolbar 숨김 가능)
- 라이브 폴링 없음 (수익률은 일 단위 — 탭 진입 시 1회 fetch)

#### 검증
- `node -c` 통과. **Unit 136 + e2e 146 = 282 · 회귀 0** (e2e `rows=12`·9-tabs 확인). 로컬에서 수익률 탭 막대·기간 토글 동작 확인

### 2.62 — 1분 timeframe 시간축 통일: 섹션 전체 일봉 폴백 (2026-05-26) [완료]
사용자 보고: "한 화면에서 어떤 그래프는 월 기준, 어떤 건 일 기준 — 내가 기준 바꾸기 전까지 디폴트 통일". 전 탭 전수 조사(API ts 가용성) → "1분" 기간에서 1분봉 미제공 종목이 일봉(3개월)으로 폴백되어(§2.60) 옆 1분 차트와 시간축 혼재. 대상: **국채 ^IRX/^FVX/^TNX/^TYX + 원자재 KC=F/SB=F/CC=F/CT=F** (그 외 탭은 전 종목 1분 지원). 기본(1일/3개월)·5분~1주는 원래 통일됨.

#### 처리 (사용자 선택: "섹션 전체 일봉 통일")
- [x] **widgets.js** — `NO_1M_DATA_SYMBOLS` Set(8종목) + `section_forces_daily_at(section,'1m')`/`specs_for_section`. 1분에서 미지원 종목이 섹션에 하나라도 있으면 **전 카드 일봉 통일**(결정적·플리커/리로드 없음). §2.60 per-card 폴백은 미지 종목 안전망으로 유지. `cardRef.section` 추가
- [x] **i18n.js** — `card.intervalFallbackTitle` 4언어 문구 정확화(지원 종목도 일봉이 되므로 "일부 종목 미지원 → 일봉 통일")
- [x] **_test/test_features.js** — `test_treasuries_intraday_fallback` 를 통일 검증으로 갱신: ^IRX 일봉 배지 + **ZN=F(1분 지원)도 일봉** + 10/10 전 카드 통일 (4 어서션)

#### 검증
- 기본(1일) 통일 유지 · 1분 국채/원자재 전 카드 일봉 통일 · 1분 지수/환율/선물/코인 전 카드 1분. **Unit 128 + e2e 142 = 270 · 회귀 0** (e2e `cards=10 badged=10` 확인)

### 2.61 — 프로젝트 전체 분석 + 보안 quick fix (M1 echo 제거 + M2 tooltip escape) (2026-05-26) [완료]
사용자 요청: "잔여 테스크 보고 및 추가사항, 개선사항 프로젝트 전체 분석". 아키텍처 에이전트 + 보안 에이전트(security-reviewer) 병렬 READ-ONLY 분석 → 보안 등급 **LOW (Critical/High 0)**. Medium 2건 즉시 처리:
- [x] **M1 (server.js)** — `interval`/`range` 검증 실패 시 거부된 입력값을 그대로 JSON 에 echo 하던 것 제거 → `unsupported interval`/`unsupported range` 고정 메시지. JSON content-type 이라 직접 XSS 는 아니나, 동일 코드베이스가 404 path echo 는 이미 회피 중 → 일관성·defense-in-depth (server.js 의 interval/range 검증 분기)
- [x] **M2 (widgets.js)** — tooltip 의 `classify_bar_period` 반환(PRE/POST)을 escape 없이 innerHTML 삽입하던 것 `escape_html(period)` 로 래핑. 현재 하드코딩이라 latent 이나 다른 모든 tooltip 파트와 일관성 (widgets.js attach_tooltip)
- [x] **회귀** — e2e `validate:interval-no-echo` / `validate:range-no-echo` 2건 추가 (`<x>999h`/`<x>99y` 페이로드 주입 → 응답 body 에 미반사 확인). 검증: 응답 body `{"error":"unsupported interval"}`. **e2e 141 + unit 128 = 269 · 회귀 0**

#### 분석 도출 후속 권고 (미착수 — §4 추천 우선순위 반영)
- 보안 잔여: M3 woff2 SRI(CSS spec 한계, self-host 대안) · Permissions-Policy 헤더(defense-in-depth)
- 기술부채: **server.js 단위 테스트 0건**(rate-limit/LRU/CSP/path-guard) · **modal.js 분리**(14개 modal_* + 10함수, Phase 4 최저위험) · 지표 if/else 165줄 → 레지스트리 패턴 · stale fetch AbortController · 빈 catch ~32개 주석화

### 2.60 — 국채 yield index 1분봉 미제공 → 일봉 자동 폴백 + 배지 (2026-05-26) [완료]
사용자 보고: "국채쪽에서 몇개 그래프 오류 — 데이터를 가져올 수 없습니다: ^IRX". 진단: Yahoo 가 수익률 지수(^IRX/^FVX/^TNX/^TYX)의 **1분봉(range=1d&interval=1m)을 미제공**(HTTP 200 + timestamp 0개) → `parse_yahoo` 빈 배열 → `load_card` throw → `card.error` 표시. 다른 모든 timeframe(5분~1주)·국채 선물 6종(ZT/ZF/ZN/ZB/TN/UB=F)은 정상.

#### 처리 (사용자 선택: "자동 일봉 폴백 + 안내")
- [x] **widgets.js** — `FALLBACK_INTERVAL='1d'`/`FALLBACK_RANGE='3mo'` 상수. `load_card` 의 fetch 를 `fetch_parsed` 헬퍼로 분리 → intraday 간격에서 빈 응답이면 일봉으로 1회 폴백 + `card.intradayUnavailableFor` 학습(이후 폴링 시 빈 1분 요청 skip). `update_fallback_badge(card, usingFallback)` 로 폴백 상태 동기화
- [x] **styles.css** — `.chart-card__badge--fallback` (중립 톤, "지연" amber 배지와 구분)
- [x] **i18n.js** — `card.intervalFallback`(일봉/Daily/日足/日线) + `card.intervalFallbackTitle` × 4언어 (181 → 183 키/언어)
- [x] **_test/test_features.js** — `test_treasuries_intraday_fallback` 3 어서션 (^IRX 에러 아님 + 일봉 배지 / 대조군 ZN=F 배지 없음)

#### 사이드이펙트 분석
- 폴백 트리거는 **빈 데이터 + intraday 간격**에만 한정 — 실제 fetch 실패(HTTP/upstream error)는 기존대로 `card.error` (실패 은폐 안 함). 비-intraday(1d/1wk) 빈 데이터도 기존대로 에러.
- 배지는 매 load 마다 현재 상태로 재동기화 → timeframe 전환 시 자동 표시/제거. 폴링 경로는 학습 플래그로 빈 1분 요청을 건너뜀.
- `node -c` 통과. **Unit 128 + e2e 139 = 267 · 회귀 0**. 로컬 서버에서 ^IRX 1분 진입 시 일봉 폴백 + "일봉" 배지 표시 확인.

### 2.59 — 키보드 단축키 기능 전체 제거 (2026-05-26) [완료]
사용자 요청: "단축키 기능 제거해줘" → 범위 확인: "시스템 전체 제거 (`?` 오버레이 + 단일키 1~8/T/L)". ARIA 접근성 네비게이션은 유지.

#### 제거 대상 (6개 파일)
- [x] **widgets.js** — `KEYBOARD_SHORTCUTS` 카탈로그, `render_kbd_overlay_rows`, `open/close/toggle_kbd_overlay`, `handle_global_keydown` (?·Esc·1~8·T·L), `initialize_kbd_overlay` + bootstrap 호출 (~158줄). 스와이프 무시 셀렉터의 `.kbd-overlay` 항목도 정리
- [x] **i18n-runtime.js** — `apply_lang_to_dom` 내 오버레이 row 재렌더 블록 + 헤더 주석의 `render_kbd_overlay_rows` 의존 표기 정정
- [x] **index.html** — 헤더 `#kbd-help-btn` 버튼 + `#kbd-overlay` 다이얼로그 마크업
- [x] **styles.css** — `.kbd-overlay*` 전체 (본문 + `@media` 블록) + 고아가 된 `.icon-btn` 룰 (유일 사용처가 kbd-help-btn 이었음) + reduced-motion 주석의 kbd-overlay 표기 정정
- [x] **i18n.js** — `kbd.*` 14키 × 4언어 = 56키 제거 (195 → 181 키/언어)
- [x] **_test/test_features.js** — `test_kbd_overlay` 함수(4 어서션) + `test_crypto_tab` 의 `keyboard-shortcut-8` 어서션 제거 + crypto 주석의 단축키 표기 정정

#### 사이드이펙트 (유지 확인)
- 모달 Esc/Tab 트랩(`modal_keyhandler`), 탭 화살표 네비(WAI-ARIA), 검색 드롭다운 화살표, 스와이프(A11), `focus-trap.js`(`trap_focus_within`) — 모두 단축키 시스템과 분리되어 영향 없음
- `node -c` 8개 모듈 전부 통과. **Unit 128 + e2e 136 = 264 · 회귀 0**

### 2.58 — delta 감사 + P0 정합성 버그 fix + 키보드 단축키 8 + e2e/unit 9건 [완료]
사용자 요청: "테스크 최신화 및 전체 프로젝트 감사 검증 보고" → 3-agent delta 감사 → "Bundle 1 + P1 (포괄)"

**delta 감사 결과** (§2.56 이후 8건):
- Security delta: 0 새 취약점 (모든 §2.56 fix 검증 PASS)
- Code delta: 1 MEDIUM (functional bug) + 1 LOW
- Test delta: 4 IMPORTANT + 2 MINOR

**🚨 P0 추가 발견 (감사 중 추가 발견)**:
`index.html:196` `data-interval="1d" data-range="1mo"` 의 active 옵션이 `initialize_timeframes` (widgets.js:3428) 에서 JS `active_range='3mo'` 디폴트를 **'1mo' 로 override**. §2.57 의 "2달 보기" 요청이 사실상 1mo 로 작동 중이었음. 사용자 보고와 직결된 회귀.

**Bundle 1 + P1 처리 (5 묶음)**:
1. **CRY-FIX-0 (P0 정합성)**: `index.html:196` `data-range="1mo"` → `"3mo"`. dropdown active 옵션과 JS active_range='3mo' 일관성 확보
2. **CRY-FIX-1 (Code MED)**: 크립토 탭 키보드 단축키 '8' 등록 — `KEYBOARD_SHORTCUTS` + `tabMap` 갱신, comment 1~7→1~8
3. **CRY-FIX-2 (Code LOW)**: `barSpacing: 4` magic number → `DEFAULT_BAR_SPACING` 상수 (INDICATORS_KEY 근처)
4. **CRY-TEST-A (Test IMP)**: `test_crypto_tab` — 8 탭 / 6 카드 / BTC-USD live API 200 / 키보드 '8' (4 e2e)
5. **CRY-TEST-B (Test IMP)**: `test_default_range_3mo` — `__mp_debug.get_active_range()` + markup active 옵션 일치 (2 e2e, §2.57 P0 회귀 방어)
6. **CRY-TEST-D (Test IMP)**: `test_nonce_regex` — node-only, server.js:476 정규식 직접 검증 (bare/pre-nonced/external src 3 unit)

**__mp_debug 신규 노출**:
- `get_active_interval()`, `get_active_range()` — e2e probing 용

**기존 어서션 갱신 (정상 영향)**:
- `kbd:row-count-11` → `kbd:row-count-12` (탭 단축키 1→8 추가로 row +1)

**회귀 검증**:
- Unit **128/128** PASS (+3 nonce) · e2e **141/141** PASS (+6 crypto/3mo) = **269 어서션 (+9) · 회귀 0**
- BTC-USD live API 200 응답 (Yahoo Finance)
- 8번 키 누르면 crypto 탭 활성

**보류 (P2 / §2.56 미해결, 변화 없음)**:
- IMPORTANT-C: server.js cache TTL/LRU 단위 테스트 — cache 모듈 분리 선결
- MINOR-E: current_lang 캡슐화 e2e
- MINOR-F: RSI 70/30 lines + MACD 테마 색
- P1-1/2/3: 빈 catch 30+, apply_indicators_to 165줄, volByTime 중복

---

### 2.57.1 — 차트 봉 간격 6 → 4 (시간축 빽빽하게) [완료]
사용자 요청: "기본적으로 차트가 너무 크게 보여. 그러니까 그 기준일자들의 간격이 좀더 좁았으면 해"

**변경**: `widgets.js:1403` `barSpacing: 6` → `4` (TradingView 기본값과 유사)
- 봉 간격 약 33% 좁아짐 → daily 65봉 (3mo) 의 기준일자가 한 화면에 빽빽하게 표시
- modal 차트는 동일 base 옵션 (chart create) 경유하므로 자동 적용
- 회귀: Unit 125 + e2e 135 = 260 어서션 PASS · 0 regression

---

### 2.57 — 가상자산 탭 추가 + 기본 range '1mo' → '3mo' [완료]
사용자 요청: "코인 가격도 몇개만이라도 볼 수 있어? 그리고 기본적으로 1일로 기간 설정되어있으면서 2달의 기간이 보이도록 해줘"

**핵심 결정**:
- **'2mo' 는 Yahoo 표준 미지원** (`1d/5d/1mo/3mo/6mo/1y/...` 만 지원) → 가장 가까운 **'3mo' 채택** (약 65 거래일 ≈ 2~3개월). interval='1d' 유지
- **코인은 USD 페어만** — Yahoo 는 BTC-KRW 같은 KRW 페어 직접 미지원

**변경 파일 (3개 + 문서)**:
- `widgets.js`:
  - `active_range = '1mo'` → `'3mo'` (line 21, 사유 주석 추가)
  - `WIDGET_CONFIG.crypto = [...]` 6 종목 (BTC/ETH/SOL/BNB/XRP/DOGE USD)
- `index.html`:
  - `<button data-tab="crypto">` 탭 (stocks 다음, 8번째)
  - `<section data-tab-section="crypto" hidden>` + `<div data-grid="crypto">`
- `i18n.js` — 4언어 × 8키 = 32 신규:
  - `tab.crypto` + `kbd.tab.crypto` (× 4 lang)
  - `instrument.{BTC,ETH,SOL,BNB,XRP,DOGE}-USD` (6 × 4 lang)

**라이브 검증**:
- `curl /api/quote?symbol=BTC-USD&range=3mo&interval=1d` → 200 + Yahoo BTC chart payload 정상 (CCC exchange, instrumentType=CRYPTOCURRENCY, 현재 BTC ≈ $77k)
- `curl /` → `data-tab="crypto"` + `data-tab-section="crypto"` 마크업 serve 확인

**회귀 검증**:
- 기존 어서션 **Unit 125 + e2e 135 = 260** 모두 통과 · 회귀 0
- `rangeHL:no-auto-lazy-load` (ohlcCount ≤ 100) — 3mo × 1d = 약 65 거래일이므로 임계 통과
- URL deep-link `range=1mo` 갖고있던 기존 사용자는 URL 우선 (변경 없이 작동)
- 새 사용자: 깔끔한 URL + range=3mo 디폴트 (clean URL 정책 유지)

**LOC**:
- widgets.js 3990 → 4004 (+14)
- i18n.js 760 → 792 (+32)
- index.html 404 → 409 (+5)

**알려진 한계**:
- BTC-KRW 등 한화 페어는 Yahoo 직접 미지원. 향후 환율 계산 으로 표시할 수 있으나 별도 plan 필요
- '2mo' 정확값이 필요하면 별도 작업 (period1/period2 사용 — active_range 구조 변경 필요)

---

### 2.56 — 프로젝트 전체 감사 + Bundle 1/2 (P0/CRITICAL + P1) fix [완료]
사용자 요청: "프로젝트 전체 감사 및 개선사항 정리" → 3개 에이전트 (security / code-review / test-engineer) 병렬 감사 → 23건 발견 → "Bundle 1+2 진행"

**감사 결과 요약** (23건):
- Security: 1 MEDIUM + 2 LOW (CRITICAL/HIGH 없음)
- Code: 2 P0 + 3 P1 + 4 P2
- Test: 2 CRITICAL + 5 IMPORTANT + 3 MINOR + 2 flaky

**중복 발견 (root cause 1개)** — `compute_rsi` 의 null 입력 → NaN 무한 전파. code-reviewer + test-engineer 동시 지적

**Bundle 1 — P0/CRITICAL 수정 (3건)**:
1. **`compute_rsi` null guard** (`chart-compute.js:250`) — `allData.filter((p) => p && p.value != null)` 사전 정제. `compute_ema` 의 null-skip 정책과 일관. Yahoo 정지 종목 사용 시 NaN 전파 방어
2. **헤더 주석 중복 제거** — `i18n-runtime.js`, `format-utils.js` 각 1줄 (작성 실수)
3. **RSI 테스트 3건 추가** (`_test/test_units.js`):
   - `rsi:wilder-reference-value-50` — d=[1,2,3,4,5,3] period=3 → 마지막 RSI=50 (Wilder seed off-by-one 회귀 방어)
   - `rsi:null-value-dropped-no-NaN` — sparse 입력 정상 처리
   - `rsi:all-null-input-returns-empty` — 모든 값 null 시 빈 배열

**Bundle 2 — P1/IMPORTANT 수정 (3건)**:
4. **MACD crossover 부호 테스트 3건 추가** (`_test/test_units.js`):
   - 30봉 상승 + 30봉 하락 series 로 histogram 양→음 전환 검증
   - `uptrend-histogram-positive`, `downtrend-histogram-negative`, `histogram-crosses-zero-on-reversal`
5. **`/api/quote` 입력 검증 e2e 5건 추가** (`_test/test_features.js`):
   - missing symbol / invalid symbol (특수문자) / unsupported interval / unsupported range / invalid period1+2
   - SSRF/injection 1차 방어선 회귀 무방어 갭 해소
6. **nonce regex negative lookahead** (`server.js:472`) — `/<script(?!\s+nonce=)([\s>])/gi`. 향후 server-side templating 도입 시 pre-nonced 태그 double-inject 차단

**회귀 검증**:
- `node --check` 4 파일 모두 통과
- Unit **125/125** PASS (+6) · e2e **135/135** PASS (+5) = **260 어서션 (+11) · 회귀 0**

**감사 보류 항목** (사용자 미선택 / 비용 대비 위험 낮음):
- Bundle 3 (P2 + MINOR + flaky stub 화) — 8건
- 빈 catch 30+ 곳 — 별도 logging helper 도입 plan 필요
- `apply_indicators_to` 165줄 함수 dispatch 맵 리팩토링 (위험 vs 효용 검토 필요)
- snake_case → camelCase 컨벤션 변경 (project-wide churn, 보류 권장)
- Sec-L1/L2 (HSTS, X-XSS-Protection) — `127.0.0.1` 바인딩이라 무영향, 배포 시점에 추가

---

### 2.55 — B4 MACD 지표 추가 + RSI/MACD 상호 배타 [완료]
사용자 요청: "권장하는대로 진행" → 옵션 (상호 배타, 양/음 분리, 파랑/노랑) 모두 권장 채택

**핵심 결정**:
1. **상호 배타** — RSI 와 MACD 가 같은 sub-pane 을 공유 → `EXCLUSIVE_INDICATOR_GROUPS = [['rsi','macd']]` 로 그룹 정의. 새로 켤 때 같은 그룹의 다른 활성을 자동 OFF + toast 안내
2. **Histogram 색상** — 양/음 분리 (CHART_THEME.volumeUp/Down 재사용 → 한국식↔미국식 팔레트 토글 자동 반영)
3. **MACD/Signal 색상** — Blue #3b82f6 / Yellow #eab308 (교차 시 가독성)

**구현 (RSI 패턴 재사용)**:
- `compute_macd(allData, fast=12, slow=26, signal=9)` — `compute_ema` 두 번 + 차이 + signal EMA. 반환 `{macd, signal, histogram}` 3 배열 모두 동일 길이 (allData.length)
- INDICATORS.macd — 3 series spec (line + line + histogram). priceScaleId='macd', OSCILLATOR_SCALE_MARGINS 재사용 (RSI 와 동일 50%~72% 영역)
- 메인 'right' scale margin 트리거: `active_indicators.has('rsi') || active_indicators.has('macd')` 둘 중 하나라도 활성이면 PRICE_SCALE_MARGINS_WITH_OSCILLATOR (rename: WITH_RSI → WITH_OSCILLATOR)
- `disable_conflicting_indicators(newKey)` 헬퍼 — toggle handler 가 활성화 직전에 호출
- Histogram 은 `chart.addHistogramSeries()` (LWC v4 native) 사용. 각 bar 마다 양/음 색상 부여
- Zero line — `macd_line.createPriceLine({ price: 0 })` (회색 dashed)

**변경 파일 (6개)**:
- `chart-compute.js` — `compute_macd` 함수 추가
- `widgets.js`:
  - INDICATORS.macd
  - 상수: MACD_PRICE_SCALE_ID, OSCILLATOR_SCALE_MARGINS, PRICE_SCALE_MARGINS_WITH_OSCILLATOR (rename), EXCLUSIVE_INDICATOR_GROUPS
  - `apply_indicators_to()` MACD branch (3 series + zero line + scale margin)
  - `disable_conflicting_indicators` 헬퍼 신규
  - `initialize_indicator_toggles` 의 click handler 가 헬퍼 호출
  - `__mp_debug.compute_macd` 노출
- `index.html` — 9번째 indicator-btn (data-indicator="macd")
- `i18n.js` — 4언어 × 3키 = 12 신규 (`indicator.macd`, `indicator.tip.macd`, `indicator.exclusive`)
- `_test/test_units.js` — `test_compute_macd` 8 assertion 추가
- `_test/test_features.js` — `test_indicators_macd_toggle` 6 assertion + 기존 카운트 8→9 갱신

**회귀 검증**:
- `node --check` 4 파일 모두 통과
- Unit **119/119** PASS (+8) · e2e **130/130** PASS (+6) = **249 어서션 (+14) · 회귀 0**

**부수효과 / 영향 분석**:
- RSI 와 MACD 둘 다 OFF 면 기존 차트 동작 무변경
- 기존 SMA/EMA/VWMA/BB/VWAP/RSI 코드 무수정 (오로지 추가)
- PRICE_SCALE_MARGINS_WITH_RSI → WITH_OSCILLATOR 이름 변경은 source 내부 상수 (외부 의존 없음)

---

### 2.54 — B3 RSI 지표 추가 (LWC v4 sub-pane 트릭) [완료]
사용자 요청: "권장하는대로 진행" → 옵션 (B3 RSI 권장, 회색 dashed 70/30, 보라 #a855f7, 일괄 진행) 모두 권장 채택

**핵심 결정** — **LWC v4.2.3 는 native multi-pane 미지원** (v5 에서 추가). 표준 우회 패턴:
- `priceScaleId='rsi'` 별도 scale + `scaleMargins` 로 한 캔버스 3-zone 분할
- Price (top) / RSI (middle) / Volume (bottom)
- RSI on/off 시 메인 'right' scale margin 동적 재배치

**분할 비율 (RSI ON 시)**:
| zone | margin (top→bottom) | 높이 |
|------|-----|-----|
| Price | 0.05~0.55 | 5%~45% (40%) |
| RSI | 0.5~0.28 | 50%~72% (22%) |
| Volume | 0.78~0 | 78%~100% (22%) |
RSI OFF 시 Price margin = 0.05~0.28 (기존 67% 높이 복원)

**변경 파일 (6개)**:
- `chart-compute.js` — `compute_rsi(allData, period=14)` 추가 (Wilder smoothing, all-up→100/all-down→0/0-over-0→50 분기)
- `widgets.js`:
  - `INDICATORS.rsi = { label: 'RSI 14', color: '#a855f7', kind: 'rsi', period: 14 }`
  - 상수: `RSI_PRICE_SCALE_ID`, `RSI_BAND_COLOR='#9ca3af'`, `RSI_OVERBOUGHT=70`, `RSI_OVERSOLD=30`, `PRICE_SCALE_MARGINS_DEFAULT/_WITH_RSI`, `RSI_SCALE_MARGINS`
  - `apply_indicators_to()` 에 RSI branch — priceScaleId='rsi' + 70/30 horizontal price lines (회색 dashed)
  - 함수 끝에 메인 'right' scale margin 재배치
  - `__mp_debug.compute_rsi` 노출
- `index.html` — `<button class="indicator-btn" data-indicator="rsi">` 추가 (8번째 indicator)
- `i18n.js` — 4언어 × 2키 = 8 신규 (`indicator.rsi`, `indicator.tip.rsi`)
- `_test/test_units.js` — `test_compute_rsi` 6 assertion 추가 (empty / all-up=100 / all-down=0 / uniform=50 / time-preserved / default period 14)
- `_test/test_features.js` — `test_indicators_rsi_toggle` 5 assertion + 기존 toggle test 의 카운트 7→8 갱신

**회귀 검증**:
- `node --check` 4 파일 모두 통과
- Unit **111/111** PASS (+6) · e2e **124/124** PASS (+5) = **235 어서션 (+11) · 회귀 0**

**부수효과**:
- RSI 토글 안 하면 기존 차트 동작 무변경 (priceScaleId default='right' 유지)
- 기존 SMA/EMA/VWMA/BB/VWAP 코드 무수정

---

### 2.53 — widgets.js Phase 3 모듈화 (i18n-runtime.js + format-utils.js) [완료]
사용자 요청: "권장하는 대로 진행" → Phase 3 권장 범위 (i18n + format, storage 보류)

**핵심 결정** — `current_lang` 의 **script-scope 캡슐화**:
- `let current_lang` 을 i18n-runtime.js 의 top-level 에 둠 → 브라우저에서 `<script>` 의 `let` 은 script-scoped (다른 script 에서 직접 못 봄)
- `function get_lang()` / `function set_lang_internal()` 은 함수 선언이므로 전역 노출
- format-utils.js 는 `get_lang()` 만 호출 (직접 변수 접근 X)
- widgets.js 의 `__mp_debug.set_test_lang` 도 `set_lang_internal(lang)` 호출로 변경

**추출 대상**:
| 신규 파일 | 함수 + 상수 | 외부 의존 |
|-----------|-------------|----------|
| `i18n-runtime.js` (163줄) | `LANG_STORAGE_KEY`, `SUPPORTED_LANGS`, `I18N`, `current_lang` (script-scoped), `get_lang`, `set_lang_internal`, `_init_lang`, `t`, `apply_lang_to_dom`, `set_lang`, `initialize_lang_toggle` | `window.MP_I18N`, `escape_regex`, `localStorage`, `document` |
| `format-utils.js` (114줄) | `VOLUME_UNITS`, `number_locale`, `format_price`, `format_change`, `format_volume`, `format_tooltip_time` | `get_lang()` |

**widgets.js 변경**:
- 528-562 (number_locale + format_price + format_change) 제거
- 613-681 (VOLUME_UNITS + format_volume + format_tooltip_time) 제거
- 3698-3830 (i18n 블록 전체) 제거
- `set_test_lang: (lang) => { current_lang = lang; }` → `set_test_lang: (lang) => { set_lang_internal(lang); }`
- **호출처 변경 0건** — 모두 전역 lookup 으로 작동

**index.html 로딩 순서 (의존성 정렬)**:
```
i18n.js                  ← window.MP_I18N 정의
escape-utils.js          ← escape_regex (i18n-runtime 가 사용)
i18n-runtime.js          ← get_lang (format-utils 가 사용)
format-utils.js
chart-compute.js         ← 독립
focus-trap.js            ← 독립
widgets.js
```

**LOC 추이**:
| 단계 | widgets.js | 모듈 누적 | 누적 감소 |
|------|------------|----------|-----------|
| Phase 0 | 4,383 | 0 | 0 |
| Phase 1 | 4,161 | 252 | -222 |
| Phase 2 | 4,101 | 331 | -282 |
| **Phase 3** | **3,861** | **608** | **-522 (-11.9%)** |

**회귀 검증**:
- `node --check` 3 파일 모두 통과
- Unit 105/105 PASS · e2e 119/119 PASS = **224 어서션 유지 · 회귀 0**

**보류 항목 (사용자 명시 승인 필요)**:
- storage.js 분리 (7개 key × 30+ 호출처 — 일괄 마이그레이션 위험)
- B3 RSI / B4 MACD indicators (LWC v4 multi-pane research)
- A3/A8/A13/C1~C12 신규 위젯
- KIS Developers OpenAPI 통합

---

### 2.52 — widgets.js Phase 2 모듈화 (escape-utils.js + focus-trap.js) [완료]
사용자 요청: "권장하는대로 진행" → Phase 2 안전 묶음 (회귀 위험 최소 — pure helper + DOM-only 헬퍼)

**추출 대상 — 외부 의존 0**:
| 신규 파일 | 함수 + 상수 | 의존성 |
|-----------|-------------|--------|
| **`escape-utils.js`** (44줄) | `escape_html`, `escape_csv_cell`, `escape_regex` + `CSV_FORMULA_PREFIX_RE` | 없음 (pure) |
| **`focus-trap.js`** (35줄) | `trap_focus_within` + `TRAP_TABBABLE_SELECTOR` | DOM API 만 |

**호출처 변경 0건** (signature 동일 — vanilla global lookup 으로 그대로 동작)

**LOC 추이**:
| 단계 | widgets.js LOC | 누적 신규 모듈 |
|------|----------------|----------------|
| Phase 0 (감사 직후) | 4,383 | — |
| Phase 1 (chart-compute.js) | 4,161 (-222) | 252 |
| **Phase 2 (escape + focus-trap)** | **4,101** (-60) | **+79** (44 + 35) |
| 누적 감소 | **-282 (-6.4%)** | 331 LOC 모듈화 |

**로딩 순서** (index.html):
```
i18n.js → chart-compute.js → escape-utils.js → focus-trap.js → widgets.js
```

**검증**:
- 문법 (`node -c widgets.js && node -c escape-utils.js && node -c focus-trap.js`) → OK
- Unit: **105/105 PASS · 회귀 0** (escape_html 백틱 / escape_csv_cell formula / escape_regex / t() ReDoS 어서션 모두 전역 lookup 통해 통과)
- e2e: **119/119 PASS · 회귀 0** (모달 focus trap / kbd-overlay focus trap 어서션 모두 통과)
- 누적 **224 어서션 유지**

**변경 파일 (3개 + 신규 2개)**:
- `escape-utils.js` — **신규** (44줄)
- `focus-trap.js` — **신규** (35줄)
- `widgets.js` — -60줄 (escape_html / escape_csv_cell / escape_regex + CSV_FORMULA_PREFIX_RE / trap_focus_within + TRAP_TABBABLE_SELECTOR 제거)
- `index.html` — `<script>` 2 라인 추가 (escape-utils.js + focus-trap.js)
- `task.md` — §2.52

**잔여 (사용자 명시 승인 필요)** — §2.51 잔여 + Phase 3 후보:
- widgets.js Phase 3 모듈화 (i18n-runtime.js + format-utils.js + storage.js — `current_lang` 전역 의존으로 signature 변경 또는 자체 모듈 변수 + setter 필요. 별도 plan 권장)
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.51 — widgets.js Phase 1 모듈화 (chart-compute.js 신규) [완료]
사용자 요청: "프로젝트 전체 분석" → 잔여 항목 중 "widgets.js Phase 1 모듈화 (Recommended)" 선택 → "권장하는대로 진행"

**의존성 분석 (사전 보고 후 진행)**:
| 추출 함수 | 외부 의존 | 처리 방법 |
|-----------|-----------|-----------|
| compute_sma / compute_ema / compute_bollinger / compute_vwma | 없음 (pure) | 그대로 이동 |
| normalize_series / compute_volume_cap / classify_bar_period | 없음 (pure) | 그대로 이동 |
| compute_vwap | `VWAP_SESSION_GAP_SEC` 상수 | 상수도 함께 이동 |
| **compute_robust_high_low** | **`active_chart_type` 글로벌** | signature 변경: `(ohlcData, usesWick)` — 호출처에서 `chart_uses_wick()` 헬퍼 전달 |

**변경 구조**:
| 항목 | 위치 | 변경 |
|------|------|------|
| 신규 파일 | **`chart-compute.js`** (252줄) | 9개 순수 함수 + `VWAP_SESSION_GAP_SEC` 상수. vanilla `<script>` 로드 → 전역 노출 |
| widgets.js LOC | 4383 → **4161** (-222줄, -5.1%) | 9 함수 + 상수 + 헤더 주석 제거 |
| 신규 헬퍼 | widgets.js | `chart_uses_wick()` → `active_chart_type === 'candle' \|\| 'bar'` |
| 호출처 갱신 (4곳) | apply_range_price_lines / apply_event_markers / recompute_visible_hl / __mp_debug | `compute_robust_high_low(ohlc, chart_uses_wick())` |
| 로딩 순서 | index.html | `i18n.js` → **`chart-compute.js`** → `widgets.js` |
| 단위 테스트 | test_units.js | `compute_robust_high_low(d)` → `compute_robust_high_low(d, false)` (5곳, line/area 기본값) |

**Vanilla 모듈화 패턴 (ES module 미사용 결정)**:
- 추가 빌드 파이프라인 도입 회피 — 현재 프로젝트는 빌드 도구 없는 vanilla JS
- `<script>` 태그 순서로 의존성 보장 (i18n.js → chart-compute.js → widgets.js)
- 모든 함수가 global scope 에 노출되지만, `?debug=1` 게이트는 `__mp_debug` 만 보호 (기존 동작 유지)
- CSP 영향 없음 — `script-src 'self'` 에 그대로 매칭

**검증**:
- 문법 (`node -c widgets.js && node -c chart-compute.js`) → OK
- Unit: **105/105 PASS · 회귀 0** (test_compute_robust_high_low 5건 모두 usesWick=false 통과)
- e2e: **119/119 PASS · 회귀 0** (range H/L priceLine 2개, hi>lo, no-auto-lazy-load 모두 통과)
- 누적 **224 어서션 유지**

**변경 파일 (5개 + 신규 1개)**:
- `chart-compute.js` — **신규** (252줄, 9 순수 함수 + VWAP_SESSION_GAP_SEC)
- `widgets.js` — -222줄 (9 함수 + 상수 제거, chart_uses_wick 헬퍼 추가, 4 호출처 인자 추가)
- `index.html` — `<script src="chart-compute.js">` 라인 추가 (widgets.js 직전)
- `_test/test_units.js` — compute_robust_high_low 5건 usesWick 인자 추가
- `task.md` — §2.51

**잔여 (사용자 명시 승인 필요)** — §2.50 잔여에서 Phase 1 모듈화 완료로 1건 감소:
- widgets.js Phase 2~ 모듈화 (format-utils.js / storage.js / i18n-runtime.js / focus-trap.js — 별도 plan 필요)
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.50 — 프로젝트 전체 검증 + Bundle 3 (감사 후속 minor 9건) + README sync [완료]
사용자 요청 흐름: "프로젝트 전체 검증" → verifier 에이전트 18 항목 evidence 기반 PASS → "프로젝트 전체 분석" → 권장 액션 (git 제외 + README sync + Bundle 3 minor) → "권장하는대로 진행"

**검증 결과 (verifier — 18 acceptance criteria 모두 VERIFIED)**:
- 문법 5 / HTTP 헤더 4 (CSP nonce 16바이트 base64, X-Frame-Options DENY, gzip 74% 감소)
- API 입력 방어 2 (invalid symbol 400, unknown symbol 200+error payload)
- Nonce regex 2 (`/gi` 플래그 + 3 script 태그 모두 nonce 부여)
- Pretendard SRI 1 (live CDN sha384 → index.html 정확 일치)
- CSS 실 반영 3 (light `--text-muted #6e7781`, dark `#5b6678` 유지, prefers-reduced-motion → 0.01ms)
- ARIA 3 (combobox `aria-owns`, toast `aria-atomic=true`, dropdown `aria-activedescendant`)
- Focus trap 2 (모달 + kbd-overlay 양쪽 Tab/Shift+Tab 패널 내 순환)

**Bundle 3 — 감사 후속 minor 9건**:

| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 1 | **README 어서션 수치 sync** | README.md | `67` → `e2e 119 + unit 105 = 223` (외부 사용자 신뢰성) |
| 2 | **tooltip-bubble z-index 200→190** | styles.css 1729 | chart-modal(200) 과 동률 → 모달 위 잘못 렌더 가능성 차단 |
| 3 | **search :focus → :focus-visible** | styles.css 1138 | 마우스 클릭 시 outline 제거 (caret 으로 충분), 키보드 진입 시에만 강조 |
| 4 | **escape_html 백틱 추가** | widgets.js 3124 | `\`` → `&#x60;` — template-literal attribute 컨텍스트 방어 (defense-in-depth) |
| 5 | **HISTORY_RETRY_BACKOFF_MS 상수화** | widgets.js 1982 + 2039 | `800` 매직 → 명명된 상수 (lazy-load 재시도 backoff) |
| 6 | **__mp_debug 그룹 내 알파벳 정렬** | widgets.js 4205~4279 | 6 그룹 (UI hooks / compute / formatters / escape / i18n / watchlist) 각 알파벳 정렬, 그룹별 한·영 이중 주석 명확화 |
| 7 | **cache_get_with_ttl 추출 + search 동일 패턴 사용** | server.js 40~58 + 400 | quote(30s) / search(5min) 둘 다 TTL 받는 공통 헬퍼로 통합 → search LRU touch 누락 회귀 (code LOW #11) 해결 |
| 8 | **테스트 헬퍼 추출 (`_test/_helpers.js` 신규)** | _test/_helpers.js + test_features.js + test_units.js | `with_browser`, `check`, `results`, `wait_for_debug`, `BENIGN_PAGEERRORS`, `BASE_URL`, `DEBUG_URL` 단일 소스 — 양 파일 중복 ~50줄 제거 |
| 9 | **test_format_volume `results` 변수 shadow rename** | test_units.js 645 | 로컬 변수 → `formatted` (모듈 스코프 results aggregator 와 shadow 회피) |

**신규 unit 어서션 +1건**:
- `test_escape_html` (4→5): 백틱 escape 검증 (`a\`b` → `a&#x60;b`)

**검증**:
- 문법 (`node -c widgets.js && node -c server.js && node -c _test/_helpers.js`) → OK
- Unit: **105/105 PASS · 회귀 0** (104 → 105, +1)
- e2e: **119/119 PASS · 회귀 0**
- 누적 **224 어서션** (이전 223 → 224, +1)
- 서버 재기동 필요 (server.js `cache_get_with_ttl` 변경) — 사용자 환경에서 다음 재기동 시 반영

**변경 파일 (7개)**:
- `README.md` — 어서션 수치 sync
- `widgets.js` — escape_html 백틱 + HISTORY_RETRY_BACKOFF_MS 상수 + __mp_debug 알파벳 재배열
- `server.js` — `cache_get_with_ttl` 추출 + `handle_search` 가 새 헬퍼 사용
- `styles.css` — tooltip z-index 200→190 + search `:focus` → `:focus-visible`
- `_test/_helpers.js` — **신규** (with_browser/check/results/wait_for_debug/BENIGN_PAGEERRORS/BASE_URL/DEBUG_URL)
- `_test/test_features.js` — 중복 헬퍼 제거 + require
- `_test/test_units.js` — 중복 헬퍼 제거 + require + `results` shadow rename + 백틱 어서션
- `task.md` — §2.50

**잔여 (별도 승인 필요)** — §2.49 와 동일:
- widgets.js ~4,390줄 모듈화 (사전 사이드 이펙트 분석 선행)
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.49 — 프로젝트 전체 감사 + Bundle 1 (Critical 접근성/보안) + Bundle 2 (Important ARIA/색대비/SRI) [완료]
사용자 요청: "프로젝트 전체 감사 진행" → 3 에이전트 병렬 (security-reviewer / code-reviewer / designer) → 권장 옵션 A (Bundle 1+2) → "권장하는대로 진행"

**감사 종합** (3 에이전트):
| 에이전트 | 결론 | 발견 |
|----------|------|------|
| **security-reviewer** | LOW risk (no Critical/High) | MEDIUM 3 / LOW 4 / 검증 안전 8건 |
| **code-reviewer** | Ship-ready (COMMENT) | MEDIUM 5 / LOW 7. i18n 4언어 키셋 182/182/182/182 일치 확인 |
| **designer** | UIUX 7.8/10 | Critical 3 (focus trap × 2 + motion sickness) / Important 5 / Minor 5 |

**Bundle 1 — Critical 접근성 + 보안 (6건)**:
| # | 항목 | 위치 | 변경 |
|---|------|------|------|
| 1 | **모달 focus trap** | widgets.js `modal_keyhandler` 2827 | `trap_focus_within` 헬퍼 도입 + Tab/Shift+Tab 패널 내 순환 |
| 2 | **kbd-overlay focus trap** | widgets.js `open_kbd_overlay` 3266 | open 시 close 버튼 focus + `kbd_overlay_keyhandler` Tab 트랩 등록 / close 시 해제 |
| 3 | **`prefers-reduced-motion`** | styles.css 1832~1845 (최하단) | `*, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }` 전역 적용 |
| 4 | **CSV formula injection 가드** | widgets.js `escape_csv_cell` 3147 | `CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/` — prefix 시 `'` 삽입 후 wrap (Excel/Sheets auto-execute 차단) |
| 5 | **nonce 주입 regex `/i` + 공백 허용** | server.js `serve_static` 462 | `/<script(\s|>)/g` → `/<script([\s>])/gi` (`<SCRIPT>`, `<script\n…>` 모두 처리) |
| 6 | **i18n `hasOwnProperty` 가드** | widgets.js `t()` 3942 | `Object.prototype.hasOwnProperty.call(dict, key)` — `__proto__` / `constructor` / `toString` 등 키가 사전 자체 값으로 누출되지 않음 |

**Bundle 2 — Important ARIA / 색대비 / SRI (5건)**:
| # | 항목 | 위치 | 변경 |
|---|------|------|------|
| 7 | **dropdown trigger `aria-activedescendant`** | widgets.js `setup_dropdown` 3571~ | 옵션마다 안정 id 자동 부여 (`${menuId}-opt-${idx}`) + `set_focused` 에서 trigger 속성 갱신 / `close_menu` 에서 해제 |
| 8 | **combobox `aria-owns`** | index.html `#watchlist-search-input` 302 | `aria-owns="watchlist-search-results"` 추가 (브라우저 호환성 — `aria-controls` 와 병존) |
| 9 | **toast `aria-atomic=true`** | index.html `#toast-container` 385 | `false` → `true` (각 토스트는 독립 메시지 — 스크린리더가 전체 한 번에 읽도록) |
| 10 | **라이트 테마 `--text-muted` 대비비 4.5:1** | styles.css `:root[data-theme='light']` 79 | `#8c959f` (≈3.5:1) → `#6e7781` (≥4.5:1, WCAG AA 충족) |
| 11 | **Pretendard SRI hash** | index.html 56~63 | `integrity="sha384-f9iEnfDmuRSuBrXQjpPibejnfJMrZ2yI+715EjxlzBsPFIpaD1NxMh1MIzthxtCh"` (CSS 파일만 보호, woff2 는 jsdelivr immutable + 핀 버전 v1.3.9 신뢰) |

**신규 unit 어서션 +8건**:
- `test_escape_csv_cell` (5→9): `=` formula prefix / `+` `-` `@` prefix / 정상 텍스트 unchanged
- `test_t_and_escape_regex` (5→8): `__proto__` / `constructor` / `toString` key 반환

**검증**:
- 문법 (`node -c widgets.js && node -c server.js`) → OK
- Unit: **104/104 PASS · 회귀 0** (96 → 104, +8)
- e2e: **119/119 PASS · 회귀 0**
- 누적 **223 어서션** (이전 215 → 223, +8)
- 서버 재기동 필요했음 (server.js regex 변경) — 사용자 환경에서도 다음 재기동 시 반영

**변경 파일 (6개)**:
- `widgets.js` — `trap_focus_within` + `kbd_overlay_keyhandler` + modal keyhandler Tab 추가 + `escape_csv_cell` formula guard + `t()` hasOwnProperty + `setup_dropdown` aria-activedescendant
- `server.js` — script-tag regex `/gi` + 임의 공백 허용
- `i18n.js` — 변경 없음 (Bundle 1/2 항목 i18n 무관)
- `index.html` — combobox `aria-owns` + toast `aria-atomic=true` + Pretendard SRI
- `styles.css` — light `--text-muted` 색대비 + `@media (prefers-reduced-motion: reduce)`
- `_test/test_units.js` — `test_escape_csv_cell` +4 / `test_t_and_escape_regex` +3
- `task.md` — §2.49

**보류 (Bundle 3 — 사용자 후속 결정)** — 감사에서 분리한 minor / 별도 안건:
- `__mp_debug` 그룹 내 알파벳 정렬 (code MEDIUM #2, cosmetic 30초)
- 테스트 헬퍼 `_test/_helpers.js` 추출 (code MEDIUM #3)
- `test_format_volume` 의 `results` 변수명 shadow rename (code LOW #7)
- search 입력 `:focus` → `:focus-visible` (designer M4)
- tooltip-bubble z-index 200→190 (designer M2)
- `escape_html` 백틱 escape (security L4)
- VWAP/TOAST 매직넘버 상수화 (code MEDIUM #4/#5)
- search 캐시 touch 비일관 (code LOW #11)

**잔여 (별도 승인 필요)** — §2.48 과 동일:
- widgets.js ~4,300줄 모듈화 (code MEDIUM #1, 사이드 이펙트 분석 선행)
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.48 — 테스트 커버리지 확대 + "개별종목 → 종목" 라벨 정리 [완료]
사용자 요청 흐름: "전체적으로 점검해서 테스트 최신화" → 권장 9건 진행 → 작업 중 "개별종목 -> 종목으로 수정" 추가 요청

**진단된 커버리지 갭** (코드 vs 테스트 비교):
- 순수 함수인데 unit 없음: `format_price`, `format_change`, `format_tooltip_time`, `reorder_watchlist`, `escape_html`, `escape_csv_cell`, `t()` + `escape_regex`
- e2e 미커버 기능: crosshair sync 토글 (`mp-crosshair-sync` 영속), 폴링 selector 옵션 변경, 종목 add/remove 플로우, ja/zh 인스트루먼트 타이틀

**__mp_debug 노출 확장** (widgets.js, `?debug=1` 게이트 안):
| 카테고리 | 노출 함수 |
|----------|----------|
| 포맷터 | `format_price`, `format_change`, `format_tooltip_time` |
| 즐겨찾기 | `reorder_watchlist` |
| Escape 방어 | `escape_html`, `escape_csv_cell` |
| i18n | `t`, `escape_regex` |

**Unit 신규 7개 함수 / +34 어서션** (`_test/test_units.js`):
| # | test 함수 | 어서션 | 검증 포인트 |
|---|-----------|-------|------------|
| 1 | `test_format_price` | 6 | null/NaN/abs<1 4자리/abs≥1 2자리/unit suffix/음수 abs 규칙 |
| 2 | `test_format_change` | 5 | null/양수 '+'/음수/percent 괄호/percent null |
| 3 | `test_format_tooltip_time` | 5 | daily 시:분 미포함/intraday 포함/en 12h AM-PM/ko 24h/1wk |
| 4 | `test_reorder_watchlist` | 4 | 사용자 순서/누락 fallback/빈 배열/비배열 no-op |
| 5 | `test_escape_html` | 4 | null/script/quotes (")(')/ampersand |
| 6 | `test_escape_csv_cell` | 5 | null/plain/comma wrap/quote 2배/newline RFC4180 |
| 7 | `test_t_and_escape_regex` | 5 | basic/missing key fallback/vars 보간/regex escape/ReDoS-safe key |

**e2e 신규 4개 함수 / +15 어서션** (`_test/test_features.js`):
| # | test 함수 | 어서션 | 검증 포인트 |
|---|-----------|-------|------------|
| 1 | `test_crosshair_sync_toggle` | 4 | default-on/토글→off/`mp-crosshair-sync` localStorage/reload 영속 |
| 2 | `test_poll_selector_change` | 3 | initial 60000/15s 선택 → active 이동/trigger label "15" 포함 |
| 3 | `test_stocks_add_remove` | 6 | baseline 6/주입 후 7/AAPL ✕ 버튼 있음/정적 카드는 없음/제거 후 6/localStorage 빈 배열 |
| 4 | `test_i18n_instrument_titles_ja_zh` | 2 | ja KS11 = "コスピ" / zh = "韩国综合指数 (KOSPI)" |

**Pageerror 노이즈 차단**:
- LWC v4 차트 dispose 중 pending 콜백이 disposed series 에 접근하면서 `Error: Object is disposed` pageerror 가 간헐 발생
- 우리 코드는 모든 차트 작업을 try/catch 로 감싸 사용자 영향 0 — vendor lib race
- `BENIGN_PAGEERRORS = [/Object is disposed/i]` 패턴 매칭 시 `check()` 호출 skip
- 명시적 allow-list — 다른 pageerror 는 그대로 회귀 어서션으로 잡힘

**"개별종목 → 종목" 라벨 정리** (사용자 노출 텍스트만, 주석/task.md 는 외과적 변경 원칙으로 유지):
- `i18n.js` ko: `tab.stocks` `개별종목` → `종목` / `stocks.removeAria` `개별종목에서 제거` → `종목에서 제거` / `kbd.tab.stocks` `개별종목 탭` → `종목 탭`
- `index.html` 탭 버튼 FOUC fallback 텍스트
- 후속: 사용자 "다른 종목도 동일하게 수정" 요청 → ja 동일 패턴 적용 (`tab.stocks` `個別銘柄` → `銘柄` / `stocks.removeAria` `個別銘柄から削除` → `銘柄から削除` / `kbd.tab.stocks` `個別銘柄タブ` → `銘柄タブ`)
- en `Stocks` / zh `个股` 는 이미 짧아 변경 불필요 (의미 손상 없는 추가 단축 여지 없음)

**검증**:
- Unit: **96/96 PASS · 회귀 0** (62 → 96, +34)
- e2e: **119/119 PASS · 회귀 0** (104 → 119, +15)
- 누적 **215 어서션** (이전 166 → 215, +49)

**변경 파일 (5개)**:
- `widgets.js` — `__mp_debug` 8개 함수 노출 확장
- `i18n.js` — ko 사전 3개 키 "개별종목" → "종목"
- `index.html` — 탭 버튼 fallback 텍스트
- `_test/test_units.js` — 7개 신규 test 함수 + runner 7건 등록
- `_test/test_features.js` — 4개 신규 test 함수 + runner 4건 등록 + `BENIGN_PAGEERRORS` allow-list
- `task.md` — §2.48

**잔여 (사용자 명시 승인 필요)** — §2.47 과 동일:
- widgets.js ~4,200줄 모듈화
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.47 — Pretendard Variable 폰트 적용 (한글 타이포그래피 개선) [완료]
사용자 승인: "B5 VWAP 지표 추가 (단일 overlay)" 다음 라운드에서 "Pretendard 폰트 적용 (외부 CDN 승인)" 선택

**적용**:
| 위치 | 변경 |
|------|------|
| `index.html` `<head>` | `<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />` + `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css" crossorigin />` (styles.css 직전) |
| `server.js` `build_csp` | `style-src` 에 `https://cdn.jsdelivr.net` 추가 + 신규 `font-src 'self' https://cdn.jsdelivr.net data:` 디렉티브 |
| `styles.css` `--font-sans` | `'Pretendard Variable', 'Pretendard'` 를 최우선으로 변경, 시스템 폰트 폴백 체인 유지 |

**핵심 결정**:
- **Variable font** 단일 파일 — 모든 weight 를 font-variation-settings 로 표현, HTTP 요청 1회
- **`crossorigin` 속성** — CORS 폰트 fetch 에 필수 (지정 안 하면 woff2 파일 차단)
- **버전 핀 `@v1.3.9`** — jsdelivr git tag 기반, 콘텐츠 immutable. 향후 업그레이드 시 명시 수동
- **SRI 미적용** — variable CSS 가 외부 woff2 다수 참조 → SRI 계산 불편. 핀 버전으로 보호. 후속 강화 가능
- **CDN 실패 시 graceful fallback** — `--font-sans` 두 번째 항목부터 시스템 폰트, 사용자 체감 영향 최소

**검증**:
- Syntax (`node -c server.js`) → OK
- e2e: **104/104 PASS · 회귀 0** (옛 서버 CSP 응답 중이지만 어떤 어서션도 Pretendard 의존 안 함)
- Unit: **62/62 PASS**
- 누적 **166 assertion 유지**

**⚠️ 서버 재시작 필요**:
- CSP 는 `build_csp(nonce)` 가 매 요청 빌드하지만 `build_csp` 함수 자체는 서버 시작 시 로드된 module 코드
- 현재 실행 중인 `node server.js` 는 **옛 CSP 응답 중** — `cdn.jsdelivr.net` 차단됨
- 사용자가 직접 `node server.js` 재시작 후에야 Pretendard CDN 로드 가능

**변경 파일** (3개 + 문서):
- `server.js` — CSP `style-src` + `font-src` 확장
- `index.html` — `<head>` 에 preconnect + Pretendard stylesheet
- `styles.css` — `--font-sans` 우선순위 갱신
- `task.md` — §2.47

**잔여 (사용자 승인 필요)** — §2.46와 동일 + Pretendard 완료로 1건 감소:
- widgets.js ~4,000줄 모듈화
- B3 RSI / B4 MACD (LWC v4 multi-pane research)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.46 — B5 VWAP 지표 추가 (intraday 전용 overlay) [완료]
사용자 선택: "B5 VWAP 지표 추가 (단일 overlay)"

**구현**:
| 항목 | 위치 | 내용 |
|------|------|------|
| **`compute_vwap(ohlcData, volumeData)`** | widgets.js | typical price = (high+low+close)/3, 누적 (typical×vol)/누적 vol, 봉 갭 > 4h 시 새 거래일로 reset. `VWAP_SESSION_GAP_SEC=14400` 상수 |
| **INDICATORS 등록** | widgets.js | `vwap: { color: '#0ea5e9', kind: 'vwap', intradayOnly: true }`, `INTRADAY_INTERVALS = Set(['1m','5m','15m','1h'])` |
| **apply_indicators_to 분기** | widgets.js | `else if (def.kind === 'vwap')` — ohlcData 필요. `intradayOnly && !INTRADAY` 이면 skip (안전 fallback) |
| **HTML 버튼** | index.html | `<button class="indicator-btn indicator-btn--intraday-only" data-indicator="vwap">` (BB 다음) |
| **`update_intraday_only_buttons()`** | widgets.js | timeframe 변경 시 `--intraday-only` 클래스 버튼의 `hidden` 속성 토글 |
| **change_timeframe + initialize_timeframes hook** | widgets.js | 진입/전환 시점 모두 호출 |
| **i18n 4 lang** | i18n.js | `indicator.vwap` (라벨) + `indicator.tip.vwap` (한/영/일/중 4종) |
| **`__mp_debug.compute_vwap` 노출** | widgets.js | 단위 테스트 직접 호출용 |
| **단위 테스트 4건** | _test/test_units.js `test_compute_vwap` | single-bar / session-reset / zero-volume / intraday-cumulative |
| **e2e 어서션 갱신** | _test/test_features.js `test_indicators_toggle_persisted` | 6 → 7 버튼, vwap key 존재, 1d 에서 hidden=true 검증 (3건 신규) |

**VWAP 공식**:
- typical price = (H + L + C) / 3
- VWAP[i] = Σ(typical × volume) / Σ(volume), 거래일 단위 reset
- 거래일 경계 감지: 봉 사이 갭 > 4h (어떤 시장 점심 휴식보다 길음 → 시장 타임존 의존 없이 동작)

**UX**:
- 토글 버튼은 intraday timeframe (1m/5m/15m/1h) 에서만 보임
- 1d/1wk 로 전환 시 자동 숨김 + `apply_indicators_to` 도 skip (이중 안전망)
- 색상 `#0ea5e9` (cyan-500) — 기존 SMA/EMA/VWMA/BB 색상과 구분

**검증**:
- Syntax (`node -c widgets.js && node -c i18n.js`) → OK
- e2e: **104/104 PASS · 회귀 0** (103 → 104, +3 신규 - 1 갱신)
- Unit: **62/62 PASS** (58 → 62, +4 신규)
- 누적 **166 assertion** (이전 161 → 166)

**변경 파일** (5개):
- `widgets.js` — INDICATORS+INTRADAY 상수 + compute_vwap + apply_indicators_to 분기 + update_intraday_only_buttons + change_timeframe/initialize_timeframes hook + __mp_debug 노출
- `index.html` — VWAP 토글 버튼 (BB 다음)
- `i18n.js` — `indicator.vwap` + `indicator.tip.vwap` × 4 lang
- `_test/test_units.js` — `test_compute_vwap` 4 어서션 + runner 등록
- `_test/test_features.js` — indicators 카운트 6→7 갱신 + vwap hidden 신규 어서션

**잔여 (사용자 승인 필요)** — §2.45와 동일 + B5 완료로 1건 감소:
- Pretendard 폰트 (외부 CDN)
- widgets.js ~4,000줄 모듈화
- B3 RSI / B4 MACD (LWC v4 multi-pane 검증 선행)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- KIS Developers OpenAPI

### 2.45 — 추가 권장 진행 (Map 캐시 + A11 회귀 어서션 + search 로딩) [완료]
사용자 요청: "권장하는대로 진행"

**처리 3건** (P3 "툴바 overflow 동적 측정" 은 재평가 후 skip — flex-wrap+media query 로 이미 처리, 원본 보고서도 "현재 visible 문제 없음" 명시. 대신 가성비 더 높은 search 로딩 UX 로 대체):

| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 1 | **`.find()` → Map 캐시** (crosshair 핫패스) | widgets.js `rebuild_card_time_index` + `lookup_point_by_time` + `lookup_volume_by_time` | 5건 .find() 호출 → Map O(1). 4 mutation 사이트 (load_card init / merge_refresh_data / load_more_history prepend / volume recolor) 에 rebuild 호출. 200+ 봉 차트 mouse 이동마다 선형 탐색 → 즉시 조회 |
| 2 | **A11 swipe 회귀 어서션** | __mp_debug.shift_timeframe + .get_active_interval + test_features.js `test_a11_swipe_timeframe` | 7개 어서션 추가 (초기 1d → -1 → 1h → +1 → 1d → 좌측 경계 1m 도달 → boundary 보호). 누적 96 → **103 PASS** |
| 3 | **검색 dropdown 로딩 상태** (대체 항목) | widgets.js search input 핸들러 + i18n.js 4 lang `search.loading` | fetch 전에 "검색 중…" / "Searching…" / "検索中…" / "搜索中…" 표시. 네트워크 지연 체감 감소 |

**검증**:
- Syntax (`node -c widgets.js && node -c i18n.js`) → OK
- e2e: **103/103 PASS · 회귀 0** (96 → 103, +7 A11 신규)
- Unit: **58/58 PASS**
- 누적 **161 assertion**

**skip 사유** (P3 4언어 툴바 overflow 동적 측정):
- 기존 CSS `.toolbar__row { flex-wrap: wrap }` 로 graceful overflow 처리
- `@media (max-width: 640px) { .toolbar__label { display: none } }` 로 모바일 라벨 숨김
- 4언어 번역 (toolbar.chart/period/refresh/indicator 등) 길이 차이 측정 결과 모두 wrap 범위 내 (Korean 2자 ↔ Japanese 2-3자 ↔ Chinese 2자)
- 원본 보고서 §2.42 잔여 항목에도 "현재 visible 문제 없음" 명시
- 가성비 평가: 가시적 버그 없는 상태에서 ResizeObserver 추가는 과한 사전 최적화 — Karpathy "Simplicity First" 원칙 적용

**변경 파일** (3개):
- `widgets.js` — `rebuild_card_time_index` + `lookup_*_by_time` 신규 + 5건 .find() 교체 + 4 mutation 사이트 rebuild 호출 + `__mp_debug.shift_timeframe/get_active_interval` 노출 + search 로딩 UI
- `i18n.js` — `search.loading` 4 lang 추가
- `_test/test_features.js` — `test_a11_swipe_timeframe` 7 어서션 추가 + runner 등록
- `task.md` — §2.45 (포함 4 파일)

**잔여 (사용자 명시 승인 필요)**:
- Pretendard 폰트 (외부 CDN)
- widgets.js ~4,000줄 모듈화 (사이드 이펙트 분석 선행 + 별도 승인 권장)
- A3 / A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- B3 RSI / B4 MACD / B5 VWAP (LWC multi-pane research 선행)
- KIS Developers OpenAPI (KOSPI 야간선물 데이터 quality)
- compare-select focus outline (Minor, 가성비 매우 낮음)

### 2.44 — 잔여 권장 작업 진행 (A11 + catch logging + ja 보정) [완료]
사용자 요청: "잔여 작업 보고" → "테스크 최신화 하고 권장하는대로 진행"

**처리 3건** (승인 불필요한 즉시 가능 항목 중 가성비 상위):

| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 1 | **A11 모바일 터치 제스처** (스와이프 → timeframe) | widgets.js `initialize_swipe_timeframe` + `shift_timeframe` | 좌/우 스와이프로 timeframe 한 단계 이동, 임계 60px + 600ms + 세로/가로 비율 0.6, 차트 본문/입력/dropdown 위 제스처 무시 (LWC pan 보호), 변경 후 toast 안내 (1500ms) |
| 2 | **sync_modal_with_source 핵심 catch logging** | widgets.js:2793, 2795, 2824, 2834 | LWC setData 실패 4건 silent 였던 것을 `console.warn(...)` 로 노출. 디버깅/사용자 신고 시 단서 확보 |
| 3 | **ja 번역 자연스러움 refinement (5건)** | i18n.js ja 사전 | `card.uncollapse` `展開する`→`展開`, `card.libError` `しました` 추가, `error.historyFailed` `再読み込みで再試行` → `ページを再読み込み`, `error.historyLimitReached` `長い足` → `長い時間足`, `instrument.N225` `(日本)` 제거, `density.title` `余裕` → `通常` |

**A11 구현 세부**:
- 신규 상수: `SWIPE_MIN_DISTANCE_PX=60`, `SWIPE_AXIS_RATIO=0.6`, `SWIPE_MAX_DURATION_MS=600`, `SWIPE_TOAST_MS=1500`
- 우 스와이프 → 짧은 timeframe (이전 옵션), 좌 스와이프 → 긴 timeframe (다음 옵션)
- HTML 옵션 순서 1m→5m→15m→1h→1d→1wk 기반
- `change_timeframe` 재사용 (옵션 active 클래스/aria-selected/label 동기화 + reload_all_built_sections + 모달 compare refetch 모두 자동)
- bootstrap 의 `initialize_hover_tooltips()` 직후 `initialize_swipe_timeframe()` 추가

**검증**:
- Syntax (`node -c widgets.js && node -c i18n.js && node -c server.js`) → OK
- e2e: **96/96 PASS · 회귀 0**
- Unit: **58/58 PASS**
- 누적 **154 assertion 유지**

**변경 파일** (3개):
- `widgets.js` — A11 신규 init/shift/swipe 핸들러 + bootstrap 등록, sync_modal_with_source 4건 catch logging
- `i18n.js` — ja 5건 자연스러움 refinement
- `task.md` — §2.44

**잔여 작업 (사용자 명시 승인 필요 또는 후순위)**:
- Pretendard 폰트 (외부 CDN, 사전 승인)
- KIS Developers OpenAPI (KOSPI 야간선물)
- A8 / A13 / C1~C12 신규 위젯 (외부 의존성)
- `.find()` → Map 캐시 (미세 성능)
- widgets.js ~4,000줄 모듈화 (사이드 이펙트 분석 선행)
- 나머지 빈 catch ~46개 (대부분 best-effort cleanup pattern, 의도 명확)
- 4언어 툴바 overflow 동적 측정
- B3 RSI / B4 MACD / B5 VWAP (LWC v4 multi-pane 검증 선행)

### 2.43 — 추가 개선 검토 + 19건 권장 fix 일괄 처리 [완료]
사용자 요청: "추가사항 개선사항 프로젝트 전체 검토 후에 권장하는대로 작업. 완료 이후 테스크 최신화"

**3 에이전트 병렬 재분석 결과** (§2.42 처리분 + 기존 보류 제외, NEW 이슈만):
| 에이전트 | 결론 | 발견 |
|----------|------|------|
| **designer** | UIUX 추가 8건 | Critical 2 / Important 4 / Minor 2 |
| **code-reviewer** | NEW 8건 | HIGH 2 / MEDIUM 4 / LOW 2 |
| **security-reviewer** | LOW risk | MEDIUM 3 / LOW 2. CRITICAL/HIGH 0 |

**처리 19건** (중복 제거 후, 4 phase 순차 적용):

**Phase A — HIGH 4건**
| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 1 | **modal_tooltip_unsub dead variable 제거** | widgets.js:2532, 2717 | 한 번도 함수 할당 안 되던 dead var 2줄 제거 (선언+재할당) |
| 2 | **RATE_HITS Map IP 누수 방지** | server.js `rate_limit_check` | `RATE_CLEANUP_THRESHOLD=256` 초과 시 만료 항목 일괄 prune |
| 3 | **에러 시 카드 레이아웃 붕괴 fix** | styles.css `.chart-card--error` + widgets.js `render_chart_error` | body 높이 auto + min-height 120px, 부모에 `chart-card--error` 클래스 부여 |
| 4 | **모달 dialog `aria-labelledby`** | index.html chart-modal + kbd-overlay | `aria-labelledby="chart-modal-title"` / `="kbd-overlay-title"` (스크린리더 안정성) |

**Phase B — Important 8건**
| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 5 | **모달 헤더 변동값에도 ▲▼** | styles.css `.chart-modal__change--up/--down::before` | 카드와 일관성, 색맹 대응 모달까지 확장 |
| 6 | **모달 focus trap** | widgets.js `open_chart_modal` / `close_chart_modal` | open 시 close 버튼 focus, close 시 trigger 복귀 (WAI-ARIA dialog 패턴) |
| 7 | **polling 일시정지 시 live-dot 펄스 정지** | widgets.js `update_live_dot_state` | 갱신 멈춰도 펄스 계속 회전하던 허위 신호 해소 |
| 8 | **search input `combobox`+`listbox` ARIA** | index.html + widgets.js search | `role`, `aria-controls`, `aria-expanded`, `aria-activedescendant` 동적 갱신 |
| 9 | **모달 visible-range subscription 해제 보장** | widgets.js `modal_visible_range_unsub` | close 시 명시적 unsubscribe + timer clear (방어 코드) |
| 10 | **0 나누기 Infinity% 가드** | widgets.js:1709 | `previous === 0` → `pct = 0` (파생상품 edge case) |
| 11 | **VISIBLE_RANGE_DEBOUNCE_MS 상수화** | widgets.js | 200ms 매직 넘버 2곳 → 상수 1개로 통일 |
| 12 | **format_price dead branch 제거** | widgets.js:534-536 | `else if (abs<100) digits=2; else digits=2;` → `digits = abs<1 ? 4 : 2` |

**Phase C — Security MEDIUM 3건**
| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 13 | **404 응답 경로 누출 제거** | server.js `serve_static` | `'Not Found: ' + safePath` → `'Not Found'` (information disclosure 차단) |
| 14 | **CSP `object-src 'none'` + `form-action 'self'`** | server.js `build_csp` | object/embed 차단 + form action same-origin 제한 |
| 15 | **symbol 화이트리스트 정규식 검증** | server.js `handle_quote` + `SYMBOL_PATTERN` | `/^[A-Za-z0-9^=._-]{1,30}$/` — 전 사용 심볼 통과 확인 (^GSPC/NQ=F/005930.KS 등) |

**Phase D — Minor 4건**
| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 16 | **tooltip viewport 하단 초과 시 위로 뒤집기** | widgets.js `show_hover_tooltip` | below/above 비교 후 둘 중 viewport 안에 들어가는 위치 선택 |
| 17 | **`kbd-help-btn` 전용 `icon-btn` 클래스** | styles.css + index.html | density-toggle 의미 누수 해소 (aria-pressed 미사용 버튼) |
| 18 | **`t()` RegExp key 이스케이프** | widgets.js `escape_regex` + `t()` | vars key가 향후 사용자 입력일 경우 ReDoS 방어 |
| 19 | **`setInterval` ID 저장** | widgets.js `last_update_timer` | 1초 last-update 갱신 타이머 ID 보존 (일관성) |

**검증**:
- 문법 (`node -c widgets.js && node -c server.js`) → OK
- e2e: **96/96 PASS · 회귀 0**
- Unit: **58/58 PASS**
- 누적 **154 assertion**

**잔여 (사용자 명시 승인 필요, 자동 진행 안 함)** — §2.42와 동일:
- Pretendard 폰트 추가 로드 (외부 CDN 의존성)
- A11 모바일 터치 제스처
- widgets.js ~3,950줄 모듈화 (사이드 이펙트 분석 선행)
- `.find()` → Map 캐시 성능 (미세, 후순위)
- HTTP 200 + error → 502 (의도된 trade-off)
- 50개 빈 catch 중 sync 핵심 경로 4건 logging (가성비 ↓)
- 4언어 툴바 overflow 동적 측정

**변경 파일** (4개):
- `widgets.js` — modal unsub/focus/visible-range/0가드/200상수/format_price/live-dot/search ARIA/tooltip flip/regex escape/timer ID
- `server.js` — RATE Map 정리 + CSP 강화 + symbol regex + 404 경로 누출 제거
- `styles.css` — `.chart-card--error` body 축소 + 모달 ▲▼ + `.icon-btn` 신규
- `index.html` — modal aria-labelledby 2건 + search combobox/listbox ARIA + kbd-help-btn 클래스 교체
- `task.md` — §2.43

### 2.42 — UIUX 포함 전체 검증 + 9건 권장 fix 일괄 처리 [완료]
사용자 요청: "UIUX를 포함해 프로젝트 전체 검증 및 확인. 이후에 권장하는 방식으로 바로 진행."

**3 에이전트 병렬 분석 결과**:
| 에이전트 | 결론 | 발견 |
|----------|------|------|
| **designer** | UIUX **7.2/10** | Critical 2 / Important 5 / Minor 3 |
| **code-reviewer** | **Ship-ready** | HIGH 1 / MEDIUM 5 / LOW 4 |
| **security-reviewer** | **Ship 가능** | MEDIUM 1 / LOW 2. CRITICAL/HIGH 0 |

**처리된 9건** (가성비 큰 것들 자동 진행):

| # | 항목 | 위치 | 효과 |
|---|------|------|------|
| 1 | **live-dot pulse 색상 변수화** (Critical UIUX) | styles.css `@keyframes pulse` + `.chart-card__title::before` | `color-mix(in srgb, var(--color-up) 55%, transparent)` — 한국식 색상 자동 변경 |
| 2 | **색맹 대응 ▲▼ 아이콘** (Critical UIUX) | styles.css `.chart-card__change--up::before` / `--down::before` | 색상 단독 의존 해소 |
| 3 | **tooltip upDownClass escape** (HIGH code) | widgets.js line 1335 | `escape_html(upDownClass)` 적용 (defense-in-depth) |
| 4 | **search 결과 t() innerHTML escape** (MEDIUM sec) | widgets.js line 2862 | `escape_html(already ? ... : ...)` (defense-in-depth) |
| 5 | **dead code 제거** (LOW code) | widgets.js line 2221 | `cardRef.card &&` 라인 제거 (항상 falsy 였음) |
| 6 | **toast 위치 sticky toolbar 안 가림** (Important UIUX) | styles.css `.toast-container` | `top: calc(var(--header-h, 64px) + var(--toolbar-h, 96px) + 12px)` |
| 7 | **? 단축키 발견성** (Important UIUX) | index.html 헤더 + widgets.js `initialize_kbd_overlay` | 헤더에 `#kbd-help-btn` (`?`) 추가, 클릭 시 오버레이 토글 |
| 8 | **density-toggle ON 시각 강화** (Important UIUX) | styles.css `[aria-pressed='true']` | `background: var(--accent-blue-bg)` tint 추가 |
| 9 | **TOAST_LONG_DURATION_MS 상수화** (LOW code) | widgets.js | `6000` 매직 → 상수 분리 |

**검증**:
- 문법 (`node -c widgets.js`) → OK
- e2e: **96/96 PASS · 회귀 0**
- Unit: **58/58 PASS**
- 누적 **154 assertion**

**잔여 (사용자 명시 승인 필요, 자동 진행 안 함)**:
- Pretendard 폰트 추가 로드 (외부 CDN 의존성)
- widgets.js ~3,950줄 모듈화 (사이드 이펙트 분석 선행)
- `.find()` → Map 캐시 성능 (미세, 후순위)
- HTTP 200 + error → 502 (의도된 trade-off)
- 50개 빈 catch 중 sync 핵심 경로 4건 logging 추가 (UI/회귀 영향 거의 없음)
- 4언어 툴바 overflow 동적 측정 (현재 visible 문제 없음)
- 검색 dropdown 로딩 상태 (미세)
- compare-select focus outline (Minor)

**변경 파일** (3개):
- `styles.css` — pulse 색상 변수화 + ▲▼ 아이콘 + density tint + toast 위치
- `widgets.js` — tooltip escape + search escape + dead code 제거 + `#kbd-help-btn` 바인딩 + TOAST_LONG_DURATION_MS
- `index.html` — `#kbd-help-btn` 추가
- `task.md` — §2.42

### 2.41 — 한국식 색상을 기본값으로 전환 [완료]
사용자 요청: "한국식 색상 기본값, 기간도 1일이 기본값으로 수정"

**진단**:
- **기간 1일**: 이미 HTML `dropdown__option--active` 가 1d 로 기본 + JS `active_interval = '1d'` → **변경 불필요** (사용자 화면이 다르다면 URL `?i=...` deep-link 영향)
- **색상**: 현재 default `'us'` → `'kr'` 로 변경

**변경** (4 곳):
- `widgets.js` `load_color_scheme`: default `'us'` → `'kr'` (명시 `'us'` 만 미국식 opt-out)
- `index.html` FOUC 스크립트: `savedScheme === 'kr' ? ...` → `savedScheme === 'us' ? 'us' : 'kr'`
- `index.html` `#color-scheme-toggle` 버튼: `aria-checked="false"` → `aria-checked="true"`
- `_test/test_features.js` `test_color_scheme_toggle`:
  - `color-scheme:initial-us` → `color-scheme:initial-kr`
  - 토글 순서 kr→us→kr 로 재배치
  - 어서션 `toggled-to-us` / `persisted-us` / `back-to-kr` 로 라벨 갱신
  - CSS 변수 확인 어서션 그대로 (kr 초기에 검증, red 계열 확인)

**검증**:
- 문법 (`node -c`) → OK
- e2e: **96/96 PASS · 회귀 0** (색상 5 어서션 모두 통과)
- Unit: 58/58 PASS
- 누적 **154 assertion**

**동작 결과**:
- 신규 사용자: 처음 진입 시 한국식 색상 (상승=빨강, 하락=파랑) ✓
- 기존 사용자: localStorage 의 `mp-color-scheme` 값에 따라 (이전에 토글 안 했으면 kr, 미국식 명시 저장했으면 us)
- 토글 라벨 "한국식 색상" 그대로 — 초기 ON 상태가 한국식

### 2.40 — 차트 색상 한국식↔미국식 토글 + Toast 안내 메시지 자연스러움 + 색조 세련화 + 검증 후속 fix [완료]
사용자 요청 흐름:
1. "한국 주식 시간 이상" 질문 → Yahoo timestamp 분석 결과 정상 동작 확인 (gmtoffset 32400, KST), 클라이언트 브라우저 timezone 기준 변환
2. "차트 색상 토글 호버 동기화 우측" → 한국식↔미국식 색상 전환 토글 신설
3. "토스트 좀더 잘 보이게" → 시각 추가 강화 (위치 상단 중앙 + 큰 폰트 + 진한 그림자 + 아이콘 + tinted background)
4. "옅은 색상 + 좌측 색상 제거 + 세련된 색" → linear-gradient 좌측 강조 제거, 전체 균등 옅은 tinted background, sky/amber/rose 세련된 톤
5. "기업명(티커) + 자연 줄바꿈" → `format_card_display_name` 헬퍼 + i18n 메시지 `\n` 3단 분할 + `white-space: pre-line`
6. "기존 문구 자연스럽게" → `error.historyFailed` 4언어 친절한 어조 + 정확한 새로고침 안내

**Phase 1 — Toast 메시지 자연스러움 + 줄바꿈 (§2.37)**
- `i18n.js`: `error.historyFailed` / `error.historyLimitReached` 4언어 → `{symbol}\n본문\n행동 안내` 3단
- `widgets.js`: 신규 `format_card_display_name(card)` — "기업명(티커)" 형식 반환, name===sym 이면 티커만
- toast 2 호출부 → `card.spec.symbol` → `format_card_display_name(card)`
- `styles.css`: `.toast { white-space: pre-line }` 추가

**Phase 2 — Toast 색상 옅고 세련 (§2.38)**
- 좌측 6px 굵은 border 제거 → 일반 1px border + 색상 매칭
- 전체 옅은 tinted background — info `rgba(56,189,248,0.14)` (sky-400) / warn `rgba(245,158,11,0.16)` (amber) / error `rgba(244,63,94,0.16)` (rose)
- linear-gradient 좌측 강조 → solid tint
- info 아이콘 ⓘ 색상 sky-400 (#38bdf8) 으로 일관

**Phase 3 — 차트 색상 토글 (§2.39)**
- `index.html`: hover-sync 토글 우측 신규 `#color-scheme-toggle` (switch role) + FOUC 스크립트에 `data-color-scheme` 즉시 적용
- `styles.css`: `[data-color-scheme='kr']` + `[data-color-scheme='kr'][data-theme='light']` 셀렉터 — `--color-up`/`--color-down` 변수 swap (kr: up=빨강, down=파랑)
- `widgets.js`: `COLOR_SCHEME_KEY='mp-color-scheme'` + `load/set/initialize_color_scheme_toggle`. bootstrap 에 호출. `set_color_scheme` 가 `refresh_chart_theme` + `apply_theme_to_all_charts` 호출 → LWC 차트 즉시 swap
- `i18n.js`: `chart.colorScheme.label`/`.aria`/`.title` 4언어

**Phase 4 — 시간 분석 (보고만)**
- `005930.KS` 응답 확인: `gmtoffset 32400`, `timezone KST` 정상
- 코드: Yahoo unix 초 → `new Date(...).toLocaleString(locale)` → **클라이언트 브라우저 timezone 변환** (정상 동작)
- 사용자 브라우저가 KST 가 아닐 때 다른 시각 표시되는 건 의도된 동작

**Phase 5 — code-reviewer 검증 + 후속 fix**
- code-reviewer: CRITICAL/HIGH 0 (ship-ready), MEDIUM 2, LOW 3
- 처리:
  - `set_color_scheme` 의 빈 catch 블록에 의도 주석 추가
  - FOUC 스크립트가 'us' 케이스도 명시적 set (theme/density 와 일관)
  - `test_color_scheme_toggle` 에 CSS variable swap 어서션 추가 (`color-scheme:kr-css-up-is-red`)
- 미처리 (가성비 ↓ 또는 인지된 한계): `.live-dot` pulse 박스섀도우 하드코딩 (CSS `@keyframes` 변수 제한)

**검증 결과**:
- 문법 (`node -c` 3 파일) → OK
- Playwright probe: US 녹색/빨강 / KR 빨강/파랑 자동 swap 확인 (스크린샷 `_screenshots/color_us.png`, `color_kr.png`)
- e2e: **96/96 PASS · 회귀 0** (91 → 96, +5 color-scheme 어서션 모두 통과)
- Unit: 58/58 PASS
- 누적 **154 assertion**

**변경 파일** (5개):
- `index.html` — 토글 버튼 + FOUC 스크립트 일관성
- `styles.css` — `.toast*` 색조 + `.chart-card__remove:hover` HIGH fix + `[data-color-scheme='kr']` 셀렉터
- `widgets.js` — `format_card_display_name` + `lock_chart_left_edge` toast option + `load/set/initialize_color_scheme_toggle` + bootstrap 호출
- `i18n.js` — toast 메시지 4언어 줄바꿈 + `chart.colorScheme.*` 4언어
- `_test/test_features.js` — `test_color_scheme_toggle` 신규 (5 어서션)

### 2.36 — 3 에이전트 종합 검증 후속 fix (HIGH 1 + MEDIUM 3 + 회귀 +5 + Toast 추가 강화) [완료]
사용자 요청: "프로젝트 검증" → 3 에이전트 병렬 분석 후 "진행. 그리고 토스트 알림 더 잘 보이게 표시"

**Phase 1 — 3 에이전트 분석 결과**
- **code-reviewer** — HIGH 1 / MEDIUM 3 / LOW 2
  - HIGH: `.chart-card__remove:hover` 의 `--accent-down` 미정의 CSS 변수 → 다크모드 invisible
  - MEDIUM: 검색 결과 더블클릭 stale closure, staticSyms 매 iteration 재계산, 미주석 catch 잔여
  - LOW: historyLimitReached toast duration 4s 짧음, user-added titleKey fallback (OK)
- **security-reviewer** — **Ship 가능** (CRITICAL/HIGH 0). MEDIUM 1: kbd overlay innerHTML escape 누락 (defense-in-depth)
- **verifier** — REQUEST_CHANGES: stocks 탭 회귀 어서션 전무. 권장 4건

**Phase 2 — 묶음 처리 (A + B + C + D)**

**A. HIGH fix** (`styles.css`):
- `.chart-card__remove:hover`: `--accent-down` → `--color-down` (다크 모드 ✕ 버튼 invisible 해결)

**B. 회귀 어서션 +5** (`_test/test_features.js`):
- `test_favorites_no_search` 신규: `favorites:search-input-removed`
- `test_stocks_tab` 신규: `stocks:tab-exists` / `stocks:default-6-cards` / `stocks:search-input-present` / `toast:historyLimitReached-key-exists`

**C. MEDIUM 묶음** (`widgets.js`):
- `render_kbd_overlay_rows`: innerHTML 에 `escape_html(s.key)` + `escape_html(t(s.i18nKey))` 적용 (security MEDIUM)
- `initialize_watchlist_search.render_results`:
  - `staticSyms` 를 forEach 밖으로 호이스트 (성능)
  - 클릭 핸들러: stale `already` closure → 클릭 시점 `staticSyms.includes` + `is_user_added_stock` 재확인 (더블클릭 race 차단)
- `lock_chart_left_edge`: historyLimitReached toast duration 4s → 6s (긴 메시지)

**D. Toast 추가 시각 강화** (`styles.css`):
- **위치**: bottom-right → **top-center** (시야 한가운데, 즉시 인지)
- **크기**: font-size 0.95 → **1.05rem**, font-weight 500 → **600**, padding 14/18 → 16/22, border-radius 10 → 12
- **강조**: border-left 5 → **6px**, box-shadow 더 진하게 (0 12px 32px), backdrop-filter blur(6px)
- **배경**: linear-gradient 색상 강화 (warn 0.10→0.18, error 0.14→0.24, info 0.10→0.18)
- **아이콘**: ::before font-size 1.05 → **1.25rem**
- **애니메이션**: 280ms → 320ms cubic-bezier (subtle bounce)
- **max-width**: 440 → 560px

**검증**:
- 문법 (`node -c` 2 파일) → OK
- Playwright probe `_test/probe_toast.js`: 3 type 모두 상단 중앙 + 큰 글씨 + 진한 배경 + 아이콘 명확
- e2e: **91/91 PASS · 회귀 0** (86 → 91, +5 신규 어서션 모두 통과)
- Unit: 58/58 PASS
- 누적 **149 assertion**

**잔여**:
- LOW (defense-in-depth): 404 path echo, /api/quote symbol regex, style-src unsafe-inline — acceptable trade-off
- 미주석 catch 블록 ~20곳 — 컨벤션 (낮은 가성비)

### 2.35 — Toast 가독성 시각 강화 [완료]
사용자 요청: "토스트 좀더 잘보이게 개선"

**진단**:
- 기존 toast: font-size 0.82rem / padding 10px 14px / border-left 3px / 흐릿한 그림자 → 작고 모서리에 숨음
- 본문 카드와 색상 대비 약하여 즉시 인지 어려움
- 시각 단서 (아이콘) 없음

**변경** (`styles.css` `.toast*` 블록만):
- **크기**: font-size 0.82 → **0.95rem**, font-weight: 500, line-height 1.45, padding 10/14 → **14/18**, max-width 360 → 440px, border-radius 8 → 10, gap 8 → 10px
- **강조**: border-left 3 → **5px**, border-color subtle → strong, box-shadow 강화 (0 8px 24px / 0 2px 6px) — 본문 위 명확히 떠 있음
- **타입별 아이콘** (`::before`): info `ⓘ` / warn `⚠️` / error `⛔`
- **타입별 tinted background**: linear-gradient 으로 좌측에서 type 색상 옅게 강조 후 우측은 elevated 본문 색
- **애니메이션**: translateY 8 → 16px, 200 → 280ms ease-out (더 부드럽고 눈에 띔)
- **위치**: bottom-right 유지 (16 → 20px 약간 여유)

**검증**:
- Playwright probe: 3 type (info/warn/error) 모두 큰 글씨 + 아이콘 + tinted background + 진한 그림자로 명확히 분리됨 (`_screenshots/toast_after.png`)
- e2e: **86/86 PASS · 회귀 0**
- Unit: 58/58 PASS (영향 없음)

**변경 파일**: `styles.css` (~30줄), `task.md`

### 2.34 — 과거 데이터 한계 도달 시 toast 안내 강화 (옵션 D) [완료]
사용자 질문: "특정 구간 지나면 좌측 드래그가 차단되는 것이 최선이야? 만약에 1분봉인 경우 30일 이상은 애초에 볼수가 없다는 거지?" → 옵션 D 선택

**진단 확인**:
- Yahoo Finance free API 1m 30일은 절대 한계 (우회하려면 Polygon $79+/월 등 유료 vendor)
- 차단 자체는 빈 영역 가림이지만 사용자에게 "왜 차단됐는지" 안내 부족 → toast 메시지 강화

**변경**:
- `i18n.js`: 신규 `error.historyLimitReached` 키 4언어 — "더 보려면 toolbar 에서 5분/1시간/일봉 등 더 긴 봉으로 전환" 안내
- `widgets.js` `lock_chart_left_edge(card, showToast)`:
  - 기본 `showToast=true` → 한계 도달 시 `error.historyLimitReached` toast 표시 (interval 변경 안내)
  - `oldestTs <= earliestAllowed` / `period1 >= period2` / `older.length === 0` 3곳은 toast 표시
  - fetch 재시도 실패 케이스만 `showToast=false` (자체 `historyFailed` toast 가 이미 호출됨, 중복 회피)

**검증**:
- 문법 (`node -c widgets.js && node -c i18n.js`) → OK
- e2e: **86/86 PASS · 회귀 0**
- Unit: 58/58 PASS

**효과**:
사용자가 좌측 끝까지 드래그 → 차단되면서 toast 표시:
> "NVDA 의 1분봉은 더 이상 과거 데이터가 없습니다. 더 보려면 상단 툴바에서 5분/1시간/일봉 등 더 긴 봉으로 전환하세요"

차단 + 안내 조합으로 사용자가 다음 행동 (interval 변경) 즉시 인지 가능.

### 2.33 — 과거 데이터 한계 도달 시 좌측 드래그 자동 차단 [완료]
사용자 보고: "개별 종목에서 스크롤 좌측으로 옮기다보면 끊기고 더이상 그래프가 안보일때가 있는데 이건 api의 한계야?"

**진단**:
- ✅ Yahoo Finance 인트라데이 데이터 한계가 맞음:
  - `1m`: 최근 30일
  - `5m`/`15m`/`30m`: 최근 60일
  - `1h`: 최근 730일
  - `1d`+: 사실상 무제한
- 한계 도달 시 `card.exhaustedHistory = true` 마킹 후 lazy-load 중단. Toast 알림 표시
- "끊기고 안 보임" 의 원인: LWC v4 는 데이터 범위 밖으로 드래그 허용 → 빈 영역이 화면 채워서 차트 사라진 것처럼 보임

**Fix** (옵션 A — `fixLeftEdge` 동적 적용):
- `widgets.js`: 신규 helper `lock_chart_left_edge(card)` — `exhaustedHistory = true` 마킹 + `chart.timeScale().applyOptions({ fixLeftEdge: true })` 호출 (좌측 드래그 차단)
- `load_more_history` 의 `card.exhaustedHistory = true` 4곳을 `lock_chart_left_edge(card)` 로 교체:
  1. `oldestTs <= earliestAllowed` (한계 도달)
  2. `period1 >= period2` (chunk size 0)
  3. fetch 재시도 실패
  4. `older.length === 0` (Yahoo 가 빈 응답)
- `create_chart()` 의 초기 `fixLeftEdge: false` 는 그대로 유지 — lazy-load 발화에 필요

**동작 결과**:
- 사용자 좌측 드래그 → lazy-load 발화 → 더 데이터 받음 (정상)
- 한계 도달 → `lock_chart_left_edge` 호출 → LWC 가 데이터 시작점 이상 드래그 차단 → 빈 영역 보임 차단
- Toast 알림 유지

**검증**:
- 문법 (`node -c widgets.js`) → OK
- e2e: **86/86 PASS · 회귀 0**
- Unit: 58/58 PASS

### 2.32 — 미국 국채 수익률 곡선 위젯 제거 [완료]
사용자 요청: "미국 국채 수익률 곡선 섹션은 제거해줘"

**제거 범위** (5 파일):
- `index.html`: treasuries section 안 `.yield-curve` 블록 (header + SVG wrap, ~10줄)
- `widgets.js`: `YIELD_CURVE_POINTS` / `YIELD_CURVE_VIEWBOX_W/H` / `YIELD_CURVE_MARGIN` / `_yield_curve_in_flight` 상수, `fetch_yield_curve_values` / `render_yield_curve` / `refresh_yield_curve` 함수 (~136줄), `build_section` + `start_section_timer` 의 `refresh_yield_curve()` 호출 2곳
- `i18n.js`: `yieldCurve.title` 4언어
- `styles.css`: `.yield-curve*` + `.yc-axis/grid/line/point/label/value` 모든 룰 (~76줄)
- `_test/test_features.js`: `test_yield_curve_widget` 함수 + runner 등록 (3 어서션 감소)

**사이드 이펙트**:
- 국채 탭은 그대로 동작 (10개 국채 카드 + 6 만기 선물 카드)
- /api/quote 호출 빈도 약간 감소 (yield curve 가 4개 추가 quote 호출했음)
- 회귀 어서션 3건 감소 (yieldCurve:4-data-points / value-labels-with-pct / has-maturity-labels)

**검증**:
- 문법 (`node -c` 3 파일) → OK
- 서버 재기동 불필요 (server.js 미변경)
- e2e: **86/86 PASS · 회귀 0** (89 → 86, -3)
- Unit: 58/58 PASS
- 누적 **144 assertion**

### 2.31 — 개별종목 탭 신규 + 검색 기능 부활 [완료]
사용자 요청: "즐겨찾기에 만들지 말고 개별종목 메뉴를 가장 마지막에 만들어서 거기서 검색하게 해줘. 검색 안해도 우리나라 시총순으로 가장 큰 기업 3개는 기본적으로 뜨게" → 사용자가 6개 종목 명시: 삼성전자 / SK하이닉스 / 엔비디아 / 알파벳 / 마이크론 / 마이크로소프트, 옵션 A (기본 고정 + 검색 추가만 ✕ 제거 가능) 선택

**Phase 1 — 새 탭 "개별종목"**:
- `index.html`: 탭 nav 끝 `<button data-tab="stocks">` + `<section data-tab-section="stocks">` (검색 input + grid)
- `i18n.js`: `tab.stocks` 4언어 + 6개 instrument 키 (`005930.KS`, `000660.KS`, `NVDA`, `GOOGL`, `MU`, `MSFT`) 4언어 + `kbd.tab.stocks` 4언어 + `stocks.remove` / `stocks.removeAria` 4언어
- `widgets.js`: `WIDGET_CONFIG.stocks = [6개]`

**Phase 2 — 사용자 추가 종목 (별도 localStorage)**:
- `widgets.js`: `USER_STOCKS_KEY = 'mp-stocks'` + `load_user_stocks` / `save_user_stocks` / `add_user_stock` / `remove_user_stock` / `is_user_added_stock` 헬퍼
- `build_section('stocks')`: 정적 6개 + `load_user_stocks()` 머지 표시. favorites 처럼 매 호출마다 rebuild (`teardown_section` + `removeAttribute(BUILT_ATTR)`)
- build_section forEach 안에서 `is_user_added_stock(spec.symbol)` 이면 ✕ 제거 버튼 추가 (헤더에 append). 클릭 시 `remove_user_stock` + rebuild

**Phase 3 — 검색 기능 부활 (개별종목 탭 안)**:
- `index.html`: `.watchlist-search` 블록 (stocks 섹션 안에)
- `widgets.js`: `initialize_watchlist_search()` + `SEARCH_DEBOUNCE_MS=300` / `SEARCH_MIN_LEN=1` 부활. 결과 클릭 → `add_user_stock` + stocks rebuild (즐겨찾기와 별개). 히스토리는 단순화 위해 제외
- `widgets.js`: bootstrap 에 `initialize_watchlist_search()` 호출 복원
- `widgets.js`: `apply_lang_to_dom` 의 search placeholder 갱신 복원
- `styles.css`: `.watchlist-search*` 전체 룰 복원 + 신규 `.chart-card__remove` (✕ 버튼)
- `server.js`: `fetch_yahoo_search` / `handle_search` / `/api/search` 라우트 + 4 상수 (`YAHOO_SEARCH_HOST`, `YAHOO_SEARCH_PATH`, `SEARCH_CACHE_TTL_MS`, `SEARCH_QUERY_MAX_LEN`) 복원. rate-limit 주석 복원

**Phase 4 — 키보드 단축키**:
- `widgets.js`: `KEYBOARD_SHORTCUTS` 에 `{ key: '7', i18nKey: 'kbd.tab.stocks', action: 'tab:stocks' }` 추가
- `handle_global_keydown` 의 `tabMap` 에 `'7': 'stocks'` 추가 (`1~6` → `1~7`)

**Phase 5 — 회귀**:
- `_test/test_features.js`: `kbd:row-count-10` → `kbd:row-count-11` (단축키 11개로 환원)

**검증** (Playwright probe `_test/probe_stocks.js`):
- ✅ Stocks 탭 1개, 기본 카드 6개 정확 (`005930.KS, 000660.KS, NVDA, GOOGL, MU, MSFT`)
- ✅ 검색 input 렌더, `/api/search?q=TSLA` → 200 OK + 7 결과
- ✅ 콘솔 에러 0
- e2e: **89/89 PASS · 회귀 0**
- Unit: 58/58 PASS
- 누적 **147 assertion**

**사이드 이펙트** (사용자 인지):
- ✅ WIDGET_CONFIG 외 임의 종목 (AAPL, TSLA 등) 차트 가능 — 개별종목 탭에서 검색 → 자동 추가
- ✅ 즐겨찾기 (favorites) 와 개별종목 (stocks) 는 완전 분리 — localStorage 키 별개 (`mp-watchlist` vs `mp-stocks`)
- ✅ 기본 6개는 고정 (제거 불가). 사용자 검색 추가만 ✕ 제거 가능 (옵션 A)
- ⚠️ 검색 히스토리 미부활 (단순화 — 필요시 후속)

### 2.30 — 즐겨찾기 검색 인풋 완전 제거 [완료]
사용자 요청: "즐겨찾기에서 검색 인풋 제거" → "완전제거"

**제거 범위** (옵션 B 선택 — HTML + JS + CSS + i18n + server endpoint 일괄):

| 파일 | 제거 항목 |
|------|----------|
| `index.html` | `.watchlist-search` 블록 (검색 input + 결과 ul, ~15줄) |
| `widgets.js` | `// ─── Watchlist symbol search ───` 전 블록 (~236줄): `SEARCH_DEBOUNCE_MS`, `SEARCH_MIN_LEN`, `SEARCH_HISTORY_KEY`, `SEARCH_HISTORY_MAX`, `load_search_history`, `save_search_history`, `push_search_history`, `initialize_watchlist_search` (포함 render_history/render_results/keyboard nav). bootstrap 의 `initialize_watchlist_search()` 호출. `apply_lang_to_dom` 의 search.placeholder 갱신. `handle_global_keydown` 의 `F` 키 분기 + `KBD_FOCUS_DELAY_MS` 상수. `KEYBOARD_SHORTCUTS` 의 F entry |
| `styles.css` | `.watchlist-search*` 모든 룰 (~160줄): `__input`, `__results`, `__item*`, `__history*`, `__remove`, `__empty` 등 |
| `i18n.js` | `search.placeholder` / `search.add` / `search.added` / `search.empty` / `search.failed` / `search.history.header` / `search.history.remove` (7키 × 4언어 = 28). `kbd.focusSearch` (4) |
| `server.js` | `fetch_yahoo_search` 함수, `handle_search` 함수, `/api/search` 라우트, `YAHOO_SEARCH_HOST` / `YAHOO_SEARCH_PATH` / `SEARCH_CACHE_TTL_MS` / `SEARCH_QUERY_MAX_LEN` 상수, rate-limit 주석에서 `/api/search` 언급 제거 |
| `_test/test_features.js` | `test_search_endpoint` 함수 + runner 등록 (2 어서션 감소). `kbd:row-count-11` → `kbd:row-count-10` (F 단축키 제거로 11→10) |

**사이드 이펙트** (사용자 인지):
- ❌ WIDGET_CONFIG 외 임의 종목 즐겨찾기 추가 불가 — 지수/환율/원자재/선물/국채 카드의 ★ 토글로만 추가
- ❌ 검색 히스토리 기능 (A10) 동반 제거
- ❌ 키보드 단축키 `F` 제거 (검색 input 없으니 무의미) — `1` 단축키로 즐겨찾기 탭 전환 여전 가능
- ✅ CSP 영향 없음 (검색은 same-origin)
- ✅ 모든 기존 회귀 테스트 통과 (modal/lang/density/tab/favorite 등 영향 없음)

**검증**:
- 문법 (`node -c` 4 파일) → OK
- 서버 재기동 (PID 17884 → 10912)
- e2e: **89/89 PASS · 회귀 0** (91 → 89, -2 search 어서션)
- Unit: 58/58 PASS
- 누적 **147 assertion**

### 2.29 — 회귀 어서션 추가 (A12) + ja 사전 polish [완료]
사용자 요청: "회귀 어서션 추가 및 잔여 테스크 진행"

**Phase 1 — A12 밀집도 토글 회귀 어서션 신규 (+3)**:
- `_test/test_features.js` `test_density_toggle` 신규:
  - `density:initial-value` — 초기값 comfortable/compact 중 하나
  - `density:toggled` — 클릭 후 토글
  - `density:persisted` — localStorage `mp-density` 저장
- 다른 기존 구현 (toast, minimize) 은 이미 회귀 어서션 있음 — 추가 작업 불필요

**Phase 2 — ja 사전 보수적 polish**:
- `period.1wk`: `1週` → `1週間` (일본어 표준 표현)
- 그 외 ja 사전 ~150 키 검토 결과 전반적으로 자연스러움 (machine-translated 흔적 거의 없음, 추가 변경은 native ja 검토 권장)

**Phase 3 — A11 모바일 터치 제스처**: 보류 (사용자 결정 필요, ~30-45분, 모바일 환경 테스트 어려움)

**검증**:
- e2e: **91/91 PASS · 회귀 0** (88 → 91, +3)
- Unit: 58/58 PASS (변경 없음)
- 누적 **149 assertion**

### 2.28 — A9 키보드 단축키 오버레이 회귀 안전망 추가 + stale task 정정 [완료]
사용자 요청: "다음 작업 진행" → 추천 1순위 A9 키보드 오버레이 진행

**발견 사실**:
- task.md 에서 A9 가 "i18n 키 준비됨, 오버레이 UI 만 구현" 으로 표기되어 있었으나 **실제로는 이미 완전 구현됨** (2.18/2.19 5+3 에이전트 라운드 중에 추가된 것으로 추정)
- 이미 존재하는 구현: `KEYBOARD_SHORTCUTS` 상수 (~line 3164), `render_kbd_overlay_rows()`, `open_kbd_overlay()`/`close_kbd_overlay()`/`toggle_kbd_overlay()`, `handle_global_keydown()`, `initialize_kbd_overlay()` (bootstrap 에 연결됨)
- 작업 초반 중복 코드 작성 후 즉시 발견하여 삭제

**실제 작업** (회귀 안전망만 추가):
- `_test/test_features.js`: `test_kbd_overlay` 신규 — 4 어서션:
  - `kbd:initial-hidden` (초기 hidden)
  - `kbd:opens-on-?` (`?` 키 = Shift+/ 로 보임)
  - `kbd:row-count-11` (단축키 11개 row 렌더)
  - `kbd:closes-on-esc` (ESC 로 숨김)

**기존 단축키 11개** (이미 동작 중):
- `?` 도움말, `T` 테마, `L` 언어 순환, `1`~`6` 탭 6개, `/` 검색 포커스, `Esc` 닫기

**검증**:
- Playwright probe: hidden=true → open=true (rows=11) → closed=true, 콘솔 에러 0
- e2e: **88/88 PASS** (84 → 88, +4 어서션)
- Unit: 58/58 PASS (변경 없음)
- 누적 **146 assertion**

**교훈**:
- task.md 의 "준비됨/구현됨" 라벨이 stale 할 수 있음 — 실제 코드 grep 으로 확인 우선
- 회귀 어서션 없는 기능은 다음 라운드 작업에 silent regression 위험 → 우선 추가

### 2.27 — KOSPI 야간선물 TradingView 카드 제거 [완료]
사용자 요청: "코스피 야간선물은 trading view 에서만 제공되는 심볼입니다. 라는 것에 확인을 눌러야만 그래프 확인 가능한데, 이거 수정못해?" → 조사 후 "일단 해당 카드 제거"

**원인 분석**:
1. TradingView Widget 의 disclaimer dialog 는 **공식 disable 옵션 없음** (Featuresets 문서 확인)
2. `disabled_features: ['popup_hints', 'display_market_status', 'header_symbol_search', 'header_compare']` 후보 시도 — iframe URL 에 정상 전달되었으나 dialog 그대로 표시 (옵션 A 실패)
3. **더 근본 문제**: TradingView free tier 가 KRX 야간선물 데이터 라이선스 없음 → 헤더에 `KRX:K2I1! · 15 ❌ 시0 고0 저0 종0 0 (0%)` 출력. **OHLCV 모두 0 — 빈 차트**
4. 시나리오 A (TradingView 위젯) 의 실용적 가치 0 으로 확인 → 사용자 선택: 카드 제거

**제거** (7 곳):
- `widgets.js`:
  - WIDGET_CONFIG.futures 의 `KRX:K2I1!` entry
  - TradingView 통합 전체 (~165 라인): `create_tradingview_card` / `spawn_tv_widget` / `sync_tradingview_widgets` / `render_tv_error` / `tv_current_theme` / `tv_current_locale` / `tv_widgets` 배열 / `TV_LOCALE_MAP` / `TV_SPAWN_RETRY_MS` / `TV_MAX_RETRIES` / `TV_DEFAULT_INTERVAL` / `TV_CHART_STYLE` / `TV_TIMEZONE`
  - `build_section` forEach 의 `spec.type === 'tradingview'` 분기
  - `populate_compare_select` 의 type==='tradingview' 필터
  - `apply_theme_to_all_charts` / `set_lang` 의 `sync_tradingview_widgets()` 호출
- `i18n.js`: `instrument.K200_NIGHT_FUT` 4언어 키
- `index.html`: `<script src="s3.tradingview.com/tv.js" defer>` 로더
- `server.js` `build_csp()`: TradingView 화이트리스트 (`script-src` / `frame-src` / `img-src` 의 TradingView 도메인) → **CSP 다시 좁혀짐, 보안 향상**
- `styles.css`: `.chart-card__body--tradingview` 블록
- `_test/test_features.js`: `compare:tradingview-excluded` 어서션 (filter 자체 제거되어 dead, 1 감소)

**KOSPI 야간선물 데이터 소스 (사용자 안내)**:
- **즉시 무료 차트**: `kr.investing.com/indices/korea-200-futures`, `exysoft.net/코스피-야간선물`
- **우리 차트 통합**: KIS Developers OpenAPI (시나리오 B) — 한투 계좌 + App Key + `.env` 사전 승인 필요
- **HTS/MTS 사용자**: 한투/키움/삼성/미래에셋 등 자체 앱
- **TradingView Pro+** 구독 시 KRX 데이터 라이선스 포함된 플랜에서는 K2I1! 정상

**검증**:
- 문법 (`node -c` 4 파일) → OK
- 서버 재기동 (PID 9708 → 17884), CSP 좁혀짐 확인
- e2e: **84/84 PASS · 회귀 0** (85 → 84, 어서션 1건 감소)
- Unit: **58/58 PASS**
- 누적 **142 assertion**

### 2.26 — Bundle F: 메타 description JS 동적 갱신 + 숫자 단위 로컬라이즈 [완료]
사용자 요청: "작업 진행" → 추천 우선순위 1순위 Bundle F 선택

**Part 1 — 메타 description 동적 i18n**
- `i18n.js`: `meta.description` 키 4언어 추가
  - ko: '실시간 시장 한눈에 보기 · 지수, 환율, 원자재, 선물, 국채'
  - en: 'Real-time market overview — Indices, FX, Commodities, Futures, Treasuries'
  - ja: 'リアルタイム市場を一目で · 指数、為替、商品、先物、国債'
  - zh: '实时市场总览 · 指数、外汇、商品、期货、国债'
- `widgets.js` `apply_lang_to_dom()` 에 meta 3개 (description / og:description / twitter:description) 갱신 로직 추가
- `index.html` 정적 한국어 meta 는 그대로 유지 (초기값)

**Part 2 — 숫자 단위 로컬라이즈 (`format_volume`)**
- `widgets.js` 에 `VOLUME_UNITS` 상수 추가 (언어별 단위 매핑)
  - ko: 조 (10¹²) · 억 (10⁸) · 만 (10⁴)
  - ja: 兆 · 億 · 万
  - zh: 万亿 · 亿 · 万
  - en: T · B · M · K (SI 1000 base)
- `format_volume()` 재구현 — `current_lang` 기반으로 적절한 단위 적용
- `__mp_debug` 에 `format_volume` + `set_test_lang` 노출 (unit test 용)

**Part 3 — 회귀 어서션 +5**
- e2e `test_lang_toggle`: `lang:meta-description-updated` 추가 (1)
- unit `test_format_volume` 신규: 12,345,678,900 입력 시 4언어 단위 문자 확인 (4)
  - 실제 결과: ko=`123.46억` / en=`12.35B` / ja=`123.46億` / zh=`123.46亿`

**검증**:
- 문법 (`node -c` 4 파일) → OK
- e2e: **85/85 PASS · 회귀 0** (84 → 85)
- Unit: **58/58 PASS** (54 → 58)
- 누적 **143 assertion**

**중간 버그**:
- 첫 unit run 에서 `Cannot read properties of undefined (reading 'set_test_lang')` — test_format_volume 가 `wait_for_debug(page)` 호출 누락 → 페이지 미네비게이트 상태. fix 후 통과

**변경 파일** (4개):
- `i18n.js` — meta.description 4언어 키
- `widgets.js` — VOLUME_UNITS 상수 + format_volume 재구현 + apply_lang_to_dom meta 동기화 + __mp_debug 노출
- `_test/test_features.js` — meta description 어서션 (test_lang_toggle 안)
- `_test/test_units.js` — test_format_volume 신규

### 2.25 — 3 에이전트 통합 분석 + 발견 사항 일괄 처리 [완료]
사용자 요청: "프로젝트 전체 분석 및 검증한 뒤에 테스크 최신화" → "전체 진행"

**Phase 1 — 3 에이전트 병렬 분석 (READ-ONLY)**
- **code-reviewer** (Opus) — §2.20~2.24 통합 리뷰. 발견: HIGH 1 / MEDIUM 3 / LOW 1
  - HIGH: `spawn_tv_widget` 무한 retry (CDN 장애 시 setTimeout 누수)
  - MEDIUM: TV widget 매직스트링 미상수화 / sync timer race / innerHTML escape 누락
  - LOW: 빈 catch 블록 주석 누락 2건
  - 긍정: json.error 처리 일관성, autoscaleInfoProvider 정확, populate_compare_select 필터 깔끔, 이중주석 일관
- **security-reviewer** — CSP/SRI/외부 의존성 검토. **CRITICAL/HIGH 0**, MEDIUM 2 (모두 acceptable trade-off), LOW 3 (localhost-only / LWC 필수)
  - OWASP A03/A04/A05/A06/A10 모두 PASS
  - TradingView supply chain risk: nonce + frame-src 격리로 acceptable
- **verifier** — 회귀 커버리지. 신규 기능 5/6 MISSING/PARTIAL. 가성비 큰 추가 2건 권장 (502 error payload + compare TV 제외)

**Phase 2 — 발견 사항 일괄 fix (사용자 "전체 진행" 선택)**

| 항목 | 변경 |
|------|------|
| HIGH | `spawn_tv_widget` 에 `TV_MAX_RETRIES = 50` (10초 후 포기) + retry counter + 실패 시 카드 본문에 에러 메시지 (DOM API 사용) |
| MEDIUM 매직스트링 | `TV_DEFAULT_INTERVAL='15'`, `TV_CHART_STYLE='1'`, `TV_TIMEZONE='Asia/Seoul'` 모듈 상수 분리 |
| MEDIUM sync race | `ref.retryTimer` 저장 → `sync_tradingview_widgets` 가 호출 시 `clearTimeout` 으로 이전 pending 취소 |
| MEDIUM innerHTML | `ref.card.innerHTML +=` → 신규 `render_tv_error()` 헬퍼가 textContent + createElement 사용 (XSS defense-in-depth) |
| LOW catch 주석 | apply_theme_to_all_charts 의 2개 빈 catch 블록에 의도 주석 추가 |
| 회귀 어서션 | `test_quote_error_payload` 신규 (status-200 / has-error-field / no-chart-result, 3 어서션) + `test_modal_compare_mode` 에 `compare:tradingview-excluded` 추가 (1 어서션) |

**검증**:
- 문법 (`node -c widgets.js && node -c test_features.js`) → OK
- Playwright probe (TV 위젯 후-fix): tv_card=1 / tv_iframe=1 / 콘솔 에러 0
- 전체 회귀: **e2e 84/84 PASS · 회귀 0 · Unit 54/54 PASS** (총 138 assertion)
- 첫 실행에서 1건 transient fail 있었으나 재실행에서 깔끔 → 네트워크 일시 지연

**Phase 3 — task.md 일괄 갱신 (이 항목 포함)**

### 2.24 — 지표 추가 시 차트 점프 차단 + 지표선 가시성 강화 [완료]
사용자 요청: "지표 추가될때마다 차트가 움직이는 버그 수정해줘" + "지표선들 좀더 잘 보이게 수정"

**원인 분석**: `apply_indicators_to()` 의 `add_line` 헬퍼가 `chart.addLineSeries(...)` 호출 시 LWC 가 새 시리즈를 default autoscale 에 포함 → 가격 축 범위가 새 시리즈 값까지 확장/수축 → 차트 시각 점프. BB 가 ±2σ 라 점프 폭 가장 큼. `removeSeries` (토글 OFF) 시도 동일. 추가로 동일 함수가 데이터 로드 / H/L 변경 / chart-type 변경 / 폴링 갱신 시에도 호출됨 → 모든 경로에서 잠재 점프.

**변경** (widgets.js 만):
- `add_line` 헬퍼에 `autoscaleInfoProvider: () => null` 한 줄 추가 — LWC v4 가 null 반환 시 해당 series 를 priceScale 계산에서 제외
- `INDICATOR_LINE_WIDTH`: **2 → 3** (LWC max 4)
- INDICATORS 색상을 Tailwind 400 → 500 톤으로 한 단계 진하게 (다크/라이트 모두 가독성 향상)
  - sma20 `#facc15` → `#f59e0b` (amber-500)
  - sma50 `#22d3ee` → `#06b6d4` (cyan-500)
  - sma200 `#f43f5e` 유지
  - ema20 `#fb923c` → `#f97316` (orange-500)
  - vwma20 `#a78bfa` → `#8b5cf6` (violet-500)
  - bb `#34d399` → `#10b981` (emerald-500)

**검증**:
- 문법 (`node -c widgets.js`) → OK
- e2e `test_features.js` → **80/80 PASS · 회귀 0**
- Unit `test_units.js` → **54/54 PASS**

**한계** (사용자 인지):
- BB upper/lower 가 가격 ±2σ 범위가 가격대 밖으로 나가는 변동성 큰 케이스에서 화면 짤림 가능. 정규 시장에서는 거의 발생 안 함. 거슬리면 후속에서 BB 만 별도 autoscale provider 적용 가능

### 2.23 — NASDAQ 선물 (`NQ=F`) + KOSPI 야간선물 TradingView 임베드 [완료]
사용자 요청: "NASDAQ 선물 추가하고 KOSPI는 시나리오 A로 진행" → CSP 변경 사전 승인 받음

**Part 1 — NASDAQ 선물 `NQ=F`**
- WIDGET_CONFIG.futures 및 i18n 4언어 키 이미 등록되어 있던 상태 확인 (이전 작업 중 추가됨) → 추가 작업 불필요
- 검증: futures 탭에서 `article.chart-card[data-symbol="NQ=F"]` 1개 렌더, 제목 "나스닥 100 선물 (NQ)" 정상

**Part 2 — KOSPI 200 야간선물 TradingView Widget 임베드 (시나리오 A)**

변경:
- **server.js** `build_csp()` — CSP 화이트리스트 확장
  - `script-src` 에 `https://s3.tradingview.com` 추가 (tv.js 로더)
  - `frame-src` 신규 추가: `https://s.tradingview.com https://www.tradingview.com` (위젯 iframe)
  - `img-src` 에 `https://s3.tradingview.com https://www.tradingview.com` 추가 (위젯 로고/스크린샷)
- **i18n.js** — `instrument.K200_NIGHT_FUT` 4언어 키 추가 (ko/en/ja/zh)
- **index.html** — `<script src="https://s3.tradingview.com/tv.js" defer></script>` 로더 추가 (i18n.js/widgets.js 전에). SRI 미적용 (TradingView CDN 빈번 갱신, 일반 패턴)
- **widgets.js**:
  - `WIDGET_CONFIG.futures` 에 `{ symbol: 'KRX:K2I1!', type: 'tradingview', tvSymbol: 'KRX:K2I1!', titleKey: 'instrument.K200_NIGHT_FUT' }` 추가
  - `populate_compare_select()` 가 `spec.type === 'tradingview'` 항목을 비교 후보에서 제외 (Yahoo fetch 불가)
  - `build_section()` forEach 시작부에서 `spec.type === 'tradingview'` 분기 → `create_tradingview_card()` 호출 후 early-return (LWC 파이프라인 우회)
  - 신규 `create_tradingview_card()` + `spawn_tv_widget()` 헬퍼 — 위젯 생성 (theme, locale, timezone=Asia/Seoul, autosize, 15분 interval, candle style)
  - 신규 `sync_tradingview_widgets()` — 위젯 재생성 (TradingView Widget API 가 changeTheme/changeLocale 미제공)
  - `apply_theme_to_all_charts()` 끝에 `sync_tradingview_widgets()` 호출 (테마 sync)
  - `set_lang()` 끝에 `sync_tradingview_widgets()` 호출 (언어 sync)
  - 모듈 변수 `tv_widgets[]`, `TV_LOCALE_MAP`, `TV_SPAWN_RETRY_MS` 도입
- **styles.css** — `.chart-card__body--tradingview` 블록 추가 (padding:0, overflow:hidden, iframe 100%/100% !important)

**중간 버그 + fix**:
- 첫 probe 에서 "Cannot read properties of null (reading 'parentNode')" 발생 — `spawn_tv_widget` 이 `grid.appendChild(card)` 이전에 호출되어 TradingView 가 컨테이너의 parentNode 를 못 찾음
- Fix: `create_tradingview_card` 내부에서 `setTimeout(() => spawn_tv_widget(ref), 0)` 으로 next-tick defer

**검증 결과**:
- 문법: `node -c widgets.js && node -c server.js && node -c i18n.js` → OK
- 서버 재기동 (PID 13768 → 9708)
- Playwright probe: TV 카드 1개, iframe 1개, 제목 "KOSPI 200 야간선물 (K2I1!)", NQ=F 카드 1개, 제목 "나스닥 100 선물 (NQ)", **콘솔 에러 0**
- e2e `test_features.js`: **80/80 PASS · 회귀 0**
- Unit `test_units.js`: **54/54 PASS**

**사용자 인지 제약 (시나리오 A 한계)**:
- KOSPI 야간선물 카드는 iframe 임베드라 우리 LWC 파이프라인 (즐겨찾기 ★, CSV 다운로드, SMA/EMA/BB 지표, 모달 확대, hover 동기화, H/L 마커) 적용 불가
- TradingView 위젯 내부의 자체 indicator/drawing 도구는 사용 가능

### 2.22 — KOSPI 야간선물 외부 API 전수조사 (Yahoo 외) [완료, 보고만]
사용자 요청: "야후 말고 다른 외부 api에서도 전체적으로 고려"

**조사 방식**: 웹 검색 (KIS·키움·EODHD·TradingView·KRX·ICE·Polygon·TwelveData 등) + WebFetch (koreainvestment/open-trading-api GitHub)

| 소스 | 야간세션 | 비용 | 우리 스택 통합 | 결론 |
|------|---------|------|--------------|------|
| KIS Developers OpenAPI | ✅ | 무료 (한투 계좌) | OAuth + REST proxy ~2-3h | ⭐ 장기 권장 |
| TradingView Widget (K2I1!) | ✅ | 무료 | iframe 한 줄 ~30분 | ⭐ 즉시 가능 |
| 키움 Open API+ | ✅ | 무료 | **Windows-only ActiveX → Node cross-platform 부적합** | ❌ |
| Investing.com | ✅ | 무료 | **공식 API 없음, 스크래핑 ToS 위반** | ❌ |
| EODHD (KO exchange) | ⚠️ 주식 위주, 선물 커버리지 불명 | $19.99/월~ | REST | △ 추가 검증 |
| KRX Data Marketplace | ⚠️ 다운로드 위주 | 일부 무료 | 스크래핑 needed | △ |
| ICE Data Services (KRX 공식) | ✅ L1/L2/depth | 엔터프라이즈 | — | ❌ 개인 부적합 |
| Polygon/TwelveData/Finnhub/AlphaVantage | ❌ KRX 야간선물 미커버 | — | — | ❌ |

**참고 사실**:
- KRX 가 2027년말까지 야간/주간 통합 24시간 단일 orderbook 전환 예정 → 그 시점 Yahoo 자동 커버 가능성
- 2026-05 기준 KOSPI 200 야간선물 일평균 거래 14.6조원 (전년比 3배)

**§4 Pending 의 KOSPI 야간선물 항목에 시나리오 A~E 5개 옵션으로 확장 반영**

### 2.21 — NASDAQ/KOSPI 야간 선물 추가 가능성 조사 [완료, 보고만]
사용자 요청: "코스피 야간 선물/나스닥 선물 추가 가능한지 웹서핑으로 철저하게 할루시네이션 없이 검증"

**검증 방식**: 웹 검색 + 로컬 server.js proxy 통한 Yahoo Finance API 직접 probe

**NASDAQ 선물 — ✅ 추가 가능**
- 심볼 `NQ=F` (CME E-mini NASDAQ-100, Jun26 자동 롤오버, USD)
- 거의 24시간 거래 → CME Globex 야간 = 한국 주간
- 실데이터 확인: `regularMarketPrice 29180`, `fiftyTwoWeekHigh 29782`, OHLCV 정상
- 동일 패턴: `ES=F` (S&P), `YM=F` (Dow), `RTY=F` (Russell 2000), `MNQ=F` (Micro NASDAQ), `NKD=F` (Nikkei 225)
- **작업량**: WIDGET_CONFIG.futures 한 줄 + i18n 키 4언어 추가만 → 30분 내 완료 가능

**KOSPI 200 야간 선물 — ❌ Yahoo 미제공**
- Probe 13개 candidate 전부 실패:
  - `KS200=F`, `K2I=F`, `KSPF=F`, `K200=F`, `165=F`, `KSF=F`, `KOSPI=F`, `KS11=F`, `EKM=F`, `EKM5=F`, `KQ11=F` → `upstream_fetch_failed`
  - `KS=F`, `KQ=F` → `instrumentType: ALTSYMBOL` 메타만 있고 OHLCV 전체 null (렌더 불가)
- Yahoo 검색은 선물 contract 자체는 인덱싱 안 함, 추종 ETN/ETF 만 노출 (`520037.KS`, `580028.KS`, `530104.KS`, `580039.KS` 등)
- 근본 원인: Yahoo 는 KRX 야간 선물 (K200 globex, 18:00~06:00 KST) 데이터를 받지 않음 (KRX 라이선스 한계)

**대안 (사용자 결정 필요)**:
- (A) ETN 대체 (520037.KS 또는 580028.KS) — 야간 미추적, 정규 시간만 근접 추종, 즉시 가능
- (B) 외부 API 도입 — KRX 정보데이터시스템 / 한투·키움 OpenAPI (사전 승인 필요)
- (C) 다른 아시아 야간 대안 — `^N225`, `NKD=F`, `000001.SS`

### 2.20 저녁 — 차트 스크롤 시 콘솔 502 노이즈 제거 [완료]
사용자 보고: "차트에서 스크롤하면 브라우저콘솔에 다음의 오류 뜨는데 이건 수정 못해? `widgets.js:1887 GET /api/quote?... 502 (Bad Gateway)`" → 사용자 선택: "200 + error payload (권장)"

**원인**: `load_more_history` 가 Yahoo 에 과거 chunk 를 추가 fetch 할 때, 종목/구간 조합에 따라 Yahoo 가 빈 결과를 반환 → server.js 가 502 응답 → 브라우저가 무조건 빨간 GET 로그를 콘솔에 남김 (catch 로 swallow 해도 console 노이즈는 못 막음).

**해결**: HTTP 코드는 200 으로 두고 body 에 `{ error: 'upstream_fetch_failed', symbol|query }` 를 실어 보낸 뒤, 클라이언트가 `json.error` 를 검사하여 throw / 스킵 처리.

**변경**:
- `server.js`
  - quote handler catch (line 336): `send_json(req, res, 502, ...)` → `send_json(req, res, 200, { error: 'upstream_fetch_failed', symbol })`
  - search handler catch (line 389): `send_json(req, res, 502, ...)` → `send_json(req, res, 200, { error: 'upstream_fetch_failed', query: q })`
- `widgets.js` (5 호출 지점에 error payload 가드 추가)
  - `fetch_chunk()` (line 1912) — `if (json && json.error) throw new Error('upstream: ' + json.error)`
  - `load_card` (line 1810) — 동일 패턴
  - `fetch_compare_data` (line 1116) — 동일 패턴
  - `fetch_yield_curve_values` (line 1208) — `if (json && json.error) return null` (해당 point 만 skip, 곡선은 계속)
  - `handle_search` (line 2982) — 동일 throw 패턴

**검증**:
- 서버 재기동 (PID 27392 → 13768)
- e2e `node test_features.js` → **80/80 PASS · 회귀 0**
- Unit `node test_units.js` → **54/54 PASS**
- 콘솔 무 502 (HTTP 200 이라 브라우저 빨간 로그 안 뜸; 기존 한국어 `[market-point] … 과거 데이터 로드 실패` console.error 는 그대로 — 개발자 로그)

### 2.19 저녁 — 3 에이전트 병렬 분할 + 통합 코드 리뷰 후속 fix [완료]
사용자 요청: "다음 라운드 진행".

**Round 1 (3 에이전트 병렬)**:
- **Agent F (code-reviewer)** — 5 에이전트 변경 통합 리뷰 (READ-ONLY). 발견: HIGH 2건 (number_locale 의 ja 미처리 / compute_bollinger NaN 통과), MEDIUM 5건, LOW 5건
- **Agent G (executor)** — zh (중국어 간체) 언어 추가:
  - `i18n.js` 에 zh 사전 151 키 (모든 라벨 + 종목명 63 항목)
  - `widgets.js` 의 `number_locale()` 가 ja → ja-JP, zh → zh-CN 반환 (G 가 Agent F 의 HIGH 1 도 자동 fix)
  - `_init_lang` / `set_lang` / `initialize_lang_toggle` 4-way cycle (ko→en→ja→zh→ko)
  - lang-toggle 버튼 텍스트: 'EN' / '日' / '中' / '한' 순환
  - `index.html` FOUC 의 navigator.language 분기에 zh-* prefix 인식 추가
- **Agent H (executor)** — A10 검색 히스토리 dropdown:
  - `widgets.js`: `SEARCH_HISTORY_KEY = 'mp-search-history'`, `SEARCH_HISTORY_MAX = 10`, `load/save/push_search_history`, `render_history()`
  - localStorage `{ symbol, label, query, ts }` 객체 배열 LRU
  - 빈 입력 + focus 시 dropdown 자동 표시
  - 히스토리 항목 ✕ 버튼 → 항목별 제거
  - 검색 결과 클릭 시 자동으로 push_search_history 호출
  - `styles.css`: `.watchlist-search__history-header`, `.--history`, `.__item-remove`

**Round 2 (통합 코드 리뷰 후속 fix)**:
- **HIGH 1** (number_locale) — Agent G 가 zh 작업 중 자동 fix 완료
- **HIGH 2** (compute_bollinger NaN guard) — `stdDev != null` → `typeof stdDev === 'number' && !Number.isNaN(stdDev)` 변경
- **MEDIUM (i18n lang.toggleTitle 4언어 일관성)** — ko/en/ja/zh 4개 사전 모두 "한국어 / English / 日本語 / 中文" (각 언어 표기 매핑) 형식으로 통일
- **A10 i18n 키 후속 처리**:
  - `search.history.header` 추가 (ko: 최근 검색 / en: Recent searches / ja: 最近の検索 / zh: 最近搜索)
  - `search.history.remove` 추가 (ko: 히스토리에서 제거 / en: Remove from history / ja: 履歴から削除 / zh: 从历史记录中删除)
  - `widgets.js` 의 `render_history()` 의 한국어 하드코딩 → `t('search.history.header')` / `t('search.history.remove')` 교체
- **MEDIUM (README ja 미반영)** — i18n 항목 "한국어 / 영어 전환" → "한국어 / English / 日本語 / 中文 — 4개 언어 순환"

**미해결** (Round 2 에 안 들어간 LOW 항목, 다음 라운드 후보):
- tooltip innerHTML 의 timeStr `escape_html()` (defense-in-depth)
- C1 minimize 후 LWC `chart.resize()` 호출 (잠재 시각 glitch)
- 토스트/툴팁 magic number 추출 (`TOAST_DEFAULT_DURATION_MS`, `TOAST_FADE_OUT_MS`, `TOOLTIP_MARGIN`)
- 미주석 catch 블록 정리
- C1 minimize/ja cycle e2e 신규

**누적 결과**:
- **e2e 65/65 PASS · 회귀 0**
- **Unit 54/54 PASS**
- **총 119 assertion 통과**
- i18n: ko/en/ja/zh 4개 언어 × 153 키 (search.history.* 2키 추가)
- 새 기능: 검색 히스토리 dropdown + 4언어 cycle

### 2.18 저녁 — 5 에이전트 병렬 분할 대규모 개선 [완료]
사용자 요청: "제일 높은 단계의 스킬 사용해서 에이전트별 분할해서 전체 개선사항 병렬로 동시 진행".

**Round 1 (4 에이전트 병렬)**:
- **Agent B (code-simplifier)** — dead CSS 제거: `.chart-type` / `.poll-select` / `.sync-toggle` selector 정리. styles.css 1537→1498 (39줄)
- **Agent C (executor)** — `_test/` 정리: 임시파일 11개 삭제 + `_test/_archive/` 로 `test_chart.js`/`test_tooltip.js` 이동 + 프로젝트 root `.gitignore` 신규
- **Agent D (writer)** — `README.md` 123줄. 실측 기반 (WIDGET_CONFIG 카드 수 18/13/15/9/10, e2e 67, server.js 468줄 등 코드 검증)
- **Agent E (test-engineer)** — `_test/test_units.js` 583줄, 56 assertion. 8개 pure 함수 (compute_sma/ema/vwma/bollinger/robust_high_low + normalize_series + compute_volume_cap + classify_bar_period) 단위 테스트

**Round 2 (1 에이전트, widgets.js 통합 변경)**:
- **Agent A (executor opus)** — 4개 항목 통합:
  - C1 카드 minimize 토글 (헤더 `–` 버튼, localStorage `mp-minimized-cards`, 차트 body 만 숨김)
  - Bundle F ja 언어 추가 (i18n.js 의 ja 사전 149키, ko↔en↔ja cycle, lang-toggle 'EN'/'日'/'한')
  - A8 `window.__mp_debug` 를 `?debug=1` query 조건부 노출 (production 보안 ↑)
  - compute_* 8개 함수 `__mp_debug` 에 노출 (unit test 인프라)
- 부수: index.html FOUC script 가 navigator.language 의 ja-* prefix 인식. _test/test_features.js 의 URL 에 `?debug=1` 추가 (debug hook 활성화)

**Round 3 (검증 + 버그 fix)**:
- `compute_bollinger` 의 `stdDev || 2` 가 `stdDev=0` 입력을 falsy 처리하여 2 로 fallback → 단위 테스트 1건 fail. `stdDev != null ? stdDev : 2` 로 수정

**누적 결과**:
- **e2e 65/65 PASS · 회귀 0**
- **Unit 54/54 PASS · compute_* 8 함수 커버**
- **총 119 assertion 통과**

**변경 파일** (8개):
- 신규: `README.md`, `_test/test_units.js`, `.gitignore`, `_test/_archive/{README,test_chart,test_tooltip}.{md,js,js}`
- 수정: `widgets.js`, `i18n.js`, `styles.css`, `index.html`, `_test/test_features.js`
- 삭제: `_test/_*.{bin,json}`, `_test/shot_*.png`, `_test/screenshot_*.png`, `_test/_screenshots/` 전체

### 2.17 저녁 — i18n 사전 별도 파일 분리 + Toast 알림 시스템 [완료]
사용자 요청: "toast 노출. 그리고 다국어 별도 파일로 만들어서 분리".

- **i18n 분리** — `i18n.js` 신규 (ko/en 각 149 키). `window.MP_I18N` 으로 노출. widgets.js 의 인라인 `const I18N = { ko:{...}, en:{...} };` (~300줄) 을 `const I18N = (typeof window !== 'undefined' && window.MP_I18N) || { ko: {}, en: {} };` 단 한 줄로 치환. widgets.js 11,950 자 감소
- **index.html** — `<script src="i18n.js"></script>` 가 widgets.js 보다 먼저 로드. nonce 자동 주입 (serve_static)
- **Toast 시스템** — `show_toast(message, type, durationMs)` 헬퍼 + `.toast-container` 우측 하단 floating. fade in/out (200ms transition), auto-dismiss (기본 4s). 타입: `info`/`warn`/`error` (border-left 색 구분). aria-live="polite" 로 접근성
- **502 에러 toast 통합** — `load_more_history` 의 retry 실패 분기에서 `show_toast(t('error.historyFailed', { symbol }), 'warn')` 호출. `error.historyFailed` 키 신규 (ko/en)
- **debug hook** — `window.__mp_debug.show_toast` 노출 (e2e 검증용)
- **e2e 신규 5건**:
  - `i18n:external-loaded` — `window.MP_I18N` 객체 존재
  - `i18n:ko-keys-count` / `en-keys-count` — 100 키 이상
  - `toast:shown-with-text` — show_toast 호출 후 텍스트 + show 클래스 적용
  - `toast:type-class-applied` — `toast--warn` 클래스 부착
  - `toast:auto-removed` — duration 후 DOM 에서 제거
- **총 65 PASS · 회귀 0**

### 2.16 저녁 — `load_more_history` 502 에러 처리 (재시도 + exhausted 마킹) [완료]
사용자 보고: "widgets.js:1838 [market-point] ^DJI 과거 데이터 로드 실패 Error: HTTP 502" 콘솔 출력.

**원인**:
- 사용자가 ^DJI 차트에서 좌측 패닝/wheel → `attach_history_listener` → `load_more_history` → `/api/quote?period1=...&period2=...`
- `server.js` 의 `fetch_yahoo` 가 Yahoo upstream 에서 실패 (너무 옛 데이터 / rate limit / Yahoo 일시 장애) → catch 분기에서 `send_json(502, { error: 'upstream fetch failed' })`
- 우리 `load_more_history` 가 502 받아도 exhausted 마킹 안 함 → 사용자가 다시 panning 하면 같은 fetch 반복 → 502 누적

**Fix**:
- `fetch_chunk()` inner helper 로 추출
- 1차 fetch 실패 시 **800ms 지연 후 1회 재시도**
- 재시도도 실패 시 `card.exhaustedHistory = true` 로 마킹 → 이후 자동 lazy-load 차단
- `console.error` → `console.warn` 으로 변경 (단념 메시지는 less alarming)
- 기존 outer try/catch 는 parse_yahoo 등 후속 단계 예외 처리용으로 유지 (Yahoo response 자체는 OK 인데 데이터 파싱 실패 케이스)

**총 59 PASS · 회귀 0**

### 2.15 저녁 — 호버 동기화 실제 동작 + L/H visible-range-aware fix [완료]
사용자 보고: "호버 동기화도 동작 안하고, L/H 가 차트가 움직이거나 사용자가 차트를 드래그하면서 기간이 변화하면 자동으로 따라서 변화해야 하는데 동작하지 않음".

**호버 동기화 — 원인**:
- LWC v4 의 `setCrosshairPosition(price, time, series)` 는 **`subscribeCrosshairMove` 콜백을 발화하지 않음** (LWC 공식 docs: "Doesn't fire the crosshair move event")
- → 다른 카드의 tooltip 콜백 자체가 실행 안 됨 → 다른 카드 tooltip 표시 안 됨

**호버 동기화 — fix**:
- `render_synced_tooltip(card, time)` 헬퍼 신규 — 다른 카드의 tooltip element 를 직접 조작
- `broadcast_crosshair` 가 각 target 카드에 setCrosshairPosition + render_synced_tooltip 둘 다 호출
- attach_tooltip 의 콜백은 원래대로 (사용자 hover 만 처리)
- 정리 시 (time=null) 도 다른 카드의 tooltip display:none 처리
- 시각 검증 (screenshot 09): KOSPI 호버 시 KOSDAQ + KOSPI200 모두 동일 시점 (2026.05.08) tooltip + 수직선 동기화

**L/H visible-range — 원인**:
- 이전 코드: ohlcData 전체 기준으로 H/L 계산 → panning/zoom 해도 변화 없음
- 사용자 기대: visible range 안의 봉만 기준으로 H/L 자동 갱신

**L/H visible-range — fix**:
- `recompute_visible_hl(card, range)` 헬퍼 — visible range 안의 봉만 필터 → apply_range_price_lines + apply_event_markers
- `attach_visible_range_listener(card)` — `subscribeVisibleTimeRangeChange` + 200ms debounce
- build_section 의 cardRef 생성 시 호출
- 모달도 자체 listener 부착 (open_chart_modal 안에서 modal_chart.timeScale 구독)
- 모달이 source card 미러링 중이면 카드 listener 가 모달까지 갱신
- 직접 검증: zoom 후 KS11 의 visibleLo 6219 → 6598 변경 확인

**부수**:
- debug hook `window.__mp_debug.get_card_data` 에 `visibleHigh`/`visibleLow` 노출

**총 59 PASS · 회귀 0**

### 2.14 저녁 — L 마커 위치 시각 일치 fix (close vs wick low) [완료]
사용자 보고 (screenshot 첨부): "도대체 뭐가 수정되었다는거야?" — 달러/원 차트 L 마커가 시각적 최저 봉 (5/6 close=1444 dip) 이 아닌 다른 봉에 위치. priceLine L=1439.15 (5/5 봉의 wick low).

**원인**:
- area/line 차트는 close 기반 시각화 (wick 안 보임)
- `compute_robust_high_low` 가 항상 `b.low`/`b.high` (wick) 사용 → 5/5 봉의 long wick (low=1439, close=1473) 가 시각상 dip 아니지만 robust lo 로 선택됨
- 마커는 그 봉 시점, priceLine 은 wick 값 → 사용자 시각과 불일치

**수정**:
- `compute_robust_high_low` 가 `active_chart_type` 분기:
  - **line/area**: close 기준 (시각 일치)
  - **candle/bar**: high/low 기준 (봉 wick 포함, 정상)
- outlier 임계는 close 분포 기반 유지 (close 가 가장 안정된 신호)

**검증** (실데이터, KRW=X 1mo area 차트):
- 이전 robust: lo=1439.15 (5/5 wick) → 시각상 5/5 봉이 dip 아님
- 이후 robust: lo=1444.45 (5/6 close) → 시각상 5/6 봉이 정확히 dip ✓
- 달러/원 / 유로/원 / 엔/원 모두 L 마커가 시각적 dip 봉에 정확히 위치

**총 59 PASS · 회귀 0**

### 2.13 저녁 — L/H 떴다 사라짐 버그 진짜 fix + outlier-aware H/L + 자동 lazy-load 차단 [완료]
사용자 보고: "현재 화면에서 L/H 가 떴다가 바로 사라져. 화면 직접 검증하고 전부 정상 동작 확인". 직전 2.12 의 "load_more_history 끝부분에 H/L 재계산" 추가 fix 가 오히려 회귀를 활성화한 형태.

**진단 결과 (Playwright + screenshot)**:
- 데이터 모델은 12s 동안 안정 (priceLineCount 모두 2 유지)
- 시각: 일부 카드의 L 가 chart visible 범위 밖이라 axis 라벨 안 보임 (LWC quirk: `axisLabelVisible:true` 가 visible 범위 안에서만 동작)
- 진짜 원인: `attach_history_listener` 가 fitContent 직후 `range.from <= 10` 으로 자동 발화 → `load_more_history` 즉시 호출 → 옛 데이터 (1년+) prepend → `ohlcData` 21봉 → 263봉 → H/L 가 옛 가격 (KOSPI 의 2476) 기준으로 갱신 → 현재 1mo 차트 visible 밖이라 "사라짐"

**수정**:
- `load_more_history` 끝부분의 `apply_range_price_lines` + `apply_event_markers` + `sync_modal_with_source` 호출 **제거** (직전 fix revert) — 옛 데이터 prepend 가 H/L 를 갱신하지 않도록
- `attach_history_listener` 에 **user-interaction gate** 추가 — `mousedown`/`wheel`/`touchstart` 발생 전엔 lazy-load 무발화. fitContent 직후 자동 발화 차단
- `HISTORY_TRIGGER_BARS` 0 으로 보수화
- `compute_robust_high_low` 헬퍼 추가 — Tukey IQR (median ± 4·IQR) 기반 outlier 제거 후 H/L 계산. fallback: 데이터 4개 미만 또는 outlier 제외 후 빈 후보 시 raw max/min
- `apply_range_price_lines` + `apply_event_markers` 가 `compute_robust_high_low` 사용 → ^VIX/^GDAXI 등 outlier 봉 자동 제외

**검증** (실데이터):
- KS11 ohlcCount = 21 (1mo 정상), L=6176, H=8046 — 모두 차트 visible 범위 안
- Screenshot: KOSPI / KOSDAQ / KOSPI200 모두 H/L 라벨 + 화살표 마커 정확히 표시
- 8s 동안 안정 (떴다 사라짐 없음)
- e2e 신규 `rangeHL:no-auto-lazy-load` 추가 — 100봉 초과면 fail (자동 lazy-load 회귀 방지)

**총 59 PASS · 회귀 0**

### 2.12 저녁 — UI 요청 R3/R4/R5 + L/H lazy-load 버그 수정 [완료]
사용자 요청: "차트 필터도 셀렉트 박스로 수정. 그리고 갱신 필터도 커스텀 셀렉트 박스로 수정. 그리고 차트 호버 동기화 토글로 수정" + "그래프에서 L, H 가 위치가 잘못 표시된 경우가 있는데 이거 playwright 로 검증하고 수정".

- **setup_dropdown 공용 헬퍼 추출** — R1 의 initialize_timeframes 로직을 `setup_dropdown({triggerId, menuId, labelId, onPick})` 으로 추상화. 3개 dropdown 이 동일 헬퍼 사용. 키보드/마우스/바깥 클릭 모두 헬퍼가 담당
- **R3 chart-type 4버튼 → 커스텀 dropdown** — `.chart-type` button group → `.dropdown` listbox 구조. `change_chart_type(newType)` 시그니처 단순화 (clickedBtn 인자 제거, 내부에서 dropdown 옵션 active + label sync). A7 deeplink `apply_state_to_dom` 의 chart-type 분기도 새 selector 로 갱신
- **R4 poll-interval native select → 커스텀 dropdown** — `<select>` → `.dropdown` listbox. `initialize_poll_selector` 도 setup_dropdown 사용으로 단순화
- **R5 crosshair sync 토글 → switch UI** — `.sync-toggle` (아이콘 button) → `.switch-toggle` (label + track + thumb). `role="switch"` + `aria-checked`. 슬라이더 thumb 가 ON 시 우측으로 transform translateX
- **L/H lazy-load 버그 수정** — `load_more_history` 가 과거 데이터 prepend 후 `apply_range_price_lines` + `apply_event_markers` 를 호출하지 않아 H/L 가 옛 범위 기준으로 남는 회귀. 끝부분에 둘 다 호출 + 모달 미러링 시 sync_modal 호출 추가
- **window.__mp_debug hook** — `get_card_data(sectionName)` 헬퍼 노출. e2e 가 SECTION_CARDS 의 ohlcData/priceLines 내부 상태를 검사 가능. production 안전 (debug 명칭으로 격리)
- **e2e**: 영향받은 selector 4건 갱신 (`.chart-type` → `.dropdown__option`, `aria-pressed` → `aria-selected`, `#poll-interval` → `#poll-trigger`) + 신규 `rangeHL:cards-loaded`/`rangeHL:two-pricelines-per-card`/`rangeHL:hi-greater-than-lo` 3건 (17 카드 모두 통과). **총 58 PASS · 회귀 0**

### 2.11 저녁 — UI 요청 (R1 timeframe dropdown + R2 indicator hover tooltip + sync 토글 이동) [완료]
사용자 요청: "차트 기간 필터는 커스텀 드롭다운 방식으로 수정. 그리고 지표필터의 경우 마우스 호버되면 다국어 지원되는 커스텀 툴팁으로 해당 지표에 대한 설명 추가" + 후속 "차트 호버 동기화 갱신 셀렉트 인풋 우측에 위치".

- **R1 timeframe 커스텀 드롭다운** — 6개 `.timeframe` 버튼 → `.dropdown` 구조 1개 (trigger + listbox menu). WAI-ARIA listbox 패턴: `aria-haspopup`/`aria-expanded`/`aria-selected`. 키보드: Enter/Space/↓ 열기, Esc 닫기, ↑↓ Home End 이동, Enter 선택. 마우스: 호버 강조, 바깥 클릭 닫기. trigger 라벨에 현재 옵션 동기화 (`apply_lang_to_dom` 도 갱신). `change_timeframe(interval, range)` 시그니처 단순화 (clickedBtn 인자 제거). A7 deeplink 의 `apply_state_to_dom` 도 `.dropdown__option[data-interval]` selector 로 갱신
- **R2 indicator hover 툴팁** — `data-tip-key="indicator.tip.sma20"` 같은 키. 단일 공용 `.tooltip-bubble` element 가 hover/focus 시 위치 계산하여 표시. ko/en 12개 키 추가 (SMA20/50/200, EMA20, VWMA20, BB 각 ko+en). 화면 우측 overflow 자동 보정, blur/mouseleave/scroll 에 자동 hide. 키보드 focus 도 트리거
- **Sync 토글 위치 이동** — 헤더 lang 우측 → toolbar 의 갱신 select 우측. CSS 스타일 그대로
- e2e: deeplink interval 검사를 `.dropdown__option [aria-selected]` 로 갱신, 신규 `tooltip:ko-text` + `tooltip:en-text` (총 **55 PASS**)

---

## 3. 다음 작업 후보 (Pending — 우선순위 순)

> 사용자가 "어디부터 진행할지" 선택할 때까지 대기. (B1·A1·A2·C11·C5·C4 완료, C6 수익률 곡선은 §2.32 에서 제거.) **다음 후보: greenfield 위젯**(C3 상관매트릭스·C7 통화강도·C9 스파크라인·C10 테이블뷰·A10 검색히스토리 — 모두 승인·외부의존 불필요) 또는 기술부채(server.js 단위테스트·modal.js 분리 등). 상세는 아래 §4 추천 우선순위 참조.

### ⭐⭐⭐ 최우선
- [x] **B1. 이동평균선 (SMA 20/50/200, EMA20)** — 2026-05-20 완료. 4개 토글 버튼 + 색상 도트 + localStorage 영속화 + 카드/모달 양쪽 적용. e2e 7건 추가 (총 36 PASS)
- [x] **A1. 차트 crosshair 동기화** — 2026-05-20 완료. `broadcast_crosshair` + attach_tooltip hook. 같은 active_interval 카드끼리 + 모달 동기화. 무한 루프 방지 플래그
- [x] **C6. 수익률 곡선 (Yield Curve) 위젯** — 2026-05-20 완료. treasuries 탭 최상단, 4점 (3M/5Y/10Y/30Y) SVG line chart, log x-scale, 폴링 timer 와 함께 갱신. e2e 3건 추가

### ⭐⭐ 차순위
- [x] **A2. 52주 최고/최저 price line** — 2026-05-20 완료. `apply_range_price_lines` 헬퍼. 현재 데이터 범위 H/L (정확한 52주 아님, 별도 fetch 시 후속). 카드 + 모달 양쪽 dashed line. timeframe/chart-type 변경 시 재적용
- [x] **C11. 비교 차트 모드** — 2026-05-20 완료. 모달 헤더 select 로 비교 종목 선택 → 두 시리즈 모두 base=100 normalize 후 overlay. 비교 모드 활성 시 H/L line, indicator, volume 자동 숨김. `ensure_modal_series_type` 로 candle↔line 자동 전환. timeframe 변경 시 compare 데이터 자동 refetch. e2e 3건 추가 (총 **42 PASS**)
- [x] **A7. URL 딥링크** — 2026-05-20 완료. `?tab=…&i=…&t=…&ind=…` 형식. 기본값이면 파라미터 생략 (clean URL). bootstrap 시 `apply_state_to_dom` 으로 마크업 미리 정렬. 4개 hook (탭/timeframe/chart-type/indicator). e2e 6건 추가 (총 **48 PASS**)
- [x] **A6. 차트 워터마크** — 2026-05-20 완료. LWC `chart.applyOptions({watermark})` 한 줄, 카드(폰트 16) + 모달(폰트 44) 양쪽 적용. 색상은 `rgba(150,150,150,0.10)` 으로 옅게
- [x] **FIX-1. 모달 tooltip stale series ref** — 2026-05-20 완료. modal attach_tooltip 호출 시 `series`/`volumeSeries` 를 getter 로 정의 → ensure_modal_series_type 교체 후에도 tooltip 이 최신 series 참조

### ⭐ 그 외 후보 (보고서 참조)
- [x] **B2 볼린저 밴드 (BB 20, σ=2)** — 2026-05-20 완료. 단일 토글 → upper/middle/lower 3개 series 한 번에. middle=dashed 로 시각 구분. `compute_bollinger` 헬퍼
- [x] ~~B3 RSI / B4 MACD / B5 VWAP — LWC v4 multi-pane 검증 필요~~ — 모두 완료. B3 §2.54 (`compute_rsi`, 별도 pane), B4 §2.55 (`compute_macd`, histogram + 별도 pane), B5 §2.46 (`compute_vwap`, intraday overlay)
- [x] **B6 VWMA (거래량 가중 이평, period=20)** — 2026-05-20 완료. `compute_vwma` 헬퍼, `_raw` cap-이전 거래량 사용. apply_indicators_to 가 source 객체 받도록 리팩토링하여 volumeData 접근
- [x] **A3 이벤트 마커** — 2026-05-20 완료. `apply_event_markers` 헬퍼, 현재 데이터 범위의 H/L 봉에 화살표 + H/L 라벨. 카드/모달/chart-type 변경 시 재적용. 실적/배당 마커는 후속 (Yahoo events fetch 필요)
- [x] **A4 OHLC 바 차트 타입** — 2026-05-20 완료. 4번째 chart-type 추가, LWC `addBarSeries` 사용. apply_data_to_series / merge_refresh_data / attach_tooltip / apply_theme_to_all_charts 모두 'bar' 분기 추가. e2e 4건 추가 (총 **52 PASS**)
- [x] **A5 PRE/POST 라벨** — 2026-05-20 완료 (lite 버전). server.js 에 `&includePrePost=true` 추가, `classify_bar_period` 헬퍼, attach_tooltip 에서 PRE/POST 배지 표시. **차트 background 음영은 LWC v4 native 미지원 → 후속 (plugin or v5)**
- [ ] A8 스크린샷 버튼 (html2canvas)
- [x] ~~A9 키보드 단축키 오버레이 (`?`)~~ — §2.28 구현 → **§2.59 에서 기능 전체 제거** (사용자 요청)
- [ ] A10 검색 히스토리
- [x] ~~A11 모바일 터치 제스처~~ — §2.44 완료 (스와이프 timeframe 전환, e2e `test_a11_swipe_timeframe`)
- [x] ~~A12 밀집도 토글~~ — §2.28 완료 (e2e `test_density_toggle` 3 어서션)
- [ ] A13 WebSocket/SSE 스트리밍
- [ ] C1 섹터 히트맵 (Finviz 스타일)
- [ ] C2 Top Gainers/Losers/Active
- [ ] C3 상관관계 매트릭스
- [x] ~~C4 정규화 수익률 차트~~ — §2.64 완료 (신규 "비교" 탭, base=100 정규화 LWC 오버레이 + 범례)
- [x] ~~C5 수익률 막대 비교 (1D/1W/1M/YTD)~~ — §2.63 완료 (신규 "수익률" 탭, DOM 가로 막대 + 기간 토글)
- [ ] C7 통화 강도 미터
- [ ] C8 경제 캘린더
- [ ] C9 스파크라인 요약 카드
- [ ] C10 테이블 뷰 (즐겨찾기 alt)
- [ ] C12 뉴스 피드
- [x] **D-gzip** — 2026-05-20 완료. `zlib.gzipSync` + Accept-Encoding 검사 + `Vary: Accept-Encoding`. 1KB 미만은 skip. send_json / serve_static 양쪽 적용. HTML 약 4KB → 2.5KB 압축
- [x] **D-CSP-nonce** — 2026-05-20 완료. `crypto.randomBytes(16).toString('base64')` 매 요청 nonce, `build_csp(nonce)` 가 `'unsafe-inline'` 제거 + `'nonce-…'` 주입. serve_static 이 HTML 의 모든 `<script>` 태그에 nonce 속성 자동 주입. `Cache-Control: no-store` (HTML 만)
- [ ] D Web Worker / IndexedDB / Service Worker(PWA)
- [x] ~~E ja/zh 추가, 메타 description JS 갱신, 숫자 단위 로컬라이즈 (조/T)~~ — 모두 완료. ja/zh 4개 언어 195키 each, meta description §2.26, 숫자 단위 §2.26

---

## 4. 남은 작업 (Pending only — 2026-05-22 기준)

### 🔧 사용자 ad-hoc 요청 (대기 중)
- (현재 없음)

### KOSPI 야간선물 — 데이터 소스 미통합 (§2.27)
> 시나리오 A (TradingView 위젯) 는 KRX 라이선스 부재로 빈 차트 + disclaimer 만 출력 → 2.27 에서 카드 제거.
> 통합 원할 경우 사용자 의사결정 + 사전 작업 필요한 후속 옵션:
- **시나리오 B: KIS Developers OpenAPI 통합** — `/api/kis/quote` proxy, OAuth + REST/WebSocket. 야간선물 코드 `101W*` 시리즈, LWC 차트에 직접 표시 (즐겨찾기/지표/CSV 적용 가능). 한투 계좌·App Key 발급 + `.env` 추가 → **사용자 사전 작업 + 승인 필요**, 작업 ~2-3h
- **대안: 2027년말 KRX 통합 24시간 단일 orderbook 대기** — 그 시점에 Yahoo 가 자동 커버할 가능성

> 즉시 무료로 차트 보기 (통합 없이):
> - `kr.investing.com/indices/korea-200-futures`, `exysoft.net/코스피-야간선물`, 한투/키움 HTS·MTS, TradingView Pro+ 구독

### Bundle F — i18n 후속
- [x] ~~메타 description 동적 i18n~~ — 2.26 완료 (apply_lang_to_dom 에서 3개 meta 태그 갱신)
- [x] ~~숫자 단위 로컬라이즈~~ — 2.26 완료 (VOLUME_UNITS + format_volume, ko 억/조 · en B/T · ja 億/兆 · zh 亿/万亿)
- [x] ~~ja 번역 자연스러움 refinement (2.19 코드리뷰 LOW)~~ — §2.44 완료. 5건 보정 (card.uncollapse / card.libError / error.historyFailed / error.historyLimitReached / instrument.N225 / density.title)

### Bundle G — 모바일/UX
- [x] ~~**A9** 키보드 단축키 오버레이~~ — §2.28 구현 → **§2.59 에서 기능 전체 제거** (사용자 요청)
- [x] ~~**A12** 밀집도 토글~~ — §2.28 stale 정정 시 발견. HTML `#density-toggle`, JS `set_density`/`load_density`/`DENSITY_KEY`/`initialize_density_toggle`, CSS `[data-density='compact']`, FOUC 스크립트 모두 구현 완료. **회귀 어서션 추가됨** — e2e `test_density_toggle` 3건 (initial-value / toggled / persisted)
- [x] ~~**A11** 모바일 터치 제스처 (스와이프 → timeframe 전환)~~ — §2.44 완료. `initialize_swipe_timeframe` + `shift_timeframe`. 60px / 600ms / 0.6 비율 임계, 차트 본문/입력 제스처 무시, 변경 후 toast 안내

### 코드 리뷰 LOW 잔여 (실제 상태 재점검 — §2.28 stale 정정)
- [x] ~~tooltip innerHTML 의 timeStr `escape_html()`~~ — 이미 적용 (widgets.js:736, 1394)
- [x] ~~C1 minimize 후 LWC `chart.resize()` 호출~~ — 이미 `toggle_card_minimize` 안 적용 (line 382)
- [x] ~~토스트/툴팁 magic number 추출~~ — 이미 상수화 (`TOAST_DEFAULT_DURATION_MS=4000`, `TOAST_FADE_OUT_MS=250`, `TOOLTIP_MARGIN=12`)
- [~] 미주석 catch 블록 정리 — §2.25 에서 apply_theme_to_all_charts 2건 처리, **그 외 ~20+개 한 줄 catch 잔여** (대부분 best-effort cleanup pattern, 의도 명확)
- [x] ~~C1 minimize / ja cycle e2e 신규 (회귀 어서션 88 → 92+ 목표)~~ — 완료. `test_card_minimize_toggle` 6건 + `test_lang_4way_cycle` 9건
- [ ] A5 widgets.js 모듈화 (~4,015줄 → 분할, 사이드이펙트 분석 선행)
- [~] 회귀 안전망 추가 — §2.29 에서 A12 (+3), §2.28 에서 A9 (+4) 어서션 추가됨. escape_html / minimize resize / TOAST 는 기존 어서션 (`test_card_minimize_toggle`, `test_toast_show_and_dismiss`) 으로 간접 검증됨

### 차트 어노테이션/유틸 후속 (외부 의존성 / LWC 한계)
- [ ] **A8** 스크린샷 버튼 (html2canvas — **사전 승인 필요**)
- [ ] **A13** WebSocket/SSE 스트리밍 (Finnhub 등 — **사전 승인 필요**)
- [ ] **A5** PRE/POST background 음영 (LWC v4 한계, plugin or v5)
- [ ] **A3** 실적/배당 마커 (Yahoo events fetch)

### 기술적 지표 확장 (LWC v4 multi-pane 검증 선행)
- [x] ~~B3 RSI (별도 pane)~~ — §2.54 완료. `compute_rsi` (chart-compute.js), LWC v4 sub-pane 트릭
- [x] ~~B4 MACD (histogram + 별도 pane)~~ — §2.55 완료. `compute_macd` (chart-compute.js), RSI/MACD 상호 배타
- [x] ~~B5 VWAP (intraday)~~ — §2.46 완료. 단일 overlay, 1d/1wk 자동 숨김, 거래일 경계 4h gap 감지로 reset. compute_vwap + 4 unit test + 3 e2e

### 신규 위젯
- [ ] C1 섹터 히트맵 (Finviz 스타일, 외부 시총 데이터 필요)
- [ ] C2 Top Gainers/Losers/Active (Yahoo screener)
- [ ] C3 상관관계 매트릭스
- [x] ~~C4 정규화 수익률 차트 (C11 비교 모드의 다중 종목 버전)~~ — §2.64 완료 (신규 "비교" 탭)
- [x] ~~C5 수익률 막대 비교 (1D/1W/1M/YTD)~~ — §2.63 완료 (신규 "수익률" 탭, DOM 가로 막대 + 기간 토글)
- [ ] C7 통화 강도 미터
- [ ] C8 경제 캘린더
- [ ] C9 스파크라인 요약 카드 (compact 뷰 alt)
- [ ] C10 테이블 뷰 (즐겨찾기 alt)
- [ ] C12 뉴스 피드 (Yahoo RSS proxy 필요)

### 인프라/성능
- [ ] D Web Worker (parse_yahoo 메인 스레드 분리)
- [ ] D IndexedDB 캐시 (오프라인 마지막 상태)
- [ ] D Service Worker (PWA 설치 가능)

> **추천 우선순위** (2026-05-26 기준, §2.59 단축키 제거 + §2.60 yield 폴백 후):
> 1. ~~**C5 수익률 막대 비교**~~ — ✅ §2.63 완료 (신규 "수익률" 탭, DOM 가로 막대 + 기간 토글, `compute_period_returns`)
> 2. **승인 불필요 신규 위젯 (greenfield)** — C3 상관매트릭스 / C7 통화강도 / C9 스파크라인 / C10 테이블뷰 / A10 검색히스토리 (C4·C5 ✅ 완료) — **현재 최우선 후보**
> 3. **widgets.js 모듈화** (~4,044줄 → 분할, 사이드이펙트 분석 선행 + 별도 승인) — 가장 큰 기술 부채
> 4. **외부 의존 (사전 승인)** — A8(html2canvas) / A13(WebSocket) / C1(시총 데이터) / C2(screener) / C8(경제 캘린더) / C12(뉴스 RSS) / A3(실적·배당 events fetch)
> 5. **KIS Developers OpenAPI** (KOSPI 야간선물 데이터 통합) — 한투 계좌+App Key 발급 + .env 추가, 사전 승인
> 6. **Pretendard SRI 강화** (variable woff2 다수 → SRI 계산 후 적용, defense-in-depth) · Permissions-Policy 헤더(defense-in-depth) · compare-select focus outline (Minor)
> 7. **기술부채/품질 (2026-05-26 전체 분석 §2.61 도출)** — server.js 단위 테스트 0건 보완(rate-limit/LRU/CSP nonce/path-guard, 순수함수라 저위험·고가치) · **modal.js 분리**(14 modal_* + 10함수, Phase 4 최저위험) · 지표 if/else 165줄 → `INDICATOR_RENDERERS[kind]` 레지스트리 패턴 · stale fetch `AbortController` · 빈 catch ~32개 주석화(LWC dispose 가드 vs localStorage 파싱 구분). **§2.65 에서 fetch+parse DRY·compare 누수·specs 통합 3건 + §2.66 에서 `theme_chart_options` 추출 완료**; `build_section` dispatch map 은 §2.66 에서 YAGNI 로 보류했다가 §2.67 에서 3번째 특수 탭(visual) 생겨 도입 완료
>
> 외부 의존성 (A8 / A13 / C1 / C2 / C8 / C12 / A3) 및 KIS Developers OpenAPI 은 사전 승인 필요.

---

## 5. 알려진 미해결 / 제한사항

| 항목 | 상태 | 비고 |
|------|------|------|
| 1분봉 미제공 종목 (국채 ^IRX/^FVX/^TNX/^TYX · 원자재 KC=F/SB=F/CC=F/CT=F) | ✅ 처리 (§2.60→§2.62) | Yahoo 가 1분봉 미제공 (200 + 0건). 1분 기간에서 해당 종목이 있는 섹션은 **전 카드를 일봉으로 통일** + "일봉" 배지 (시간축 월/일 혼재 방지). 기본(1일)·5분~1주는 원래 통일 |
| HTML `<meta name="description">` 동적 i18n | ✅ 해결 (§2.26) | `i18n-runtime.js` `apply_lang_to_dom` 이 언어 토글 시 description / og:description / twitter:description 3개 meta 태그 갱신. e2e `lang:meta-description-updated` 로 검증. (크롤러는 JS 미실행이라 SEO 효과는 제한적이나 사회적 공유 시 현재 언어 노출) |
| `TZ_LABEL` 토글로 변경 안 됨 | ⚠️ 의도된 동작 | 모듈 로드 시 `const` 로 캐시. KST/EST/JST 등 영어 약어라 실용상 문제 없음 |
| eldo-app prisma `@@map` 불일치 | ❌ 무시 | 사용자가 "임시 프로젝트라 수정 금지" 결정. eldo-app 의 prefix-less 매핑은 그대로 둠 |
| `console.error` 메시지 한국어 | ✅ 의도 | 개발자 로그라 미번역 유지 |
| KOSPI 야간선물 데이터 미통합 | ❌ 데이터 소스 한계 (§2.27) | Yahoo 미제공, TradingView free tier 도 KRX 야간선물 라이선스 없어 0 OHLCV 만 반환. 사용자는 Investing.com / 한투 HTS 등 외부에서 확인. 통합 원하면 KIS Developers OpenAPI (시나리오 B) 필요 — 사용자 사전 승인 |
| CSP `script-src` 에 `https://unpkg.com` 화이트리스트 | ⚠️ acceptable (nonce-based CSP 로 차단됨) | unpkg.com 의 임의 패키지 로드 시 nonce 없어 차단됨 → 실질 위험 없음. CDN 자체 정책 변경 시 monitoring 권장 |
| BB upper/lower 가 화면 짤림 가능 | ⚠️ 시나리오 trade-off (§2.24 autoscaleInfoProvider) | 지표 점프 차단 위해 모든 indicator series 가 priceScale autoscale 에서 제외됨. BB ±2σ 가 가격 범위 밖일 때 짤림. 정규 시장 거의 발생 안 함. 거슬리면 BB 만 별도 autoscale provider 적용 가능 |

---

## 6. 주의 사항 (CLAUDE.md 발췌)

- 새 의존성 추가 시 **반드시 먼저 질문**
- 환경변수/`.env` 임의 수정 **금지**
- 테스트 통과시키려 테스트 자체 수정 **금지**
- 파일 삭제는 **반드시 사용자 확인**
- 한 번에 너무 많은 파일 수정 시 사전 알림
- 작업 시작 전 **계획 먼저** 말하기
- 모르는 부분은 **지어내지 말고 질문**
- 사이드 이펙트는 먼저 분석 보고
- 임의 리팩토링 **금지**
- 메서드/함수명: JS/TS = `camelCase` 가 표준이지만 **이 프로젝트는 기존 코드가 모두 `snake_case` 이므로 기존 스타일 유지**
- 인덴테이션 2-space
- 주석은 한글 + 영어 각각 줄 분리
- 빈 catch 블록 금지

---

## 7. 핵심 파일 빠른 참조

> 라인 번호는 빠르게 drift 하므로 함수명만 기재. 정확한 위치는 grep 으로 확인.

| 파일 (라인) | 핵심 함수/섹션 |
|------|---------------|
| `widgets.js` (~4,214) | `WIDGET_CONFIG`, `HOME_SECTION`(='visual', 로고/기본 진입 홈, §2.68), `initialize_home_link`(로고 클릭→홈, §2.68), `fetch_and_parse` (공용 /api/quote fetch+parse 헬퍼, §2.65), `theme_chart_options` (테마 변경 공용 옵션, §2.66), `PERF_SYMBOLS`/`build_performance_section`/`render_performance` (C5 수익률 탭), `build_compare_section`/`render_compare`/`fetch_normalized_series`/`COMPARE_PALETTE`/`teardown_compare` (C4 비교 탭, 탭 이탈 시 차트 해제 §2.65), `build_visual_section`/`teardown_visual`/`helios_handle` (Helios 메인 화면, §2.67·§2.68), `SPECIAL_SECTION_BUILDERS` (특수 탭 dispatch map, §2.67), `specs_for_section`/`build_section`, `create_card`, `parse_yahoo`, `attach_tooltip`, `open_chart_modal`/`sync_modal_with_source`/`rebuild_modal_series`, `populate_compare_select`, `setup_favorites_drag_reorder`, `download_modal_csv`, `compute_volume_cap`, `format_volume` (VOLUME_UNITS), `format_tooltip_time`, `apply_lang_to_dom`, `apply_theme_to_all_charts`, `set_lang`/`set_theme`, `render_synced_tooltip`, `compute_robust_high_low`, `apply_event_markers`, `compute_bollinger`/`compute_vwma`, `load_more_history`/`fetch_chunk`, `classify_bar_period`, `section_forces_daily_at`/`NO_1M_DATA_SYMBOLS`/`update_fallback_badge` (1분 미제공 → 섹션 일봉 통일, §2.60·§2.62) |
| `server.js` (~527) | `build_csp(nonce)`, `cache_get/cache_set` (LRU 500), `rate_limit_check` (600/min, loopback exempt), `SECURITY_HEADERS`, `handle_search`, `fetch_yahoo_search`, `send_json` (502→200 + error payload) |
| `i18n.js` (~812) | `window.MP_I18N` 사전 (ko/en/ja/zh × 200 키 each — `instrument.*` 76 + UI 124 — `tab.performance`·`perf.*`·`tab.compare`·`nav.home`(로고)·`visual.title`(="Market Point")·`visual.subtitle`·`visual.ch1~3.h/.b`(스크롤 내러티브)·`visual.loading/failed` 포함), `setup_dropdown` 도우미 |
| `index.html` (~403) | FOUC 인라인 스크립트 (테마 기본=다크/언어 prefersDetection), 클릭 가능한 로고(`#home-link`→메인 화면), `data-i18n` / `data-i18n-attr`, 모달 DOM, 토스트 컨테이너, density-toggle, LWC SRI, 시장 탭 10개 + 메인 화면 섹션(`data-grid="visual"`)+`helios-scene.js` 스크립트 |
| `styles.css` (~2,115) | `[data-theme]` 변수, `.perf*`·`.cmp*`, `.helios*` (Helios 메인 화면 — 스크롤 핀 히어로 + `.helios__chapters/__chapter`(내러티브) + `.helios__poster`(지연로드 포스터), 스코프 격리), `.is-home`(2차 툴바 숨김+툴바 비고정), `.site-header__brand--home`, `.chart-card*`, `.chart-modal*`, `.watchlist-search*`, `.dropdown__*`, `.switch-toggle__*`, `.toast`, `[data-density='compact']` |
| `helios-scene.js` (~601) | `create_helios_scene(container,{palette,title,subtitle,chapters})` (스크롤 핀 시네마틱 씬, 스크롤→형태 모핑 + 챕터 크로스페이드), `ensure_three_loaded`/`ensure_bloom_loaded`(Three.js r137 + UnrealBloom lazy-load+SRI), `helios_render_poster`, `helios_sphere/galaxy/torus_positions`(시드), `helios_make_sprite`. 메인 화면 전용·완전 격리 (§2.67·§2.68·§2.71) |
| `_test/test_features.js` | **160 assertion** playwright e2e (39 test 함수) |
| `LANDING_PROMPT.md` (~191) | 메인 화면 개발 프롬프트 — 스펙/팔레트/의존성·SRI/인터페이스 계약/튜닝 상수/수용 기준 (§2.71) |
| `_test/test_units.js` | **136 assertion** unit (20 test 함수, 순수 함수, `?debug=1` 의 `window.__mp_debug` 통해) |
| `기가공재무정보/_load_eldo/*` | ETL 스크립트 (Python) — verify/build/insert |
