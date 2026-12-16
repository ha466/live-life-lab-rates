/* Live Life Health Care Lab — rate list app
   Pre-set data: data.js (window.LAB_DATA). Edits saved locally in localStorage. */
(() => {
  "use strict";

  const PRESET_RAW = window.LAB_DATA || window.DATA || {};
  const OUTSOURCE_RAW = Array.isArray(window.OUTSOURCE_DATA?.tests) ? window.OUTSOURCE_DATA.tests : [];
  const CATALOG_KEY = "llab.catalog.v1";

  // ---------- Small helpers ----------

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const money = (v) => "₹" + Number(v || 0).toLocaleString("en-IN");
  const priceLabel = (item) => money(item.price) + (item.note ? "+" : "");
  const norm = (s) =>
    String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const slug = (s) =>
    String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CAT_LABEL = { "Special test": "Special tests", Package: "Health package" };
  const catLabel = (c) => CAT_LABEL[c] || c;
  const CAT_CODE = {
    Haematology: "HEM",
    Urine: "URN",
    Serology: "SER",
    Semen: "SEM",
    Motion: "MOT",
    Stain: "STN",
    Package: "PKG",
    Biochemistry: "BIO",
    Electrolytes: "ELC",
    Diagnostics: "DIA",
    Culture: "CUL",
    Pathology: "PAT",
    Thyroid: "THY",
    Hormones: "HOR",
    Vitamins: "VIT",
    "Tumour markers": "TUM",
    Autoimmune: "IMM",
    Allergy: "ALG",
    Molecular: "MOL",
    Microbiology: "MIC",
    "Special test": "SPL",
  };
  const codeForCat = (cat) =>
    CAT_CODE[cat] || String(cat || "TST").replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "TST";

  const CAT_ORDER = [
    "Haematology", "Biochemistry", "Serology", "Hormones", "Thyroid", "Vitamins",
    "Tumour markers", "Autoimmune", "Allergy", "Molecular", "Microbiology",
    "Urine", "Motion", "Semen", "Pathology", "Special test", "Stain", "Culture",
    "Diagnostics",
  ];
  const HOME_CATS = [
    "Haematology", "Biochemistry", "Serology", "Thyroid", "Hormones", "Vitamins",
    "Urine", "Special test",
  ];
  const PKG_INTENT = new Set(["package", "packages", "full", "body", "checkup", "master", "panel"]);

  const PLAN_LABEL = { inhouse: "In-house", outsource: "Outsource" };
  const planOf = (t) => (t?.plan === "outsource" ? "outsource" : "inhouse");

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

  // ---------- Preset & Live Catalog ----------

  const DEFAULT_LAB = {
    name: "Live Life Health Care Lab",
    shortName: "Live Life",
    subtitle: "Quality Laboratory Services",
    place: "Udumalpet, Tamil Nadu",
    placeTamil: "உடுமலைப்பேட்டை",
    address: "14, Aarthi Complex, Near Punjab National Bank, Udumalpet",
    addressTamil: "14, ஆர்த்தி காம்ப்ளக்ஸ், பஞ்சாப் நேஷனல் வங்கி அருகில், உடுமலை.",
    inCharge: "S. Satheesh Kumar, DMLD., DXT",
    phones: ["9751504558", "9751744558", "8190004558"],
  };

  const PRESET_LAB = { ...DEFAULT_LAB, ...(PRESET_RAW.lab || {}) };
  const PRESET_TESTS = [
    ...(Array.isArray(PRESET_RAW.tests) ? clone(PRESET_RAW.tests) : []),
    ...clone(OUTSOURCE_RAW),
  ];
  const PRESET_PACKAGES = Array.isArray(PRESET_RAW.packages) ? clone(PRESET_RAW.packages) : [];
  const PRESET_TEST_MAP = new Map(
    PRESET_TESTS.map((t) => {
      const s = sanitizeTest(clone(t));
      return [s.id, JSON.stringify(s)];
    })
  );
  const PRESET_PKG_MAP = new Map(PRESET_PACKAGES.map((p) => [p.id, JSON.stringify(p)]));

  let LAB_INFO = clone(PRESET_LAB);
  let TESTS = [];
  let PACKAGES = [];
  let pkgViews = [];
  const byId = new Map();
  const index = new Map();
  let TEST_COUNT = 0;
  let PKG_COUNT = 0;
  let MIN_TEST = 0;
  let MIN_PKG = 0;
  let PLAN_COUNTS = { inhouse: 0, outsource: 0 };
  let hasCustomEdits = false;

  function sanitizeTest(t, usedIds) {
    const name = String(t?.name || "").trim();
    if (!name) return null;
    const cat = String(t?.cat || "Special test").trim() || "Special test";
    const price = Math.max(0, Math.round(Number(t?.price) || 0));
    const plan = planOf(t);
    let id = String(t?.id || slug(name)).trim() || slug(name);
    if (usedIds) {
      const base = id;
      let n = 2;
      while (usedIds.has(id)) id = `${base}-${n++}`;
      usedIds.add(id);
    }
    const text = (v) => (v == null ? "" : String(v).trim());
    const extra = plan === "outsource"
      ? {
          plan: "outsource",
          ...(text(t?.duration) ? { duration: text(t.duration) } : {}),
          ...(text(t?.sample) ? { sample: text(t.sample) } : {}),
          ...(text(t?.method) ? { method: text(t.method) } : {}),
          ...(text(t?.volume) ? { volume: text(t.volume) } : {}),
          ...(text(t?.schedule) ? { schedule: text(t.schedule) } : {}),
        }
      : {};
    return {
      id,
      name,
      cat,
      code: String(t?.code || codeForCat(cat)).trim() || codeForCat(cat),
      price,
      note: t?.note ? String(t.note).trim() : null,
      kw: String(t?.kw || "").trim(),
      ...extra,
      ...(t?.oldPrice != null && Number.isFinite(Number(t.oldPrice))
        ? { oldPrice: Math.max(0, Math.round(Number(t.oldPrice))) }
        : {}),
      ...(t?.ourRate ? { ourRate: true } : {}),
    };
  }

  function sanitizePackage(p, usedIds) {
    const name = String(p?.name || "").trim();
    if (!name) return null;
    const price = Math.max(0, Math.round(Number(p?.price) || 0));
    let id = String(p?.id || slug(name)).trim() || slug(name);
    if (usedIds) {
      const base = id;
      let n = 2;
      while (usedIds.has(id)) id = `${base}-${n++}`;
      usedIds.add(id);
    }
    const groups = Array.isArray(p?.groups)
      ? p.groups
          .map((g) => ({
            title: String(g?.title || "").trim(),
            detail: String(g?.detail || "").trim(),
          }))
          .filter((g) => g.title || g.detail)
      : [];
    const paramsNum = p?.params != null && p.params !== "" ? Math.max(1, Math.round(Number(p.params))) : null;
    return {
      id,
      name,
      cat: "Package",
      code: "PKG",
      price,
      note: p?.note ? String(p.note).trim() : null,
      kw: String(p?.kw || "").trim(),
      params: Number.isFinite(paramsNum) ? paramsNum : null,
      groups,
      fasting: Boolean(p?.fasting),
    };
  }

  function sanitizeLab(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const phones = Array.isArray(src.phones)
      ? src.phones.map((x) => String(x).trim()).filter(Boolean)
      : typeof src.phones === "string"
        ? src.phones.split(/[,\n]+/).map((x) => x.trim()).filter(Boolean)
        : PRESET_LAB.phones.slice();
    return {
      ...PRESET_LAB,
      name: String(src.name ?? PRESET_LAB.name).trim() || PRESET_LAB.name,
      shortName: String(src.shortName ?? PRESET_LAB.shortName).trim() || PRESET_LAB.shortName,
      subtitle: String(src.subtitle ?? PRESET_LAB.subtitle).trim(),
      place: String(src.place ?? PRESET_LAB.place).trim(),
      placeTamil: String(src.placeTamil ?? PRESET_LAB.placeTamil).trim(),
      address: String(src.address ?? PRESET_LAB.address).trim(),
      addressTamil: String(src.addressTamil ?? PRESET_LAB.addressTamil).trim(),
      inCharge: String(src.inCharge ?? PRESET_LAB.inCharge).trim(),
      phones,
    };
  }

  function loadCatalogFromStorage() {
    const saved = store.get(CATALOG_KEY, null);
    if (saved && (Array.isArray(saved.tests) || Array.isArray(saved.packages))) {
      const usedTestIds = new Set();
      const usedPkgIds = new Set();
      const testsSource = Array.isArray(saved.tests) ? saved.tests : PRESET_TESTS;
      const pkgsSource = Array.isArray(saved.packages) ? saved.packages : PRESET_PACKAGES;
      TESTS = testsSource.map((t) => sanitizeTest(t, usedTestIds)).filter(Boolean);
      PACKAGES = pkgsSource.map((p) => sanitizePackage(p, usedPkgIds)).filter(Boolean);
      // Add pre-set tests this device has never seen (for example the outsource
      // list after an update) without touching the user's own edits.
      const haveIds = new Set(TESTS.map((t) => t.id));
      for (const preset of PRESET_TESTS) {
        if (haveIds.has(preset.id)) continue;
        const item = sanitizeTest(clone(preset));
        if (item) {
          TESTS.push(item);
          haveIds.add(item.id);
        }
      }
      LAB_INFO = sanitizeLab(saved.lab || PRESET_LAB);
      hasCustomEdits = true;
    } else {
      TESTS = PRESET_TESTS.map((t) => sanitizeTest(clone(t))).filter(Boolean);
      PACKAGES = clone(PRESET_PACKAGES);
      LAB_INFO = clone(PRESET_LAB);
      hasCustomEdits = false;
    }
  }

  function persistCatalog() {
    store.set(CATALOG_KEY, {
      lab: LAB_INFO,
      tests: TESTS,
      packages: PACKAGES,
      updatedAt: new Date().toISOString(),
    });
    hasCustomEdits = true;
  }

  function planTests(plan = state.plan) {
    return TESTS.filter((t) => planOf(t) === plan);
  }

  function getActiveCats(plan = state.plan) {
    const counts = new Map();
    for (const t of TESTS) {
      if (planOf(t) !== plan) continue;
      counts.set(t.cat, (counts.get(t.cat) || 0) + 1);
    }
    const ordered = CAT_ORDER.filter((c) => counts.has(c));
    const extras = [...counts.keys()]
      .filter((c) => !CAT_ORDER.includes(c))
      .sort((a, b) => a.localeCompare(b));
    return [...ordered, ...extras];
  }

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
    allergy: ["ige", "eosinophil", "allergen", "allergy"],
    cancer: ["afp", "cea", "ca 125", "psa", "tumor", "tumour"],
    hba1c: ["glycosylated", "a1c"],
    a1c: ["hba1c", "glycosylated"],
    tb: ["tuberculosis", "afb", "xpert", "igra", "mantoux"],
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

  function buildIndex() {
    byId.clear();
    index.clear();

    pkgViews = PACKAGES.map((p) => {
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

    for (const t of TESTS) byId.set(t.id, { ...t, kind: "test" });
    for (const p of pkgViews) byId.set(p.id, p);

    for (const item of [...TESTS, ...pkgViews]) {
      const cat = norm(catLabel(item.cat) + " " + item.cat + " " + item.code);
      const groupText = item.kind === "package"
        ? item.groups.map((g) => `${g.title} ${g.detail}`).join(" ")
        : "";
      const detailText = item.kind === "package"
        ? ""
        : [item.duration, item.sample, item.method, item.schedule, item.volume].filter(Boolean).join(" ");
      index.set(item.id, {
        name: norm(item.name),
        cat,
        kw: norm(item.kw || ""),
        all: norm(item.name + " " + catLabel(item.cat) + " " + item.cat + " " + item.code + " " + (item.kw || "") + " " + groupText + " " + detailText),
      });
    }

    refreshPlanStats();
    PKG_COUNT = PACKAGES.length;
    MIN_PKG = PACKAGES.length ? Math.min(...PACKAGES.map((p) => p.price)) : 0;
  }

  function refreshPlanStats() {
    PLAN_COUNTS = { inhouse: 0, outsource: 0 };
    for (const t of TESTS) PLAN_COUNTS[planOf(t)] += 1;
    TEST_COUNT = PLAN_COUNTS[state.plan] || 0;
    const visible = TESTS.filter((t) => planOf(t) === state.plan);
    MIN_TEST = visible.length ? Math.min(...visible.map((t) => t.price)) : 0;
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

  const savedPlan = store.get("llab.plan.v1", "inhouse");
  const state = {
    q: "",
    cat: "all",
    sort: "default",
    view: "home",
    homeTab: "popular",
    pkgId: null,
    testId: null,
    plan: savedPlan === "outsource" ? "outsource" : "inhouse",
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

  loadCatalogFromStorage();
  buildIndex();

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
  const homeCatBar = $("#homeCatBar");
  const homeQuickTabs = $("#homeQuickTabs");
  const homePopularPane = $("#homePopularPane");
  const homeCatsPane = $("#homeCatsPane");
  const recentsSec = $("#recentsSec");
  const recentChips = $("#recentChips");

  const footName = $("#footName");
  const footPlace = $("#footPlace");
  const footAboutBtn = $("#footAboutBtn");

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
  const emptyOther = $("#emptyOther");
  const planGrid = $("#planGrid");
  const resPlanSeg = $("#resPlanSeg");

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
  const pkgShareBtn = $("#pkgShareBtn");
  const pkgEditBtn = $("#pkgEditBtn");

  const testSheet = $("#testSheet");
  const testKicker = $("#testKicker");
  const testTitle = $("#testTitle");
  const testMeta = $("#testMeta");
  const testPrice = $("#testPrice");
  const testOld = $("#testOld");
  const testDur = $("#testDur");
  const testDurText = $("#testDurText");
  const testFacts = $("#testFacts");
  const testNote = $("#testNote");
  const testAdd = $("#testAdd");
  const testShareBtn = $("#testShareBtn");
  const testEditBtn = $("#testEditBtn");

  const shareSheet = $("#shareSheet");
  const shareEyebrow = $("#shareEyebrow");
  const shareTitle = $("#shareTitle");
  const shareModeSeg = $("#shareModeSeg");
  const shareImgWrap = $("#shareImgWrap");
  const shareImgPreview = $("#shareImgPreview");
  const shareLoading = $("#shareLoading");
  const shareTextPreview = $("#shareTextPreview");
  const sharePhone = $("#sharePhone");
  const shareWaBtn = $("#shareWaBtn");
  const shareSmsBtn = $("#shareSmsBtn");
  const shareMoreBtn = $("#shareMoreBtn");
  const shareSaveBtn = $("#shareSaveBtn");
  const shareCopyBtn = $("#shareCopyBtn");

  const aboutSheet = $("#aboutSheet");
  const themeSeg = $("#themeSeg");

  const manageSheet = $("#manageSheet");
  const manageEyebrow = $("#manageEyebrow");
  const manageTitle = $("#manageTitle");
  const manageStatus = $("#manageStatus");
  const mBackBtn = $("#mBackBtn");
  const mTabsWrap = $("#mTabsWrap");
  const manageTabs = $("#manageTabs");
  const mScroll = $("#mScroll");
  const mTabTests = $("#mTabTests");
  const mTabPackages = $("#mTabPackages");
  const mTabBackup = $("#mTabBackup");
  const mSearch = $("#mSearch");
  const mTestCount = $("#mTestCount");
  const mTestList = $("#mTestList");
  const mPkgCount = $("#mPkgCount");
  const mPkgList = $("#mPkgList");
  const mTestForm = $("#mTestForm");
  const mPkgForm = $("#mPkgForm");

  const toast = $("#toast");
  const toastMsg = $("#toastMsg");
  const toastAct = $("#toastAct");
  const installBtn = $("#installBtn");
  const installBtn2 = $("#installBtn2");

  const sheets = [listSheet, pkgSheet, testSheet, aboutSheet, manageSheet, shareSheet];

  // ---------- Facts & Lab Info ----------

  function fillFacts() {
    $$("[data-fact='tests']").forEach((el) => { el.textContent = TEST_COUNT; });
    $$("[data-fact='packages']").forEach((el) => { el.textContent = PKG_COUNT; });
    $$("[data-fact='from']").forEach((el) => { el.textContent = money(MIN_TEST); });
    $$("[data-fact='pkgfrom']").forEach((el) => { el.textContent = money(MIN_PKG); });
    $$("[data-fact='in']").forEach((el) => { el.textContent = PLAN_COUNTS.inhouse; });
    $$("[data-fact='out']").forEach((el) => { el.textContent = PLAN_COUNTS.outsource; });
    $$("[data-plan-count]").forEach((el) => {
      el.textContent = PLAN_COUNTS[el.dataset.planCount] ?? 0;
    });
  }

  function applyLabInfo() {
    if (footName) footName.textContent = LAB_INFO.name;
    if (footPlace) {
      const placeShort = LAB_INFO.place ? LAB_INFO.place.split(",")[0].trim() : "Udumalpet";
      footPlace.textContent = `Staff rate tool · ${placeShort}`;
    }
  }

  function rebuildCatalog() {
    buildIndex();
    const beforeSize = selection.size;
    selection = new Set([...selection].filter((id) => byId.has(id)));
    if (selection.size !== beforeSize) saveSelection();

    if (state.cat !== "all" && state.cat !== "Package" && !planTests().some((t) => t.cat === state.cat)) {
      state.cat = "all";
    }

    fillFacts();
    applyLabInfo();
    renderHome();
    renderChips();
    if (state.view === "results") renderResults();
    syncSelectionUI();
    if (pkgSheet.open && state.pkgId) {
      if (byId.has(state.pkgId)) openPkg(state.pkgId);
      else closeSheet(pkgSheet);
    }
    if (testSheet.open && state.testId && !byId.has(state.testId)) closeSheet(testSheet);
  }

  // ---------- Rate plan ----------

  function syncPlanUI() {
    $$("#planGrid [data-plan], #resPlanSeg [data-plan]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.plan === state.plan));
    });
  }

  function setPlan(plan, { resetCat = false } = {}) {
    const next = plan === "outsource" ? "outsource" : "inhouse";
    const changed = next !== state.plan;
    state.plan = next;
    store.set("llab.plan.v1", next);
    if (next === "outsource" && state.cat === "Package") state.cat = "all";
    if (resetCat || (state.cat !== "all" && state.cat !== "Package" && !TESTS.some((t) => planOf(t) === next && t.cat === state.cat))) {
      state.cat = "all";
    }
    refreshPlanStats();
    syncPlanUI();
    if (!changed) return;
    if (state.view === "results") {
      ensureResultsHistory();
      renderResults({ top: true });
    } else {
      renderHome();
      renderChips();
    }
  }

  // If a search finds nothing in the current plan, offer the other plan.
  function otherPlanMatches() {
    const other = state.plan === "outsource" ? "inhouse" : "outsource";
    const tokens = searchTokens();
    const qn = norm(state.q);
    let count = 0;
    for (const t of TESTS) {
      if (planOf(t) !== other) continue;
      if (!qn && state.cat !== "all" && state.cat !== "Package" && t.cat !== state.cat) continue;
      if (qn && scoreItem(t, tokens, qn) === null) continue;
      count += 1;
    }
    return { plan: other, count };
  }

  // ---------- Home ----------

  const FEATURED = ["LIVE B ", "LIVE C ", "LIVE D "];
  const COMMON = {
    inhouse: [
      ["Complete Haemogram", "CBC"],
      ["Blood Glucose", "Blood sugar"],
      ["HbA1C", "HbA1c"],
      ["Lipid Profile", "Lipid profile"],
      ["TFT", "Thyroid (TFT)"],
      ["Vit D3", "Vitamin D3"],
      ["Serum Creatinine", "Creatinine"],
      ["Urine Complete", "Urine routine"],
    ],
    outsource: [
      ["25 Hydroxyvitamin D", "Vitamin D"],
      ["TFT", "Thyroid (TFT)"],
      ["Testosterone", "Testosterone"],
      ["Cortisol", "Cortisol"],
      ["PSA", "PSA"],
      ["HbA1C", "HbA1c"],
      ["Ferritin", "Ferritin"],
      ["Vitamin B12", "Vitamin B12"],
    ],
  };

  function findTest(term) {
    const n = norm(term);
    const list = planTests();
    return list.find((t) => norm(t.name) === n)
      || list.find((t) => norm(t.name).startsWith(n))
      || list.find((t) => norm(t.name).includes(n))
      || null;
  }

  function pkgCardHTML(p, dark) {
    const mainCount = p.count != null ? `${p.count} ${p.unit}` : (p.groupCount ? `${p.groupCount} groups` : "Health panel");
    return `<button class="pkg-card${dark ? " pkg-card--dark" : ""}" type="button" data-pkg="${esc(p.id)}" aria-label="${esc(p.short)}, ${esc(priceLabel(p))}, ${esc(mainCount)}">
      <span class="pkg-top"><span>${esc(mainCount)}</span><svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></span>
      <span class="pkg-name">${esc(p.short)}</span>
      <span class="pkg-foot"><span class="pkg-price">${esc(priceLabel(p))}</span><span class="pkg-open">Details</span></span>
    </button>`;
  }

  function quickRowHTML(t, label) {
    const on = selection.has(t.id);
    return `<li class="quick-row${on ? " is-on" : ""}">
      <button class="quick-row-body" type="button" data-row="${esc(t.id)}">
        <span class="quick-row-name">${esc(label || t.name)}</span>
        <span class="quick-row-price">${esc(priceLabel(t))}</span>
      </button>
      <button class="add quick-add" type="button" data-add="${esc(t.id)}" aria-pressed="${on}" aria-label="${on ? "Remove" : "Add"} ${esc(t.name)}, ${esc(priceLabel(t))}">
        <svg class="ico" aria-hidden="true"><use href="#i-${on ? "check" : "plus"}"/></svg>
      </button>
    </li>`;
  }

  function syncHomeTab() {
    const showCats = state.homeTab === "cats";
    if (homePopularPane) homePopularPane.hidden = showCats;
    if (homeCatsPane) homeCatsPane.hidden = !showCats;
    $$("#homeQuickTabs [data-htab]").forEach((b) => {
      const active = b.dataset.htab === state.homeTab;
      b.setAttribute("aria-pressed", String(active));
      b.setAttribute("aria-selected", String(active));
    });
  }

  function renderHome() {
    const visible = planTests();
    const featuredPkgs = [];
    const seen = new Set();
    for (const prefix of FEATURED) {
      const p = pkgViews.find((x) => x.name.toUpperCase().startsWith(prefix));
      if (p) {
        featuredPkgs.push(p);
        seen.add(p.id);
      }
    }
    const restPkgs = pkgViews.filter((p) => !seen.has(p.id));
    const railPkgs = [...featuredPkgs, ...restPkgs];
    pkgRail.innerHTML = railPkgs.map((p, i) => pkgCardHTML(p, i === 2)).join("");

    quickGrid.innerHTML = (COMMON[state.plan] || COMMON.inhouse)
      .slice(0, 6)
      .map(([term, label]) => {
        const t = findTest(term);
        return t ? quickRowHTML(t, label) : "";
      })
      .join("");

    const activeCats = getActiveCats();
    const orderedCats = [
      ...HOME_CATS.filter((c) => activeCats.includes(c)),
      ...activeCats.filter((c) => !HOME_CATS.includes(c)),
    ];

    if (homeCatBar) {
      homeCatBar.innerHTML = orderedCats.map((cat) => {
        const count = visible.filter((t) => t.cat === cat).length;
        return `<button class="chip" type="button" data-cat="${esc(cat)}">${esc(catLabel(cat))} <span>${count}</span></button>`;
      }).join("");
    }

    catGrid.innerHTML = orderedCats.map((cat) => {
      const count = visible.filter((t) => t.cat === cat).length;
      const code = visible.find((t) => t.cat === cat)?.code || codeForCat(cat);
      return `<button class="cat" type="button" data-cat="${esc(cat)}">
        <span class="cat-code">${esc(code)}</span>
        <span class="cat-name">${esc(catLabel(cat))}</span>
        <span class="cat-count">${count} ${count === 1 ? "test" : "tests"}</span>
      </button>`;
    }).join("");

    fillFacts();
    const inhouse = state.plan === "inhouse";
    const pkgSec = $("#pkgSec");
    const heroPkgBit = $("#heroPkgBit");
    if (pkgSec) pkgSec.hidden = !inhouse;
    if (heroPkgBit) heroPkgBit.hidden = !inhouse;
    renderRecents();
    syncPlanUI();
    syncHomeTab();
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
    const activeCats = getActiveCats();
    const visible = planTests();
    const chips = [
      `<button class="chip" type="button" data-cat="all" aria-pressed="${state.cat === "all"}">All <span>${TEST_COUNT}</span></button>`,
      ...(state.plan === "inhouse"
        ? [`<button class="chip" type="button" data-cat="Package" aria-pressed="${state.cat === "Package"}">Packages <span>${PKG_COUNT}</span></button>`]
        : []),
      ...activeCats.map((cat) => {
        const count = visible.filter((t) => t.cat === cat).length;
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
      for (const t of planTests()) {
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

    if (state.plan === "inhouse" && (cat === "Package" || (cat === "all" && hasQ))) {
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
    const durBit = planOf(t) === "outsource" && t.duration
      ? ` · <span class="row-dur">${esc(t.duration)}</span>`
      : "";
    return `<li class="row${on ? " is-on" : ""}">
      <button class="row-body" type="button" data-row="${esc(t.id)}">
        <span class="row-cat">${esc(t.code)} · ${esc(catLabel(t.cat))}${durBit}</span>
        <span class="row-name">${highlight(t.name, tokens)}</span>
      </button>
      <div class="row-side">
        <span class="row-rate">${t.ourRate ? `<span class="rate-tag">MRP</span>` : ""}<span class="row-price">${esc(priceLabel(t))}</span></span>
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
    const planPrefix = `${PLAN_LABEL[state.plan]} · `;
    if (isPkgCat) {
      resKicker.textContent = `${planPrefix}Packages`;
      resTitle.textContent = "Health packages";
    } else if (state.cat !== "all") {
      resKicker.textContent = `${planPrefix}${hasQ ? "Filtered search" : "Category"}`;
      resTitle.textContent = hasQ ? state.q : catLabel(state.cat);
    } else if (hasQ) {
      resKicker.textContent = `${planPrefix}Search`;
      resTitle.textContent = state.q;
    } else {
      resKicker.textContent = `${planPrefix}Rate list`;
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
      const other = otherPlanMatches();
      emptyOther.hidden = !other.count;
      emptyOther.textContent = `Show ${other.count} in ${PLAN_LABEL[other.plan]}`;
      emptyOther.dataset.otherPlan = other.plan;
    } else {
      emptyOther.hidden = true;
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
    const noted = [];
    for (const id of selection) {
      const item = byId.get(id);
      if (!item) continue;
      sum += Number(item.price) || 0;
      if (item.note) noted.push(item);
    }
    return { sum, noted, plus: noted.length > 0, count: selection.size };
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
      btn.closest(".row, .quick-row")?.classList.toggle("is-on", on);
    });
    paintTray();
    updatePkgAdd();
    if (listSheet.open) renderList();
    if (testSheet.open) syncTestSheet();
  }

  function haptic() {
    try {
      if (navigator.userActivation && !navigator.userActivation.hasActiveActivation) return;
      navigator.vibrate?.(8);
    } catch {}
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

  function planGroups() {
    const groups = { inhouse: [], outsource: [] };
    for (const id of selection) {
      const item = byId.get(id);
      if (item) groups[planOf(item)].push(item);
    }
    return groups;
  }

  function groupSum(items) {
    return items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }

  function groupPlus(items) {
    return items.some((item) => item.note) ? "+" : "";
  }

  function renderList() {
    const { count, noted } = totalInfo();
    if (!count) return;
    const groups = planGroups();
    const countText = [
      groups.inhouse.length ? `${groups.inhouse.length} in-house` : "",
      groups.outsource.length ? `${groups.outsource.length} outsource` : "",
    ].filter(Boolean).join(" · ");
    listSub.textContent = `${count} ${count === 1 ? "item" : "items"}${countText ? ` · ${countText}` : ""}`;

    listItems.innerHTML = ["inhouse", "outsource"].map((plan) => {
      const items = groups[plan];
      if (!items.length) return "";
      const head = `<li class="picked-head">
        <span>${PLAN_LABEL[plan]}</span>
        <span>${items.length} · ${money(groupSum(items))}${groupPlus(items)}</span>
      </li>`;
      const rows = items.map((item) => {
        const isPkg = item.kind === "package";
        const detail = isPkg
          ? `Profile · ${item.count ? `${item.count} ${item.unit}` : "Health panel"}`
          : [item.code, catLabel(item.cat), item.duration ? `report ${item.duration}` : ""]
              .filter(Boolean).join(" · ");
        const groups = isPkg ? orderedGroups(item.groups || []) : [];
        const groupsHtml = groups.length
          ? `<div class="picked-groups">${groups.map((g) => `<div><b>${esc(g.title)}:</b> ${esc(g.detail)}</div>`).join("")}</div>`
          : "";
        return `<li${isPkg ? ` class="picked-profile-item"` : ""}>
          <span class="picked-name">${esc(item.name)}<small>${esc(detail)}</small></span>
          <span class="picked-price">${item.ourRate ? `<span class="rate-tag">MRP</span>` : ""}${esc(priceLabel(item))}</span>
          <button class="remove" type="button" data-remove="${esc(item.id)}" aria-label="Remove ${esc(item.name)}">
            <svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg>
          </button>
          ${groupsHtml}
        </li>`;
      }).join("");
      return head + rows;
    }).join("");

    listTotal.textContent = totalText();
    if (noted.length) {
      listFine.textContent = noted
        .map((it) => `${it.name}: ${money(it.price)} base rate (${it.note}).`)
        .join(" ");
      listFine.hidden = false;
    } else {
      listFine.hidden = true;
    }
  }

  function openList() {
    if (!selection.size) return;
    renderList();
    openSheet(listSheet);
  }

  const nativePlugin = () => window.Capacitor?.Plugins?.LiveLifeNative || null;
  const isNativePlatform = () => Boolean(window.Capacitor?.isNativePlatform?.());

  function listText() {
    const groups = planGroups();
    const lines = [`*${LAB_INFO.name}* — Udumalpet`, `Test & Profile Estimate (${selection.size} ${selection.size === 1 ? "item" : "items"})`];
    for (const plan of ["inhouse", "outsource"]) {
      const items = groups[plan];
      if (!items.length) continue;
      lines.push("", `${PLAN_LABEL[plan]}`);
      for (const item of items) {
        const dur = plan === "outsource" && item.duration ? ` (${item.duration})` : "";
        lines.push(`• ${item.name}${dur} — ${priceLabel(item)}`);
        if (item.kind === "package") {
          for (const g of orderedGroups(item.groups || [])) {
            lines.push(`  - ${g.title}: ${g.detail}`);
          }
        }
      }
      lines.push(`${PLAN_LABEL[plan]} subtotal: ${money(groupSum(items))}${groupPlus(items)}`);
    }
    lines.push("", `*Total: ${totalText()}*`);
    if (LAB_INFO.address) lines.push("", `Address: ${LAB_INFO.address}`);
    if (LAB_INFO.phones?.length) lines.push(`Phone: ${LAB_INFO.phones.join(" / ")}`);
    return lines.join("\n");
  }

  function pkgText(p) {
    const lines = [`*${p.short || p.name}* — ${priceLabel(p)}`];
    if (p.count) lines.push(`${p.count} ${p.unit}`);
    if (p.fasting) lines.push("Fasting: 10–12 hours without food required.");
    for (const g of orderedGroups(p.groups || [])) {
      lines.push("", `*${g.title}*`, g.detail);
    }
    if (LAB_INFO.name) lines.push("", `${LAB_INFO.name} · Udumalpet`);
    if (LAB_INFO.phones?.length) lines.push(`Phone: ${LAB_INFO.phones.join(" / ")}`);
    return lines.join("\n");
  }

  function testText(t) {
    const lines = [
      `*${t.name}* — ${priceLabel(t)}`,
      `${PLAN_LABEL[planOf(t)]} · ${catLabel(t.cat)}`,
    ];
    if (t.duration) lines.push(`Report time: ${t.duration}`);
    if (t.sample) lines.push(`Sample: ${t.sample}`);
    if (t.method) lines.push(`Method: ${t.method}`);
    if (t.volume) lines.push(`Volume: ${t.volume}`);
    if (t.schedule) lines.push(`Schedule: ${t.schedule}`);
    if (t.note) lines.push(`Note: ${t.note}`);
    if (LAB_INFO.name) lines.push("", `${LAB_INFO.name} · Udumalpet`);
    if (LAB_INFO.phones?.length) lines.push(`Phone: ${LAB_INFO.phones.join(" / ")}`);
    return lines.join("\n");
  }

  function legacyCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
    return ok;
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    return legacyCopy(text);
  }

  async function copyImageBlob(blob) {
    if (!blob || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return true;
    } catch {
      return false;
    }
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function normalizeWaPhone(raw) {
    const digits = String(raw || "").replace(/[^0-9]/g, "");
    if (!digits) return "";
    if (digits.length === 10) return "91" + digits;
    if (digits.length === 11 && digits.startsWith("0")) return "91" + digits.slice(1);
    return digits;
  }

  let shareSeq = 0;
  let shareReturnSheet = null;
  let shareSession = null;

  function syncShareModeUI() {
    if (!shareSession) return;
    const isImg = shareSession.mode === "image";
    $$("#shareModeSeg [data-share-mode]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.shareMode === shareSession.mode));
    });
    if (shareImgWrap) shareImgWrap.hidden = !isImg;
    if (shareTextPreview) shareTextPreview.hidden = isImg;
    if (shareSaveBtn) shareSaveBtn.hidden = !isImg;
  }

  async function openShare({ eyebrow, title, filename, text, renderImage, returnTo = null }) {
    const seq = ++shareSeq;
    shareReturnSheet = returnTo && returnTo !== shareSheet ? returnTo : null;
    shareSession = {
      eyebrow: eyebrow || "Share",
      title: title || "Send to customer",
      filename: filename || "live-life-lab.png",
      text: text || "",
      mode: "image",
      image: null,
      imagePromise: null,
    };

    if (shareEyebrow) shareEyebrow.textContent = shareSession.eyebrow;
    if (shareTitle) shareTitle.textContent = shareSession.title;
    if (shareTextPreview) shareTextPreview.textContent = shareSession.text;
    if (shareImgPreview) {
      shareImgPreview.hidden = true;
      shareImgPreview.removeAttribute("src");
    }
    if (shareLoading) {
      shareLoading.hidden = false;
      shareLoading.textContent = "Generating card image…";
    }
    syncShareModeUI();

    if (shareReturnSheet) {
      openSheet(shareSheet, { keepHistory: true });
      if (history.state?.ll !== "sub") history.pushState({ ll: "sub" }, "");
    } else {
      openSheet(shareSheet);
    }

    const genPromise = Promise.resolve().then(() => renderImage?.());
    shareSession.imagePromise = genPromise;
    try {
      const result = await genPromise;
      if (seq !== shareSeq || !shareSession) return;
      shareSession.image = result || null;
      if (result?.dataUrl && shareImgPreview) {
        shareImgPreview.src = result.dataUrl;
        shareImgPreview.hidden = false;
        if (shareLoading) shareLoading.hidden = true;
      } else if (shareLoading) {
        shareLoading.textContent = "Preview unavailable — text mode ready";
      }
    } catch {
      if (seq !== shareSeq) return;
      if (shareLoading) shareLoading.textContent = "Could not render image — use Text mode";
    }
  }

  async function ensureShareImageReady() {
    if (!shareSession) return null;
    if (!shareSession.image && shareSession.imagePromise) {
      try { await shareSession.imagePromise; } catch {}
    }
    return shareSession.image;
  }

  function closeShareSheet(fromPop = false) {
    const ret = shareReturnSheet;
    shareReturnSheet = null;
    if (ret) {
      if (!fromPop && history.state?.ll === "sub") {
        // Let popstate restore the underlying sheet cleanly without racing
        shareReturnSheet = ret;
        history.back();
        return;
      }
      openSheet(ret, { keepHistory: true });
      return;
    }
    closeSheet(shareSheet, fromPop);
  }

  async function performShare(target) {
    if (!shareSession) return;
    const phone = sharePhone ? sharePhone.value.trim() : "";
    const wantImage = shareSession.mode === "image";
    const image = wantImage ? await ensureShareImageReady() : null;
    const native = nativePlugin();

    if (native) {
      try {
        await native.shareContent({
          target,
          title: shareSession.title,
          text: shareSession.text,
          imageBase64: wantImage && image?.base64 ? image.base64 : "",
          filename: shareSession.filename,
          phone,
        });
        return;
      } catch (err) {
        showToast(err?.message || "Could not open share app");
        return;
      }
    }

    const pngFile = wantImage && image?.blob
      ? new File([image.blob], shareSession.filename, { type: "image/png" })
      : null;

    if (target === "whatsapp") {
      const waPhone = normalizeWaPhone(phone);
      if (pngFile && !waPhone && navigator.canShare?.({ files: [pngFile] })) {
        try {
          await navigator.share({ files: [pngFile], title: shareSession.title, text: shareSession.text });
          return;
        } catch (err) {
          if (err?.name === "AbortError") return;
        }
      }
      const copiedImg = pngFile ? await copyImageBlob(image.blob) : false;
      const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(shareSession.text)}`;
      window.open(waUrl, "_blank", "noopener");
      if (copiedImg) showToast("Card image copied — paste in WhatsApp");
      else if (wantImage && pngFile) showToast("WhatsApp opened — use Save image to attach the card");
      return;
    }

    if (target === "sms") {
      const cleanPhone = phone.replace(/[^0-9+]/g, "");
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (!isMobile) {
        if (await copyToClipboard(shareSession.text)) {
          showToast("Message copied — paste into your messaging app");
        }
        return;
      }
      const smsUrl = `sms:${cleanPhone}?body=${encodeURIComponent(shareSession.text)}`;
      location.href = smsUrl;
      return;
    }

    // "system" / More apps
    if (pngFile && navigator.canShare?.({ files: [pngFile] })) {
      try {
        await navigator.share({ files: [pngFile], title: shareSession.title, text: shareSession.text });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: shareSession.title, text: shareSession.text });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    if (wantImage && image?.blob) {
      downloadBlob(shareSession.filename, image.blob);
      showToast("Image downloaded");
    } else if (await copyToClipboard(shareSession.text)) {
      showToast("Copied to clipboard");
    }
  }

  async function saveShareImage() {
    if (!shareSession) return;
    const image = await ensureShareImageReady();
    if (!image) {
      showToast("Image is not ready yet");
      return;
    }
    const native = nativePlugin();
    if (native && image.base64) {
      try {
        const res = await native.saveImage({ imageBase64: image.base64, filename: shareSession.filename });
        showToast(`Saved to ${res?.location || "Pictures/LiveLifeLab"}`);
        return;
      } catch (err) {
        showToast(err?.message || "Could not save image");
        return;
      }
    }
    if (image.blob) {
      downloadBlob(shareSession.filename, image.blob);
      showToast("Image saved");
    }
  }

  function shareList() {
    if (!selection.size) return;
    const rawGroups = planGroups();
    const groups = {
      inhouse: rawGroups.inhouse.map((it) => (it.kind === "package" ? { ...it, groups: orderedGroups(it.groups || []) } : it)),
      outsource: rawGroups.outsource,
    };
    const hasFasting = [...groups.inhouse, ...groups.outsource].some((it) => it.kind === "package" && it.fasting);
    const { noted, count } = totalInfo();
    openShare({
      eyebrow: "Test & profile estimate",
      title: `Share estimate (${count} ${count === 1 ? "item" : "items"})`,
      filename: `live-life-estimate-${new Date().toISOString().slice(0, 10)}.png`,
      text: listText(),
      returnTo: openSheetEl === listSheet ? listSheet : null,
      renderImage: () => window.LiveLifeShareCard?.renderCartCard({
        lab: LAB_INFO,
        groups,
        totalText: totalText(),
        totalCount: count,
        noted,
        hasFasting,
      }),
    });
  }

  function sharePackage(id) {
    const p = byId.get(id);
    if (!p || p.kind !== "package") return;
    const orderedPkg = { ...p, groups: orderedGroups(p.groups || []) };
    openShare({
      eyebrow: "Profile / package",
      title: p.short || p.name,
      filename: `${slug(p.short || p.name)}.png`,
      text: pkgText(p),
      returnTo: openSheetEl === pkgSheet ? pkgSheet : null,
      renderImage: () => window.LiveLifeShareCard?.renderItemCard({ lab: LAB_INFO, item: orderedPkg }),
    });
  }

  function shareTest(id) {
    const t = byId.get(id);
    if (!t || t.kind === "package") return;
    openShare({
      eyebrow: "Test rate card",
      title: t.name,
      filename: `${slug(t.name)}.png`,
      text: testText(t),
      returnTo: openSheetEl === testSheet ? testSheet : null,
      renderImage: () => window.LiveLifeShareCard?.renderItemCard({ lab: LAB_INFO, item: t }),
    });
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
        selection = new Set(before.filter((id) => byId.has(id)));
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
    ).join("") || `<li><b>No groups listed</b><span>Tap edit to add the included test groups for this profile.</span></li>`;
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

  function formatReportTime(dur) {
    const d = String(dur || "").trim();
    if (!d) return "";
    if (/^same day$/i.test(d)) return "Same-day report";
    if (/^(after|within)\b/i.test(d)) return `Report ${d.charAt(0).toLowerCase() + d.slice(1)}`;
    if (/^\d+\s+(?:or\s+\d+\s+)?(?:hour|hours|day|days|week|weeks|month|months)\b/i.test(d)) return `Report in ${d}`;
    return `Report: ${d}`;
  }

  function testFactRows(t) {
    const rows = [
      ["Rate plan", planOf(t) === "outsource" ? "Outsource · partner lab" : "In-house · our lab"],
      ["Sample", t.sample],
      ["Method", t.method],
      ["Volume", t.volume],
      ["Lab schedule", t.schedule],
    ];
    return rows
      .filter(([, v]) => v && String(v).trim() && String(v).trim() !== "-")
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join("");
  }

  function syncTestSheet() {
    if (!state.testId) return;
    const t = byId.get(state.testId);
    if (!t) return;
    const on = selection.has(t.id);
    testAdd.classList.toggle("btn-ghost", on);
    testAdd.classList.toggle("btn-primary", !on);
    testAdd.textContent = on ? "Remove from list" : `Add to list · ${priceLabel(t)}`;
    testAdd.setAttribute("aria-pressed", String(on));
  }

  function openTest(id) {
    const t = byId.get(id);
    if (!t || t.kind === "package") return;
    state.testId = id;
    testKicker.textContent = `${PLAN_LABEL[planOf(t)]} · ${catLabel(t.cat)}`;
    testTitle.textContent = t.name;
    testMeta.innerHTML = `${esc(t.code)} · ${esc(catLabel(t.cat))}${t.ourRate ? ` <span class="rate-tag">MRP</span>` : ""}`;
    testPrice.textContent = priceLabel(t);
    testOld.hidden = t.oldPrice == null;
    testOld.textContent = t.oldPrice == null ? "" : `Earlier rate ${money(t.oldPrice)} · updated to the 2023 MRP.`;
    const hasDur = planOf(t) === "outsource" && t.duration;
    testDur.hidden = !hasDur;
    testDurText.textContent = hasDur ? formatReportTime(t.duration) : "";
    testFacts.innerHTML = testFactRows(t);
    testNote.hidden = !t.note;
    testNote.textContent = t.note ? `Price note: ${t.note}.` : "";
    syncTestSheet();
    openSheet(testSheet);
  }

  // ---------- Sheets, history, drag ----------

  let openSheetEl = null;
  const closeTimers = new WeakMap();

  function cancelPendingClose(sheet) {
    const t = closeTimers.get(sheet);
    if (t) {
      clearTimeout(t);
      closeTimers.delete(sheet);
    }
    sheet.classList.remove("is-closing");
    delete sheet.dataset.closing;
  }

  function openSheet(sheet, { keepHistory = false } = {}) {
    cancelPendingClose(sheet);
    if (openSheetEl === sheet && sheet.open) return;
    if (openSheetEl && openSheetEl !== sheet) closeSheet(openSheetEl, true);
    if (!sheet.open) sheet.showModal();
    if (!sheet.hasAttribute("tabindex")) sheet.setAttribute("tabindex", "-1");
    openSheetEl = sheet;
    document.body.classList.add("sheet-open");
    sheet.focus({ preventScroll: true });
    if (!keepHistory && history.state?.ll !== "sheet") history.pushState({ ll: "sheet" }, "");
  }

  function closeSheet(sheet, fromPop = false) {
    if (!sheet || !sheet.open || sheet.dataset.closing === "1") return;
    if (sheet === shareSheet && !fromPop && shareReturnSheet) {
      closeShareSheet(false);
      return;
    }
    sheet.dataset.closing = "1";
    sheet.classList.add("is-closing");
    const finish = () => {
      closeTimers.delete(sheet);
      try { sheet.close(); } catch {}
      sheet.classList.remove("is-closing");
      delete sheet.dataset.closing;
      if (openSheetEl === sheet) openSheetEl = null;
      if (!document.querySelector("dialog[open]")) document.body.classList.remove("sheet-open");
    };
    if (reducedMotion()) finish();
    else closeTimers.set(sheet, setTimeout(finish, 195));
    if (!fromPop && (history.state?.ll === "sheet" || history.state?.ll === "sub")) history.back();
  }

  window.addEventListener("popstate", (e) => {
    if (openSheetEl === shareSheet && shareReturnSheet) {
      closeShareSheet(true);
      return;
    }
    if (manageSheet.open && mState.mode !== "list") {
      mState.mode = "list";
      syncManageView();
      return;
    }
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

  let lastBackExitAt = 0;
  window.__llHandleBack = () => {
    if (openSheetEl === shareSheet) {
      closeShareSheet(false);
      return "handled";
    }
    if (manageSheet.open && mState.mode !== "list") {
      exitManageEditor();
      return "handled";
    }
    if (openSheetEl) {
      closeSheet(openSheetEl);
      return "handled";
    }
    if (state.view === "results") {
      clearFilters();
      return "handled";
    }
    if (isNativePlatform()) {
      const now = Date.now();
      if (now - lastBackExitAt < 2000) return "exit";
      lastBackExitAt = now;
      showToast("Press back again to exit", { duration: 2000 });
      return "handled";
    }
    return "exit";
  };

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

  // ---------- Rate Manager (Update Data) ----------

  const mState = {
    tab: "tests",
    mode: "list", // "list" | "testForm" | "pkgForm"
    q: "",
    plan: "all",
    pendingImport: null,
  };

  const ftId = $("#ftId");
  const ftName = $("#ftName");
  const ftPlan = $("#ftPlan");
  const ftOutFields = $("#ftOutFields");
  const ftDuration = $("#ftDuration");
  const ftSample = $("#ftSample");
  const ftMethod = $("#ftMethod");
  const ftVolume = $("#ftVolume");
  const ftSchedule = $("#ftSchedule");
  const ftCat = $("#ftCat");
  const ftCustomCatWrap = $("#ftCustomCatWrap");
  const ftCustomCat = $("#ftCustomCat");
  const ftPrice = $("#ftPrice");
  const ftOldPrice = $("#ftOldPrice");
  const ftNote = $("#ftNote");
  const ftKw = $("#ftKw");
  const ftDeleteBtn = $("#ftDeleteBtn");

  const fpId = $("#fpId");
  const fpName = $("#fpName");
  const fpPrice = $("#fpPrice");
  const fpParams = $("#fpParams");
  const fpFasting = $("#fpFasting");
  const fpKw = $("#fpKw");
  const fpGroupsList = $("#fpGroupsList");
  const fpDeleteBtn = $("#fpDeleteBtn");

  const labInfoForm = $("#labInfoForm");
  const fLabName = $("#fLabName");
  const fLabAddress = $("#fLabAddress");
  const fLabAddressTa = $("#fLabAddressTa");
  const fLabCharge = $("#fLabCharge");
  const fLabPhones = $("#fLabPhones");

  const importFileInput = $("#importFileInput");
  const importPasteText = $("#importPasteText");
  const importReplaceChk = $("#importReplaceChk");
  const importPreview = $("#importPreview");
  const importPreviewMsg = $("#importPreviewMsg");
  const resetPresetBtn = $("#resetPresetBtn");

  function twoStepConfirm(btn, labelNormal, labelConfirm, dangerClass, onConfirm) {
    if (btn.dataset.armed === "1") {
      clearTimeout(Number(btn.dataset.timer || 0));
      delete btn.dataset.armed;
      btn.classList.remove(dangerClass);
      btn.textContent = labelNormal;
      onConfirm();
      return;
    }
    btn.dataset.armed = "1";
    btn.classList.add(dangerClass);
    btn.textContent = labelConfirm;
    const t = setTimeout(() => {
      delete btn.dataset.armed;
      btn.classList.remove(dangerClass);
      btn.textContent = labelNormal;
    }, 3500);
    btn.dataset.timer = String(t);
  }

  function disarmButton(btn, labelNormal, dangerClass) {
    clearTimeout(Number(btn.dataset.timer || 0));
    delete btn.dataset.armed;
    btn.classList.remove(dangerClass);
    btn.textContent = labelNormal;
  }

  function testStatusBadge(t) {
    const orig = PRESET_TEST_MAP.get(t.id);
    if (!orig) return `<span class="m-badge">Added</span>`;
    if (orig !== JSON.stringify(t)) return `<span class="m-badge">Edited</span>`;
    return "";
  }

  function pkgStatusBadge(p) {
    const orig = PRESET_PKG_MAP.get(p.id);
    if (!orig) return `<span class="m-badge">Added</span>`;
    if (orig !== JSON.stringify(p)) return `<span class="m-badge">Edited</span>`;
    return "";
  }

  function renderManageStatus() {
    const plans = `${PLAN_COUNTS.inhouse} in-house + ${PLAN_COUNTS.outsource} outsource`;
    manageStatus.textContent = `${hasCustomEdits ? "Custom edits saved locally" : "Using pre-set lab rates"} · ${TESTS.length} tests (${plans}) · ${PKG_COUNT} packages`;
  }

  function renderManageTests() {
    const qn = norm(mState.q);
    const tokens = qn ? qn.split(" ").filter(Boolean) : [];
    const inScope = mState.plan === "all" ? TESTS : TESTS.filter((t) => planOf(t) === mState.plan);
    const list = inScope.filter((t) => {
      if (!tokens.length) return true;
      const hay = norm(`${t.name} ${t.cat} ${t.code} ${t.kw || ""} ${t.duration || ""}`);
      return tokens.every((tk) => hay.includes(tk));
    });
    const scope = mState.plan === "all" ? "tests" : `${PLAN_LABEL[mState.plan].toLowerCase()} tests`;
    mTestCount.textContent = tokens.length
      ? `Showing ${list.length} of ${inScope.length} ${scope}`
      : `${list.length} ${scope}`;
    $$("#mPlanSeg [data-mplan]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mplan === mState.plan));
    });

    if (!list.length) {
      mTestList.innerHTML = `<li class="m-empty">No matching tests. Tap "+ Add test" to create one.</li>`;
      return;
    }

    mTestList.innerHTML = list.map((t) => `<li class="m-item">
      <div class="m-item-body">
        <div class="m-item-meta"><span>${esc(t.code)} · ${esc(catLabel(t.cat))}</span>${planOf(t) === "outsource" ? `<span class="m-badge m-badge--out">Outsource</span>` : ""}${t.ourRate ? `<span class="m-badge m-badge--mrp">MRP</span>` : ""}${testStatusBadge(t)}</div>
        <div class="m-item-name">${esc(t.name)}</div>
      </div>
      <span class="m-item-price">${esc(priceLabel(t))}</span>
      <div class="m-item-actions">
        <button class="m-mini-btn" type="button" data-edit-test="${esc(t.id)}">Edit</button>
        <button class="m-mini-btn" type="button" data-del-test="${esc(t.id)}">Delete</button>
      </div>
    </li>`).join("");
  }

  function renderManagePackages() {
    mPkgCount.textContent = `${PACKAGES.length} health packages`;
    if (!PACKAGES.length) {
      mPkgList.innerHTML = `<li class="m-empty">No packages yet. Tap "+ Add package" to create one.</li>`;
      return;
    }
    mPkgList.innerHTML = PACKAGES.map((p) => `<li class="m-item">
      <div class="m-item-body">
        <div class="m-item-meta"><span>${p.params ? p.params + " params" : "Panel"}${p.fasting ? " · Fasting" : ""}</span>${pkgStatusBadge(p)}</div>
        <div class="m-item-name">${esc(p.name)}</div>
      </div>
      <span class="m-item-price">${esc(priceLabel(p))}</span>
      <div class="m-item-actions">
        <button class="m-mini-btn" type="button" data-edit-pkg="${esc(p.id)}">Edit</button>
        <button class="m-mini-btn" type="button" data-del-pkg="${esc(p.id)}">Delete</button>
      </div>
    </li>`).join("");
  }

  function fillLabForm() {
    fLabName.value = LAB_INFO.name || "";
    fLabAddress.value = LAB_INFO.address || "";
    fLabAddressTa.value = LAB_INFO.addressTamil || "";
    fLabCharge.value = LAB_INFO.inCharge || "";
    fLabPhones.value = (LAB_INFO.phones || []).join(", ");
  }

  function syncManageView() {
    const isList = mState.mode === "list";
    mBackBtn.hidden = isList;
    mTabsWrap.hidden = !isList;
    mTestForm.hidden = mState.mode !== "testForm";
    mPkgForm.hidden = mState.mode !== "pkgForm";

    mTabTests.hidden = !(isList && mState.tab === "tests");
    mTabPackages.hidden = !(isList && mState.tab === "packages");
    mTabBackup.hidden = !(isList && mState.tab === "backup");

    if (isList) {
      manageEyebrow.textContent = "Rate manager";
      manageTitle.textContent = "Update rates & data";
      $$("#manageTabs [data-mtab]").forEach((b) => {
        const active = b.dataset.mtab === mState.tab;
        b.setAttribute("aria-pressed", String(active));
        b.setAttribute("aria-selected", String(active));
      });
      renderManageStatus();
      if (mState.tab === "tests") renderManageTests();
      else if (mState.tab === "packages") renderManagePackages();
      else fillLabForm();
    }
    mScroll.scrollTop = 0;
  }

  function openManage(tab = "tests") {
    mState.tab = tab;
    mState.mode = "list";
    mState.q = "";
    mSearch.value = "";
    importPreview.hidden = true;
    mState.pendingImport = null;
    disarmButton(resetPresetBtn, "Reset to pre-set data", "is-danger");
    syncManageView();
    openSheet(manageSheet);
  }

  function populateCategorySelect(selectedCat) {
    const cats = [...new Set([...CAT_ORDER, ...TESTS.map((t) => t.cat)])];
    ftCat.innerHTML = [
      ...cats.map((c) => `<option value="${esc(c)}">${esc(catLabel(c))}</option>`),
      `<option value="__custom__">+ Custom category...</option>`,
    ].join("");
    if (selectedCat && cats.includes(selectedCat)) {
      ftCat.value = selectedCat;
      ftCustomCatWrap.hidden = true;
      ftCustomCat.value = "";
    } else if (selectedCat) {
      ftCat.value = "__custom__";
      ftCustomCatWrap.hidden = false;
      ftCustomCat.value = selectedCat;
    } else {
      ftCat.value = cats[0] || "Haematology";
      ftCustomCatWrap.hidden = true;
      ftCustomCat.value = "";
    }
  }

  function openTestEditor(id = null) {
    const existing = id ? TESTS.find((t) => t.id === id) : null;
    mState.mode = "testForm";
    manageEyebrow.textContent = existing ? "Edit test" : "New test";
    manageTitle.textContent = existing ? existing.name : "Add new test";
    ftId.value = existing ? existing.id : "";
    ftName.value = existing ? existing.name : "";
    ftPrice.value = existing ? String(existing.price) : "";
    const plan = existing ? planOf(existing) : (mState.plan === "outsource" ? "outsource" : "inhouse");
    ftPlan.value = plan;
    ftOutFields.hidden = plan !== "outsource";
    ftDuration.value = existing?.duration || "";
    ftSample.value = existing?.sample || "";
    ftMethod.value = existing?.method || "";
    ftVolume.value = existing?.volume || "";
    ftSchedule.value = existing?.schedule || "";
    if (ftOldPrice) {
      const hasOld = existing?.oldPrice != null;
      ftOldPrice.hidden = !hasOld;
      ftOldPrice.textContent = hasOld ? `2023 MRP. Earlier rate ${money(existing.oldPrice)}` : "";
    }
    ftNote.value = existing?.note || "";
    ftKw.value = existing?.kw || "";
    populateCategorySelect(existing ? existing.cat : (state.cat !== "all" && state.cat !== "Package" ? state.cat : "Haematology"));
    ftDeleteBtn.hidden = !existing;
    disarmButton(ftDeleteBtn, "Delete test", "is-confirming");
    syncManageView();
    if (manageSheet.open && history.state?.ll !== "sub") history.pushState({ ll: "sub" }, "");
    requestAnimationFrame(() => ftName.focus());
  }

  function renderPkgGroupRow(title = "", detail = "") {
    const row = document.createElement("div");
    row.className = "m-group-row";
    row.innerHTML = `<div class="m-group-top">
        <input type="text" class="fp-g-title" placeholder="Group title (e.g. Thyroid Basic (1))" value="${esc(title)}">
        <button type="button" class="m-mini-btn" data-rm-group>Remove</button>
      </div>
      <textarea class="fp-g-detail" rows="2" placeholder="Included parameters (comma separated)">${esc(detail)}</textarea>`;
    return row;
  }

  function openPkgEditor(id = null) {
    const existing = id ? PACKAGES.find((p) => p.id === id) : null;
    mState.mode = "pkgForm";
    manageEyebrow.textContent = existing ? "Edit package" : "New package";
    manageTitle.textContent = existing ? existing.name : "Add health package";
    fpId.value = existing ? existing.id : "";
    fpName.value = existing ? existing.name : "";
    fpPrice.value = existing ? String(existing.price) : "";
    fpParams.value = existing?.params != null ? String(existing.params) : "";
    fpFasting.checked = Boolean(existing?.fasting);
    fpKw.value = existing?.kw || "";
    fpGroupsList.innerHTML = "";
    const groups = existing?.groups?.length ? existing.groups : [{ title: "", detail: "" }];
    for (const g of groups) fpGroupsList.appendChild(renderPkgGroupRow(g.title, g.detail));
    fpDeleteBtn.hidden = !existing;
    disarmButton(fpDeleteBtn, "Delete package", "is-confirming");
    syncManageView();
    if (manageSheet.open && history.state?.ll !== "sub") history.pushState({ ll: "sub" }, "");
    requestAnimationFrame(() => fpName.focus());
  }

  function uniqueIdFor(name, items) {
    const used = new Set(items.map((x) => x.id));
    const base = slug(name);
    let candidate = base;
    let n = 2;
    while (used.has(candidate)) candidate = `${base}-${n++}`;
    return candidate;
  }

  ftCat.addEventListener("change", () => {
    const custom = ftCat.value === "__custom__";
    ftCustomCatWrap.hidden = !custom;
    if (custom) ftCustomCat.focus();
  });

  mTestForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = ftName.value.trim();
    const cat = ftCat.value === "__custom__" ? ftCustomCat.value.trim() : ftCat.value;
    const price = Math.max(0, Math.round(Number(ftPrice.value)));
    if (!name || !cat || Number.isNaN(price)) {
      showToast("Enter test name, category, and valid price");
      return;
    }
    const note = ftNote.value.trim() || null;
    const kw = ftKw.value.trim();
    const editId = ftId.value;
    const plan = ftPlan.value === "outsource" ? "outsource" : "inhouse";
    const code = codeForCat(cat);
    const existing = editId ? TESTS.find((t) => t.id === editId) : null;
    const id = existing ? existing.id : uniqueIdFor(name, [...TESTS, ...PACKAGES]);

    const item = sanitizeTest({
      ...(existing || { id }),
      id,
      name,
      cat,
      code,
      price,
      note,
      kw,
      plan: plan === "outsource" ? "outsource" : undefined,
      ...(plan === "outsource"
        ? {
            duration: ftDuration.value.trim(),
            sample: ftSample.value.trim(),
            method: ftMethod.value.trim(),
            volume: ftVolume.value.trim(),
            schedule: ftSchedule.value.trim(),
          }
        : {}),
    });

    if (existing) {
      const idx = TESTS.findIndex((t) => t.id === editId);
      if (idx >= 0) TESTS[idx] = item;
    } else {
      TESTS.unshift(item);
      mState.q = "";
      mSearch.value = "";
    }

    persistCatalog();
    rebuildCatalog();
    mState.mode = "list";
    mState.tab = "tests";
    syncManageView();
    showToast(`Saved ${name} — ${money(price)}${note ? "+" : ""}`);
  });

  ftPlan.addEventListener("change", () => {
    ftOutFields.hidden = ftPlan.value !== "outsource";
  });

  ftDeleteBtn.addEventListener("click", () => {
    const id = ftId.value;
    if (!id) return;
    twoStepConfirm(ftDeleteBtn, "Delete test", "Confirm delete?", "is-confirming", () => {
      const removed = TESTS.find((t) => t.id === id);
      TESTS = TESTS.filter((t) => t.id !== id);
      persistCatalog();
      rebuildCatalog();
      mState.mode = "list";
      mState.tab = "tests";
      syncManageView();
      showToast(`Deleted ${removed?.name || "test"}`);
    });
  });

  $("#fpAddGroupBtn").addEventListener("click", () => {
    fpGroupsList.appendChild(renderPkgGroupRow());
  });

  fpGroupsList.addEventListener("click", (e) => {
    const rm = e.target.closest("[data-rm-group]");
    if (rm) rm.closest(".m-group-row")?.remove();
  });

  mPkgForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = fpName.value.trim();
    const price = Math.max(0, Math.round(Number(fpPrice.value)));
    if (!name || Number.isNaN(price)) {
      showToast("Enter package name and valid price");
      return;
    }
    const paramsVal = fpParams.value.trim();
    const params = paramsVal ? Math.max(1, Math.round(Number(paramsVal))) : null;
    const groups = $$(".m-group-row", fpGroupsList)
      .map((row) => ({
        title: row.querySelector(".fp-g-title").value.trim(),
        detail: row.querySelector(".fp-g-detail").value.trim(),
      }))
      .filter((g) => g.title || g.detail);

    const editId = fpId.value;
    if (editId) {
      const idx = PACKAGES.findIndex((p) => p.id === editId);
      if (idx >= 0) {
        PACKAGES[idx] = {
          ...PACKAGES[idx],
          name,
          price,
          params,
          fasting: fpFasting.checked,
          kw: fpKw.value.trim(),
          groups,
        };
      }
    } else {
      const id = uniqueIdFor(name, [...TESTS, ...PACKAGES]);
      PACKAGES.push({
        id,
        name,
        cat: "Package",
        code: "PKG",
        price,
        note: null,
        kw: fpKw.value.trim(),
        params,
        groups,
        fasting: fpFasting.checked,
      });
    }

    persistCatalog();
    rebuildCatalog();
    mState.mode = "list";
    mState.tab = "packages";
    syncManageView();
    showToast(`Saved ${name} — ${money(price)}`);
  });

  fpDeleteBtn.addEventListener("click", () => {
    const id = fpId.value;
    if (!id) return;
    twoStepConfirm(fpDeleteBtn, "Delete package", "Confirm delete?", "is-confirming", () => {
      const removed = PACKAGES.find((p) => p.id === id);
      PACKAGES = PACKAGES.filter((p) => p.id !== id);
      persistCatalog();
      rebuildCatalog();
      mState.mode = "list";
      mState.tab = "packages";
      syncManageView();
      showToast(`Deleted ${removed?.name || "package"}`);
    });
  });

  labInfoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    LAB_INFO = sanitizeLab({
      name: fLabName.value,
      address: fLabAddress.value,
      addressTamil: fLabAddressTa.value,
      inCharge: fLabCharge.value,
      phones: fLabPhones.value,
    });
    persistCatalog();
    rebuildCatalog();
    showToast("Lab contact info updated");
  });

  resetPresetBtn.addEventListener("click", () => {
    twoStepConfirm(resetPresetBtn, "Reset to pre-set data", "Tap again to confirm reset", "is-danger", () => {
      store.del(CATALOG_KEY);
      loadCatalogFromStorage();
      rebuildCatalog();
      syncManageView();
      showToast("Restored pre-set lab rates");
    });
  });

  // ---------- Import / Export ----------

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportPayload() {
    return JSON.stringify({ lab: LAB_INFO, tests: TESTS, packages: PACKAGES }, null, 2);
  }

  function csvEsc(v) {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function exportCsvText() {
    const header = [
      "Name", "Category", "Plan", "Price", "Report time",
      "Sample", "Method", "Volume", "Schedule", "Note", "Keywords",
    ].join(",");
    const rows = TESTS.map((t) =>
      [
        t.name, t.cat, PLAN_LABEL[planOf(t)], t.price, t.duration || "",
        t.sample || "", t.method || "", t.volume || "", t.schedule || "",
        t.note || "", t.kw || "",
      ].map(csvEsc).join(",")
    );
    return [header, ...rows].join("\n");
  }

  $("#exportJsonBtn").addEventListener("click", () => {
    const day = new Date().toISOString().slice(0, 10);
    downloadFile(`live-life-lab-rates-${day}.json`, exportPayload(), "application/json");
    showToast("Exported JSON backup");
  });

  $("#exportCsvBtn").addEventListener("click", () => {
    const day = new Date().toISOString().slice(0, 10);
    downloadFile(`live-life-lab-rates-${day}.csv`, exportCsvText(), "text/csv;charset=utf-8");
    showToast("Exported CSV spreadsheet");
  });

  $("#copyJsonBtn").addEventListener("click", async () => {
    if (await copyToClipboard(exportPayload())) showToast("JSON backup copied to clipboard");
    else showToast("Could not copy on this device");
  });

  function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cur.trim());
        cur = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cur.trim());
        if (row.some(Boolean)) rows.push(row);
        row = [];
        cur = "";
      } else {
        cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  }

  const explicitPlanItems = new WeakSet();

  function parseImportText(raw) {
    const text = String(raw || "").trim();
    if (!text) throw new Error("Empty input");

    if (text.startsWith("{") || text.startsWith("[")) {
      const parsed = JSON.parse(text);
      const rawTests = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.tests) ? parsed.tests : []);
      const rawPkgs = !Array.isArray(parsed) && Array.isArray(parsed.packages) ? parsed.packages : null;
      const rawLab = !Array.isArray(parsed) && parsed.lab ? parsed.lab : null;
      const usedT = new Set();
      const usedP = new Set();
      const tests = rawTests.map((t) => sanitizeTest(t, usedT)).filter(Boolean);
      for (const item of tests) explicitPlanItems.add(item);
      const packages = rawPkgs ? rawPkgs.map((p) => sanitizePackage(p, usedP)).filter(Boolean) : null;
      if (!tests.length && (!packages || !packages.length) && !rawLab) {
        throw new Error("No tests or packages found in JSON");
      }
      return { tests, packages, lab: rawLab };
    }

    const rows = parseCsvRows(text);
    if (!rows.length) throw new Error("No rows found");
    let start = 0;
    let colIdx = { name: 0, cat: 1, price: 2, note: 3, kw: 4, plan: -1, duration: -1, sample: -1, method: -1, volume: -1, schedule: -1 };
    const head = rows[0].map((c) => c.toLowerCase());
    if (head.some((h) => ["name", "test", "price", "amount", "rate", "category", "cat"].includes(h))) {
      start = 1;
      colIdx = {
        name: head.findIndex((h) => h === "name" || h === "test" || h === "test name"),
        cat: head.findIndex((h) => h === "cat" || h === "category"),
        price: head.findIndex((h) => h === "price" || h === "amount" || h === "amout" || h === "rate" || h === "mrp"),
        note: head.findIndex((h) => h === "note" || h === "notes"),
        kw: head.findIndex((h) => h === "kw" || h === "keywords"),
        plan: head.findIndex((h) => h === "plan" || h === "rate plan"),
        duration: head.findIndex((h) => h === "report time" || h === "report" || h === "duration" || h === "tat"),
        sample: head.findIndex((h) => h === "sample" || h === "specimen"),
        method: head.findIndex((h) => h === "method"),
        volume: head.findIndex((h) => h === "volume" || h === "quantity"),
        schedule: head.findIndex((h) => h === "schedule" || h === "lab schedule"),
      };
      if (colIdx.name < 0) colIdx.name = 0;
      if (colIdx.price < 0) colIdx.price = head.length >= 3 ? 2 : 1;
    } else if (rows[0].length === 2) {
      colIdx = { name: 0, cat: -1, price: 1, note: -1, kw: -1, plan: -1, duration: -1, sample: -1, method: -1, volume: -1, schedule: -1 };
    }

    const cell = (r, key) => (colIdx[key] >= 0 && r[colIdx[key]] ? r[colIdx[key]] : "");
    const used = new Set();
    const tests = [];
    for (let i = start; i < rows.length; i++) {
      const r = rows[i];
      const name = r[colIdx.name] || "";
      const rawPrice = String(r[colIdx.price] || "").replace(/[^0-9.]/g, "");
      if (!name || !rawPrice) continue;
      const cat = cell(r, "cat") || "Special test";
      const note = cell(r, "note") || null;
      const kw = cell(r, "kw");
      const duration = cell(r, "duration");
      const sample = cell(r, "sample");
      const method = cell(r, "method");
      const volume = cell(r, "volume");
      const schedule = cell(r, "schedule");
      const planRaw = cell(r, "plan").toLowerCase();
      const hasOutFields = [duration, sample, method, volume, schedule].some(Boolean);
      const isOutsource = planRaw.includes("out") || (!planRaw && hasOutFields);
      const item = sanitizeTest({
        name, cat, price: Number(rawPrice), note, kw,
        ...(isOutsource ? { plan: "outsource", duration, sample, method, volume, schedule } : {}),
      }, used);
      if (item) {
        if (planRaw || hasOutFields) explicitPlanItems.add(item);
        tests.push(item);
      }
    }
    if (!tests.length) throw new Error("No valid rows found in CSV");
    return { tests, packages: null, lab: null };
  }

  function applyImportedData(parsed, replaceAll) {
    if (replaceAll) {
      if (parsed.tests?.length) TESTS = parsed.tests;
      if (parsed.packages) PACKAGES = parsed.packages;
      if (parsed.lab) LAB_INFO = sanitizeLab(parsed.lab);
    } else {
      if (parsed.tests?.length) {
        const byKey = new Map(TESTS.map((t, idx) => [t.id, idx]));
        const byPlanName = new Map(TESTS.map((t, idx) => [`${planOf(t)}|${norm(t.name)}`, idx]));
        const byNormName = new Map(TESTS.map((t, idx) => [norm(t.name), idx]));
        for (const t of parsed.tests) {
          const hit = byKey.has(t.id)
            ? byKey.get(t.id)
            : (byPlanName.get(`${planOf(t)}|${norm(t.name)}`) ?? byNormName.get(norm(t.name)));
          if (hit !== undefined) {
            const nextPlan = explicitPlanItems.has(t) ? planOf(t) : planOf(TESTS[hit]);
            const merged = sanitizeTest({ ...TESTS[hit], ...t, plan: nextPlan, id: TESTS[hit].id });
            if (merged) TESTS[hit] = merged;
          } else {
            TESTS.push({ ...t, id: uniqueIdFor(t.name, [...TESTS, ...PACKAGES]) });
          }
        }
      }
      if (parsed.packages?.length) {
        const byKey = new Map(PACKAGES.map((p, idx) => [p.id, idx]));
        const byNormName = new Map(PACKAGES.map((p, idx) => [norm(p.name), idx]));
        for (const p of parsed.packages) {
          const hit = byKey.has(p.id) ? byKey.get(p.id) : byNormName.get(norm(p.name));
          if (hit !== undefined) PACKAGES[hit] = { ...PACKAGES[hit], ...p, id: PACKAGES[hit].id };
          else PACKAGES.push({ ...p, id: uniqueIdFor(p.name, [...TESTS, ...PACKAGES]) });
        }
      }
      if (parsed.lab) LAB_INFO = sanitizeLab(parsed.lab);
    }

    persistCatalog();
    rebuildCatalog();
    mState.pendingImport = null;
    importPreview.hidden = true;
    importPasteText.value = "";
    syncManageView();
    showToast(`Imported ${parsed.tests?.length || 0} tests${parsed.packages ? `, ${parsed.packages.length} packages` : ""}`);
  }

  importFileInput.addEventListener("change", async () => {
    const file = importFileInput.files?.[0];
    importFileInput.value = "";
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = parseImportText(txt);
      mState.pendingImport = parsed;
      const parts = [];
      if (parsed.tests?.length) parts.push(`${parsed.tests.length} tests`);
      if (parsed.packages?.length) parts.push(`${parsed.packages.length} packages`);
      if (parsed.lab) parts.push("lab details");
      importPreviewMsg.textContent = `Ready to import ${parts.join(", ")} from ${file.name}.`;
      importPreview.hidden = false;
    } catch (err) {
      showToast(err.message || "Could not read file");
    }
  });

  $("#importPasteBtn").addEventListener("click", () => {
    try {
      const parsed = parseImportText(importPasteText.value);
      applyImportedData(parsed, importReplaceChk.checked);
    } catch (err) {
      showToast(err.message || "Invalid JSON or CSV");
    }
  });

  $("#importMergeConfirm").addEventListener("click", () => {
    if (mState.pendingImport) applyImportedData(mState.pendingImport, false);
  });
  $("#importReplaceConfirm").addEventListener("click", () => {
    if (mState.pendingImport) applyImportedData(mState.pendingImport, true);
  });
  $("#importCancelBtn").addEventListener("click", () => {
    mState.pendingImport = null;
    importPreview.hidden = true;
  });

  // Manage sheet navigation events
  manageTabs.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mtab]");
    if (!b) return;
    mState.tab = b.dataset.mtab;
    syncManageView();
  });

  function exitManageEditor() {
    if (history.state?.ll === "sub") {
      history.back();
      return;
    }
    mState.mode = "list";
    syncManageView();
  }

  mBackBtn.addEventListener("click", exitManageEditor);
  $("#ftCancelBtn").addEventListener("click", exitManageEditor);
  $("#fpCancelBtn").addEventListener("click", exitManageEditor);

  mSearch.addEventListener("input", () => {
    mState.q = mSearch.value;
    renderManageTests();
  });
  $("#mPlanSeg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mplan]");
    if (!b) return;
    mState.plan = b.dataset.mplan;
    renderManageTests();
  });
  $("#mAddTestBtn").addEventListener("click", () => openTestEditor(null));
  $("#mAddPkgBtn").addEventListener("click", () => openPkgEditor(null));

  mTestList.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-test]");
    if (editBtn) {
      openTestEditor(editBtn.dataset.editTest);
      return;
    }
    const delBtn = e.target.closest("[data-del-test]");
    if (delBtn) {
      const id = delBtn.dataset.delTest;
      twoStepConfirm(delBtn, "Delete", "Confirm?", "is-danger", () => {
        const removed = TESTS.find((t) => t.id === id);
        TESTS = TESTS.filter((t) => t.id !== id);
        persistCatalog();
        rebuildCatalog();
        renderManageStatus();
        renderManageTests();
        showToast(`Deleted ${removed?.name || "test"}`);
      });
    }
  });

  mPkgList.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-pkg]");
    if (editBtn) {
      openPkgEditor(editBtn.dataset.editPkg);
      return;
    }
    const delBtn = e.target.closest("[data-del-pkg]");
    if (delBtn) {
      const id = delBtn.dataset.delPkg;
      twoStepConfirm(delBtn, "Delete", "Confirm?", "is-danger", () => {
        const removed = PACKAGES.find((p) => p.id === id);
        PACKAGES = PACKAGES.filter((p) => p.id !== id);
        persistCatalog();
        rebuildCatalog();
        renderManageStatus();
        renderManagePackages();
        showToast(`Deleted ${removed?.name || "package"}`);
      });
    }
  });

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

  shareModeSeg?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-share-mode]");
    if (!b || !shareSession) return;
    shareSession.mode = b.dataset.shareMode === "text" ? "text" : "image";
    syncShareModeUI();
  });
  shareWaBtn?.addEventListener("click", () => performShare("whatsapp"));
  shareSmsBtn?.addEventListener("click", () => performShare("sms"));
  shareMoreBtn?.addEventListener("click", () => performShare("system"));
  shareSaveBtn?.addEventListener("click", saveShareImage);
  shareCopyBtn?.addEventListener("click", async () => {
    if (!shareSession) return;
    if (await copyToClipboard(shareSession.text)) showToast("Copied to clipboard");
    else showToast("Could not copy on this device");
  });

  homeQuickTabs?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-htab]");
    if (!b) return;
    state.homeTab = b.dataset.htab === "cats" ? "cats" : "popular";
    syncHomeTab();
  });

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

    const row = e.target.closest("[data-row]");
    if (row) {
      openTest(row.dataset.row);
      return;
    }

    const planBtn = e.target.closest("[data-plan]");
    if (planBtn) {
      setPlan(planBtn.dataset.plan);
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

  emptyOther.addEventListener("click", () => {
    const other = emptyOther.dataset.otherPlan === "outsource" ? "outsource" : "inhouse";
    setPlan(other, { resetCat: true });
  });

  $("#clearRecents").addEventListener("click", clearRecents);

  pkgAdd.addEventListener("click", () => {
    if (!state.pkgId) return;
    toggle(state.pkgId);
  });

  testAdd.addEventListener("click", () => {
    if (!state.testId) return;
    toggle(state.testId);
  });

  pkgShareBtn?.addEventListener("click", () => {
    if (state.pkgId) sharePackage(state.pkgId);
  });

  testShareBtn?.addEventListener("click", () => {
    if (state.testId) shareTest(state.testId);
  });

  pkgEditBtn?.addEventListener("click", () => {
    if (!state.pkgId) return;
    const id = state.pkgId;
    openManage("packages");
    openPkgEditor(id);
  });

  testEditBtn?.addEventListener("click", () => {
    if (!state.testId) return;
    const id = state.testId;
    openManage("tests");
    openTestEditor(id);
  });

  shareListBtn.addEventListener("click", shareList);
  clearListBtn.addEventListener("click", clearList);
  $("#aboutBtn").addEventListener("click", () => openSheet(aboutSheet));
  footAboutBtn?.addEventListener("click", () => openSheet(aboutSheet));
  $("#manageBtn").addEventListener("click", () => openManage(state.cat === "Package" ? "packages" : "tests"));
  $("#manageBtnFoot")?.addEventListener("click", () => openManage("tests"));
  $("#manageBtnAbout")?.addEventListener("click", () => openManage("tests"));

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
    history.replaceState({ ll: "home" }, "", location.pathname + location.search);
    ensureResultsHistory();
    renderResults({ top: true });
    return true;
  }

  // ---------- Boot ----------

  if (!history.state?.ll) {
    history.replaceState({ ll: "home" }, "", location.pathname + location.search + location.hash);
  }

  applyTheme();
  fillFacts();
  applyLabInfo();
  renderHome();
  renderChips();
  paintTray();
  updateNet();

  const initialQ = urlParams.get("q");
  if (initialQ) {
    q.value = initialQ;
    state.q = initialQ;
    qClear.hidden = false;
    history.replaceState({ ll: "home" }, "", location.pathname + location.search);
    ensureResultsHistory();
    renderResults();
  }

  if (history.state?.ll === "results") {
    renderResults();
  }

  applyHashRoute();
  window.addEventListener("hashchange", applyHashRoute);
})();
