// Charts drawn in code for the dark dashboard: the spending pace graph
// (actual line against the ideal dashed line, Copilot-style), the month
// in one stacked bar, category pace bars measured against each
// category's monthly budget, paired income/spending bars, and progress
// bars with a pace tick. Plain SVG and divs — no library, no network.

import { money } from "./store.js";

function moneyShort(value) {
  return "$" + Math.round(Number(value || 0)).toLocaleString("en-US");
}

/* ---------------- Spending pace graph ---------------- */

// Cumulative spending across the month. The solid amber line is what the
// household has actually spent day by day (savings transfers excluded —
// that money is kept, not spent); the dashed line is the even pace that
// would spend exactly the month's income by the last day. The dot marks
// today, so "are we on pace?" reads off the gap between the two lines.
export function paceGraph(expenses, income, today, daysInMonth) {
  const width = 640, height = 210, padL = 8, padR = 70, padT = 14, padB = 26;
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
  const maxY = Math.max(income, spentToDate, 1) * 1.04;
  const x = (day) => padL + (day / daysInMonth) * plotW;
  const y = (val) => padT + plotH - (val / maxY) * plotH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.day).toFixed(1)},${y(p.total).toFixed(1)}`).join(" ");
  const area = `${line} L${x(today).toFixed(1)},${(padT + plotH).toFixed(1)} L${x(1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const onPace = spentToDate <= idealToday;
  const todayLabel = `Today · ${moneyShort(spentToDate)} · ${onPace ? "on pace" : "ahead of pace"}`;

  return `<svg class="pace-graph" viewBox="0 0 ${width} ${height}" role="img"
    aria-label="Spending pace: ${money(spentToDate)} spent by day ${today} of ${daysInMonth}, against an even pace of ${money(idealToday)} — ${onPace ? "on pace" : "ahead of pace"}">
    <path d="${area}" fill="#f5b544" opacity="0.12"></path>
    <line x1="${x(0).toFixed(1)}" y1="${y(0).toFixed(1)}" x2="${x(daysInMonth).toFixed(1)}" y2="${y(income).toFixed(1)}"
      stroke="#9aa5bb" stroke-width="2" stroke-dasharray="6 5"></line>
    <path d="${line}" fill="none" stroke="#f5b544" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"></path>
    <circle cx="${x(today).toFixed(1)}" cy="${y(spentToDate).toFixed(1)}" r="5.5" fill="#f5b544" stroke="#0b0e14" stroke-width="2"></circle>
    <text x="${(x(today) - 10).toFixed(1)}" y="${(y(spentToDate) - 10).toFixed(1)}" font-size="13" font-weight="700" fill="#e8ecf4" text-anchor="end">${todayLabel}</text>
    <text x="${x(1).toFixed(1)}" y="${height - 6}" font-size="11" fill="#9aa5bb">1 Nov</text>
    <text x="${x(daysInMonth).toFixed(1)}" y="${height - 6}" font-size="11" fill="#9aa5bb" text-anchor="end">30 Nov</text>
    <text x="${x(daysInMonth).toFixed(1)}" y="${(y(income) - 6).toFixed(1)}" font-size="11" fill="#9aa5bb" text-anchor="end">income ${moneyShort(income)}</text>
    <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="#232b3a" stroke-width="1"></line>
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
// Widths are shares of income; whole dollars on the bar itself.
export function verdictBar(segments) {
  const total = segments.reduce((sum, s) => sum + s.amount, 0);
  const cells = segments.map((s) => {
    const pct = total ? Math.round((s.amount / total) * 100) : 0;
    const width = total ? Math.max(0, (s.amount / total) * 100) : 0;
    return `<button type="button" class="vseg vseg-${s.id}${width < 14 ? " vseg-narrow" : ""}" style="width:${width.toFixed(2)}%"
      data-vseg="${s.id}" aria-pressed="${s.selected ? "true" : "false"}"
      aria-label="${s.label}: ${money(s.amount)}, ${pct}% of income">
      <span class="vseg-label">${s.label}</span>
      <span class="vseg-amt">${moneyShort(s.amount)}</span>
      <span class="vseg-pct">${pct}% of income</span>
    </button>`;
  }).join("");
  const legend = segments.map((s) =>
    `<span class="vlegend-item"><span class="vlegend-dot vseg-${s.id}"></span>${s.label} <strong>${money(s.amount)}</strong></span>`
  ).join("");
  return `<div class="verdict-bar" role="group" aria-label="November income split: ${segments.map((s) => `${s.label} ${money(s.amount)}`).join(", ")}">${cells}</div><div class="verdict-legend">${legend}</div>`;
}

/* ---------------- Category pace bars ---------------- */

// One bar per category: spending so far against that category's monthly
// budget, with a tick at today's pace (day 28 of 30 = 93% of the month
// gone). A bar past its tick is spending faster than the month is
// passing. Savings is read the other way: reaching the tick is good.
export function categoryBars(slices, pacePct) {
  if (!slices.length) return "<p class='empty-note'>No entries yet this month. Add the first one on the Entries page.</p>";
  const rows = slices.map((s) => {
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
    return `<div class="cat-bar-row">
      <span class="cat-name"><span class="cat-dot" style="background:${s.category.color}"></span>${s.category.label}</span>
      <span class="cat-bar-track"><span class="cat-bar-fill state-${state}" style="width:${width.toFixed(1)}%"></span><span class="cat-tick" style="left:${pacePct.toFixed(1)}%"></span></span>
      <span class="cat-amt">${moneyShort(s.amount)} <span class="of">of ${moneyShort(budget)}</span><span class="cat-state ${state}">${stateText}</span></span>
    </div>`;
  }).join("");
  return `<div class="cat-bars" role="img" aria-label="Spending by category against monthly budgets, with a tick at today's pace">${rows}</div>
  <p class="pace-note">The <span class="tick-key"></span> tick marks today — day 28 of 30, ${Math.round(pacePct)}% of the month gone. A bar past its tick is spending faster than the month is passing.</p>`;
}

/* ---------------- Income against spending, by month ---------------- */

// Paired bars per month: income in blue, spending in terracotta, with
// the month's surplus (green) or shortfall (red) written underneath.
export function monthChart(rows) {
  const width = 640, height = 240, base = 190;
  const max = Math.max(...rows.map((r) => Math.max(r.income, r.spent)), 1);
  const slot = width / rows.length;
  const barW = Math.min(26, slot / 3.4);
  const blue = "#60a5fa", terra = "#e07840", green = "#34d399", red = "#f87171", muted = "#9aa5bb";
  const bars = rows.map((r, i) => {
    const x = i * slot + slot / 2;
    const ih = (r.income / max) * (base - 20);
    const sh = (r.spent / max) * (base - 20);
    const surplus = r.income - r.spent;
    const surplusText = (surplus >= 0 ? "+" : "−") + "$" + Math.abs(Math.round(surplus)).toLocaleString("en-US");
    return `
      <rect x="${(x - barW - 2).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW}" height="${ih.toFixed(1)}" rx="4" fill="${blue}"><title>${r.month} income ${money(r.income)}</title></rect>
      <rect x="${(x + 2).toFixed(1)}" y="${(base - sh).toFixed(1)}" width="${barW}" height="${sh.toFixed(1)}" rx="4" fill="${terra}"><title>${r.month} spent ${money(r.spent)}</title></rect>
      <text x="${x}" y="${base + 19}" text-anchor="middle" font-size="12" fill="${muted}">${r.month}</text>
      <text x="${x}" y="${base + 38}" text-anchor="middle" font-size="12" font-weight="700" fill="${surplus >= 0 ? green : red}">${surplusText}</text>`;
  }).join("");
  return `<svg class="month-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Income against spending, June to November, with each month's surplus written below">${bars}<line x1="0" y1="${base}" x2="${width}" y2="${base}" stroke="#232b3a" stroke-width="1"/></svg>
  <div class="chart-legend"><span><span class="swatch" style="background:${blue}"></span>Income</span><span><span class="swatch" style="background:${terra}"></span>Spent</span><span>Figure under each month: what was left over</span></div>`;
}

/* ---------------- Goal ring ---------------- */

// A progress ring for the goal closest to done, with the percentage in
// the middle. Amber arc on the graphite track.
export function goalRing(pct) {
  const r = 34, c = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return `<svg class="goal-ring" width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${Math.round(pct)}% saved">
    <circle cx="44" cy="44" r="${r}" fill="none" stroke="#232b3a" stroke-width="9"></circle>
    <circle cx="44" cy="44" r="${r}" fill="none" stroke="#f5b544" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${filled.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 44 44)"></circle>
    <text x="44" y="50" text-anchor="middle" font-size="19">${Math.round(pct)}%</text>
  </svg>`;
}

/* ---------------- Progress bar with pace tick ---------------- */

export function progressRule(percent, { over = false, tickAt = null, amber = false } = {}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const tick = tickAt === null ? "" : `<span class="progress-tick" style="left:${Math.max(0, Math.min(100, tickAt))}%"></span>`;
  const cls = over ? " over" : amber ? " amber" : "";
  return `<div class="progress-track"><div class="progress-fill${cls}" style="width:${clamped}%"></div>${tick}</div>`;
}
