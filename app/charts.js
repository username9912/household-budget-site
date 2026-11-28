// Charts drawn as inline SVG: a category donut and an income-vs-spending
// bar chart. No library, no network — just geometry.

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

export function donutChart(slices, size) {
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  const cx = size / 2, cy = size / 2, r = size / 2 - 6, inner = r * 0.58;
  if (!total) return "<p class='muted'>No spending recorded yet.</p>";
  let angle = 0;
  const paths = slices.map((s) => {
    const sweep = (s.amount / total) * 360;
    const [x1, y1] = polar(cx, cy, r, angle);
    const [x2, y2] = polar(cx, cy, r, angle + sweep);
    const [x3, y3] = polar(cx, cy, inner, angle + sweep);
    const [x4, y4] = polar(cx, cy, inner, angle);
    const large = sweep > 180 ? 1 : 0;
    angle += sweep;
    return `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4} Z" fill="${s.category.color}"><title>${s.category.label}</title></path>`;
  }).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Spending by category">${paths}</svg>`;
}

export function barChart(rows, width, height) {
  const max = Math.max(...rows.map((r) => Math.max(r.income, r.spent)), 1);
  const slot = width / rows.length;
  const barW = Math.min(22, slot / 3);
  const base = height - 22;
  const bars = rows.map((r, i) => {
    const x = i * slot + slot / 2;
    const ih = (r.income / max) * (height - 34);
    const sh = (r.spent / max) * (height - 34);
    return `
      <rect x="${x - barW - 2}" y="${base - ih}" width="${barW}" height="${ih}" rx="3" fill="#0f5257"><title>${r.month} income</title></rect>
      <rect x="${x + 2}" y="${base - sh}" width="${barW}" height="${sh}" rx="3" fill="#e0a32e"><title>${r.month} spent</title></rect>
      <text x="${x}" y="${height - 6}" text-anchor="middle" font-size="11" fill="#6b7a72">${r.month}</text>`;
  }).join("");
  return `<svg width="100%" viewBox="0 0 ${width} ${height}" role="img" aria-label="Income versus spending by month">${bars}<line x1="0" y1="${base}" x2="${width}" y2="${base}" stroke="#e6ddcb"/></svg>`;
}

export function progressBar(percent, color) {
  const clamped = Math.max(0, Math.min(100, percent));
  return `<div class="bar"><span style="width:${clamped}%;background:${color}"></span></div>`;
}
