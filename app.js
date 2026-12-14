/* Live Life Health Care Lab — rate list app
   Data: data.js (window.LAB_DATA). Everything runs on the phone; no network calls. */
(() => {
  "use strict";

  const DATA = window.LAB_DATA || {};
  const TESTS = DATA.tests || [];
  const PACKAGES = DATA.packages || [];

  // ---------- Small helpers ----------

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const money = (v) => "₹" + Number(v).toLocaleString("en-IN");
  const priceLabel = (item) => money(item.price) + (item.note ? "+" : "");
  const norm = (s) =>
    String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CAT_LABEL = { "Special test": "Special tests", Package: "Health package" };
  const catLabel = (c) => CAT_LABEL[c] || c;

  const CAT_ORDER = [
    "Haematology", "Biochemistry", "Serology", "Special test", "Thyroid", "Urine",
    "Electrolytes", "Motion", "Stain", "Culture", "Diagnostics", "Pathology", "Semen",
  ];
  const HOME_CATS = ["Haematology", "Biochemistry", "Serology", "Special test", "Thyroid", "Urine"];
  const PKG_INTENT = new Set(["package", "packages", "full", "body", "checkup", "master", "panel"]);

  const byId = new Map();
  for (const t of TESTS) byId.set(t.id, { ...t, kind: "test" });
  for (const p of PACKAGES) byId.set(p.id, { ...p, kind: "package" });

  const pkgViews = PACKAGES.map((p) => {
    const inner = (p.name.match(/\(([^)]*)\)/) || [])[1] || "";
    const short = p.name.replace(/\s*\(\d+\s+parameters\)\s*$/i, "").replace(/\s*\(.*\)\s*$/, "");
    const derivedCount = p.params
      ? p.params
      : inner && inner.includes(",")
        ? inner.split(",").length
        : null;
    const groups = p.groups && p.groups.length
      ? p.groups.slice()
      : inner
        ? [{ title: "Included in this panel", detail: inner }]
        : [];
    return {
      ...p,
      kind: "package",
      short,
      count: derivedCount,
      unit: p.params ? "parameters" : "tests included",
      groups,
      groupCount: groups.filter((g) => g.title !== "Included in this panel").length,
    };
  });
  for (const p of pkgViews) byId.set(p.id, p);

  const TEST_COUNT = TESTS.length;
  const PKG_COUNT = PACKAGES.length;
  const MIN_TEST = Math.min(...TESTS.map((t) => t.price));
  const MIN_PKG = Math.min(...PACKAGES.map((p) => p.price));

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    },
    del(key) { try { localStorage.removeItem(key); } catch {} },
  };

  // ---------- Search index ----------

  const SYN = {
    sugar: ["glucose", "diabetes", "hba1c"],
    hemoglobin: ["hb", "haemoglobin"],
    haemoglobin: ["hb", "hemoglobin"],
    hb: ["haemoglobin", "hemoglobin"],
    cbc: ["complete haemogram", "haemogram", "haemoglobin"],
    blood: ["haemogram", "haemoglobin", "cbc", "count"],
    cholesterol: ["lipid", "hdl", "ldl", "triglycerides", "cholesterol"],
    lipid: ["cholesterol", "triglycerides", "hdl", "ldl"],
    liver: ["bilirubin", "sgot", "sgpt", "alkaline", "albumin", "globulin"],
    lft: ["liver", "bilirubin", "sgot", "sgpt"],
    kidney: ["creatinine", "urea", "bun", "microalbumin", "renal"],
    rft: ["kidney", "urea", "creatinine"],
    thyroid: ["tsh", "t3", "t4", "tft", "ft3", "ft4"],
    diabetes: ["glucose", "hba1c", "sugar"],
    pregnancy: ["hcg", "gravindex", "pregnancy"],
    typhoid: ["widal", "typhoid"],
    stool: ["motion", "occult"],
    motion: ["stool", "occult"],
    vitamin: ["vit", "b12", "d3"],
    vit: ["vitamin"],
    heart: ["cardiac", "trop", "ckmb", "lipid", "cholesterol"],
    cardiac: ["heart", "trop", "ckmb", "lipid"],
    infection: ["culture", "widal", "dengue", "crp", "hiv", "hbsag", "hcv"],
    arthritis: ["ra", "rheumatoid", "uric", "crp"],
    fever: ["widal", "dengue", "crp", "esr"],
    allergy: ["ige", "eosinophil"],
    cancer: ["afp", "cea", "ca 125", "psa", "tumor"],
    hormone: ["cortisol", "prolactin", "fsh", "lh", "testosterone", "estradiol", "progesterone", "amh"],
    clotting: ["pt", "aptt", "bleeding", "clotting", "dimer"],
    electrolyte: ["sodium", "potassium", "chloride", "bicarbonate", "calcium"],
    electrolytes: ["sodium", "potassium", "chloride", "bicarbonate", "calcium"],
    sperm: ["semen", "motility"],
    urine: ["urinary", "microalbumin"],
    culture: ["culture", "c s"],
    profile: ["package", "lipid", "thyroid"],
    full: ["package"],
    body: ["package"],
    checkup: ["package"],
    master: ["package"],
  };
  const STOP = new Set(["test", "tests", "rate", "rates", "price", "prices", "cost", "costs", "lab", "list"]);

  const index = new Map();
  for (const item of [...TESTS, ...pkgViews]) {
    const cat = norm(catLabel(item.cat) + " " + item.cat + " " + item.code);
    index.set(item.id, {
      name: norm(item.name),
      cat,
      kw: norm(item.kw || ""),
      all: norm(item.name + " " + catLabel(item.cat) + " " + item.cat + " " + item.code + " " + (item.kw || "")),
    });
  }

  function tokenScore(token, f) {
    const alts = [token, ...(SYN[token] || [])].filter(Boolean);
    const hasWord = (text, w) => new RegExp("(^|\\s)" + w + "(?=\\s|$)").test(text);
    const direct = token.length <= 2 ? hasWord(f.all, token) : f.all.includes(token);
    let best = -1;
    for (const alt of alts) {
      const short = alt.length <= 2;
      if (short ? !hasWord(f.all, alt) : !f.all.includes(alt)) continue;
      let s;
      if (f.name === alt) s = 8;
      else if (f.name.startsWith(alt)) s = 7;
      else if (hasWord(f.name, alt)) s = 5;
      else if (!short && f.name.includes(alt)) s = 4;
      else if (!short && hasWord(f.kw, alt)) s = 3;
      else s = 2;
      if (s > best) best = s;
    }
    if (best >= 0 && direct) best += 1;
    return best;
  }

  function highlight(name, tokens) {
    const words = tokens.filter((t) => t.length > 1).sort((a, b) => b.length - a.length);
    if (!words.length) return esc(name);
    const re = new RegExp("(" + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
    return name.split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join("");
  }

  function searchTokens() {
    const qn = norm(state.q);
    if (!qn) return [];
    const parts = qn.split(" ").filter(Boolean);
    const meaningful = parts.filter((t) => !STOP.has(t));
    return meaningful.length ? meaningful : parts;
  }

  function scoreItem(item, tokens, qn) {
    const f = index.get(item.id);
    if (!f) return null;
    let score = 0;
    for (const token of tokens) {
      const hit = tokenScore(token, f);
      if (hit < 0) return null;
      score += hit;
    }
    if (!tokens.length) return 0;
    if (f.name === qn) score += 40;
    else if (f.name.startsWith(qn)) score += 24;
    if (item.kind === "package") score -= 14;
    return score;
  }

  // ---------- State ----------

  const state = {
    q: "",
    cat: "all",
    sort: "default",
    view: "home",
    pkgId: null,
  };
  let resultsPushed = false;

  const savedTheme = store.get("llab.theme", "system");
  let theme = ["system", "light", "dark"].includes(savedTheme) ? savedTheme : "system";

  const urlParams = new URLSearchParams(location.search);
  const urlTheme = urlParams.get("theme");
  if (urlTheme === "light" || urlTheme === "dark") {
    theme = urlTheme;
    document.documentElement.dataset.theme = urlTheme;
  }

  let selection = new Set(
    (store.get("llab.list.v1", []) || []).filter((id) => byId.has(id))
  );
  let recents = (store.get("llab.recent.v1", []) || []).filter((r) => typeof r === "string" && r.trim()).slice(0, 4);

  // ---------- DOM ----------

  const home = $("#home");
  const results = $("#results");
  const q = $("#q");
  const qClear = $("#qClear");
  const themeBtn = $("#themeBtn");
  const themeIcon = $("#themeIcon");
  const topbar = $("#topbar");
  const offline = $("#offline");

  const pkgRail = $("#pkgRail");
  const quickGrid = $("#quickGrid");
  const catGrid = $("#catGrid");
  const recentsSec = $("#recentsSec");
  const recentChips = $("#recentChips");

  const resKicker = $("#resKicker");
  const resTitle = $("#resTitle");
  const resClear = $("#resClear");
  const catChips = $("#catChips");
  const resCount = $("#resCount");
  const sortSel = $("#sort");
  const pkgResults = $("#pkgResults");
  const testList = $("#testList");
  const empty = $("#empty");
  const emptyTerm = $("#emptyTerm");
  const emptyChips = $("#emptyChips");

  const tray = $("#tray");
  const trayBtn = $("#trayBtn");
  const trayCount = $("#trayCount");
  const trayTotal = $("#trayTotal");

  const listSheet = $("#listSheet");
  const listSub = $("#listSub");
  const listItems = $("#listItems");
  const listTotal = $("#listTotal");
  const listFine = $("#listFine");
  const shareListBtn = $("#shareList");
  const clearListBtn = $("#clearList");

  const pkgSheet = $("#pkgSheet");
  const pkgTitle = $("#pkgTitle");
  const pkgMeta = $("#pkgMeta");
  const pkgPrice = $("#pkgPrice");
  const pkgFast = $("#pkgFast");
  const pkgGroups = $("#pkgGroups");
  const pkgAdd = $("#pkgAdd");

  const aboutSheet = $("#aboutSheet");
  const themeSeg = $("#themeSeg");

  const toast = $("#toast");
  const toastMsg = $("#toastMsg");
  const toastAct = $("#toastAct");
  const installBtn = $("#installBtn");
  const installBtn2 = $("#installBtn2");

  const sheets = [listSheet, pkgSheet, aboutSheet];

  // ---------- Facts ----------

  function fillFacts() {
    $$("[data-fact='tests']").forEach((el) => { el.textContent = TEST_COUNT; });
    $$("[data-fact='packages']").forEach((el) => { el.textContent = PKG_COUNT; });
    $$("[data-fact='from']").forEach((el) => { el.textContent = money(MIN_TEST); });
    $$("[data-fact='pkgfrom']").forEach((el) => { el.textContent = money(MIN_PKG); });
  }

  // ---------- Home ----------

  const FEATURED = ["LIVE B", "LIVE C", "LIVE D"];
  const COMMON = [
    ["Complete Haemogram", "CBC"],
    ["Blood Glucose", "Blood sugar"],
    ["HbA1C", "HbA1c"],
    ["Lipid Profile", "Lipid profile"],
    ["TFT", "Thyroid (TFT)"],
    ["Vit D3", "Vitamin D3"],
    ["Serum Creatinine", "Creatinine"],
    ["Urine Complete", "Urine routine"],
  ];

  function findTest(prefix) {
    return TESTS.find((t) => t.name.toLowerCase().startsWith(prefix.toLowerCase()));
  }

  function pkgCardHTML(p, dark) {
    return `<button class="pkg-card${dark ? " pkg-card--dark" : ""}" type="button" data-pkg="${esc(p.id)}" aria-label="${esc(p.short)}, ${esc(priceLabel(p))}, ${p.count || ""} ${esc(p.unit)}">
      <span class="pkg-top"><span>Health package</span><svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></span>
      <span class="pkg-name">${esc(p.short)}</span>
      <span class="pkg-params"><b>${p.count ?? "—"}</b>${esc(p.unit)}</span>
      <span class="pkg-foot"><span class="pkg-price">${esc(priceLabel(p))}</span><span class="pkg-open">See inside</span></span>
    </button>`;
  }

  function renderHome() {
    pkgRail.innerHTML = FEATURED.map((prefix, i) => {
      const p = pkgViews.find((x) => x.name.startsWith(prefix));
      return p ? pkgCardHTML(p, i === 2) : "";
    }).join("");

    quickGrid.innerHTML = COMMON.map(([prefix, label]) => {
      const t = findTest(prefix);
      if (!t) return "";
      return `<button class="quick" type="button" data-quick="${esc(t.name)}" aria-label="Search ${esc(t.name)}, ${esc(priceLabel(t))}">
        <span>${esc(label)}</span><b>${esc(priceLabel(t))}</b>
      </button>`;
    }).join("");

    catGrid.innerHTML = HOME_CATS.map((cat) => {
      const count = TESTS.filter((t) => t.cat === cat).length;
      const code = TESTS.find((t) => t.cat === cat)?.code || "";
      return `<button class="cat" type="button" data-cat="${esc(cat)}">
        <span class="cat-code">${esc(code)}</span>
        <span class="cat-name">${esc(catLabel(cat))}</span>
        <span class="cat-count">${count} ${count === 1 ? "test" : "tests"}</span>
      </button>`;
    }).join("");

    fillFacts();
    renderRecents();
  }

  function renderRecents() {
    if (!recents.length) {
      recentsSec.hidden = true;
      recentChips.innerHTML = "";
      return;
    }
    recentsSec.hidden = false;
    recentChips.innerHTML = recents.map((r, i) =>
      `<button class="chip" type="button" data-recent="${i}">${esc(r)}</button>`
    ).join("");
  }

  function rememberSearch() {
    const v = state.q.trim();
    if (v.length < 2) return;
    recents = [v, ...recents.filter((r) => r.toLowerCase() !== v.toLowerCase())].slice(0, 4);
    store.set("llab.recent.v1", recents);
    renderRecents();
  }

  function clearRecents() {
    recents = [];
    store.del("llab.recent.v1");
    renderRecents();
  }

  // ---------- Results ----------

  function ensureResultsHistory() {
    if (history.state?.ll !== "results") {
      history.pushState({ ll: "results" }, "");
      resultsPushed = true;
    }
  }

  function leaveResults() {
    if (resultsPushed && history.state?.ll === "results") {
      resultsPushed = false;
      history.back();
      return true;
    }
    return false;
  }

  function setView(view) {
    state.view = view;
    const isResults = view === "results";
    if (isResults) {
      if (home.hidden === false) {
        home.hidden = true;
        results.hidden = false;
        window.scrollTo(0, 0);
      } else {
        results.hidden = false;
        home.hidden = true;
      }
    } else {
      results.hidden = true;
      home.hidden = false;
    }
  }

  function dropDeepLink() {
    if (resultsPushed) return;
    const u = new URL(location.href);
    const hadQuery = u.searchParams.has("q");
    if (hadQuery) u.searchParams.delete("q");
    if (history.state?.ll === "results") {
      history.replaceState({}, "", u.pathname + u.search + u.hash);
    } else if (hadQuery) {
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
  }

  function clearFilters({ fromPop = false } = {}) {
    q.value = "";
    state.q = "";
    state.cat = "all";
    qClear.hidden = true;
    if (!fromPop && leaveResults()) return;
    if (!fromPop) dropDeepLink();
    setView("home");
    renderHome();
  }

  function showHome({ fromPop = false } = {}) {
    q.value = "";
    state.q = "";
    state.cat = "all";
    qClear.hidden = true;
    if (!fromPop) dropDeepLink();
    setView("home");
    renderHome();
    if (fromPop) window.scrollTo(0, 0);
  }

  function renderChips() {
    const chips = [
      `<button class="chip" type="button" data-cat="all" aria-pressed="${state.cat === "all"}">All <span>${TEST_COUNT}</span></button>`,
      `<button class="chip" type="button" data-cat="Package" aria-pressed="${state.cat === "Package"}">Packages <span>${PKG_COUNT}</span></button>`,
      ...CAT_ORDER.map((cat) => {
        const count = TESTS.filter((t) => t.cat === cat).length;
        return `<button class="chip" type="button" data-cat="${esc(cat)}" aria-pressed="${state.cat === cat}">${esc(catLabel(cat))} <span>${count}</span></button>`;
      }),
    ];
    catChips.innerHTML = chips.join("");
  }

  function sortItems(items) {
    const s = state.sort;
    if (s === "asc") return items.sort((a, b) => a.item.price - b.item.price || a.item.name.localeCompare(b.item.name));
    if (s === "desc") return items.sort((a, b) => b.item.price - a.item.price || a.item.name.localeCompare(b.item.name));
    if (s === "az") return items.sort((a, b) => a.item.name.localeCompare(b.item.name));
    return items.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  }

  function compute() {
    const qn = norm(state.q);
    const tokens = searchTokens();
    const cat = state.cat;
    const hasQ = Boolean(qn);
    let tests = [];
    let pkgs = [];

    if (cat !== "Package") {
      for (const t of TESTS) {
        if (cat !== "all" && t.cat !== cat) continue;
        let score = 0;
        if (hasQ) {
          score = scoreItem(t, tokens, qn);
          if (score === null) continue;
        }
        tests.push({ item: t, score });
      }
      tests = sortItems(tests);
    }

    if (cat === "Package" || (cat === "all" && hasQ)) {
      const pkgIntent = tokens.some((t) => PKG_INTENT.has(t));
      for (const p of pkgViews) {
        let score = 0;
        if (hasQ) {
          score = scoreItem(p, tokens, qn);
          if (score === null) continue;
          if (cat === "all" && !pkgIntent) {
            const f = index.get(p.id);
            const byName = tokens.every((t) => f && f.name.includes(t));
            if (!byName) continue;
          }
        }
        pkgs.push({ item: p, score });
      }
      pkgs = sortItems(pkgs);
    }

    return { tests: tests.map((x) => x.item), pkgs: pkgs.map((x) => x.item), hasQ };
  }

  function rowHTML(t, tokens) {
    const on = selection.has(t.id);
    return `<li class="row${on ? " is-on" : ""}" data-row="${esc(t.id)}">
      <div class="row-body">
        <span class="row-cat">${esc(t.code)} · ${esc(catLabel(t.cat))}</span>
        <span class="row-name">${highlight(t.name, tokens)}</span>
      </div>
      <div class="row-side">
        <span class="row-price">${esc(priceLabel(t))}</span>
        <button class="add" type="button" data-add="${esc(t.id)}" aria-pressed="${on}" aria-label="${on ? "Remove" : "Add"} ${esc(t.name)}, ${esc(priceLabel(t))}">
          <svg class="ico" aria-hidden="true"><use href="#i-${on ? "check" : "plus"}"/></svg>
        </button>
      </div>
    </li>`;
  }

  function pkgResHTML(p) {
    return `<button class="pkg-res" type="button" data-pkg="${esc(p.id)}">
      <span class="pkg-res-top"><span class="pkg-res-meta">PKG · ${p.count ?? "Panel"} ${esc(p.count ? p.unit : "")}</span><svg class="ico" aria-hidden="true"><use href="#i-chev"/></svg></span>
      <span class="pkg-res-name">${esc(p.short)}</span>
      <span class="pkg-res-foot"><span class="pkg-res-price">${esc(priceLabel(p))}</span><span class="pkg-res-open">See what’s inside</span></span>
    </button>`;
  }

  function renderResults({ top = false } = {}) {
    setView("results");
    renderChips();
    const { tests, pkgs, hasQ } = compute();
    const tokens = searchTokens();

    const isPkgCat = state.cat === "Package";
    if (isPkgCat) {
      resKicker.textContent = "Packages";
      resTitle.textContent = "Health packages";
    } else if (state.cat !== "all") {
      resKicker.textContent = hasQ ? "Filtered search" : "Category";
      resTitle.textContent = hasQ ? state.q : catLabel(state.cat);
    } else if (hasQ) {
      resKicker.textContent = "Search";
      resTitle.textContent = state.q;
    } else {
      resKicker.textContent = "Rate list";
      resTitle.textContent = "All tests";
    }

    resClear.hidden = !(hasQ || state.cat !== "all");

    const tCount = tests.length;
    const pCount = pkgs.length;
    if (pCount && tCount) {
      resCount.textContent = `${tCount} ${tCount === 1 ? "test" : "tests"} · ${pCount} ${pCount === 1 ? "package" : "packages"}`;
    } else if (pCount) {
      resCount.textContent = `${pCount} ${pCount === 1 ? "package" : "packages"}`;
    } else {
      resCount.textContent = `${tCount} ${tCount === 1 ? "test" : "tests"}`;
    }

    pkgResults.innerHTML = pkgs.map(pkgResHTML).join("");
    pkgResults.hidden = !pkgs.length;

    testList.innerHTML = tests.map((t) => rowHTML(t, tokens)).join("");
    testList.hidden = !tests.length;
    const noHits = !tests.length && !pkgs.length;
    empty.hidden = !noHits;
    if (noHits) {
      emptyTerm.textContent = state.q || catLabel(state.cat);
      emptyChips.innerHTML = ["CBC", "Thyroid", "Vitamin D", "Fever", "Sugar", "Urine"]
        .map((s) => `<button class="chip" type="button" data-sugg="${esc(s)}">${esc(s)}</button>`).join("");
    }

    sortSel.value = state.sort;

    if (top) {
      window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    }
  }

  function searchFor(term, { push = true, top = true } = {}) {
    q.value = term;
    state.q = term;
    qClear.hidden = !term;
    if (push) ensureResultsHistory();
    renderResults({ top });
    rememberSearch();
  }

  function setCategory(cat, { push = true } = {}) {
    state.cat = cat;
    if (push) ensureResultsHistory();
    renderResults({ top: true });
    requestAnimationFrame(() => {
      const chip = catChips.querySelector('[data-cat="' + CSS.escape(cat) + '"]');
      chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    });
  }

  // ---------- Selection ----------

  function saveSelection() {
    store.set("llab.list.v1", [...selection]);
  }

  function totalInfo() {
    let sum = 0;
    let plus = false;
    for (const id of selection) {
      const item = byId.get(id);
      if (!item) continue;
      sum += Number(item.price) || 0;
      if (item.note) plus = true;
    }
    return { sum, plus, count: selection.size };
  }

  function totalText() {
    const { sum, plus } = totalInfo();
    return money(sum) + (plus ? "+" : "");
  }

  function syncSelectionUI() {
    $$("[data-add]").forEach((btn) => {
      const id = btn.dataset.add;
      const on = selection.has(id);
      const item = byId.get(id);
      btn.setAttribute("aria-pressed", String(on));
      btn.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-${on ? "check" : "plus"}"/></svg>`;
      if (item) btn.setAttribute("aria-label", `${on ? "Remove" : "Add"} ${item.name}, ${priceLabel(item)}`);
      btn.closest(".row")?.classList.toggle("is-on", on);
    });
    paintTray();
    updatePkgAdd();
    if (listSheet.open) renderList();
  }

  function haptic() {
    try { navigator.vibrate?.(8); } catch {}
  }

  function toggle(id) {
    if (!byId.has(id)) return;
    if (selection.has(id)) {
      selection.delete(id);
    } else {
      selection.add(id);
      rememberSearch();
      haptic();
    }
    saveSelection();
    syncSelectionUI();
  }

  function paintTray() {
    const { count } = totalInfo();
    tray.hidden = count === 0;
    document.body.classList.toggle("has-tray", count > 0);
    if (!count) return;
    trayCount.textContent = `${count} selected`;
    trayTotal.textContent = totalText();
    trayBtn.setAttribute("aria-label", `Review your list: ${count} ${count === 1 ? "item" : "items"}, total ${totalText()}`);
    if (!reducedMotion() && trayTotal.animate) {
      trayTotal.animate(
        [{ opacity: 0.45, transform: "translateY(2px)" }, { opacity: 1, transform: "none" }],
        { duration: 180, easing: "ease-out" }
      );
    }
  }

  function removeItem(id) {
    selection.delete(id);
    saveSelection();
    syncSelectionUI();
  }

  // ---------- List sheet ----------

  function renderList() {
    const { count, plus } = totalInfo();
    if (!count) return;
    listSub.textContent = `${count} ${count === 1 ? "item" : "items"} · listed rates`;
    listItems.innerHTML = [...selection].map((id) => {
      const item = byId.get(id);
      if (!item) return "";
      return `<li>
        <span class="picked-name">${esc(item.name)}<small>${esc(item.kind === "package" ? "Health package" : item.code + " · " + catLabel(item.cat))}</small></span>
        <span class="picked-price">${esc(priceLabel(item))}</span>
        <button class="remove" type="button" data-remove="${esc(id)}" aria-label="Remove ${esc(item.name)}">
          <svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg>
        </button>
      </li>`;
    }).join("");
    listTotal.textContent = totalText();
    listFine.hidden = !plus;
  }

  function openList() {
    if (!selection.size) return;
    renderList();
    openSheet(listSheet);
  }

  function listText() {
    const lines = ["Live Life Health Care Lab — Udumalpet", `My test list (${selection.size})`, ""];
    for (const id of selection) {
      const item = byId.get(id);
      if (item) lines.push(`• ${item.name} — ${priceLabel(item)}`);
    }
    lines.push("", `Total: ${totalText()}`, "Rates from the lab’s price list.");
    return lines.join("\n");
  }

  async function shareText(text, title) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied to clipboard");
    } catch {
      showToast("Could not copy on this browser");
    }
  }

  function shareList() {
    if (!selection.size) return;
    const text = listText();
    if (openSheetEl) closeSheet(openSheetEl);
    shareText(text, "My test list — Live Life Lab");
  }

  function clearList() {
    if (!selection.size) return;
    const before = [...selection];
    const count = before.length;
    selection = new Set();
    saveSelection();
    syncSelectionUI();
    closeSheet(listSheet);
    showToast(`${count} ${count === 1 ? "item" : "items"} cleared`, {
      action: "Undo",
      duration: 6000,
      onAction: () => {
        selection = new Set(before);
        saveSelection();
        syncSelectionUI();
      },
    });
  }

  // ---------- Package sheet ----------

  const GROUP_RANK = [
    ["cbc", 0], ["complete blood", 0], ["diabetes", 10], ["lipid", 20], ["liver", 30],
    ["kidney", 40], ["thyroid", 50], ["vitamin", 60], ["cardiac", 70], ["iron", 80],
    ["electrolyte", 90], ["hs-crp", 95], ["other", 100],
  ];

  function orderedGroups(groups) {
    const rank = (g) => {
      const t = g.title.toLowerCase();
      const hit = GROUP_RANK.find(([k]) => t.includes(k));
      return hit ? hit[1] : 85;
    };
    return groups.slice().sort((a, b) => rank(a) - rank(b));
  }

  function openPkg(id) {
    const p = byId.get(id);
    if (!p || p.kind !== "package") return;
    state.pkgId = id;
    pkgTitle.textContent = p.short;
    pkgMeta.textContent = p.count ? `${p.count} ${p.unit}` : "Panel of tests";
    pkgPrice.textContent = priceLabel(p);
    pkgFast.hidden = !p.fasting;
    const groups = orderedGroups(p.groups);
    pkgGroups.innerHTML = groups.map((g) =>
      `<li><b>${esc(g.title)}</b><span>${esc(g.detail)}</span></li>`
    ).join("") || `<li><b>Details at the lab</b><span>Ask the counter for the full parameter list of this package.</span></li>`;
    updatePkgAdd();
    openSheet(pkgSheet);
  }

  function updatePkgAdd() {
    if (!pkgAdd) return;
    const p = state.pkgId ? byId.get(state.pkgId) : null;
    if (!p || p.kind !== "package") return;
    const on = selection.has(p.id);
    pkgAdd.classList.toggle("btn-ghost", on);
    pkgAdd.classList.toggle("btn-primary", !on);
    pkgAdd.innerHTML = on
      ? `<svg class="ico" aria-hidden="true"><use href="#i-check"/></svg> In your list — tap to remove`
      : `Add to list · ${priceLabel(p)}`;
    pkgAdd.setAttribute("aria-label", on ? `Remove ${p.name} from your list` : `Add ${p.name} to your list, ${priceLabel(p)}`);
    pkgAdd.setAttribute("aria-pressed", String(on));
  }

  // ---------- Sheets, history, drag ----------

  let openSheetEl = null;

  function openSheet(sheet) {
    if (openSheetEl === sheet) return;
    if (openSheetEl) closeSheet(openSheetEl, true);
    sheet.showModal();
    if (!sheet.hasAttribute("tabindex")) sheet.setAttribute("tabindex", "-1");
    openSheetEl = sheet;
    document.body.classList.add("sheet-open");
    sheet.focus({ preventScroll: true });
    if (history.state?.ll !== "sheet") history.pushState({ ll: "sheet" }, "");
  }

  function closeSheet(sheet, fromPop = false) {
    if (!sheet || !sheet.open || sheet.dataset.closing === "1") return;
    sheet.dataset.closing = "1";
    sheet.classList.add("is-closing");
    const finish = () => {
      try { sheet.close(); } catch {}
      sheet.classList.remove("is-closing");
      delete sheet.dataset.closing;
      if (openSheetEl === sheet) openSheetEl = null;
      if (!document.querySelector("dialog[open]")) document.body.classList.remove("sheet-open");
    };
    if (reducedMotion()) finish();
    else setTimeout(finish, 195);
    if (!fromPop && history.state?.ll === "sheet") history.back();
  }

  window.addEventListener("popstate", (e) => {
    if (openSheetEl) {
      closeSheet(openSheetEl, true);
      return;
    }
    if (e.state?.ll === "results") {
      resultsPushed = false;
      if (state.view !== "results") renderResults();
    } else if (state.view === "results") {
      resultsPushed = false;
      showHome({ fromPop: true });
    }
  });

  sheets.forEach((sheet) => {
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) closeSheet(sheet);
    });
    sheet.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeSheet(sheet);
    });
    sheet.querySelectorAll("[data-close]").forEach((b) =>
      b.addEventListener("click", () => closeSheet(sheet))
    );

    const grab = sheet.querySelector(".grab");
    const inner = sheet.querySelector(".sheet-inner");
    if (!grab || !inner) return;
    let startY = 0;
    let dragY = 0;
    let dragging = false;
    grab.addEventListener("pointerdown", (e) => {
      if (!sheet.open) return;
      dragging = true;
      startY = e.clientY;
      dragY = 0;
      inner.style.transition = "none";
      try { grab.setPointerCapture(e.pointerId); } catch {}
    });
    grab.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      dragY = Math.max(0, e.clientY - startY);
      inner.style.transform = `translateY(${dragY}px)`;
    });
    const stop = () => {
      if (!dragging) return;
      dragging = false;
      inner.style.transition = "";
      inner.style.transform = "";
      if (dragY > 96) closeSheet(sheet);
      dragY = 0;
    };
    grab.addEventListener("pointerup", stop);
    grab.addEventListener("pointercancel", stop);
  });

  // ---------- Toast ----------

  let toastTimer = 0;
  function hideToast() {
    clearTimeout(toastTimer);
    toast.hidden = true;
    toastAct.hidden = true;
    toastAct.onclick = null;
  }

  function showToast(message, { action = "", onAction = null, duration = 4200 } = {}) {
    clearTimeout(toastTimer);
    toastMsg.textContent = message;
    if (action) {
      toastAct.hidden = false;
      toastAct.textContent = action;
      toastAct.onclick = () => {
        hideToast();
        onAction?.();
      };
    } else {
      toastAct.hidden = true;
      toastAct.onclick = null;
    }
    toast.hidden = false;
    toastTimer = setTimeout(hideToast, duration);
  }

  // ---------- Theme ----------

  function effectiveTheme() {
    return theme === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : theme;
  }

  function applyTheme() {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    const eff = effectiveTheme();
    themeIcon.setAttribute("href", eff === "dark" ? "#i-sun" : "#i-moon");
    themeBtn.setAttribute("aria-label", eff === "dark" ? "Switch to light theme" : "Switch to dark theme");
    $$("#themeSeg [data-theme-set]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.themeSet === theme))
    );
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", eff === "dark" ? "#06130E" : "#0B2C21");
  }

  function setTheme(next) {
    theme = next;
    store.set("llab.theme", theme);
    applyTheme();
  }

  themeBtn.addEventListener("click", () => {
    setTheme(effectiveTheme() === "dark" ? "light" : "dark");
  });

  themeSeg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-theme-set]");
    if (b) setTheme(b.dataset.themeSet);
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    if (theme === "system") applyTheme();
  });

  // ---------- Install ----------

  let installEvent = null;
  const installed = window.matchMedia("(display-mode: standalone)").matches;

  function showInstallButtons(show) {
    const display = show && !installed;
    installBtn.hidden = !display;
    installBtn2.hidden = !display;
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
    showInstallButtons(true);
  });

  window.addEventListener("appinstalled", () => {
    installEvent = null;
    showInstallButtons(false);
    showToast("Added to your home screen");
  });

  async function install() {
    if (!installEvent) return;
    installEvent.prompt();
    try {
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") showInstallButtons(false);
    } catch {}
    installEvent = null;
  }

  [installBtn, installBtn2].forEach((b) => b?.addEventListener("click", install));

  function shareApp() {
    const url = location.href.split("#")[0];
    if (openSheetEl) closeSheet(openSheetEl);
    shareText(`Live Life Health Care Lab rate list — Udumalpet\n${url}`, "Live Life Lab rates");
  }
  $("#shareApp").addEventListener("click", shareApp);
  $("#shareApp2").addEventListener("click", shareApp);

  // ---------- Network + SW ----------

  function updateNet() {
    offline.hidden = navigator.onLine;
  }
  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);
  updateNet();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    let reloading = false;
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });

    window.addEventListener("load", async () => {
      try {
        const reg = await navigator.serviceWorker.register("sw.js");
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          nw?.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              showToast("New rates are ready.", {
                action: "Reload",
                duration: 12000,
                onAction: () => nw.postMessage({ type: "SKIP_WAITING" }),
              });
            }
          });
        });
      } catch {}
    });
  }

  // ---------- Events ----------

  q.addEventListener("input", () => {
    state.q = q.value;
    qClear.hidden = !q.value;
    if (!state.q.trim() && state.cat === "all") {
      if (state.view === "results") {
        if (!leaveResults()) showHome();
      }
      return;
    }
    if (state.view !== "results") ensureResultsHistory();
    renderResults();
  });

  q.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      q.blur();
    } else if (e.key === "Escape" && q.value) {
      e.preventDefault();
      q.value = "";
      q.dispatchEvent(new Event("input"));
    }
  });

  qClear.addEventListener("click", () => {
    q.value = "";
    state.q = "";
    qClear.hidden = true;
    if (state.cat === "all") {
      if (!leaveResults()) showHome();
    } else {
      renderResults({ top: true });
    }
    q.focus();
  });

  resClear.addEventListener("click", () => clearFilters());
  $("#brand").addEventListener("click", (e) => {
    e.preventDefault();
    if (state.view === "results") clearFilters();
    else window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
  });

  trayBtn.addEventListener("click", openList);

  sortSel.addEventListener("change", () => {
    state.sort = sortSel.value;
    if (state.view === "results") renderResults();
  });

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) {
      toggle(add.dataset.add);
      add.classList.remove("pop");
      void add.offsetWidth;
      add.classList.add("pop");
      return;
    }

    const pkg = e.target.closest("[data-pkg]");
    if (pkg) {
      openPkg(pkg.dataset.pkg);
      return;
    }

    const cat = e.target.closest("[data-cat]");
    if (cat) {
      setCategory(cat.dataset.cat);
      return;
    }

    const quick = e.target.closest("[data-quick]");
    if (quick) {
      searchFor(quick.dataset.quick);
      return;
    }

    const recent = e.target.closest("[data-recent]");
    if (recent) {
      searchFor(recents[+recent.dataset.recent] || "");
      return;
    }

    const sugg = e.target.closest("[data-sugg]");
    if (sugg) {
      searchFor(sugg.dataset.sugg);
      return;
    }

    const rm = e.target.closest("[data-remove]");
    if (rm) {
      removeItem(rm.dataset.remove);
      if (!selection.size) {
        closeSheet(listSheet);
        showToast("List is empty");
      }
    }
  });

  $("#allTests").addEventListener("click", () => {
    state.cat = "all";
    ensureResultsHistory();
    renderResults({ top: true });
  });

  $("#emptyAll").addEventListener("click", () => {
    q.value = "";
    state.q = "";
    state.cat = "all";
    qClear.hidden = true;
    renderResults({ top: true });
  });

  $("#clearRecents").addEventListener("click", clearRecents);

  pkgAdd.addEventListener("click", () => {
    if (!state.pkgId) return;
    toggle(state.pkgId);
  });

  shareListBtn.addEventListener("click", shareList);
  clearListBtn.addEventListener("click", clearList);
  $("#aboutBtn").addEventListener("click", () => openSheet(aboutSheet));

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== q && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      q.focus();
    }
  });

  let lastScroll = 0;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (Math.abs(y - lastScroll) > 4) {
      topbar.classList.toggle("is-stuck", y > 6);
      lastScroll = y;
    }
  }, { passive: true });

  function applyHashRoute() {
    const hash = location.hash;
    if (hash !== "#packages" && hash !== "#all") return false;
    q.value = "";
    state.q = "";
    qClear.hidden = true;
    state.cat = hash === "#packages" ? "Package" : "all";
    renderResults({ top: true });
    resultsPushed = false;
    history.replaceState({ ll: "results" }, "", location.pathname + location.search);
    return true;
  }

  // ---------- Boot ----------

  applyTheme();
  fillFacts();
  renderHome();
  renderChips();
  paintTray();
  updateNet();

  const initialQ = urlParams.get("q");
  if (initialQ) {
    q.value = initialQ;
    state.q = initialQ;
    qClear.hidden = false;
    renderResults();
    history.replaceState({ ll: "results" }, "", location.pathname + location.search);
  }

  if (history.state?.ll === "results") {
    renderResults();
  }

  applyHashRoute();
  window.addEventListener("hashchange", applyHashRoute);
})();
