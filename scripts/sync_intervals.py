"""intervals.icu 에서 모든 활동(달리기/사이클/수영/기타)을 가져와 data/activities/<연도>.json 으로 저장한다.

사용법:
    INTERVALS_API_KEY=... python scripts/sync_intervals.py            # years.json 의 연도 전체 + 올해
    INTERVALS_API_KEY=... python scripts/sync_intervals.py --years 2023-2026
"""
import argparse
import base64
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
API = "https://intervals.icu/api/v1/athlete/0/activities"
UA = "Mozilla/5.0 (compatible; workout-archive-sync/1.0)"

SPORT_MAP = {
    "Run": "run", "TrailRun": "run", "VirtualRun": "run",
    "Ride": "bike", "VirtualRide": "bike", "GravelRide": "bike",
    "MountainBikeRide": "bike", "EBikeRide": "bike",
    "Swim": "swim", "OpenWaterSwim": "swim",
}


RACE_TAG = "(대회)"
RACE_FROM_YEAR = 2027  # 2027년부터 이름에 "(대회)" 를 붙인 활동을 대회로 본다


def parse_years(spec, listed):
    if not spec:
        # 기본: 이미 있는 연도 전체 + 올해 (연도당 API 1회라 부담 없음)
        return sorted({int(y) for y in listed} | {dt.date.today().year})
    years = set()
    for part in spec.replace(" ", "").split(","):
        if "-" in part:
            a, b = part.split("-")
            years.update(range(int(a), int(b) + 1))
        elif part:
            years.add(int(part))
    return sorted(years)


def fetch(year, key):
    url = f"{API}?oldest={year}-01-01&newest={year}-12-31"
    token = base64.b64encode(f"API_KEY:{key}".encode()).decode()
    req = urllib.request.Request(url, headers={
        "Authorization": f"Basic {token}", "User-Agent": UA, "Accept": "application/json",
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 2:
                time.sleep(int(e.headers.get("Retry-After", "30")))
                continue
            if e.code in (401, 403):
                sys.exit(f"인증 실패 ({e.code}): INTERVALS_API_KEY 를 확인하세요.")
            raise


def fmt_time(sec):
    sec = int(sec or 0)
    return f"{sec // 3600}:{sec % 3600 // 60:02d}:{sec % 60:02d}"


def convert(raw):
    out, skipped_stub = [], 0
    for a in raw:
        sport = SPORT_MAP.get(a.get("type"), "other")
        if not a.get("distance") and not a.get("moving_time"):
            skipped_stub += 1  # Strava 경유 활동 등 내용이 비어 있는 항목
            continue
        date = (a.get("start_date_local") or "")[:10]
        name = a.get("name") or ""
        out.append({
            "id": str(a["id"]),
            "date": date,
            "sport": sport,
            "type": a.get("type"),
            "title": name,
            "distance_km": round((a.get("distance") or 0) / 1000, 2),
            "time": fmt_time(a.get("moving_time")),
            "event": date[:4] >= str(RACE_FROM_YEAR) and RACE_TAG in name,
        })
    out.sort(key=lambda x: (x["date"], x["id"]))
    return out, skipped_stub


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--years", default=os.environ.get("SYNC_YEARS", ""))
    args = p.parse_args()

    key = os.environ.get("INTERVALS_API_KEY", "").strip()
    if not key:
        sys.exit("INTERVALS_API_KEY 가 설정되지 않았습니다. GitHub repo › Settings › Secrets › Actions 에 등록하세요.")

    years_file = DATA / "years.json"
    listed = set(json.loads(years_file.read_text(encoding="utf-8"))) if years_file.exists() else set()

    for year in parse_years(args.years, listed):
        raw = fetch(year, key)
        acts, stub = convert(raw)
        counts = {k: sum(1 for a in acts if a["sport"] == k) for k in ("run", "bike", "swim", "other")}
        print(f"{year}: 받음 {len(raw)} / 저장 {len(acts)} {counts} / 빈 항목(Strava 등) {stub}")
        if raw:
            s = raw[0]
            print(f"  예시 원값: type={s.get('type')} distance={s.get('distance')} moving_time={s.get('moving_time')}")
        if not acts and str(year) not in listed:
            continue
        write_json(DATA / "activities" / f"{year}.json", acts)
        manual = DATA / f"{year}.json"
        if not manual.exists():
            write_json(manual, {"year": year, "review": "", "notes": {}, "activities": []})
        listed.add(str(year))

    write_json(years_file, sorted(listed))


if __name__ == "__main__":
    main()
