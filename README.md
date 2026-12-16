# workout-archive

달리기 · 싸이클 · 수영 운동 기록과 연간 후기, 그리고 **기부 내역**을 매년 정리하는 저장소입니다.
GitHub Pages로 `https://<username>.github.io/workout-archive/` 에서 볼 수 있습니다.

## 구조

```
index.html          홈: 전체 누적 + 연도별 카드 (거리·횟수·기부금 합계)
year.html?y=2026    연도 상세: 후기, 요약, 기록 표(종목 필터), 기부 내역 + 합계
assets/css, js      스타일 / 렌더링 스크립트 (빌드 도구 없음)
data/years.json     표시할 연도 목록
data/<연도>.json     해당 연도의 후기·활동·기부 내역
```

## 기록 추가하기

1. `data/<연도>.json` 의 `activities` 또는 `donations` 배열에 항목을 추가합니다.
2. 새 연도를 시작하면 `data/2027.json` 을 만들고 `data/years.json` 에 `"2027"` 을 추가합니다.

```json
{
  "year": 2026,
  "review": "연간 후기",
  "activities": [
    { "date": "2026-04-05", "sport": "run", "title": "OO 마라톤 하프",
      "distance_km": 21.1, "time": "1:58:30", "event": true,
      "note": "짧은 후기", "link": "" }
  ],
  "donations": [
    { "date": "2026-04-05", "org": "기부처", "amount": 30000,
      "related": "OO 마라톤 하프", "receipt": "영수증 번호/메모" }
  ]
}
```

- `sport`: `run` | `bike` | `swim`
- `distance_km`: km 단위 숫자 (수영 1500m → `1.5`)
- `event`: 대회면 `true`
- `amount`: 원 단위 정수

## 로컬에서 보기

JSON을 `fetch` 하므로 파일을 직접 열면(file://) 동작하지 않습니다. 간단한 서버를 띄우세요.

```
python -m http.server 8000
```

→ http://localhost:8000/

## GitHub Pages 설정

Settings → Pages → Source: **Deploy from a branch** → Branch: `main` / `/ (root)`

## ⚠️ 개인정보 주의

Pages는 public 저장소로 공개됩니다. **영수증 이미지, 주민등록번호, 주소, 연락처**는 커밋하지 마세요.
기부 확인용으로는 기부처·금액·영수증 번호 정도만 기록하고, 원본 영수증은 별도로 보관하세요.
