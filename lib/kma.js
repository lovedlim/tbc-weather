// 기상청 단기예보(getVilageFcst) 호출 및 날짜별 요약
import { latLonToGrid } from "./grid.js";
import { getBaseDateTime } from "./basetime.js";

const ENDPOINT =
  "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst";

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

// 대표 날씨를 고를 때 우선적으로 참고할 예보 시각(낮 시간대 우선).
const REP_HOURS = ["1500", "1200", "0900", "1800", "0600", "2100"];

/**
 * SKY/PTY 코드를 아이콘 이모지 + 상태 텍스트로 변환.
 * PTY(강수형태)가 강수 상태면 우선, 아니면 SKY(하늘상태) 사용.
 */
export function codeToWeather(sky, pty) {
  const ptyN = Number(pty);
  if (ptyN === 1) return { icon: "🌧", status: "비" };
  if (ptyN === 2) return { icon: "🌧", status: "비/눈" };
  if (ptyN === 3) return { icon: "❄️", status: "눈" };
  if (ptyN === 4) return { icon: "🌧", status: "소나기" };

  const skyN = Number(sky);
  if (skyN === 1) return { icon: "☀️", status: "맑음" };
  if (skyN === 3) return { icon: "⛅", status: "구름많음" };
  if (skyN === 4) return { icon: "☁️", status: "흐림" };
  return { icon: "☀️", status: "맑음" };
}

function dowOf(yyyymmdd) {
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6));
  const d = Number(yyyymmdd.slice(6, 8));
  return DOW[new Date(y, m - 1, d).getDay()];
}

/**
 * getVilageFcst items 배열을 날짜별 요약 배열로 변환한다.
 * @param {Array<{category:string,fcstDate:string,fcstTime:string,fcstValue:string}>} items
 * @param {number} [maxDays=5]
 * @returns {Array<{date,dow,icon,status,tmax,tmin}>}
 */
export function summarize(items, maxDays = 5) {
  /** @type {Map<string, {tmps:number[], byTime:Map<string,{sky?:string,pty?:string}>, tmx?:number, tmn?:number}>} */
  const byDate = new Map();

  for (const it of items) {
    const { category, fcstDate, fcstTime, fcstValue } = it;
    if (!byDate.has(fcstDate)) {
      byDate.set(fcstDate, { tmps: [], byTime: new Map() });
    }
    const day = byDate.get(fcstDate);

    switch (category) {
      case "TMP":
        day.tmps.push(Number(fcstValue));
        break;
      case "TMX":
        day.tmx = Math.round(Number(fcstValue));
        break;
      case "TMN":
        day.tmn = Math.round(Number(fcstValue));
        break;
      case "SKY": {
        const slot = day.byTime.get(fcstTime) || {};
        slot.sky = fcstValue;
        day.byTime.set(fcstTime, slot);
        break;
      }
      case "PTY": {
        const slot = day.byTime.get(fcstTime) || {};
        slot.pty = fcstValue;
        day.byTime.set(fcstTime, slot);
        break;
      }
      default:
        break;
    }
  }

  const dates = [...byDate.keys()].sort();
  const days = [];

  for (const date of dates) {
    const day = byDate.get(date);

    // 최고/최저: TMX/TMN 우선, 없으면 TMP min/max로 보완.
    let tmax = day.tmx;
    let tmin = day.tmn;
    if (tmax === undefined && day.tmps.length) {
      tmax = Math.round(Math.max(...day.tmps));
    }
    if (tmin === undefined && day.tmps.length) {
      tmin = Math.round(Math.min(...day.tmps));
    }
    if (tmax === undefined || tmin === undefined) continue; // 데이터 부족한 날 제외

    // 대표 날씨: 낮 시간대 우선으로 SKY/PTY가 있는 슬롯 선택.
    let rep = null;
    for (const h of REP_HOURS) {
      if (day.byTime.has(h)) {
        rep = day.byTime.get(h);
        break;
      }
    }
    if (!rep) {
      // 대표 시각이 없으면 그 날의 가장 이른 슬롯 사용.
      const firstKey = [...day.byTime.keys()].sort()[0];
      rep = firstKey ? day.byTime.get(firstKey) : {};
    }
    const { icon, status } = codeToWeather(rep.sky, rep.pty);

    days.push({ date, dow: dowOf(date), icon, status, tmax, tmin });
    if (days.length >= maxDays) break;
  }

  return days;
}

/**
 * getVilageFcst를 호출해 날짜별 요약을 반환한다.
 * @param {object} opts
 * @param {string} opts.serviceKey 공공데이터포털 인증키(디코딩 키)
 * @param {number} opts.lat
 * @param {number} opts.lon
 * @param {number} [opts.maxDays=5]
 * @param {Date} [opts.now]
 * @returns {Promise<{location:{lat,lon,nx,ny}, base:{base_date,base_time}, days:Array}>}
 */
export async function fetchForecast({ serviceKey, lat, lon, maxDays = 5, now }) {
  const { nx, ny } = latLonToGrid(lat, lon);
  const { base_date, base_time } = getBaseDateTime(now);

  const params = new URLSearchParams({
    serviceKey, // URLSearchParams가 인코딩 처리
    pageNo: "1",
    numOfRows: "1000",
    dataType: "JSON",
    base_date,
    base_time,
    nx: String(nx),
    ny: String(ny),
  });

  const url = `${ENDPOINT}?${params.toString()}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let res;
  try {
    res = await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new Error(`KMA HTTP ${res.status}`);
  }

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    // 키 오류 등은 XML로 응답되는 경우가 있음.
    throw new Error(`KMA 응답 파싱 실패: ${text.slice(0, 200)}`);
  }

  const header = json?.response?.header;
  if (header?.resultCode && header.resultCode !== "00") {
    throw new Error(`KMA 오류 ${header.resultCode}: ${header.resultMsg}`);
  }

  const items = json?.response?.body?.items?.item;
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("KMA 응답에 예보 항목이 없음");
  }

  const days = summarize(items, maxDays);
  if (days.length === 0) {
    throw new Error("요약 결과가 비어 있음");
  }

  return { location: { lat, lon, nx, ny }, base: { base_date, base_time }, days };
}
