// Workout Archive — JSON 데이터를 읽어 화면을 그린다. 외부 라이브러리 없음.
const WA = (() => {
  // rate: 1km 당 기부금(원)
  const SPORTS = {
    run: { label: "Running", icon: "🏃", rate: 300 },
    bike: { label: "Cycling", icon: "🚴", rate: 100 },
    swim: { label: "Swimming", icon: "🏊", rate: 500 },
    other: { label: "Other", icon: "🏋️", rate: 0 },
  };
  const sportOf = (a) => SPORTS[a.sport] || SPORTS.other;
  const sportKey = (a) => (SPORTS[a.sport] ? a.sport : "other");

  const won = (n) => "₩" + Number(n || 0).toLocaleString("ko-KR");
  const km = (n) => (Math.round((n || 0) * 10) / 10).toLocaleString("ko-KR") + " km";
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 활동 1건의 기부금 = 거리(km) × 종목별 단가, 원 단위 반올림
  const donationOf = (a) => Math.round((Number(a.distance_km) || 0) * sportOf(a).rate);

  async function getJSON(path) {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(`${path} 를 불러오지 못했습니다 (${res.status})`);
    return res.json();
  }

  // 수동 파일(data/<y>.json) + 자동 동기화 파일(data/activities/<y>.json)을 합친다.
  async function loadYear(y) {
    const manual = await getJSON(`data/${y}.json`);
    let synced = [];
    try {
      synced = await getJSON(`data/activities/${y}.json`);
    } catch (e) {
      // 아직 동기화 전인 연도
    }
    const notes = manual.notes || {};
    const activities = [...synced.map((a) => ({ ...a, ...(notes[a.id] || {}) })), ...(manual.activities || [])]
      .map((a) => ({ ...a, sport: sportKey(a), donation: donationOf(a) }))
      .sort((a, b) => a.date.localeCompare(b.date));
    return { ...manual, year: String(y), activities };
  }

  function summarize(activities) {
    const s = { donation: 0 };
    for (const k in SPORTS) s[k] = { count: 0, km: 0, donation: 0 };
    for (const a of activities) {
      const t = s[a.sport];
      t.count++;
      t.km += Number(a.distance_km) || 0;
      t.donation += a.donation;
      s.donation += a.donation;
    }
    return s;
  }

  function cardsHTML(s) {
    const sportCards = Object.entries(SPORTS)
      .map(([k, v]) => {
        const sub = v.rate ? `${s[k].count}회 · ${won(s[k].donation)}` : `${s[k].count}회`;
        return `<div class="card"><div class="k">${v.icon} ${v.label}</div><div class="v">${km(s[k].km)}</div><div class="m">${sub}</div></div>`;
      })
      .join("");
    return sportCards + `<div class="card accent"><div class="k">💝 Donation</div><div class="v">${won(s.donation)}</div><div class="m">합계</div></div>`;
  }

  function rateNote() {
    return Object.values(SPORTS)
      .filter((v) => v.rate)
      .map((v) => `${v.label} ${v.rate}원/km`)
      .join(" · ");
  }

  function showError(e) {
    const el = document.getElementById("error");
    el.hidden = false;
    el.textContent = e.message;
    console.error(e);
  }

  async function renderHome() {
    try {
      const years = (await getJSON("data/years.json")).map(String).sort().reverse();
      const data = await Promise.all(years.map(loadYear));
      document.getElementById("rates").textContent = `기부금 기준: ${rateNote()}`;

      document.getElementById("years").innerHTML = data
        .map((d) => {
          const s = summarize(d.activities);
          return `<section class="year-block">
            <div class="year-head"><h2><a href="year.html?y=${d.year}">${d.year}</a></h2>
              <span class="year-don">💝 ${won(s.donation)}</span>
              <a class="more" href="year.html?y=${d.year}">월별 · 상세 →</a></div>
            <div class="cards">${cardsHTML(s)}</div></section>`;
        })
        .join("");

      const all = data.flatMap((d) => d.activities);
      const range = years.length ? `${years[years.length - 1]} – ${years[0]}` : "";
      document.getElementById("total").innerHTML =
        `<p class="sub">${range}</p><div class="cards">${cardsHTML(summarize(all))}</div>`;

      const tabs = document.getElementById("tabs");
      const show = () => {
        const tab = location.hash === "#total" ? "total" : "years";
        tabs.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
        document.getElementById("years").hidden = tab !== "years";
        document.getElementById("total").hidden = tab !== "total";
      };
      window.addEventListener("hashchange", show);
      show();
    } catch (e) {
      showError(e);
    }
  }

  function monthlyHTML(y, acts) {
    const now = new Date();
    let last = 0;
    for (const a of acts) last = Math.max(last, Number(a.date.slice(5, 7)));
    if (Number(y) === now.getFullYear()) last = Math.max(last, now.getMonth() + 1);
    if (Number(y) < now.getFullYear() && last) last = 12;

    const keys = Object.keys(SPORTS).filter((k) => SPORTS[k].rate);
    const rows = [];
    const tot = { donation: 0 };
    keys.forEach((k) => (tot[k] = 0));
    for (let m = 1; m <= last; m++) {
      const mm = String(m).padStart(2, "0");
      const s = summarize(acts.filter((a) => a.date.slice(5, 7) === mm));
      keys.forEach((k) => (tot[k] += s[k].km));
      tot.donation += s.donation;
      rows.push(
        `<tr><td>${m}월</td>${keys.map((k) => `<td class="num">${km(s[k].km)}</td>`).join("")}<td class="num strong">${won(s.donation)}</td></tr>`
      );
    }
    const head = `<thead><tr><th>월</th>${keys.map((k) => `<th class="num">${SPORTS[k].icon} ${SPORTS[k].label}</th>`).join("")}<th class="num">💝 Donation</th></tr></thead>`;
    const body = rows.length ? rows.join("") : `<tr><td colspan="${keys.length + 2}" class="empty">기록 없음</td></tr>`;
    const foot = `<tfoot><tr><td>합계</td>${keys.map((k) => `<td class="num">${km(tot[k])}</td>`).join("")}<td class="num">${won(tot.donation)}</td></tr></tfoot>`;
    return head + `<tbody>${body}</tbody>` + foot;
  }

  async function renderYear() {
    try {
      const y = new URLSearchParams(location.search).get("y");
      if (!/^\d{4}$/.test(y || "")) throw new Error("연도가 지정되지 않았습니다. 예: year.html?y=2026");
      const d = await loadYear(y);
      const acts = d.activities;
      document.title = `${y} · Workout Archive`;
      document.getElementById("title").textContent = `${y}년 기록`;
      document.getElementById("review").textContent = d.review || "(후기 없음)";
      document.getElementById("summary").innerHTML = cardsHTML(summarize(acts));
      document.getElementById("rates").textContent = `기부금 기준: ${rateNote()}`;
      document.getElementById("monthly").innerHTML = monthlyHTML(y, acts);

      const filters = document.getElementById("filters");
      const opts = [["all", "All"], ...Object.entries(SPORTS).map(([k, v]) => [k, `${v.icon} ${v.label}`])];
      filters.innerHTML =
        opts.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join("") +
        `<button data-race="1" class="race">🏅 대회만</button>`;

      let sport = "all";
      let raceOnly = false;
      const draw = () => {
        filters.querySelectorAll("button[data-k]").forEach((b) => b.classList.toggle("on", b.dataset.k === sport));
        filters.querySelector("button[data-race]").classList.toggle("on", raceOnly);
        const rows = acts.filter((a) => (sport === "all" || a.sport === sport) && (!raceOnly || a.event));
        document.getElementById("activities").innerHTML =
          `<thead><tr><th>날짜</th><th>종목</th><th>제목</th><th class="num">거리</th><th class="num">기록</th><th class="num">Donation</th><th>메모</th></tr></thead><tbody>` +
          (rows.length
            ? rows
                .map((a) => {
                  const sp = sportOf(a);
                  const title = a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title);
                  return `<tr><td>${esc(a.date)}</td><td>${sp.icon} ${sp.label}</td><td>${a.event ? '<span class="tag">대회</span> ' : ""}${title}</td><td class="num">${km(a.distance_km)}</td><td class="num">${esc(a.time)}</td><td class="num">${a.donation ? won(a.donation) : "-"}</td><td>${esc(a.note)}</td></tr>`;
                })
                .join("")
            : `<tr><td colspan="7" class="empty">기록 없음</td></tr>`) +
          `</tbody>`;
      };
      filters.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.race) raceOnly = !raceOnly;
        else sport = b.dataset.k;
        draw();
      });
      draw();
    } catch (e) {
      showError(e);
    }
  }

  return { renderHome, renderYear };
})();
