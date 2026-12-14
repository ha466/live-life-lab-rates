// One-off: pulls the price data out of the original export and writes data.js
import { readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";

const src = await readFile(
  "C:/Users/hariy/Downloads/Live Life Lab test prices.html",
  "utf8"
);
const code = src.slice(src.indexOf("const D="), src.indexOf("function inc("));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code + "\n;globalThis.__out={D,G,PK};", ctx);

const { D, G, PK } = ctx.__out;
const codes = new Map();

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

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
  "Special test": "SPL",
};

const clean = (s) => s.replace(/\s+/g, " ").replace(/\s+\)/g, ")").replace(/\(\s+/g, "(").trim();

const tests = [];
const packages = [];

for (const [rawName, cat, price, kw] of D) {
  const name = clean(rawName);
  let id = slug(name);
  if (codes.has(id)) {
    let n = 2;
    while (codes.has(`${id}-${n}`)) n++;
    id = `${id}-${n}`;
  }
  codes.set(id, true);

  const isPkg = cat === "Package";
  const numeric = typeof price === "number" ? price : parseInt(price, 10);
  const note = typeof price === "number" ? null : "by size";

  const item = {
    id,
    name,
    cat,
    code: CAT_CODE[cat],
    price: numeric,
    note,
    kw: clean(kw || ""),
  };

  if (isPkg) {
    const pkKey = Object.keys(PK).find((k) => name.startsWith(k));
    const groups = [];
    if (pkKey) {
      for (const c of PK[pkKey]) {
        const [title, detail] = G[c];
        groups.push({ title, detail });
      }
    }
    const paramMatch = name.match(/\((\d+)\s+parameters\)/i);
    item.params = paramMatch ? +paramMatch[1] : null;
    item.groups = groups;
    item.fasting = name.includes("Live Camp");
    packages.push(item);
  } else {
    tests.push(item);
  }
}

const byCat = {};
for (const t of tests) byCat[t.cat] = (byCat[t.cat] || 0) + 1;

console.log("tests:", tests.length, "packages:", packages.length, "total:", D.length);
console.log("categories:", byCat);
console.log(
  "package detail groups:",
  packages.map((p) => `${p.name} -> ${p.groups.length} groups`),
);
console.log(
  "duplicate ids handled, e.g.",
  tests.filter((t) => t.id.endsWith("-2")).map((t) => t.name),
);
console.log("min:", Math.min(...tests.map((t) => t.price)), "max:", Math.max(...tests.map((t) => t.price)));
console.log("packages:", packages.map((p) => `${p.name} | ${p.price} | ${p.params}`));

const out = `// Live Life Health Care Lab — rate list.
// Prices come from the lab's own printed list. Do not edit a rate here without
// confirming it at the counter.
const DATA = ${JSON.stringify({ tests, packages }, null, 2)};
`;

await writeFile(new URL("../data.js", import.meta.url), out, "utf8");
console.log("wrote data.js");
