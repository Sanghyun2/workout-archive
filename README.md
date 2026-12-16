# workout-archive

Running · Cycling · Swimming 운동 기록과 연간 후기, 그리고 **Donation(기부금)** 을 매년 정리하는 저장소입니다.
→ https://sanghyun2.github.io/workout-archive/

운동 기록은 [intervals.icu](https://intervals.icu) 에서 GitHub Actions 로 매일 자동으로 가져오고, 기부금은 거리로 자동 계산합니다.

## Donation 계산

| 종목 | 기준 |
|---|---|
| 🏃 Running | 1km 당 300원 |
| 🚴 Cycling | 1km 당 100원 |
| 🏊 Swimming | 1km 당 500원 |
| 🏋️ Other | 거리가 기록된 경우 1km 당 300원 (Running 과 동일), 거리 없으면 0원 |

활동마다 `거리(km, 소수 둘째 자리) × 단가` 를 원 단위로 반올림한 뒤 합산합니다. 단가는 `assets/js/app.js` 의 `SPORTS` 에서 바꿀 수 있습니다.

## 화면

- 홈 `연도별` 탭: 최신 연도부터 연도별 누적 거리·횟수·Donation
- 홈 `전체 누적` 탭 (`#total`): 모든 연도 합계
- 연도 상세 `year.html?y=2026`: 후기, 요약, **월별 기부금**, 기록 표 (종목 · 🏅 대회만 필터). 표 머리글을 누르면 정렬 (기본: 최신순)

## 구조

```
index.html                  홈 (연도별 / 전체 누적 탭)
year.html?y=2026            연도 상세
assets/css, js              스타일 / 렌더링 + Donation 계산 (빌드 도구 없음)
data/years.json             표시할 연도 목록 (동기화 시 자동 추가)
data/<연도>.json             ✍️ 직접 관리: 후기, 활동별 메모, 수동 활동
data/activities/<연도>.json  🤖 자동 생성: intervals.icu 활동 (직접 수정하지 마세요, 매번 덮어씀)
scripts/sync_intervals.py   동기화 스크립트
.github/workflows/sync.yml  매일 06:00 KST + 스크립트 변경 push 시 + 수동 실행
```

## 자동 동기화 설정 (처음 한 번)

1. intervals.icu › Settings › **Developer Settings** 에서 API 키를 발급합니다.
2. 이 저장소 › Settings › Secrets and variables › Actions › **New repository secret**
   - Name: `INTERVALS_API_KEY`, Secret: 발급받은 키
3. Actions › **Sync intervals.icu** › Run workflow
   - 비우면 `years.json` 에 있는 연도 전체 + 올해를 다시 가져옵니다. 더 이전 연도는 `2023-2026` 처럼 입력.

종목 분류: Run/TrailRun/VirtualRun → Running, Ride/VirtualRide/GravelRide/MountainBikeRide/EBikeRide → Cycling, Swim/OpenWaterSwim → Swimming, 그 외 전부 → Other.
**대회**: 2027년부터 활동 이름에 `(대회)` 가 들어간 활동을 대회로 표시합니다. 2026년 이전 기록은 대회 표시를 하지 않습니다.
Strava 를 거쳐 들어온 활동은 Strava 약관 때문에 API 로 내용을 받을 수 없어 건너뜁니다.

## 직접 적는 부분: `data/<연도>.json`

```json
{
  "year": 2026,
  "review": "연간 후기",
  "notes": {
    "i12345678": { "note": "짧은 후기", "link": "https://..." }
  },
  "activities": []
}
```

- `notes`: 자동으로 가져온 활동에 후기를 붙일 때. 키는 활동 id (`data/activities/<연도>.json` 또는 intervals.icu 활동 URL 에서 확인)
- `activities`: intervals.icu 에 없는 활동을 손으로 넣을 때만. 형식은 `{ "date", "sport": "run|bike|swim|other", "title", "distance_km", "time", "event", "note", "link" }` — Donation 도 똑같이 계산됩니다.

자동 동기화가 data 폴더에 commit 하므로, 직접 수정하기 전에는 `git pull` 을 먼저 하세요.

## 로컬에서 보기

CSS·JS 를 고치면 `index.html`, `year.html` 의 `?v=` 숫자를 바꿔주세요 (브라우저 캐시 때문에 예전 파일이 보이는 것 방지).

JSON 을 `fetch` 하므로 파일을 직접 열면(file://) 동작하지 않습니다. `python -m http.server 8000` 또는 VS Code Live Server 를 사용하세요.

## ⚠️ 공개 범위

Pages 는 public 저장소로 공개됩니다.
- 자동 동기화로 공개되는 것: 활동 **날짜·종목·이름·거리·기록 시간**. GPS 경로·심박 등은 가져오지 않습니다. 활동 이름에 장소가 들어가 있다면 그대로 보입니다.
- **영수증 이미지, 주민등록번호, 주소, 연락처**는 커밋하지 마세요. 원본은 `private/` 폴더(커밋 제외)나 별도로 보관하세요.
- API 키는 반드시 Secret 에만 넣고 파일에 적지 마세요.
