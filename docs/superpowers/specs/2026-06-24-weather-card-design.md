# 날씨 요일 카드 + MP4 내보내기 — 설계 문서

작성일: 2026-06-24

## 목적

기상청 단기예보를 KBS "주간 날씨" 스타일의 요일별 카드로 보여주고, 등장 애니메이션을 재생하며, 화면과 100% 동일한 영상을 MP4로 내보낼 수 있는 1페이지 웹앱.

참고 디자인: `47776_49047_843.png` (세로 카드 리스트, 행마다 날짜/요일·아이콘·최저/최고 기온).

## 결정 사항

- **프록시 서버**: Node 내장 `http` 단일 서버 (외부 의존성 0). 정적 프론트엔드 서빙 + `/api/forecast` 프록시.
- **프론트엔드**: 바닐라 HTML/CSS/JS (빌드 과정 없음).
- **MP4 muxer**: `mp4-muxer` 라이브러리를 로컬 번들(`public/js/vendor/`)로 포함.

## 아키텍처

### 디렉터리 구조
```
tbc_weather/
  server.js              # Node http: 정적 서빙 + /api/forecast
  package.json
  .env / .env.example    # KMA_SERVICE_KEY (.env는 gitignore)
  .gitignore
  lib/
    grid.js              # 위경도 → 격자(nx/ny) 변환 (dfs_xy_conv)
    basetime.js          # 현재 시각 → base_date/base_time
    kma.js               # getVilageFcst 호출 → 날짜별 요약
    sample.js            # 예시(폴백) 데이터
  test/
    lib.test.js          # grid/basetime/요약 순수함수 단위 테스트
  public/
    index.html
    styles.css
    js/
      scene.js           # drawScene(ctx, model, t) — 순수 렌더 함수 (단일 진실원)
      app.js             # 데이터 fetch, 미리보기 rAF 루프, 컨트롤
      export.js          # 오프스크린 캔버스 + WebCodecs + mp4-muxer
      vendor/mp4-muxer.js
```

### 핵심: 화면도 캔버스로 (단일 렌더러)

api.md 요구사항("캔버스에 같은 화면을 다시 그려 WebCodecs로 뽑기")에 따라 **미리보기 화면 자체를 캔버스로** 렌더링한다. `drawScene(ctx, model, t)` 하나의 순수 함수가 진실원이다.

- `model`: 표시할 날짜 카드 배열 + 위치 상수.
- `t`: 애니메이션 시간(초). 0이면 시작 상태, 끝나면 정착 상태.
- **미리보기**: requestAnimationFrame 루프가 내부 해상도 1280×720 고정 캔버스에 매 프레임 `drawScene` 호출, CSS로 컨테이너에 맞춰 스케일.
- **내보내기**: 오프스크린 캔버스를 선택 해상도(1280×720 / 1920×1080)로 잡고, 고정 fps(30 / 60) 간격으로 같은 `drawScene(t)`를 호출해 프레임별 인코딩.

→ 화면과 결과물이 100% 동일. DOM은 컨트롤(다시 재생, 해상도/fps 셀렉트, 내보내기 버튼, 상태 표시)만 담당.

## 데이터 흐름

1. 프론트 → `GET /api/forecast?lat=<위도>&lon=<경도>` (기본 서울 37.5665, 126.9780).
2. 서버:
   - `grid.js`로 위경도 → 격자(nx/ny) 변환.
   - `basetime.js`로 현재 시각 기준 가장 최근 발표 base_date/base_time 계산.
   - `kma.js`로 `getVilageFcst` 호출 (dataType=JSON, numOfRows 충분히 크게).
   - 응답을 **날짜별 요약**으로 변환: `{ date, dow(요일), icon, status, tmax, tmin }`.
     - 최고: TMX, 최저: TMN. 해당 카테고리가 없는 날(예: 당일 일부)은 그 날 TMP 값들의 max/min으로 보완.
     - 아이콘 규칙(낮 대표값 기준): PTY(강수형태) 우선 — 비(1,4)🌧 / 비·눈(2)🌧 / 눈(3)❄️, PTY가 0이면 SKY — 맑음(1)☀️ / 구름많음(3)⛅ / 흐림(4)☁️.
   - 최대 5일(받아온 날까지) 반환: `{ location, days: [...], source: "live" }`.
3. 실패 처리: 키 누락·업스트림 오류·타임아웃 시 서버가 `sample.js`를 `source:"sample"`로 반환. 프론트는 서버 자체가 불통이면 내장 폴백 데이터 사용 → **항상 동작**.

## 비주얼

- 상단 제목 "주간 날씨" (방송용 디자인).
- 세로 카드 리스트, 행마다: `요일+날짜 · 이모지 아이콘 · 상태 텍스트 · 최저/최고 기온 · 기온 막대`.
- 기온 막대: 전체 표시 범위(모든 날의 최저~최고) 대비 해당 날의 막대 위치/길이를 채움.
- 카드 개수는 받아온 일수에 맞춰 표시.

## 애니메이션

- 등장: 카드가 아래→위로 순차(stagger)로 떠오르며 페이드 인.
- 기온 막대: 카드 등장 직후 막대 길이가 0→목표로 채워짐.
- 전체 길이 약 3.5~4초. `drawScene(t)`가 t에 따라 각 카드의 진입 진행도/막대 진행도를 계산.
- "다시 재생" 버튼: t=0으로 리셋 후 재생.

## MP4 내보내기

- `VideoEncoder`(AVC/H.264 `avc1.42E01F` 또는 적정 레벨)로 프레임별 인코딩.
- `mp4-muxer`의 `ArrayBufferTarget`로 MP4 컨테이너 생성 → Blob → 다운로드(`weather.mp4`).
- 진행률 표시(인코딩 프레임/전체 프레임).
- WebCodecs 미지원 브라우저: 내보내기 버튼 비활성화 + 안내 문구(Chrome/Edge 권장).

## 에러 처리 / 테스트

- 서버 lib는 순수 함수(grid 변환, basetime 계산, 요약 매핑) → `test/lib.test.js`에서 node 내장 `node:test`로 단위 검증.
  - grid: 서울 37.5665/126.9780 → nx=60, ny=127 확인.
  - basetime: 대표 시각 입력 → 기대 base_time 확인.
  - 요약: 샘플 getVilageFcst 응답 → 기대 날짜별 요약 확인.
- 서버 오류는 콘솔 로그 + sample 폴백으로 사용자 흐름 비차단.

## 비포함(YAGNI)

- 위치 검색 UI(지오코딩) — 기본 서울 + 쿼리스트링 위경도로만.
- 다국어/테마 토글, 사용자 설정 저장.
- 영상 BGM/오디오 트랙.
