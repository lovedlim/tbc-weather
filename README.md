# 주간 날씨 카드 (TBC Weather Card)

기상청 단기예보를 KBS "주간 날씨" 스타일 요일 카드로 보여주고, 등장 애니메이션을 재생하며,
**화면과 100% 동일한 영상을 MP4로 내보내는** 1페이지 웹앱.

![주간 날씨 카드 미리보기](docs/preview.gif)

화면 녹화가 아니라 캔버스에 같은 화면을 다시 그려 WebCodecs로 인코딩하므로 품질 손실이 없다.

## 빠른 시작

```bash
npm install          # mp4-muxer 설치
cp .env.example .env # 인증키 입력 (이미 .env가 있으면 생략)
npm start            # http://localhost:3000
```

브라우저에서 http://localhost:3000 접속.

> 인증키가 없거나 호출에 실패하면 **예시 데이터**로 그대로 동작한다.

## 환경변수 (.env)

| 키 | 설명 |
|----|------|
| `KMA_SERVICE_KEY` | 공공데이터포털 기상청 단기예보 일반 인증키(디코딩 키 권장) |
| `PORT` | 서버 포트 (기본 3000) |

## 사용

- **위치**: 서울 기본. 셀렉트로 주요 도시 변경(위·경도 기반).
- **▶ 다시 재생**: 등장 애니메이션을 처음부터 재생.
- **MP4 내보내기**: 해상도(1280×720 / 1920×1080)와 fps(30/60) 선택 후 내보내기.
  - WebCodecs 필요 → **Chrome / Edge** 권장. 미지원 브라우저는 버튼이 비활성화된다.

## 구조

```
server.js          정적 서빙 + /api/forecast 프록시 (Node 내장, 의존성 0)
lib/
  grid.js          위경도 → 기상청 격자(nx/ny) 변환
  basetime.js      현재 시각 → base_date/base_time
  kma.js           getVilageFcst 호출 → 날짜별 요약
  sample.js        예시(폴백) 데이터
public/
  index.html / styles.css
  js/
    scene.js       drawScene(ctx, model, t) — 미리보기·내보내기 공용 렌더러
    app.js         데이터 로드 + rAF 미리보기 + 컨트롤
    export.js      WebCodecs + mp4-muxer로 MP4 생성
    vendor/mp4-muxer.js
test/lib.test.js   순수 함수 단위 테스트
```

## 핵심 설계

- **단일 렌더러**: `drawScene(ctx, model, t)` 하나가 미리보기와 MP4 양쪽을 그린다.
  미리보기는 requestAnimationFrame, 내보내기는 고정 fps로 같은 함수를 호출 → 화면과 결과물이 동일.
- **데이터**: 위경도를 격자로 변환하고 가장 최근 발표 시각을 골라 `getVilageFcst` 호출,
  응답을 날짜별 `{요일, 아이콘, 상태, 최고(TMX), 최저(TMN)}`로 요약(없으면 TMP min/max 보완).
- **아이콘**: 강수(PTY) 우선 — 비🌧 / 눈❄️, 없으면 하늘상태(SKY) — 맑음☀️ / 구름많음⛅ / 흐림☁️.

## 테스트

```bash
npm test   # grid / basetime / 요약 매핑 단위 테스트
```
