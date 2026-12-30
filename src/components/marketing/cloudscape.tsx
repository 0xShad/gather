"use client";

import { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const vertexShaderGLSL = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShaderGLSL = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_colorBottom;
uniform vec3 u_colorMid;
uniform vec3 u_colorTop;
uniform float u_speed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p, float t) {
  float v = 0.0;
  float a = 0.5;
  float fi = 0.0;
  mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);

  for (int i = 0; i < 6; i++) {
    vec2 morph = vec2(sin(t * 0.5 + fi), cos(t * 0.3 - fi)) * 0.05;
    v += a * noise(p + morph);
    p = rot * p * 2.0;
    a *= 0.5;
    fi += 1.0;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float t = u_time * u_speed;
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (uv - 0.5) * aspect;

  vec2 wind = vec2(t * 0.1, t * 0.02);

  float pattern = fbm(p * 2.2 - wind, t);

  float bandLow = smoothstep(0.3, 0.65, pattern);
  float bandHigh = smoothstep(0.7, 0.95, pattern);

  vec3 color = mix(u_colorBottom, u_colorMid, bandLow);
  color = mix(color, u_colorTop, bandHigh);

  gl_FragColor = vec4(color, 1.0);
}
`;

export interface CloudscapeProps extends React.HTMLAttributes<HTMLDivElement> {
  colorBottom?: string;
  colorMid?: string;
  colorTop?: string;
  speed?: number;
  height?: string;
}

const DEFAULT_COLOR = "#0d1117";
const COLOR_HEX_PATTERN = /^#?[0-9a-fA-F]{6}$/;

function normalizeHexColor(value: string, fallback: string) {
  const trimmed = value.trim();
  if (!COLOR_HEX_PATTERN.test(trimmed)) {
    return fallback;
  }
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

function hexToRgbNormalized(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex, DEFAULT_COLOR).replace("#", "");
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export function Cloudscape({
  colorBottom = "#87ceeb",
  colorMid = "#f8f8f8",
  colorTop = "#ffffff",
  speed = 1,
  height = "100%",
  className,
  style,
  ...props
}: CloudscapeProps) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const settings = useMemo(
    () => ({
      colorBottom,
      colorMid,
      colorTop,
      speed,
    }),
    [colorBottom, colorMid, colorTop, speed]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) {
      return;
    }

    let animationFrameId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let gl: WebGLRenderingContext | null = null;
    let screenQuadVertexBuffer: WebGLBuffer | null = null;
    let glProgram: WebGLProgram | null = null;
    let vertexShaderObject: WebGLShader | null = null;
    let fragmentShaderObject: WebGLShader | null = null;

    try {
      gl = canvas.getContext("webgl", { antialias: true, alpha: true });
      if (!gl) {
        return;
      }

      const compileGLSLShader = (type: number, source: string) => {
        if (!gl) return null;
        const shader = gl.createShader(type);
        if (!shader) {
          return null;
        }
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      vertexShaderObject = compileGLSLShader(gl.VERTEX_SHADER, vertexShaderGLSL);
      fragmentShaderObject = compileGLSLShader(gl.FRAGMENT_SHADER, fragmentShaderGLSL);
      if (!vertexShaderObject || !fragmentShaderObject) {
        return;
      }

      glProgram = gl.createProgram();
      if (!glProgram) {
        return;
      }

      gl.attachShader(glProgram, vertexShaderObject);
      gl.attachShader(glProgram, fragmentShaderObject);
      gl.linkProgram(glProgram);

      if (!gl.getProgramParameter(glProgram, gl.LINK_STATUS)) {
        gl.deleteProgram(glProgram);
        gl.deleteShader(vertexShaderObject);
        gl.deleteShader(fragmentShaderObject);
        return;
      }

      gl.useProgram(glProgram);

      const vertexPositionAttribLocation = gl.getAttribLocation(glProgram, "position");
      screenQuadVertexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, screenQuadVertexBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      gl.enableVertexAttribArray(vertexPositionAttribLocation);
      gl.vertexAttribPointer(vertexPositionAttribLocation, 2, gl.FLOAT, false, 0, 0);

      const resolutionUniformLocation = gl.getUniformLocation(glProgram, "u_resolution");
      const timeUniformLocation = gl.getUniformLocation(glProgram, "u_time");
      const colorBottomUniformLocation = gl.getUniformLocation(glProgram, "u_colorBottom");
      const colorMidUniformLocation = gl.getUniformLocation(glProgram, "u_colorMid");
      const colorTopUniformLocation = gl.getUniformLocation(glProgram, "u_colorTop");
      const speedUniformLocation = gl.getUniformLocation(glProgram, "u_speed");

      if (
        !resolutionUniformLocation ||
        !timeUniformLocation ||
        !colorBottomUniformLocation ||
        !colorMidUniformLocation ||
        !colorTopUniformLocation ||
        !speedUniformLocation
      ) {
        return;
      }

      const resize = () => {
        if (!gl) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const { width, height: hostHeight } = host.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(hostHeight * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(resolutionUniformLocation, canvas.width, canvas.height);
      };

      resize();
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
      }

      const start = performance.now();

      const drawFrame = (now: number) => {
        if (!gl) return;
        const elapsedSec = (now - start) / 1000;

        const colorBottomRgb = hexToRgbNormalized(settings.colorBottom);
        const colorMidRgb = hexToRgbNormalized(settings.colorMid);
        const colorTopRgb = hexToRgbNormalized(settings.colorTop);

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.uniform1f(timeUniformLocation, elapsedSec);
        gl.uniform3f(
          colorBottomUniformLocation,
          colorBottomRgb[0],
          colorBottomRgb[1],
          colorBottomRgb[2]
        );
        gl.uniform3f(colorMidUniformLocation, colorMidRgb[0], colorMidRgb[1], colorMidRgb[2]);
        gl.uniform3f(colorTopUniformLocation, colorTopRgb[0], colorTopRgb[1], colorTopRgb[2]);
        gl.uniform1f(speedUniformLocation, settings.speed);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };

      if (prefersReducedMotion) {
        drawFrame(start);
      } else {
        const render = (now: number) => {
          drawFrame(now);
          animationFrameId = requestAnimationFrame(render);
        };
        animationFrameId = requestAnimationFrame(render);
      }
    } catch {
      // Degrade gracefully when WebGL is unavailable or restricted
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (gl) {
        if (screenQuadVertexBuffer) gl.deleteBuffer(screenQuadVertexBuffer);
        if (glProgram) gl.deleteProgram(glProgram);
        if (vertexShaderObject) gl.deleteShader(vertexShaderObject);
        if (fragmentShaderObject) gl.deleteShader(fragmentShaderObject);
      }
    };
  }, [prefersReducedMotion, settings]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none relative flex w-full items-center overflow-hidden bg-transparent",
        className
      )}
      style={{ height, containerType: "size", ...style }}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ width: "100%", height: "100%", display: "block" }}
      />
    </div>
  );
}

export default Cloudscape;
