# 🏡 루시의 플레이하우스 — 단독 6곳 월드투어 포털 (v2.2)

주소: **https://lucyssam2000.github.io/lucy-playhouse/**

시계토끼를 따라 **🌀 토끼굴로 쏙!** 내려가면, **🌹 장미 미로 정원**이 펼쳐지는 포털입니다.
v2.0에서는 위에서 내려다본 수채화 장미 미로가 화면 가득 보이고, 가운데 분수 광장에 **루시 & 시계토끼**가 서 있어요. 미로 속 여섯 빈 광장마다 **작은 집 메달리온**(원형 수채화 썸네일 + 짧은 이름 알약)이 놓여 있고, 금빛 발자국 점선이 가운데에서 여섯 집으로 이어집니다.
**v2.1 추가** — ① 밤 테마에서 미로는 은은한 남야(夜色)로만 물들이고, 가운데 분수 광장과 여섯 집 메달리온 위에 **따뜻한 황금 스포트라이트**가 쏟아져요(메달리온 썸네일도 환하게, 이름 알약은 크림빛으로 반짝). ② 가운데 루시가 **분홍 퍼프소매 앨리스 드레스 + 흰 프릴 앞치마, 긴 웨이브 밤색 머리, 분홍 리본 머리띠, 흰 프릴 니삭스, 메리제인 구두**의 새 수채화로 바뀌었어요. ③ 메달리온을 콕 누르면 **요술봉 `따르릉~` 차임**과 함께 루시 & 시계토끼가 분수 광장에서 그 집 메달리온까지 **반짝 금빛 가루를 흘리며 달려가** 그 집을 열어요(같은 탭 이동, 돌아오면 분수 광장에 다시 서 있어요).
(집 하나하나의 놀이방은 각자 저장소에 있고, 이 저장소는 여섯 집으로 가는 입구 홈페이지입니다.)

| 순서 | 미로 속 자리 | 메달리온 이름 | 집 (전체 이름) | 주소 |
| --- | --- | --- | --- | --- |
| 1 | 위 왼쪽 광장 | 🏡 뉴저지 하얀 집 | 🏡 루시의 뉴저지 하얀 집 | https://lucyssam2000.github.io/lucy-nj-house/ |
| 2 | 위 오른쪽 광장 | 🗽 뉴욕 5번가 | 🗽 루시와 뉴욕 5번가 쇼핑해요 | https://lucyssam2000.github.io/lucy-5th/ |
| 3 | 가운데 왼쪽 광장 | 🇫🇷 파리 에어비앤비 | 🇫🇷 루시의 파리 에어비앤비 | https://lucyssam2000.github.io/lucy-paris/ |
| 4 | 가운데 오른쪽 광장 | 🌸 도쿄 마츠리 | 🌸 루시의 도쿄 마츠리 | https://lucyssam2000.github.io/lucy-cherry/ |
| 5 | 아래 왼쪽 광장 | 🌧️ 꼬모 별장 | 🌧️ 루시의 꼬모 별장 | https://lucyssam2000.github.io/lucy-como/ |
| 6 | 아래 오른쪽 광장 | 🏔️ 몽블랑 산장 | 🏔️ 루시의 몽블랑 산장 | https://lucyssam2000.github.io/lucy-montblanc/ |

---

## 파일 구성

```
index.html            입구(토끼굴) · 정원(hub v2.1) · 비공개 통계 화면
styles.css            디자인 (낮/노을/밤 테마, 390×844 · 360×636 · 1920×1080 맞춤)
js/playhouse.js       화면 전환(소용돌이 plunge) · 사운드 · 하루 1회 입구 · 미로 메달리온·발자국 길 · 통계 화면
analytics.js          조용한 통계 도우미 (GA4 준비 · 이 기기 기록) — 화면에 아무것도 표시하지 않음
houses.json           ★ 여섯 집 목록 + 미로 속 광장 좌표(pos.portrait / pos.wide)
manifest.webmanifest  PWA 앱 정보 (이름 · 아이콘 · standalone · 크림/로즈 테마 색)
sw.js                 PWA 서비스 워커 (HTML·houses.json·?v= 는 늘 최신 먼저, 자산은 캐시 대체)
assets/
  entry-rabbit-hole.webp   🌀 토끼굴 입구 그림 (원본 수채화)
  hub-rose-maze.webp       🌹 장미 미로 정원 세로 그림 9:16 (휴대폰)
  hub-rose-maze-wide.webp  🌹 장미 미로 정원 가로 그림 16:9 (데스크톱)
  lucy-rabbit.webp         가운데 분수 광장의 핑크 앨리스 루시 & 시계토끼 (투명 수채화 스프라이트 v2.1)
  icon-192.png · icon-512.png · icon-maskable-192/512.png · apple-touch-icon.png · favicon-32/48.png  PWA 앱 아이콘 (`LUCY / HOUSE`)
  thumbs/                  여섯 집 16:10 수채화 썸네일
  fonts/                   Jua · Pretendard
```

### 집 목록·미로 속 자리 바꾸기 — `houses.json` 한 곳만!

```json
{
  "id": "nj-house",
  "order": 1,
  "name": "🏡 루시의 뉴저지 하얀 집",
  "short": "🏡 뉴저지 하얀 집",
  "url": "https://lucyssam2000.github.io/lucy-nj-house/",
  "thumb": "assets/thumbs/nj-house.webp",
  "thumbPos": "42% 50%",
  "pos": { "portrait": { "x": 28.7, "y": 28.8 }, "wide": { "x": 29.2, "y": 29.6 } },
  "desc": "🎉 초록 지붕 하얀 집, 문이 활짝!",
  "accent": "#5c9a6c",
  "lights": [[32.4, 27.0, 3.8, 9.8], "..."]
}
```

- `short`는 메달리온 아래 짧은 이름 알약, `name`은 비공개 통계·접근성 이름입니다.
- `pos.portrait` / `pos.wide`는 세로 미로(9:16)와 가로 미로(16:9) 위 **빈 광장의 중심 좌표(%)** 입니다. 메달리온은 이 좌표에 놓입니다.
- `maze.portrait.fountain` · `maze.wide.fountain`은 가운데 분수 광장 좌표 — 루시 & 시계토끼 스프라이트와 금빛 발자국 점선의 출발점입니다.
- `thumbPos`는 원형 메달리온 안에서 썸네일을 어디에 맞출지(`object-position`)입니다.
- `lights`는 노을·밤 테마에서 창문에 불이 켜질 자리(썸네일 기준 x%, y%, 너비%, 높이%)입니다. 없어도 됩니다.
- 앱은 `houses.json`을 읽고, 혹시 못 읽으면 `js/playhouse.js`의 `FALLBACK` 목록을 씁니다(내용은 같게 유지해 주세요).

---

## ✨ 기능 1 — 하루에 딱 한 번만! (토끼굴 입구)

- 오늘 날짜(`YYYY-MM-DD`, 기기 시간 기준)를 `localStorage`의 **`lucy_playhouse_rabbithole_date`** 에 저장합니다.
- **그날 처음 방문**: `🌀 토끼굴로 쏙!` 입구 화면 → `🐇 토끼굴로 들어가기!` 버튼 → 부드러운 whoosh·차임과 함께 **소용돌이 plunge(약 1.0초)** → 🌹 장미 미로 정원.
- **같은 날 다시 방문**: 기다림 없이 **곧바로 장미 미로 정원(hub)** 이 열립니다.
- 정원 상단 바의 **`← 토끼굴 입구`** 버튼을 누르면 언제든 입구로 돌아가 plunge를 다시 볼 수 있습니다(다시 들어가도 날짜는 오늘 그대로).
- 다음 날이 되면 다시 토끼굴 입구부터 시작합니다.

## ✨ 기능 2 — 조용한 통계 + 주인님 비공개 대시보드 (`?stats=1`)

### 아이들 화면에는 숫자가 전혀 없음
정원과 입구 화면에는 방문자 수·조회수 같은 **어떤 숫자도 표시하지 않습니다.** `analytics.js`가 뒤에서 조용히 기록만 합니다.

### 기록하는 내용 (이 기기 `localStorage`: `lucy_playhouse_events_v1`)
| 이벤트 | 언제 | 내용 |
| --- | --- | --- |
| `portal_enter` | 정원에 들어올 때마다 | `source` = `rabbit_hole`(토끼굴 plunge) · `same_day_auto`(같은 날 자동 입장) · `theme` |
| `house_click` | 여섯 집 카드 중 하나를 누를 때 | `house_id`, `house_name`, `theme` |
| `dwell` | 앱 전환·화면을 떠날 때(`visibilitychange` / `pagehide`) | 정원에 머문 시간 `ms` |

### 주인님만 보는 대시보드 — 주소 끝에 `?stats=1`
> **https://lucyssam2000.github.io/lucy-playhouse/?stats=1**

- 메인 화면에는 링크가 없습니다. 주소를 아는 주인님만 여는 비공개 화면입니다.
- 보여 주는 것: **방문 횟수 · 평균 머문 시간 · 집 클릭 합계**, **집별 클릭 순위 바 차트**, 이 기기 기록 지우기 버튼.
- 이 숫자들은 **이 기기(localStorage)에 실제로 쌓인 기록**만 셉니다. 지어낸 숫자는 하나도 없습니다.

### 전국 방문자 실시간 집계 — 무료 Google Analytics(GA4)
이 기기 기록만으로는 다른 사람들의 방문을 알 수 없습니다. 전국 모든 방문자의 실시간 집계는 무료 GA4로 연결합니다:

1. [Google Analytics](https://analytics.google.com)에서 무료로 계정을 만들고 **GA4 속성**을 하나 만듭니다.
2. **웹 스트림**을 추가합니다(웹사이트 주소: `https://lucyssam2000.github.io/lucy-playhouse/`).
3. 발급된 **측정 ID**(`G-XXXXXXXXXX`)를 복사합니다.
4. `analytics.js` 맨 위 한 줄을 채웁니다:

```js
window.LUCY_GA4_ID = 'G-XXXXXXXXXX'; /* 내 GA4 측정 ID */
```

그러면 이벤트(`portal_enter`, `house_click`, `dwell`)가 **GA4로도 자동 전송**됩니다. 비워 두면 외부 요청은 0건이고 이 기기 기록만 남습니다.
`?stats=1` 화면에서도 지금 연결 상태("GA4 연결됨 / 연결 안 됨")를 그대로 보여 줍니다.

---

## 📱 PWA — 홈 화면에 앱처럼 설치

- `manifest.webmanifest`: 이름 `루시의 플레이하우스`, 짧은 이름 `플레이하우스`, `start_url: "./"`, `display: "standalone"`, 테마/배경 `#f7ecd9`(장미 미로 정원의 크림 하늘색).
- 아이콘(v2.2): 루시 님이 고른 **딥 베리-플람 + 큼직한 왕관 + 핫핑크 리본 + 금빛 `LUCY / HOUSE`** 아이콘(`downloads/playhouse-icon-exact-twin-house.png`)을 `assets/`에 넣었습니다.
  - `icon-192.png` · `icon-512.png` — 원본 그대로(가득 채움, `purpose: any`)
  - `icon-maskable-192.png` · `icon-maskable-512.png` — 그림을 **가장자리 안전 구역(원 지름 80%, 반지름 40%)** 안으로 줄이고, 남는 여백은 원본 배경에서 뽑은 **플람-베리 라디얼 그라데이션**으로 이어 붙여 이음매가 보이지 않습니다. 안드로이드 동그라미·스쿼클·둥근 사각 어느 마스크로 잘라도 왕관과 `HOUSE` 글자가 잘리지 않습니다.
  - `apple-touch-icon.png`(180) · `favicon-32.png` · `favicon-48.png` — 작은 크기에서도 읽히도록 그림 내용에 꼭 맞춰 잘라 담았습니다.
  - `manifest.webmanifest`·`index.html` 아이콘 주소에는 `?v=2.2`를 붙이고, `sw.js` 예약 캐시(`lucy-playhouse-v2.2`)에도 모든 아이콘을 넣습니다. 캐시 이름을 올렸으니 홈 화면 앱을 다시 열면 새 아이콘으로 갱신됩니다.
- `sw.js`:
  - **네트워크 먼저(network-first)**: HTML · `houses.json` · `analytics.js` · `manifest.webmanifest` · `?v=` 같은 쿼리가 붙은 요청 → 늘 최신을 먼저 받아 오고, 오프라인일 때만 캐시로 대체합니다. 낡은 버전이 남지 않습니다.
  - **정적 자산**(그림·글꼴·썸네일): 캐시 먼저 + 뒤에서 조용히 갱신(stale-while-revalidate).
  - 새 버전을 낼 때는 `sw.js`의 `CACHE_NAME`(지금 `lucy-playhouse-v2.2`)을 올리고 `index.html`의 아이콘 `?v=2.2`도 함께 올려 주세요.
- 설치: 휴대폰 Chrome에서 주소를 연 뒤 `홈 화면에 추가`, 데스크톱 Chrome 주소창의 설치 아이콘을 누르면 앱처럼 열립니다.

## 🎨 시리즈 표준 지킴

- **저작권 3종**
  1. 첫 방문 1회 「사용 약속」 모달 (`확인하고 시작`)
  2. 연보라 대각선 `@lucy_ssam_2000` 워터마크
  3. 푸터 `© 2027 루시쌤 (@lucy_ssam_2000) · 유료 강의·기관 사용은 인스타 DM 문의`
- 화면 어디에도 실명을 넣지 않습니다(공개 서명은 `@lucy_ssam_2000` 하나).
- **낮/노을/밤 자동 테마**: `07~16 낮`, `17~18 노을`, `19~06 밤` (상단 `☀️ 자동` 버튼으로 `자동 → 낮 → 노을 → 밤` 직접 바꾸기 가능).
  노을·밤에는 정원의 랜턴·별·달·반딧불·금빛 발자국 길과 **여섯 집 메달리온 창문 불빛**, 루시 & 시계토끼 halo가 켜집니다.
- **소리**: 모두 부드러운 Web Audio 합성음(토끼굴 whoosh+차임, 요술봉 `따르릉~` 오르골 아르페지오, 오르골 음악 상자). 상단 `🔊/🔇` 효과음, `🎵` 음악 상자 토글. 앱을 벗어나면 즉시 멈춥니다.
- **달려가기(v2.1)**: 메달리온을 누르면 `house_click` 기록과 함께 약 0.85초 동안 루시 & 시계토끼가 목적지 집까지 달려간 뒤 같은 탭(`location.assign`)으로 그 집을 엽니다. 뒤로가기·`pageshow`·`visibilitychange` 때는 분수 광장으로 다시 리셋됩니다. 새 탭 열기(Ctrl/Cmd+클릭)는 브라우저 기본 동작을 그대로 씁니다.
- **화면**: 휴대폰 `390×844`·`360×636`에서 스크롤 없이 한 화면(세로 9:16 미로), 데스크톱 `1920×1080`에서는 가로 16:9 미로가 화면을 채우고 여섯 메달리온이 각 광장 위에 놓입니다. 창 폭이 바뀌면 좌표·발자국 길이 저절로 다시 그려집니다.

## 배포 메모

- GitHub Pages 소스: `main` 브랜치 `/` (또한 같은 내용을 `gh-pages` 브랜치에도 함께 올립니다).
- 배포 후 `https://lucyssam2000.github.io/lucy-playhouse/` 와 `?stats=1` 을 확인합니다.
