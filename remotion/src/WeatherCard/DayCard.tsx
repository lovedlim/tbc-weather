import React from "react";
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { WeatherIcon } from "./icons";
import type { DayForecast } from "../types";

interface DayCardProps {
  day: DayForecast;
  index: number;
  isToday: boolean;
  rowTop: number;
  rowH: number;
  panelX: number;
  panelW: number;
  trackX: number;
  trackW: number;
  range: { min: number; max: number };
  startFrame: number;
}

const FONT =
  "'Pretendard Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

function fmtDate(yyyymmdd: string) {
  const m = Number(yyyymmdd.slice(4, 6));
  const d = Number(yyyymmdd.slice(6, 8));
  return `${m}.${d}`;
}

export const DayCard: React.FC<DayCardProps> = ({
  day,
  index,
  isToday,
  rowTop,
  rowH,
  panelX,
  panelW,
  trackX,
  trackW,
  range,
  startFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const T_rise = 0.55;
  const T_barDelay = 0.32;
  const T_barDur = 0.6;

  const riseProgress = interpolate(frame, [startFrame, startFrame + T_rise * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const alpha = interpolate(frame, [startFrame, startFrame + T_rise * 0.8 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const offsetY = (1 - riseProgress) * 34;

  const barStartFrame = startFrame + (T_barDelay) * fps;
  const barFill = interpolate(frame, [barStartFrame, barStartFrame + T_barDur * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const labelAlpha = Math.min(1, barFill * 1.3);

  const cy = rowTop + rowH / 2;

  const tempToX = (temp: number) =>
    trackX + ((temp - range.min) / (range.max - range.min)) * trackW;

  const x1 = tempToX(day.tmin);
  const x2 = tempToX(day.tmax);
  const barH = 13;
  const barActualW = Math.max(barH, (x2 - x1)) * barFill;

  const dowColor =
    day.dow === "일" ? "#ff9a9a" : day.dow === "토" ? "#9ec3ff" : "#ffffff";

  const tag = isToday ? "오늘" : index === 1 ? "내일" : null;
  const iconSize = rowH * 0.62;
  const iconCx = panelX + 300;

  if (riseProgress <= 0) return null;

  return (
    <g opacity={alpha} transform={`translate(0, ${offsetY})`}>
      {/* 패널 배경 */}
      <rect
        x={panelX}
        y={rowTop}
        width={panelW}
        height={rowH}
        rx={16}
        ry={16}
        fill={isToday ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.09)"}
        stroke={isToday ? "rgba(255,210,74,0.55)" : "rgba(255,255,255,0.14)"}
        strokeWidth={isToday ? 2 : 1}
      />

      {/* 오늘 강조 좌측 바 */}
      {isToday && (
        <rect x={panelX} y={rowTop + 10} width={6} height={rowH - 20} rx={3} ry={3} fill="#ffd24a" />
      )}

      {/* 요일 */}
      <text
        x={panelX + 30}
        y={cy}
        dominantBaseline="middle"
        textAnchor="start"
        fill={dowColor}
        fontFamily={FONT}
        fontSize={44}
        fontWeight={800}
      >
        {day.dow}
      </text>

      {/* 날짜 */}
      <text
        x={panelX + 84}
        y={cy + 1}
        dominantBaseline="middle"
        textAnchor="start"
        fill="rgba(255,255,255,0.72)"
        fontFamily={FONT}
        fontSize={24}
        fontWeight={600}
      >
        {fmtDate(day.date)}
      </text>

      {/* 오늘/내일 pill */}
      {tag && (
        <g>
          <rect
            x={panelX + 150}
            y={cy - 16}
            width={isToday ? 64 : 56}
            height={32}
            rx={16}
            ry={16}
            fill={isToday ? "#ffd24a" : "rgba(255,255,255,0.22)"}
          />
          <text
            x={panelX + 150 + (isToday ? 32 : 28)}
            y={cy + 1}
            dominantBaseline="middle"
            textAnchor="middle"
            fill={isToday ? "#16356e" : "#ffffff"}
            fontFamily={FONT}
            fontSize={18}
            fontWeight={700}
          >
            {tag}
          </text>
        </g>
      )}

      {/* 아이콘 배지 */}
      <circle cx={iconCx} cy={cy} r={rowH * 0.36} fill="rgba(0,0,0,0.16)" />

      {/* 날씨 아이콘 (SVG foreignObject로 React 컴포넌트 embed) */}
      <foreignObject
        x={iconCx - iconSize / 2}
        y={cy - iconSize / 2}
        width={iconSize}
        height={iconSize}
        overflow="visible"
      >
        <WeatherIcon type={day.type} size={iconSize} startFrame={startFrame} />
      </foreignObject>

      {/* 상태 텍스트 */}
      <text
        x={panelX + 360}
        y={cy}
        dominantBaseline="middle"
        textAnchor="start"
        fill="#ffffff"
        fontFamily={FONT}
        fontSize={30}
        fontWeight={700}
      >
        {day.status}
      </text>

      {/* 기온 막대 트랙 */}
      <rect
        x={trackX}
        y={cy - barH / 2}
        width={trackW}
        height={barH}
        rx={barH / 2}
        ry={barH / 2}
        fill="rgba(255,255,255,0.14)"
      />

      {/* 기온 막대 채우기 */}
      {barActualW > 0.5 && (
        <>
          <defs>
            <linearGradient id={`barGrad_${index}`} x1={x1} y1={0} x2={Math.max(x2, x1 + barH)} y2={0} gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5aa9ff" />
              <stop offset="100%" stopColor="#ff7a52" />
            </linearGradient>
          </defs>
          <rect
            x={x1}
            y={cy - barH / 2}
            width={barActualW}
            height={barH}
            rx={barH / 2}
            ry={barH / 2}
            fill={`url(#barGrad_${index})`}
          />
        </>
      )}

      {/* 최저/최고 기온 */}
      <g opacity={alpha * labelAlpha}>
        <text
          x={x1 - 18}
          y={cy}
          dominantBaseline="middle"
          textAnchor="end"
          fill="#7cc0ff"
          fontFamily={FONT}
          fontSize={34}
          fontWeight={800}
        >
          {day.tmin}°
        </text>
        <text
          x={Math.max(x2, x1 + barH) + 18}
          y={cy}
          dominantBaseline="middle"
          textAnchor="start"
          fill="#ff9173"
          fontFamily={FONT}
          fontSize={34}
          fontWeight={800}
        >
          {day.tmax}°
        </text>
      </g>
    </g>
  );
};
