import React from "react";
import { useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { WeatherType } from "../types";

// ── 공통 이징 ────────────────────────────────────────────────────────────
const easeBack = (p: number): number => {
  const c = 1.70158 + 1;
  const x = Math.max(0, Math.min(1, p));
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};

// ── 태양 ─────────────────────────────────────────────────────────────────
const Sun: React.FC<{ size: number; t: number; popScale: number }> = ({ size, t, popScale }) => {
  const rotateDeg = ((t * 0.25) / (Math.PI * 2)) * 360;
  const r = size * 0.26;
  const rays = Array.from({ length: 12 }, (_, i) => i);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      overflow="visible"
      style={{ transform: `scale(${popScale})`, overflow: "visible" }}
    >
      <g transform={`rotate(${rotateDeg})`}>
        {rays.map((i) => (
          <line
            key={i}
            x1={0}
            y1={-(r * 1.45)}
            x2={0}
            y2={-(r * 1.85)}
            stroke="#ffd24a"
            strokeWidth={size * 0.05}
            strokeLinecap="round"
            transform={`rotate(${(360 / 12) * i})`}
          />
        ))}
      </g>
      <defs>
        <radialGradient id="sunGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff3a8" />
          <stop offset="100%" stopColor="#ffb330" />
        </radialGradient>
      </defs>
      <circle cx={0} cy={0} r={r} fill="url(#sunGrad)" />
    </svg>
  );
};

// ── 구름 경로 (reusable SVG path string) ─────────────────────────────────
const CloudShape: React.FC<{
  cx: number;
  cy: number;
  w: number;
  dark?: boolean;
  withShadow?: boolean;
}> = ({ cx, cy, w, dark = false, withShadow = true }) => {
  const h = w * 0.62;
  const fill0 = dark ? "#dbe4f0" : "#ffffff";
  const fill1 = dark ? "#aab8cf" : "#dde6f3";
  const id = `cloudGrad_${dark ? "d" : "l"}_${Math.round(cx)}_${Math.round(cy)}`;

  const d = [
    `M ${cx - w * 0.24} ${cy + h * 0.29}`,
    `A ${w * 0.24} ${w * 0.24} 0 0 1 ${cx - w * 0.24} ${cy + h * 0.05 - w * 0.24}`,
    `A ${w * 0.3} ${w * 0.3} 0 0 1 ${cx - w * 0.02 + w * 0.3} ${cy - h * 0.18}`,
    `A ${w * 0.26} ${w * 0.26} 0 0 1 ${cx + w * 0.28} ${cy - h * 0.05 + w * 0.26}`,
    `L ${cx - w * 0.24} ${cy + h * 0.29}`,
    "Z",
  ].join(" ");

  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1={cy - w * 0.4} x2="0" y2={cy + w * 0.4} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={fill0} />
          <stop offset="100%" stopColor={fill1} />
        </linearGradient>
        {withShadow && (
          <filter id={`shadow_${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy={w * 0.04} stdDeviation={w * 0.04} floodColor="rgba(10,25,55,0.35)" />
          </filter>
        )}
      </defs>
      <path
        d={`
          M ${cx - w * 0.24} ${cy + h * 0.29}
          A ${w * 0.24} ${w * 0.24} 0 0 1 ${cx - w * 0.48} ${cy + h * 0.05}
          A ${w * 0.24} ${w * 0.24} 0 0 1 ${cx - w * 0.24} ${cy + h * 0.05 - w * 0.24}
          A ${w * 0.3} ${w * 0.3} 0 1 1 ${cx + w * 0.02} ${cy - h * 0.48}
          A ${w * 0.26} ${w * 0.26} 0 0 1 ${cx + w * 0.54} ${cy - h * 0.05}
          A ${w * 0.26} ${w * 0.26} 0 0 1 ${cx + w * 0.28} ${cy + h * 0.29}
          Z
        `}
        fill={`url(#${id})`}
        filter={withShadow ? `url(#shadow_${id})` : undefined}
      />
    </>
  );
};

// ── 비 ───────────────────────────────────────────────────────────────────
const Rain: React.FC<{ size: number; t: number; popScale: number }> = ({ size, t, popScale }) => {
  const phase = (t % 0.5) / 0.5;
  const drops = [-1, 0, 1];
  const cx = size / 2;
  const cy = size / 2;
  const cloudW = size * 0.7;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      overflow="visible"
      style={{ transform: `scale(${popScale})`, transformOrigin: "center" }}
    >
      <CloudShape cx={cx} cy={cy - size * 0.08} w={cloudW} dark />
      {drops.map((i) => {
        const x = cx + i * size * 0.18;
        const off = phase * size * 0.18;
        return (
          <line
            key={i}
            x1={x + size * 0.04}
            y1={cy + size * 0.2 + off}
            x2={x - size * 0.02}
            y2={cy + size * 0.34 + off}
            stroke="#6db8ff"
            strokeWidth={size * 0.045}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
};

// ── 눈 ───────────────────────────────────────────────────────────────────
const Snow: React.FC<{ size: number; t: number; popScale: number }> = ({ size, t, popScale }) => {
  const phase = t % 1;
  const dots = [-1, 0, 1];
  const cx = size / 2;
  const cy = size / 2;
  const cloudW = size * 0.7;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      overflow="visible"
      style={{ transform: `scale(${popScale})`, transformOrigin: "center" }}
    >
      <CloudShape cx={cx} cy={cy - size * 0.08} w={cloudW} dark />
      {dots.map((i) => {
        const x = cx + i * size * 0.18;
        const off = phase * size * 0.16;
        return (
          <circle key={i} cx={x} cy={cy + size * 0.24 + off} r={size * 0.035} fill="#eaf4ff" />
        );
      })}
    </svg>
  );
};

// ── 흐림 ─────────────────────────────────────────────────────────────────
const Cloudy: React.FC<{ size: number; popScale: number }> = ({ size, popScale }) => {
  const cx = size / 2;
  const cy = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      overflow="visible"
      style={{ transform: `scale(${popScale})`, transformOrigin: "center" }}
    >
      <CloudShape cx={cx} cy={cy} w={size * 0.7} />
    </svg>
  );
};

// ── 구름+태양 ─────────────────────────────────────────────────────────────
const Partly: React.FC<{ size: number; t: number; popScale: number }> = ({ size, t, popScale }) => {
  const cx = size / 2;
  const cy = size / 2;
  const sunSize = size * 0.78;
  const rotateDeg = ((t * 0.25) / (Math.PI * 2)) * 360;
  const r = sunSize * 0.26;
  const rays = Array.from({ length: 12 }, (_, i) => i);
  const sunCx = cx - size * 0.18;
  const sunCy = cy - size * 0.18;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      overflow="visible"
      style={{ transform: `scale(${popScale})`, transformOrigin: "center" }}
    >
      <defs>
        <radialGradient id="sunGradP" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff3a8" />
          <stop offset="100%" stopColor="#ffb330" />
        </radialGradient>
      </defs>
      <g transform={`translate(${sunCx} ${sunCy}) rotate(${rotateDeg})`}>
        {rays.map((i) => (
          <line
            key={i}
            x1={0} y1={-(r * 1.45)}
            x2={0} y2={-(r * 1.85)}
            stroke="#ffd24a"
            strokeWidth={sunSize * 0.05}
            strokeLinecap="round"
            transform={`rotate(${(360 / 12) * i})`}
          />
        ))}
      </g>
      <circle cx={sunCx} cy={sunCy} r={r} fill="url(#sunGradP)" />
      <CloudShape cx={cx + size * 0.08} cy={cy + size * 0.08} w={size * 0.92 * 0.7} />
    </svg>
  );
};

// ── 내보내기: WeatherIcon ────────────────────────────────────────────────
interface WeatherIconProps {
  type: WeatherType;
  size: number;
  startFrame: number; // 이 카드의 등장 시작 프레임
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({ type, size, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const T_iconPop = 0.45;
  const iconDelayS = 0.1;
  const elapsed = (frame - startFrame) / fps;
  const popProgress = Math.max(0, Math.min(1, (elapsed - iconDelayS) / T_iconPop));
  const popScale = easeBack(popProgress);

  const tSec = frame / fps;

  switch (type) {
    case "clear":
      return <Sun size={size} t={tSec} popScale={popScale} />;
    case "partly":
      return <Partly size={size} t={tSec} popScale={popScale} />;
    case "cloudy":
      return <Cloudy size={size} popScale={popScale} />;
    case "rain":
      return <Rain size={size} t={tSec} popScale={popScale} />;
    case "snow":
      return <Snow size={size} t={tSec} popScale={popScale} />;
    default:
      return <Sun size={size} t={tSec} popScale={popScale} />;
  }
};
