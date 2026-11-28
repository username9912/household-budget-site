// Charts drawn in code for the Hearth Glow dashboard: the spending pace
// graph (glowing gradient line against the dotted ideal pace), the
// month in one stacked bar, category pace bars with icon tiles, paired
// income and spending bars, gradient progress rings, KPI sparklines and
// the mini Sankey that shows income flowing into buckets and
// categories. Plain SVG and divs. No library, no network.

import { money } from "./store.js";
import { iconTile } from "./icons.js";

function moneyShort(value) {
  return "$" + Math.round(Number(value || 0)).toLocaleString("en-US");
}

// Tooltip text rides in a data-tip attribute as "Title|row|row". Escape
// it for attribute use; the tooltip builder in views.js escapes again
// for HTML when it renders.
function attr(text) {
  return String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

let uid = 0;
function nextId(prefix) {
  uid += 1;
  return `${prefix}${uid}`;
}

/* ---------------- Spending pace graph ---------------- */

// Cumulative spending across the month. The ember line is what the
// household has actually spent day by day (savings transfers excluded,
// that money is kept, not spent). The dotted blue line is the even pace
// that would spend exactly the month's income by the last day. The dot
// marks today, so "are we on pace?" reads off the gap between the two
// lines. The graph is drawn at the width of its container, so its
// labels stay the same size on a phone as on a desktop.
export function paceGraph(expenses, income, today, daysInMonth, width = 640) {
  const height = Math.max(170, Math.min(220, Math.round(width * 0.33)));
  const padL = 10, padR = 16, padT = 30, padB = 26;
  const plotW = width - padL - padR, plotH = height - padT - padB;
  const byDay = new Array(daysInMonth + 1).fill(0);
  for (const e of expenses) {
    if (e.category === "savings") continue;
    const day = Number(String(e.date).split("-")[2]) || 1;
    if (day >= 1 && day <= daysInMonth) byDay[day] += Number(e.amount || 0);
  }
  let running = 0;
  const points = [];
  for (let d = 1; d <= today; d++) {
    running += byDay[d];
    points.push({ day: d, total: running });
  }
  const spentToDate = running;
  const idealToday = income * (today / daysInMonth);
  const maxY = Math.max(income, spentToDate, 1) * 1.06;
  const x = (day) => padL + (day / daysInMonth) * plotW;
  const y = (val) => padT + plotH - (val / maxY) * plotH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.day).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  const area = `${line} L${x(today).toFixed(1)},${(padT + plotH).toFixed(1)} L${x(1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const onPace = spentToDate <= idealToday;
  const gid = nextId("pace");

  const grid = [0.25, 0.5, 0.75].map((f) => {
    const gy = padT + plotH * (1 - f);
    return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${width - padR}" y2="${gy.toFixed(1)}" stroke="rgba(255,255,255,0.06)" stroke-width="1" stroke-dasharray="2 4"></line>`;
  }).join("");

  const tx = x(today), ty = y(spentToDate);
  const chipText = `Today ${moneyShort(spentToDate)}`;
  const chipW = chipText.length * 7.4 + 18;
  const chipX = Math.max(padL, Math.min(tx - chipW + 14, width - padR - chipW));
  const chipY = Math.max(2, ty - 34);

  // Everything the crosshair wiring in views.js needs to read a day
  // back off the graph: the geometry, the scale, and the daily totals.
  const paceData = JSON.stringify({
    w: width, h: height, padL, padT, plotW, plotH, maxY,
    income, dim: daysInMonth, today,
    pts: points.map((p) => [p.day, Math.round(p.total * 100) / 100]),
  });

  return `<svg class="pace-graph" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" tabindex="0"
    data-pace='${paceData}'
    aria-label="Spending pace: ${money(spentToDate)} spent by day ${today} of ${daysInMonth}, against an even pace of ${money(idealToday)}. ${onPace ? "On pace." : "Ahead of pace."} Arrow keys read each day.">
    <defs>
      <linearGradient id="${gid}-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#FFC24B"></stop>
        <stop offset="1" stop-color="#FF7A59"></stop>
      </linearGradient>
      <linearGradient id="${gid}-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFAA3C" stop-opacity="0.32"></stop>
        <stop offset="1" stop-color="#FFAA3C" stop-opacity="0"></stop>
      </linearGradient>
    </defs>
    ${grid}
    <path class="pace-area" d="${area}" fill="url(#${gid}-area)"></path>
    <line x1="${x(0).toFixed(1)}" y1="${y(0).toFixed(1)}" x2="${x(daysInMonth).toFixed(1)}" y2="${y(income).toFixed(1)}"
      stroke="#60A5FA" stroke-opacity="0.6" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"></line>
    <path class="pace-line" d="${line}" fill="none" stroke="url(#${gid}-line)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="100"></path>
    <circle class="today-halo" cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="12" fill="#FFAA3C" opacity="0.28"></circle>
    <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5.5" fill="#FFB35C" stroke="#07090F" stroke-width="2"></circle>
    <g class="today-chip">
      <rect x="${chipX.toFixed(1)}" y="${chipY.toFixed(1)}" width="${chipW.toFixed(1)}" height="22" rx="7" fill="#1B2233" stroke="rgba(255,255,255,0.14)"></rect>
      <text x="${(chipX + chipW / 2).toFixed(1)}" y="${(chipY + 15).toFixed(1)}" font-size="12" font-weight="700" fill="#EEF1F8" text-anchor="middle">${chipText}</text>
    </g>
    <g class="pace-cross">
      <line class="pace-cross-line" x1="${tx.toFixed(1)}" y1="${padT}" x2="${tx.toFixed(1)}" y2="${(padT + plotH).toFixed(1)}"></line>
      <circle class="pace-cross-ideal" cx="${tx.toFixed(1)}" cy="${y(idealToday).toFixed(1)}" r="4" fill="#60A5FA" stroke="#07090F" stroke-width="1.5"></circle>
      <circle class="pace-cross-actual" cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5" fill="#FFB35C" stroke="#07090F" stroke-width="2"></circle>
    </g>
    <text x="${x(1).toFixed(1)}" y="${height - 6}" font-size="11" fill="#9AA3B8">1 Nov</text>
    <text x="${x(daysInMonth).toFixed(1)}" y="${height - 6}" font-size="11" fill="#9AA3B8" text-anchor="end">30 Nov</text>
    <text x="${x(daysInMonth).toFixed(1)}" y="${(y(income) - 6).toFixed(1)}" font-size="11" fill="#9AA3B8" text-anchor="end">income ${moneyShort(income)}</text>
    <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="rgba(255,255,255,0.10)" stroke-width="1"></line>
  </svg>
  <div class="pace-legend">
    <span><span class="key key-actual"></span>Spent so far</span>
    <span><span class="key key-ideal"></span>Even pace to ${moneyShort(income)}</span>
  </div>`;
}

/* ---------------- The month in one bar ---------------- */

// One stacked bar splitting the month's income into what went out, what
// was saved, and what is still yours. Each segment is a button; picking
// one shows its story in the detail line below (wired in views.js).
// Labels never disappear at any width: a segment too narrow to hold its
// label gets a leader-line label under the bar with the same words.
export function verdictBar(segments) {
  const total = segments.reduce((sum, s) => sum + s.amount, 0);
  let cursor = 0;
  const leaders = [];
  const cells = segments.map((s) => {
    const pct = total ? Math.round((s.amount / total) * 100) : 0;
    const width = total ? Math.max(0, (s.amount / total) * 100) : 0;
    const center = cursor + width / 2;
    cursor += width;
    const narrow = width < 18;
    if (narrow) {
      leaders.push(`<span class="vleader" style="left:${center.toFixed(2)}%"><span class="vleader-line"></span><span class="vleader-txt"><strong>${s.label}</strong> ${moneyShort(s.amount)} · ${pct}% of income</span></span>`);
    }
    return `<button type="button" class="vseg vseg-${s.id}${narrow ? " vseg-narrow" : ""}" style="width:${width.toFixed(2)}%"
      data-vseg="${s.id}" aria-pressed="${s.selected ? "true" : "false"}"
      aria-label="${s.label}: ${money(s.amount)}, ${pct}% of income">
      ${narrow ? "" : `<span class="vseg-label">${s.label}</span><span class="vseg-amt">${moneyShort(s.amount)}</span><span class="vseg-pct">${pct}% of income</span>`}
    </button>`;
  }).join("");
  return `<div class="verdict-wrap${leaders.length ? " has-leaders" : ""}">
    <div class="verdict-bar" role="group" aria-label="November income split: ${segments.map((s) => `${s.label} ${money(s.amount)}`).join(", ")}">${cells}</div>
    ${leaders.join("")}
  </div>`;
}

/* ---------------- Category pace bars ---------------- */

// One bar per category: the category's icon tile, spending so far
// against that category's monthly budget, with a tick at today's pace
// (day 28 of 30 = 93% of the month gone). The fill carries the
// category's own gradient hue; the state word carries the verdict.
// Savings is read the other way: reaching the tick is good.
export function categoryBars(slices, pacePct) {
  if (!slices.length) return "<p class='empty-note'>No entries yet this month. Add the first one on the Entries page.</p>";
  const rows = slices.map((s, i) => {
    const budget = s.category.budget || s.amount || 1;
    const used = (s.amount / budget) * 100;
    const width = Math.max(1.5, Math.min(100, used));
    let state, stateText;
    if (s.category.id === "savings") {
      state = used >= pacePct ? "good" : "warn";
      stateText = used >= pacePct ? "on pace" : "behind pace";
    } else if (used > 100) {
      state = "over"; stateText = "over budget";
    } else if (used > pacePct) {
      state = "warn"; stateText = "ahead of pace";
    } else {
      state = "good"; stateText = "on pace";
    }
    const left = budget - s.amount;
    const tip = attr(`${s.category.label}|Spent ${money(s.amount)} of ${money(budget)}|${Math.round(used)}% of budget · pace tick ${Math.round(pacePct)}%|${left >= 0 ? `${money(left)} left` : `${money(-left)} over`} · ${stateText}`);
    return `<div class="cat-bar-row" tabindex="0" data-tip="${tip}"
      aria-label="${attr(`${s.category.label}: spent ${money(s.amount)} of ${money(budget)}, ${Math.round(used)}% of budget, ${stateText}`)}">
      <span class="cat-id">${iconTile(s.category, 40)}<span class="cat-name">${s.category.label}</span></span>
      <span class="cat-bar-track"><span class="cat-bar-fill" style="--w:${width.toFixed(1)}%;--d:${i * 40}ms;background:linear-gradient(90deg,${s.category.hueA},${s.category.hueB})"></span><span class="cat-tick" style="left:${pacePct.toFixed(1)}%"></span>${i === 0 ? `<span class="pace-tag" style="left:${pacePct.toFixed(1)}%">pace</span>` : ""}</span>
      <span class="cat-amt">${moneyShort(s.amount)} <span class="of">of ${moneyShort(budget)}</span><span class="cat-state ${state}">${stateText}</span></span>
    </div>`;
  }).join("");
  return `<div class="cat-bars" role="group" aria-label="Spending by category against monthly budgets, with a tick at today's pace">${rows}</div>
  <p class="pace-note">The white tick marks today. Day 28 of 30, ${Math.round(pacePct)}% of the month gone. A bar past its tick spends faster than the month passes.</p>`;
}

/* ---------------- Income against spending, by month ---------------- */

// Paired bars per month: income in blue, spending in coral, both with
// vertical gradients. The current month wears an ember outline. Only
// the tallest and shortest bars carry a value label.
export function monthChart(rows, width = 640) {
  const height = 240, base = 196;
  const max = Math.max(...rows.map((r) => Math.max(r.income, r.spent)), 1);
  const slot = width / rows.length;
  const barW = Math.min(26, slot / 3.4);
  const gid = nextId("mc");
  const values = rows.flatMap((r) => [r.income, r.spent]);
  const hiVal = Math.max(...values), loVal = Math.min(...values);
  const bars = rows.map((r, i) => {
    const x = i * slot + slot / 2;
    const ih = (r.income / max) * (base - 28);
    const sh = (r.spent / max) * (base - 28);
    const current = i === rows.length - 1;
    const outline = current ? ` stroke="#FFC24B" stroke-width="1.6"` : "";
    const label = (val, bx, by) => (val === hiVal || val === loVal)
      ? `<text x="${bx.toFixed(1)}" y="${(by - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#EEF1F8">${moneyShort(val)}</text>` : "";
    const left = r.income - r.spent;
    const tip = attr(`${r.month}${current ? " · this month" : ""}|Income ${money(r.income)}|Spent ${money(r.spent)}|${left >= 0 ? `Left over ${money(left)}` : `Over by ${money(-left)}`}`);
    const aria = attr(`${r.month}: income ${money(r.income)}, spent ${money(r.spent)}, ${left >= 0 ? `left over ${money(left)}` : `over by ${money(-left)}`}`);
    return `
      <rect x="${(x - barW - 2).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW}" height="${ih.toFixed(1)}" rx="5" fill="url(#${gid}-in)"${outline} tabindex="0" data-tip="${tip}" aria-label="${aria}"></rect>
      <rect x="${(x + 2).toFixed(1)}" y="${(base - sh).toFixed(1)}" width="${barW}" height="${sh.toFixed(1)}" rx="5" fill="url(#${gid}-out)"${outline} tabindex="0" data-tip="${tip}" aria-label="${aria}"></rect>
      ${label(r.income, x - barW / 2 - 2, base - ih)}
      ${label(r.spent, x + barW / 2 + 2, base - sh)}
      <text x="${x}" y="${base + 20}" text-anchor="middle" font-size="12" fill="#9AA3B8">${r.month}</text>`;
  }).join("");
  return `<svg class="month-chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Income against spending, June to November">
    <defs>
      <linearGradient id="${gid}-in" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#60A5FA"></stop>
        <stop offset="1" stop-color="#3B82F6"></stop>
      </linearGradient>
      <linearGradient id="${gid}-out" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FF7A59"></stop>
        <stop offset="1" stop-color="#E85D3F"></stop>
      </linearGradient>
    </defs>
    ${bars}<line x1="0" y1="${base}" x2="${width}" y2="${base}" stroke="rgba(255,255,255,0.10)" stroke-width="1"/></svg>
  <div class="chart-legend"><span><span class="swatch sw-in"></span>Income</span><span><span class="swatch sw-out"></span>Spent</span><span>Outlined pair: this month</span></div>`;
}

/* ---------------- Goal ring ---------------- */

// A progress ring for the goal closest to done. The arc carries the
// goal's gradient and a soft glow, with the percentage in the middle.
// With a tip ("Title|row|row") the ring itself becomes the hover and
// focus target that reads out what is saved and what is left.
export function goalRing(pct, hueA = "#FFC24B", hueB = "#FF7A59", tip = null) {
  const r = 34, c = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, pct)) / 100) * c;
  const gid = nextId("ring");
  const tipAttrs = tip ? ` tabindex="0" data-tip="${attr(tip)}"` : "";
  const label = tip ? tip.replace(/\|/g, ", ") : `${Math.round(pct)}% saved`;
  return `<svg class="goal-ring" width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${attr(label)}"${tipAttrs}>
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${hueA}"></stop>
        <stop offset="1" stop-color="${hueB}"></stop>
      </linearGradient>
    </defs>
    <circle cx="44" cy="44" r="${r}" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="9"></circle>
    <circle class="ring-arc" cx="44" cy="44" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${filled.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 44 44)"></circle>
    <text x="44" y="51" text-anchor="middle" font-size="19">${Math.round(pct)}%</text>
  </svg>`;
}

/* ---------------- KPI sparkline ---------------- */

// A small trend line for a KPI card: gradient stroke, soft area fill,
// end dot. Six monthly points, drawn at a fixed small size.
export function sparkline(values, hueA, hueB, width = 132, height = 38) {
  const gid = nextId("spark");
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2 - 4);
    return [x, y];
  });
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${height - 1} L${pts[0][0].toFixed(1)},${height - 1} Z`;
  const last = pts[pts.length - 1];
  return `<svg class="sparkline" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}-s" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${hueA}"></stop>
        <stop offset="1" stop-color="${hueB}"></stop>
      </linearGradient>
      <linearGradient id="${gid}-a" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${hueA}" stop-opacity="0.28"></stop>
        <stop offset="1" stop-color="${hueA}" stop-opacity="0"></stop>
      </linearGradient>
    </defs>
    <path class="spark-area" d="${area}" fill="url(#${gid}-a)"></path>
    <path class="spark-line" d="${line}" fill="none" stroke="url(#${gid}-s)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"></path>
    <circle class="spark-dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6" fill="${hueB}"></circle>
  </svg>`;
}

/* ---------------- Mini Sankey (Plan page) ---------------- */

// Income flowing into the three plan buckets plus what is still yours,
// then into each category. Ribbon width is money. Each ribbon grades
// from its source colour to its target colour. Drawn at the width of
// its container so labels stay readable on a phone.
export function sankey(income, flows, width = 640) {
  const height = Math.max(300, Math.min(380, Math.round(width * 0.52)));
  const nodeW = 12;
  const colX = [6, Math.round(width * 0.42), Math.round(width * 0.78)];
  const topPad = 26, bottomPad = 8;
  const usable = height - topPad - bottomPad;
  const total = Math.max(income, 1);
  const gid = nextId("sank");

  // Lay out the middle column (buckets + still yours).
  const gap = 14;
  const midTotalH = usable - gap * (flows.length - 1);
  let my = topPad;
  const mids = flows.map((f) => {
    const h = Math.max(4, (f.amount / total) * midTotalH);
    const node = { ...f, y0: my, y1: my + h };
    my += h + gap;
    return node;
  });

  // Lay out the right column (categories), grouped by bucket.
  const cats = [];
  let cy = topPad;
  const catGap = 8;
  const catCount = flows.reduce((n, f) => n + (f.children ? f.children.length : 0), 0);
  const catTotalH = usable - catGap * Math.max(0, catCount - 1);
  for (const f of mids) {
    if (!f.children) continue;
    for (const c of f.children) {
      const h = Math.max(3, (c.amount / total) * catTotalH);
      cats.push({ ...c, parent: f, y0: cy, y1: cy + h });
      cy += h + catGap;
    }
  }

  const ribbon = (x0, y0a, y0b, x1, y1a, y1b, fill, tip) => {
    const dx = (x1 - x0) * 0.45;
    const tipAttrs = tip ? ` tabindex="0" data-tip="${attr(tip)}" aria-label="${attr(tip.replace(/\|/g, ", "))}"` : "";
    return `<path d="M${x0},${y0a.toFixed(1)} C${(x0 + dx).toFixed(1)},${y0a.toFixed(1)} ${(x1 - dx).toFixed(1)},${y1a.toFixed(1)} ${x1},${y1a.toFixed(1)} L${x1},${y1b.toFixed(1)} C${(x1 - dx).toFixed(1)},${y1b.toFixed(1)} ${(x0 + dx).toFixed(1)},${y0b.toFixed(1)} ${x0},${y0b.toFixed(1)} Z" fill="${fill}" opacity="0.5"${tipAttrs}></path>`;
  };

  const defs = [];
  const ribbons = [];
  const grad = (a, b) => {
    const id = nextId("sg");
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"></stop><stop offset="1" stop-color="${b}"></stop></linearGradient>`);
    return `url(#${id})`;
  };

  // Income node spans the full usable height.
  const inY0 = topPad, inY1 = topPad + usable;
  let srcCursor = inY0;
  for (const f of mids) {
    const h = (f.amount / total) * usable;
    const tip = `Income to ${f.label}|${money(f.amount)} · ${Math.round((f.amount / total) * 100)}% of income`;
    ribbons.push(ribbon(colX[0] + nodeW, srcCursor, srcCursor + h, colX[1], f.y0, f.y1, grad("#60A5FA", f.hueA), tip));
    srcCursor += h;
  }
  for (const f of mids) {
    if (!f.children) continue;
    let cCursor = f.y0;
    const fH = f.y1 - f.y0;
    for (const c of cats.filter((k) => k.parent === f)) {
      const h = f.amount ? (c.amount / f.amount) * fH : 0;
      const tip = `${f.label} to ${c.label}|${money(c.amount)} · ${f.amount ? Math.round((c.amount / f.amount) * 100) : 0}% of ${f.label}`;
      ribbons.push(ribbon(colX[1] + nodeW, cCursor, cCursor + h, colX[2], c.y0, c.y1, grad(f.hueA, c.hueA), tip));
      cCursor += h;
    }
  }

  const nodeRect = (x, y0, y1, a, b, tip) => {
    const id = nextId("sn");
    defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"></stop><stop offset="1" stop-color="${b}"></stop></linearGradient>`);
    const tipAttrs = tip ? ` tabindex="0" data-tip="${attr(tip)}" aria-label="${attr(tip.replace(/\|/g, ", "))}"` : "";
    return `<rect x="${x}" y="${y0.toFixed(1)}" width="${nodeW}" height="${(y1 - y0).toFixed(1)}" rx="4" fill="url(#${id})"${tipAttrs}></rect>`;
  };

  const labels = [];
  labels.push(`<text x="${colX[0]}" y="${topPad - 8}" font-size="12" font-weight="700" fill="#EEF1F8">Income ${moneyShort(income)}</text>`);
  for (const f of mids) {
    const h = f.y1 - f.y0;
    if (h < 30) {
      // A thin bucket gets one label line, so its words never collide
      // with the bucket below it.
      labels.push(`<text x="${colX[1] + nodeW + 6}" y="${(f.y0 + 4).toFixed(1)}" font-size="11.5" font-weight="700" fill="#EEF1F8">${f.label} <tspan fill="#9AA3B8" font-weight="400">${moneyShort(f.amount)}</tspan></text>`);
    } else {
      labels.push(`<text x="${colX[1] + nodeW + 6}" y="${(f.y0 + 4).toFixed(1)}" font-size="11.5" font-weight="700" fill="#EEF1F8">${f.label}</text>`);
      labels.push(`<text x="${colX[1] + nodeW + 6}" y="${(f.y0 + 18).toFixed(1)}" font-size="11" fill="#9AA3B8">${moneyShort(f.amount)}</text>`);
    }
  }
  for (const c of cats) {
    labels.push(`<text x="${colX[2] + nodeW + 6}" y="${((c.y0 + c.y1) / 2 + 4).toFixed(1)}" font-size="11" fill="#C7CEDD">${c.label} ${moneyShort(c.amount)}</text>`);
  }

  return `<svg class="sankey" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Cash flow: ${moneyShort(income)} of income flowing into ${flows.map((f) => `${f.label} ${moneyShort(f.amount)}`).join(", ")}">
    <defs>${defs.join("")}</defs>
    ${ribbons.join("")}
    ${nodeRect(colX[0], inY0, inY1, "#60A5FA", "#3B82F6", `Income|${money(income)} · November take-home pay`)}
    ${mids.map((f) => nodeRect(colX[1], f.y0, f.y1, f.hueA, f.hueB, `${f.label}|${money(f.amount)} · ${Math.round((f.amount / total) * 100)}% of income`)).join("")}
    ${cats.map((c) => nodeRect(colX[2], c.y0, c.y1, c.hueA, c.hueB, `${c.label}|${money(c.amount)} · ${Math.round((c.amount / total) * 100)}% of income`)).join("")}
    ${labels.join("")}
  </svg>`;
}

/* ---------------- Progress bar with pace tick ---------------- */

export function progressRule(percent, { over = false, tickAt = null, hueA = null, hueB = null } = {}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const tick = tickAt === null ? "" : `<span class="progress-tick" style="left:${Math.max(0, Math.min(100, tickAt))}%"></span>`;
  const cls = over ? " over" : "";
  const bg = over ? "" : hueA ? ` style="width:${clamped}%;background:linear-gradient(90deg,${hueA},${hueB || hueA})"` : ` style="width:${clamped}%"`;
  return `<div class="progress-track"><div class="progress-fill${cls}"${bg}></div>${tick}</div>`;
}
