import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// --- DOM refs ---
const mountEl = document.getElementById('three-mount');
const portalRoot = document.getElementById('portal-root');
const loadingPill = document.getElementById('loading-pill');
const statusReadout = document.getElementById('status-readout');
const toastEl = document.getElementById('toast');
const schematicCallout = document.getElementById('schematic-callout');

const btnSchematic = document.getElementById('btn-schematic');
const btnFlip = document.getElementById('btn-flip');
const btnCollapse = document.getElementById('btn-collapse');
const modeFinalBtn = document.getElementById('mode-final');
const modeXrayBtn = document.getElementById('mode-xray');
const modelHoohBtn = document.getElementById('model-hooh');
const modelParrotBtn = document.getElementById('model-parrot');
const domeRainbowBtn = document.getElementById('dome-rainbow');
const domeBalatroBtn = document.getElementById('dome-balatro');
const uploadGlbInput = document.getElementById('upload-glb');
const btnResetCam = document.getElementById('btn-reset-cam');
const btnToggleSchematicFoot = document.getElementById('btn-toggle-schematic-foot');

const chkUi = document.getElementById('chk-ui');
const chkSparks = document.getElementById('chk-sparks');
const chkAutorot = document.getElementById('chk-autorot');
const chkRays = document.getElementById('chk-rays');

const slDepth = document.getElementById('sl-depth');
const slScale = document.getElementById('sl-scale');
const slYaw = document.getElementById('sl-yaw');
const slSpeed = document.getElementById('sl-speed');

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

// --- Card Geometry Constants (59:86 classic TCG ratio) ---
const CARD_W = 2.36;
const CARD_H = 3.44;
const CARD_R = 0.14;
const CARD_THICK = 0.032;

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

// --- Renderer with Stencil Buffer enabled (core of 3-pass Portal Window) ---
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  stencil: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false; // Crucial for 3-pass stencil portal + clearDepth()
mountEl.appendChild(renderer.domElement);

// --- Camera & OrbitControls ---
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(1.35, 0.45, 5.65);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.2;
controls.maxDistance = 14.0;
controls.target.set(0.35, 0, 0);

// --- 3 Separate Scenes for clean zero-artifact Stencil Portal Rendering ---
// Pass 1: outerScene (studio floor, shadows, card chassis, card back, front portal stencil mask)
// Pass 2: portalScene (3D Ho-Oh, glowing hemispherical dome, sparks, internal spotlights — clipped by stencil == 1)
// Pass 3: overlayScene (front glass 2D card UI + holo foil border, plus schematic ray lines)
const outerScene = new THREE.Scene();
outerScene.background = new THREE.Color(0x0b0e15);
outerScene.fog = new THREE.FogExp2(0x0b0e15, 0.045);

const portalScene = new THREE.Scene();
const overlayScene = new THREE.Scene();

// --- Outer Studio Lighting & Shadow-Receiving Tabletop ---
const outerAmbient = new THREE.AmbientLight(0xdbe7ff, 0.65);
outerScene.add(outerAmbient);

const outerKey = new THREE.DirectionalLight(0xfff4e0, 1.8);
outerKey.position.set(4.5, 7.5, 5.5);
outerKey.castShadow = true;
outerKey.shadow.mapSize.set(1024, 1024);
outerKey.shadow.camera.near = 1;
outerKey.shadow.camera.far = 20;
outerKey.shadow.camera.left = -4;
outerKey.shadow.camera.right = 4;
outerKey.shadow.camera.top = 4;
outerKey.shadow.camera.bottom = -4;
outerKey.shadow.bias = -0.0005;
outerScene.add(outerKey);

const outerRim = new THREE.DirectionalLight(0x4ea8ff, 0.75);
outerRim.position.set(-5, 3, -4);
outerScene.add(outerRim);

// Subtle studio floor catching the thin card's shadow (just like video frame #008!)
const floorGeo = new THREE.PlaneGeometry(36, 36);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x131722,
  roughness: 0.86,
  metalness: 0.1,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = -2.15;
floorMesh.receiveShadow = true;
outerScene.add(floorMesh);

// Subtle technical floor grid for spatial orientation
const gridHelper = new THREE.GridHelper(18, 24, 0x2d3a54, 0x1a2233);
gridHelper.position.y = -2.14;
outerScene.add(gridHelper);

// --- Card Root Transform (shared across all 3 passes!) ---
const cardGroup = new THREE.Group();
outerScene.add(cardGroup);

const portalRootGroup = new THREE.Group();
portalScene.add(portalRootGroup);

const overlayRootGroup = new THREE.Group();
overlayScene.add(overlayRootGroup);

// --- 1. Card Thin Metallic Edge Chassis (casts real shadow!) ---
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
  color: 0xdca452,
  roughness: 0.28,
  metalness: 0.85,
});
const cardEdgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
cardEdgeMesh.castShadow = true;
cardGroup.add(cardEdgeMesh);

// Invisible shadow-caster thin core so the card casts a solid rectangular shadow onto the table
const shadowPlateGeo = createNormalizedRoundedRectGeo(CARD_W - 0.02, CARD_H - 0.02, CARD_R);
const shadowPlateMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const shadowPlate = new THREE.Mesh(shadowPlateGeo, shadowPlateMat);
shadowPlate.castShadow = true;
cardGroup.add(shadowPlate);

// --- 2. Live Animated Balatro Classic Card Back (Back Side of Card!) ---
const cardBackUniforms = {
  u_time: { value: 0 },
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
      float ang = atan(uv.y, uv.x) + speed - 20.0 * (0.42 * uv_len + 0.58);
      uv = vec2(uv_len * cos(ang), uv_len * sin(ang)) * 30.0;
      float wt = u_time * 5.8;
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

      vec2 artUv = vec2(cardP.x * 0.38, cardP.y * 0.40);
      vec2 wUv = balatroWarp(artUv);
      vec2 wOrig = balatroWarp(vec2(0.0));
      vec2 wDelta = wUv - wOrig;

      float wDist = length(wDelta) / 11.4;
      float logR = log(max(rDisk, 0.06));
      float armReach = 0.22 * sin(theta * 2.0 - (logR * 3.4 - u_time * 0.28))
                     + 0.14 * cos(theta * 3.0 + (logR * 2.3 + u_time * 0.2));
      float organicR = mix(rDisk, wDist, 0.36) + armReach * 0.38;
      float throat = smoothstep(0.22, 0.68, organicR);

      float spiralR = log(max(rDisk + 0.06, 0.06)) * 2.15 + rDisk * 3.15;
      float cornerF = smoothstep(0.28, 0.95, rDisk);
      float warpA = (wUv.x * 0.16 - wUv.y * 0.14) * (0.18 + 1.45 * cornerF);
      float basePhase = spiralR * 5.3 - theta * 2.0 + u_time * 0.55;
      float s1 = pow(0.5 + 0.5 * cos(basePhase + warpA), 2.7);
      float s2 = pow(0.5 + 0.5 * cos(basePhase * 2.0 + warpA * 0.8), 4.8);
      float body = clamp(s1 * 0.95 * pow(throat, 0.8), 0.0, 1.0);
      float ridge = clamp((s1 * s1 * 0.65 + s2 * 0.68) * pow(throat, 1.08), 0.0, 1.0);

      vec3 c3 = vec3(0.055, 0.008, 0.004) * smoothstep(0.0, 0.42, throat);
      vec3 c1 = vec3(0.72, 0.29, 0.08);
      vec3 c2 = vec3(1.0, 0.77, 0.34);
      vec3 artCol = mix(c3, c1, smoothstep(0.09, 0.70, body));
      artCol = mix(artCol, c2, smoothstep(0.34, 0.88, ridge));
      artCol += vec3(1.0, 0.95, 0.84) * max(ridge * 3.4 - 2.35, 0.0) * 0.95;
      artCol *= smoothstep(0.0, 0.22, throat);

      // Mottled warm bronze classic border
      float bW = CARD_ASPECT * 0.048;
      float innerSdf = sdRoundedBox(localPos, halfSize - vec2(bW), 0.01);
      float f = CARD_ASPECT * 0.024;
      float bMask = smoothstep(-f * 0.4, f * 0.95, innerSdf);
      float innerShad = exp(-pow((innerSdf + f * 0.65) / (f * 1.35), 2.0));
      artCol *= 1.0 - innerShad * 0.52;

      float mottle = valueNoise(v_uv * vec2(18.0, 26.0)) * 0.65 + valueNoise(v_uv * vec2(38.0, 54.0)) * 0.35;
      vec3 borderCol = mix(vec3(0.58, 0.32, 0.14), vec3(0.86, 0.54, 0.28), mottle);
      vec3 col = mix(artCol, borderCol, bMask);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const cardBackGeo = createNormalizedRoundedRectGeo(CARD_W - 0.04, CARD_H - 0.04, CARD_R - 0.02);
const cardBackMesh = new THREE.Mesh(cardBackGeo, cardBackMat);
cardBackMesh.rotation.y = Math.PI;
cardBackMesh.position.z = -CARD_THICK / 2 - 0.001;
cardGroup.add(cardBackMesh);

// --- 3. Front Stencil Portal Window (Writes stencil = 1 ONLY on front face!) ---
const portalWindowGeo = createNormalizedRoundedRectGeo(CARD_W - 0.06, CARD_H - 0.06, CARD_R - 0.03);
const portalMaskMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: false,
  side: THREE.FrontSide,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.AlwaysStencilFunc,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.KeepStencilOp,
  stencilZPass: THREE.ReplaceStencilOp,
});
const portalMaskMesh = new THREE.Mesh(portalWindowGeo, portalMaskMat);
portalMaskMesh.position.z = CARD_THICK / 2 + 0.001;
portalMaskMesh.renderOrder = 1;
cardGroup.add(portalMaskMesh);

// --- 4. Portal Inner World (Inside portalScene, synced to cardGroup!) ---
// Internal lighting for the 3D model inside the hemispherical bowl (matching video frame #103)
const innerAmbient = new THREE.AmbientLight(0xffeedd, 0.85);
portalRootGroup.add(innerAmbient);

const innerSpot = new THREE.SpotLight(0xfff1c8, 12.0, 12, Math.PI * 0.42, 0.6, 1.2);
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

// --- Hemispherical Swirl Dome (Video's "小空间半圆" Bowl, frames #100–#103) ---
const domeUniforms = {
  u_time: { value: 0 },
  u_mode: { value: 0.0 }, // 0 = Rainbow Phoenix Vortex (Video match), 1 = Balatro Red/Blue Swirl
  u_speed: { value: 1.0 },
  u_alpha: { value: 1.0 },
};

const domeMat = new THREE.ShaderMaterial({
  uniforms: domeUniforms,
  side: THREE.BackSide,
  transparent: true,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
  vertexShader: `
    varying vec3 v_localPos;
    varying vec2 v_uv;
    void main() {
      v_localPos = position;
      v_uv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec3 v_localPos;
    varying vec2 v_uv;
    uniform float u_time;
    uniform float u_mode;
    uniform float u_speed;
    uniform float u_alpha;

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

    void main() {
      vec3 n = normalize(v_localPos);
      // SphereGeometry pole is along +Y in local space (rotated to -Z in world space), so n.xz is the centered polar disc!
      float r = length(n.xz);
      float ang = atan(n.z, n.x);
      float t = u_time * u_speed;

      vec3 col;
      if (u_mode < 0.5) {
        // Video-faithful Rainbow Phoenix Vortex + Golden Swirl + Voronoi Star Streaks centered behind Ho-Oh
        float spiral1 = sin(r * 14.0 - ang * 3.0 - t * 1.4);
        float spiral2 = sin(r * 24.0 - ang * 5.0 - t * 2.1 + 1.5);
        float rays = pow(0.5 + 0.5 * sin(ang * 24.0 + sin(r * 9.0 - t * 1.8) * 1.5), 4.0);

        float hue = fract(ang / 6.28318 + r * 0.55 - t * 0.08);
        vec3 prism = hsv2rgb(vec3(hue, 0.76, 0.96));
        vec3 deepSpace = vec3(0.06, 0.09, 0.22);
        vec3 goldBand = vec3(1.0, 0.84, 0.36);

        col = mix(deepSpace, prism * 0.78, smoothstep(-0.35, 0.82, spiral1));
        col = mix(col, goldBand, pow(max(spiral1 * 0.5 + 0.5, 0.0), 3.0) * 0.78);
        col += vec3(1.0, 0.96, 0.85) * pow(max(spiral2 * 0.5 + 0.5, 0.0), 6.0) * 0.55;
        col += mix(prism, vec3(1.0), 0.68) * rays * (0.30 + 0.55 * r);

        // Starry radial light streaks bursting out from the center pole (matching video frames #001 & #101!)
        vec2 starGrid = vec2(ang * 14.0, log(max(r, 0.06)) * 6.5 - t * 0.95);
        vec2 cell = floor(starGrid);
        vec2 f = fract(starGrid) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.65) {
          float streak = exp(-dot(f * vec2(4.6, 1.15), f * vec2(4.6, 1.15)) * 16.0);
          col += vec3(1.0, 0.97, 0.88) * streak * 1.25;
        }
        // Bright warm solar halo dead-center behind Ho-Oh
        col += vec3(1.0, 0.92, 0.72) * exp(-r * 3.4) * 0.75;
      } else {
        // Balatro Exact Red/Blue Swirl centered on the inner hemispherical dome!
        vec2 uv = n.xz * 0.44;
        float uv_len = length(uv);
        float a = atan(uv.y, uv.x) - t * 0.45 + 302.2 - 20.0 * (0.28 * uv_len + 0.72);
        uv = vec2(uv_len * cos(a), uv_len * sin(a)) * 30.0;
        vec2 uv2 = vec2(uv.x + uv.y);
        float wt = t * 6.5;
        for (int i = 0; i < 5; i++) {
          uv2 += sin(max(uv.x, uv.y)) + uv;
          uv += 0.5 * vec2(cos(5.1123314 + 0.353 * uv2.y + wt * 0.131121), sin(uv2.x - 0.113 * wt));
          uv -= cos(uv.x + uv.y) - sin(uv.x * 0.711 - uv.y);
        }
        float contrast_mod = 0.25 * 3.5 + 0.5 * 0.28 + 1.2;
        float paint_res = min(2.0, max(0.0, length(uv) * 0.035 * contrast_mod));
        float c1p = max(0.0, 1.0 - contrast_mod * abs(1.0 - paint_res));
        float c2p = max(0.0, 1.0 - contrast_mod * abs(paint_res));
        float c3p = 1.0 - min(1.0, c1p + c2p);
        float light = 0.2 * max(c1p * 5.0 - 4.0, 0.0) + 0.4 * max(c2p * 5.0 - 4.0, 0.0);
        vec3 c1 = vec3(0.871, 0.267, 0.231);
        vec3 c2 = vec3(0.0, 0.42, 0.706);
        vec3 c3 = vec3(0.086, 0.137, 0.145);
        col = (0.3 / 3.5) * c1 + (1.0 - 0.3 / 3.5) * (c1 * c1p + c2 * c2p + c3 * c3p) + light;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), u_alpha);
    }
  `,
});

// Hemisphere bowl opening toward +Z (wrapping behind the card!)
const domeGeo = new THREE.SphereGeometry(2.65, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58);
const domeMesh = new THREE.Mesh(domeGeo, domeMat);
domeMesh.rotation.x = -Math.PI / 2; // Open rim faces +Z (the card window), deep pole at -Z!
domeMesh.position.z = 0.02;
portalRootGroup.add(domeMesh);

// Schematic wireframe cage for the bowl (only shown in Cutaway Schematic Mode!)
const domeWireGeo = new THREE.SphereGeometry(2.67, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
const domeWireMat = new THREE.MeshBasicMaterial({
  color: 0xf5b938,
  wireframe: true,
  transparent: true,
  opacity: 0.28,
});
const domeWireMesh = new THREE.Mesh(domeWireGeo, domeWireMat);
domeWireMesh.rotation.x = -Math.PI / 2;
domeWireMesh.position.z = 0.02;
domeWireMesh.visible = false;
overlayRootGroup.add(domeWireMesh);

// --- Floating 3D Depth Sparkles inside the Portal Bowl ---
const sparkCount = 130;
const sparkPos = new Float32Array(sparkCount * 3);
const sparkBaseZ = new Float32Array(sparkCount);
for (let i = 0; i < sparkCount; i++) {
  const rad = 0.35 + Math.random() * 1.9;
  const a = Math.random() * Math.PI * 2;
  const z = -0.18 - Math.random() * 2.1;
  sparkPos[i * 3] = Math.cos(a) * rad * 0.72;
  sparkPos[i * 3 + 1] = Math.sin(a) * rad;
  sparkPos[i * 3 + 2] = z;
  sparkBaseZ[i] = z;
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({
  color: 0xffe89e,
  size: 0.055,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
});
const sparksMesh = new THREE.Points(sparkGeo, sparkMat);
portalRootGroup.add(sparksMesh);

// --- 5. Front Glass 2D Card UI Overlay (Video's white-transparent card UI + holo rim!) ---
function createCardFrontUITexture() {
  const w = 1024;
  const h = Math.round(1024 * (86 / 59));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Outer prismatic holographic border frame
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#f7d674');
  grad.addColorStop(0.25, '#f26a63');
  grad.addColorStop(0.5, '#68d5ff');
  grad.addColorStop(0.75, '#f9d46a');
  grad.addColorStop(1, '#c978ff');

  ctx.strokeStyle = grad;
  ctx.lineWidth = 34;
  ctx.strokeRect(17, 17, w - 34, h - 34);

  // Inner crisp metallic gold hairline
  ctx.strokeStyle = 'rgba(255, 240, 195, 0.82)';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, w - 80, h - 80);

  // Top Header (BASIC · Ho-Oh ex · HP 150)
  ctx.save();
  ctx.fillStyle = 'rgba(20, 24, 34, 0.65)';
  ctx.beginPath();
  ctx.roundRect(66, 66, 126, 40, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd666';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#ffe599';
  ctx.font = '700 22px "Chakra Petch", sans-serif';
  ctx.fillText('PORTAL', 84, 94);

  // Card Title with crisp outline so it reads over bright portal sky
  ctx.font = '700 56px "Chakra Petch", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(14, 10, 20, 0.85)';
  ctx.strokeText('Ho-Oh', 214, 106);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Ho-Oh', 214, 106);

  ctx.font = 'italic 700 54px "Chakra Petch", sans-serif';
  ctx.strokeText('ex', 392, 106);
  ctx.fillStyle = '#ffd54f';
  ctx.fillText('ex', 392, 106);

  // HP 150 + Fire Emblem
  ctx.font = '700 28px "Chakra Petch", sans-serif';
  ctx.strokeText('HP', 715, 102);
  ctx.fillStyle = '#ffdf85';
  ctx.fillText('HP', 715, 102);

  ctx.font = '700 56px "Chakra Petch", sans-serif';
  ctx.strokeText('150', 762, 106);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('150', 762, 106);

  const orb = ctx.createRadialGradient(918, 86, 4, 918, 86, 30);
  orb.addColorStop(0, '#fff3b0');
  orb.addColorStop(0.55, '#ff5938');
  orb.addColorStop(1, '#7a1010');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(918, 86, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff0c2';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Lower translucent skill text block (leaving center 100% clear for 3D Ho-Oh!)
  ctx.save();
  const skillBg = ctx.createLinearGradient(0, h - 410, 0, h - 180);
  skillBg.addColorStop(0, 'rgba(12, 14, 24, 0.0)');
  skillBg.addColorStop(0.35, 'rgba(12, 14, 24, 0.56)');
  skillBg.addColorStop(1, 'rgba(12, 14, 24, 0.72)');
  ctx.fillStyle = skillBg;
  ctx.beginPath();
  ctx.roundRect(56, h - 410, w - 112, 220, 18);
  ctx.fill();

  ctx.font = '700 42px "Chakra Petch", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(10, 10, 16, 0.85)';
  ctx.strokeText('Phoenix Turbo', 248, h - 315);
  ctx.fillStyle = '#fff5d6';
  ctx.fillText('Phoenix Turbo', 248, h - 315);

  ctx.strokeText('80', 845, h - 315);
  ctx.fillStyle = '#ffd54f';
  ctx.fillText('80', 845, h - 315);

  // Energy pips
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(104 + i * 44, h - 330, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b1e28';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.font = '500 25px "Chakra Petch", sans-serif';
  ctx.fillStyle = 'rgba(244, 247, 252, 0.92)';
  ctx.fillText('3D Stencil Portal Window · Real-time Parallax Depth', 86, h - 256);
  ctx.fillStyle = 'rgba(205, 220, 242, 0.82)';
  ctx.fillText('Flip 180° to inspect live Balatro procedural card back.', 86, h - 216);

  // Bottom golden EX rule footer bar
  const ruleGrad = ctx.createLinearGradient(68, 0, w - 68, 0);
  ruleGrad.addColorStop(0, '#c88c34');
  ruleGrad.addColorStop(0.5, '#f6d26a');
  ruleGrad.addColorStop(1, '#c88c34');
  ctx.fillStyle = ruleGrad;
  ctx.beginPath();
  ctx.roundRect(68, h - 146, w - 136, 68, 12);
  ctx.fill();

  ctx.fillStyle = '#15120d';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('STENCIL PORTAL  ·  RAY TELEPORT EQUIVALENT', 142, h - 104);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const frontUiTex = createCardFrontUITexture();
const frontUiMat = new THREE.MeshBasicMaterial({
  map: frontUiTex,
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

// --- 6. Optical Sightline Frustum Helper (visualizes Portal Window pyramid & rays in Schematic Mode!) ---
const rayLinesGeo = new THREE.BufferGeometry();
// 4 rays from portal window corners backward into the dome + 4 front window highlight edges + 4 back depth plane edges = 12 segments
const rayPositions = new Float32Array(12 * 2 * 3);
rayLinesGeo.setAttribute('position', new THREE.BufferAttribute(rayPositions, 3));
const rayLinesMat = new THREE.LineBasicMaterial({
  color: 0x45e0ff,
  transparent: true,
  opacity: 0.88,
});
const rayLines = new THREE.LineSegments(rayLinesGeo, rayLinesMat);
rayLines.frustumCulled = false;
rayLines.visible = false;
overlayScene.add(rayLines);

// --- 7. 3D Model Loading (Local GitHub GLB: ho-oh.glb & Parrot.glb + Custom Upload!) ---
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
gltfLoader.setDRACOLoader(dracoLoader);

const modelHolder = new THREE.Group();
modelHolder.position.set(0, -0.05, -1.05);
portalRootGroup.add(modelHolder);

let currentModelObj = null;
let mixer = null;
const portalStencilMaterials = [domeMat, sparkMat];

function applyStencilToMaterial(mat, clipEnabled) {
  mat.stencilWrite = true;
  mat.stencilRef = 1;
  mat.stencilFunc = clipEnabled ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc;
  mat.stencilFail = THREE.KeepStencilOp;
  mat.stencilZFail = THREE.KeepStencilOp;
  mat.stencilZPass = THREE.KeepStencilOp;
  mat.needsUpdate = true;
}

const state = {
  schematic: false,
  modelId: 'hooh',
  domeMode: 'rainbow',
  depth: -1.05,
  scale: 1.25,
  yawDeg: 26,
  speed: 1.0,
  autoRotate: false,
  showRays: false,
};

function setStencilClipAll(clipEnabled) {
  for (const m of portalStencilMaterials) {
    applyStencilToMaterial(m, clipEnabled);
  }
  if (currentModelObj) {
    currentModelObj.traverse((node) => {
      if (node.isMesh && node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mats) applyStencilToMaterial(m, clipEnabled);
      }
    });
  }
}

function mountLoadedModel(gltf, label) {
  if (currentModelObj) {
    modelHolder.remove(currentModelObj);
    currentModelObj = null;
  }
  mixer = null;

  const root = gltf.scene;
  // Normalize bounding box to fit heroically inside the 59:86 portal window
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const targetSpan = 2.05;
  const s = targetSpan / maxDim;

  const pivot = new THREE.Group();
  root.position.set(-center.x * s, -center.y * s, -center.z * s);
  root.scale.setScalar(s);
  pivot.add(root);

  // Configure stencil & crisp PBR response on all child meshes
  pivot.traverse((node) => {
    if (node.isMesh && node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        applyStencilToMaterial(m, !state.schematic);
        if ('roughness' in m && m.roughness > 0.85) m.roughness = 0.55;
      }
    }
  });

  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(gltf.animations[0]).play();
  }

  currentModelObj = pivot;
  modelHolder.add(pivot);
  syncModelTransform();
  loadingPill.hidden = true;
  showToast(`已载入 3D 模型：${label}`);
}

function loadModelFromUrl(url, label, fallbackUrl) {
  loadingPill.textContent = `正在加载 ${label}...`;
  loadingPill.hidden = false;
  gltfLoader.load(
    url,
    (gltf) => mountLoadedModel(gltf, label),
    undefined,
    (err) => {
      console.warn('Model load failed:', url, err);
      if (fallbackUrl) {
        showToast(`${label} 加载受限，已自动回退到振翅飞鸟模型`);
        loadModelFromUrl(fallbackUrl, '振翅飞鸟 (Parrot.glb)', null);
      } else {
        loadingPill.textContent = '3D 模型加载失败，请检查网络或拖入本地 .glb';
      }
    }
  );
}

function syncModelTransform() {
  modelHolder.position.z = state.depth;
  modelHolder.scale.setScalar(state.scale);
  modelHolder.rotation.y = THREE.MathUtils.degToRad(state.yawDeg);
}

// --- Schematic Cutaway Mode Toggle ---
function setSchematicMode(enabled) {
  state.schematic = enabled;
  setStencilClipAll(!enabled);

  // In schematic mode: make hemispherical bowl semi-transparent + show golden wireframe + sightline rays!
  domeUniforms.u_alpha.value = enabled ? 0.42 : 1.0;
  domeWireMesh.visible = enabled;
  chkRays.checked = enabled;
  state.showRays = enabled;
  rayLines.visible = enabled;
  document.getElementById('badge-rays').textContent = enabled ? '开' : '关';

  btnSchematic.setAttribute('aria-pressed', String(enabled));
  btnSchematic.textContent = enabled ? '原理剖面示意图: 开' : '原理剖面示意图: 关';
  modeFinalBtn.setAttribute('aria-pressed', String(!enabled));
  modeXrayBtn.setAttribute('aria-pressed', String(enabled));

  schematicCallout.innerHTML = enabled
    ? '<strong>当前：剖面透视示意图</strong> — 解除模板遮罩后，可以直观看到卡片背后扣着的<strong>半圆发光漩涡穹顶</strong>、悬浮在其中的<strong>真实 3D 模型</strong>，以及蓝色光学视线如何穿过卡片正面窗口投射出立体视差！'
    : '<strong>当前：成片模式</strong> — 视线仅通过卡牌正面窗口看到内部 3D 空间。点下方<strong>「侧面 85°」</strong>可验证侧面薄如纸片、绝不穿模；点<strong>「剖面示意图」</strong>可立刻透视背后的真实 3D 模型与半圆漩涡穹顶！';
}

// --- Smooth Camera Viewpoint Presets ---
let camAnim = null;
const VIEW_PRESETS = {
  hero: { pos: [1.35, 0.35, 5.45], target: [0.35, 0, 0], schematic: false },
  edge: { pos: [5.25, 0.25, 0.48], target: [0.15, 0, 0], schematic: false },
  back: { pos: [-0.95, 0.25, -5.55], target: [-0.30, 0, 0], schematic: false },
  cutaway: { pos: [4.85, 2.35, 2.65], target: [0.35, -0.1, -0.75], schematic: true },
};

function animateCameraTo(viewKey) {
  const v = VIEW_PRESETS[viewKey];
  if (!v) return;
  if (typeof v.schematic === 'boolean') setSchematicMode(v.schematic);

  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...v.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...v.target),
    t: 0,
    dur: 0.65,
  };

  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.view === viewKey);
  });
}

// --- UI Bindings ---
function syncSlider(input, outId, fmt) {
  input.style.setProperty('--attr-min', input.min);
  input.style.setProperty('--attr-max', input.max);
  input.style.setProperty('--control-value', input.value);
  const txt = fmt(Number(input.value));
  input.setAttribute('aria-valuetext', txt);
  document.getElementById(outId).textContent = txt;
}

syncSlider(slDepth, 'val-depth', (n) => n.toFixed(2));
syncSlider(slScale, 'val-scale', (n) => n.toFixed(2));
syncSlider(slYaw, 'val-yaw', (n) => `${Math.round(n)}°`);
syncSlider(slSpeed, 'val-speed', (n) => n.toFixed(2));

slDepth.addEventListener('input', () => {
  state.depth = Number(slDepth.value);
  syncSlider(slDepth, 'val-depth', (n) => n.toFixed(2));
  syncModelTransform();
});

slScale.addEventListener('input', () => {
  state.scale = Number(slScale.value);
  syncSlider(slScale, 'val-scale', (n) => n.toFixed(2));
  syncModelTransform();
});

slYaw.addEventListener('input', () => {
  state.yawDeg = Number(slYaw.value);
  syncSlider(slYaw, 'val-yaw', (n) => `${Math.round(n)}°`);
  syncModelTransform();
});

slSpeed.addEventListener('input', () => {
  state.speed = Number(slSpeed.value);
  domeUniforms.u_speed.value = state.speed;
  syncSlider(slSpeed, 'val-speed', (n) => n.toFixed(2));
});

btnSchematic.addEventListener('click', () => setSchematicMode(!state.schematic));
btnToggleSchematicFoot.addEventListener('click', () => setSchematicMode(!state.schematic));
modeFinalBtn.addEventListener('click', () => setSchematicMode(false));
modeXrayBtn.addEventListener('click', () => setSchematicMode(true));

let flipped = false;
btnFlip.addEventListener('click', () => {
  flipped = !flipped;
  animateCameraTo(flipped ? 'back' : 'hero');
  btnFlip.textContent = flipped ? '翻回正面 (0°)' : '翻面看卡背 (180°)';
});

btnCollapse.addEventListener('click', () => {
  const collapsed = portalRoot.classList.toggle('ui-collapsed');
  btnCollapse.textContent = collapsed ? '展开面板' : '收起面板';
});

btnResetCam.addEventListener('click', () => {
  flipped = false;
  btnFlip.textContent = '翻面看卡背 (180°)';
  setSchematicMode(false);
  animateCameraTo('hero');
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => animateCameraTo(btn.dataset.view));
});

modelHoohBtn.addEventListener('click', () => {
  state.modelId = 'hooh';
  modelHoohBtn.setAttribute('aria-pressed', 'true');
  modelParrotBtn.setAttribute('aria-pressed', 'false');
  loadModelFromUrl('assets/models/ho-oh.glb', 'Ho-Oh 凤王 (GLB)', 'assets/models/Parrot.glb');
});

modelParrotBtn.addEventListener('click', () => {
  state.modelId = 'parrot';
  modelHoohBtn.setAttribute('aria-pressed', 'false');
  modelParrotBtn.setAttribute('aria-pressed', 'true');
  loadModelFromUrl('assets/models/Parrot.glb', '振翅飞鸟 (Parrot.glb)', null);
});

domeRainbowBtn.addEventListener('click', () => {
  domeRainbowBtn.setAttribute('aria-pressed', 'true');
  domeBalatroBtn.setAttribute('aria-pressed', 'false');
  domeUniforms.u_mode.value = 0.0;
});

domeBalatroBtn.addEventListener('click', () => {
  domeRainbowBtn.setAttribute('aria-pressed', 'false');
  domeBalatroBtn.setAttribute('aria-pressed', 'true');
  domeUniforms.u_mode.value = 1.0;
});

chkUi.addEventListener('change', () => {
  frontUiMesh.visible = chkUi.checked;
  document.getElementById('badge-ui').textContent = chkUi.checked ? '开' : '关';
});

chkSparks.addEventListener('change', () => {
  sparksMesh.visible = chkSparks.checked;
  document.getElementById('badge-sparks').textContent = chkSparks.checked ? '开' : '关';
});

chkAutorot.addEventListener('change', () => {
  state.autoRotate = chkAutorot.checked;
  document.getElementById('badge-autorot').textContent = chkAutorot.checked ? '开' : '关';
});

chkRays.addEventListener('change', () => {
  state.showRays = chkRays.checked;
  rayLines.visible = chkRays.checked;
  document.getElementById('badge-rays').textContent = chkRays.checked ? '开' : '关';
});

uploadGlbInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const blobUrl = URL.createObjectURL(file);
  loadModelFromUrl(blobUrl, file.name, null);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Sightline Frustum Ray Updater (for Schematic Mode) ---
const tmpCorners = [
  new THREE.Vector3(-CARD_W / 2, CARD_H / 2, CARD_THICK / 2),
  new THREE.Vector3(CARD_W / 2, CARD_H / 2, CARD_THICK / 2),
  new THREE.Vector3(CARD_W / 2, -CARD_H / 2, CARD_THICK / 2),
  new THREE.Vector3(-CARD_W / 2, -CARD_H / 2, CARD_THICK / 2),
];
const tmpFrontPts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const tmpBackPts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

function updateSightlineRays() {
  if (!rayLines.visible) return;
  const arr = rayLinesGeo.attributes.position.array;
  const backZ = -2.35;
  for (let i = 0; i < 4; i++) {
    tmpFrontPts[i].copy(tmpCorners[i]).applyMatrix4(cardGroup.matrixWorld);
    tmpBackPts[i].set(tmpCorners[i].x * 1.22, tmpCorners[i].y * 1.22, backZ).applyMatrix4(cardGroup.matrixWorld);
  }
  let idx = 0;
  const pushSeg = (a, b) => {
    arr[idx++] = a.x; arr[idx++] = a.y; arr[idx++] = a.z;
    arr[idx++] = b.x; arr[idx++] = b.y; arr[idx++] = b.z;
  };
  for (let i = 0; i < 4; i++) pushSeg(tmpFrontPts[i], tmpBackPts[i]);
  for (let i = 0; i < 4; i++) pushSeg(tmpFrontPts[i], tmpFrontPts[(i + 1) % 4]);
  for (let i = 0; i < 4; i++) pushSeg(tmpBackPts[i], tmpBackPts[(i + 1) % 4]);
  rayLinesGeo.attributes.position.needsUpdate = true;
}

// --- Load default Ho-Oh 3D Model immediately ---
loadModelFromUrl('assets/models/ho-oh.glb', 'Ho-Oh 凤王 (GLB)', 'assets/models/Parrot.glb');

// --- Main 60 FPS Render Loop ---
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsAcc = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  if (mixer) mixer.update(dt);

  // Gentle hover motion for static 3D model (Ho-Oh) inside the parallax space
  if (currentModelObj && !mixer) {
    currentModelObj.position.y = Math.sin(elapsed * 1.8) * 0.06;
    currentModelObj.rotation.z = Math.sin(elapsed * 1.1) * 0.03;
  }

  // Optional gentle card yaw sway so parallax depth is obvious hands-free
  if (state.autoRotate) {
    cardGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.42;
  } else {
    cardGroup.rotation.y += (0 - cardGroup.rotation.y) * Math.min(dt * 6, 1);
  }

  // Drift 3D spark particles slowly outward through the depth space
  if (sparksMesh.visible) {
    const pos = sparkGeo.attributes.position;
    for (let i = 0; i < sparkCount; i++) {
      let z = pos.getZ(i) + dt * 0.25 * state.speed;
      if (z > -0.12) z = -2.25;
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
  }

  // Smooth camera preset transitions
  if (camAnim) {
    camAnim.t += dt / camAnim.dur;
    const k = Math.min(camAnim.t, 1);
    const ease = 1 - Math.pow(1 - k, 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (k >= 1) camAnim = null;
  }

  controls.update();

  // Sync card transform across all 3 passes
  cardGroup.updateMatrixWorld(true);
  portalRootGroup.position.copy(cardGroup.position);
  portalRootGroup.quaternion.copy(cardGroup.quaternion);
  portalRootGroup.scale.copy(cardGroup.scale);

  overlayRootGroup.position.copy(cardGroup.position);
  overlayRootGroup.quaternion.copy(cardGroup.quaternion);
  overlayRootGroup.scale.copy(cardGroup.scale);

  domeUniforms.u_time.value = elapsed;
  cardBackUniforms.u_time.value = elapsed;
  updateSightlineRays();

  // --- 3-Pass Stencil Portal Render ---
  renderer.clear(true, true, true); // Clear Color + Depth + Stencil
  renderer.render(outerScene, camera); // Pass 1: Floor, shadows, card edge, live card back, front stencil mask (=1)
  if (!state.schematic) {
    renderer.clearDepth(); // Pass 2 prep: Keep stencil=1 & color, reset depth so inner 3D world never collides with floor!
  }
  renderer.render(portalScene, camera); // Pass 2: Inner 3D Ho-Oh + hemispherical swirl dome (clipped to stencil == 1!)
  renderer.render(overlayScene, camera); // Pass 3: Front card glass UI + optional schematic wireframe & rays

  fpsFrames++;
  fpsAcc += dt;
  if (fpsAcc >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAcc);
    statusReadout.textContent = `Three.js Stencil Portal · ${fps} FPS · ${state.schematic ? '剖面示意图' : '成片遮罩'}`;
    fpsFrames = 0;
    fpsAcc = 0;
  }
}

animate();
