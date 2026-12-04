(function (global) {
  'use strict';

  function hexToRgba(hex) {
    const clean = (hex || '#000000').replace('#', '');
    if (clean.length !== 6) return [0, 0, 0, 1];
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
      1.0,
    ];
  }

  function hexToRgb(hex) {
    const rgba = hexToRgba(hex);
    return [rgba[0], rgba[1], rgba[2]];
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile error: ${log}`);
    }
    return shader;
  }

  function createProgram(gl, vertSrc, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link error: ${log}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  class BalatroEngine {
    constructor(canvas, initialParams) {
      this.canvas = canvas;
      this.params = { ...initialParams };
      this.playing = true;
      this.time = 0;
      this._lastTs = 0;
      this._rafId = 0;
      this._fpsFrames = 0;
      this._fpsLastReport = 0;
      this.fps = 60;
      this.onMetrics = null;
      this.onFrame = null;

      const attrs = {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      };
      this.gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
      if (!this.gl) {
        throw new Error('当前浏览器不支持 WebGL，无法初始化实时着色器。');
      }
      this.isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && this.gl instanceof WebGL2RenderingContext;

      this._initGeometry();
      this._initPrograms();
      this._fbo = null;
      this._fboTex = null;
      this._fboW = 0;
      this._fboH = 0;
      this.resize();
    }

    _initGeometry() {
      const gl = this.gl;
      this._quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
    }

    _initPrograms() {
      const gl = this.gl;
      const { FULLSCREEN_VERT, BACKGROUND_FRAG, CRT_FRAG } = global.BalatroShaders;

      this._bgProg = createProgram(gl, FULLSCREEN_VERT, BACKGROUND_FRAG);
      this._crtProg = createProgram(gl, FULLSCREEN_VERT, CRT_FRAG);

      const getUniforms = (prog, names) => {
        const map = {};
        for (const n of names) map[n] = gl.getUniformLocation(prog, n);
        return map;
      };

      this._bgAttrPos = gl.getAttribLocation(this._bgProg, 'a_position');
      this._bgU = getUniforms(this._bgProg, [
        'u_resolution', 'u_time',
        'u_card_mode', 'u_card_export',
        'u_border_color', 'u_border_width', 'u_border_feather',
        'u_vortex_aspect', 'u_ribbon_mix', 'u_ribbon_density',
        'u_void_enabled', 'u_void_size', 'u_void_softness', 'u_void_angle', 'u_void_rim',
        'u_spin_rotation', 'u_spin_speed', 'u_spin_amount', 'u_spin_ease',
        'u_is_rotating', 'u_offset',
        'u_uv_scale', 'u_morph_a', 'u_iterations', 'u_pixel_filter', 'u_pixelate',
        'u_colour_1', 'u_colour_2', 'u_colour_3',
        'u_contrast', 'u_lighting', 'u_mid_flash',
      ]);

      this._crtAttrPos = gl.getAttribLocation(this._crtProg, 'a_position');
      this._crtU = getUniforms(this._crtProg, [
        'u_scene', 'u_resolution', 'u_time',
        'u_card_mode', 'u_crt_enabled', 'u_distortion', 'u_scale', 'u_feather',
        'u_scanlines', 'u_crt_intensity', 'u_bloom', 'u_chroma',
        'u_glitch', 'u_noise', 'u_vignette',
      ]);
    }

    _ensureFbo(w, h) {
      const gl = this.gl;
      if (this._fbo && this._fboW === w && this._fboH === h) return;

      if (this._fboTex) gl.deleteTexture(this._fboTex);
      if (this._fbo) gl.deleteFramebuffer(this._fbo);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);

      this._fbo = fbo;
      this._fboTex = tex;
      this._fboW = w;
      this._fboH = h;
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      // Guard against CSS 3D scale transforming rect slightly; use offsetWidth/offsetHeight when available
      const cssW = this.canvas.offsetWidth || rect.width || window.innerWidth;
      const cssH = this.canvas.offsetHeight || rect.height || window.innerHeight;
      const w = Math.max(1, Math.floor(cssW * dpr));
      const h = Math.max(1, Math.floor(cssH * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this._ensureFbo(w, h);
    }

    setParam(key, value) {
      this.params[key] = value;
      if (!this.playing) this.render();
    }

    setParams(patch) {
      Object.assign(this.params, patch);
      if (!this.playing) this.render();
    }

    togglePlay() {
      this.playing = !this.playing;
      if (this.playing) {
        this._lastTs = performance.now();
      }
      return this.playing;
    }

    stepFrame(dt = 1 / 30) {
      this.time += dt;
      this.render();
    }

    _bindBgUniforms(w, h, cardExport) {
      const gl = this.gl;
      const p = this.params;
      const u = this._bgU;

      gl.uniform2f(u.u_resolution, w, h);
      gl.uniform1f(u.u_time, this.time);

      gl.uniform1f(u.u_card_mode, p.card_mode || cardExport ? 1.0 : 0.0);
      gl.uniform1f(u.u_card_export, cardExport ? 1.0 : 0.0);

      gl.uniform3fv(u.u_border_color, hexToRgb(p.border_color));
      gl.uniform1f(u.u_border_width, p.border_width);
      gl.uniform1f(u.u_border_feather, p.border_feather);

      gl.uniform1f(u.u_vortex_aspect, p.vortex_aspect);
      gl.uniform1f(u.u_ribbon_mix, p.ribbon_mix);
      gl.uniform1f(u.u_ribbon_density, p.ribbon_density);
      gl.uniform1f(u.u_void_enabled, p.void_enabled ? 1.0 : 0.0);
      gl.uniform1f(u.u_void_size, p.void_size);
      gl.uniform1f(u.u_void_softness, p.void_softness);
      gl.uniform1f(u.u_void_angle, p.void_angle);
      gl.uniform1f(u.u_void_rim, p.void_rim);

      gl.uniform1f(u.u_spin_rotation, p.spin_rotation);
      gl.uniform1f(u.u_spin_speed, p.spin_speed);
      gl.uniform1f(u.u_spin_amount, p.spin_amount);
      gl.uniform1f(u.u_spin_ease, p.spin_ease);
      gl.uniform1f(u.u_is_rotating, p.is_rotating ? 1.0 : 0.0);
      gl.uniform2f(u.u_offset, p.offset_x, p.offset_y);

      gl.uniform1f(u.u_uv_scale, p.uv_scale);
      gl.uniform1f(u.u_morph_a, p.morph_a);
      gl.uniform1i(u.u_iterations, Math.round(p.iterations));
      gl.uniform1f(u.u_pixel_filter, p.pixel_filter);
      gl.uniform1f(u.u_pixelate, p.pixelate ? 1.0 : 0.0);

      gl.uniform4fv(u.u_colour_1, hexToRgba(p.colour_1));
      gl.uniform4fv(u.u_colour_2, hexToRgba(p.colour_2));
      gl.uniform4fv(u.u_colour_3, hexToRgba(p.colour_3));
      gl.uniform1f(u.u_contrast, p.contrast);
      gl.uniform1f(u.u_lighting, p.lighting);
      gl.uniform1f(u.u_mid_flash, p.mid_flash);
    }

    render() {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const p = this.params;

      this._ensureFbo(w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);

      // --- Pass 1: Background / Card Back Surface into FBO ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this._bgProg);
      gl.enableVertexAttribArray(this._bgAttrPos);
      gl.vertexAttribPointer(this._bgAttrPos, 2, gl.FLOAT, false, 0, 0);
      this._bindBgUniforms(w, h, false);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // --- Pass 2: CRT Post-Processing ---
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this._crtProg);
      gl.enableVertexAttribArray(this._crtAttrPos);
      gl.vertexAttribPointer(this._crtAttrPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this._fboTex);

      const cu = this._crtU;
      gl.uniform1i(cu.u_scene, 0);
      gl.uniform2f(cu.u_resolution, w, h);
      gl.uniform1f(cu.u_time, this.time);

      gl.uniform1f(cu.u_card_mode, p.card_mode ? 1.0 : 0.0);
      gl.uniform1f(cu.u_crt_enabled, p.crt_enabled ? 1.0 : 0.0);
      gl.uniform1f(cu.u_distortion, p.distortion);
      gl.uniform1f(cu.u_scale, p.scale);
      gl.uniform1f(cu.u_feather, p.feather);
      gl.uniform1f(cu.u_scanlines, p.scanlines);
      gl.uniform1f(cu.u_crt_intensity, p.crt_intensity);
      gl.uniform1f(cu.u_bloom, p.bloom);
      gl.uniform1f(cu.u_chroma, p.chroma);
      gl.uniform1f(cu.u_glitch, p.glitch);
      gl.uniform1f(cu.u_noise, p.noise);
      gl.uniform1f(cu.u_vignette, p.vignette);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    capturePNG() {
      this.render();
      return this.canvas.toDataURL('image/png');
    }

    captureCardAssetPNG(width = 1180, height = 1720) {
      const gl = this.gl;
      const prevW = this.canvas.width;
      const prevH = this.canvas.height;

      this.canvas.width = width;
      this.canvas.height = height;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);
      gl.useProgram(this._bgProg);
      gl.enableVertexAttribArray(this._bgAttrPos);
      gl.vertexAttribPointer(this._bgAttrPos, 2, gl.FLOAT, false, 0, 0);
      this._bindBgUniforms(width, height, true);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const dataUrl = this.canvas.toDataURL('image/png');

      this.canvas.width = prevW;
      this.canvas.height = prevH;
      this.render();
      return dataUrl;
    }

    start() {
      this._lastTs = performance.now();
      this._fpsLastReport = this._lastTs;
      const tick = (ts) => {
        const dt = Math.min((ts - this._lastTs) / 1000, 0.1);
        this._lastTs = ts;

        if (this.playing) {
          this.time += dt;
        }
        if (this.onFrame) {
          this.onFrame(dt, ts);
        }

        this.render();

        this._fpsFrames++;
        if (ts - this._fpsLastReport >= 500) {
          this.fps = Math.round((this._fpsFrames * 1000) / (ts - this._fpsLastReport));
          this._fpsFrames = 0;
          this._fpsLastReport = ts;
          if (this.onMetrics) {
            this.onMetrics({
              fps: this.fps,
              width: this.canvas.width,
              height: this.canvas.height,
              webgl: this.isWebGL2 ? 'WebGL2' : 'WebGL1',
              time: this.time,
            });
          }
        }
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    destroy() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
    }
  }

  global.BalatroEngine = BalatroEngine;
})(window);
