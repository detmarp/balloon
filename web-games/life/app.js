const PLAY_GRID = 400;
const CPU_PLAY_GRID = 200;
const DEMO_GRID = 100;
const FILL_DENSITY = 0.25; // 1 in 4 random pixels on for initial fill
const BRUSH_DIAMETER_FRAC = 0.20; // ~20% of board width
const RIM_DENSITY = 0.25; // random on/off pixels along 1px outer rim (1 in 4 on)
const DEMO_SWIPE_INTERVAL = 5; // seconds between simulated swipes
const PLAY_STEP_INTERVAL = 1 / 30;
const DEMO_STEP_INTERVAL = 1 / 12;

// High-contrast bright lemon yellow alive pixels on very dark near-black brown background
const ALIVE_RGB = [255, 244, 79]; // #fff44f
const DEAD_RGB = [13, 7, 3];      // #0d0703

const ALIVE_GLSL = `vec3(${(ALIVE_RGB[0] / 255).toFixed(4)}, ${(ALIVE_RGB[1] / 255).toFixed(4)}, ${(ALIVE_RGB[2] / 255).toFixed(4)})`;
const DEAD_GLSL = `vec3(${(DEAD_RGB[0] / 255).toFixed(4)}, ${(DEAD_RGB[1] / 255).toFixed(4)}, ${(DEAD_RGB[2] / 255).toFixed(4)})`;

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Uses CLAMP_TO_EDGE + fract() so wrap-around works on NPOT textures (400x400, 100x100) in WebGL1.
// Prefers highp to avoid fp16 UV precision loss on Apple Metal/iPadOS GPUs.
const STEP_FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_state;
uniform float u_size;

float aliveAt(vec2 coord) {
  vec2 uv = fract(coord / u_size);
  return texture2D(u_state, uv).r > 0.5 ? 1.0 : 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy;
  float self = aliveAt(p);
  float n =
    aliveAt(p + vec2(-1.0, -1.0)) +
    aliveAt(p + vec2( 0.0, -1.0)) +
    aliveAt(p + vec2( 1.0, -1.0)) +
    aliveAt(p + vec2(-1.0,  0.0)) +
    aliveAt(p + vec2( 1.0,  0.0)) +
    aliveAt(p + vec2(-1.0,  1.0)) +
    aliveAt(p + vec2( 0.0,  1.0)) +
    aliveAt(p + vec2( 1.0,  1.0));

  float next = (self > 0.5)
    ? ((n > 1.5 && n < 3.5) ? 1.0 : 0.0)
    : ((n > 2.5 && n < 3.5) ? 1.0 : 0.0);

  gl_FragColor = vec4(next, 0.0, 0.0, 1.0);
}
`;

// Erases all cells inside the circle and sets random on/off cells on the 1px outer rim.
// Leaves cells outside the circle untouched.
const BRUSH_FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_state;
uniform float u_size;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_seed;

// Precision-safe hash without sin() artifacts on mobile GPUs
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  float dist = length(p - u_center);
  if (dist < u_radius - 0.5) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  } else if (dist <= u_radius + 0.5) {
    float on = hash(p + vec2(u_seed, u_seed * 1.37)) < ${RIM_DENSITY.toFixed(2)} ? 1.0 : 0.0;
    gl_FragColor = vec4(on, 0.0, 0.0, 1.0);
  } else {
    gl_FragColor = texture2D(u_state, p / u_size);
  }
}
`;

const RENDER_FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_state;
uniform float u_size;
uniform vec3 u_dead;
uniform vec3 u_alive;

void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  float alive = texture2D(u_state, uv).r > 0.5 ? 1.0 : 0.0;
  vec3 color = mix(u_dead, u_alive, alive);
  gl_FragColor = vec4(color, 1.0);
}
`;

function buildRandomRGBA(count) {
  const data = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const alive = Math.random() < FILL_DENSITY ? 255 : 0;
    const o = i * 4;
    data[o] = alive;
    data[o + 3] = 255;
  }
  return data;
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return { shader: null, err: 'alloc' };
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = typeof gl.getShaderInfoLog === 'function' ? gl.getShaderInfoLog(sh) : '';
    gl.deleteShader(sh);
    return { shader: null, err: log ? log.slice(0, 24) : 'compile' };
  }
  return { shader: sh, err: null };
}

function linkProgram(gl, vertSrc, fragSrc, label) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  if (!vs.shader) return { prog: null, err: `${label}-vs` };
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!fs.shader) {
    gl.deleteShader(vs.shader);
    return { prog: null, err: `${label}-fs` };
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs.shader);
    gl.deleteShader(fs.shader);
    return { prog: null, err: `${label}-prog` };
  }
  gl.attachShader(prog, vs.shader);
  gl.attachShader(prog, fs.shader);
  gl.linkProgram(prog);
  gl.deleteShader(vs.shader);
  gl.deleteShader(fs.shader);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return { prog: null, err: `${label}-link` };
  }
  return { prog, err: null };
}

function createWebGLEngine(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  let gl = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    }) || canvas.getContext('webgl') || canvas.getContext('webgl2') || canvas.getContext('experimental-webgl');
  } catch (_) {
    return { engine: null, reason: 'exc' };
  }
  if (!gl) return { engine: null, reason: 'no-gl' };

  const stepRes = linkProgram(gl, VERT_SRC, STEP_FRAG_SRC, 'step');
  if (!stepRes.prog) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { engine: null, reason: stepRes.err };
  }
  const brushRes = linkProgram(gl, VERT_SRC, BRUSH_FRAG_SRC, 'brush');
  if (!brushRes.prog) {
    gl.deleteProgram(stepRes.prog);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { engine: null, reason: brushRes.err };
  }
  const renderRes = linkProgram(gl, VERT_SRC, RENDER_FRAG_SRC, 'ren');
  if (!renderRes.prog) {
    gl.deleteProgram(stepRes.prog);
    gl.deleteProgram(brushRes.prog);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { engine: null, reason: renderRes.err };
  }
  const stepProg = stepRes.prog;
  const brushProg = brushRes.prog;
  const renderProg = renderRes.prog;

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const blank = new Uint8Array(size * size * 4);
  function makeStateTex() {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Explicit zeroed buffer avoids uninitialized FBO quirks on some WebKit/ANGLE builds
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    return tex;
  }

  function makeFbo(tex) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return fbo;
  }

  const textures = [makeStateTex(), makeStateTex()];
  const fbos = [makeFbo(textures[0]), makeFbo(textures[1])];
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[0]);
  const fboStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (fboStatus !== gl.FRAMEBUFFER_COMPLETE) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { engine: null, reason: `fbo-${fboStatus.toString(16)}` };
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let current = 0;
  const stepLocPos = gl.getAttribLocation(stepProg, 'a_pos');
  const stepLocState = gl.getUniformLocation(stepProg, 'u_state');
  const stepLocSize = gl.getUniformLocation(stepProg, 'u_size');

  const brushLocPos = gl.getAttribLocation(brushProg, 'a_pos');
  const brushLocState = gl.getUniformLocation(brushProg, 'u_state');
  const brushLocSize = gl.getUniformLocation(brushProg, 'u_size');
  const brushLocCenter = gl.getUniformLocation(brushProg, 'u_center');
  const brushLocRadius = gl.getUniformLocation(brushProg, 'u_radius');
  const brushLocSeed = gl.getUniformLocation(brushProg, 'u_seed');

  const renderLocPos = gl.getAttribLocation(renderProg, 'a_pos');
  const renderLocState = gl.getUniformLocation(renderProg, 'u_state');
  const renderLocSize = gl.getUniformLocation(renderProg, 'u_size');
  const renderLocDead = gl.getUniformLocation(renderProg, 'u_dead');
  const renderLocAlive = gl.getUniformLocation(renderProg, 'u_alive');

  function bindQuad(loc) {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  function randomize() {
    const data = buildRandomRGBA(size * size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[current]);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }

  function applyCircleBrush(gx, gy, radius) {
    const next = 1 - current;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[next]);
    gl.viewport(0, 0, size, size);
    gl.useProgram(brushProg);
    bindQuad(brushLocPos);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[current]);
    gl.uniform1i(brushLocState, 0);
    gl.uniform1f(brushLocSize, size);
    gl.uniform2f(brushLocCenter, gx + 0.5, gy + 0.5);
    gl.uniform1f(brushLocRadius, radius);
    gl.uniform1f(brushLocSeed, Math.random() * 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    current = next;
  }

  function step() {
    const next = 1 - current;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[next]);
    gl.viewport(0, 0, size, size);
    gl.useProgram(stepProg);
    bindQuad(stepLocPos);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[current]);
    gl.uniform1i(stepLocState, 0);
    gl.uniform1f(stepLocSize, size);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    current = next;
  }

  function render(palette) {
    const alive = palette && typeof palette.rgb === 'function' ? palette.rgb('bright') : ALIVE_RGB;
    const dead = palette && typeof palette.rgb === 'function' ? palette.rgb('bg') : DEAD_RGB;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, size, size);
    gl.useProgram(renderProg);
    bindQuad(renderLocPos);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[current]);
    gl.uniform1i(renderLocState, 0);
    gl.uniform1f(renderLocSize, size);
    gl.uniform3f(renderLocDead, dead[0] / 255, dead[1] / 255, dead[2] / 255);
    gl.uniform3f(renderLocAlive, alive[0] / 255, alive[1] / 255, alive[2] / 255);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function destroy() {
    gl.deleteBuffer(quadBuf);
    gl.deleteTexture(textures[0]);
    gl.deleteTexture(textures[1]);
    gl.deleteFramebuffer(fbos[0]);
    gl.deleteFramebuffer(fbos[1]);
    gl.deleteProgram(stepProg);
    gl.deleteProgram(brushProg);
    gl.deleteProgram(renderProg);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  randomize();
  render();

  return { engine: { mode: 'webgl', reason: '', canvas, randomize, applyCircleBrush, step, render, destroy }, reason: '' };
}

function packRGBA32(rgb) {
  return new Uint32Array(new Uint8Array([rgb[0], rgb[1], rgb[2], 255]).buffer)[0];
}

function createCpuEngine(size, reason = '') {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imageData = ctx && typeof ctx.createImageData === 'function'
    ? ctx.createImageData(size, size)
    : { data: new Uint8Array(size * size * 4) };
  const pixels32 = new Uint32Array(imageData.data.buffer);
  let alive32 = packRGBA32(ALIVE_RGB);
  let dead32 = packRGBA32(DEAD_RGB);
  let lastAliveHex = '';
  let lastDeadHex = '';

  // Padded (size + 2)^2 grid eliminates modulo and branches inside the hot loop
  const stride = size + 2;
  let current = new Uint8Array(stride * stride);
  let next = new Uint8Array(stride * stride);

  function randomize() {
    current.fill(0);
    for (let y = 1; y <= size; y++) {
      const row = y * stride;
      for (let x = 1; x <= size; x++) {
        current[row + x] = Math.random() < FILL_DENSITY ? 1 : 0;
      }
    }
  }

  function applyCircleBrush(gx, gy, radius) {
    const rCeil = Math.ceil(radius + 0.5);
    const inner = radius - 0.5;
    const outer = radius + 0.5;
    const x0 = Math.max(0, Math.floor(gx - rCeil));
    const x1 = Math.min(size - 1, Math.ceil(gx + rCeil));
    const y0 = Math.max(0, Math.floor(gy - rCeil));
    const y1 = Math.min(size - 1, Math.ceil(gy + rCeil));

    for (let py = y0; py <= y1; py++) {
      const dy = py - gy;
      const row = (py + 1) * stride + 1;
      for (let px = x0; px <= x1; px++) {
        const dx = px - gx;
        const dist = Math.hypot(dx, dy);
        if (dist < inner) {
          current[row + px] = 0;
        } else if (dist <= outer) {
          current[row + px] = Math.random() < RIM_DENSITY ? 1 : 0;
        }
      }
    }
  }

  function writePatch(x, y, w, h, cells) {
    for (let dy = 0; dy < h; dy++) {
      const py = y + dy;
      if (py < 0 || py >= size) continue;
      const row = (py + 1) * stride + 1;
      for (let dx = 0; dx < w; dx++) {
        const px = x + dx;
        if (px < 0 || px >= size) continue;
        current[row + px] = cells[dy * w + dx] ? 1 : 0;
      }
    }
  }

  function syncBorders() {
    const last = size;
    const topSrc = stride;
    const botSrc = last * stride;
    const topDst = 0;
    const botDst = (last + 1) * stride;
    // Copy bottom row into top ghost row and top row into bottom ghost row
    current.copyWithin(topDst + 1, botSrc + 1, botSrc + last + 1);
    current.copyWithin(botDst + 1, topSrc + 1, topSrc + last + 1);
    // Copy left/right columns into ghost columns
    for (let y = 0; y <= last + 1; y++) {
      const r = y * stride;
      current[r] = current[r + last];
      current[r + last + 1] = current[r + 1];
    }
  }

  function step() {
    syncBorders();
    for (let y = 1; y <= size; y++) {
      const row = y * stride;
      const rowM = row - stride;
      const rowP = row + stride;
      for (let x = 1; x <= size; x++) {
        const n =
          current[rowM + x - 1] + current[rowM + x] + current[rowM + x + 1] +
          current[row + x - 1] + current[row + x + 1] +
          current[rowP + x - 1] + current[rowP + x] + current[rowP + x + 1];
        next[row + x] = (n === 3 || (n === 2 && current[row + x])) ? 1 : 0;
      }
    }
    const tmp = current;
    current = next;
    next = tmp;
  }

  function render(palette) {
    if (palette && typeof palette.rgb === 'function') {
      if (palette.bright !== lastAliveHex) {
        lastAliveHex = palette.bright;
        alive32 = packRGBA32(palette.rgb('bright'));
      }
      if (palette.bg !== lastDeadHex) {
        lastDeadHex = palette.bg;
        dead32 = packRGBA32(palette.rgb('bg'));
      }
    }
    // Flip Y so CPU fallback matches WebGL origin (y=0 bottom)
    for (let y = 0; y < size; y++) {
      const srcRow = (size - y) * stride + 1;
      const dstRow = y * size;
      for (let x = 0; x < size; x++) {
        pixels32[dstRow + x] = current[srcRow + x] ? alive32 : dead32;
      }
    }
    if (ctx && typeof ctx.putImageData === 'function') {
      ctx.putImageData(imageData, 0, 0);
    }
  }

  function destroy() {}

  randomize();
  render();
  return { mode: 'cpu', reason, canvas, randomize, applyCircleBrush, writePatch, step, render, destroy };
}

export class LifeApp {
  constructor(fw) {
    this.fw = fw;
    const glSize = fw.demo ? DEMO_GRID : PLAY_GRID;
    const glAttempt = createWebGLEngine(glSize);
    if (glAttempt.engine) {
      this.gridSize = glSize;
      this.engine = glAttempt.engine;
    } else {
      this.gridSize = fw.demo ? DEMO_GRID : CPU_PLAY_GRID;
      this.engine = createCpuEngine(this.gridSize, glAttempt.reason);
    }
    this.brushRadius = (this.gridSize * BRUSH_DIAMETER_FRAC) / 2;
    this.generation = 0;
    this.stepAccum = 0;
    this.demoSwipeTimer = 0;
    this.demoSwipe = null;
    this.lastHudKey = '';
    this.lastTouchText = '—';

    const engineLabel = this.engine.mode === 'webgl'
      ? 'GLSL'
      : `CPU (${this.engine.reason || 'fallback'})`;

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Grid</span>
          <span class="fw-value" data-grid>${this.gridSize}×${this.gridSize}</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Gen</span>
          <span class="fw-value" data-gen>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Engine</span>
          <span class="fw-value" data-engine>${engineLabel}</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Touch</span>
          <span class="fw-value" data-touch>—</span>
        </div>
      </div>
    `;
    this.genEl = fw.hud.querySelector('[data-gen]');
    this.touchEl = fw.hud.querySelector('[data-touch]');
    this.updateHud();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, fingers),
      demo: {
        enter: () => this.resetDemo(),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  updateHud() {
    const key = `${this.generation}|${this.lastTouchText}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.genEl) this.genEl.textContent = String(this.generation);
    if (this.touchEl) this.touchEl.textContent = this.lastTouchText;
  }

  resetDemo() {
    this.generation = 0;
    this.stepAccum = 0;
    // Start first swipe fairly soon after appearing, then every 5s
    this.demoSwipeTimer = DEMO_SWIPE_INTERVAL - 1.5;
    this.demoSwipe = null;
    this.engine.randomize();
    this.engine.render();
  }

  startDemoSwipe() {
    const w = this.fw.width;
    const h = this.fw.height;
    const margin = 80;
    const x0 = margin + Math.random() * (w - margin * 2);
    const y0 = margin + Math.random() * (h - margin * 2);
    let x1 = x0;
    let y1 = y0;
    for (let i = 0; i < 8; i++) {
      x1 = margin + Math.random() * (w - margin * 2);
      y1 = margin + Math.random() * (h - margin * 2);
      if (Math.hypot(x1 - x0, y1 - y0) >= w * 0.38) break;
    }
    this.demoSwipe = {
      x0,
      y0,
      x1,
      y1,
      age: 0,
      duration: 0.7 + Math.random() * 0.55,
    };
  }

  applyTouchCircle(tx, ty) {
    const g = this.gridSize;
    if (tx < 0 || tx >= this.fw.width || ty < 0 || ty >= this.fw.height) return null;
    const gx = Math.floor((tx / this.fw.width) * g);
    // Flip Y so canvas top matches WebGL texture top
    const gy = g - 1 - Math.floor((ty / this.fw.height) * g);
    this.engine.applyCircleBrush(gx, gy, this.brushRadius);
    return { gx, gy };
  }

  blit() {
    const { ctx, width, height } = this.fw;
    ctx.save();
    if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.engine.canvas, 0, 0, width, height);
    ctx.restore();
  }

  drawPlay(dt, fingers) {
    const isCpu = this.engine.mode === 'cpu';
    let dirty = false;

    // Advance simulation FIRST so newly drawn rim pixels stay visible on this frame
    this.stepAccum += dt;
    if (isCpu) {
      if (this.stepAccum >= PLAY_STEP_INTERVAL) {
        this.stepAccum %= PLAY_STEP_INTERVAL;
        this.engine.step();
        this.generation += 1;
        dirty = true;
      }
    } else {
      while (this.stepAccum >= PLAY_STEP_INTERVAL) {
        this.stepAccum -= PLAY_STEP_INTERVAL;
        this.engine.step();
        this.generation += 1;
        dirty = true;
      }
    }

    if (fingers.touches.length > 0) {
      let lastHit = null;
      for (const t of fingers.touches) {
        const hit = this.applyTouchCircle(t.x, t.y);
        if (hit) lastHit = hit;
      }
      this.lastTouchText = lastHit ? `${lastHit.gx},${lastHit.gy}` : 'out';
      dirty = true;
    } else {
      this.lastTouchText = '—';
    }

    const pal = this.fw.palette;
    const palKey = pal ? `${pal.bright}|${pal.bg}` : '';
    if (palKey !== this.lastPaletteKey) {
      this.lastPaletteKey = palKey;
      dirty = true;
    }

    if (!isCpu || dirty) {
      this.engine.render(pal);
    }
    this.updateHud();
    this.blit();
  }

  drawDemo(dt) {
    const isCpu = this.engine.mode === 'cpu';
    let dirty = false;

    this.stepAccum += dt;
    if (isCpu) {
      if (this.stepAccum >= DEMO_STEP_INTERVAL) {
        this.stepAccum %= DEMO_STEP_INTERVAL;
        this.engine.step();
        this.generation += 1;
        dirty = true;
      }
    } else {
      while (this.stepAccum >= DEMO_STEP_INTERVAL) {
        this.stepAccum -= DEMO_STEP_INTERVAL;
        this.engine.step();
        this.generation += 1;
        dirty = true;
      }
    }

    if (this.demoSwipe) {
      this.demoSwipe.age += dt;
      const p = Math.min(1, this.demoSwipe.age / this.demoSwipe.duration);
      const sx = this.demoSwipe.x0 + (this.demoSwipe.x1 - this.demoSwipe.x0) * p;
      const sy = this.demoSwipe.y0 + (this.demoSwipe.y1 - this.demoSwipe.y0) * p;
      this.applyTouchCircle(sx, sy);
      dirty = true;
      if (p >= 1) this.demoSwipe = null;
    } else {
      this.demoSwipeTimer += dt;
      if (this.demoSwipeTimer >= DEMO_SWIPE_INTERVAL) {
        this.demoSwipeTimer -= DEMO_SWIPE_INTERVAL;
        this.startDemoSwipe();
      }
    }

    const pal = this.fw.palette;
    const palKey = pal ? `${pal.bright}|${pal.bg}` : '';
    if (palKey !== this.lastPaletteKey) {
      this.lastPaletteKey = palKey;
      dirty = true;
    }

    if (!isCpu || dirty) {
      this.engine.render(pal);
    }
    this.blit();
  }

  destroy() {
    this.engine.destroy();
  }
}

export const APP_OPTIONS = {
  title: 'Life',
  backUrl: '../',
  paletteKey: 'life',
};
