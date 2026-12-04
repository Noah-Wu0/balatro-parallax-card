import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Second-order spring solver (aligned with @beui/tilt-card & @beui/card-dealer physics)
class Spring {
  constructor(initial = 0, stiffness = 200, damping = 18, mass = 0.32) {
    this.value = initial;
    this.target = initial;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
    this.mass = mass;
  }
  set(t) {
    this.target = t;
  }
  jump(v) {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }
  step(dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const f = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
      this.velocity += (f / this.mass) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

// --- 4-Card Collector Series ---
const DECK_CARDS = [
  {
    id: 'hooh-rainbow',
    title: 'Ho-Oh ex · 虹焰凤王',
    uiTag: 'PORTAL',
    uiName: 'Ho-Oh',
    uiSuffix: 'ex',
    uiHp: '150',
    uiMove: 'Phoenix Turbo',
    uiDmg: '80',
    uiFooter: 'GYRO 3D PARALLAX  ·  01 / 04',
    uiFrameStops: ['#f7d674', '#f26a63', '#68d5ff', '#f9d46a', '#c978ff'],
    edgeColor: 0xe2ad57,
    auraCss: 'rgba(245, 185, 56, 0.20)',
    glowCss: 'rgba(245, 185, 56, 0.36)',
    modelUrl: 'assets/models/ho-oh.glb',
    modelScale: 1.24,
    modelYawDeg: 24,
    modelZ: -1.05,
    domeMode: 0,
    lights: { spot: 0xfff1c8, rim: 0x45c8ff, back: 0xff6b2b },
    backPalette: {
      c1: [0.72, 0.29, 0.08],
      c2: [1.0, 0.77, 0.34],
      c3: [0.055, 0.008, 0.004],
      border: [0.74, 0.44, 0.22],
      ribbonMix: 0.88,
    },
  },
  {
    id: 'balatro-wing',
    title: 'Balatro Wing · 红蓝漩涡翼',
    uiTag: 'BALATRO',
    uiName: 'Crimson',
    uiSuffix: 'GX',
    uiHp: '210',
    uiMove: 'Swirl Cascade',
    uiDmg: '120',
    uiFooter: 'BALATRO BACKGROUND.FS  ·  02 / 04',
    uiFrameStops: ['#ef534a', '#ff9f68', '#2d9bf0', '#ef534a', '#ffd54f'],
    edgeColor: 0xd9594c,
    auraCss: 'rgba(239, 83, 74, 0.22)',
    glowCss: 'rgba(239, 83, 74, 0.38)',
    modelUrl: 'assets/models/Parrot.glb',
    modelScale: 1.30,
    modelYawDeg: -34,
    modelZ: -0.95,
    domeMode: 1,
    lights: { spot: 0xffd7cc, rim: 0x2d9bf0, back: 0xef534a },
    backPalette: {
      c1: [0.871, 0.267, 0.231],
      c2: [0.0, 0.42, 0.706],
      c3: [0.086, 0.137, 0.145],
      border: [0.74, 0.44, 0.22],
      ribbonMix: 0.18,
    },
  },
  {
    id: 'obsidian-phoenix',
    title: 'Obsidian Ho-Oh · 炽金深渊凤',
    uiTag: 'ABYSS',
    uiName: 'Solaris',
    uiSuffix: 'V',
    uiHp: '240',
    uiMove: 'Golden Singularity',
    uiDmg: '160',
    uiFooter: 'CLASSIC ABYSS VORTEX  ·  03 / 04',
    uiFrameStops: ['#d98b3c', '#ffda85', '#7a3312', '#f5b938', '#9e4c1e'],
    edgeColor: 0xc97b36,
    auraCss: 'rgba(217, 139, 60, 0.24)',
    glowCss: 'rgba(217, 139, 60, 0.40)',
    modelUrl: 'assets/models/ho-oh.glb',
    modelScale: 1.28,
    modelYawDeg: -26,
    modelZ: -1.12,
    domeMode: 2,
    lights: { spot: 0xffcf77, rim: 0xff6b21, back: 0xb83a0d },
    backPalette: {
      c1: [0.72, 0.29, 0.08],
      c2: [1.0, 0.77, 0.34],
      c3: [0.05, 0.008, 0.004],
      border: [0.74, 0.44, 0.22],
      ribbonMix: 0.92,
    },
  },
  {
    id: 'spectral-wing',
    title: 'Spectral Wing · 幻灵冰焰',
    uiTag: 'SPECTRAL',
    uiName: 'Aether',
    uiSuffix: 'EX',
    uiHp: '190',
    uiMove: 'Prism Rift',
    uiDmg: '140',
    uiFooter: 'SPECTRAL PORTAL  ·  04 / 04',
    uiFrameStops: ['#4cecff', '#5c7cff', '#d26bff', '#4cecff', '#90f8ff'],
    edgeColor: 0x5aa8d6,
    auraCss: 'rgba(76, 236, 255, 0.22)',
    glowCss: 'rgba(76, 236, 255, 0.38)',
    modelUrl: 'assets/models/Parrot.glb',
    modelScale: 1.32,
    modelYawDeg: 32,
    modelZ: -1.0,
    domeMode: 3,
    lights: { spot: 0xd6f8ff, rim: 0x9b5cff, back: 0x00d9ff },
    backPalette: {
      c1: [0.04, 0.50, 0.66],
      c2: [0.42, 0.95, 1.0],
      c3: [0.025, 0.045, 0.095],
      border: [0.36, 0.51, 0.62],
      ribbonMix: 0.80,
    },
  },
];

// --- DOM refs ---
const deckRoot = document.getElementById('deck-root');
const deckAura = document.getElementById('deck-aura');
const tableStage = document.getElementById('table-stage');
const deckAnchor = document.getElementById('deck-anchor');
const handCaption = document.getElementById('hand-caption');
const cardTitleEl = document.getElementById('card-title');
const handHintEl = document.getElementById('hand-hint');
const handCardsLayer = document.getElementById('hand-cards-layer');
const inspectVeil = document.getElementById('inspect-veil');
const mountEl = document.getElementById('deck-mount');
const inspectTitleEl = document.getElementById('inspect-title');
const inspectCueEl = document.getElementById('inspect-cue');
const loadingBadge = document.getElementById('loading-badge');
const deckCounter = document.getElementById('deck-counter');
const btnGyro = document.getElementById('btn-gyro');
const btnGyroLabel = document.getElementById('btn-gyro-label');
const btnRecenter = document.getElementById('btn-recenter');
const toastEl = document.getElementById('toast');

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('embed') === '1') {
  deckRoot.classList.add('is-embed');
}

const reduceMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const fineHoverMQ = window.matchMedia('(hover: hover) and (pointer: fine)');

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2200);
}

let hasUserInteracted = false;
window.addEventListener('pointerdown', () => {
  hasUserInteracted = true;
}, { capture: true, passive: true });

function hapticPulse(ms = 8) {
  if (!hasUserInteracted) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate(ms);
  }
}

// --- Card Geometry (59:86 ratio) ---
const CARD_W = 2.36;
const CARD_H = 3.44;
const CARD_R = 0.14;
const CARD_THICK = 0.034;

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createNormalizedRoundedRectGeo(w, h, r) {
  const geo = new THREE.ShapeGeometry(createRoundedRectShape(w, h, r), 18);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w / 2) / w;
    uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// --- Single WebGLRenderer (DPR capped at 2 for 60 FPS on iPhone Pro) ---
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  stencil: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;
mountEl.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);

// --- Shared Responsive Layout Metrics (pixel-exact alignment between DOM Dealer & 3D Inspect) ---
let baseCamZ = 7.2;
let cardBaseY = 0.14;
const layout = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  // Projected screen rect of the live Three.js inspect card
  projCx: window.innerWidth / 2,
  projCy: window.innerHeight / 2,
  projW: 260,
  projH: 379,
  // Card Dealer upper-left deck pile
  deckW: 72,
  deckH: 105,
  deckCx: 56,
  deckCy: 118,
  // Card Dealer 4-card fanned hand
  handCardW: 118,
  handCardH: 172,
  handCenterY: window.innerHeight * 0.68,
  handStep: 78,
  fanTilt: 11,
  fanDrop: 24,
  liftPx: 26,
  pushPx: 14,
  tuckY: window.innerHeight + 36,
};

function updateResponsiveFraming() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  layout.vw = w;
  layout.vh = h;

  camera.aspect = w / h;
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalfV = Math.tan(vFovRad / 2);
  const tanHalfH = tanHalfV * camera.aspect;

  // Inspect Mode framing: generous card showcase between top bar (66px) and whisper cue (88px)
  const topPx = 68;
  const bottomPx = h < 560 ? 68 : 94;
  const usableHFrac = Math.max(0.52, (h - topPx - bottomPx) / Math.max(h, 1));
  const usableWFrac = w < 640 ? 0.84 : 0.68;

  const zForH = (CARD_H * 0.54) / (tanHalfV * usableHFrac * 0.94);
  const zForW = (CARD_W * 0.56) / (tanHalfH * usableWFrac);
  baseCamZ = Math.max(zForH, zForW, 5.9);

  const centerOffsetFrac = (bottomPx - topPx) / (2 * Math.max(h, 1));
  const visibleWorldH = 2 * baseCamZ * tanHalfV;
  cardBaseY = centerOffsetFrac * visibleWorldH;

  // Exact pixel projection of the 3D card at z = 0
  layout.projH = (CARD_H / visibleWorldH) * h;
  layout.projW = layout.projH * (CARD_W / CARD_H);
  layout.projCx = w * 0.5;
  layout.projCy = h * 0.5 - (cardBaseY / visibleWorldH) * h;

  camera.position.set(0, 0, baseCamZ);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);

  // Card Dealer Hand & Deck metrics
  const handCardW = Math.round(THREE.MathUtils.clamp(w * 0.30, 108, 156));
  const handCardH = Math.round(handCardW * (86 / 59));
  layout.handCardW = handCardW;
  layout.handCardH = handCardH;

  const edge = Math.max(18, w * 0.045);
  const room = Math.max(40, w - handCardW - edge * 2);
  layout.handStep = Math.min(handCardW * 0.66, room / Math.max(DECK_CARDS.length - 1, 1));
  layout.handCenterY = Math.min(h - handCardH * 0.62 - 22, h * 0.71);
  layout.fanTilt = w < 480 ? 10.5 : 12;
  layout.fanDrop = w < 480 ? 20 : 26;
  layout.liftPx = Math.round(handCardH * 0.16);
  layout.pushPx = Math.round(handCardW * 0.12);
  // Tuck unselected hand cards visibly near the bottom edge so they softly show through the frosted blur veil
  layout.tuckY = h - handCardH * 0.02;

  // Deck anchor upper-left below top safe bar
  const deckW = Math.round(THREE.MathUtils.clamp(w * 0.165, 62, 86));
  const deckH = Math.round(deckW * (86 / 59));
  layout.deckW = deckW;
  layout.deckH = deckH;

  document.documentElement.style.setProperty('--hand-card-w', `${handCardW}px`);
  document.documentElement.style.setProperty('--hand-card-h', `${handCardH}px`);
  document.documentElement.style.setProperty('--deck-w', `${deckW}px`);
  document.documentElement.style.setProperty('--deck-h', `${deckH}px`);

  // Read live deckAnchor position (respects env(safe-area-inset-top))
  const anchorRect = deckAnchor.getBoundingClientRect();
  layout.deckCx = anchorRect.left + anchorRect.width * 0.5;
  layout.deckCy = anchorRect.top + anchorRect.height * 0.5;

  // Place whisper caption cleanly between deck anchor and lifted fanned hand
  const deckBottom = anchorRect.bottom + 14;
  const fanTop = layout.handCenterY - handCardH * 0.5 - layout.liftPx - 14;
  const captionTop = Math.max(deckBottom + 10, Math.min(fanTop - 68, (deckBottom + fanTop) * 0.5 - 24));
  document.documentElement.style.setProperty('--caption-top', `${Math.round(captionTop)}px`);

  // Update SVG perimeter for long-press progress rings
  if (typeof updateRingGeometries === 'function') {
    updateRingGeometries();
  }
}

// --- 3-Pass Stencil Scenes ---
const outerScene = new THREE.Scene();
const portalScene = new THREE.Scene();
const overlayScene = new THREE.Scene();

outerScene.add(new THREE.AmbientLight(0xe4eeff, 0.75));
const outerKey = new THREE.DirectionalLight(0xfff4e2, 2.0);
outerKey.position.set(3.5, 5.5, 6.5);
outerScene.add(outerKey);
const outerRim = new THREE.DirectionalLight(0x6bb8ff, 0.9);
outerRim.position.set(-4.5, -2.0, 3.0);
outerScene.add(outerRim);

const cardGroup = new THREE.Group();
outerScene.add(cardGroup);

const portalRootGroup = new THREE.Group();
portalScene.add(portalRootGroup);

const overlayRootGroup = new THREE.Group();
overlayScene.add(overlayRootGroup);

// --- Card Metallic Rim Chassis ---
const edgeShape = createRoundedRectShape(CARD_W, CARD_H, CARD_R);
const edgeHole = createRoundedRectShape(CARD_W - 0.08, CARD_H - 0.08, Math.max(CARD_R - 0.04, 0.04));
edgeShape.holes.push(edgeHole);
const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, {
  depth: CARD_THICK,
  bevelEnabled: true,
  bevelThickness: 0.008,
  bevelSize: 0.008,
  bevelSegments: 2,
});
edgeGeo.translate(0, 0, -CARD_THICK / 2);
const edgeMat = new THREE.MeshStandardMaterial({
  color: 0xe2ad57,
  roughness: 0.24,
  metalness: 0.88,
});
cardGroup.add(new THREE.Mesh(edgeGeo, edgeMat));

// --- Live Animated Balatro Dynamic Card Back ---
const cardBackUniforms = {
  u_time: { value: 0 },
  u_c1: { value: new THREE.Vector3(0.72, 0.29, 0.08) },
  u_c2: { value: new THREE.Vector3(1.0, 0.77, 0.34) },
  u_c3: { value: new THREE.Vector3(0.055, 0.008, 0.004) },
  u_border: { value: new THREE.Vector3(0.74, 0.44, 0.22) },
  u_ribbon_mix: { value: 0.88 },
};

const cardBackMat = new THREE.ShaderMaterial({
  uniforms: cardBackUniforms,
  side: THREE.FrontSide,
  vertexShader: `
    varying vec2 v_uv;
    void main() {
      v_uv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec2 v_uv;
    uniform float u_time;
    uniform vec3 u_c1, u_c2, u_c3, u_border;
    uniform float u_ribbon_mix;
    const float CARD_ASPECT = 59.0 / 86.0;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float valueNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash12(i), hash12(i + vec2(1.,0.)), u.x),
                 mix(hash12(i + vec2(0.,1.)), hash12(i + vec2(1.,1.)), u.x), u.y);
    }
    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }
    mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

    vec2 balatroWarp(vec2 uv) {
      float uv_len = length(uv);
      float speed = -u_time * 0.42 + 302.2;
      float ang = atan(uv.y, uv.x) + speed - 20.0 * (0.36 * uv_len + 0.64);
      uv = vec2(uv_len * cos(ang), uv_len * sin(ang)) * 30.0;
      float wt = u_time * 6.0;
      vec2 uv2 = vec2(uv.x + uv.y);
      for (int i = 0; i < 5; i++) {
        uv2 += sin(max(uv.x, uv.y)) + uv;
        uv += 0.5 * vec2(cos(5.1123314 + 0.353 * uv2.y + wt * 0.131121), sin(uv2.x - 0.113 * wt));
        uv -= cos(uv.x + uv.y) - sin(uv.x * 0.711 - uv.y);
      }
      return uv;
    }

    void main() {
      vec2 halfSize = vec2(CARD_ASPECT * 0.5, 0.5);
      vec2 localPos = (v_uv - 0.5) * (halfSize * 2.0);
      vec2 cardP = v_uv * 2.0 - 1.0;

      vec2 vp = rot2(-0.21) * cardP;
      vec2 diskP = vec2(vp.x / 0.84, vp.y / 1.24);
      float rDisk = length(diskP);
      float theta = atan(diskP.y, diskP.x);

      vec2 artUv = vec2(cardP.x * 0.36, cardP.y * 0.40);
      vec2 wUv = balatroWarp(artUv);
      vec2 wOrig = balatroWarp(vec2(0.0));
      vec2 wDelta = wUv - wOrig;

      float wDist = length(wDelta) / 11.4;
      float logR = log(max(rDisk, 0.06));
      float armReach = 0.22 * sin(theta * 2.0 - (logR * 3.4 - u_time * 0.28))
                     + 0.14 * cos(theta * 3.0 + (logR * 2.3 + u_time * 0.2));
      float organicR = mix(rDisk, wDist, mix(0.55, 0.35, u_ribbon_mix)) + armReach * 0.38;
      float throat = smoothstep(0.22, 0.70, organicR);

      float cMod = 0.25 * 3.5 + 0.5 * 0.36 + 1.2;
      float pRes = min(2.0, max(0.0, length(wUv) * 0.035 * cMod));
      float c1p = max(0.0, 1.0 - cMod * abs(1.0 - pRes)) * pow(throat, 0.85);
      float c2p = max(0.0, 1.0 - cMod * abs(pRes)) * pow(throat, 1.05);
      float c3p = 1.0 - min(1.0, c1p + c2p);
      float bLight = 0.2 * max(c1p * 5.0 - 4.0, 0.0) + 0.4 * max(c2p * 5.0 - 4.0, 0.0);
      vec3 balatroCol = (0.3 / 3.5) * u_c1 * throat + (1.0 - 0.3 / 3.5) * (u_c1 * c1p + u_c2 * c2p + u_c3 * c3p) + bLight;
      balatroCol *= smoothstep(0.0, 0.55, throat);

      float spiralR = log(max(rDisk + 0.06, 0.06)) * 2.15 + rDisk * 3.15;
      float cornerF = smoothstep(0.28, 0.95, rDisk);
      float warpA = (wUv.x * 0.16 - wUv.y * 0.14) * (0.18 + 1.45 * cornerF);
      float basePhase = spiralR * 5.3 - theta * 2.0 + u_time * 0.55;
      float s1 = pow(0.5 + 0.5 * cos(basePhase + warpA), 2.7);
      float s2 = pow(0.5 + 0.5 * cos(basePhase * 2.0 + warpA * 0.8), 4.8);
      float body = clamp(s1 * 0.95 * pow(throat, 0.8), 0.0, 1.0);
      float ridge = clamp((s1 * s1 * 0.65 + s2 * 0.68) * pow(throat, 1.08), 0.0, 1.0);
      vec3 ribCol = mix(u_c3 * smoothstep(0.0, 0.42, throat), u_c1, smoothstep(0.09, 0.70, body));
      ribCol = mix(ribCol, u_c2, smoothstep(0.34, 0.88, ridge));
      ribCol += vec3(1.0, 0.95, 0.84) * max(ridge * 3.4 - 2.35, 0.0) * 0.95;
      ribCol *= smoothstep(0.0, 0.22, throat);

      vec3 artCol = mix(balatroCol, ribCol, u_ribbon_mix);

      float bW = CARD_ASPECT * 0.048;
      float innerSdf = sdRoundedBox(localPos, halfSize - vec2(bW), 0.01);
      float f = CARD_ASPECT * 0.024;
      float bMask = smoothstep(-f * 0.4, f * 0.95, innerSdf);
      float innerShad = exp(-pow((innerSdf + f * 0.65) / (f * 1.35), 2.0));
      artCol *= 1.0 - innerShad * 0.52;

      float mottle = valueNoise(v_uv * vec2(18.0, 26.0)) * 0.65 + valueNoise(v_uv * vec2(38.0, 54.0)) * 0.35;
      vec3 borderCol = mix(u_border * 0.72, u_border * 1.18, mottle);
      vec3 col = mix(artCol, borderCol, bMask);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const cardBackMesh = new THREE.Mesh(
  createNormalizedRoundedRectGeo(CARD_W - 0.04, CARD_H - 0.04, CARD_R - 0.02),
  cardBackMat
);
cardBackMesh.rotation.y = Math.PI;
cardBackMesh.position.z = -CARD_THICK / 2 - 0.001;
cardGroup.add(cardBackMesh);

// --- Front Stencil Portal Window ---
const portalMaskMesh = new THREE.Mesh(
  createNormalizedRoundedRectGeo(CARD_W - 0.06, CARD_H - 0.06, CARD_R - 0.03),
  new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    side: THREE.FrontSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.ReplaceStencilOp,
  })
);
portalMaskMesh.position.z = CARD_THICK / 2 + 0.001;
cardGroup.add(portalMaskMesh);

// --- Portal Inner Lights ---
portalRootGroup.add(new THREE.AmbientLight(0xffeedd, 0.9));
const innerSpot = new THREE.SpotLight(0xfff1c8, 13.0, 12, Math.PI * 0.44, 0.6, 1.2);
innerSpot.position.set(1.2, 2.2, 1.6);
innerSpot.target.position.set(0, 0, -1.1);
portalRootGroup.add(innerSpot);
portalRootGroup.add(innerSpot.target);

const innerRim = new THREE.PointLight(0x45c8ff, 5.5, 8);
innerRim.position.set(-1.6, -0.8, -0.6);
portalRootGroup.add(innerRim);

const innerWarmBack = new THREE.PointLight(0xff6b2b, 6.0, 8);
innerWarmBack.position.set(0.6, -1.2, -2.0);
portalRootGroup.add(innerWarmBack);

// --- Hemispherical Swirl Dome ---
const domeUniforms = {
  u_time: { value: 0 },
  u_mode: { value: 0.0 },
};

const domeMat = new THREE.ShaderMaterial({
  uniforms: domeUniforms,
  side: THREE.BackSide,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
  vertexShader: `
    varying vec3 v_localPos;
    void main() {
      v_localPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec3 v_localPos;
    uniform float u_time;
    uniform float u_mode;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    vec3 hsv2rgb(vec3 c) {
      vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
      vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
      return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }

    vec3 evalBalatroDome(vec2 uv, float t, vec3 c1, vec3 c2, vec3 c3, float contrast) {
      float uv_len = length(uv);
      float a = atan(uv.y, uv.x) - t * 0.45 + 302.2 - 20.0 * (0.30 * uv_len + 0.70);
      uv = vec2(uv_len * cos(a), uv_len * sin(a)) * 30.0;
      vec2 uv2 = vec2(uv.x + uv.y);
      float wt = t * 6.2;
      for (int i = 0; i < 5; i++) {
        uv2 += sin(max(uv.x, uv.y)) + uv;
        uv += 0.5 * vec2(cos(5.1123314 + 0.353 * uv2.y + wt * 0.131121), sin(uv2.x - 0.113 * wt));
        uv -= cos(uv.x + uv.y) - sin(uv.x * 0.711 - uv.y);
      }
      float cm = 0.25 * contrast + 0.5 * 0.30 + 1.2;
      float pr = min(2.0, max(0.0, length(uv) * 0.035 * cm));
      float c1p = max(0.0, 1.0 - cm * abs(1.0 - pr));
      float c2p = max(0.0, 1.0 - cm * abs(pr));
      float c3p = 1.0 - min(1.0, c1p + c2p);
      float light = 0.24 * max(c1p * 5.0 - 4.0, 0.0) + 0.45 * max(c2p * 5.0 - 4.0, 0.0);
      return (0.3 / contrast) * c1 + (1.0 - 0.3 / contrast) * (c1 * c1p + c2 * c2p + c3 * c3p) + light;
    }

    void main() {
      vec3 n = normalize(v_localPos);
      float r = length(n.xz);
      float ang = atan(n.z, n.x);
      float t = u_time;
      vec3 col;

      if (u_mode < 0.5) {
        float sp1 = sin(r * 14.0 - ang * 3.0 - t * 1.4);
        float sp2 = sin(r * 24.0 - ang * 5.0 - t * 2.0 + 1.4);
        float rays = pow(0.5 + 0.5 * sin(ang * 24.0 + sin(r * 9.0 - t * 1.8) * 1.5), 4.0);
        float hue = fract(ang / 6.28318 + r * 0.55 - t * 0.08);
        vec3 prism = hsv2rgb(vec3(hue, 0.76, 0.96));
        col = mix(vec3(0.06, 0.09, 0.22), prism * 0.78, smoothstep(-0.35, 0.82, sp1));
        col = mix(col, vec3(1.0, 0.84, 0.36), pow(max(sp1 * 0.5 + 0.5, 0.0), 3.0) * 0.78);
        col += vec3(1.0, 0.96, 0.85) * pow(max(sp2 * 0.5 + 0.5, 0.0), 6.0) * 0.55;
        col += mix(prism, vec3(1.0), 0.68) * rays * (0.30 + 0.55 * r);
        col += vec3(1.0, 0.92, 0.72) * exp(-r * 3.4) * 0.75;
      } else if (u_mode < 1.5) {
        col = evalBalatroDome(n.xz * 0.44, t, vec3(0.871, 0.267, 0.231), vec3(0.0, 0.42, 0.706), vec3(0.086, 0.137, 0.145), 3.5);
      } else if (u_mode < 2.5) {
        float sp = pow(0.5 + 0.5 * cos(log(max(r + 0.08, 0.08)) * 13.0 - ang * 2.0 + t * 1.1), 2.8);
        float sp2 = pow(0.5 + 0.5 * cos(log(max(r + 0.08, 0.08)) * 26.0 - ang * 4.0 + t * 1.7), 5.0);
        vec3 base = evalBalatroDome(n.xz * 0.42, t * 0.85, vec3(0.75, 0.30, 0.08), vec3(1.0, 0.78, 0.32), vec3(0.05, 0.01, 0.005), 4.0);
        col = mix(base, vec3(0.76, 0.31, 0.09) * sp + vec3(1.0, 0.86, 0.45) * sp2 * 1.2, 0.65);
        col += vec3(1.0, 0.84, 0.42) * exp(-r * 4.2) * 0.45;
      } else {
        col = evalBalatroDome(n.xz * 0.44, t * 1.1, vec3(0.04, 0.75, 0.88), vec3(0.45, 0.24, 0.95), vec3(0.03, 0.05, 0.12), 3.8);
        float rays = pow(0.5 + 0.5 * sin(ang * 20.0 - t * 2.0 + r * 8.0), 5.0);
        col += vec3(0.55, 0.95, 1.0) * rays * 0.42;
      }

      vec2 sg = vec2(ang * 14.0, log(max(r, 0.06)) * 6.5 - t * 0.9);
      vec2 f = fract(sg) - 0.5;
      if (hash21(floor(sg)) > 0.72) {
        col += vec3(1.0, 0.96, 0.88) * exp(-dot(f * vec2(4.6, 1.2), f * vec2(4.6, 1.2)) * 18.0) * 0.9;
      }
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const domeMesh = new THREE.Mesh(
  new THREE.SphereGeometry(2.65, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58),
  domeMat
);
domeMesh.rotation.x = -Math.PI / 2;
domeMesh.position.z = 0.02;
portalRootGroup.add(domeMesh);

// --- Floating 3D Depth Sparks ---
const sparkCount = 96;
const sparkPos = new Float32Array(sparkCount * 3);
for (let i = 0; i < sparkCount; i++) {
  const rad = 0.32 + Math.random() * 1.85;
  const a = Math.random() * Math.PI * 2;
  sparkPos[i * 3] = Math.cos(a) * rad * 0.72;
  sparkPos[i * 3 + 1] = Math.sin(a) * rad;
  sparkPos[i * 3 + 2] = -0.18 - Math.random() * 2.1;
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
portalRootGroup.add(
  new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      color: 0xffeaa8,
      size: 0.055,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    })
  )
);

// --- Front Glass UI Texture Cache ---
const uiTextures = new Map();
function buildCardUITexture(cardDef) {
  if (uiTextures.has(cardDef.id)) return uiTextures.get(cardDef.id);
  const w = 1024;
  const h = Math.round(1024 * (86 / 59));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  const stops = cardDef.uiFrameStops;
  stops.forEach((s, idx) => grad.addColorStop(idx / (stops.length - 1), s));

  ctx.strokeStyle = grad;
  ctx.lineWidth = 34;
  ctx.strokeRect(17, 17, w - 34, h - 34);

  ctx.strokeStyle = 'rgba(255, 244, 210, 0.84)';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, w - 80, h - 80);

  ctx.fillStyle = 'rgba(14, 18, 28, 0.72)';
  ctx.beginPath();
  ctx.roundRect(66, 66, 146, 40, 10);
  ctx.fill();
  ctx.strokeStyle = stops[0];
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#fff0bf';
  ctx.font = '700 21px "Chakra Petch", sans-serif';
  ctx.fillText(cardDef.uiTag, 82, 93);

  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(12, 10, 18, 0.88)';
  ctx.strokeText(cardDef.uiName, 228, 105);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cardDef.uiName, 228, 105);

  const nameW = ctx.measureText(cardDef.uiName).width;
  ctx.font = 'italic 700 52px "Chakra Petch", sans-serif';
  ctx.strokeText(cardDef.uiSuffix, 240 + nameW, 105);
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(cardDef.uiSuffix, 240 + nameW, 105);

  ctx.font = '700 26px "Chakra Petch", sans-serif';
  ctx.strokeText('HP', 715, 102);
  ctx.fillStyle = '#ffdf85';
  ctx.fillText('HP', 715, 102);

  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.strokeText(cardDef.uiHp, 760, 105);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cardDef.uiHp, 760, 105);

  const orb = ctx.createRadialGradient(918, 86, 4, 918, 86, 28);
  orb.addColorStop(0, '#fff5cc');
  orb.addColorStop(0.55, stops[1]);
  orb.addColorStop(1, '#1c1018');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(918, 86, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff2cc';
  ctx.lineWidth = 3;
  ctx.stroke();

  const skillBg = ctx.createLinearGradient(0, h - 380, 0, h - 170);
  skillBg.addColorStop(0, 'rgba(10, 12, 22, 0.0)');
  skillBg.addColorStop(0.4, 'rgba(10, 12, 22, 0.56)');
  skillBg.addColorStop(1, 'rgba(10, 12, 22, 0.74)');
  ctx.fillStyle = skillBg;
  ctx.beginPath();
  ctx.roundRect(56, h - 380, w - 112, 200, 18);
  ctx.fill();

  ctx.font = '700 40px "Chakra Petch", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(10, 10, 16, 0.88)';
  ctx.strokeText(cardDef.uiMove, 198, h - 294);
  ctx.fillStyle = '#fff6dc';
  ctx.fillText(cardDef.uiMove, 198, h - 294);

  ctx.strokeText(cardDef.uiDmg, 825, h - 294);
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(cardDef.uiDmg, 825, h - 294);

  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = stops[0];
    ctx.beginPath();
    ctx.arc(96 + i * 38, h - 307, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#141722';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const ruleGrad = ctx.createLinearGradient(68, 0, w - 68, 0);
  ruleGrad.addColorStop(0, stops[0]);
  ruleGrad.addColorStop(0.5, '#fff0be');
  ruleGrad.addColorStop(1, stops[2]);
  ctx.fillStyle = ruleGrad;
  ctx.beginPath();
  ctx.roundRect(68, h - 142, w - 136, 60, 12);
  ctx.fill();

  ctx.fillStyle = '#121014';
  ctx.font = '700 23px -apple-system, sans-serif';
  ctx.fillText(cardDef.uiFooter, 210, h - 104);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  uiTextures.set(cardDef.id, tex);
  return tex;
}

const frontUiMat = new THREE.MeshBasicMaterial({
  map: buildCardUITexture(DECK_CARDS[0]),
  transparent: true,
  depthWrite: false,
  side: THREE.FrontSide,
});
const frontUiMesh = new THREE.Mesh(
  createNormalizedRoundedRectGeo(CARD_W - 0.02, CARD_H - 0.02, CARD_R - 0.01),
  frontUiMat
);
frontUiMesh.position.z = CARD_THICK / 2 + 0.005;
overlayRootGroup.add(frontUiMesh);

// Dynamic holo glare responding to gyro/touch tilt
const glareUniforms = { u_tilt: { value: new THREE.Vector2(0, 0) } };
const glareMesh = new THREE.Mesh(
  createNormalizedRoundedRectGeo(CARD_W - 0.03, CARD_H - 0.03, CARD_R - 0.02),
  new THREE.ShaderMaterial({
    uniforms: glareUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec2 v_uv;
      void main() {
        v_uv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 v_uv;
      uniform vec2 u_tilt;
      void main() {
        vec2 spot = vec2(0.5 + u_tilt.x * 1.4, 0.5 - u_tilt.y * 1.4);
        float d = length(v_uv - spot);
        float radGlow = exp(-d * d * 4.5) * 0.22;
        float diag = dot(v_uv - 0.5, normalize(vec2(0.72, 0.69))) - (u_tilt.x * 1.3 - u_tilt.y * 0.9);
        float streak = exp(-diag * diag * 24.0) * 0.16;
        vec3 holo = mix(vec3(1.0, 0.94, 0.82), vec3(0.65, 0.88, 1.0), clamp(v_uv.x + u_tilt.x, 0.0, 1.0));
        gl_FragColor = vec4(holo * (radGlow + streak), 1.0);
      }
    `,
  })
);
glareMesh.position.z = CARD_THICK / 2 + 0.008;
overlayRootGroup.add(glareMesh);

// --- Preload & Cache 3D Models ---
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
gltfLoader.setDRACOLoader(dracoLoader);

const modelCache = new Map();
const modelHolder = new THREE.Group();
portalRootGroup.add(modelHolder);
let activeModelEntry = null;

function prepareModel(url) {
  if (modelCache.has(url)) return Promise.resolve(modelCache.get(url));
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const s = 2.05 / (Math.max(size.x, size.y, size.z) || 1);

        const pivot = new THREE.Group();
        root.position.set(-center.x * s, -center.y * s, -center.z * s);
        root.scale.setScalar(s);
        pivot.add(root);

        pivot.traverse((node) => {
          if (node.isMesh && node.material) {
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const m of mats) {
              m.stencilWrite = true;
              m.stencilRef = 1;
              m.stencilFunc = THREE.EqualStencilFunc;
              m.stencilFail = THREE.KeepStencilOp;
              m.stencilZFail = THREE.KeepStencilOp;
              m.stencilZPass = THREE.KeepStencilOp;
              if ('roughness' in m && m.roughness > 0.85) m.roughness = 0.55;
            }
          }
        });

        let mixer = null;
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(root);
          mixer.clipAction(gltf.animations[0]).play();
        }
        const entry = { pivot, mixer };
        modelCache.set(url, entry);
        resolve(entry);
      },
      undefined,
      reject
    );
  });
}

// --- 3D Card Data Application ---
let current3DIndex = 0;

function applyCardData(idx) {
  const card = DECK_CARDS[idx];
  current3DIndex = idx;

  edgeMat.color.setHex(card.edgeColor);
  domeUniforms.u_mode.value = card.domeMode;
  innerSpot.color.setHex(card.lights.spot);
  innerRim.color.setHex(card.lights.rim);
  innerWarmBack.color.setHex(card.lights.back);

  frontUiMat.map = buildCardUITexture(card);
  frontUiMat.needsUpdate = true;

  const bp = card.backPalette;
  cardBackUniforms.u_c1.value.set(...bp.c1);
  cardBackUniforms.u_c2.value.set(...bp.c2);
  cardBackUniforms.u_c3.value.set(...bp.c3);
  cardBackUniforms.u_border.value.set(...bp.border);
  cardBackUniforms.u_ribbon_mix.value = bp.ribbonMix;

  const entry = modelCache.get(card.modelUrl);
  if (entry) {
    if (activeModelEntry && activeModelEntry.pivot.parent === modelHolder) {
      modelHolder.remove(activeModelEntry.pivot);
    }
    activeModelEntry = entry;
    modelHolder.add(entry.pivot);
    modelHolder.position.set(0, -0.04, card.modelZ);
    modelHolder.scale.setScalar(card.modelScale);
    modelHolder.rotation.y = THREE.MathUtils.degToRad(card.modelYawDeg);
  }
}

function render3PassFrame() {
  cardGroup.updateMatrixWorld(true);
  portalRootGroup.position.copy(cardGroup.position);
  portalRootGroup.quaternion.copy(cardGroup.quaternion);
  portalRootGroup.scale.copy(cardGroup.scale);

  overlayRootGroup.position.copy(cardGroup.position);
  overlayRootGroup.quaternion.copy(cardGroup.quaternion);
  overlayRootGroup.scale.copy(cardGroup.scale);

  renderer.clear(true, true, true);
  renderer.render(outerScene, camera);
  renderer.clearDepth();
  renderer.render(portalScene, camera);
  renderer.render(overlayScene, camera);
}

// =========================================================================
// Card Dealer Hand & Inspect State Machine (@beui/card-dealer + iOS native)
// =========================================================================

// Card Dealer constants
const FLIGHT_STAGGER = 0.072; // seconds between each dealt card
const FLIGHT_ARC_STRENGTH = -0.35; // arches cleanly upward across the table
const LONG_PRESS_MS = 320;
const SCRUB_HOLD_MS = 420;

let appMode = 'deck'; // 'deck' | 'dealing' | 'hand' | 'inspect'
let inspectPhase = 'idle'; // 'idle' | 'entering' | 'live' | 'exiting'
let focusedIndex = -1; // currently lifted/scrubbed card in hand
let inspectedIndex = -1; // card currently enlarged in 3D inspect
let isBackFace = false;
let hasEverInspected = false;
let tuckPeekProgress = 0; // 0..1 rises tucked cards live as user swipes down

// Live 3D Inspect Springs
const springTiltX = new Spring(0, 200, 15, 0.30);
const springTiltY = new Spring(0, 200, 15, 0.30);
const springFlipY = new Spring(0, 175, 17, 0.36);
const springDismissX = new Spring(0, 260, 24, 0.30);
const springDismissY = new Spring(0, 260, 24, 0.30);
const springPressScale = new Spring(1, 380, 26, 0.28);
const springVeil = new Spring(0, 220, 24, 0.34);
const springInnerLagYaw = new Spring(0, 95, 11, 0.38);
const springInnerLagX = new Spring(0, 110, 12, 0.35);

// --- Build 4 Physical Dealer Cards in DOM ---
const cardStates = DECK_CARDS.map((card, i) => {
  const el = document.createElement('div');
  el.className = 'dealer-card';
  el.dataset.index = String(i);
  el.style.setProperty('--card-glow', card.glowCss);

  const innerEl = document.createElement('div');
  innerEl.className = 'dealer-card-inner';

  const frontFace = document.createElement('div');
  frontFace.className = 'dealer-face dealer-face-front';
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 440;
  frontCanvas.height = 640;
  frontFace.appendChild(frontCanvas);

  const sheen = document.createElement('div');
  sheen.className = 'dealer-sheen';
  frontFace.appendChild(sheen);

  const backFace = document.createElement('div');
  backFace.className = 'dealer-face dealer-face-back';
  const backCanvas = document.createElement('canvas');
  backCanvas.width = 440;
  backCanvas.height = 640;
  backFace.appendChild(backCanvas);

  innerEl.appendChild(frontFace);
  innerEl.appendChild(backFace);
  el.appendChild(innerEl);

  // Tactile SVG border progress ring for long-press anticipation
  const ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ringSvg.setAttribute('class', 'press-ring');
  const ringRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  ringRect.setAttribute('rx', '14');
  ringRect.setAttribute('ry', '14');
  ringSvg.appendChild(ringRect);
  el.appendChild(ringSvg);

  handCardsLayer.appendChild(el);

  return {
    index: i,
    def: card,
    el,
    innerEl,
    frontCanvas,
    backCanvas,
    ringSvg,
    ringRect,
    ringPerimeter: 600,
    // Springs for continuous 60fps physical pose
    sx: new Spring(0, 210, 21, 0.34),
    sy: new Spring(0, 210, 21, 0.34),
    sRot: new Spring(0, 200, 20, 0.34),
    sScale: new Spring(1, 240, 22, 0.32),
    sFlipY: new Spring(180, 170, 19, 0.38),
    sOpacity: new Spring(1, 280, 28, 0.30),
    // Optional Card Dealer quadratic arc flight (used on deal & collect)
    flight: null,
    zIndex: 10 + i,
  };
});

function updateRingGeometries() {
  const rw = layout.handCardW + 8;
  const rh = layout.handCardH + 8;
  const perim = 2 * (rw - 4 + rh - 4);
  for (const st of cardStates) {
    st.ringSvg.setAttribute('viewBox', `0 0 ${rw} ${rh}`);
    st.ringRect.setAttribute('x', '2');
    st.ringRect.setAttribute('y', '2');
    st.ringRect.setAttribute('width', String(rw - 4));
    st.ringRect.setAttribute('height', String(rh - 4));
    st.ringPerimeter = perim;
    st.ringRect.style.strokeDasharray = `${perim}`;
    st.ringRect.style.strokeDashoffset = `${perim}`;
  }
}

updateResponsiveFraming();
window.addEventListener('resize', () => {
  updateResponsiveFraming();
  syncTargetsToMode(true);
});

// Paint quick stylish fallback textures before GLB snapshots complete
function paintFallbackTextures() {
  cardStates.forEach((st) => {
    const fCtx = st.frontCanvas.getContext('2d');
    const g = fCtx.createLinearGradient(0, 0, 440, 640);
    g.addColorStop(0, st.def.uiFrameStops[0]);
    g.addColorStop(0.5, '#131624');
    g.addColorStop(1, st.def.uiFrameStops[2]);
    fCtx.fillStyle = g;
    fCtx.fillRect(0, 0, 440, 640);

    const bCtx = st.backCanvas.getContext('2d');
    const bg = bCtx.createRadialGradient(220, 320, 20, 220, 320, 320);
    bg.addColorStop(0, '#070508');
    bg.addColorStop(0.45, '#6a2614');
    bg.addColorStop(1, '#b87236');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, 440, 640);
  });
}
paintFallbackTextures();

// Capture exact pixel-matched 3D front & Balatro back snapshots from our single Three.js renderer
function captureAllCardSnapshots() {
  const dpr = renderer.getPixelRatio();
  const canvasW = renderer.domElement.width;
  const canvasH = renderer.domElement.height;

  const sx = Math.max(0, Math.round((layout.projCx - layout.projW * 0.5) * dpr));
  const sy = Math.max(0, Math.round((layout.projCy - layout.projH * 0.5) * dpr));
  const sw = Math.min(canvasW - sx, Math.round(layout.projW * dpr));
  const sh = Math.min(canvasH - sy, Math.round(layout.projH * dpr));

  camera.position.set(0, 0, baseCamZ);
  camera.lookAt(0, 0, 0);
  cardGroup.position.set(0, cardBaseY, 0);
  cardGroup.scale.setScalar(1);
  glareUniforms.u_tilt.value.set(0.08, -0.06);
  domeUniforms.u_time.value = 1.6;
  cardBackUniforms.u_time.value = 1.6;

  for (let i = 0; i < DECK_CARDS.length; i++) {
    applyCardData(i);

    // Front 3D Stencil Portal Snapshot
    cardGroup.rotation.set(0, 0, 0);
    render3PassFrame();
    const fCtx = cardStates[i].frontCanvas.getContext('2d');
    fCtx.clearRect(0, 0, 440, 640);
    if (sw > 10 && sh > 10) {
      fCtx.drawImage(renderer.domElement, sx, sy, sw, sh, 0, 0, 440, 640);
    }

    // Back Live Balatro Shader Snapshot
    cardGroup.rotation.set(0, Math.PI, 0);
    render3PassFrame();
    const bCtx = cardStates[i].backCanvas.getContext('2d');
    bCtx.clearRect(0, 0, 440, 640);
    if (sw > 10 && sh > 10) {
      bCtx.drawImage(renderer.domElement, sx, sy, sw, sh, 0, 0, 440, 640);
    }
  }

  // Reset camera & active card cleanly
  cardGroup.rotation.set(0, 0, 0);
  applyCardData(0);
}

// --- Pose Calculators (faithful to @beui/card-dealer fan math) ---
function getDeckPose(slot) {
  const depth = Math.min(slot, 6) * 1.4;
  return {
    x: layout.deckCx - depth,
    y: layout.deckCy - depth,
    rot: 0,
    scale: layout.deckW / layout.handCardW,
    flipY: 180,
    z: 10 + slot,
  };
}

function getHandPose(slot, activeFocus = focusedIndex) {
  const count = DECK_CARDS.length;
  const offset = slot - (count - 1) / 2;
  const edge = Math.max((count - 1) / 2, 1);
  const reach = offset / edge;
  const isFocused = slot === activeFocus;
  const push =
    activeFocus < 0 || isFocused
      ? 0
      : Math.sign(slot - activeFocus) * layout.pushPx;

  return {
    x: layout.vw * 0.5 + offset * layout.handStep + push,
    y: layout.handCenterY + reach * reach * layout.fanDrop - (isFocused ? layout.liftPx : 0),
    rot: isFocused ? reach * layout.fanTilt * 0.32 : reach * layout.fanTilt,
    scale: isFocused ? 1.11 : 1.0,
    flipY: 0,
    z: isFocused ? 20 : 10 + slot,
  };
}

function getTuckedPose(slot) {
  const count = DECK_CARDS.length;
  const offset = slot - (count - 1) / 2;
  const handPose = getHandPose(slot, -1);
  const baseTuckX = layout.vw * 0.5 + offset * (layout.handStep * 0.58);
  const baseTuckY = layout.tuckY + Math.abs(offset) * 10;
  const baseTuckScale = 0.72;
  const baseTuckRot = offset * 3.5;

  // Couple smoothly with live swipe-down progress so tucked cards float up as user drags down!
  const p = THREE.MathUtils.clamp(tuckPeekProgress, 0, 1);
  return {
    x: THREE.MathUtils.lerp(baseTuckX, handPose.x, p),
    y: THREE.MathUtils.lerp(baseTuckY, handPose.y, p),
    rot: THREE.MathUtils.lerp(baseTuckRot, handPose.rot, p),
    scale: THREE.MathUtils.lerp(baseTuckScale, handPose.scale, p),
    flipY: 0,
    z: 10 + slot,
  };
}

function getInspectHeroPose() {
  return {
    x: layout.projCx,
    y: layout.projCy,
    rot: 0,
    scale: layout.projW / layout.handCardW,
    flipY: 0,
    z: 32,
  };
}

function updateCaptionAndAura(idx) {
  const safeIdx = idx >= 0 && idx < DECK_CARDS.length ? idx : 0;
  const card = DECK_CARDS[safeIdx];
  cardTitleEl.textContent = card.title;
  inspectTitleEl.textContent = card.title;
  deckAura.style.setProperty('--aura-tint', card.auraCss);
  deckCounter.textContent = appMode === 'inspect' ? `${safeIdx + 1} / ${DECK_CARDS.length}` : `${DECK_CARDS.length} 张手牌`;

  cardStates.forEach((st, i) => {
    st.el.classList.toggle('is-focused', appMode === 'hand' && i === focusedIndex);
  });
}

// Launch a Card Dealer quadratic Bezier arc flight for a single card
function startArcFlight(st, toPose, delaySec) {
  if (reduceMotionMQ.matches) {
    st.flight = null;
    st.sx.jump(toPose.x);
    st.sy.jump(toPose.y);
    st.sRot.jump(toPose.rot);
    st.sScale.jump(toPose.scale);
    st.sFlipY.jump(toPose.flipY);
    st.zIndex = toPose.z;
    return;
  }

  const x0 = st.sx.value;
  const y0 = st.sy.value;
  const dx = toPose.x - x0;
  const dy = toPose.y - y0;
  const dist = Math.hypot(dx, dy) || 1;
  // Normal perpendicular to travel, oriented upward (negative Y) for graceful Card Dealer table arc
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const arch = Math.abs(FLIGHT_ARC_STRENGTH) * dist;
  const cx = (x0 + toPose.x) * 0.5 + nx * arch;
  const cy = (y0 + toPose.y) * 0.5 + ny * arch;

  st.flight = {
    delay: delaySec,
    elapsed: 0,
    x0,
    y0,
    cx,
    cy,
    x1: toPose.x,
    y1: toPose.y,
    rot0: st.sRot.value,
    rot1: toPose.rot,
    scale0: st.sScale.value,
    scale1: toPose.scale,
    flip0: st.sFlipY.value,
    flip1: toPose.flipY,
    // Underdamped spring drives progress t from 0 -> 1 with gentle physical settle
    prog: new Spring(0, 145, 16.5, 0.36),
  };
  st.flight.prog.set(1);
  st.zIndex = toPose.z;
}

function syncTargetsToMode(instant = false) {
  if (appMode === 'deck') {
    cardStates.forEach((st, i) => {
      st.flight = null;
      const p = getDeckPose(i);
      if (instant) {
        st.sx.jump(p.x);
        st.sy.jump(p.y);
        st.sRot.jump(p.rot);
        st.sScale.jump(p.scale);
        st.sFlipY.jump(p.flipY);
      } else {
        st.sx.set(p.x);
        st.sy.set(p.y);
        st.sRot.set(p.rot);
        st.sScale.set(p.scale);
        st.sFlipY.set(p.flipY);
      }
      st.sOpacity.set(1);
      st.zIndex = p.z;
    });
  } else if (appMode === 'hand') {
    cardStates.forEach((st, i) => {
      if (st.flight) return;
      const p = getHandPose(i);
      if (instant) {
        st.sx.jump(p.x);
        st.sy.jump(p.y);
        st.sRot.jump(p.rot);
        st.sScale.jump(p.scale);
        st.sFlipY.jump(p.flipY);
      } else {
        st.sx.set(p.x);
        st.sy.set(p.y);
        st.sRot.set(p.rot);
        st.sScale.set(p.scale);
        st.sFlipY.set(p.flipY);
      }
      st.sOpacity.set(1);
      st.zIndex = p.z;
    });
  } else if (appMode === 'inspect') {
    cardStates.forEach((st, i) => {
      st.flight = null;
      if (i === inspectedIndex) {
        const hp = getInspectHeroPose();
        if (instant) {
          st.sx.jump(hp.x);
          st.sy.jump(hp.y);
          st.sRot.jump(hp.rot);
          st.sScale.jump(hp.scale);
        } else {
          st.sx.set(hp.x);
          st.sy.set(hp.y);
          st.sRot.set(hp.rot);
          st.sScale.set(hp.scale);
        }
        st.zIndex = 32;
      } else {
        const tp = getTuckedPose(i);
        if (instant) {
          st.sx.jump(tp.x);
          st.sy.jump(tp.y);
          st.sRot.jump(tp.rot);
          st.sScale.jump(tp.scale);
        } else {
          st.sx.set(tp.x);
          st.sy.set(tp.y);
          st.sRot.set(tp.rot);
          st.sScale.set(tp.scale);
        }
        st.sOpacity.set(0.84);
        st.zIndex = tp.z;
      }
    });
  }
}

// --- Opening & Re-Deal Choreography (Card Dealer arc + mid-air 3D flip) ---
let dealFinishTimer = 0;

function dealHandFromDeck() {
  clearTimeout(dealFinishTimer);
  cancelCharge();

  if (appMode === 'inspect') {
    exitInspect(true);
  }

  appMode = 'dealing';
  focusedIndex = -1;
  deckRoot.classList.remove('mode-deck', 'mode-inspect');
  deckRoot.classList.add('mode-hand');
  hapticPulse(8);

  cardStates.forEach((st, i) => {
    st.el.classList.remove('is-hero', 'is-focused', 'is-charging');
    st.sOpacity.jump(1);
    const target = getHandPose(i, -1);
    // Deal top-of-deck first so cards fan cleanly left-to-right
    startArcFlight(st, target, i * FLIGHT_STAGGER);
  });

  const settleDelay = reduceMotionMQ.matches ? 40 : Math.round((DECK_CARDS.length * FLIGHT_STAGGER + 0.56) * 1000);
  dealFinishTimer = setTimeout(() => {
    appMode = 'hand';
    focusedIndex = 0;
    updateCaptionAndAura(0);
    syncTargetsToMode(false);
  }, settleDelay);
}

function collectAndRedeal() {
  if (appMode === 'dealing') return;
  clearTimeout(dealFinishTimer);
  cancelCharge();

  appMode = 'dealing';
  focusedIndex = -1;
  deckRoot.classList.remove('mode-inspect');
  deckRoot.classList.add('mode-deck');
  hapticPulse(8);

  // Arc cards back into face-down deck (reverse order)
  cardStates.forEach((st, i) => {
    st.el.classList.remove('is-hero', 'is-focused', 'is-charging');
    st.sOpacity.set(1);
    const deckPose = getDeckPose(i);
    const reverseOrder = DECK_CARDS.length - 1 - i;
    startArcFlight(st, deckPose, reverseOrder * (FLIGHT_STAGGER * 0.72));
  });

  const pauseMs = reduceMotionMQ.matches ? 80 : 620;
  dealFinishTimer = setTimeout(() => {
    dealHandFromDeck();
  }, pauseMs);
}

deckAnchor.addEventListener('click', (e) => {
  e.stopPropagation();
  collectAndRedeal();
});

// --- Enter / Exit Single-Card 3D Inspect Mode ---
let enterHandoffTimer = 0;

function enterInspect(idx) {
  if (idx < 0 || idx >= DECK_CARDS.length) return;
  if (appMode === 'inspect' && inspectedIndex === idx) return;

  cancelCharge();
  clearTimeout(enterHandoffTimer);

  appMode = 'inspect';
  inspectPhase = 'entering';
  inspectedIndex = idx;
  focusedIndex = idx;
  isBackFace = false;
  tuckPeekProgress = 0;
  hasEverInspected = true;
  handHintEl.classList.add('is-faded');

  deckRoot.classList.remove('mode-hand', 'mode-deck');
  deckRoot.classList.add('mode-inspect');

  // Prepare live Three.js card immediately
  applyCardData(idx);
  springFlipY.jump(0);
  springDismissX.jump(0);
  springDismissY.jump(0);
  springPressScale.jump(1);
  if (!gyroActive) {
    springTiltX.set(0);
    springTiltY.set(0);
  }
  inspectCueEl.textContent = gyroActive ? '晃动看立体细节 · 轻点翻面 · 下滑回手牌' : '轻点翻面 · 向下轻扫回手牌';
  updateCaptionAndAura(idx);

  // Promote selected card above the blur veil & fly to exact Three.js projected center
  const hero = cardStates[idx];
  hero.flight = null;
  hero.el.classList.add('is-hero');
  hero.el.classList.remove('is-focused', 'is-charging');
  hero.sOpacity.jump(1);
  hero.sFlipY.set(0);

  // Blur backdrop rises smoothly while other 3 cards shrink & tuck to bottom
  springVeil.set(1);
  syncTargetsToMode(reduceMotionMQ.matches);

  mountEl.classList.remove('is-live');
  mountEl.style.opacity = '0';

  hapticPulse(14);

  const handoffMs = reduceMotionMQ.matches ? 20 : 280;
  enterHandoffTimer = setTimeout(() => {
    if (appMode !== 'inspect' || inspectedIndex !== idx) return;
    inspectPhase = 'live';
    mountEl.classList.add('is-live');
    mountEl.style.opacity = '1';
    hero.sOpacity.set(0);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        { source: 'balatro-portal-deck', type: 'inspect', index: idx, id: DECK_CARDS[idx].id },
        '*'
      );
    }
  }, handoffMs);
}

function exitInspect(silent = false) {
  if (appMode !== 'inspect' || inspectedIndex < 0) return;

  clearTimeout(enterHandoffTimer);
  const idx = inspectedIndex;
  const hero = cardStates[idx];

  // Capture exact dragged screen position & scale of the live 3D card for seamless handoff back to DOM
  const dragX = springDismissX.value;
  const dragY = springDismissY.value;
  const pullProg = THREE.MathUtils.clamp(Math.max(0, dragY) / 220, 0, 1);
  const cur3DScale = THREE.MathUtils.lerp(1.0, 0.80, pullProg);

  if (inspectPhase === 'live') {
    hero.sx.jump(layout.projCx + dragX);
    hero.sy.jump(layout.projCy + dragY);
    hero.sScale.jump((layout.projW / layout.handCardW) * cur3DScale);
    hero.sRot.jump(THREE.MathUtils.clamp(dragX * 0.03, -8, 8));
    hero.sFlipY.jump(isBackFace ? 180 : 0);
    hero.sOpacity.jump(1);
  }

  // Hide live Three.js canvas immediately as DOM hero card takes over seamlessly
  mountEl.classList.remove('is-live');
  mountEl.style.opacity = '0';

  // Transition back to 4-card hand (tucked cards float back up from bottom!)
  appMode = 'hand';
  inspectPhase = 'idle';
  inspectedIndex = -1;
  isBackFace = false;
  tuckPeekProgress = 0;
  focusedIndex = idx;

  springVeil.set(0);
  springDismissX.jump(0);
  springDismissY.jump(0);
  springFlipY.jump(0);

  deckRoot.classList.remove('mode-inspect');
  deckRoot.classList.add('mode-hand');
  updateCaptionAndAura(idx);
  syncTargetsToMode(reduceMotionMQ.matches);

  // Release hero z-index after it clears the fading veil
  setTimeout(() => {
    if (appMode === 'hand') {
      hero.el.classList.remove('is-hero');
    }
  }, 240);

  if (!silent) {
    hapticPulse(10);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ source: 'balatro-portal-deck', type: 'dismiss', index: idx }, '*');
    }
  }
}

function toggleFlip() {
  if (appMode !== 'inspect' || inspectPhase !== 'live') return;
  hapticPulse(8);
  isBackFace = !isBackFace;
  if (reduceMotionMQ.matches) {
    springFlipY.jump(isBackFace ? Math.PI : 0);
  } else {
    springPressScale.velocity += 0.48;
    springFlipY.set(isBackFace ? Math.PI : 0);
    springInnerLagYaw.velocity += (isBackFace ? 1 : -1) * 2.6;
  }
  inspectCueEl.textContent = isBackFace ? 'Balatro 动态卡背 · 轻点回正面 · 下滑回手牌' : '轻点翻面 · 向下轻扫回手牌';
}

// =========================================================================
// Hand Scrub & Long-Press Gesture Controller (iOS-native direct manipulation)
// =========================================================================

let handPtrId = null;
let handDownX = 0;
let handDownY = 0;
let handDownTime = 0;
let isScrubbing = false;
let didShortTapPrompt = false;

// Long-press charge state
let chargingSlot = -1;
let chargeStartTime = 0;
let chargeDuration = LONG_PRESS_MS;
let scrubStillX = 0;
let scrubStillY = 0;
let scrubStillStart = 0;

function startCharge(slot, durationMs = LONG_PRESS_MS) {
  if (slot < 0 || appMode !== 'hand') return;
  if (chargingSlot === slot) return;
  cancelCharge();
  chargingSlot = slot;
  chargeStartTime = performance.now();
  chargeDuration = durationMs;
  cardStates[slot].el.classList.add('is-charging');
}

function cancelCharge() {
  if (chargingSlot >= 0) {
    const st = cardStates[chargingSlot];
    st.el.classList.remove('is-charging');
    st.ringRect.style.strokeDashoffset = `${st.ringPerimeter}`;
    chargingSlot = -1;
  }
}

function hitTestHandSlot(clientX, clientY, generousHorizontal = false) {
  // Check vertical band of hand first
  const minY = layout.handCenterY - layout.handCardH * 0.72 - layout.liftPx;
  const maxY = layout.handCenterY + layout.handCardH * 0.78;
  if (!generousHorizontal && (clientY < minY || clientY > maxY)) {
    return -1;
  }

  // First try exact box hit in visual z-order (focused card on top, then right-to-left)
  if (!generousHorizontal) {
    const order = [...cardStates].sort((a, b) => b.zIndex - a.zIndex);
    for (const st of order) {
      const halfW = (layout.handCardW * st.sScale.value) * 0.52;
      const halfH = (layout.handCardH * st.sScale.value) * 0.54;
      if (
        clientX >= st.sx.value - halfW &&
        clientX <= st.sx.value + halfW &&
        clientY >= st.sy.value - halfH &&
        clientY <= st.sy.value + halfH
      ) {
        return st.index;
      }
    }
    return -1;
  }

  // Continuous horizontal scrubbing across the 4 fanned cards (zero dead zones!)
  let bestSlot = 0;
  let bestDist = Infinity;
  for (let i = 0; i < DECK_CARDS.length; i++) {
    const baseX = getHandPose(i, -1).x;
    const d = Math.abs(clientX - baseX);
    if (d < bestDist) {
      bestDist = d;
      bestSlot = i;
    }
  }
  return bestSlot;
}

function setFocusedHandSlot(slot) {
  if (slot === focusedIndex) return;
  focusedIndex = slot;
  if (slot >= 0) {
    hapticPulse(6);
    updateCaptionAndAura(slot);
  } else {
    cardStates.forEach((st) => st.el.classList.remove('is-focused'));
  }
  syncTargetsToMode(false);
}

tableStage.addEventListener('pointerdown', (e) => {
  if (appMode !== 'hand') return;
  if (e.target.closest('#deck-anchor')) return;
  // Preserve iOS Safari left-edge swipe-back gesture
  if (e.pointerType === 'touch' && e.clientX < 24) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  const hit = hitTestHandSlot(e.clientX, e.clientY, false);
  if (hit < 0) return;

  handPtrId = e.pointerId;
  handDownX = scrubStillX = e.clientX;
  handDownY = scrubStillY = e.clientY;
  handDownTime = scrubStillStart = performance.now();
  isScrubbing = false;

  setFocusedHandSlot(hit);
  startCharge(hit, LONG_PRESS_MS);
  tableStage.setPointerCapture(e.pointerId);
});

tableStage.addEventListener('pointermove', (e) => {
  if (appMode !== 'hand') return;

  if (handPtrId !== null && e.pointerId === handPtrId) {
    const now = performance.now();
    const moveFromDown = Math.hypot(e.clientX - handDownX, e.clientY - handDownY);

    if (!isScrubbing && moveFromDown > 13) {
      isScrubbing = true;
      cancelCharge();
      scrubStillX = e.clientX;
      scrubStillY = e.clientY;
      scrubStillStart = now;
    }

    if (isScrubbing) {
      const nextSlot = hitTestHandSlot(e.clientX, e.clientY, true);
      if (nextSlot !== focusedIndex) {
        cancelCharge();
        setFocusedHandSlot(nextSlot);
        scrubStillX = e.clientX;
        scrubStillY = e.clientY;
        scrubStillStart = now;
      } else {
        // Track whether thumb stopped still on a card during scrub -> allow hold-to-inspect!
        const drift = Math.hypot(e.clientX - scrubStillX, e.clientY - scrubStillY);
        if (drift > 9) {
          cancelCharge();
          scrubStillX = e.clientX;
          scrubStillY = e.clientY;
          scrubStillStart = now;
        }
      }
    }
    return;
  }

  // Fine-pointer desktop hover scrubbing ONLY (never runs phantom hover on touch!)
  if (fineHoverMQ.matches && e.pointerType === 'mouse') {
    const hit = hitTestHandSlot(e.clientX, e.clientY, false);
    if (hit !== focusedIndex) {
      setFocusedHandSlot(hit);
    }
  }
});

function endHandPointer(e, cancelled) {
  if (handPtrId === null || (e && e.pointerId !== handPtrId)) return;
  const elapsed = performance.now() - handDownTime;
  const wasScrub = isScrubbing;
  const slot = focusedIndex;

  handPtrId = null;
  isScrubbing = false;
  cancelCharge();

  if (cancelled || appMode !== 'hand') return;

  // Gentle guidance if user briefly taps a hand card instead of long-pressing
  if (!wasScrub && elapsed < LONG_PRESS_MS && slot >= 0) {
    const st = cardStates[slot];
    if (!reduceMotionMQ.matches) {
      st.sScale.velocity += 1.4; // cute tactile bounce acknowledgment
    }
    if (!hasEverInspected && !didShortTapPrompt) {
      didShortTapPrompt = true;
      showToast('长按任意手牌，放大进入 3D 陀螺仪赏析');
    }
  }
}

tableStage.addEventListener('pointerup', (e) => endHandPointer(e, false));
tableStage.addEventListener('pointercancel', (e) => endHandPointer(e, true));

// Desktop convenience: double-click a card also enters inspect
tableStage.addEventListener('dblclick', (e) => {
  if (appMode !== 'hand' || !fineHoverMQ.matches) return;
  const hit = hitTestHandSlot(e.clientX, e.clientY, false);
  if (hit >= 0) enterInspect(hit);
});

// =========================================================================
// Inspect Mode Gesture Controller (Gyro + Tap to Flip + Swipe Down to Hand)
// =========================================================================

let inspPtrId = null;
let inspStartX = 0;
let inspStartY = 0;
let inspLastY = 0;
let inspLastTime = 0;
let inspStartTime = 0;
let inspVelY = 0;
let inspGesture = null; // null | 'dismiss' | 'tilt'

function isPointInsideInspectCard(clientX, clientY) {
  const halfW = layout.projW * 0.56;
  const halfH = layout.projH * 0.56;
  return (
    clientX >= layout.projCx - halfW &&
    clientX <= layout.projCx + halfW &&
    clientY >= layout.projCy - halfH &&
    clientY <= layout.projCy + halfH
  );
}

mountEl.addEventListener('pointerdown', (e) => {
  if (appMode !== 'inspect' || inspectPhase !== 'live') return;
  if (e.pointerType === 'touch' && e.clientX < 24) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  inspPtrId = e.pointerId;
  inspStartX = e.clientX;
  inspStartY = inspLastY = e.clientY;
  inspStartTime = inspLastTime = performance.now();
  inspVelY = 0;
  inspGesture = null;

  if (!reduceMotionMQ.matches && isPointInsideInspectCard(e.clientX, e.clientY)) {
    springPressScale.set(0.978);
  }
  mountEl.setPointerCapture(e.pointerId);
});

mountEl.addEventListener('pointermove', (e) => {
  if (appMode !== 'inspect' || inspectPhase !== 'live') return;

  if (inspPtrId !== null && e.pointerId === inspPtrId) {
    const now = performance.now();
    const dtMs = Math.max(now - inspLastTime, 4);
    const dx = e.clientX - inspStartX;
    const dy = e.clientY - inspStartY;
    inspVelY = (e.clientY - inspLastY) / dtMs;
    inspLastY = e.clientY;
    inspLastTime = now;

    if (inspGesture === null && Math.hypot(dx, dy) > 12) {
      if (dy > 10 && dy > Math.abs(dx) * 1.02) {
        inspGesture = 'dismiss';
        springPressScale.set(1.0);
      } else {
        inspGesture = 'tilt';
      }
    }

    if (inspGesture === 'dismiss') {
      const pullY = Math.max(0, dy);
      const progress = THREE.MathUtils.clamp(pullY / 210, 0, 1);
      springDismissY.set(pullY);
      springDismissX.set(dx * 0.22);
      // Couple blur veil & bottom tucked cards live to finger pull!
      springVeil.set(1 - progress * 0.85);
      tuckPeekProgress = progress * 0.56;
      syncTargetsToMode(false);
    } else if (inspGesture === 'tilt' && !gyroActive && !reduceMotionMQ.matches) {
      const nx = THREE.MathUtils.clamp(dx / 150, -1, 1);
      const ny = THREE.MathUtils.clamp(dy / 150, -1, 1);
      springTiltY.set(nx * 0.34);
      springTiltX.set(ny * 0.26);
    }
    return;
  }

  // Fine-pointer desktop hover parallax when inspecting without gyro
  if (!gyroActive && fineHoverMQ.matches && !reduceMotionMQ.matches && e.pointerType === 'mouse') {
    const nx = THREE.MathUtils.clamp((e.clientX / Math.max(layout.vw, 1)) * 2 - 1, -1, 1);
    const ny = THREE.MathUtils.clamp((e.clientY / Math.max(layout.vh, 1)) * 2 - 1, -1, 1);
    springTiltY.set(nx * 0.28);
    springTiltX.set(ny * 0.22);
  }
});

function endInspectPointer(e, cancelled) {
  if (inspPtrId === null || (e && e.pointerId !== inspPtrId)) return;
  const dx = e ? e.clientX - inspStartX : 0;
  const dy = e ? e.clientY - inspStartY : 0;
  const dist = Math.hypot(dx, dy);
  const elapsed = performance.now() - inspStartTime;
  const gesture = inspGesture;

  inspPtrId = null;
  inspGesture = null;
  springPressScale.set(1.0);

  if (cancelled || appMode !== 'inspect') {
    springDismissX.set(0);
    springDismissY.set(0);
    springVeil.set(1);
    tuckPeekProgress = 0;
    syncTargetsToMode(false);
    return;
  }

  if (gesture === 'dismiss') {
    const shouldDismiss = dy > 82 || (inspVelY > 0.38 && dy > 28);
    if (shouldDismiss) {
      exitInspect();
    } else {
      // Snap back into inspect center
      springDismissX.set(0);
      springDismissY.set(0);
      springVeil.set(1);
      tuckPeekProgress = 0;
      syncTargetsToMode(false);
    }
    return;
  }

  if (gesture === 'tilt' && !gyroActive) {
    springTiltX.set(0);
    springTiltY.set(0);
    return;
  }

  // Clean tap during inspect: tap card -> 180° flip; tap blurred backdrop -> return to hand
  if (gesture === null && dist < 14 && elapsed < 340) {
    if (isPointInsideInspectCard(e.clientX, e.clientY)) {
      toggleFlip();
    } else {
      exitInspect();
    }
  }
}

mountEl.addEventListener('pointerup', (e) => endInspectPointer(e, false));
mountEl.addEventListener('pointercancel', (e) => endInspectPointer(e, true));
mountEl.addEventListener('pointerleave', () => {
  if (appMode === 'inspect' && !gyroActive && fineHoverMQ.matches && inspPtrId === null) {
    springTiltX.set(0);
    springTiltY.set(0);
  }
});

inspectVeil.addEventListener('click', () => {
  if (appMode === 'inspect' && inspectPhase === 'live') {
    exitInspect();
  }
});

// Keyboard accessibility
window.addEventListener('keydown', (e) => {
  if (appMode === 'inspect') {
    if (e.key === 'Escape' || e.key === 'ArrowDown') {
      e.preventDefault();
      exitInspect();
    } else if (e.key === ' ' || e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFlip();
    }
  } else if (appMode === 'hand') {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setFocusedHandSlot((focusedIndex + 1 + DECK_CARDS.length) % DECK_CARDS.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setFocusedHandSlot((focusedIndex - 1 + DECK_CARDS.length) % DECK_CARDS.length);
    } else if (e.key === 'Enter' || e.key === 'ArrowUp') {
      e.preventDefault();
      enterInspect(focusedIndex >= 0 ? focusedIndex : 0);
    } else if (e.key === 'r' || e.key === 'R') {
      collectAndRedeal();
    }
  }
});

// --- iOS 13+ Gyroscope (Relative Zeroing) ---
let gyroActive = false;
let baseBeta = null;
let baseGamma = null;

function handleDeviceOrientation(e) {
  if (e.beta == null || e.gamma == null || reduceMotionMQ.matches) return;
  if (baseBeta === null || baseGamma === null) {
    baseBeta = e.beta;
    baseGamma = e.gamma;
  }
  const dGamma = THREE.MathUtils.clamp(e.gamma - baseGamma, -26, 26);
  const dBeta = THREE.MathUtils.clamp(e.beta - baseBeta, -26, 26);

  const ry = (dGamma / 26) * 0.42;
  const rx = (dBeta / 26) * 0.34;
  springTiltY.set(ry);
  springTiltX.set(rx);
}

async function enableGyroscope() {
  if (typeof window.DeviceOrientationEvent === 'undefined') {
    showToast('当前设备无陀螺仪，长按进赏析后可拖拽看 3D 视差');
    return;
  }

  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') {
        showToast('未授予动作与方向权限');
        return;
      }
    } catch (_) {
      showToast('iPhone 陀螺仪需在 HTTPS 网址下启用');
      return;
    }
  }

  baseBeta = null;
  baseGamma = null;
  if (!gyroActive) {
    window.addEventListener('deviceorientation', handleDeviceOrientation, true);
    gyroActive = true;
  }
  btnGyro.setAttribute('aria-pressed', 'true');
  btnGyroLabel.textContent = '陀螺仪';
  btnRecenter.hidden = false;
  hapticPulse(12);
  showToast('陀螺仪已连 · 长按手牌放大晃动看细节');
}

function recenterGyro() {
  baseBeta = null;
  baseGamma = null;
  springTiltX.set(0);
  springTiltY.set(0);
  hapticPulse(6);
  showToast('已校准当前握持中心');
}

btnGyro.addEventListener('click', (e) => {
  e.stopPropagation();
  if (gyroActive) {
    window.removeEventListener('deviceorientation', handleDeviceOrientation, true);
    gyroActive = false;
    btnGyro.setAttribute('aria-pressed', 'false');
    btnGyroLabel.textContent = '开启陀螺仪';
    btnRecenter.hidden = true;
    springTiltX.set(0);
    springTiltY.set(0);
    showToast('已关闭陀螺仪');
  } else {
    enableGyroscope();
  }
});

btnRecenter.addEventListener('click', (e) => {
  e.stopPropagation();
  recenterGyro();
});

// External iframe, WKWebView & QA bridge
window.__setGyro = (rxDeg, ryDeg) => {
  gyroActive = true;
  springTiltX.set(THREE.MathUtils.degToRad(THREE.MathUtils.clamp(rxDeg, -26, 26)));
  springTiltY.set(THREE.MathUtils.degToRad(THREE.MathUtils.clamp(ryDeg, -26, 26)));
};

window.__deckApi = {
  deal: () => collectAndRedeal(),
  focus: (i) => setFocusedHandSlot(i),
  inspect: (i) => enterInspect(i),
  flip: () => toggleFlip(),
  dismiss: () => exitInspect(),
  recenter: () => recenterGyro(),
  getState: () => ({
    appMode,
    inspectPhase,
    focusedIndex,
    inspectedIndex,
    isBackFace,
    gyroActive,
  }),
};

window.addEventListener('message', (ev) => {
  const msg = ev.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'deal') collectAndRedeal();
  else if (msg.type === 'focus' && typeof msg.index === 'number') setFocusedHandSlot(msg.index);
  else if (msg.type === 'inspect' && typeof msg.index === 'number') enterInspect(msg.index);
  else if (msg.type === 'flip') toggleFlip();
  else if (msg.type === 'dismiss') exitInspect();
  else if (msg.type === 'recenter') recenterGyro();
});

// --- Preload 3D Models, Capture Exact Snapshots & Trigger Opening Card Deal ---
syncTargetsToMode(true);

Promise.allSettled([
  prepareModel('assets/models/ho-oh.glb'),
  prepareModel('assets/models/Parrot.glb'),
]).then(() => {
  loadingBadge.hidden = true;
  updateResponsiveFraming();
  syncTargetsToMode(true);
  captureAllCardSnapshots();
  // Brief beat showing the face-down deck, then deal 4 cards into the fanned hand!
  setTimeout(() => {
    dealHandFromDeck();
  }, 260);
});

// --- Unified 60 FPS Animation Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const now = performance.now();

  // 1. Update Long-Press Charge & Hold-While-Scrubbing
  if (appMode === 'hand' && handPtrId !== null) {
    if (isScrubbing && chargingSlot < 0 && focusedIndex >= 0 && now - scrubStillStart > 140) {
      startCharge(focusedIndex, SCRUB_HOLD_MS);
    }
    if (chargingSlot >= 0) {
      const chargeProg = THREE.MathUtils.clamp((now - chargeStartTime) / chargeDuration, 0, 1);
      const st = cardStates[chargingSlot];
      st.ringRect.style.strokeDashoffset = `${st.ringPerimeter * (1 - chargeProg)}`;
      if (chargeProg >= 1) {
        const target = chargingSlot;
        handPtrId = null;
        isScrubbing = false;
        enterInspect(target);
      }
    }
  }

  // 2. Step Veil Blur Opacity
  const veilVal = THREE.MathUtils.clamp(springVeil.step(dt), 0, 1);
  inspectVeil.style.opacity = veilVal.toFixed(4);

  // 3. Step All 4 Dealer Card Physics & Arc Flights
  for (let i = 0; i < cardStates.length; i++) {
    const st = cardStates[i];
    let x, y, rot, scale, flipY;

    if (st.flight) {
      st.flight.elapsed += dt;
      if (st.flight.elapsed < st.flight.delay) {
        x = st.flight.x0;
        y = st.flight.y0;
        rot = st.flight.rot0;
        scale = st.flight.scale0;
        flipY = st.flight.flip0;
      } else {
        const p = st.flight.prog.step(dt);
        const clamped = THREE.MathUtils.clamp(p, 0, 1.08);
        const u = 1 - clamped;
        // Quadratic Bezier arc path (faithful to @beui/card-dealer arc())
        x = u * u * st.flight.x0 + 2 * u * clamped * st.flight.cx + clamped * clamped * st.flight.x1;
        y = u * u * st.flight.y0 + 2 * u * clamped * st.flight.cy + clamped * clamped * st.flight.y1;
        rot = THREE.MathUtils.lerp(st.flight.rot0, st.flight.rot1, clamped);
        scale = THREE.MathUtils.lerp(st.flight.scale0, st.flight.scale1, clamped);
        flipY = THREE.MathUtils.lerp(st.flight.flip0, st.flight.flip1, THREE.MathUtils.clamp(p, 0, 1));

        st.sx.jump(x);
        st.sy.jump(y);
        st.sRot.jump(rot);
        st.sScale.jump(scale);
        st.sFlipY.jump(flipY);

        if (Math.abs(1 - p) < 0.002 && Math.abs(st.flight.prog.velocity) < 0.02) {
          st.sx.jump(st.flight.x1);
          st.sy.jump(st.flight.y1);
          st.sRot.jump(st.flight.rot1);
          st.sScale.jump(st.flight.scale1);
          st.sFlipY.jump(st.flight.flip1);
          st.flight = null;
        }
      }
    } else {
      x = st.sx.step(dt);
      y = st.sy.step(dt);
      rot = st.sRot.step(dt);
      scale = st.sScale.step(dt);
      flipY = st.sFlipY.step(dt);

      // Subtle Disney Anticipation compression while holding a card to inspect
      if (chargingSlot === i && appMode === 'hand' && !reduceMotionMQ.matches) {
        const chargeProg = THREE.MathUtils.clamp((now - chargeStartTime) / chargeDuration, 0, 1);
        scale *= 1 - Math.sin(chargeProg * Math.PI * 0.65) * 0.045;
      }
    }

    const op = THREE.MathUtils.clamp(st.sOpacity.step(dt), 0, 1);
    st.el.style.zIndex = String(st.zIndex);
    st.el.style.opacity = op.toFixed(4);
    st.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    st.innerEl.style.transform = `rotateY(${flipY.toFixed(2)}deg)`;
  }

  // 4. Live Three.js 3-Pass Stencil Portal Render (active during Inspect Mode!)
  if (appMode === 'inspect') {
    if (activeModelEntry && activeModelEntry.mixer) {
      activeModelEntry.mixer.update(dt);
    } else if (activeModelEntry && !reduceMotionMQ.matches) {
      activeModelEntry.pivot.position.y = Math.sin(elapsed * 1.9) * 0.05;
    }

    const rx = reduceMotionMQ.matches ? 0 : springTiltX.step(dt);
    const ry = reduceMotionMQ.matches ? 0 : springTiltY.step(dt);
    const flipY = springFlipY.step(dt);
    const dragPxX = springDismissX.step(dt);
    const dragPxY = springDismissY.step(dt);
    const pressScale = springPressScale.step(dt);
    const innerLagYaw = springInnerLagYaw.step(dt);
    const innerLagX = springInnerLagX.step(dt);

    // Convert dragged screen pixels into exact Three.js world units at z = 0
    const worldPerPx = CARD_H / Math.max(layout.projH, 1);
    const worldDragX = dragPxX * worldPerPx;
    const worldDragY = -dragPxY * worldPerPx;
    const pullProg = THREE.MathUtils.clamp(Math.max(0, dragPxY) / 220, 0, 1);
    const dismissScale = THREE.MathUtils.lerp(1.0, 0.80, pullProg);

    cardGroup.position.set(worldDragX, cardBaseY + worldDragY, -pullProg * 0.35);
    cardGroup.scale.setScalar(pressScale * dismissScale);
    cardGroup.rotation.set(
      rx + pullProg * 0.22,
      ry + flipY,
      THREE.MathUtils.clamp(-dragPxX * 0.0005, -0.14, 0.14)
    );

    if (activeModelEntry) {
      const cardDef = DECK_CARDS[current3DIndex];
      modelHolder.position.x = innerLagX;
      modelHolder.rotation.y = THREE.MathUtils.degToRad(cardDef.modelYawDeg) + innerLagYaw * 0.18;
    }

    // Off-axis camera parallax so tilting the iPhone peeks deeper around the 3D creature
    camera.position.x = ry * 0.82;
    camera.position.y = -rx * 0.68;
    camera.position.z = baseCamZ;
    camera.lookAt(0, 0, 0);

    glareUniforms.u_tilt.value.set(ry, rx);
    domeUniforms.u_time.value = elapsed;
    cardBackUniforms.u_time.value = elapsed;

    const pos = sparkGeo.attributes.position;
    for (let i = 0; i < sparkCount; i++) {
      let z = pos.getZ(i) + dt * 0.24;
      if (z > -0.12) z = -2.25;
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;

    render3PassFrame();
  }
}

animate();
