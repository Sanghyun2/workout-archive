// Workout Archive — JSON 데이터를 읽어 화면을 그린다. 외부 라이브러리 없음.
const WA = (() => {
  const SPORTS = {
    run: { label: "달리기", icon: "🏃" },
    bike: { label: "싸이클", icon: "🚴" },
    swim: { label: "수영", icon: "🏊" },
  };

  const won = (n) => "₩" + Number(n || 0).toLocaleString("ko-KR");
  const km = (n) => (Math.round((n || 0) * 10) / 10).toLocaleString("ko-KR") + " km";
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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
    const activities = [
      ...synced.map((a) => ({ ...a, ...(notes[a.id] || {}) })),
      ...(manual.activities || []),
    ];
    return { ...manual, activities };
  }

  function summarize(list) {
    const s = { donation: 0, count: 0 };
    for (const k in SPORTS) s[k] = { count: 0, km: 0 };
    for (const y of list) {
      for (const a of y.activities || []) {
        if (!s[a.sport]) continue;
        s[a.sport].count++;
        s[a.sport].km += Number(a.distance_km) || 0;
        s.count++;
      }
      for (const d of y.donations || []) s.donation += Number(d.amount) || 0;
    }
    return s;
  }

  function cardsHTML(s) {
    const sportCards = Object.entries(SPORTS)
      .map(([k, v]) => `<div class="card"><div class="k">${v.icon} ${v.label}</div><div class="v">${km(s[k].km)}</div><div class="m">${s[k].count}회</div></div>`)
      .join("");
    return sportCards + `<div class="card accent"><div class="k">💝 기부금</div><div class="v">${won(s.donation)}</div><div class="m">합계</div></div>`;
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
      document.getElementById("total").innerHTML = cardsHTML(summarize(data));
      document.getElementById("years").innerHTML = data
        .map((d, i) => {
          const s = summarize([d]);
          const line = Object.entries(SPORTS).map(([k, v]) => `${v.icon} ${km(s[k].km)}`).join(" · ");
          return `<a class="card year" href="year.html?y=${years[i]}"><div class="v">${years[i]}</div><div class="m">${line}</div><div class="m">💝 ${won(s.donation)}</div></a>`;
        })
        .join("");
    } catch (e) {
      showError(e);
    }
  }

  async function renderYear() {
    try {
      const y = new URLSearchParams(location.search).get("y");
      if (!/^\d{4}$/.test(y || "")) throw new Error("연도가 지정되지 않았습니다. 예: year.html?y=2026");
      const d = await loadYear(y);
      document.title = `${y} · Workout Archive`;
      document.getElementById("title").textContent = `${y}년 기록`;
      document.getElementById("review").textContent = d.review || "(후기 없음)";
      document.getElementById("summary").innerHTML = cardsHTML(summarize([d]));

      const acts = [...(d.activities || [])].sort((a, b) => a.date.localeCompare(b.date));
      const filters = document.getElementById("filters");
      const opts = [["all", "전체"], ...Object.entries(SPORTS).map(([k, v]) => [k, `${v.icon} ${v.label}`])];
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
          `<thead><tr><th>날짜</th><th>종목</th><th>제목</th><th class="num">거리</th><th class="num">기록</th><th>메모</th></tr></thead><tbody>` +
          (rows.length
            ? rows
                .map((a) => {
                  const sp = SPORTS[a.sport] || { icon: "", label: a.sport };
                  const title = a.link ? `<a href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title);
                  return `<tr><td>${esc(a.date)}</td><td>${sp.icon} ${esc(sp.label)}</td><td>${a.event ? '<span class="tag">대회</span> ' : ""}${title}</td><td class="num">${km(a.distance_km)}</td><td class="num">${esc(a.time)}</td><td>${esc(a.note)}</td></tr>`;
                })
                .join("")
            : `<tr><td colspan="6" class="empty">기록 없음</td></tr>`) +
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

      const dons = [...(d.donations || [])].sort((a, b) => a.date.localeCompare(b.date));
      const total = dons.reduce((t, x) => t + (Number(x.amount) || 0), 0);
      document.getElementById("donations").innerHTML =
        `<thead><tr><th>날짜</th><th>기부처</th><th>관련 활동</th><th>영수증/메모</th><th class="num">금액</th></tr></thead><tbody>` +
        (dons.length
          ? dons.map((x) => `<tr><td>${esc(x.date)}</td><td>${esc(x.org)}</td><td>${esc(x.related)}</td><td>${esc(x.receipt)}</td><td class="num">${won(x.amount)}</td></tr>`).join("")
          : `<tr><td colspan="5" class="empty">기부 내역 없음</td></tr>`) +
        `</tbody><tfoot><tr><td colspan="4">합계</td><td class="num">${won(total)}</td></tr></tfoot>`;
    } catch (e) {
      showError(e);
    }
  }

  return { renderHome, renderYear };
})();
