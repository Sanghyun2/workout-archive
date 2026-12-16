# workout-archive

달리기 · 싸이클 · 수영 운동 기록과 연간 후기, 그리고 **기부 내역**을 매년 정리하는 저장소입니다.
→ https://sanghyun2.github.io/workout-archive/

운동 기록은 [intervals.icu](https://intervals.icu) 에서 GitHub Actions 로 매일 자동으로 가져오고,
후기와 기부 내역은 직접 적습니다.

## 구조

```
index.html                  홈: 전체 누적 + 연도별 카드 (거리·횟수·기부금 합계)
year.html?y=2026            연도 상세: 후기, 요약, 기록 표(종목·대회 필터), 기부 내역 + 합계
assets/css, js              스타일 / 렌더링 스크립트 (빌드 도구 없음)
data/years.json             표시할 연도 목록 (동기화 시 자동 추가)
data/<연도>.json             ✍️ 직접 관리: 후기, 기부 내역, 활동별 메모
data/activities/<연도>.json  🤖 자동 생성: intervals.icu 활동 (직접 수정하지 마세요, 매번 덮어씀)
scripts/sync_intervals.py   동기화 스크립트
.github/workflows/sync.yml  매일 06:00 KST 실행 + 수동 실행
```

## 자동 동기화 설정 (처음 한 번)

1. intervals.icu › Settings › **Developer Settings** 에서 API 키를 발급합니다.
2. 이 저장소 › Settings › Secrets and variables › Actions › **New repository secret**
   - Name: `INTERVALS_API_KEY`, Secret: 발급받은 키
3. Actions › **Sync intervals.icu** › Run workflow
   - `years` 에 `2023-2026` 처럼 입력하면 과거 기록을 한 번에 가져옵니다. 비우면 올해만.

가져오는 종목: Run/TrailRun/VirtualRun, Ride/VirtualRide/GravelRide/MountainBikeRide/EBikeRide, Swim/OpenWaterSwim.
intervals.icu 에서 **race** 로 표시한 활동은 "대회"로 표시됩니다.
Strava 를 거쳐 들어온 활동은 Strava 약관 때문에 API 로 내용을 받을 수 없어 건너뜁니다.

## 직접 적는 부분: `data/<연도>.json`

```json
{
  "year": 2026,
  "review": "연간 후기",
  "notes": {
    "i12345678": { "note": "짧은 후기", "link": "https://..." }
  },
  "activities": [],
  "donations": [
    { "date": "2026-04-05", "org": "기부처", "amount": 30000,
      "related": "OO 마라톤 하프", "receipt": "영수증 번호/메모" }
  ]
}
```

- `notes`: 자동으로 가져온 활동에 후기를 붙일 때. 키는 활동 id (`data/activities/<연도>.json` 또는 intervals.icu 활동 URL 에서 확인)
- `activities`: intervals.icu 에 없는 활동을 손으로 넣을 때만. 형식은 `{ "date", "sport": "run|bike|swim", "title", "distance_km", "time", "event", "note", "link" }`
- `donations.amount`: 원 단위 정수

자동 동기화가 data 폴더에 commit 하므로, 직접 수정하기 전에는 `git pull` 을 먼저 하세요.

## 로컬에서 보기

JSON 을 `fetch` 하므로 파일을 직접 열면(file://) 동작하지 않습니다. `python -m http.server 8000` 또는 VS Code Live Server 를 사용하세요.

## ⚠️ 공개 범위

Pages 는 public 저장소로 공개됩니다.
- 자동 동기화로 공개되는 것: 활동 **날짜·종목·이름·거리·기록 시간**. GPS 경로·심박 등은 가져오지 않습니다. 활동 이름에 장소가 들어가 있다면 그대로 보입니다.
- **영수증 이미지, 주민등록번호, 주소, 연락처**는 커밋하지 마세요. 원본은 `private/` 폴더(커밋 제외)나 별도로 보관하세요.
- API 키는 반드시 Secret 에만 넣고 파일에 적지 마세요.
