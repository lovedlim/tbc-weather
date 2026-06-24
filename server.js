// 정적 프론트엔드 서빙 + 기상청 API 프록시 (외부 의존성 없음)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize, extname } from "node:path";
import { fetchForecast } from "./lib/kma.js";
import { sampleForecast } from "./lib/sample.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, "public");

// .env 로드 (Node 내장). 없으면 무시.
try {
  process.loadEnvFile(join(__dirname, ".env"));
} catch {
  /* .env 없음 — 환경변수로 주입했을 수 있음 */
}

const PORT = Number(process.env.PORT) || 3000;
const SERVICE_KEY = process.env.KMA_SERVICE_KEY;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function handleForecast(req, res, url) {
  const lat = Number(url.searchParams.get("lat")) || 37.5665; // 서울 기본
  const lon = Number(url.searchParams.get("lon")) || 126.978;

  if (!SERVICE_KEY) {
    console.warn("[forecast] KMA_SERVICE_KEY 미설정 → 예시 데이터 반환");
    return sendJson(res, 200, { ...sampleForecast, location: { ...sampleForecast.location, lat, lon } });
  }

  try {
    const data = await fetchForecast({ serviceKey: SERVICE_KEY, lat, lon });
    return sendJson(res, 200, { ...data, source: "live" });
  } catch (err) {
    console.error("[forecast] 실패 → 예시 데이터 반환:", err.message);
    return sendJson(res, 200, { ...sampleForecast, location: { ...sampleForecast.location, lat, lon } });
  }
}

async function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";

  // 경로 탈출 방지.
  const filePath = normalize(join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  try {
    const data = await readFile(filePath);
    const type = MIME[extname(filePath)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/forecast") {
    return handleForecast(req, res, url);
  }
  return serveStatic(req, res, url);
});

server.listen(PORT, () => {
  console.log(`날씨 카드 서버 실행: http://localhost:${PORT}`);
  if (!SERVICE_KEY) {
    console.log("주의: KMA_SERVICE_KEY 미설정 — 예시 데이터로 동작합니다.");
  }
});
