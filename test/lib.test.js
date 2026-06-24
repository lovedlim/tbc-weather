import { test } from "node:test";
import assert from "node:assert/strict";
import { latLonToGrid } from "../lib/grid.js";
import { getBaseDateTime } from "../lib/basetime.js";
import { summarize, codeToWeather } from "../lib/kma.js";

test("grid: 서울 위경도 → nx=60, ny=127", () => {
  const { nx, ny } = latLonToGrid(37.5665, 126.978);
  assert.equal(nx, 60);
  assert.equal(ny, 127);
});

test("grid: 부산 위경도 → nx=98, ny=76", () => {
  const { nx, ny } = latLonToGrid(35.1796, 129.0756);
  assert.equal(nx, 98);
  assert.equal(ny, 76);
});

test("basetime: 14:30 → 당일 1400 발표", () => {
  const { base_date, base_time } = getBaseDateTime(new Date(2026, 5, 24, 14, 30));
  assert.equal(base_date, "20260624");
  assert.equal(base_time, "1400");
});

test("basetime: 01:00 → 전날 2300 발표", () => {
  const { base_date, base_time } = getBaseDateTime(new Date(2026, 5, 24, 1, 0));
  assert.equal(base_date, "20260623");
  assert.equal(base_time, "2300");
});

test("basetime: 02:05(발표 직후 버퍼 내) → 전날 2300", () => {
  const { base_time } = getBaseDateTime(new Date(2026, 5, 24, 2, 5));
  assert.equal(base_time, "2300");
});

test("basetime: 02:15(버퍼 경과) → 당일 0200", () => {
  const { base_date, base_time } = getBaseDateTime(new Date(2026, 5, 24, 2, 15));
  assert.equal(base_date, "20260624");
  assert.equal(base_time, "0200");
});

test("codeToWeather: 강수(PTY)가 하늘상태(SKY)보다 우선", () => {
  assert.deepEqual(codeToWeather(1, 1), { icon: "🌧", status: "비" });
  assert.deepEqual(codeToWeather(1, 0), { icon: "☀️", status: "맑음" });
  assert.deepEqual(codeToWeather(4, 0), { icon: "☁️", status: "흐림" });
  assert.deepEqual(codeToWeather(3, 0), { icon: "⛅", status: "구름많음" });
  assert.deepEqual(codeToWeather(1, 3), { icon: "❄️", status: "눈" });
});

test("summarize: TMX/TMN과 대표시각 SKY/PTY로 날짜별 요약", () => {
  const items = [
    { category: "TMX", fcstDate: "20260624", fcstTime: "1500", fcstValue: "33.0" },
    { category: "TMN", fcstDate: "20260624", fcstTime: "0600", fcstValue: "24.0" },
    { category: "SKY", fcstDate: "20260624", fcstTime: "1500", fcstValue: "4" },
    { category: "PTY", fcstDate: "20260624", fcstTime: "1500", fcstValue: "1" },
    { category: "TMP", fcstDate: "20260624", fcstTime: "1500", fcstValue: "30" },
  ];
  const days = summarize(items);
  assert.equal(days.length, 1);
  assert.deepEqual(days[0], {
    date: "20260624",
    dow: "수",
    icon: "🌧",
    status: "비",
    tmax: 33,
    tmin: 24,
  });
});

test("summarize: TMX/TMN 없으면 TMP min/max로 보완", () => {
  const items = [
    { category: "TMP", fcstDate: "20260625", fcstTime: "0900", fcstValue: "22" },
    { category: "TMP", fcstDate: "20260625", fcstTime: "1500", fcstValue: "31" },
    { category: "SKY", fcstDate: "20260625", fcstTime: "1500", fcstValue: "1" },
    { category: "PTY", fcstDate: "20260625", fcstTime: "1500", fcstValue: "0" },
  ];
  const days = summarize(items);
  assert.equal(days[0].tmax, 31);
  assert.equal(days[0].tmin, 22);
  assert.equal(days[0].icon, "☀️");
});

test("summarize: 최대 일수 제한", () => {
  const items = [];
  for (let d = 24; d <= 30; d++) {
    const date = `202606${d}`;
    items.push(
      { category: "TMX", fcstDate: date, fcstTime: "1500", fcstValue: "30" },
      { category: "TMN", fcstDate: date, fcstTime: "0600", fcstValue: "20" },
      { category: "SKY", fcstDate: date, fcstTime: "1500", fcstValue: "1" },
      { category: "PTY", fcstDate: date, fcstTime: "1500", fcstValue: "0" }
    );
  }
  assert.equal(summarize(items, 5).length, 5);
});
