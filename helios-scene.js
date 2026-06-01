// Helios 풍 인터랙티브 파티클 비주얼 — 홈(메인) 화면 전용, 완전 격리 모듈.
// Helios-style interactive particle visual — home (main) screen only, fully isolated module.
//
// 격리 원칙: 전역 CSS/상태/기존 컴포넌트를 건드리지 않는다. 진입점은 create_helios_scene 하나뿐이고
//   색은 palette 옵션으로 주입(하드코딩 금지). Three.js + 포스트프로세싱은 홈 진입 후 지연 로드.
// Isolation: never touches global CSS/state/existing components. Single entry create_helios_scene,
//   colors injected via the palette option. Three.js + postprocessing are lazy-loaded after home entry.
//
// 시네마틱: 불투명 다크 배경 + 지수 안개(깊이) + 소프트 가우시안 스프라이트(가산혼합 발광)
//   + UnrealBloom 포스트프로세싱(best-effort) + 느린 자전 + 마우스 시차 + 미세 breathing.
// 화면 전환: 입자 형태(구체→은하→토러스)가 아래로 스크롤하는 진척도에 따라 스태거 모핑한다(영상 동일).

// ─── 상수 / Constants ────────────────────────────────────────────
// Three.js UMD 글로벌 빌드(window.THREE) + SRI. CSP 가 unpkg.com 을 허용하므로 동적 주입 가능.
// Three.js UMD global build + SRI. CSP whitelists unpkg.com so dynamic injection passes.
const THREE_CDN_URL = 'https://unpkg.com/three@0.137.5/build/three.min.js';
const THREE_SRI = 'sha384-vh62magKGnBhGCb29LdJqL0bNMp6p1oDdxFJbdcseC84ltVcpnixnz+y7Oq4XeLa';

// Bloom 포스트프로세싱 — r137 examples/js 글로벌 스크립트들(THREE.* 에 부착). 의존 순서대로 로드.
// Bloom postprocessing — r137 examples/js global scripts (attach to THREE.*). Loaded in dependency order.
const THREE_PP_BASE = 'https://unpkg.com/three@0.137.5/examples/js';
const BLOOM_SCRIPTS = [
  { f: 'shaders/CopyShader.js', sri: 'sha384-nhO9toQuMo5osCuA0l+YFpSqscZWxDu251Bnho2gD3kSPv1neEwHg0LyEmrA+mPj' },
  { f: 'shaders/LuminosityHighPassShader.js', sri: 'sha384-mY+ii969jnDCI2HjRHftH2NZVkIO5ZGUkcnGCg3oVJ3kVstWQXwerYWBg+nbUG4R' },
  { f: 'postprocessing/Pass.js', sri: 'sha384-Wb3W2rpIxkNhC8ZfvlCSkbp/AE6m2I2pfzahMhwwuKz9QzOkgLRrg2EfJiBLvaQJ' },
  { f: 'postprocessing/ShaderPass.js', sri: 'sha384-I3lsvPeDJYFrEAzn/TA0yhc/SCYKwpyfyq8lKzHYKohu43H9f7xc/Q9ZWgSVUDl3' },
  { f: 'postprocessing/MaskPass.js', sri: 'sha384-pG/SGpuNNuluvSd84K35qyRFdMxn8P8MyqIQuxjUb0wPPRgJ7yDLRQT64nLuT8CR' },
  { f: 'postprocessing/RenderPass.js', sri: 'sha384-2EpLreWSFuZsk4hcSplXLhlHd/wzvDNF907bTGIXSXM0SlhJNzy4YK0DhBFvkFEs' },
  { f: 'postprocessing/EffectComposer.js', sri: 'sha384-FdLNCL3+Iwvt9wiX+HiRmVvFAlevbsfy2yQ/6izDh3j8rcmuis2SIB68qllBc50F' },
  { f: 'postprocessing/UnrealBloomPass.js', sri: 'sha384-aVQ2QnWkoxhOefDB0YZB64OPVzujvccydpcC7UqMDJUK0ChwA382zOHmrWHGDRRa' }
];

// 지정 팔레트 (★ 로그인 버튼 색 #6A61DE 기준 퍼플). 배경은 다크 테마(--bg-page/--bg-surface)와 통일.
// Default palette (purple anchored on the login-button #6A61DE). Background unified with dark theme.
const HELIOS_PALETTE_DEFAULT = {
  base: '#6A61DE',      // 주조색 (입자 base) / dominant particle color
  glow: '#8F88EE',      // 강조·발광 / highlight glow
  depth: '#4A43A8',     // 보조 딥 (멀리 있는 입자) / far-depth particles
  bg: '#0a0e16',        // 배경 — 다크 --bg-page 와 동일 / base bg, matches dark --bg-page
  bgAlt: '#131927',     // 배경 보조 — 다크 --bg-surface 와 동일 / matches dark --bg-surface
  text: '#FFFFFF',      // 텍스트 / text
  textMuted: '#B8B2E6'  // 텍스트 보조 / muted text
};

const PARTICLE_COUNT = 3600;          // 입자 수 / particle count
const SPHERE_RADIUS = 1.7;            // 구체 반지름 / sphere radius
const PARTICLE_SIZE = 0.05;           // 입자 크기 (bloom 과 어울리게 약간 키움) / particle size (a touch larger for bloom)
const CAMERA_Z = 4.4;                 // 카메라 거리 / camera distance
const AUTO_ROTATE_SPEED = 0.0009;     // 자동 자전 속도(rad/frame) / auto self-rotation
const TILT_STRENGTH = 0.28;           // 마우스 시차 기울기 강도 / pointer parallax tilt
const POINTER_LERP = 0.05;            // 시차 보간 계수 / parallax easing factor
const SCROLL_LERP = 0.08;             // 스크롤 진척도 보간 / scroll-progress easing
const SCROLLED_THRESHOLD = 0.04;      // 이 진척도 넘으면 타이틀 페이드/힌트 숨김 / past this, fade title + hide hint
const MORPH_EPSILON = 1e-4;           // 진척도 변화가 이보다 작으면 형태 재계산 스킵 / skip reblend below this delta
const STAGGER_MAX = 0.25;             // 입자별 모핑 지연 최대치(유기적 흐름) / per-particle morph delay (organic flow)
const BREATHE_SPEED = 0.00045;        // 미세 호흡 속도 / gentle breathing speed
const BREATHE_AMP = 0.018;            // 미세 호흡 진폭 / breathing amplitude
const FOG_DENSITY = 0.085;            // 지수 안개 밀도(깊이감) / exponential fog density (depth)
const MAX_PIXEL_RATIO = 2;            // bloom 은 fill-rate 부담 → 픽셀비 상한 2 / cap pixel ratio at 2 (bloom is fill-rate heavy)
const INTRO_DURATION_MS = 1700;       // 인트로 카운트업 시간 / intro count-up duration
const SPRITE_SIZE = 128;              // 입자 스프라이트 텍스처 해상도 / particle sprite resolution
const BLOOM_STRENGTH = 0.82;          // bloom 세기 / bloom strength
const BLOOM_RADIUS = 0.55;            // bloom 반경 / bloom radius
const BLOOM_THRESHOLD = 0.12;         // bloom 임계(이 밝기 이상만 번짐) / bloom luminance threshold

// ─── 스크립트 지연 로드 (SRI) / Lazy script loading with SRI ──────
// 단일 스크립트 주입 헬퍼 — CSP(unpkg 허용) + SRI + crossorigin. 1회 onload 후 resolve.
// Single-script injector — CSP(unpkg allowed) + SRI + crossorigin. Resolves on load.
function load_script_with_sri(url, integrity) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    if (integrity) {
      script.integrity = integrity;
      script.crossOrigin = 'anonymous';
    }
    script.onload = () => resolve();
    script.onerror = () => {
      // 실패 태그 제거 (누적 방지)
      // Remove the failed tag (avoid accumulation)
      try { script.remove(); } catch (_) {}
      reject(new Error('script load failed: ' + url));
    };
    document.head.appendChild(script);
  });
}

// Three.js 코어 — 홈 진입 시에만 1회 주입. 동시·재진입 호출은 같은 Promise 재사용. 실패 시 재시도 허용.
// Three.js core — injected once on home entry. Concurrent/re-entrant calls share the Promise; allows retry.
let three_load_promise = null;
function ensure_three_loaded() {
  if (window.THREE) return Promise.resolve(window.THREE);
  if (three_load_promise) return three_load_promise;
  three_load_promise = load_script_with_sri(THREE_CDN_URL, THREE_SRI)
    .then(() => {
      if (!window.THREE) throw new Error('THREE global missing after load');
      return window.THREE;
    })
    .catch((err) => {
      three_load_promise = null; // 다음 진입에서 재시도 허용 / allow retry
      throw err;
    });
  return three_load_promise;
}

// Bloom 포스트프로세싱 스크립트 — Three.js 이후 순차 로드. best-effort: 실패해도 reject 안 함(씬은 bloom 없이 동작).
// Bloom postprocessing scripts — loaded sequentially after Three.js. Best-effort: never rejects (scene still works without bloom).
let bloom_load_promise = null;
function ensure_bloom_loaded() {
  if (window.THREE && window.THREE.EffectComposer && window.THREE.UnrealBloomPass) return Promise.resolve(true);
  if (bloom_load_promise) return bloom_load_promise;
  bloom_load_promise = (async () => {
    try {
      for (const s of BLOOM_SCRIPTS) {
        // 이미 로드된 심볼은 스킵하지 않고 순서 보장을 위해 그대로 로드(중복 주입은 무해)
        // Load in order (duplicate injection is harmless)
        await load_script_with_sri(THREE_PP_BASE + '/' + s.f, s.sri);
      }
      return !!(window.THREE && window.THREE.EffectComposer && window.THREE.UnrealBloomPass);
    } catch (err) {
      // bloom 로드 실패 — 씬은 bloom 없이 렌더 / bloom failed — scene renders without it
      console.warn('[market-point] Helios bloom 로드 실패, bloom 없이 진행', err);
      bloom_load_promise = null;
      return false;
    }
  })();
  return bloom_load_promise;
}

// ─── 색상/수치 유틸 / Color + math helpers ───────────────────────
function helios_hex_to_rgb(hex) {
  const h = String(hex).replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255
  };
}
function helios_lerp(a, b, t) { return a + (b - a) * t; }
function helios_clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function helios_ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

// depth→base→glow 3-stop 그라데이션 (깊이값 t 0..1)
// 3-stop gradient depth→base→glow for a depth value t in 0..1
function helios_depth_color(t, cDepth, cBase, cGlow) {
  if (t < 0.5) {
    const k = t / 0.5;
    return [helios_lerp(cDepth.r, cBase.r, k), helios_lerp(cDepth.g, cBase.g, k), helios_lerp(cDepth.b, cBase.b, k)];
  }
  const k = (t - 0.5) / 0.5;
  return [helios_lerp(cBase.r, cGlow.r, k), helios_lerp(cBase.g, cGlow.g, k), helios_lerp(cBase.b, cGlow.b, k)];
}

// 시드 PRNG (mulberry32) — 형태를 결정적으로 생성해 재진입 시 입자 튐(pop) 제거
// Seeded PRNG (mulberry32) — deterministic formations so particles don't "pop" across rebuilds
function helios_make_rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── 형태(formation) 좌표 — 모두 동일 count 의 Float32Array(count*3) 반환 (모핑 1:1 대응) ─
// Formations — each returns a Float32Array(count*3) of the same count (1:1 morph mapping)
function helios_sphere_positions(count, r) {
  const pos = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    pos[i * 3] = Math.cos(theta) * ring * r;
    pos[i * 3 + 1] = y * r;
    pos[i * 3 + 2] = Math.sin(theta) * ring * r;
  }
  return pos;
}
function helios_galaxy_positions(count, r, rng) {
  const pos = new Float32Array(count * 3);
  const arms = 3;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const radius = Math.sqrt(t) * r * 1.35;
    const angle = radius * 3.0 + (i % arms) / arms * Math.PI * 2 + (rng() - 0.5) * 0.5;
    const spread = (1 - t) * 0.18 * r;
    pos[i * 3] = Math.cos(angle) * radius + (rng() - 0.5) * spread;
    pos[i * 3 + 1] = (rng() - 0.5) * spread * 0.6;
    pos[i * 3 + 2] = Math.sin(angle) * radius + (rng() - 0.5) * spread;
  }
  return pos;
}
function helios_torus_positions(count, R, tube, rng) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rng() * Math.PI * 2;
    const v = rng() * Math.PI * 2;
    pos[i * 3] = (R + tube * Math.cos(v)) * Math.cos(u);
    pos[i * 3 + 1] = tube * Math.sin(v);
    pos[i * 3 + 2] = (R + tube * Math.cos(v)) * Math.sin(u);
  }
  return pos;
}

// 입자 스프라이트: 가우시안형 소프트 코어 — bloom 과 어우러져 부드러운 발광 점.
// Particle sprite: gaussian-ish soft core — pairs with bloom for a soft glowing dot.
function helios_make_sprite(THREE) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SPRITE_SIZE;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const c = SPRITE_SIZE / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return new THREE.CanvasTexture(cv);
}

// ─── 지연 로드 전 포스터 / Pre-load poster ───────────────────────
// Three.js 로드 전 즉시 보이는 정적 화면(배경+링+타이틀). reduced-motion 시 최종 화면으로도 사용.
// Static screen shown immediately before Three.js loads (bg+ring+title). Also the final screen under reduced-motion.
function helios_render_poster(container, opts) {
  if (!container) return;
  const o = opts || {};
  const palette = Object.assign({}, HELIOS_PALETTE_DEFAULT, o.palette || {});
  container.innerHTML = '';
  const poster = document.createElement('div');
  poster.className = 'helios__poster';
  poster.style.setProperty('--helios-bg', palette.bg);
  poster.style.setProperty('--helios-bg-alt', palette.bgAlt);
  poster.innerHTML = '<span class="helios__poster-ring" aria-hidden="true"></span>'
    + '<div class="helios__overlay helios__overlay--poster">'
    + '<h2 class="helios__title"></h2><p class="helios__subtitle"></p></div>';
  poster.querySelector('.helios__poster-ring').style.borderTopColor = palette.glow;
  const titleEl = poster.querySelector('.helios__title');
  const subEl = poster.querySelector('.helios__subtitle');
  titleEl.style.color = palette.text;
  titleEl.textContent = o.title || 'HELIOS';
  subEl.style.color = palette.textMuted;
  subEl.textContent = o.subtitle || '';
  container.appendChild(poster);
}

// ─── 진입점 / Entry point ────────────────────────────────────────
// container: 씬을 채울 DOM(스크롤 트랙+핀 stage 생성). options: { palette, title, subtitle }.
// 반환: { destroy() } — 홈 이탈/재빌드 시 rAF/scroll/observer/GL/composer 자원 해제.
// container: DOM to fill (builds scroll track + pinned stage). Returns { destroy() } for teardown.
function create_helios_scene(container, options) {
  if (!container) throw new Error('helios: container missing');
  if (!window.THREE) throw new Error('helios: THREE not loaded');
  const THREE = window.THREE;
  const opts = options || {};
  const palette = Object.assign({}, HELIOS_PALETTE_DEFAULT, opts.palette || {});
  const reduced = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // DOM — track(스크롤 거리) > stage(sticky 핀) > canvas + 오버레이
  // DOM — track (scroll distance) > stage (sticky pin) > canvas + overlays
  container.innerHTML = '';
  const track = document.createElement('div');
  track.className = 'helios__track';
  const stage = document.createElement('div');
  stage.className = 'helios__stage';
  stage.style.setProperty('--helios-bg', palette.bg);
  stage.style.setProperty('--helios-bg-alt', palette.bgAlt);
  // 스크롤 챕터(내러티브) — 진척도에 따라 크로스페이드되는 패널. 0번은 히어로(타이틀), 이후는 프로젝트 설명.
  // Scroll chapters (narrative) — panels crossfading by scroll progress. Index 0 is the hero (title); the rest describe the project.
  const chaptersWrap = document.createElement('div');
  chaptersWrap.className = 'helios__chapters';
  const chapterStates = [];
  const hero = document.createElement('div');
  hero.className = 'helios__chapter helios__chapter--hero';
  const title = document.createElement('h2');
  title.className = 'helios__title';
  title.style.color = palette.text;
  title.textContent = opts.title || 'Market Point';
  const subtitle = document.createElement('p');
  subtitle.className = 'helios__subtitle';
  subtitle.style.color = palette.textMuted;
  subtitle.textContent = opts.subtitle || '';
  hero.appendChild(title);
  hero.appendChild(subtitle);
  chaptersWrap.appendChild(hero);
  chapterStates.push({ el: hero, center: 0 });
  // 설명 챕터들 — 히어로(0) 이후 진척도 0.95 까지 균등 배치
  // Description chapters — evenly placed after the hero (0) up to progress 0.95
  const chapters = Array.isArray(opts.chapters) ? opts.chapters : [];
  const chapterCount = chapters.length;
  chapters.forEach((ch, idx) => {
    const panel = document.createElement('div');
    panel.className = 'helios__chapter';
    const h = document.createElement('h3');
    h.className = 'helios__chapter-h';
    h.style.color = palette.text;
    h.textContent = ch && ch.h ? ch.h : '';
    const b = document.createElement('p');
    b.className = 'helios__chapter-b';
    b.style.color = palette.textMuted;
    b.textContent = ch && ch.b ? ch.b : '';
    panel.appendChild(h);
    panel.appendChild(b);
    chaptersWrap.appendChild(panel);
    const center = chapterCount > 0 ? ((idx + 1) / chapterCount) * 0.95 : 0;
    chapterStates.push({ el: panel, center });
  });
  const intro = document.createElement('div');
  intro.className = 'helios__intro';
  intro.innerHTML = '<svg class="helios__ring" viewBox="0 0 120 120" aria-hidden="true">'
    + '<circle class="helios__ring-track" cx="60" cy="60" r="52"></circle>'
    + '<circle class="helios__ring-fill" cx="60" cy="60" r="52"></circle></svg>'
    + '<span class="helios__percent">0%</span>';
  intro.querySelector('.helios__ring-track').style.stroke = palette.depth;
  intro.querySelector('.helios__ring-fill').style.stroke = palette.glow;
  intro.querySelector('.helios__percent').style.color = palette.text;
  const hint = document.createElement('div');
  hint.className = 'helios__scroll-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  hint.style.color = palette.textMuted;
  stage.appendChild(chaptersWrap);
  stage.appendChild(intro);
  stage.appendChild(hint);
  track.appendChild(stage);
  container.appendChild(track);

  // WebGL — 불투명 다크 배경(테마 통일) + 안개로 깊이. 실패 시 throw(호출부가 안내).
  // WebGL — opaque dark bg (theme-unified) + fog for depth. Throws on failure (caller shows fallback).
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setClearColor(new THREE.Color(palette.bg), 1);
  renderer.domElement.className = 'helios__canvas';
  stage.insertBefore(renderer.domElement, chaptersWrap);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(palette.bg), FOG_DENSITY);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.z = CAMERA_Z;

  // 자전(spin) 과 시차(tilt) 분리 — tilt_group(바깥) ← spin_group(안)
  // Separate self-spin from pointer tilt — tilt_group(outer) holds spin_group(inner)
  const tiltGroup = new THREE.Group();
  const spinGroup = new THREE.Group();
  tiltGroup.add(spinGroup);
  scene.add(tiltGroup);

  // 형태 3종 (시드 PRNG 로 결정적) — 스크롤 진척도 0→0.5→1 이 구체→은하→토러스
  // Three formations (deterministic via seeded PRNG) — scroll 0→0.5→1 maps sphere→galaxy→torus
  const rng = helios_make_rng(0x9E3779B1);
  const formations = [
    helios_sphere_positions(PARTICLE_COUNT, SPHERE_RADIUS),
    helios_galaxy_positions(PARTICLE_COUNT, SPHERE_RADIUS, rng),
    helios_torus_positions(PARTICLE_COUNT, SPHERE_RADIUS * 0.72, SPHERE_RADIUS * 0.34, rng)
  ];

  // 입자별 모핑 지연(stagger) — 형태 전환을 우르르 흐르듯 자연스럽게
  // Per-particle morph stagger — makes transitions flow organically
  const stagger = new Float32Array(PARTICLE_COUNT);
  for (let p = 0; p < PARTICLE_COUNT; p++) stagger[p] = rng() * STAGGER_MAX;

  // 위치 버퍼는 첫 형태로 시작. 색은 구체 깊이(z)로 고정 — 회전해도 안정적 그라데이션 + 성능.
  // Position buffer starts at formation 0. Colors fixed from sphere depth(z) — stable gradient + perf.
  const livePositions = new Float32Array(formations[0]);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const cDepth = helios_hex_to_rgb(palette.depth);
  const cBase = helios_hex_to_rgb(palette.base);
  const cGlow = helios_hex_to_rgb(palette.glow);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const z = formations[0][i * 3 + 2];
    const t = (z / SPHERE_RADIUS + 1) / 2;
    const rgb = helios_depth_color(helios_clamp01(t), cDepth, cBase, cGlow);
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(livePositions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sprite = helios_make_sprite(THREE);
  const material = new THREE.PointsMaterial({
    size: PARTICLE_SIZE,
    map: sprite,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    fog: true
  });
  const points = new THREE.Points(geometry, material);
  spinGroup.add(points);

  // 진척도(0..1)로 형태 블렌딩(입자별 stagger 적용) → live 위치 갱신
  // Blend formations at progress (0..1) with per-particle stagger → update live positions
  function apply_formation(progress) {
    const seg = helios_clamp01(progress) * (formations.length - 1);
    const fi = Math.min(formations.length - 2, Math.floor(seg));
    const base = seg - fi; // 세그먼트 내 0..1 / 0..1 within segment
    const a = formations[fi];
    const b = formations[fi + 1];
    const span = 1 - STAGGER_MAX;
    for (let p = 0; p < PARTICLE_COUNT; p++) {
      const localT = helios_ease(helios_clamp01((base - stagger[p]) / span));
      const i = p * 3;
      livePositions[i] = a[i] + (b[i] - a[i]) * localT;
      livePositions[i + 1] = a[i + 1] + (b[i + 1] - a[i + 1]) * localT;
      livePositions[i + 2] = a[i + 2] + (b[i + 2] - a[i + 2]) * localT;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  // 챕터 크로스페이드 — 각 챕터의 center 진척도에서 가장 진하고, 멀어질수록 사라짐
  // Chapter crossfade — each chapter is brightest at its center progress and fades out with distance
  const CHAPTER_HALF = 0.3;
  function update_chapters(progress) {
    for (let k = 0; k < chapterStates.length; k++) {
      const d = Math.abs(progress - chapterStates[k].center);
      chapterStates[k].el.style.opacity = String(helios_clamp01(1 - d / CHAPTER_HALF));
    }
  }

  // Bloom 합성기 (best-effort) — 사용 가능하면 EffectComposer 경로, 아니면 직접 렌더
  // Bloom composer (best-effort) — use EffectComposer when available, else direct render
  let composer = null;
  let bloomPass = null;
  function setup_bloom(w, h) {
    if (!(THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass)) return;
    try {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
      composer.addPass(bloomPass);
    } catch (err) {
      // bloom 설정 실패 — 직접 렌더로 폴백 / bloom setup failed — fall back to direct render
      console.warn('[market-point] Helios bloom 설정 실패, 직접 렌더', err);
      composer = null;
      bloomPass = null;
    }
  }

  function render() {
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  // 크기 동기화 — 렌더러/카메라/합성기 갱신
  // Size sync — resize renderer/camera/composer
  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
    if (bloomPass && bloomPass.setSize) bloomPass.setSize(w, h);
  }
  setup_bloom(stage.clientWidth || 1, stage.clientHeight || 1);
  resize();

  // 스크롤 진척도 — 트랙이 뷰포트를 지나간 비율(0..1)
  // Scroll progress — fraction of the track scrolled past the viewport (0..1)
  function scroll_progress() {
    const rect = track.getBoundingClientRect();
    const dist = track.offsetHeight - window.innerHeight;
    if (dist <= 0) return 0;
    return helios_clamp01(-rect.top / dist);
  }

  // 마우스 시차
  // Pointer parallax
  const pointer = { x: 0, y: 0 };
  function on_pointer_move(ev) {
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(stage);
  }

  // 인트로 카운트업
  // Intro count-up
  const ringFill = intro.querySelector('.helios__ring-fill');
  const percentEl = intro.querySelector('.helios__percent');
  const ringCircumference = 2 * Math.PI * 52;
  ringFill.style.strokeDasharray = String(ringCircumference);
  ringFill.style.strokeDashoffset = String(ringCircumference);
  const introStart = performance.now();
  let introDone = false;
  function update_intro(now) {
    if (introDone) return;
    const p = reduced ? 1 : helios_clamp01((now - introStart) / INTRO_DURATION_MS);
    percentEl.textContent = Math.round(p * 100) + '%';
    ringFill.style.strokeDashoffset = String(ringCircumference * (1 - p));
    if (p >= 1) {
      introDone = true;
      stage.classList.add('helios__stage--ready');
    }
  }

  // 모션 감소: 정적 1회 렌더 + 리사이즈만 (자전/시차/스크롤 모핑 생략)
  // Reduced motion: render once + resize only (no spin/tilt/scroll morph)
  if (reduced) {
    apply_formation(0);
    update_chapters(0); // 히어로만 표시 / show the hero only
    stage.classList.add('helios__stage--ready');
    percentEl.textContent = '100%';
    ringFill.style.strokeDashoffset = '0';
    const render_static = () => { resize(); render(); };
    render_static();
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = new ResizeObserver(render_static); resizeObserver.observe(stage); }
    let staticDisposed = false;
    return {
      destroy() {
        if (staticDisposed) return;
        staticDisposed = true;
        if (resizeObserver) { try { resizeObserver.disconnect(); } catch (_) {} resizeObserver = null; }
        if (composer && composer.dispose) { try { composer.dispose(); } catch (_) {} }
        if (bloomPass && bloomPass.dispose) { try { bloomPass.dispose(); } catch (_) {} }
        try { geometry.dispose(); } catch (_) {}
        try { material.dispose(); } catch (_) {}
        if (sprite) { try { sprite.dispose(); } catch (_) {} }
        try { renderer.dispose(); } catch (_) {}
        try { renderer.forceContextLoss(); } catch (_) {}
        if (container) container.innerHTML = '';
      }
    };
  }

  stage.addEventListener('pointermove', on_pointer_move);

  // 메인 루프 / Main loop
  let smoothProgress = scroll_progress();
  let lastAppliedProgress = NaN;
  apply_formation(smoothProgress);
  lastAppliedProgress = smoothProgress;
  let rafId = 0;
  let disposed = false;
  function frame() {
    if (disposed) return;
    const now = performance.now();
    update_intro(now);

    // 스크롤 진척도 추종 → 형태 모핑(변화 있을 때만 재계산 = dirty-check)
    // Follow scroll progress → morph formation (recompute only when it changed = dirty-check)
    const target = scroll_progress();
    smoothProgress += (target - smoothProgress) * SCROLL_LERP;
    if (Math.abs(smoothProgress - lastAppliedProgress) > MORPH_EPSILON) {
      apply_formation(smoothProgress);
      lastAppliedProgress = smoothProgress;
    }
    stage.classList.toggle('helios__stage--scrolled', smoothProgress > SCROLLED_THRESHOLD);
    // 스크롤 진척도에 따라 챕터(프로젝트 설명) 크로스페이드 (wrapper 는 --ready 후 표시)
    // Crossfade chapters (project description) by scroll progress (wrapper visible after --ready)
    update_chapters(smoothProgress);

    // 자전 + 포인터 시차 + 미세 호흡(생명감)
    // Self-spin + pointer parallax + gentle breathing (life)
    spinGroup.rotation.y += AUTO_ROTATE_SPEED;
    tiltGroup.rotation.x += (pointer.y * TILT_STRENGTH - tiltGroup.rotation.x) * POINTER_LERP;
    tiltGroup.rotation.y += (pointer.x * TILT_STRENGTH - tiltGroup.rotation.y) * POINTER_LERP;
    points.scale.setScalar(1 + Math.sin(now * BREATHE_SPEED) * BREATHE_AMP);

    render();
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);

  // 자원 해제 — 홈 이탈/재빌드 시 호출
  // Resource teardown — call on leaving home / rebuild
  function destroy() {
    if (disposed) return;
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    stage.removeEventListener('pointermove', on_pointer_move);
    if (resizeObserver) { try { resizeObserver.disconnect(); } catch (_) {} resizeObserver = null; }
    if (composer && composer.dispose) { try { composer.dispose(); } catch (_) {} }
    if (bloomPass && bloomPass.dispose) { try { bloomPass.dispose(); } catch (_) {} }
    try { geometry.dispose(); } catch (_) {}
    try { material.dispose(); } catch (_) {}
    if (sprite) { try { sprite.dispose(); } catch (_) {} }
    try { renderer.dispose(); } catch (_) {}
    // WebGL 컨텍스트 강제 해제 — GPU 메모리 즉시 반환
    // Force-lose the WebGL context to release GPU memory immediately
    try { renderer.forceContextLoss(); } catch (_) {}
    if (container) container.innerHTML = '';
  }

  return { destroy };
}
