// 단일 렌더러: 미리보기와 MP4 내보내기가 똑같이 사용하는 순수 그리기 함수.
// 모든 좌표는 기준 캔버스 1280x720 기준으로 계산하고, 실제 캔버스 크기에 맞춰 스케일한다.
// 날씨 아이콘은 이모지가 아니라 캔버스 벡터로 직접 그려 방송 그래픽 품질과 해상도 독립성을 확보한다.

export const BASE_W = 1280;
export const BASE_H = 720;

const FONT = "'Pretendard Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

// 애니메이션 타이밍(초)
const T = {
  stagger: 0.3, // 카드 간 등장 간격
  rise: 0.55, // 카드 떠오르는 시간
  iconPop: 0.45, // 아이콘 팝 시간
  barDelay: 0.32, // 카드 등장 후 막대 채우기 시작까지
  barDur: 0.6, // 막대 채우는 시간
  hold: 1.6, // 마지막 카드 후 정지 유지(영상 마무리)
};

/** 전체 애니메이션 길이(초). 내보내기 프레임 수 산정에 사용. */
export function sceneDuration(model) {
  const n = model.days.length;
  const lastStart = Math.max(0, n - 1) * T.stagger;
  return lastStart + T.barDelay + T.barDur + T.hold;
}

const EMOJI_TO_TYPE = {
  "☀️": "clear",
  "⛅": "partly",
  "☁️": "cloudy",
  "🌧": "rain",
  "❄️": "snow",
};

/** API 응답을 렌더 모델로 변환(기온 범위 + 아이콘 타입 계산). */
export function buildModel(data) {
  const days = (data.days || []).map((d) => ({
    ...d,
    type: EMOJI_TO_TYPE[d.icon] || "clear",
  }));
  const highs = days.map((d) => d.tmax);
  const lows = days.map((d) => d.tmin);
  const min = lows.length ? Math.min(...lows) : 0;
  const max = highs.length ? Math.max(...highs) : 1;
  return {
    title: "주간 날씨",
    source: data.source || "live",
    days,
    range: { min, max: max === min ? min + 1 : max },
  };
}

const easeOut = (p) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
const easeBack = (p) => {
  const c = 1.70158 + 1;
  const x = Math.max(0, Math.min(1, p));
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const clamp01 = (p) => Math.max(0, Math.min(1, p));

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fmtDate(yyyymmdd) {
  const m = Number(yyyymmdd.slice(4, 6));
  const d = Number(yyyymmdd.slice(6, 8));
  return `${m}.${d}`;
}

// ── 벡터 날씨 아이콘 ─────────────────────────────────
// 모든 아이콘은 (cx, cy) 중심, 대략 size 폭에 맞춰 그린다. t로 미세 모션.

function drawSun(ctx, cx, cy, size, t) {
  const r = size * 0.26;
  ctx.save();
  ctx.translate(cx, cy);
  // 광선
  ctx.rotate((t * 0.25) % (Math.PI * 2));
  ctx.strokeStyle = "#ffd24a";
  ctx.lineCap = "round";
  ctx.lineWidth = size * 0.05;
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.45);
    ctx.lineTo(0, -r * 1.85);
    ctx.stroke();
  }
  ctx.rotate(-(t * 0.25) % (Math.PI * 2));
  // 원반
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  g.addColorStop(0, "#fff3a8");
  g.addColorStop(1, "#ffb330");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function cloudPath(ctx, cx, cy, w) {
  const h = w * 0.62;
  ctx.beginPath();
  ctx.arc(cx - w * 0.24, cy + h * 0.05, w * 0.24, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(cx - w * 0.02, cy - h * 0.18, w * 0.3, Math.PI, Math.PI * 1.85);
  ctx.arc(cx + w * 0.28, cy - h * 0.05, w * 0.26, Math.PI * 1.5, Math.PI * 0.5);
  ctx.lineTo(cx - w * 0.24, cy + h * 0.29);
  ctx.closePath();
}

function drawCloud(ctx, cx, cy, size, opts = {}) {
  const w = size * 0.7;
  ctx.save();
  ctx.shadowColor = "rgba(10,25,55,0.35)";
  ctx.shadowBlur = size * 0.08;
  ctx.shadowOffsetY = size * 0.04;
  cloudPath(ctx, cx, cy, w);
  const g = ctx.createLinearGradient(0, cy - w * 0.4, 0, cy + w * 0.4);
  g.addColorStop(0, opts.dark ? "#dbe4f0" : "#ffffff");
  g.addColorStop(1, opts.dark ? "#aab8cf" : "#dde6f3");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawRain(ctx, cx, cy, size, t) {
  drawCloud(ctx, cx, cy - size * 0.08, size, { dark: true });
  ctx.save();
  ctx.strokeStyle = "#6db8ff";
  ctx.lineCap = "round";
  ctx.lineWidth = size * 0.045;
  const phase = (t % 0.5) / 0.5;
  for (let i = -1; i <= 1; i++) {
    const x = cx + i * size * 0.18;
    const off = phase * size * 0.18;
    ctx.beginPath();
    ctx.moveTo(x + size * 0.04, cy + size * 0.2 + off);
    ctx.lineTo(x - size * 0.02, cy + size * 0.34 + off);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnow(ctx, cx, cy, size, t) {
  drawCloud(ctx, cx, cy - size * 0.08, size, { dark: true });
  ctx.save();
  ctx.fillStyle = "#eaf4ff";
  const phase = (t % 1) ;
  for (let i = -1; i <= 1; i++) {
    const x = cx + i * size * 0.18;
    const off = phase * size * 0.16;
    ctx.beginPath();
    ctx.arc(x, cy + size * 0.24 + off, size * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPartly(ctx, cx, cy, size, t) {
  drawSun(ctx, cx - size * 0.18, cy - size * 0.18, size * 0.78, t);
  drawCloud(ctx, cx + size * 0.08, cy + size * 0.08, size * 0.92);
}

function drawIcon(ctx, type, cx, cy, size, t) {
  switch (type) {
    case "clear":
      return drawSun(ctx, cx, cy, size, t);
    case "partly":
      return drawPartly(ctx, cx, cy, size, t);
    case "cloudy":
      return drawCloud(ctx, cx, cy, size);
    case "rain":
      return drawRain(ctx, cx, cy, size, t);
    case "snow":
      return drawSnow(ctx, cx, cy, size, t);
    default:
      return drawSun(ctx, cx, cy, size, t);
  }
}

/**
 * 한 프레임을 그린다.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} model buildModel 결과
 * @param {number} t 경과 시간(초)
 * @param {number} W 실제 캔버스 너비
 * @param {number} H 실제 캔버스 높이
 */
export function drawScene(ctx, model, t, W, H) {
  ctx.save();
  ctx.scale(W / BASE_W, H / BASE_H);

  // ── 배경 (방송용 입체 딥블루) ──────────────
  const bg = ctx.createLinearGradient(0, 0, BASE_W, BASE_H);
  bg.addColorStop(0, "#1c4fa0");
  bg.addColorStop(0.55, "#163a78");
  bg.addColorStop(1, "#0b1f46");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  // 대각 광택
  const sheen = ctx.createLinearGradient(0, 0, BASE_W, BASE_H * 0.6);
  sheen.addColorStop(0, "rgba(255,255,255,0.10)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  // 하단 비네팅
  const vig = ctx.createRadialGradient(BASE_W / 2, BASE_H * 0.42, BASE_H * 0.3, BASE_W / 2, BASE_H * 0.55, BASE_H * 0.9);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, BASE_W, BASE_H);

  const marginX = 56;

  // ── 타이틀 ──────────────────────────────
  ctx.fillStyle = "#ffd24a";
  roundRect(ctx, marginX, 40, 11, 50, 3);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `800 50px ${FONT}`;
  ctx.fillText(model.title, marginX + 28, 84);

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.textAlign = "right";
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText("단위 ℃", BASE_W - marginX, 80);

  // 타이틀 하단 구분선
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, 104);
  ctx.lineTo(BASE_W - marginX, 104);
  ctx.stroke();

  // ── 카드 영역 ────────────────────────────
  const days = model.days;
  const n = days.length;
  const top = 124;
  const bottom = BASE_H - 40;
  const gap = 12;
  const rowH = n > 0 ? (bottom - top - gap * (n - 1)) / n : 0;
  const panelX = marginX;
  const panelW = BASE_W - marginX * 2;

  // 기온 막대 트랙(패널 우측 영역)
  const trackX = panelX + panelW * 0.5;
  const trackW = panelW * 0.5 - 156;
  const { min: gmin, max: gmax } = model.range;
  const tempToX = (temp) => trackX + ((temp - gmin) / (gmax - gmin)) * trackW;

  for (let i = 0; i < n; i++) {
    const day = days[i];
    const rowTop = top + i * (rowH + gap);
    const isToday = i === 0;

    const start = i * T.stagger;
    const rise = easeOut((t - start) / T.rise);
    if (rise <= 0) continue;
    const alpha = clamp01((t - start) / (T.rise * 0.8));
    const offsetY = (1 - rise) * 34;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, offsetY);

    // 패널
    ctx.fillStyle = isToday ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.09)";
    roundRect(ctx, panelX, rowTop, panelW, rowH, 16);
    ctx.fill();
    ctx.strokeStyle = isToday ? "rgba(255,210,74,0.55)" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = isToday ? 2 : 1;
    ctx.stroke();

    // 오늘 강조 좌측 바
    if (isToday) {
      ctx.fillStyle = "#ffd24a";
      roundRect(ctx, panelX, rowTop + 10, 6, rowH - 20, 3);
      ctx.fill();
    }

    const cy = rowTop + rowH / 2;

    // 요일 + 날짜 (+ 오늘/내일 pill)
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const dowColor = day.dow === "일" ? "#ff9a9a" : day.dow === "토" ? "#9ec3ff" : "#ffffff";
    ctx.fillStyle = dowColor;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(day.dow, panelX + 30, cy);
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(fmtDate(day.date), panelX + 84, cy + 1);

    const tag = isToday ? "오늘" : i === 1 ? "내일" : null;
    if (tag) {
      ctx.font = `700 18px ${FONT}`;
      const tw = ctx.measureText(tag).width + 22;
      ctx.fillStyle = isToday ? "#ffd24a" : "rgba(255,255,255,0.22)";
      roundRect(ctx, panelX + 150, cy - 16, tw, 32, 16);
      ctx.fill();
      ctx.fillStyle = isToday ? "#16356e" : "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(tag, panelX + 150 + tw / 2, cy + 1);
    }

    // 아이콘 배지 + 벡터 아이콘(팝 애니메이션)
    const iconCx = panelX + 300;
    const badgeR = rowH * 0.36;
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.arc(iconCx, cy, badgeR, 0, Math.PI * 2);
    ctx.fill();

    const pop = easeBack(clamp01((t - start - 0.1) / T.iconPop));
    ctx.save();
    ctx.translate(iconCx, cy);
    ctx.scale(pop, pop);
    drawIcon(ctx, day.type, 0, 0, rowH * 0.62, t);
    ctx.restore();

    // 상태 텍스트
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(day.status, panelX + 360, cy);

    // 기온 막대
    const barFill = easeOut((t - start - T.barDelay) / T.barDur);
    const x1 = tempToX(day.tmin);
    const x2 = tempToX(day.tmax);
    const barY = cy;
    const barH = 13;

    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, trackX, barY - barH / 2, trackW, barH, barH / 2);
    ctx.fill();

    const fillW = Math.max(barH, (x2 - x1)) * clamp01(barFill);
    if (fillW > 0.5) {
      const grad = ctx.createLinearGradient(x1, 0, Math.max(x2, x1 + barH), 0);
      grad.addColorStop(0, "#5aa9ff");
      grad.addColorStop(1, "#ff7a52");
      ctx.fillStyle = grad;
      roundRect(ctx, x1, barY - barH / 2, fillW, barH, barH / 2);
      ctx.fill();
    }

    // 최저 / 최고 숫자
    const labelAlpha = clamp01(barFill * 1.3);
    ctx.globalAlpha = alpha * labelAlpha;
    ctx.textBaseline = "middle";
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillStyle = "#7cc0ff";
    ctx.fillText(`${day.tmin}°`, x1 - 18, barY);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ff9173";
    ctx.fillText(`${day.tmax}°`, Math.max(x2, x1 + barH) + 18, barY);

    ctx.restore();
  }

  // 샘플 데이터 표시(폴백일 때만)
  if (model.source === "sample") {
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText("예시 데이터", BASE_W - marginX, 80 - 34);
  }

  ctx.restore();
}
