(function (global) {
  'use strict';

  const FULLSCREEN_VERT = `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

  // Pass 1: Authentic Balatro background.fs + Warped-Space Organic Vortex Throat (NO static mask, NO hard oval cliff)
  const BACKGROUND_FRAG = `
precision highp float;

varying vec2 v_uv;

uniform vec2  u_resolution;
uniform float u_time;

// View & Card Back framing uniforms
uniform float u_card_mode;
uniform float u_card_export;

// Authentic mottled classic card border uniforms
uniform vec3  u_border_color;
uniform float u_border_width;
uniform float u_border_feather;

// Organic Warped-Space Black Hole & Accretion Vortex uniforms
uniform float u_vortex_aspect;
uniform float u_ribbon_mix;
uniform float u_ribbon_density;
uniform float u_void_enabled;
uniform float u_void_size;
uniform float u_void_softness;
uniform float u_void_angle;
uniform float u_void_rim;

// Balatro core swirl uniforms (exact background.fs)
uniform float u_spin_rotation;
uniform float u_spin_speed;
uniform float u_spin_amount;
uniform float u_spin_ease;
uniform float u_is_rotating;
uniform vec2  u_offset;

// Domain warping & pixelation
uniform float u_uv_scale;
uniform float u_morph_a;
uniform int   u_iterations;
uniform float u_pixel_filter;
uniform float u_pixelate;

// Radial 3-color ring & peak highlight
uniform vec4  u_colour_1;
uniform vec4  u_colour_2;
uniform vec4  u_colour_3;
uniform float u_contrast;
uniform float u_lighting;
uniform float u_mid_flash;

const float CARD_ASPECT = 59.0 / 86.0;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
    float v = 0.0;
    v += 0.62 * valueNoise(p);
    v += 0.38 * valueNoise(p * 2.13 + vec2(17.3, 9.1));
    return v;
}

float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
}

// Gentle smooth differential swirl pull (C-infinity smooth everywhere, ZERO hard cutoff)
vec2 applyVortexPull(vec2 uvIn, float rDisk, float R_s) {
    if (u_void_enabled < 0.5) return uvIn;
    float rs = max(R_s, 0.08);
    // Smooth Gaussian-like angular shear concentrated near the throat (smooth all the way to r = 0)
    float spinDir = u_spin_rotation < 0.0 ? -1.0 : 1.0;
    float well = exp(-rDisk / max(rs * 1.15, 0.12));
    float shearPhi = spinDir * (0.65 + u_spin_amount * 2.2) * well;
    return rot2(shearPhi) * uvIn;
}

// Exact Balatro background.fs 5-iteration polar + domain warp
vec2 evalBalatroWarp(vec2 uvIn, vec2 aspectRef) {
    vec2 uv = uvIn;
    float uv_len = length(uv);

    float speed = (u_spin_rotation * u_spin_ease * 0.2);
    if (u_is_rotating > 0.5) {
        speed = u_time * speed;
    }
    speed += 302.2;

    float new_pixel_angle = atan(uv.y, uv.x)
        + speed
        - u_spin_ease * 20.0 * (u_spin_amount * uv_len + (1.0 - u_spin_amount));
    vec2 mid = aspectRef * 0.5;
    uv = vec2(
        uv_len * cos(new_pixel_angle) + mid.x,
        uv_len * sin(new_pixel_angle) + mid.y
    ) - mid;

    uv *= u_uv_scale;

    float warp_speed = u_time * u_spin_speed;
    vec2 uv2 = vec2(uv.x + uv.y);

    for (int i = 0; i < 8; i++) {
        if (i >= u_iterations) break;
        uv2 += sin(max(uv.x, uv.y)) + uv;
        uv += 0.5 * vec2(
            cos(5.1123314 + 0.353 * uv2.y + warp_speed * 0.131121),
            sin(uv2.x - 0.113 * warp_speed)
        );
        uv -= 1.0 * cos(uv.x + uv.y) - 1.0 * sin(uv.x * u_morph_a - uv.y);
    }

    return uv;
}

// Computes organic, warped-space vortex throat energy (0 inside dark core, 1 outside)
// Because it uses warpedDelta = warpedUv - warpedOrigin AND spiral-arm phase modulation,
// the dark core edge is sculpted by the curling fluid tendrils themselves — NEVER a neat geometric oval!
float computeFluidThroatEnergy(float rDisk, float theta, float R_s, vec2 warpedDelta, float fluidWeight) {
    if (u_void_enabled < 0.5) return 1.0;

    float rs = max(R_s, 0.05);
    // Distance inside the 5-iteration warped Balatro fluid space (0 at the true fluid center)
    float wDist = length(warpedDelta) / max(u_uv_scale * 0.38, 1.0);

    // Spiral-coherent arm reach: individual spiral arms curl inward to organically varying depths
    float spinSign = u_spin_rotation < 0.0 ? 1.0 : -1.0;
    float orbitT = (u_is_rotating > 0.5 ? u_time * abs(u_spin_rotation) * 0.16 : 0.0);
    float logR = log(max(rDisk, 0.06));
    float armReach = 0.22 * sin(theta * 2.0 - spinSign * (logR * 3.4 - orbitT * 0.8))
                   + 0.14 * cos(theta * 3.0 + spinSign * (logR * 2.3 + orbitT * 0.55));

    // Secondary fluid eddy indentation directly from warpedDelta components
    float eddyReach = 0.18 * sin(warpedDelta.x * 0.19 - warpedDelta.y * 0.16);

    // Warped organic radius: blends screen disk metric with actual Balatro warped fluid topology + curling arm reach
    float organicR = mix(rDisk, wDist, fluidWeight) + (armReach + eddyReach) * rs;

    // Wide, silky-smooth C1 transition zone (ZERO sharp cliff!)
    float soft = max(u_void_softness, 0.08);
    float innerR = rs * max(0.32, 0.72 - soft * 0.45);
    float outerR = rs * (1.38 + soft * 1.15);

    return smoothstep(innerR, outerR, organicR);
}

// Balatro 3-color oil-paint shading with organic throat tapering (curling fluid tendrils narrow into darkness)
vec3 shadeBalatroOilPaint(vec2 warpedUv, float uvLen, float throatBalatro) {
    float safe_contrast = max(u_contrast, 0.15);
    float contrast_mod = (0.25 * safe_contrast + 0.5 * u_spin_amount + 1.2);
    float paint_res = min(2.0, max(0.0, length(warpedUv) * 0.035 * contrast_mod));

    float c1p = max(0.0, 1.0 - contrast_mod * abs(1.0 - paint_res));
    float c2p = max(0.0, 1.0 - contrast_mod * abs(paint_res));

    // Taper bright paint band weights INSIDE the fluid math itself so tendrils thin smoothly into the dark throat
    if (u_void_enabled > 0.5) {
        float wTaper = pow(throatBalatro, 0.85);
        c1p *= wTaper;
        c2p *= pow(throatBalatro, 1.10);
    }

    float c3p = 1.0 - min(1.0, c1p + c2p);

    float light = (u_lighting - 0.2) * max(c1p * 5.0 - 4.0, 0.0)
                + u_lighting * max(c2p * 5.0 - 4.0, 0.0);

    vec4 ret_col = (0.3 / safe_contrast) * u_colour_1 * throatBalatro
        + (1.0 - 0.3 / safe_contrast) * (
            u_colour_1 * c1p
            + u_colour_2 * c2p
            + vec4(c3p * u_colour_3.rgb, c3p * u_colour_1.a)
        )
        + light;

    if (u_mid_flash > 0.001) {
        float flash = exp(-uvLen * 5.5) * u_mid_flash * throatBalatro;
        ret_col.rgb += vec3(flash);
    }

    vec3 col = clamp(ret_col.rgb, 0.0, 1.0);

    // Smooth spectral cooling into pitch-black abyss deep inside the throat (only where paint has already tapered)
    if (u_void_enabled > 0.5) {
        float deepVoid = smoothstep(0.0, 0.62, throatBalatro);
        float cool = 1.0 - deepVoid;
        col = pow(max(col, vec3(0.0001)), vec3(1.0 + cool * 0.7, 1.0 + cool * 1.1, 1.0 + cool * 1.4)) * deepVoid;
    }

    return clamp(col, 0.0, 1.0);
}

// Classic Yu-Gi-Oh! Multi-Strand Accretion Vortex:
// Individual filaments curve inward along logarithmic spiral arms, tapering naturally in BOTH width and temperature
// before dissolving into pure darkness (matching the organic curling tips in the reference card back).
vec3 shadeAccretionRibbons(float rDisk, float theta, float R_s, vec2 warpedUv, vec2 warpedDelta, float throatRibbons) {
    float rs = max(R_s, 0.05);
    float spinSign = u_spin_rotation < 0.0 ? 1.0 : -1.0;
    float orbitT = (u_is_rotating > 0.5 ? u_time * abs(u_spin_rotation) * 0.16 : 0.0);
    // Positive advance on radial log-spiral phase pulls glowing strands continuously INWARD into the vortex core
    float inflowT = u_time * u_spin_speed * 0.10;

    // Smooth continuous log-spiral radial coordinate (no sudden cutoff near R_s)
    float rLog = log(max(rDisk + 0.06, 0.06));
    float spiralR = rLog * 2.15 + rDisk * 3.15;

    // Balatro's 5-step domain warp grows stronger outward toward the 4 corners (creating liquid caustic webs)
    float cornerFactor = smoothstep(rs * 0.70, rs * 2.45, rDisk);
    float warpA = (warpedUv.x * 0.16 - warpedUv.y * 0.14) * (0.18 + 1.48 * cornerFactor);
    float warpB = (sin(warpedUv.x * 0.24 + warpedUv.y * 0.19) + cos(warpedUv.y * 0.22 - warpedUv.x * 0.15))
                * (0.20 + 1.25 * cornerFactor);

    float dens = max(u_ribbon_density, 2.0);
    float basePhase = spiralR * dens * 0.86
                    - spinSign * theta * 2.0
                    + inflowT
                    + orbitT * 0.32;

    float phase1 = basePhase + warpA;
    float phase2 = basePhase * 1.52 - warpB * 1.32 + spinSign * theta;
    float phase3 = basePhase * 0.54 + warpA * 1.72 - warpB * 0.82;

    // Raw filament wave profiles
    float strand1 = pow(0.5 + 0.5 * cos(phase1), 2.7);
    float strand2 = pow(0.5 + 0.5 * cos(phase1 * 2.0 + warpB * 0.78), 4.8);
    float cornerLoops = pow(0.5 + 0.5 * cos(phase2), 3.6) * smoothstep(rs * 1.05, rs * 2.40, rDisk);
    float causticNet = pow(0.5 + 0.5 * cos(phase3), 4.4) * smoothstep(rs * 1.35, rs * 2.80, rDisk);

    // Asymmetric swirling plasma arcs (some arms glow brighter & reach further inward before tapering off!)
    float armBrightness = 0.52 + 0.48 * sin(theta * 2.0 - spinSign * (rLog * 2.6 - orbitT * 0.75) + warpB * 0.45);
    float fineMod = 0.72 + 0.28 * cos(theta * 3.0 + rDisk * 4.5 + warpedDelta.x * 0.08);
    float arcDensity = armBrightness * fineMod;

    // Subtle organic accretion flare along the real passing filaments in the mid-throat transition
    float accretionBoost = 1.0 + u_void_rim * 0.55 * smoothstep(0.15, 0.70, throatRibbons) * smoothstep(1.0, 0.48, throatRibbons);

    // KEY: Taper filament energy BEFORE thresholding into color bands!
    // Strongest spiral arm peaks survive deepest into the throat as razor-thin curling glowing tips,
    // while weaker flanks fade into dark mahogany much earlier — ZERO hard geometric hole!
    float contrastGain = clamp(u_contrast / 3.5, 0.5, 1.9);
    float taperBody = pow(throatRibbons, 0.78);
    float taperRidge = pow(throatRibbons, 1.08);

    float bodyVal = clamp((strand1 * 0.84 + cornerLoops * 0.54 + causticNet * 0.36) * arcDensity * contrastGain * taperBody * accretionBoost, 0.0, 1.0);
    float ridgeVal = clamp((pow(strand1, 2.0) * 0.62 + strand2 * 0.66 + cornerLoops * 0.72 + causticNet * 0.55) * arcDensity * taperRidge * accretionBoost, 0.0, 1.0);

    // Deep dark valley -> glowing colour_1 copper/red -> radiant colour_2 gold/blue -> white-hot filament core
    vec3 abyssCol = u_colour_3.rgb * smoothstep(0.0, 0.42, throatRibbons);
    vec3 col = mix(abyssCol, u_colour_1.rgb, smoothstep(0.09, 0.70, bodyVal));
    col = mix(col, u_colour_2.rgb, smoothstep(0.34, 0.88, ridgeVal));

    float hot = max(ridgeVal * 3.5 - 2.42, 0.0) * (0.35 + u_lighting * 1.55);
    vec3 hotTint = mix(u_colour_2.rgb, vec3(1.0, 0.96, 0.86), 0.76);
    col += hotTint * hot;

    // Natural warm ember cooling at the very tips of vanishing inner strands
    if (u_void_enabled > 0.5) {
        float redAmt = 1.0 - smoothstep(0.0, 0.65, throatRibbons);
        col = pow(max(col, vec3(0.0001)), vec3(1.0 + redAmt * 0.55, 1.0 + redAmt * 1.05, 1.0 + redAmt * 1.55));
        col *= smoothstep(0.0, 0.22, throatRibbons);
    }

    return clamp(col, 0.0, 1.0);
}

void main() {
    vec2 screenSize = u_resolution;
    float screenLen = max(length(screenSize), 1.0);

    // --- Fullscreen Mode: exact Balatro background.fs filling 100% viewport ---
    if (u_card_mode < 0.5 && u_card_export < 0.5) {
        vec2 fragCoord = gl_FragCoord.xy;
        vec2 uv;
        if (u_pixelate > 0.5) {
            float pixel_size = screenLen / max(u_pixel_filter, 16.0);
            uv = (floor(fragCoord * (1.0 / pixel_size)) * pixel_size - 0.5 * screenSize) / screenLen - u_offset;
        } else {
            uv = (fragCoord - 0.5 * screenSize) / screenLen - u_offset;
        }
        vec2 aspectRef = screenSize / screenLen;
        vec2 warped = evalBalatroWarp(uv, aspectRef);
        vec3 col = shadeBalatroOilPaint(warped, length(uv), 1.0);
        if (u_ribbon_mix > 0.001) {
            vec2 warpedOrigin = evalBalatroWarp(vec2(0.0), aspectRef);
            vec2 normP = (fragCoord - 0.5 * screenSize) / (0.5 * screenSize.y);
            vec2 diskP = rot2(u_void_angle) * normP;
            vec3 ribCol = shadeAccretionRibbons(length(diskP), atan(diskP.y, diskP.x), u_void_size, warped, warped - warpedOrigin, 1.0);
            col = mix(col, ribCol, u_ribbon_mix);
        }
        gl_FragColor = vec4(col, 1.0);
        return;
    }

    // --- Card Surface Mode (renders directly inside physical 3D TiltCard OR 1180x1720 export) ---
    vec2 halfSize = vec2(CARD_ASPECT * 0.5, 0.5);
    vec2 localPos = (v_uv - 0.5) * (halfSize * 2.0);
    vec2 cardP = v_uv * 2.0 - 1.0;

    vec2 sampleP = cardP;
    if (u_pixelate > 0.5) {
        float gridY = max(u_pixel_filter * 0.46, 56.0);
        vec2 grid = vec2(gridY * CARD_ASPECT, gridY);
        sampleP = (floor((cardP * 0.5 + 0.5) * grid) + 0.5) / grid * 2.0 - 1.0;
    }

    // Tilted elliptical disk metric matching classic 59:86 card back geometry
    vec2 vp = rot2(u_void_angle) * (sampleP - u_offset * 1.45);
    vec2 diskP = vec2(vp.x / 0.84, vp.y / 1.24);
    float rDisk = length(diskP);
    float theta = atan(diskP.y, diskP.x);
    float R_s = max(u_void_size, 0.05);

    // Smooth vortex angular shear before Balatro's 5-iteration domain warp
    float vAspect = max(u_vortex_aspect, 0.35);
    vec2 artUv = vec2(sampleP.x * 0.31 / vAspect, sampleP.y * 0.40) - u_offset * 0.65;
    artUv = applyVortexPull(artUv, rDisk, R_s);

    vec2 cardAspectRef = vec2(CARD_ASPECT, 1.0) / length(vec2(CARD_ASPECT, 1.0));
    vec2 warpedUv = evalBalatroWarp(artUv, cardAspectRef);
    vec2 warpedOrigin = evalBalatroWarp(vec2(0.0), cardAspectRef);
    vec2 warpedDelta = warpedUv - warpedOrigin;

    // Organic warped-space throat energy:
    // Pure Balatro oil-paint uses heavier warped fluid weight (0.58) so red/blue lobes curl organically into the throat;
    // Ribbon mode uses balanced weight (0.34) so spiral filaments wind & taper smoothly into the dark oval vortex.
    float throatBalatro = computeFluidThroatEnergy(rDisk, theta, R_s, warpedDelta, 0.58);
    float throatRibbons = computeFluidThroatEnergy(rDisk, theta, R_s, warpedDelta, 0.34);

    vec3 balatroCol = shadeBalatroOilPaint(warpedUv, length(artUv), throatBalatro);
    vec3 artCol = balatroCol;

    if (u_ribbon_mix > 0.001) {
        vec3 ribbonCol = shadeAccretionRibbons(rDisk, theta, R_s, warpedUv, warpedDelta, throatRibbons);
        artCol = mix(balatroCol, ribbonCol, u_ribbon_mix);
    }

    // --- Authentic Classic TCG Card Border (mottled burnt-ochre parchment + crisp dark inner recess) ---
    float bWidth = CARD_ASPECT * u_border_width;
    vec2 innerHalf = max(halfSize - vec2(bWidth), vec2(0.01));
    float innerCorner = max(CARD_ASPECT * 0.012, 0.002);
    float innerSdf = sdRoundedBox(localPos, innerHalf, innerCorner);

    float feather = max(CARD_ASPECT * u_border_feather, 0.002);
    float borderMask = smoothstep(-feather * 0.40, feather * 0.95, innerSdf);

    float innerShadow = exp(-pow((innerSdf + feather * 0.65) / max(feather * 1.35, 0.006), 2.0));
    artCol *= 1.0 - innerShadow * 0.52;

    float mottle = fbm2(v_uv * vec2(18.0, 26.0));
    float fineGrain = (hash12(floor(v_uv * vec2(520.0, 760.0))) - 0.5) * 0.045;
    float edgeDist = min(min(v_uv.x, 1.0 - v_uv.x) * CARD_ASPECT, min(v_uv.y, 1.0 - v_uv.y));
    float outerLip = smoothstep(0.0, bWidth * 0.24, edgeDist);
    float outerHighlight = smoothstep(bWidth * 0.14, 0.0, edgeDist);

    vec3 borderDark = u_border_color * 0.50;
    vec3 borderRich = mix(u_border_color * 0.78, u_border_color * 1.18, mottle);
    vec3 borderLip = min(u_border_color * 1.28 + vec3(0.09, 0.06, 0.03), vec3(1.0));
    vec3 borderCol = mix(borderDark, borderRich, 0.35 + 0.65 * outerLip);
    borderCol = mix(borderCol, borderLip, outerHighlight * 0.36);
    borderCol += fineGrain;

    float frameGroove = exp(-pow(innerSdf / max(feather * 0.42, 0.003), 2.0)) * 0.26;
    vec3 col = mix(artCol, borderCol, borderMask);
    col *= 1.0 - frameGroove;

    if (u_card_export > 0.5) {
        float cornerR = CARD_ASPECT * 0.038;
        float outerSdf = sdRoundedBox(localPos, halfSize, cornerR);
        float aa = 1.4 / max(screenSize.y, 1.0);
        float alpha = 1.0 - smoothstep(-aa, aa, outerSdf);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
        return;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // Pass 2: Fullscreen Balatro-faithful CRT post-processing pass
  const CRT_FRAG = `
precision highp float;

varying vec2 v_uv;

uniform sampler2D u_scene;
uniform vec2  u_resolution;
uniform float u_time;

uniform float u_card_mode;
uniform float u_crt_enabled;
uniform float u_distortion;
uniform float u_scale;
uniform float u_feather;
uniform float u_scanlines;
uniform float u_crt_intensity;
uniform float u_bloom;
uniform float u_chroma;
uniform float u_glitch;
uniform float u_noise;
uniform float u_vignette;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 barrelWarp(vec2 uv, float dist, float scale) {
    vec2 centered = (uv - 0.5) * scale;
    vec2 d = centered * centered;
    vec2 warped = centered * (1.0 + dist * vec2(1.0, 1.15) * d.yx * 4.0);
    return warped + 0.5;
}

vec3 sampleChroma(vec2 uv, float offsetPx) {
    vec2 px = vec2(offsetPx / max(u_resolution.x, 1.0), 0.0);
    float r = texture2D(u_scene, uv + px).r;
    float g = texture2D(u_scene, uv).g;
    float b = texture2D(u_scene, uv - px).b;
    return vec3(r, g, b);
}

void main() {
    if (u_crt_enabled < 0.5) {
        gl_FragColor = texture2D(u_scene, v_uv);
        return;
    }

    vec2 crt_uv = u_card_mode > 0.5 ? v_uv : barrelWarp(v_uv, u_distortion, u_scale);
    float mask = 1.0;

    if (u_card_mode < 0.5) {
        float f = max(u_feather, 0.0015);
        vec2 edge = smoothstep(0.0, f, crt_uv) * smoothstep(0.0, f, 1.0 - crt_uv);
        mask = edge.x * edge.y;
        if (mask <= 0.0001) {
            gl_FragColor = vec4(0.015, 0.017, 0.022, 1.0);
            return;
        }
    }

    vec2 sample_uv = crt_uv;
    if (u_glitch > 0.001) {
        float band = floor(crt_uv.y * 90.0);
        float tSlot = floor(u_time * 14.0);
        float rnd = hash12(vec2(band, tSlot));
        float trigger = step(0.985 - u_glitch * 0.04, rnd);
        float shift = (hash12(vec2(band + 17.0, tSlot)) - 0.5) * 0.024 * u_glitch * trigger;
        sample_uv.x = clamp(sample_uv.x + shift, 0.0, 1.0);
    }

    float radial = length(crt_uv - 0.5) * 2.0;
    float chromaPx = u_chroma * (u_card_mode > 0.5 ? 0.55 : (0.45 + 0.85 * radial));
    vec3 col = sampleChroma(sample_uv, chromaPx);

    if (u_bloom > 0.001) {
        vec2 texel = (u_card_mode > 0.5 ? 1.8 : 2.6) / max(u_resolution, vec2(1.0));
        vec3 blur = vec3(0.0);
        blur += texture2D(u_scene, sample_uv + vec2( texel.x,  0.0)).rgb;
        blur += texture2D(u_scene, sample_uv + vec2(-texel.x,  0.0)).rgb;
        blur += texture2D(u_scene, sample_uv + vec2( 0.0,  texel.y)).rgb;
        blur += texture2D(u_scene, sample_uv + vec2( 0.0, -texel.y)).rgb;
        blur += texture2D(u_scene, sample_uv + vec2( texel.x,  texel.y)).rgb * 0.7;
        blur += texture2D(u_scene, sample_uv + vec2(-texel.x,  texel.y)).rgb * 0.7;
        blur += texture2D(u_scene, sample_uv + vec2( texel.x, -texel.y)).rgb * 0.7;
        blur += texture2D(u_scene, sample_uv + vec2(-texel.x, -texel.y)).rgb * 0.7;
        blur /= 6.8;
        float lum = dot(blur, vec3(0.299, 0.587, 0.114));
        col += blur * smoothstep(0.35, 0.95, lum) * u_bloom * 0.55;
    }

    if (u_crt_intensity > 0.001) {
        float scanWave = 0.5 + 0.5 * sin(crt_uv.y * u_scanlines * 3.14159265 * 2.0);
        float scanMul = 1.0 - u_crt_intensity * 0.30 * (1.0 - scanWave);
        float grille = 0.5 + 0.5 * sin(gl_FragCoord.x * 2.0943951);
        float grilleMul = 1.0 - u_crt_intensity * 0.07 * (1.0 - grille);
        col *= scanMul * grilleMul;
        col *= 1.0 + u_crt_intensity * 0.10;
    }

    if (u_noise > 0.001) {
        float n = hash12(floor(gl_FragCoord.xy) + fract(u_time * 37.0) * 197.0) - 0.5;
        col += vec3(n * u_noise);
    }

    if (u_vignette > 0.001 && u_card_mode < 0.5) {
        vec2 vig = crt_uv * (1.0 - crt_uv);
        float vigAmt = clamp(pow(vig.x * vig.y * 16.0, 0.28), 0.0, 1.0);
        col *= mix(1.0, vigAmt, u_vignette);
    }

    vec3 bezel = vec3(0.015, 0.017, 0.022);
    col = mix(bezel, clamp(col, 0.0, 1.0), mask);

    gl_FragColor = vec4(col, 1.0);
}
`;

  function hexToVec4Glsl(hex) {
    const clean = hex.replace('#', '');
    const r = (parseInt(clean.slice(0, 2), 16) / 255).toFixed(4);
    const g = (parseInt(clean.slice(2, 4), 16) / 255).toFixed(4);
    const b = (parseInt(clean.slice(4, 6), 16) / 255).toFixed(4);
    return `vec4(${r}, ${g}, ${b}, 1.0)`;
  }

  function hexToVec3Glsl(hex) {
    const clean = hex.replace('#', '');
    const r = (parseInt(clean.slice(0, 2), 16) / 255).toFixed(4);
    const g = (parseInt(clean.slice(2, 4), 16) / 255).toFixed(4);
    const b = (parseInt(clean.slice(4, 6), 16) / 255).toFixed(4);
    return `vec3(${r}, ${g}, ${b})`;
  }

  function generateExportGLSL(p) {
    return `// Balatro Authentic Swirl + Warped-Space Organic Black Hole Card Back (GLSL ES 1.00)
// Exported from Balatro Shader Studio
precision highp float;

uniform vec2  u_resolution;
uniform float u_time;

const bool  CARD_MODE      = ${p.card_mode ? 'true' : 'false'};
const vec3  BORDER_COLOR   = ${hexToVec3Glsl(p.border_color)}; // ${p.border_color}
const float BORDER_WIDTH   = ${Number(p.border_width).toFixed(4)};
const float BORDER_FEATHER = ${Number(p.border_feather).toFixed(4)};
const float VORTEX_ASPECT  = ${Number(p.vortex_aspect).toFixed(3)};
const float RIBBON_MIX     = ${Number(p.ribbon_mix).toFixed(3)};
const float RIBBON_DENSITY = ${Number(p.ribbon_density).toFixed(2)};
const bool  HORIZON_ON     = ${p.void_enabled ? 'true' : 'false'};
const float THROAT_RADIUS  = ${Number(p.void_size).toFixed(3)};
const float THROAT_SOFT    = ${Number(p.void_softness).toFixed(3)};
const float DISK_ANGLE     = ${Number(p.void_angle).toFixed(3)};
const float ACCRETION_GLOW = ${Number(p.void_rim).toFixed(3)};

const float SPIN_ROTATION  = ${Number(p.spin_rotation).toFixed(3)};
const float SPIN_SPEED     = ${Number(p.spin_speed).toFixed(3)};
const float SPIN_AMOUNT    = ${Number(p.spin_amount).toFixed(3)};
const float SPIN_EASE      = ${Number(p.spin_ease).toFixed(3)};
const bool  IS_ROTATING    = ${p.is_rotating ? 'true' : 'false'};
const vec2  OFFSET         = vec2(${Number(p.offset_x).toFixed(4)}, ${Number(p.offset_y).toFixed(4)});

const float UV_SCALE       = ${Number(p.uv_scale).toFixed(2)};
const float MORPH_A        = ${Number(p.morph_a).toFixed(4)};
const int   ITERATIONS     = ${Math.round(p.iterations)};
const float PIXEL_FILTER   = ${Number(p.pixel_filter).toFixed(1)};
const bool  PIXELATE       = ${p.pixelate ? 'true' : 'false'};

const vec4  COLOUR_1       = ${hexToVec4Glsl(p.colour_1)}; // ${p.colour_1}
const vec4  COLOUR_2       = ${hexToVec4Glsl(p.colour_2)}; // ${p.colour_2}
const vec4  COLOUR_3       = ${hexToVec4Glsl(p.colour_3)}; // ${p.colour_3}
const float CONTRAST       = ${Number(p.contrast).toFixed(3)};
const float LIGHTING       = ${Number(p.lighting).toFixed(3)};
const float MID_FLASH      = ${Number(p.mid_flash).toFixed(3)};
`;
  }

  global.BalatroShaders = {
    FULLSCREEN_VERT,
    BACKGROUND_FRAG,
    CRT_FRAG,
    generateExportGLSL,
  };
})(window);
