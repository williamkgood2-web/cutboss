// Applies the CutBoss bug fixes to a local copy of the built site.
// Always patches from the pristine downloads, so it can be re-run safely.
import fs from "node:fs";
import path from "node:path";

const SRC = process.argv[2]; // pristine downloads
const OUT = process.argv[3]; // site folder
const A = path.join(OUT, "assets");

function rep(name, text, pairs) {
  for (const [from, to] of pairs) {
    if (from instanceof RegExp) {
      const count = (text.match(from) || []).length;
      if (count === 0) throw new Error(`${name}: no match for ${from}`);
      text = text.replace(from, to);
      continue;
    }
    // String pattern: exact text, but any run of whitespace matches any run of whitespace.
    const src = from
      .trim()
      .split(/\s+/)
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\s+");
    const re = new RegExp(src, "g");
    const count = (text.match(re) || []).length;
    if (count !== 1) {
      throw new Error(`${name}: expected 1 match, got ${count} for: ${from.trim().slice(0, 80)}`);
    }
    text = text.replace(re, () => to.trim());
  }
  return text;
}

// ---------------------------------------------------------------- calc screen
let calc = fs.readFileSync(path.join(SRC, "calc.pretty.js"), "utf8");
calc = rep("calc", calc, [
  // Dimension helpers: 0 = plain number, 1 = length, 2 = area, 3 = volume.
  [
    `function M(e, t) {`,
    `function dimOf(e) {
  return typeof e.dim === \`number\` ? e.dim : e.unitless ? 0 : e.isLength ? 1 : 0;
}
function dimS(e) {
  return typeof e.resultDim === \`number\` ? e.resultDim : e.resultUnitless ? 0 : 1;
}
function combineDim(op, a, b) {
  return op === \`×\` ? a + b : op === \`÷\` ? a - b : a || b;
}
function fmtVal(v, d, prec, unit) {
  if (d === 1) return f(v, unit, prec);
  if (d !== 2 && d !== 3) return n(v);
  let neg = v < 0 ? \`−\` : \`\`,
    x = Math.abs(v);
  if (unit === \`mm\`) {
    let mm = x * Math.pow(25.4, d);
    return d === 2
      ? mm >= 1e5
        ? \`\${neg}\${n(mm / 1e6, 4)} m²\`
        : \`\${neg}\${n(mm, 1)} mm²\`
      : mm >= 1e6
        ? \`\${neg}\${n(mm / 1e9, 4)} m³\`
        : \`\${neg}\${n(mm / 1e3, 2)} cm³\`;
  }
  let ft = unit === \`ft-in-frac\` || unit === \`decimal-ft\`;
  return \`\${neg}\${n(ft ? x / Math.pow(12, d) : x, 3)} \${d === 2 ? (ft ? \`sq ft\` : \`sq in\`) : ft ? \`cu ft\` : \`cu in\`}\`;
}
function isRounded(v, prec) {
  let s = v * prec;
  return Math.abs(s - Math.round(s)) > 1e-6;
}
var UNIT_LABEL = {
  "in-frac": \`IN\`,
  "ft-in-frac": \`FT-IN\`,
  "decimal-in": \`IN DEC\`,
  "decimal-ft": \`FT DEC\`,
  mm: \`MM\`,
};
function M(e, t) {`,
  ],
  // Result display uses the tracked dimension.
  [
    `function P(e, t, r, i) {
  return t ? n(e) : f(e, i, r);
}`,
    `function P(e, t, r, i) {
  return typeof t === \`number\` ? fmtVal(e, t, r, i) : t ? n(e) : f(e, i, r);
}`,
  ],
  [
    `  if (e.justEquals && !I(e) && e.ops.length === 0)
    return P(e.resultIn, e.resultUnitless, t, r);`,
    `  if (e.justEquals && !I(e) && e.ops.length === 0)
    return P(e.resultIn, dimS(e), t, r);`,
  ],
  [
    `    : I(e)
      ? R(e, t, r, i)
      : P(e.resultIn, e.resultUnitless, t, r);`,
    `    : I(e)
      ? R(e, t, r, i)
      : P(e.resultIn, dimS(e), t, r);`,
  ],
  // Tape entries record their dimension.
  [
    `  let i = { id: O(), expr: t, resultIn: n, resultUnitless: r };`,
    `  let d = typeof r === \`number\` ? r : r ? 0 : 1,
    i = { id: O(), expr: t, resultIn: n, resultUnitless: d === 0, resultDim: d };`,
  ],
  // Defaults: dimension + fraction-entry tracking.
  [
    `    resultUnitless: !1,
    pendingNegate: !1,
    ...e,`,
    `    resultUnitless: !1,
    resultDim: 1,
    lastRhsDim: null,
    frac: null,
    pendingNegate: !1,
    ...e,`,
  ],
  // V(): new entry after "=" resets dimension and fraction tracking.
  [
    `        lastExpr: \`\`,
        error: null,
        resultUnitless: !1,
        pendingNegate: !1,
      }
    : { ...e, error: null };`,
    `        lastExpr: \`\`,
        error: null,
        resultUnitless: !1,
        resultDim: 1,
        frac: null,
        pendingNegate: !1,
      }
    : { ...e, error: null };`,
  ],
  // Clearer divide-by-zero message.
  [`{ error: \`Can't divide by zero.\` }`, `{ error: \`Can't divide by zero. Press CLR to start over.\` }`],
  // Expression evaluation tracks units (in × in = sq in, in ÷ in = number, ...).
  [
    `  if (e.length === 0) return { value: 0, unitless: !1 };
  if (t.length !== e.length - 1) return { error: \`Incomplete expression.\` };
  let n = e.map((e) => ({ ...e })),`,
    `  if (e.length === 0) return { value: 0, dim: 1 };
  if (t.length !== e.length - 1) return { error: \`Incomplete expression.\` };
  let n = e.map((e) => ({ value: e.value, dim: dimOf(e) })),`,
  ],
  [
    `      let s = e === \`÷\` && a.isLength ? !0 : t.unitless,
        c = s ? !1 : t.isLength || a.isLength;
      (n.splice(i, 2, { value: o, text: \`\`, isLength: c, unitless: s }),
        r.splice(i, 1));`,
    `      (n.splice(i, 2, { value: o, dim: combineDim(e, t.dim, a.dim) }),
        r.splice(i, 1));`,
  ],
  [
    `    (n.splice(i, 2, { value: o, text: \`\`, isLength: !0, unitless: !1 }),
      r.splice(i, 1));
  }
  let a = n[0];
  return { value: a.value, unitless: a.unitless };`,
    `    (n.splice(i, 2, { value: o, dim: combineDim(e, t.dim, a.dim) }),
      r.splice(i, 1));
  }
  let a = n[0];
  return { value: a.value, dim: a.dim };`,
  ],
  [
    `  return { value: s, text: c, isLength: !a || o, unitless: !1 };`,
    `  return { value: s, text: c, isLength: !a || o, unitless: !1, dim: !a || o ? 1 : 0 };`,
  ],
  // Dispatcher: fraction-entry rules + clear fraction tracking on other keys.
  [
    `function ue(e, t, n = 16, r = \`in-frac\`) {
  switch (t.t) {`,
    `function ue(e, t, n = 16, r = \`in-frac\`) {
  let pf = e.frac && e.frac.kind === \`pending\`;
  if (pf && (t.t === \`digit\` || t.t === \`dot\`)) return e;
  if (pf && t.t === \`back\`)
    return { ...e, pending: e.frac.base, frac: null, error: null, justEquals: !1 };
  let res = ue0(e, t, n, r);
  return res && res.frac && t.t !== \`frac\` && t.t !== \`conv\` && t.t !== \`mplus\`
    ? { ...res, frac: null }
    : res;
}
function ue0(e, t, n = 16, r = \`in-frac\`) {
  switch (t.t) {`,
  ],
  // A second fraction replaces the first instead of adding to it.
  [
    `  e = V(e);
  let i = t / n,
    a = \`\${t}/\${n}\`;
  e.slashNumer !== null && (e = { ...e, slashNumer: null, pending: \`\` });
  let o = k(e);
  if (o !== null && e.slashNumer === null && e.pending !== \`\`) {
    let t = o + i;
    return { ...e, pending: Z(t), error: null };
  }
  return H(e, i, a);`,
    `  e = V(e);
  let i = t / n,
    a = \`\${t}/\${n}\`;
  if (e.frac && e.frac.kind === \`pending\`)
    return { ...e, pending: Z(Number(e.frac.base || 0) + i), error: null };
  if (e.frac && e.frac.kind === \`chunk\` && e.chunks.length > 0)
    return {
      ...e,
      chunks: [...e.chunks.slice(0, -1), { inches: i, text: a }],
      error: null,
    };
  e.slashNumer !== null && (e = { ...e, slashNumer: null, pending: \`\` });
  let o = k(e);
  if (o !== null && e.slashNumer === null && e.pending !== \`\`) {
    let t = o + i;
    return {
      ...e,
      pending: Z(t),
      frac: { kind: \`pending\`, base: e.pending },
      error: null,
    };
  }
  return { ...H(e, i, a), frac: { kind: \`chunk\` } };`,
  ],
  // Continuing from a result keeps its real unit.
  [
    `    let a = !i && e.resultUnitless,
      o = {
        value: e.resultIn,
        text: P(e.resultIn, a, n, r),
        isLength: !a,
        unitless: a,
      },`,
    `    let d = dimS(e),
      a = d === 0,
      o = {
        value: e.resultIn,
        text: P(e.resultIn, d, n, r),
        isLength: d === 1,
        unitless: a,
        dim: d,
      },`,
  ],
  // Repeat "=" keeps units right.
  [
    `    let r = U(e.resultIn, e.lastOp, e.lastRhs);
    if (typeof r == \`object\`) return { ...e, error: r.error };
    let i = e.resultUnitless,
      a = P(e.resultIn, i, t, n),
      o =
        e.lastOp === \`×\` || e.lastOp === \`÷\`
          ? F(e.lastRhs, !1, t, n)
          : Y(e.lastRhs, t, n),`,
    `    let r = U(e.resultIn, e.lastOp, e.lastRhs);
    if (typeof r == \`object\`) return { ...e, error: r.error };
    let rd =
        e.lastRhsDim ?? (e.lastOp === \`×\` || e.lastOp === \`÷\` ? 0 : 1),
      i = combineDim(e.lastOp, dimS(e), rd),
      a = P(e.resultIn, dimS(e), t, n),
      o = fmtVal(e.lastRhs, rd, t, n),`,
  ],
  [
    `        justEquals: !0,
        lastExpr: s,
        resultUnitless: i,
        pendingNegate: !1,
      },`,
    `        justEquals: !0,
        lastExpr: s,
        resultUnitless: i === 0,
        resultDim: i,
        pendingNegate: !1,
      },`,
  ],
  [
    `    let r = e.terms,
      i,
      a = e.ops[e.ops.length - 1];
    if (I(e)) {
      let o = K(e, a, t, n);
      ((r = [...r, o]), (i = o.value));
    } else {`,
    `    let r = e.terms,
      i,
      rd = 0,
      a = e.ops[e.ops.length - 1];
    if (I(e)) {
      let o = K(e, a, t, n);
      ((r = [...r, o]), (i = o.value), (rd = dimOf(o)));
    } else {`,
  ],
  [
    `    let { value: s, unitless: c } = o,`,
    `    let { value: s, dim: c } = o,`,
  ],
  [
    `        lastOp: a,
        lastRhs: i,
        lastExpr: l,
        resultUnitless: c,
        pendingNegate: !1,`,
    `        lastOp: a,
        lastRhs: i,
        lastRhsDim: rd,
        lastExpr: l,
        resultUnitless: c === 0,
        resultDim: c,
        pendingNegate: !1,`,
  ],
  [
    `      lastRhs: null,
      lastExpr: i,
      resultUnitless: !1,
      pendingNegate: !1,
    },
    i,
    r,
    !1,
  );`,
    `      lastRhs: null,
      lastExpr: i,
      resultUnitless: !1,
      resultDim: 1,
      pendingNegate: !1,
    },
    i,
    r,
    1,
  );`,
  ],
  // CLR after an error wipes the whole calculation (bug: stale "5 ÷" survived).
  [
    `function Q(e) {
  return I(e) || e.error || e.pendingNegate`,
    `function Q(e) {
  if (e.error)
    return {
      ...e,
      chunks: [],
      pending: \`\`,
      slashNumer: null,
      terms: [],
      ops: [],
      accIn: null,
      op: null,
      resultIn: 0,
      justEquals: !1,
      lastOp: null,
      lastRhs: null,
      lastRhsDim: null,
      lastExpr: \`\`,
      error: null,
      resultUnitless: !1,
      resultDim: 1,
      frac: null,
      pendingNegate: !1,
    };
  return I(e) || e.pendingNegate`,
  ],
  [
    `          lastExpr: \`\`,
          justEquals: !1,
          error: null,
          resultUnitless: !1,
          pendingNegate: !1,
        };
}`,
    `          lastExpr: \`\`,
          justEquals: !1,
          error: null,
          resultUnitless: !1,
          resultDim: 1,
          pendingNegate: !1,
        };
}`,
  ],
  // Unit tab change mid-entry drops fraction tracking.
  [
    `    return { ...e, conv: n };
  let i = z(e, t);
  return {
    ...e,
    chunks: [{ inches: i, text: f(i, n, r) }],`,
    `    return { ...e, conv: n, frac: null };
  let i = z(e, t);
  return {
    ...e,
    frac: null,
    chunks: [{ inches: i, text: f(i, n, r) }],`,
  ],
  // Recall: areas / plain numbers come back as numbers, not as lengths.
  [
    `function $(e, t, n, r = \`in-frac\`) {
  let i = e.pendingNegate ? -t : t,`,
    `function $(e, t, n, r = \`in-frac\`, dd = 1) {
  if (dd !== 1) {
    let v = e.pendingNegate ? -t : t;
    return {
      ...e,
      chunks: [],
      pending: Z(Number(v.toFixed(4))),
      slashNumer: null,
      justEquals: !1,
      lastExpr: \`\`,
      error: null,
      resultUnitless: !1,
      resultDim: 1,
      frac: null,
      pendingNegate: !1,
    };
  }
  let i = e.pendingNegate ? -t : t,`,
  ],
  [
    `    case \`recall\`:
      return $(e, t.inches, n, r);`,
    `    case \`recall\`:
      return $(e, t.inches, n, r, t.dim ?? 1);`,
  ],
  // Tape: Escape closes it; results show real units and ≈ when rounded.
  [
    `  onRecall: o,
}) {
  return e`,
    `  onRecall: o,
}) {
  (0, p.useEffect)(() => {
    if (!e) return;
    let h = (ev) => {
      ev.key === \`Escape\` && a();
    };
    return (
      window.addEventListener(\`keydown\`, h),
      () => window.removeEventListener(\`keydown\`, h)
    );
  }, [e, a]);
  return e`,
  ],
  [
    `                        onClick: () => o(e.resultIn),`,
    `                        onClick: () => o(e.resultIn, dimS(e)),`,
  ],
  [
    `                          children: e.resultUnitless
                            ? n(e.resultIn)
                            : f(e.resultIn, i, r),`,
    `                          children:
                            (dimS(e) === 1 && ae(i) && isRounded(e.resultIn, r)
                              ? \`≈ \`
                              : \`\`) + fmtVal(e.resultIn, dimS(e), r, i),`,
  ],
  [
    `            onRecall: (e) => {
              (b({ t: \`recall\`, inches: e }), g(!1));`,
    `            onRecall: (e, dd) => {
              (b({ t: \`recall\`, inches: e, dim: dd }), g(!1));`,
  ],
  // Readout: ≈ prefix when the fraction shown is rounded.
  [
    `  let x = ie(s, e, s.conv, n),`,
    `  let x = ie(s, e, s.conv, n),
    showingResult = s.justEquals && !I(s) && s.ops.length === 0,
    shownVal =
      s.terms.length > 0 || s.slashNumer !== null
        ? null
        : showingResult
          ? dimS(s) === 1
            ? s.resultIn
            : null
          : I(s)
            ? N(s, n)
            : null;
  shownVal !== null && ae(s.conv) && isRounded(shownVal, e) && (x = \`≈ \${x}\`);
  let topNote = s.error
      ? { text: s.error, cls: \`text-danger font-semibold\` }
      : s.conv !== n
        ? {
            text: \`Viewing \${UNIT_LABEL[s.conv] ?? s.conv} · any key returns to \${UNIT_LABEL[n] ?? n}\`,
            cls: \`text-fg font-semibold\`,
          }
        : showingResult && /[+−×÷]/.test(s.lastExpr)
          ? { text: \`\${s.lastExpr} =\`, cls: \`text-faint\` }
          : null,`,
  ],
  // Top row of the display: memory flag on the left, error / CONV / last problem on the right.
  [
    `            children: (0, m.jsx)(\`span\`, {
              className: \`text-sm text-faint\`,
              children: s.memoryIn === 0 ? \`\` : \`M\`,
            }),
          }),`,
    `            children: [
              (0, m.jsx)(\`span\`, {
                className: \`text-sm text-faint\`,
                children: s.memoryIn === 0 ? \`\` : \`M\`,
              }, \`m\`),
              topNote
                ? (0, m.jsx)(
                    \`span\`,
                    {
                      role: s.error ? \`alert\` : void 0,
                      className: l(\`truncate text-sm tabular\`, topNote.cls),
                      style: { marginLeft: \`auto\`, minWidth: 0, paddingLeft: \`0.5rem\` },
                      children: topNote.text,
                    },
                    \`note\`,
                  )
                : null,
            ],
          }),`,
  ],
  // The old error line under the readout shifted the keypad; it now lives in the top row.
  [
    `          s.error
            ? (0, m.jsx)(\`p\`, {
                className: \`mt-1 min-h-8 w-full text-right text-xs leading-snug tabular text-danger\`,
                children: s.error,
              })
            : null,`,
    ``,
  ],
  // Unit tabs outline the unit CONV is showing.
  [
    `            children: (0, m.jsx)(c, {
              value: n,`,
    `            children: (0, m.jsx)(c, {
              value: n,
              glance: s.conv,`,
  ],
]);
fs.writeFileSync(path.join(A, "_app-9eVDkXwE.js"), calc);

// ---------------------------------------------------------- shared components
let btn = fs.readFileSync(path.join(SRC, "button-vgWO5LKS.js"), "utf8");
btn = rep("button", btn, [
  [`function Kt({value:e,onChange:t}){`, `function Kt({value:e,onChange:t,glance:g}){`],
  [`let r=n.value===e;return(0,Gt.jsx)(\`button\`,{`, `let r=n.value===e,q=!r&&g!=null&&n.value===g;return(0,Gt.jsx)(\`button\`,{style:q?{boxShadow:\`inset 0 0 0 2px var(--color-accent)\`}:void 0,`],
]);
fs.writeFileSync(path.join(A, "button-vgWO5LKS.js"), btn);

// ------------------------------------------ app shell: menu + /jobs -> /settings
const jobsRe = /\/jobs(?!-)/g;
let idx = fs.readFileSync(path.join(SRC, "index-CGIrDAD4.js"), "utf8");
idx = rep("index", idx, [
  [`\`Settings\`]}),n?`, `\`Quick settings\`]}),n?`],
  [jobsRe, `/settings`],
]);

// ------------------------------------------------ host under a sub-path (BASE)
// GitHub Pages project sites live at https://<user>.github.io/<repo>/, so every
// root-absolute path in the build gets the BASE prefix and the router gets a basepath.
const BASE = (process.argv[4] ?? "/cutboss").replace(/\/$/, ""); // "" = site root
const files = `assets/|__grok/|calc-wood/|favicon\\.svg|icon-192\\.png|icon-512\\.png|manifest\\.webmanifest|sw\\.js`;
if (BASE) {
  idx = rep("index-base", idx, [
    [new RegExp("`/(" + files + ")", "g"), "`" + BASE + "/$1"],
    [`return\`/\`+e`, `return\`${BASE}/\`+e`],
    [`dl({routeTree:Bv,`, `dl({basepath:\`${BASE}\`,routeTree:Bv,`],
    // The client start-up resets basepath to the build-time value ("") — keep ours.
    [`e.update({basepath:\`\`,serializationAdapters:t})`, `e.update({basepath:\`${BASE}\`,serializationAdapters:t})`],
  ]);
}
fs.writeFileSync(path.join(A, "index-CGIrDAD4.js"), idx);

let css = fs.readFileSync(path.join(SRC, "styles-ChQ7onsz.css"), "utf8");
if (BASE) css = rep("css-base", css, [[new RegExp("url\\(/(" + files + ")", "g"), `url(${BASE}/$1`]]);
fs.writeFileSync(path.join(A, "styles-ChQ7onsz.css"), css);

for (const m of ["manifest.webmanifest", "__grok/manifest.webmanifest"]) {
  let j = fs.readFileSync(path.join(SRC, m.replace("/", "_")), "utf8");
  if (BASE) j = j.replace(/"(\/[^"]*)"/g, (all, p) => (p.startsWith("/onesixteenth") ? all : `"${BASE}${p === "/" ? "/" : p}"`));
  fs.writeFileSync(path.join(OUT, m), j);
}

const grokScript = /<script src="https:\/\/grok\.com\/grok-app-builder\/extensions\.js"[^>]*><\/script>/;
for (const [inName, outName] of [["index.html", "index.html"], ["jobs.html", "settings.html"]]) {
  let h = fs.readFileSync(path.join(SRC, inName), "latin1");
  h = rep(inName, h, [[grokScript, ``], [jobsRe, `/settings`]]);
  if (BASE) {
    h = rep(inName + "-base", h, [
      [new RegExp(`(["(])/(${files})`, "g"), `$1${BASE}/$2`],
      [/href="\/(settings)?"/g, `href="${BASE}/$1"`],
    ]);
  }
  fs.writeFileSync(path.join(OUT, outName), h, "latin1");
}

// Static-host extras: unknown paths show the calculator, old /jobs links redirect,
// and .nojekyll stops GitHub Pages from dropping files that start with "_".
fs.copyFileSync(path.join(OUT, "index.html"), path.join(OUT, "404.html"));
fs.writeFileSync(
  path.join(OUT, "jobs.html"),
  `<!DOCTYPE html><meta charset="utf-8"><title>OneSixteenth</title>` +
    `<meta http-equiv="refresh" content="0; url=${BASE}/settings">` +
    `<script>location.replace("${BASE}/settings"+location.hash)</script>` +
    `<a href="${BASE}/settings">Settings moved here</a>\n`,
);
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`patched ok (base: ${BASE || "/"})`);
