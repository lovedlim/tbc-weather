import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { DayCard } from "./DayCard";
import type { DayForecast, WeatherCardProps, WeatherType } from "../types";

const EMOJI_TO_TYPE: Record<string, WeatherType> = {
  "☀️": "clear",
  "⛅": "partly",
  "☁️": "cloudy",
  "🌧": "rain",
  "❄️": "snow",
};

const FONT =
  "'Pretendard Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

function buildModel(data: WeatherCardProps) {
  const days: DayForecast[] = (data.days || []).map((d) => ({
    ...d,
    type: EMOJI_TO_TYPE[d.icon] ?? "clear",
  }));
  const highs = days.map((d) => d.tmax);
  const lows = days.map((d) => d.tmin);
  const min = lows.length ? Math.min(...lows) : 0;
  const max = highs.length ? Math.max(...highs) : 1;
  return {
    title: data.title ?? "주간 날씨",
    source: data.source ?? "live",
    days,
    range: { min, max: max === min ? min + 1 : max },
  };
}

export const WeatherCard: React.FC<WeatherCardProps> = (props) => {
  const { width, height, fps } = useVideoConfig();

  const model = buildModel(props);
  const { days, range } = model;
  const n = days.length;

  // scene.js와 동일한 상수
  const T_stagger = 0.3;
  const marginX = 56;
  const top = 124;
  const bottom = height - 40;
  const gap = 12;
  const rowH = n > 0 ? (bottom - top - gap * (n - 1)) / n : 0;
  const panelX = marginX;
  const panelW = width - marginX * 2;
  const trackX = panelX + panelW * 0.5;
  const trackW = panelW * 0.5 - 156;

  return (
    <AbsoluteFill>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          {/* 배경 그라데이션 */}
          <linearGradient id="bg" x1="0" y1="0" x2={width} y2={height} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1c4fa0" />
            <stop offset="55%" stopColor="#163a78" />
            <stop offset="100%" stopColor="#0b1f46" />
          </linearGradient>
          {/* 대각 광택 */}
          <linearGradient id="sheen" x1="0" y1="0" x2={width} y2={height * 0.6} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          {/* 비네팅 */}
          <radialGradient
            id="vig"
            cx={width / 2}
            cy={height * 0.55}
            r={height * 0.9}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.35)" />
          </radialGradient>
        </defs>

        {/* 배경 */}
        <rect width={width} height={height} fill="url(#bg)" />
        <rect width={width} height={height} fill="url(#sheen)" />
        <rect width={width} height={height} fill="url(#vig)" />

        {/* 타이틀 왼쪽 강조 바 */}
        <rect x={marginX} y={40} width={11} height={50} rx={3} ry={3} fill="#ffd24a" />

        {/* 타이틀 */}
        <text
          x={marginX + 28}
          y={84}
          fill="#ffffff"
          fontFamily={FONT}
          fontSize={50}
          fontWeight={800}
          textAnchor="start"
          dominantBaseline="alphabetic"
        >
          {model.title}
        </text>

        {/* "단위 ℃" */}
        <text
          x={width - marginX}
          y={80}
          fill="rgba(255,255,255,0.7)"
          fontFamily={FONT}
          fontSize={24}
          fontWeight={600}
          textAnchor="end"
          dominantBaseline="alphabetic"
        >
          단위 ℃
        </text>

        {/* 타이틀 구분선 */}
        <line
          x1={marginX}
          y1={104}
          x2={width - marginX}
          y2={104}
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={1}
        />

        {/* 날씨 카드 */}
        {days.map((day, i) => {
          const rowTop = top + i * (rowH + gap);
          const startFrame = Math.round(i * T_stagger * fps);
          return (
            <DayCard
              key={day.date}
              day={day}
              index={i}
              isToday={i === 0}
              rowTop={rowTop}
              rowH={rowH}
              panelX={panelX}
              panelW={panelW}
              trackX={trackX}
              trackW={trackW}
              range={range}
              startFrame={startFrame}
            />
          );
        })}

        {/* 예시 데이터 표시 */}
        {model.source === "sample" && (
          <text
            x={width - marginX}
            y={46}
            fill="rgba(255,255,255,0.55)"
            fontFamily={FONT}
            fontSize={20}
            fontWeight={600}
            textAnchor="end"
            dominantBaseline="alphabetic"
          >
            예시 데이터
          </text>
        )}
      </svg>
    </AbsoluteFill>
  );
};
