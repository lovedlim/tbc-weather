import React from "react";
import { Composition, getInputProps, continueRender, delayRender, staticFile } from "remotion";
import { WeatherCard } from "./WeatherCard";
import type { WeatherCardProps } from "./types";

// scene.js와 동일한 타이밍 상수
const T_stagger = 0.3;
const T_rise = 0.55;
const T_barDelay = 0.32;
const T_barDur = 0.6;
const T_hold = 1.6;

function sceneDuration(n: number): number {
  const lastStart = Math.max(0, n - 1) * T_stagger;
  return lastStart + T_barDelay + T_barDur + T_hold;
}

// 기본 예시 데이터 (서버 없이도 Studio 에서 미리 볼 수 있도록)
const SAMPLE_DAYS: WeatherCardProps["days"] = [
  { date: "20260623", dow: "월", icon: "⛅", status: "구름많음", tmax: 32, tmin: 23 },
  { date: "20260624", dow: "화", icon: "🌧", status: "비", tmax: 33, tmin: 24 },
  { date: "20260625", dow: "수", icon: "🌧", status: "소나기", tmax: 33, tmin: 25 },
  { date: "20260626", dow: "목", icon: "⛅", status: "구름많음", tmax: 34, tmin: 26 },
  { date: "20260627", dow: "금", icon: "☀️", status: "맑음", tmax: 33, tmin: 26 },
];

// CLI render 시 --props '{"lat":"37.5665","lon":"126.9780"}' 로 위치 지정 가능
const inputProps = getInputProps() as { lat?: string; lon?: string; days?: WeatherCardProps["days"]; source?: string };

// 날씨 데이터 fetch (로컬 서버 → 실패 시 샘플)
async function fetchDays(): Promise<{ days: WeatherCardProps["days"]; source: string }> {
  // CLI props 로 직접 days 주입된 경우
  if (inputProps.days && inputProps.days.length > 0) {
    return { days: inputProps.days, source: inputProps.source ?? "live" };
  }

  const lat = inputProps.lat ?? "37.5665";
  const lon = inputProps.lon ?? "126.9780";

  try {
    const res = await fetch(`http://localhost:3000/api/forecast?lat=${lat}&lon=${lon}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json() as { days: WeatherCardProps["days"]; source: string };
    return { days: data.days, source: data.source ?? "live" };
  } catch {
    console.warn("[remotion] 날씨 서버 연결 실패 → 예시 데이터 사용");
    return { days: SAMPLE_DAYS, source: "sample" };
  }
}

export const RemotionRoot: React.FC = () => {
  const [props, setProps] = React.useState<WeatherCardProps>({
    days: SAMPLE_DAYS,
    source: "sample",
    title: "주간 날씨",
  });

  const [handle] = React.useState(() => delayRender("날씨 데이터 로드 중"));

  React.useEffect(() => {
    fetchDays().then(({ days, source }) => {
      setProps({ days, source, title: "주간 날씨" });
      continueRender(handle);
    });
  }, [handle]);

  const fps = 30;
  const durationInFrames = Math.ceil(sceneDuration(props.days.length) * fps);

  return (
    <Composition
      id="WeatherCard"
      component={WeatherCard as unknown as React.ComponentType<Record<string, unknown>>}
      durationInFrames={durationInFrames}
      fps={fps}
      width={1280}
      height={720}
      defaultProps={props as unknown as Record<string, unknown>}
    />
  );
};
