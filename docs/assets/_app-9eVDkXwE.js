import { n as e } from "./rolldown-runtime-CbXtAM7H.js";
import {
  a as t,
  d as n,
  f as r,
  h as i,
  i as a,
  l as o,
  m as s,
  n as c,
  p as l,
  r as u,
  t as d,
  u as f,
} from "./button-vgWO5LKS.js";
var p = e(i(), 1),
  m = s(),
  h = 25.4;
function g(e, t) {
  return Number.isFinite(e)
    ? t === `mm`
      ? e / h
      : t === `decimal-ft`
        ? e * 12
        : e
    : 0;
}
function ee({
  open: e,
  tape: t,
  precision: r,
  conv: i,
  onClose: a,
  onRecall: o,
}) {
  (0, p.useEffect)(() => {
    if (!e) return;
    let h = (ev) => {
      ev.key === `Escape` && a();
    };
    return (
      window.addEventListener(`keydown`, h),
      () => window.removeEventListener(`keydown`, h)
    );
  }, [e, a]);
  return e
    ? (0, m.jsxs)(`div`, {
        className: `cb-calc-overlay absolute inset-0 z-20 flex flex-col rounded-lg px-2 pt-2`,
        children: [
          (0, m.jsxs)(`div`, {
            className: `flex items-center justify-between gap-3 pb-2`,
            children: [
              (0, m.jsx)(`h2`, {
                className: `text-lg font-semibold`,
                children: `Tape`,
              }),
              (0, m.jsx)(d, {
                type: `button`,
                variant: `secondary`,
                onClick: a,
                children: `Close`,
              }),
            ],
          }),
          t.length === 0
            ? (0, m.jsx)(`p`, {
                className: `mt-4 text-base text-muted`,
                children: `Equals writes here. Tap a line to pull it back.`,
              })
            : (0, m.jsx)(`ul`, {
                className: `min-h-0 flex-1 overflow-y-auto pb-2`,
                children: t.map((e) =>
                  (0, m.jsx)(
                    `li`,
                    {
                      className: `border-b border-border`,
                      children: (0, m.jsxs)(`button`, {
                        type: `button`,
                        onClick: () => o(e.resultIn, dimS(e)),
                        className: `flex min-h-14 w-full flex-col items-stretch py-2 text-left`,
                        children: [
                          (0, m.jsx)(`span`, {
                            className: `text-sm text-muted`,
                            children: e.expr,
                          }),
                          (0, m.jsx)(`span`, {
                            className: `font-display text-2xl font-semibold tabular`,
                            children:
                            (dimS(e) === 1 && ae(i) && isRounded(e.resultIn, r)
                              ? `≈ `
                              : ``) + fmtVal(e.resultIn, dimS(e), r, i),
                          }),
                        ],
                      }),
                    },
                    e.id,
                  ),
                ),
              }),
        ],
      })
    : null;
}
function _({ num: e, den: t, className: n }) {
  let r = Math.abs(Math.round(e)),
    i = Math.abs(Math.round(t));
  return (0, m.jsxs)(`span`, {
    className: l(`cb-frac`, n),
    "aria-label": `${r} over ${i}`,
    children: [
      (0, m.jsx)(`span`, { className: `cb-frac__num`, children: r }),
      (0, m.jsx)(`span`, { className: `cb-frac__bar`, "aria-hidden": `true` }),
      (0, m.jsx)(`span`, { className: `cb-frac__den`, children: i }),
    ],
  });
}
var v = {
    "¼": [1, 4],
    "½": [1, 2],
    "¾": [3, 4],
    "⅛": [1, 8],
    "⅜": [3, 8],
    "⅝": [5, 8],
    "⅞": [7, 8],
  },
  y = `⁰¹²³⁴⁵⁶⁷⁸⁹`,
  b = `₀₁₂₃₄₅₆₇₈₉`,
  x = new Set(y),
  S = new Set(b);
function C(e) {
  return Number(
    [...e]
      .map((e) => {
        let t = y.indexOf(e);
        return t >= 0 ? String(t) : e;
      })
      .join(``),
  );
}
function w(e) {
  return Number(
    [...e]
      .map((e) => {
        let t = b.indexOf(e);
        return t >= 0 ? String(t) : e;
      })
      .join(``),
  );
}
function te({ text: e }) {
  let t = [],
    n = 0,
    r = 0;
  for (; n < e.length;) {
    let i = e[n];
    if (v[i]) {
      let [e, a] = v[i];
      (t.push((0, m.jsx)(_, { num: e, den: a }, r++)), (n += 1));
      continue;
    }
    if (x.has(i)) {
      let i = n;
      for (; i < e.length && x.has(e[i]);) i += 1;
      if (e[i] === `⁄`) {
        let a = i + 1;
        for (; a < e.length && S.has(e[a]);) a += 1;
        if (a > i + 1) {
          let o = C(e.slice(n, i)),
            s = w(e.slice(i + 1, a));
          if (Number.isFinite(o) && Number.isFinite(s) && s > 0) {
            (t.push((0, m.jsx)(_, { num: o, den: s }, r++)), (n = a));
            continue;
          }
        }
      }
    }
    if (i >= `0` && i <= `9`) {
      let i = e.slice(n).match(/^(\d+)\s*[\/⁄]\s*(\d+)/);
      if (i && (n > 0 ? e[n - 1] : ``) !== `.`) {
        let e = Number(i[1]),
          a = Number(i[2]);
        if (a > 0) {
          (t.push((0, m.jsx)(_, { num: e, den: a }, r++)), (n += i[0].length));
          continue;
        }
      }
    }
    let a = n + 1;
    for (; a < e.length;) {
      let t = e[a];
      if (v[t] || x.has(t)) break;
      if (t >= `0` && t <= `9`) {
        let t = e.slice(a);
        if (/^\d+\s*[\/⁄]\s*\d+/.test(t)) break;
      }
      a += 1;
    }
    let o = e.slice(n, a),
      s = a < e.length ? e[a] : ``;
    (s &&
      (v[s] || x.has(s) || (s >= `0` && s <= `9`)) &&
      (o = o.replace(/[-\s\u00a0]+$/u, ``)),
      o.length && t.push((0, m.jsx)(`span`, { children: o }, r++)),
      (n = a));
  }
  return (0, m.jsx)(`span`, {
    className: `cb-readout-line inline-flex max-w-full items-center justify-end gap-0`,
    children: t,
  });
}
var T = 30;
function E(e) {
  return e === `in-frac` || e === `ft-in-frac`;
}
function D(e) {
  return {
    chunks: [],
    pending: ``,
    slashNumer: null,
    terms: [],
    ops: [],
    accIn: null,
    op: null,
    resultIn: 0,
    justEquals: !1,
    lastOp: null,
    lastRhs: null,
    memoryIn: 0,
    conv: `in-frac`,
    tape: [],
    lastExpr: ``,
    error: null,
    resultUnitless: !1,
    resultDim: 1,
    lastRhsDim: null,
    frac: null,
    pendingNegate: !1,
    ...e,
  };
}
function O() {
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
function k(e) {
  if (e.slashNumer !== null) {
    let t = Number(e.pending);
    if (!t) return null;
    let n = Number(e.slashNumer) / t;
    return Number.isFinite(n) ? n : null;
  }
  if (e.pending === `` || e.pending === `.`) return null;
  let t = Number(e.pending);
  return Number.isFinite(t) ? t : null;
}
function A(e) {
  return e.chunks.reduce((e, t) => e + t.inches, 0);
}
function j(e, t) {
  let n = k(e);
  return n === null ? 0 : e.slashNumer === null ? g(n, t) : n;
}
function dimOf(e) {
  return typeof e.dim === `number` ? e.dim : e.unitless ? 0 : e.isLength ? 1 : 0;
}
function dimS(e) {
  return typeof e.resultDim === `number` ? e.resultDim : e.resultUnitless ? 0 : 1;
}
function combineDim(op, a, b) {
  return op === `×` ? a + b : op === `÷` ? a - b : a || b;
}
function fmtVal(v, d, prec, unit) {
  if (d === 1) return f(v, unit, prec);
  if (d !== 2 && d !== 3) return n(v);
  let neg = v < 0 ? `−` : ``,
    x = Math.abs(v);
  if (unit === `mm`) {
    let mm = x * Math.pow(25.4, d);
    return d === 2
      ? mm >= 1e5
        ? `${neg}${n(mm / 1e6, 4)} m²`
        : `${neg}${n(mm, 1)} mm²`
      : mm >= 1e6
        ? `${neg}${n(mm / 1e9, 4)} m³`
        : `${neg}${n(mm / 1e3, 2)} cm³`;
  }
  let ft = unit === `ft-in-frac` || unit === `decimal-ft`;
  return `${neg}${n(ft ? x / Math.pow(12, d) : x, 3)} ${d === 2 ? (ft ? `sq ft` : `sq in`) : ft ? `cu ft` : `cu in`}`;
}
function isRounded(v, prec) {
  let s = v * prec;
  return Math.abs(s - Math.round(s)) > 1e-6;
}
var UNIT_LABEL = {
  "in-frac": `IN`,
  "ft-in-frac": `FT-IN`,
  "decimal-in": `IN DEC`,
  "decimal-ft": `FT DEC`,
  mm: `MM`,
};
function M(e, t) {
  return t === `mm` ? e * 25.4 : t === `decimal-ft` ? e / 12 : e;
}
function N(e, t = `in-frac`) {
  return A(e) + j(e, t);
}
function ne(e, t) {
  return e.chunks.length === 0 ? (k(e) ?? 0) : N(e, t);
}
function re(e) {
  return e.chunks.length > 0;
}
function P(e, t, r, i) {
  return typeof t === `number` ? fmtVal(e, t, r, i) : t ? n(e) : f(e, i, r);
}
function F(e, t, r, i) {
  return t ? f(e, i, r) : n(e);
}
function I(e) {
  return e.chunks.length > 0 || e.pending !== `` || e.slashNumer !== null;
}
function L(e) {
  let t = e.chunks.map((e) => e.text);
  return (
    e.slashNumer === null
      ? e.pending !== `` && t.push(e.pending)
      : t.push(`${e.slashNumer}/${e.pending}`),
    t.join(` `)
  );
}
function ie(e, t = 16, r = `in-frac`, i = r) {
  if (e.justEquals && !I(e) && e.ops.length === 0)
    return P(e.resultIn, dimS(e), t, r);
  if (e.terms.length > 0) {
    let a = [];
    for (let t = 0; t < e.terms.length; t++)
      (a.push(e.terms[t].text), t < e.ops.length && a.push(e.ops[t]));
    if (I(e)) {
      if (e.pendingNegate) {
        if (
          W(
            e.ops.length === e.terms.length && e.ops.length > 0
              ? e.ops[e.ops.length - 1]
              : null,
          ) &&
          e.chunks.length === 0 &&
          e.slashNumer === null
        ) {
          let t = k(e) ?? 0;
          a.push(n(-t));
        } else a.push(f(-N(e, i), r, t));
      } else a.push(R(e, t, r, i));
    } else e.pendingNegate && a.push(`−`);
    return a.join(` `);
  }
  return e.pendingNegate
    ? I(e)
      ? `− ${R(e, t, r, i)}`
      : `−`
    : I(e)
      ? R(e, t, r, i)
      : P(e.resultIn, dimS(e), t, r);
}
function ae(e) {
  return e === `in-frac` || e === `ft-in-frac`;
}
function R(e, t, n, r) {
  return W(e.op) && e.chunks.length === 0 && e.slashNumer === null
    ? L(e)
    : n === `ft-in-frac`
      ? oe(e, t)
      : ae(n)
        ? f(N(e, r), n, t)
        : I(e) && e.chunks.length === 0
          ? L(e)
          : f(N(e, r), n, t);
}
function oe(e, t) {
  if (e.chunks.length === 0)
    return e.slashNumer === null && e.pending.includes(`.`)
      ? f(k(e) ?? 0, `ft-in-frac`, t)
      : L(e);
  let n = f(A(e), `ft-in-frac`, t);
  if (e.slashNumer !== null)
    return `${n} ${e.pending === `` ? `${e.slashNumer}/` : `${e.slashNumer}/${e.pending}`}`;
  if (e.pending === ``) return n;
  if (e.pending.includes(`.`)) return f(A(e) + (k(e) ?? 0), `ft-in-frac`, t);
  let r = A(e) / 12;
  return Number.isInteger(r) && A(e) !== 0
    ? `${r < 0 ? `−` : ``}${Math.abs(r)}' ${e.pending}`
    : `${n} ${e.pending}`;
}
function se(e, t, n, r) {
  if (t === n) return e;
  if (!I(e) || (W(e.op) && e.chunks.length === 0 && e.slashNumer === null))
    return { ...e, conv: n, frac: null };
  let i = z(e, t);
  return {
    ...e,
    frac: null,
    chunks: [{ inches: i, text: f(i, n, r) }],
    pending: ``,
    slashNumer: null,
    conv: n,
  };
}
function ce(e, t) {
  return I(e) ? N(e, t) : e.accIn !== null && e.op ? e.accIn : e.resultIn;
}
function z(e, t = `in-frac`) {
  return ce(e, t);
}
function B(e, t, n, r = !1) {
  let d = typeof r === `number` ? r : r ? 0 : 1,
    i = { id: O(), expr: t, resultIn: n, resultUnitless: d === 0, resultDim: d };
  return { ...e, tape: [i, ...e.tape].slice(0, T) };
}
function V(e) {
  return e.justEquals
    ? {
        ...e,
        chunks: [],
        pending: ``,
        slashNumer: null,
        terms: [],
        ops: [],
        accIn: null,
        op: null,
        justEquals: !1,
        lastOp: null,
        lastRhs: null,
        lastExpr: ``,
        error: null,
        resultUnitless: !1,
        resultDim: 1,
        frac: null,
        pendingNegate: !1,
      }
    : { ...e, error: null };
}
function H(e, t, n) {
  return {
    ...e,
    chunks: [...e.chunks, { inches: t, text: n }],
    pending: ``,
    slashNumer: null,
    error: null,
  };
}
function U(e, t, n) {
  return t === `+`
    ? e + n
    : t === `−`
      ? e - n
      : t === `×`
        ? e * n
        : n === 0
          ? { error: `Can't divide by zero. Press CLR to start over.` }
          : e / n;
}
function W(e) {
  return e === `×` || e === `÷`;
}
function le(e, t) {
  if (e.length === 0) return { value: 0, dim: 1 };
  if (t.length !== e.length - 1) return { error: `Incomplete expression.` };
  let n = e.map((e) => ({ value: e.value, dim: dimOf(e) })),
    r = [...t],
    i = 0;
  for (; i < r.length;) {
    let e = r[i];
    if (e === `×` || e === `÷`) {
      let t = n[i],
        a = n[i + 1],
        o = U(t.value, e, a.value);
      if (typeof o == `object`) return o;
      (n.splice(i, 2, { value: o, dim: combineDim(e, t.dim, a.dim) }),
        r.splice(i, 1));
    } else i++;
  }
  for (i = 0; i < r.length;) {
    let e = r[i],
      t = n[i],
      a = n[i + 1],
      o = U(t.value, e, a.value);
    if (typeof o == `object`) return o;
    (n.splice(i, 2, { value: o, dim: combineDim(e, t.dim, a.dim) }),
      r.splice(i, 1));
  }
  let a = n[0];
  return { value: a.value, dim: a.dim };
}
function G(e, t) {
  let n = [];
  for (let r = 0; r < e.length; r++)
    (n.push(e[r].text), r < t.length && n.push(t[r]));
  return n.join(` `);
}
function K(e, t, r, i) {
  let a = W(t),
    o = re(e),
    s = a ? ne(e, i) : N(e, i);
  e.pendingNegate && (s = -s);
  let c = a && !o ? (e.pendingNegate ? n(s) : L(e) || n(s)) : f(s, i, r);
  return { value: s, text: c, isLength: !a || o, unitless: !1, dim: !a || o ? 1 : 0 };
}
function q(e, t) {
  return {
    accIn: e.length ? e[e.length - 1].value : null,
    op: t.length ? t[t.length - 1] : null,
  };
}
function J(e) {
  if (e.slashNumer === null) return e;
  let t = k(e);
  return t === null
    ? { ...e, pending: e.slashNumer, slashNumer: null }
    : H(e, t, `${e.slashNumer}/${e.pending}`);
}
function Y(e, t, n) {
  return f(e, n, t);
}
function ue(e, t, n = 16, r = `in-frac`) {
  let pf = e.frac && e.frac.kind === `pending`;
  if (pf && (t.t === `digit` || t.t === `dot`)) return e;
  if (pf && t.t === `back`)
    return { ...e, pending: e.frac.base, frac: null, error: null, justEquals: !1 };
  let res = ue0(e, t, n, r);
  return res && res.frac && t.t !== `frac` && t.t !== `conv` && t.t !== `mplus`
    ? { ...res, frac: null }
    : res;
}
function ue0(e, t, n = 16, r = `in-frac`) {
  switch (t.t) {
    case `digit`:
      return de(e, t.d);
    case `dot`:
      return fe(e);
    case `ft`:
      return X(e, `FT`, 12, r);
    case `in`:
      return X(e, `IN`, 1, r);
    case `slash`:
      return pe(e, r);
    case `frac`:
      return me(e, t.num, t.den, r);
    case `op`:
      return he(e, t.op, n, r);
    case `eq`:
      return ge(e, n, r);
    case `back`:
      return _e(e);
    case `clr`:
      return Q(e);
    case `conv`:
      return ve(e);
    case `mplus`:
      return ye(e, r);
    case `mr`:
      return be(e, n, r);
    case `mc`:
      return { ...e, memoryIn: 0, error: null };
    case `recall`:
      return $(e, t.inches, n, r, t.dim ?? 1);
  }
}
function de(e, t) {
  if (((e = V(e)), e.slashNumer !== null)) {
    if (e.pending.length >= 3) return e;
    let n = e.pending === `0` ? t : e.pending + t;
    return { ...e, pending: n, error: null };
  }
  return e.pending.replace(`.`, ``).length >= 8
    ? e
    : e.pending === `0` && t !== `0`
      ? { ...e, pending: t, error: null }
      : e.pending === `0` && t === `0`
        ? e
        : { ...e, pending: e.pending + t, error: null };
}
function fe(e) {
  return (
    (e = V(e)),
    e.slashNumer !== null || e.pending.includes(`.`)
      ? e
      : {
          ...e,
          pending: e.pending === `` ? `0.` : e.pending + `.`,
          error: null,
        }
  );
}
function X(e, t, n, r) {
  if (!E(r)) return e;
  e = V(e);
  let i = k(e);
  if (i === null) return e;
  let a = `${Z(i)} ${t}`;
  return H(e, i * n, a);
}
function Z(e) {
  return String(Number.isInteger(e) ? e : Number(e.toFixed(6)));
}
function pe(e, t) {
  return !E(t) ||
    ((e = V(e)), e.slashNumer !== null) ||
    e.pending === `` ||
    e.pending === `.`
    ? e
    : { ...e, slashNumer: e.pending, pending: ``, error: null };
}
function me(e, t, n, r) {
  if (!E(r)) return e;
  e = V(e);
  let i = t / n,
    a = `${t}/${n}`;
  if (e.frac && e.frac.kind === `pending`)
    return { ...e, pending: Z(Number(e.frac.base || 0) + i), error: null };
  if (e.frac && e.frac.kind === `chunk` && e.chunks.length > 0)
    return {
      ...e,
      chunks: [...e.chunks.slice(0, -1), { inches: i, text: a }],
      error: null,
    };
  e.slashNumer !== null && (e = { ...e, slashNumer: null, pending: `` });
  let o = k(e);
  if (o !== null && e.slashNumer === null && e.pending !== ``) {
    let t = o + i;
    return {
      ...e,
      pending: Z(t),
      frac: { kind: `pending`, base: e.pending },
      error: null,
    };
  }
  return { ...H(e, i, a), frac: { kind: `chunk` } };
}
function he(e, t, n, r) {
  e = { ...e, error: null };
  let i = t !== `÷`;
  if (e.justEquals) {
    let d = dimS(e),
      a = d === 0,
      o = {
        value: e.resultIn,
        text: P(e.resultIn, d, n, r),
        isLength: d === 1,
        unitless: a,
        dim: d,
      },
      s = [o],
      c = [t];
    return {
      ...e,
      terms: s,
      ops: c,
      ...q(s, c),
      chunks: [],
      pending: ``,
      slashNumer: null,
      justEquals: !1,
      lastOp: null,
      lastRhs: null,
      lastExpr: o.text,
      resultUnitless: a,
      pendingNegate: !1,
    };
  }
  if (!I(e) && e.terms.length > 0 && e.ops.length === e.terms.length) {
    if (t === `−`)
      return {
        ...e,
        pendingNegate: !e.pendingNegate,
        resultUnitless: !i && e.resultUnitless,
      };
    if (t === `+` && e.pendingNegate)
      return {
        ...e,
        pendingNegate: !1,
        resultUnitless: !i && e.resultUnitless,
      };
    let n = [...e.ops.slice(0, -1), t];
    return {
      ...e,
      ops: n,
      ...q(e.terms, n),
      pendingNegate: !1,
      resultUnitless: !i && e.resultUnitless,
    };
  }
  if (((e = J(e)), !I(e) && e.terms.length === 0))
    return t === `−`
      ? { ...e, pendingNegate: !e.pendingNegate, resultUnitless: !1 }
      : t === `+` && e.pendingNegate
        ? { ...e, pendingNegate: !1 }
        : e;
  if (!I(e)) return e;
  let a =
      e.ops.length === e.terms.length && e.ops.length > 0
        ? e.ops[e.ops.length - 1]
        : null,
    o = K(e, a, n, r),
    s = [...e.terms, o],
    c = [...e.ops, t];
  return {
    ...e,
    terms: s,
    ops: c,
    ...q(s, c),
    resultIn: o.value,
    chunks: [],
    pending: ``,
    slashNumer: null,
    lastExpr: G(s, c.slice(0, -1)),
    resultUnitless: !1,
    pendingNegate: !1,
  };
}
function ge(e, t, n) {
  if (
    ((e = { ...e, error: null }),
    (e = J(e)),
    e.justEquals && e.lastOp !== null && e.lastRhs !== null)
  ) {
    let r = U(e.resultIn, e.lastOp, e.lastRhs);
    if (typeof r == `object`) return { ...e, error: r.error };
    let rd =
        e.lastRhsDim ?? (e.lastOp === `×` || e.lastOp === `÷` ? 0 : 1),
      i = combineDim(e.lastOp, dimS(e), rd),
      a = P(e.resultIn, dimS(e), t, n),
      o = fmtVal(e.lastRhs, rd, t, n),
      s = `${a} ${e.lastOp} ${o}`,
      c = P(r, i, t, n);
    return B(
      {
        ...e,
        resultIn: r,
        terms: [],
        ops: [],
        accIn: null,
        op: null,
        chunks: [],
        pending: ``,
        slashNumer: null,
        justEquals: !0,
        lastExpr: s,
        resultUnitless: i === 0,
        resultDim: i,
        pendingNegate: !1,
      },
      `${s}  =  ${c}`,
      r,
      i,
    );
  }
  if (e.ops.length > 0 && e.terms.length === e.ops.length) {
    let r = e.terms,
      i,
      rd = 0,
      a = e.ops[e.ops.length - 1];
    if (I(e)) {
      let o = K(e, a, t, n);
      ((r = [...r, o]), (i = o.value), (rd = dimOf(o)));
    } else {
      let e = r[r.length - 1],
        o = W(a) ? M(e.value, n) : e.value,
        s = W(a) ? F(o, !1, t, n) : Y(o, t, n);
      ((r = [...r, { value: o, text: s, isLength: !1, unitless: !1 }]),
        (i = o));
    }
    let o = le(r, e.ops);
    if (`error` in o) return { ...e, error: o.error };
    let { value: s, dim: c } = o,
      l = G(r, e.ops),
      u = P(s, c, t, n);
    return B(
      {
        ...e,
        resultIn: s,
        terms: [],
        ops: [],
        accIn: null,
        op: null,
        chunks: [],
        pending: ``,
        slashNumer: null,
        justEquals: !0,
        lastOp: a,
        lastRhs: i,
        lastRhsDim: rd,
        lastExpr: l,
        resultUnitless: c === 0,
        resultDim: c,
        pendingNegate: !1,
      },
      `${l}  =  ${u}`,
      s,
      c,
    );
  }
  let r = I(e) ? N(e, n) : e.resultIn;
  e.pendingNegate && I(e) && (r = -r);
  let i = I(e)
    ? e.pendingNegate
      ? Y(r, t, n)
      : L(e) || Y(r, t, n)
    : Y(r, t, n);
  return B(
    {
      ...e,
      resultIn: r,
      terms: [],
      ops: [],
      accIn: null,
      op: null,
      chunks: [],
      pending: ``,
      slashNumer: null,
      justEquals: !0,
      lastOp: null,
      lastRhs: null,
      lastExpr: i,
      resultUnitless: !1,
      resultDim: 1,
      pendingNegate: !1,
    },
    i,
    r,
    1,
  );
}
function _e(e) {
  return (
    (e = { ...e, error: null, justEquals: !1 }),
    e.slashNumer === null
      ? e.pending.length > 0
        ? { ...e, pending: e.pending.slice(0, -1) }
        : e.chunks.length > 0
          ? { ...e, chunks: e.chunks.slice(0, -1) }
          : e
      : e.pending.length > 0
        ? { ...e, pending: e.pending.slice(0, -1) }
        : { ...e, pending: e.slashNumer, slashNumer: null }
  );
}
function Q(e) {
  if (e.error)
    return {
      ...e,
      chunks: [],
      pending: ``,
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
      lastExpr: ``,
      error: null,
      resultUnitless: !1,
      resultDim: 1,
      frac: null,
      pendingNegate: !1,
    };
  return I(e) || e.pendingNegate
    ? {
        ...e,
        chunks: [],
        pending: ``,
        slashNumer: null,
        error: null,
        justEquals: !1,
        pendingNegate: !1,
      }
    : e.ops.length > 0 || e.terms.length > 0 || e.op || e.accIn !== null
      ? {
          ...e,
          terms: [],
          ops: [],
          op: null,
          accIn: null,
          lastOp: null,
          lastRhs: null,
          lastExpr: ``,
          error: null,
          resultUnitless: !1,
          pendingNegate: !1,
        }
      : {
          ...e,
          resultIn: 0,
          terms: [],
          ops: [],
          lastOp: null,
          lastRhs: null,
          lastExpr: ``,
          justEquals: !1,
          error: null,
          resultUnitless: !1,
          resultDim: 1,
          pendingNegate: !1,
        };
}
function ve(e) {
  let t = o.indexOf(e.conv),
    n = o[(t + 1) % o.length];
  return { ...e, conv: n, error: null };
}
function ye(e, t) {
  let n = z(e, t);
  return { ...e, memoryIn: e.memoryIn + n, error: null };
}
function be(e, t = 16, n = `in-frac`) {
  return $(e, e.memoryIn, t, n);
}
function $(e, t, n, r = `in-frac`, dd = 1) {
  if (dd !== 1) {
    let v = e.pendingNegate ? -t : t;
    return {
      ...e,
      chunks: [],
      pending: Z(Number(v.toFixed(4))),
      slashNumer: null,
      justEquals: !1,
      lastExpr: ``,
      error: null,
      resultUnitless: !1,
      resultDim: 1,
      frac: null,
      pendingNegate: !1,
    };
  }
  let i = e.pendingNegate ? -t : t,
    a = f(i, r, n);
  return {
    ...e,
    chunks: [{ inches: i, text: a }],
    pending: ``,
    slashNumer: null,
    justEquals: !1,
    lastExpr: ``,
    error: null,
    resultUnitless: !1,
    pendingNegate: !1,
  };
}
var xe = [
  { num: 1, den: 16 },
  { num: 1, den: 8 },
  { num: 3, den: 16 },
  { num: 1, den: 4 },
  { num: 5, den: 16 },
  { num: 3, den: 8 },
  { num: 7, den: 16 },
  { num: 1, den: 2 },
  { num: 9, den: 16 },
  { num: 5, den: 8 },
  { num: 11, den: 16 },
  { num: 3, den: 4 },
  { num: 13, den: 16 },
  { num: 7, den: 8 },
  { num: 15, den: 16 },
];
function Se({ precision: e, unit: n, onUnitChange: i }) {
  let o = t((e) => e.hydrated),
    [s, f] = (0, p.useState)(() => D({ conv: r(n) })),
    [h, g] = (0, p.useState)(!1),
    v = (0, p.useRef)(!1);
  (0, p.useEffect)(() => {
    if (!o || v.current) return;
    v.current = !0;
    let { calcMemoryIn: e, calcTape: i } = t.getState();
    f((t) => ({ ...t, memoryIn: e, tape: i, conv: r(n) }));
  }, [o, n]);
  let y = (0, p.useRef)(n);
  ((0, p.useEffect)(() => {
    let t = y.current;
    ((y.current = n), t !== n && f((r) => se(r, t, n, e)));
  }, [n, e]),
    (0, p.useEffect)(() => {
      v.current &&
        (t.getState().setCalcMemory(s.memoryIn),
        t.getState().setCalcTape(s.tape));
    }, [s.memoryIn, s.tape]));
  function b(t) {
    let r = null;
    (f((i) => {
      let a = ue(i, t, e, n),
        o = t.t === `conv` ? a : { ...a, conv: n };
      return ((r = o.error), o);
    }),
      t.t === `eq` || t.t === `clr` || r ? a() : u());
  }
  let x = ie(s, e, s.conv, n),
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
  shownVal !== null && ae(s.conv) && isRounded(shownVal, e) && (x = `≈ ${x}`);
  let topNote = s.error
      ? { text: s.error, cls: `text-danger font-semibold` }
      : s.conv !== n
        ? {
            text: `Viewing ${UNIT_LABEL[s.conv] ?? s.conv} · any key returns to ${UNIT_LABEL[n] ?? n}`,
            cls: `text-fg font-semibold`,
          }
        : showingResult && /[+−×÷]/.test(s.lastExpr)
          ? { text: `${s.lastExpr} =`, cls: `text-faint` }
          : null,
    S = n === `in-frac` || n === `ft-in-frac`,
    C = [
      { label: `TAPE`, key: `tape`, variant: `secondary`, size: `keypadSm` },
      {
        label: `CONV`,
        key: { t: `conv` },
        variant: `secondary`,
        size: `keypadSm`,
      },
      {
        label: `M+`,
        key: { t: `mplus` },
        variant: `secondary`,
        size: `keypadSm`,
      },
      {
        label: `MR`,
        key: { t: `mr` },
        variant: s.memoryIn === 0 ? `secondary` : `keypadAccent`,
        size: `keypadSm`,
      },
      { label: `MC`, key: { t: `mc` }, variant: `secondary`, size: `keypadSm` },
    ],
    w = [
      {
        label: `BACK`,
        key: { t: `back` },
        variant: `secondary`,
        size: `keypadSm`,
        span: 2,
      },
      {
        label: `CLR`,
        key: { t: `clr` },
        variant: `secondary`,
        size: `keypadSm`,
        wood: `maple`,
        span: 2,
      },
    ],
    T = [
      { label: `7`, key: { t: `digit`, d: `7` } },
      { label: `8`, key: { t: `digit`, d: `8` } },
      { label: `9`, key: { t: `digit`, d: `9` } },
      { label: `÷`, key: { t: `op`, op: `÷` }, variant: `secondary` },
      { label: `4`, key: { t: `digit`, d: `4` } },
      { label: `5`, key: { t: `digit`, d: `5` } },
      { label: `6`, key: { t: `digit`, d: `6` } },
      { label: `×`, key: { t: `op`, op: `×` }, variant: `secondary` },
      { label: `1`, key: { t: `digit`, d: `1` } },
      { label: `2`, key: { t: `digit`, d: `2` } },
      { label: `3`, key: { t: `digit`, d: `3` } },
      { label: `−`, key: { t: `op`, op: `−` }, variant: `secondary` },
      { label: `0`, key: { t: `digit`, d: `0` } },
      { label: `.`, key: { t: `dot` } },
      { label: `=`, key: { t: `eq` }, variant: `keypadAccent` },
      { label: `+`, key: { t: `op`, op: `+` }, variant: `secondary` },
    ];
  S &&
    T.push(
      { label: `FT`, key: { t: `ft` }, variant: `keypadAccent`, span: 2 },
      { label: `IN`, key: { t: `in` }, variant: `keypadAccent`, span: 2 },
    );
  function E(e) {
    if (e.key === `tape`) {
      (u(), g(!0));
      return;
    }
    b(e.key);
  }
  function O(e) {
    if (e.wood === `maple`) return `cb-calc-key-clr`;
    let t = e.variant ?? `keypad`;
    return t === `keypadAccent` || t === "default"
      ? `cb-calc-key-accent`
      : t === `secondary`
        ? `cb-calc-key-fn`
        : `cb-calc-key`;
  }
  function k(e) {
    let t = e.variant ?? `keypad`;
    return (0, m.jsx)(
      d,
      {
        type: `button`,
        size: e.size ?? `keypad`,
        variant: t === "default" ? `keypadAccent` : t,
        "aria-label": e.aria ?? e.label,
        onClick: () => E(e),
        className: l(`w-full`, O(e), e.span === 2 && `col-span-2`),
        children: e.label,
      },
      e.label,
    );
  }
  return (0, m.jsxs)(`div`, {
    className: `cb-calc relative flex min-h-0 flex-1 flex-col px-2.5 pb-2.5 pt-2`,
    children: [
      (0, m.jsxs)(`div`, {
        className: `cb-calc-display flex flex-col items-end px-3 pb-3 pt-3`,
        children: [
          (0, m.jsx)(`p`, {
            className: `flex min-h-5 w-full items-center justify-start`,
            children: [
              (0, m.jsx)(`span`, {
                className: `text-sm text-faint`,
                children: s.memoryIn === 0 ? `` : `M`,
              }, `m`),
              topNote
                ? (0, m.jsx)(
                    `span`,
                    {
                      role: s.error ? `alert` : void 0,
                      className: l(`truncate text-sm tabular`, topNote.cls),
                      style: { marginLeft: `auto`, minWidth: 0, paddingLeft: `0.5rem` },
                      children: topNote.text,
                    },
                    `note`,
                  )
                : null,
            ],
          }),
          (0, m.jsx)(`div`, {
            className: `cb-calc-readout-x`,
            children: (0, m.jsx)(`p`, {
              className: l(
                `cb-calc-readout w-full text-right font-display tabular`,
                x.length > 12 && `cb-calc-readout--md`,
                x.length > 20 && `cb-calc-readout--sm`,
                x.length > 28 && `cb-calc-readout--xs`,
              ),
              children: (0, m.jsx)(te, { text: x }),
            }),
          }),
          
          (0, m.jsx)(`div`, {
            className: `mt-2 w-full`,
            children: (0, m.jsx)(c, {
              value: n,
              glance: s.conv,
              onChange: (e) => {
                i(e);
              },
            }),
          }),
        ],
      }),
      (0, m.jsxs)(`div`, {
        className: `relative mt-2 flex min-h-0 flex-1 flex-col gap-1.5 pb-0.5`,
        children: [
          (0, m.jsx)(`div`, {
            className: `grid min-h-9 flex-[11] grid-cols-5 grid-rows-1 gap-1.5`,
            children: C.map(k),
          }),
          (0, m.jsx)(`div`, {
            className: `grid min-h-9 flex-[11] grid-cols-4 grid-rows-1 gap-1.5`,
            children: w.map(k),
          }),
          S
            ? (0, m.jsxs)(`div`, {
                className: `grid min-h-0 flex-[36] grid-cols-4 grid-rows-4 gap-1.5`,
                children: [
                  xe.map((e) =>
                    (0, m.jsx)(
                      d,
                      {
                        type: `button`,
                        size: `keypadSm`,
                        variant: `keypad`,
                        "aria-label": `${e.num} over ${e.den}`,
                        onClick: () => b({ t: `frac`, num: e.num, den: e.den }),
                        className: `cb-calc-key w-full tabular-nums`,
                        children: (0, m.jsx)(_, { num: e.num, den: e.den }),
                      },
                      `${e.num}/${e.den}`,
                    ),
                  ),
                  (0, m.jsx)(d, {
                    type: `button`,
                    size: `keypadSm`,
                    variant: `secondary`,
                    "aria-label": `Fraction slash`,
                    onClick: () => b({ t: `slash` }),
                    className: `cb-calc-key-fn w-full`,
                    children: `/`,
                  }),
                ],
              })
            : null,
          (0, m.jsx)(`div`, {
            className: l(
              `grid min-h-0 grid-cols-4 gap-1.5`,
              S ? `flex-[60] grid-rows-5` : `flex-[80] grid-rows-4`,
            ),
            children: T.map(k),
          }),
          (0, m.jsx)(ee, {
            open: h,
            tape: s.tape,
            precision: e,
            conv: s.conv,
            onClose: () => g(!1),
            onRecall: (e, dd) => {
              (b({ t: `recall`, inches: e, dim: dd }), g(!1));
            },
          }),
        ],
      }),
    ],
  });
}
function Ce() {
  let e = t((e) => e.settings.precision),
    n = t((e) => e.settings.unitDisplay),
    [r, i] = (0, p.useState)(n);
  return (
    (0, p.useEffect)(() => {
      i(n);
    }, [n]),
    (0, m.jsx)(`div`, {
      className: `flex min-h-0 flex-1 flex-col pb-3`,
      children: (0, m.jsx)(Se, { precision: e, unit: r, onUnitChange: i }),
    })
  );
}
export { Ce as component };
