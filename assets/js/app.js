// Workout Archive — JSON 데이터를 읽어 화면을 그린다. 외부 라이브러리 없음.
const WA = (() => {
  // rate: 1km 당 기부금(원). Other 는 거리가 기록된 경우 Running 과 같은 기준.
  const SPORTS = {
    run: { label: "Running", icon: "🏃", rate: 300 },
    bike: { label: "Cycling", icon: "🚴", rate: 100 },
    swim: { label: "Swimming", icon: "🏊", rate: 500 },
    other: { label: "Other", icon: "🏋️", rate: 300 },
  };
  const sportOf = (a) => SPORTS[a.sport] || SPORTS.other;
  const sportKey = (a) => (SPORTS[a.sport] ? a.sport : "other");

  const won = (n) => "₩" + Number(n || 0).toLocaleString("ko-KR");
  const km = (n) => (Math.round((n || 0) * 10) / 10).toLocaleString("ko-KR") + " km";
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const secs = (t) => String(t || "").split(":").reduce((acc, x) => acc * 60 + (Number(x) || 0), 0);

  // 활동 1건의 기부금 = 거리(km) × 종목별 단가, 원 단위 반올림
  const donationOf = (a) => Math.round((Number(a.distance_km) || 0) * sportOf(a).rate);

  // ---- 디자인 미리보기 (최종 선택 후 제거 예정) ----
  const THEMES = { 1: "Clean", 2: "Night Sport", 3: "Donation First", 4: "Ledger", 5: "Compact" };
  function initTheme() {
    const q = new URLSearchParams(location.search).get("theme");
    if (THEMES[q]) localStorage.setItem("wa-theme", q);
    const t = THEMES[localStorage.getItem("wa-theme")] ? localStorage.getItem("wa-theme") : "1";
    document.documentElement.dataset.theme = t;
    const bar = document.createElement("div");
    bar.className = "theme-bar";
    bar.innerHTML =
      `<span>디자인</span>` +
      Object.entries(THEMES)
        .map(([k, v]) => `<button data-t="${k}" title="${v}" class="${k === t ? "on" : ""}">${k}</button>`)
        .join("") +
      `<em>${THEMES[t]}</em>`;
    bar.addEventListener("click", (e) => {
      const k = e.target.dataset && e.target.dataset.t;
      if (!k) return;
      localStorage.setItem("wa-theme", k);
      document.documentElement.dataset.theme = k;
      bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.t === k));
      bar.querySelector("em").textContent = THEMES[k];
    });
    document.body.appendChild(bar);
  }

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
        const sub = s[k].donation ? `${s[k].count}회 · ${won(s[k].donation)}` : `${s[k].count}회`;
        return `<div class="card"><div class="k">${v.icon} ${v.label}</div><div class="v">${km(s[k].km)}</div><div class="m">${sub}</div></div>`;
      })
      .join("");
    return sportCards + `<div class="card accent"><div class="k">💝 Donation</div><div class="v">${won(s.donation)}</div><div class="m">합계</div></div>`;
  }

  function rateNote() {
    return Object.values(SPORTS)
      .map((v) => (v.label === "Other" ? `Other(거리 있는 경우) ${v.rate}원/km` : `${v.label} ${v.rate}원/km`))
      .join(" · ");
  }

  function showError(e) {
    const el = document.getElementById("error");
    el.hidden = false;
    el.textContent = e.message;
    console.error(e);
  }

  // 머리글을 누르면 정렬되는 표. cols: [{ key, label, num, sort(row), cell(row), cls }]
  function sortableTable(el, cols, rows, state, extra = {}) {
    const draw = () => {
      const col = cols.find((c) => c.key === state.key) || cols[0];
      const dir = state.dir === "asc" ? 1 : -1;
      const sorted = [...rows].sort((a, b) => {
        const x = col.sort(a), y = col.sort(b);
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
      const head = cols
        .map((c) => {
          const arrow = c.key === state.key ? (state.dir === "asc" ? " ▲" : " ▼") : "";
          return `<th data-key="${c.key}" class="sortable ${c.num ? "num" : ""} ${c.cls || ""}">${c.label}${arrow}</th>`;
        })
        .join("");
      const body = sorted.length
        ? sorted.map((r) => `<tr>${cols.map((c) => `<td class="${c.num ? "num" : ""} ${c.cls || ""}">${c.cell(r)}</td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${cols.length}" class="empty">${extra.empty || "기록 없음"}</td></tr>`;
      el.innerHTML = `<thead><tr>${head}</tr></thead><tbody>${body}</tbody>${extra.foot || ""}`;
    };
    el.onclick = (e) => {
      const th = e.target.closest("th[data-key]");
      if (!th) return;
      if (state.key === th.dataset.key) state.dir = state.dir === "asc" ? "desc" : "asc";
      else Object.assign(state, { key: th.dataset.key, dir: "desc" });
      draw();
    };
    draw();
  }

  async function renderHome() {
    initTheme();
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

  function renderMonthly(y, acts) {
    const now = new Date();
    let last = 0;
    for (const a of acts) last = Math.max(last, Number(a.date.slice(5, 7)));
    if (Number(y) === now.getFullYear()) last = Math.max(last, now.getMonth() + 1);
    if (Number(y) < now.getFullYear() && last) last = 12;

    const keys = Object.keys(SPORTS);
    const rows = [];
    for (let m = 1; m <= last; m++) {
      const mm = String(m).padStart(2, "0");
      rows.push({ m, s: summarize(acts.filter((a) => a.date.slice(5, 7) === mm)) });
    }
    const tot = summarize(acts);
    const cols = [
      { key: "m", label: "월", sort: (r) => r.m, cell: (r) => `${r.m}월` },
      ...keys.map((k) => ({ key: k, label: `${SPORTS[k].icon} ${SPORTS[k].label}`, num: true, sort: (r) => r.s[k].km, cell: (r) => km(r.s[k].km) })),
      { key: "don", label: "💝 기부금", num: true, cls: "strong", sort: (r) => r.s.donation, cell: (r) => won(r.s.donation) },
    ];
    const foot = `<tfoot><tr><td>합계</td>${keys.map((k) => `<td class="num">${km(tot[k].km)}</td>`).join("")}<td class="num">${won(tot.donation)}</td></tr></tfoot>`;
    sortableTable(document.getElementById("monthly"), cols, rows, { key: "m", dir: "desc" }, { foot });
  }

  async function renderYear() {
    initTheme();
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
      renderMonthly(y, acts);

      const filters = document.getElementById("filters");
      const opts = [["all", "All"], ...Object.entries(SPORTS).map(([k, v]) => [k, `${v.icon} ${v.label}`])];
      filters.innerHTML =
        opts.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join("") +
        `<button data-race="1" class="race">🏅 대회만</button>`;

      const cols = [
        { key: "date", label: "날짜", sort: (a) => a.date + (a.id || ""), cell: (a) => esc(a.date) },
        { key: "sport", label: "종목", sort: (a) => sportOf(a).label, cell: (a) => `${sportOf(a).icon} ${sportOf(a).label}` },
        {
          key: "title", label: "제목", cls: "title", sort: (a) => a.title || "",
          cell: (a) => {
            const t = a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title);
            return `${a.event ? '<span class="tag">대회</span>' : ""}<span class="clip" title="${esc(a.title)}">${t}</span>`;
          },
        },
        { key: "km", label: "거리", num: true, sort: (a) => Number(a.distance_km) || 0, cell: (a) => km(a.distance_km) },
        { key: "time", label: "기록", num: true, sort: (a) => secs(a.time), cell: (a) => esc(a.time) },
        { key: "don", label: "기부금", num: true, sort: (a) => a.donation, cell: (a) => (a.donation ? won(a.donation) : "-") },
        { key: "note", label: "메모", cls: "note", sort: (a) => a.note || "", cell: (a) => esc(a.note) },
      ];
      const state = { key: "date", dir: "desc" };

      let sport = "all";
      let raceOnly = false;
      const draw = () => {
        filters.querySelectorAll("button[data-k]").forEach((b) => b.classList.toggle("on", b.dataset.k === sport));
        filters.querySelector("button[data-race]").classList.toggle("on", raceOnly);
        const rows = acts.filter((a) => (sport === "all" || a.sport === sport) && (!raceOnly || a.event));
        sortableTable(document.getElementById("activities"), cols, rows, state);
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
