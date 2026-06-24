// 캔버스에 같은 화면을 다시 그려 WebCodecs로 MP4를 만든다(화면 녹화 아님).
import { Muxer, ArrayBufferTarget } from "./vendor/mp4-muxer.js";
import { drawScene, sceneDuration } from "./scene.js";

/** 브라우저가 MP4 내보내기를 지원하는지 확인. */
export function isExportSupported() {
  return typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
}

// 해상도에 맞는 AVC 코덱 문자열 후보(높은 호환 순으로 시도).
function codecCandidates(height) {
  if (height >= 1080) {
    return ["avc1.640028", "avc1.4D0028", "avc1.42E028"]; // High/Main/Baseline @4.0
  }
  return ["avc1.640020", "avc1.4D001F", "avc1.42E01F"]; // @3.1 (720p)
}

async function pickCodec(width, height, fps, bitrate) {
  for (const codec of codecCandidates(height)) {
    try {
      const { supported } = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (supported) return codec;
    } catch {
      /* 다음 후보 시도 */
    }
  }
  return null;
}

/**
 * MP4 Blob을 생성한다.
 * @param {object} opts
 * @param {object} opts.model buildModel 결과
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {number} opts.fps
 * @param {(ratio:number)=>void} [opts.onProgress] 0~1 진행률 콜백
 * @returns {Promise<Blob>}
 */
export async function exportMp4({ model, width, height, fps, onProgress }) {
  if (!isExportSupported()) {
    throw new Error("이 브라우저는 WebCodecs를 지원하지 않습니다. Chrome/Edge를 사용하세요.");
  }

  const duration = sceneDuration(model);
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const bitrate = Math.round(width * height * fps * 0.15);

  const codec = await pickCodec(width, height, fps, bitrate);
  if (!codec) {
    throw new Error("지원되는 H.264 인코더 설정을 찾지 못했습니다.");
  }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height },
    fastStart: "in-memory",
  });

  let encodeError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encodeError = e;
    },
  });
  encoder.configure({ codec, width, height, bitrate, framerate: fps });

  // 그리기용 캔버스(화면과 동일한 drawScene 사용).
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });

  const frameDurUs = 1_000_000 / fps;

  for (let i = 0; i < totalFrames; i++) {
    if (encodeError) throw encodeError;

    const t = i / fps;
    drawScene(ctx, model, t, width, height);

    const frame = new VideoFrame(canvas, {
      timestamp: Math.round(i * frameDurUs),
      duration: Math.round(frameDurUs),
    });
    encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();

    if (onProgress) onProgress((i + 1) / totalFrames);

    // 인코더 큐가 너무 길어지면 잠시 양보(메모리 폭증 방지).
    if (encoder.encodeQueueSize > 8) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await encoder.flush();
  encoder.close();
  if (encodeError) throw encodeError;

  muxer.finalize();
  const { buffer } = muxer.target;
  return new Blob([buffer], { type: "video/mp4" });
}
