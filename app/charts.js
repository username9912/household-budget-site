// Charts drawn for the account book: the verdict bar (the month in one
// line), ruled category bars, a monthly income-against-spending chart,
// and progress drawn as a ruled line. Plain SVG and divs — no library,
// no network.

import { money } from "./store.js";

// The verdict bar: one stacked bar splitting the month's income into
// what went out, what was saved, and what is still yours. Each segment
// is a button; picking one shows its story in the detail line below
// (wired in views.js). Widths are shares of income.
// Whole dollars for the bar itself, where space is tight; the detail
// line below carries the cents.
function moneyShort(value) {
  return "$" + Math.round(Number(value || 0)).toLocaleString("en-US");
}

export function verdictBar(segments) {
  const total = segments.reduce((sum, s) => sum + s.amount, 0);
  const cells = segments.map((s) => {
    const pct = total ? Math.round((s.amount / total) * 100) : 0;
    const width = total ? Math.max(0, (s.amount / total) * 100) : 0;
    return `<button type="button" class="vseg vseg-${s.id}" style="width:${width.toFixed(2)}%"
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

// Horizontal bars, one per category, longest first. Each row reads like a
// ledger line: the name, the bar, then the amount and its share of spending.
export function categoryBars(slices) {
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  if (!total) return "<p class='empty-note'>No entries yet this month. Add the first one on the Entries page.</p>";
  const max = Math.max(...slices.map((s) => s.amount));
  const rows = slices.map((s) => {
    const width = Math.max(1.5, (s.amount / max) * 100);
    const share = Math.round((s.amount / total) * 100);
    return `<div class="cat-bar-row">
      <span class="cat-name">${s.category.label}</span>
      <span class="cat-bar-track"><span class="cat-bar-fill" style="display:block;width:${width}%;background:${s.category.color}"></span></span>
      <span class="cat-amt">${money(s.amount)} <span class="cat-share">${share}%</span></span>
    </div>`;
  }).join("");
  return `<div class="cat-bars" role="img" aria-label="Spending by category, ${money(total)} in total">${rows}</div>`;
}

// Paired bars per month: income in ink, spending in terracotta, with the
// month's surplus (green) or shortfall (red) written underneath each pair.
export function monthChart(rows) {
  const width = 460, height = 216, base = 168;
  const max = Math.max(...rows.map((r) => Math.max(r.income, r.spent)), 1);
  const slot = width / rows.length;
  const barW = Math.min(20, slot / 3.4);
  const ink = "#1f2739", terra = "#c2542e", green = "#26593f", red = "#7a1e26";
  const bars = rows.map((r, i) => {
    const x = i * slot + slot / 2;
    const ih = (r.income / max) * (base - 18);
    const sh = (r.spent / max) * (base - 18);
    const surplus = r.income - r.spent;
    const surplusText = (surplus >= 0 ? "+" : "−") + "$" + Math.abs(Math.round(surplus)).toLocaleString("en-US");
    return `
      <rect x="${(x - barW - 1.5).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW}" height="${ih.toFixed(1)}" fill="${ink}"><title>${r.month} income ${money(r.income)}</title></rect>
      <rect x="${(x + 1.5).toFixed(1)}" y="${(base - sh).toFixed(1)}" width="${barW}" height="${sh.toFixed(1)}" fill="${terra}"><title>${r.month} spent ${money(r.spent)}</title></rect>
      <text x="${x}" y="${base + 17}" text-anchor="middle" font-size="11.5" fill="#4c5670">${r.month}</text>
      <text x="${x}" y="${base + 34}" text-anchor="middle" font-size="11.5" font-family="Georgia, 'Times New Roman', serif" fill="${surplus >= 0 ? green : red}">${surplusText}</text>`;
  }).join("");
  return `<svg class="month-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Income against spending, June to November, with each month's surplus written below">${bars}<line x1="0" y1="${base}" x2="${width}" y2="${base}" stroke="#c3b184" stroke-width="1"/></svg>
  <div class="chart-legend"><span><span class="swatch" style="background:${ink}"></span>Income</span><span><span class="swatch" style="background:${terra}"></span>Spent</span><span>Figure under each month: what was left over</span></div>`;
}

// Progress drawn as a ruled line filled with green. When a target tick is
// given (a percentage of the track), a red tick marks where the target sits.
export function progressRule(percent, { over = false, tickAt = null } = {}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const tick = tickAt === null ? "" : `<span class="progress-tick" style="left:${Math.max(0, Math.min(100, tickAt))}%"></span>`;
  return `<div class="progress"><div class="progress-track"><div class="progress-fill${over ? " over" : ""}" style="width:${clamped}%"></div>${tick}</div></div>`;
}
