// Inline SVG icon system for HearthLedger. One hand-drawn set: 24px
// viewBox, 1.8px stroke, round caps and joins, no fill except the two
// delta triangles. Every category, bill and goal carries its own mark,
// drawn in its own hue inside a gradient tile, so a row reads at a
// glance on the dashboard, in Entries, in the Plan table and in the
// Sankey legend. No icon font, no library, no network.

const PATHS = {
  // Category marks
  home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 9.8V20h12V9.8"/><path d="M10 20v-5h4v5"/>',
  basket: '<path d="M5 9.5 8.5 4M19 9.5 15.5 4"/><path d="M3.5 9.5h17l-1.6 9.2a2 2 0 0 1-2 1.8H7.1a2 2 0 0 1-2-1.8L3.5 9.5Z"/><path d="M9 13v3.5M15 13v3.5"/>',
  car: '<path d="M4.5 16.5 6 10.8A2 2 0 0 1 7.9 9.3h8.2a2 2 0 0 1 1.9 1.5l1.5 5.7"/><path d="M3.5 16.5h17"/><path d="M5.5 20v-3.5M18.5 20v-3.5"/><circle cx="7.5" cy="13.5" r="0.6" fill="currentColor" stroke="none"/><circle cx="16.5" cy="13.5" r="0.6" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M13 3 5.5 13.5H11L9.8 21 18.5 10H13L13 3Z"/>',
  heartPulse: '<path d="M12 20.2S4.5 15.6 4.5 10.3A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.3-7.5 9.9-7.5 9.9Z"/><path d="M7 12h2.6l1.2-2 1.6 3.4 1.1-1.4H17"/>',
  utensils: '<path d="M7 3.5V10M5 3.5V7a2 2 0 0 0 4 0V3.5"/><path d="M7 10v10.5"/><path d="M17 3.5c-1.4 1.6-2 3.6-2 5.6 0 1.9.8 2.9 2 2.9v8.5"/><path d="M17 3.5V12"/>',
  ticket: '<path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.2a2.3 2.3 0 0 0 0 4.6V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.2a2.3 2.3 0 0 0 0-4.6V8Z"/><path d="M14.5 8.5v7" stroke-dasharray="2.2 2.4"/>',
  bag: '<path d="M5.5 8h13l-1 11a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8l-1-11Z"/><path d="M9 10.5V6.8a3 3 0 0 1 6 0v3.7"/>',
  piggy: '<path d="M5.5 12.5a6.8 5.6 0 1 1 13.6 0c0 3-3 5.5-6.8 5.5S5.5 15.5 5.5 12.5Z"/><path d="M17.2 10.2c.9-.3 1.8.1 2.1.9"/><path d="M8.6 7.4c-.5-1-.2-2.1.7-2.7.8.6 1.2 1.6 1 2.6"/><circle cx="9.6" cy="11.6" r="0.7" fill="currentColor" stroke="none"/><path d="M11 18v2M15.5 18v2"/><path d="M12.5 4.2h3"/>',
  // Bill marks
  drop: '<path d="M12 3.8c2.8 3.4 5.5 6.6 5.5 10a5.5 5.5 0 1 1-11 0c0-3.4 2.7-6.6 5.5-10Z"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M10.8 17.8h2.4"/>',
  shield: '<path d="M12 3.5 5 5.8v5.4c0 4.4 2.9 7.4 7 9.3 4.1-1.9 7-4.9 7-9.3V5.8L12 3.5Z"/><path d="m9 11.8 2.1 2.1 3.9-4.1"/>',
  play: '<rect x="4" y="5.5" width="16" height="13" rx="3"/><path d="m10.5 9.5 4.5 2.5-4.5 2.5v-5Z"/>',
  wifi: '<path d="M4.5 10.5a11 11 0 0 1 15 0M7.2 13.6a7.2 7.2 0 0 1 9.6 0M9.9 16.6a3.4 3.4 0 0 1 4.2 0"/><circle cx="12" cy="19.2" r="1" fill="currentColor" stroke="none"/>',
  activity: '<path d="M3.5 12h4l2.2-5.5 3.4 10 2.2-4.5h5.2"/>',
  receipt: '<path d="M6 3.5h12V20l-2-1.4-2 1.4-2-1.4L10 20l-2-1.4L6 20V3.5Z"/><path d="M9 8h6M9 11.5h6"/>',
  // Goal marks
  plane: '<path d="M20.5 12 3.8 4.6l3.4 6.4-3.4 6.4L20.5 12Z"/><path d="M7.2 11h13.3"/>',
  washer: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><circle cx="12" cy="13.5" r="4.2"/><path d="M8.4 12.6a4.2 4.2 0 0 0 7.2 0"/><path d="M8 6.6h.01M16 6.6h.01"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  banknote: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5h.01M18 14.5h.01"/>',
  card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  // UI marks
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flame: '<path d="M12 3.5c.8 2.8-.6 4.4-1.9 5.9C8.8 11 7.8 12.4 7.8 14.3A4.4 4.4 0 0 0 12.2 18.7a4.4 4.4 0 0 0 4.4-4.4c0-1.4-.6-2.6-1.4-3.7-.5.7-1.1 1.2-1.9 1.5.3-2.9-.1-6-1.3-8.6Z"/>',
  triUp: '<path d="M12 6.5 18 17H6L12 6.5Z" fill="currentColor" stroke="none"/>',
  triDown: '<path d="M12 17.5 6 7h12L12 17.5Z" fill="currentColor" stroke="none"/>',
  arrowRight: '<path d="M4.5 12h15M14.5 6.5 20 12l-5.5 5.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M7.5 14h3M7.5 17.5h3M13.5 14h3"/>',
  chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
  chevronUp: '<path d="m6 14.5 6-6 6 6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3V6"/><path d="M6.5 6.5 7.4 19a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9l.9-12.5"/><path d="M10 10.5v6M14 10.5v6"/>',
  undo: '<path d="M8.5 6 4.5 10l4 4"/><path d="M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>',
  alert: '<path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10v4.5M12 17.4h.01"/>',
};

export function icon(name, size = 20) {
  const body = PATHS[name] || PATHS.receipt;
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

// A category tile: the category's gradient at low strength behind its
// icon in the full hue. One component, used at 40px on the dashboard
// and smaller in tables, so a category looks the same everywhere.
export function iconTile(cat, size = 40) {
  const iconSize = Math.round(size * 0.55);
  return `<span class="icon-tile" style="--tile-a:${cat.hueA};--tile-b:${cat.hueB};width:${size}px;height:${size}px;color:${cat.hueA}">${icon(cat.icon, iconSize)}</span>`;
}

const BILL_ICONS = [
  [/water/i, "drop", "#38BDF8", "#0EA5E9"],
  [/mobile|phone/i, "phone", "#C084FC", "#A855F7"],
  [/insurance/i, "shield", "#818CF8", "#6366F1"],
  [/stream|music|video/i, "play", "#F472B6", "#EC4899"],
  [/internet|wifi|broadband/i, "wifi", "#2DD4BF", "#14B8A6"],
  [/electric|power/i, "bolt", "#FACC15", "#F59E0B"],
  [/rent|mortgage/i, "home", "#818CF8", "#6366F1"],
  [/gym|fitness/i, "activity", "#FB7185", "#F43F5E"],
];

export function billTile(name, size = 36) {
  const hit = BILL_ICONS.find(([re]) => re.test(name || ""));
  const [, mark, a, b] = hit || [null, "receipt", "#9AA3B8", "#64748B"];
  const iconSize = Math.round(size * 0.55);
  return `<span class="icon-tile" style="--tile-a:${a};--tile-b:${b};width:${size}px;height:${size}px;color:${a}">${icon(mark, iconSize)}</span>`;
}

const GOAL_ICONS = [
  [/emergency|fund|safety/i, "shield", "#34D399", "#10B981"],
  [/holiday|trip|travel|lisbon|vacation/i, "plane", "#38BDF8", "#0EA5E9"],
  [/wash|machine|appliance|fridge/i, "washer", "#C084FC", "#A855F7"],
];

// The icon and gradient a savings goal gets, from its name. Exported so
// progress bars and rings can use the same gradient as the goal's tile.
export function goalMark(name) {
  const hit = GOAL_ICONS.find(([re]) => re.test(name || ""));
  const [, mark, a, b] = hit || [null, "target", "#FFC24B", "#FF7A59"];
  return { mark, a, b };
}

export function goalTile(name, size = 40) {
  const { mark, a, b } = goalMark(name);
  const iconSize = Math.round(size * 0.55);
  return `<span class="icon-tile" style="--tile-a:${a};--tile-b:${b};width:${size}px;height:${size}px;color:${a}">${icon(mark, iconSize)}</span>`;
}
