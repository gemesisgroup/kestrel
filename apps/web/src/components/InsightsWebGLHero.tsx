'use client';

import { useEffect, useRef } from 'react';

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_albedo;
uniform sampler2D u_depth;
uniform sampler2D u_normal;
uniform vec2 u_mouse;
uniform vec2 u_res;
uniform vec2 u_imgRes;
uniform float u_time;

vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
  float screenAspect = res.x / max(res.y, 1.0);
  float imgAspect = imgRes.x / max(imgRes.y, 1.0);
  vec2 scale = vec2(1.0);
  if (screenAspect > imgAspect) {
    scale.y = imgAspect / screenAspect;
  } else {
    scale.x = screenAspect / imgAspect;
  }
  return (uv - 0.5) * scale + 0.5;
}

void main() {
  vec2 baseUv = coverUv(v_uv, u_res, u_imgRes);
  // Subtle cinematic camera breathing (4% overscan so parallax edges stay hidden)
  float breath = 0.955 - sin(u_time * 0.45) * 0.005;
  vec2 uv = (baseUv - 0.5) * breath + 0.5;

  float depth = texture(u_depth, uv).r;
  vec2 drift = vec2(sin(u_time * 0.36) * 0.004, cos(u_time * 0.28) * 0.0025);
  vec2 offset = (u_mouse + drift) * (depth - 0.48) * 0.024;
  vec2 pUv = clamp(uv + offset, 0.002, 0.998);

  // Subtle optical lens chromatic dispersion on outer depth planes
  float cAmt = 0.0018 * (0.4 + abs(depth - 0.5) * 1.4);
  vec2 cDir = (pUv - 0.5) * cAmt;
  float r = texture(u_albedo, clamp(pUv + cDir, 0.002, 0.998)).r;
  float g = texture(u_albedo, pUv).g;
  float b = texture(u_albedo, clamp(pUv - cDir, 0.002, 0.998)).b;
  vec3 col = vec3(r, g, b);

  // Living shimmer wave sweeping softly across luminous data points
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  float diag = pUv.x * 1.15 - pUv.y * 0.85;
  float wave = 0.5 + 0.5 * sin(diag * 11.0 - u_time * 1.65);
  float sparkle = smoothstep(0.26, 0.78, luma) * (0.14 * wave);
  col += col * sparkle;

  // Normal-mapped subtle optical glass specular tracking pointer
  vec3 n = texture(u_normal, pUv).rgb * 2.0 - 1.0;
  n = normalize(vec3(n.x, n.y, max(n.z, 0.3)));
  vec3 lightDir = normalize(vec3(u_mouse.x * 1.2 + 0.15, -u_mouse.y * 1.2 + 0.2, 0.85));
  vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, halfVec), 0.0), 28.0);
  col += vec3(0.32, 0.65, 1.0) * spec * 0.16 * (0.35 + depth * 0.65);

  outColor = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'WebGL2 shader compile error');
  }
  return s;
}

export function InsightsWebGLHero({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (!gl) return;

    let rafId = 0;
    let alive = true;
    const target = { x: 0, y: 0 };
    const smooth = { x: 0, y: 0 };
    let imgW = 1536;
    let imgH = 1024;

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const loadTex = (src: string, unit: number, isMain = false) =>
      new Promise<void>((resolve) => {
        const tex = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const img = new Image();
        img.onload = () => {
          if (!alive) return;
          if (isMain) {
            imgW = img.naturalWidth || 1536;
            imgH = img.naturalHeight || 1024;
          }
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          resolve();
        };
        img.src = src;
      });

    gl.uniform1i(gl.getUniformLocation(prog, 'u_albedo'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_depth'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_normal'), 2);

    const uMouse = gl.getUniformLocation(prog, 'u_mouse');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uImgRes = gl.getUniformLocation(prog, 'u_imgRes');
    const uTime = gl.getUniformLocation(prog, 'u_time');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const start = performance.now();

    Promise.all([
      loadTex('/assets/insights_hero.webp', 0, true),
      loadTex('/assets/insights_hero_depth.webp', 1),
      loadTex('/assets/insights_hero_normal.webp', 2),
    ]).then(() => {
      const render = (now: number) => {
        if (!alive) return;
        if (!document.hidden) {
          smooth.x += (target.x - smooth.x) * 0.055;
          smooth.y += (target.y - smooth.y) * 0.055;
          gl.uniform2f(uMouse, smooth.x, smooth.y);
          gl.uniform2f(uRes, canvas.width, canvas.height);
          gl.uniform2f(uImgRes, imgW, imgH);
          gl.uniform1f(uTime, (now - start) * 0.001);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        rafId = requestAnimationFrame(render);
      };
      rafId = requestAnimationFrame(render);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
