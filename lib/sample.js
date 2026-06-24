// 날씨를 못 불러올 때 사용하는 예시(폴백) 데이터.
// 화면/애니메이션/내보내기가 동일하게 동작하도록 실제 응답과 같은 형태를 유지한다.

export const sampleForecast = {
  location: { lat: 37.5665, lon: 126.978, nx: 60, ny: 127 },
  base: { base_date: "00000000", base_time: "0000" },
  source: "sample",
  days: [
    { date: "20260623", dow: "월", icon: "⛅", status: "구름많음", tmax: 32, tmin: 23 },
    { date: "20260624", dow: "화", icon: "🌧", status: "비", tmax: 33, tmin: 24 },
    { date: "20260625", dow: "수", icon: "🌧", status: "소나기", tmax: 33, tmin: 25 },
    { date: "20260626", dow: "목", icon: "⛅", status: "구름많음", tmax: 34, tmin: 26 },
    { date: "20260627", dow: "금", icon: "☀️", status: "맑음", tmax: 33, tmin: 26 },
  ],
};
