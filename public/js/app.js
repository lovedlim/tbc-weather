// 앱 부트스트랩: 데이터 로드 → 캔버스 미리보기(rAF) → 다시 재생 / MP4 내보내기
import { buildModel, drawScene, sceneDuration } from "./scene.js";
import { exportMp4, isExportSupported } from "./export.js";

const els = {
  status: document.getElementById("status"),
  canvas: document.getElementById("preview"),
  replay: document.getElementById("replay"),
  location: document.getElementById("location"),
  resolution: document.getElementById("resolution"),
  fps: document.getElementById("fps"),
  export: document.getElementById("export"),
  progress: document.getElementById("progress"),
};

const ctx = els.canvas.getContext("2d", { alpha: false });
const W = els.canvas.width;
const H = els.canvas.height;

let model = null;
let startTime = null; // performance.now() 기준 재생 시작
let rafId = null;

// 서버 자체가 불통일 때를 대비한 최소 폴백.
const LOCAL_FALLBACK = {
  source: "sample",
  days: [
    { date: "20260623", dow: "월", icon: "⛅", status: "구름많음", tmax: 32, tmin: 23 },
    { date: "20260624", dow: "화", icon: "🌧", status: "비", tmax: 33, tmin: 24 },
    { date: "20260625", dow: "수", icon: "🌧", status: "소나기", tmax: 33, tmin: 25 },
    { date: "20260626", dow: "목", icon: "⛅", status: "구름많음", tmax: 34, tmin: 26 },
    { date: "20260627", dow: "금", icon: "☀️", status: "맑음", tmax: 33, tmin: 26 },
  ],
};

function setStatus(text) {
  els.status.textContent = text;
}

function renderLoop(now) {
  if (startTime === null) startTime = now;
  const t = (now - startTime) / 1000;
  drawScene(ctx, model, t, W, H);

  if (t < sceneDuration(model)) {
    rafId = requestAnimationFrame(renderLoop);
  } else {
    rafId = null; // 마지막 프레임에서 정지
  }
}

function play() {
  if (!model) return;
  if (rafId) cancelAnimationFrame(rafId);
  startTime = null;
  rafId = requestAnimationFrame(renderLoop);
}

async function loadForecast() {
  const [lat, lon] = els.location.value.split(",");
  setStatus("불러오는 중…");
  try {
    const res = await fetch(`/api/forecast?lat=${lat}&lon=${lon}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    model = buildModel(data);
    const label = data.source === "sample" ? "예시 데이터" : "기상청 실시간";
    setStatus(`${label} · ${model.days.length}일`);
  } catch (err) {
    console.error("예보 로드 실패, 로컬 폴백 사용:", err);
    model = buildModel(LOCAL_FALLBACK);
    setStatus("오프라인 · 예시 데이터");
  }
  play();
}

async function doExport() {
  if (!model) return;
  const [w, h] = els.resolution.value.split("x").map(Number);
  const fps = Number(els.fps.value);

  els.export.disabled = true;
  els.replay.disabled = true;
  els.progress.hidden = false;
  els.progress.textContent = "인코딩 0%";

  try {
    const blob = await exportMp4({
      model,
      width: w,
      height: h,
      fps,
      onProgress: (r) => {
        els.progress.textContent = `인코딩 ${Math.round(r * 100)}%`;
      },
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `weather_${w}x${h}_${fps}fps.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    els.progress.textContent = "완료 ✓";
  } catch (err) {
    console.error("내보내기 실패:", err);
    els.progress.textContent = `실패: ${err.message}`;
  } finally {
    els.export.disabled = false;
    els.replay.disabled = false;
    play(); // 미리보기 다시 재생
  }
}

// Pretendard 웹폰트가 준비된 뒤 첫 렌더(캔버스 글꼴 일관성). 최대 1.5초 대기.
async function waitForFonts() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load("800 50px 'Pretendard Variable'"),
        document.fonts.load("600 24px 'Pretendard Variable'"),
      ]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    /* 폰트 로드 실패 시 시스템 폰트로 진행 */
  }
}

function init() {
  els.replay.addEventListener("click", play);
  els.location.addEventListener("change", loadForecast);
  els.export.addEventListener("click", doExport);

  if (!isExportSupported()) {
    els.export.disabled = true;
    els.export.title = "이 브라우저는 WebCodecs를 지원하지 않습니다 (Chrome/Edge 권장)";
    els.progress.hidden = false;
    els.progress.textContent = "MP4 내보내기 미지원 브라우저";
  }

  waitForFonts().then(loadForecast);
}

init();
