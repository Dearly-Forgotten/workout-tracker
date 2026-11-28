# 원탭 운동 달력 (One-Tap Workout Calendar)

버튼 **한 번**으로 오늘 운동한 부위를 기록하는 초경량 정적 웹앱. 빌드·서버·프레임워크 없이
`index.html` + `style.css` + `app.js` 세 파일로만 동작하고, 기록은 브라우저 `localStorage`에만 저장된다.

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 구조, iOS 홈 화면 추가용 메타 태그 |
| `style.css` | 다크 피트니스 UI, 360px~430px 모바일 최적화 |
| `app.js` | 기록·달력·통계·백업 로직 (의존성 0) |
| `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | 앱 아이콘 |
| `manifest.webmanifest` | 홈 화면 추가 시 앱 이름·테마색·아이콘 |
| `preview_mobile.png` | 390×844 검수용 스크린샷 |

## 쓰는 법

1. **원탭 기록** — 위쪽 6개 버튼(`가슴·삼두`, `등·이두`, `하체·어깨`, `어깨`, `하체`, `휴식`) 중 하나를 누르면
   선택된 날짜에 **즉시 저장**된다. 같은 버튼을 다시 누르면 해제된다.
   - 하루에 두 부위까지 겹쳐 기록할 수 있다(예: `가슴·삼두` + `어깨`).
   - `휴식`을 누르면 그 날의 운동 부위는 지워지고 휴식만 남는다. 다시 부위를 누르면 휴식이 풀린다.
2. **다른 부위·메모** — `+ 다른 부위 · 메모`를 열면 `등`, `가슴·이두`, `등·삼두`, `가슴`, `이두`, `삼두`,
   `유산소`, `복근` 같은 커스텀 부위와 짧은 메모(60자)를 넣을 수 있다. 기본 화면은 이 버튼을 접어둔 상태로 단순하게 유지된다.
3. **날짜 선택** — 달력에서 아무 날짜나 누르면 그 날짜가 선택되고 기록 패널로 스크롤된다. 이미 기록된 날은
   버튼이 켜진 상태로 보이고, 다시 눌러 수정·해제할 수 있다. `이 날 지우기`는 그날 기록을 지우고
   하단에 **되돌리기** 버튼을 띄운다. `오늘` 버튼으로 오늘로 돌아온다.
4. **다음 운동 추천** — 상단 배지가 직전 운동 기록을 보고 다음 차례 분할을 제안한다.
   벌크업 3분할 로테이션 `가슴·삼두 → 등·이두 → 하체·어깨`를 기본으로 하고, 기록이 없으면 `가슴·삼두`부터 시작한다.
   추천 분할 버튼에는 점선 테두리와 `추천` 표시가 붙는다. (일요일은 휴식 권장 문구를 덧붙인다.)
5. **통계** — 이번 주(월~일) 운동 횟수, 이번 달 운동 일수, 연속 운동 일수, 이번 달 부위별 횟수를 보여준다. 휴식일은 운동 횟수에 들어가지 않는다.
6. **백업** — `JSON 내보내기`는 `workout-backup-YYYY-MM-DD.json` 파일을 내려받고,
   `가져오기`는 그 파일을 읽어 날짜별로 덮어쓰며 합친다(다른 날짜 기록은 그대로 유지).

## 데이터 구조

- 저장 키: `localStorage["onetap-workout-v1"]`
- 형식:

```json
{
  "version": 1,
  "seeded": true,
  "records": {
    "2026-11-24": { "parts": ["등·삼두"], "memo": "" },
    "2026-11-25": { "parts": ["휴식"], "memo": "" }
  }
}
```

- 앱을 **처음 연 기기**에서만 아래 기록을 시드로 채운다(이후엔 사용자가 고친 내용 그대로 유지).
  2026-11-21 `어깨` · 11-22 `등` · 11-23 `가슴·이두` · 11-24 `등·삼두` · 11-25~27 `휴식`
- 부위별 고유 색: 가슴·삼두 `#ff5f6d` · 등·이두 `#4d8dff` · 하체·어깨 `#22d3a0` · 어깨 `#ffb020` ·
  하체 `#22c3d6` · 휴식 `#7c8798`. 커스텀 부위는 고정 색을 쓰고, 목록에 없는 부위는 이름 해시로 색을 정한다.

## iPhone에 설치

Safari로 페이지를 연 뒤 **공유 → 홈 화면에 추가**. `apple-mobile-web-app-capable`,
`apple-mobile-web-app-status-bar-style: black-translucent`, `apple-touch-icon`, `manifest`가 들어 있어
주소창 없이 앱처럼 열린다. 기록은 기기 브라우저에만 남으므로 기기를 바꾸면 `JSON 내보내기`로 옮기면 된다.

## 로컬에서 열기

```bash
cd workout_tracker
python3 -m http.server 8000
# http://localhost:8000
```

`index.html`을 더블클릭해 `file://`로 열어도 동작한다(iOS는 로컬 파일 대신 GitHub Pages 사용).

## 배포 (GitHub Pages)

- 라이브: **https://dearly-forgotten.github.io/workout-tracker/**
- 저장소: https://github.com/Dearly-Forgotten/workout-tracker (public)
- 설정: **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`**. 빌드 결과는
  `main` 브랜치를 그대로 올린다(별도 빌드 단계·Actions 없음). 수정 사항은 `main`에 푸시하면 자동 반영된다.

```bash
git clone https://github.com/Dearly-Forgotten/workout-tracker.git
cd workout-tracker
# index.html · style.css · app.js 수정 후
git commit -am "fix: ..." && git push
```

## 검증 결과 (2026-11-28)

- `node --check app.js` 통과.
- 헤드리스 Chromium(Chromium 134)으로 390×844 / 360×640 두 뷰포트에서 실제 탭 동작 56개 항목 검사 — **56/56 통과**:
  날짜 선택 → 원탭 기록 → 새로고침 후 유지 → 월 이동(10월/12월/11월) → 다음 달 칸 탭 시 월 전환 →
  휴식/운동 상호 배타 → 메모 저장·유지 → 날짜 지우기+되돌리기 → 통계 표시 → JSON 내보내기/가져오기 →
  콘솔·페이지 에러 0건 → `document.scrollWidth === window.innerWidth`(390=390, 360=360, 가로 오버플로 0).
- 버튼 터치 영역: 390px에서 153×54px, 360px에서 141×50px (애플 권장 44px 이상).
