# Market Point

> 실시간 시장 한눈에 보기  
> Real-time market overview dashboard

**Market Point**는 Lightweight Charts를 사용한 가볍고 빠른 시장 데이터 대시보드입니다. 지수, 환율, 원자재, 선물, 국채를 한 곳에서 모니터링하고 기술적 분석을 위한 이동평균선과 볼린저 밴드를 지원합니다.

## 기능 / Features

- **멀티탭 대시보드**: 지수(18개), 환율(13개), 원자재(15개), 선물(9개), 국채(10개) 차트
- **차트 형태**: 라인, 영역, 캔들, 바 차트 (Lightweight Charts v4.2.3 기반)
- **기술적 지표**: SMA 20/50/200, EMA 20, VWMA 20, 볼린저 밴드 (20,2)
- **수익률·비교**: 대표 12종목의 1D/1W/1M/YTD 수익률 막대(수익률 탭) + base=100 정규화 오버레이 라인 차트(비교 탭)
- **메인 화면 (Market Point)**: 로고 클릭/첫 진입 시 뜨는 풀스크린 시네마틱 파티클 — **아래로 스크롤하면** 형태가 구체↔은하↔토러스로 모핑되며 프로젝트 설명 챕터가 크로스페이드. Fog·UnrealBloom 발광·마우스 시차/자전·인트로 카운트업 (퍼플 입자/다크 배경, Three.js+포스트프로세싱은 첫 진입 시 지연 로드, reduced-motion 시 정적 폴백)
- **즐겨찾기**: 자주 보는 종목을 localStorage에 저장하고 관리
- **URL 딥링크**: 상태(탭, 기간, 차트 형태, 지표)를 URL에 저장하여 공유 가능
- **시간 설정**: 1분~1개월 범위 + 1분~3개월 간격 선택
- **자동 갱신**: 15초~5분 간격으로 차트 데이터 갱신 (일시정지 가능)
- **CSV 다운로드**: 모달에서 OHLCV 데이터 CSV 내보내기
- **국제화 (i18n)**: 한국어 / English / 日本語 / 中文 — 4개 언어 순환
- **테마 지원**: 라이트/다크 모드 (기본값 다크 — 저장된 선택이 없으면 OS 설정과 무관하게 다크)
- **접근성**: ARIA 레이블, 키보드 네비게이션 (Tab/Arrow Keys)

## 빠른 시작 / Quick Start

### 설치
```bash
node server.js
```

서버는 `http://127.0.0.1:5500`에서 시작됩니다. 브라우저에서 열면 자동으로 Yahoo Finance 데이터를 불러옵니다.

### e2e 테스트 실행
```bash
cd _test
npm install
node test_features.js
```

테스트 통과 기준: e2e 160 + unit 136 = **296개 assertion** 모두 통과 (`node test_features.js` + `node test_units.js`)

## 아키텍처 / Architecture

### 파일 구조

- **server.js** (527줄)  
  Node.js HTTP 서버. Yahoo Finance API 프록싱, CORS 우회, LRU 캐시(500 항목, TTL 30초), 슬라이딩 윈도우 rate limit (600 req/min, 로컬호스트 면제), gzip 압축, CSP + SRI 보안 헤더

- **widgets.js** (4237줄)  
  Lightweight Charts 렌더링. WIDGET_CONFIG로 섹션별 종목 정의 (지수/환율/원자재/선물/국채/종목/**코인**), 차트 타입/기간 전환, 지표 계산(SMA/EMA/VWMA/BB/VWAP/RSI/MACD), 즐겨찾기, URL 상태 동기화, 모달 CSV 다운로드

- **i18n.js** (812줄)  
  4개 언어(ko/en/ja/zh) 사전 (각 200 키). UI 텍스트 + 지표 설명 + 메인 화면 내러티브 문구 포함

- **index.html** (403줄)  
  기본 마크업. 헤더(클릭 가능한 로고→메인 화면, 테마/언어 토글), 툴바(탭, 차트 형태, 기간, 지표 선택), 섹션별 그리드 + 메인 화면(`data-grid="visual"`), 모달(차트 확대 + CSV 다운로드)

- **styles.css** (2115줄)  
  다크/라이트 테마, 반응형 레이아웃, 키보드 포커스 스타일, 스코프된 `.helios*` 메인 화면 스타일(스크롤 핀 히어로 + 내러티브 챕터 + 지연로드 포스터)

#### Phase 1~3 모듈 (widgets.js 분리)
- **chart-compute.js** (369줄) — 차트 수치 계산 12 함수 (compute_sma/ema/vwma/bollinger/vwap/rsi/macd/robust_high_low/volume_cap/normalize_series/period_returns, classify_bar_period)
- **escape-utils.js** (44줄) — XSS/CSV/ReDoS 방어 (escape_html / escape_csv_cell / escape_regex)
- **focus-trap.js** (35줄) — WAI-ARIA Dialog focus trap
- **i18n-runtime.js** (156줄) — 언어 상태 캡슐화 + t() + apply_lang_to_dom + set_lang
- **format-utils.js** (113줄) — locale-aware 포맷터 (number_locale / format_price / format_change / format_volume / format_tooltip_time)
- **helios-scene.js** (601줄) — 메인 화면 전용 격리 모듈. `create_helios_scene(container, {palette,title,subtitle,chapters})` 시네마틱 파티클 씬(스크롤 핀 트랙+sticky stage, 스크롤→형태 모핑 + 설명 챕터 크로스페이드, Fog·UnrealBloom·시드 형태·스태거 모핑) + `ensure_three_loaded()`/`ensure_bloom_loaded()` (Three.js r137 + 포스트프로세싱 lazy-load, SRI) + `helios_render_poster()`. 색은 palette prop 주입(퍼플 입자/다크 배경 기본값). 메인 화면에서만 사용

### 데이터 흐름

```
Browser → /api/quote (params: symbol, range/period1-period2, interval)
        ↓
  server.js (rate limit check → cache lookup)
        ↓
  Yahoo Finance API (https://query1.finance.yahoo.com/v8/finance/chart/)
        ↓
  LRU 캐시 저장 (30초 TTL)
        ↓
  JSON 응답 (gzip 압축, CSP nonce 주입)
        ↓
  widgets.js (Lightweight Charts 렌더링)
```

### 보안

- **CSP (Content Security Policy)**: 매 요청마다 난수 nonce 생성. 인라인 스크립트는 nonce로만 실행 허용
- **SRI (Subresource Integrity)**: unpkg CDN (Lightweight Charts)에서 해시 검증 (구현 예정)
- **Rate Limit**: 원격 IP별 슬라이딩 윈도우 (60초당 600 요청). 로컬호스트(127.0.0.1, ::1) 면제
- **경로 탐색 방지**: 정적 파일 서빙 시 `path.normalize()` + ROOT 확인
- **gzip 압축**: 1KB 이상 페이로드 자동 압축

## 데이터 출처 / Data Source

**Yahoo Finance 비공식 API**

- 미국 지수/환율/원자재/선물: 실시간
- KRX 지수(KS11, KQ11, KS200): 라이선스 정책상 15~20분 지연

## 라이센스 / License

미정

## 개발자 노트

### 새 종목 추가
`widgets.js` 줄 36~110의 `WIDGET_CONFIG`에 항목 추가:
```javascript
{ symbol: 'SYMBOL', titleKey: 'instrument.SYMBOL' }
```

`i18n.js`에 해당 i18n 키 추가:
```javascript
'instrument.SYMBOL': '종목명',
```

### 캐시 조정
`server.js` 줄 37~38:
```javascript
const CACHE_TTL_MS = 30 * 1000;      // TTL (ms)
const CACHE_MAX_ENTRIES = 500;       // 최대 항목 수
```

### 포트 변경
`server.js` 줄 19:
```javascript
const PORT = 5500;
```

---

**Created**: 2026-05-20  
**최근 기능 추가**: URL 딥링크, CSV 다운로드, 즐겨찾기 재정렬 (watchlist reorder)
