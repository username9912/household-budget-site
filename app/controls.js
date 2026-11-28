// Custom form controls for HearthLedger, drawn in the same system as
// the cards: dark glass panels, one ember accent, the hand-drawn icon
// set. The browser's own widgets (number spinners, date popups,
// select lists) paint white and flat on a dark page, so every control
// here replaces them while keeping the same ids, values and events.
// Hidden native inputs stay in the markup, so the section code reads
// and writes figures exactly as before. Copy rules match views.js:
// no em dashes, short sentences, numbers first.

import { icon, iconTile } from "./icons.js";

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n) { return String(n).padStart(2, "0"); }

export function isoOf(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }

export function parseIso(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return { y, m: m - 1, d };
}

export function fmtDateFull(iso) {
  const p = parseIso(iso);
  if (!p) return "Pick a date";
  return `${p.d} ${MONTHS_SHORT[p.m]} ${p.y}`;
}

/* ---------------- Markup helpers ---------------- */

// A number field with its own stepper: two small chevron buttons in a
// dark well at the right edge. The native spinner is removed in CSS.
export function numField(attrs) {
  return `<div class="num-field"><input ${attrs}><span class="stepper" aria-hidden="false">` +
    `<button type="button" class="step-btn" data-step="up" tabindex="-1" aria-label="Increase">${icon("chevronUp", 12)}</button>` +
    `<button type="button" class="step-btn" data-step="down" tabindex="-1" aria-label="Decrease">${icon("chevronDown", 12)}</button>` +
    `</span></div>`;
}

// A date field: a hidden input carries the ISO value the section code
// reads; the button shows the date in words and opens the calendar.
export function dateField(id, value, ariaLabel = "Date") {
  return `<div class="date-field" data-date-field>` +
    `<input type="hidden" id="${id}" value="${value}">` +
    `<button type="button" class="date-btn" data-date-btn aria-label="${ariaLabel}: ${fmtDateFull(value)}" aria-haspopup="dialog">` +
    `<span class="date-btn-text">${fmtDateFull(value)}</span>${icon("calendar", 17)}</button></div>`;
}

// A select field: the native select stays hidden as the value holder;
// the button and listbox do the showing. Options may carry a category
// so each row wears its icon tile, like the tables do.
export function selectField(id, options, selected, ariaLabel = "") {
  const current = options.find((o) => o.value === selected) || options[0];
  const opts = options.map((o) =>
    `<option value="${o.value}" ${o.value === selected ? "selected" : ""}>${o.label}</option>`).join("");
  const face = current && current.category
    ? `${iconTile(current.category, 22)}<span>${current.label}</span>`
    : `<span>${current ? current.label : ""}</span>`;
  const tiles = options.filter((o) => o.category).map((o) =>
    `<span hidden data-tile-for="${o.value}">${iconTile(o.category, 22)}</span>`).join("");
  return `<div class="select-field" data-select-field>` +
    `<select id="${id}" class="native-hidden" tabindex="-1" aria-hidden="true">${opts}</select>` +
    tiles +
    `<button type="button" class="select-btn" data-select-btn aria-haspopup="listbox" aria-expanded="false" ${ariaLabel ? `aria-label="${ariaLabel}"` : ""}>` +
    `<span class="select-face">${face}</span>${icon("chevronDown", 16)}</button></div>`;
}

/* ---------------- Shared popover ---------------- */

let popEl = null;
let popAnchor = null;
let popOnClose = null;

function ensurePop() {
  if (!popEl) {
    popEl = document.createElement("div");
    popEl.className = "ctl-pop";
    popEl.hidden = true;
    document.body.appendChild(popEl);
    document.addEventListener("pointerdown", (ev) => {
      if (popEl.hidden) return;
      if (!popEl.contains(ev.target) && popAnchor && !popAnchor.contains(ev.target)) closePop();
    }, true);
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !popEl.hidden) { closePop(); if (popAnchor) popAnchor.focus(); }
    });
    window.addEventListener("resize", () => { if (!popEl.hidden) closePop(); });
    window.addEventListener("scroll", (ev) => {
      if (!popEl.hidden && !popEl.contains(ev.target)) closePop();
    }, true);
  }
  return popEl;
}

function positionPop(anchor) {
  const el = ensurePop();
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight;
  let left = Math.min(r.left, window.innerWidth - w - 8);
  let top = r.bottom + 6;
  if (top + h > window.innerHeight - 8) top = r.top - h - 6;
  el.style.left = Math.max(8, left) + "px";
  el.style.top = Math.max(8, top) + "px";
  el.style.minWidth = Math.max(r.width, 200) + "px";
}

function openPop(anchor, html, onClose) {
  const el = ensurePop();
  popAnchor = anchor;
  popOnClose = onClose || null;
  el.innerHTML = html;
  el.hidden = false;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  positionPop(anchor);
  return el;
}

export function closePop() {
  if (!popEl || popEl.hidden) return;
  popEl.hidden = true;
  popEl.classList.remove("show");
  popEl.innerHTML = "";
  if (popAnchor && popAnchor.dataset) popAnchor.setAttribute("aria-expanded", "false");
  popAnchor = null;
  if (popOnClose) { const fn = popOnClose; popOnClose = null; fn(); }
}

/* ---------------- Calendar ---------------- */

function calendarHtml(view, selectedIso, todayIso) {
  const { y, m } = view;
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const prevDays = new Date(y, m, 0).getDate();
  let cells = "";
  for (let i = 0; i < 42; i++) {
    let day, yy = y, mm = m, dim = false;
    if (i < first) { day = prevDays - first + 1 + i; mm = m - 1; dim = true; }
    else if (i >= first + days) { day = i - first - days + 1; mm = m + 1; dim = true; }
    else day = i - first + 1;
    if (mm < 0) { mm = 11; yy = y - 1; }
    if (mm > 11) { mm = 0; yy = y + 1; }
    const iso = isoOf(yy, mm, day);
    const cls = ["cal-day", dim ? "dim" : "", iso === selectedIso ? "sel" : "", iso === todayIso ? "today" : ""].join(" ").trim();
    cells += `<button type="button" class="${cls}" data-day="${iso}" aria-label="${day} ${MONTHS[mm]} ${yy}" ${iso === selectedIso ? 'aria-pressed="true"' : ""}>${day}</button>`;
  }
  return `<div class="cal" role="dialog" aria-label="Choose a date">
    <div class="cal-head">
      <button type="button" class="cal-nav" data-cal="-1" aria-label="Previous month">${icon("chevronLeft", 15)}</button>
      <span class="cal-title">${MONTHS[m]} ${y}</span>
      <button type="button" class="cal-nav" data-cal="1" aria-label="Next month">${icon("chevronRight", 15)}</button>
    </div>
    <div class="cal-week">${WEEKDAYS.map((w) => `<span>${w}</span>`).join("")}</div>
    <div class="cal-grid">${cells}</div>
  </div>`;
}

function wireDateField(wrap) {
  const btn = wrap.querySelector("[data-date-btn]");
  const input = wrap.querySelector('input[type="hidden"]');
  if (!btn || !input || btn.dataset.wired) return;
  btn.dataset.wired = "1";
  btn.addEventListener("click", () => {
    const sel = parseIso(input.value) || { y: 2026, m: 10, d: 28 };
    const today = new Date();
    const todayIso = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
    let view = { y: sel.y, m: sel.m };
    const render = () => {
      const el = openPop(btn, calendarHtml(view, input.value, todayIso));
      el.querySelectorAll("[data-cal]").forEach((nav) => nav.addEventListener("click", () => {
        const step = Number(nav.dataset.cal);
        view = { y: view.y + Math.floor((view.m + step) / 12), m: ((view.m + step) % 12 + 12) % 12 };
        render();
      }));
      el.querySelectorAll("[data-day]").forEach((dayBtn) => {
        dayBtn.addEventListener("click", () => {
          input.value = dayBtn.dataset.day;
          btn.querySelector(".date-btn-text").textContent = fmtDateFull(input.value);
          btn.setAttribute("aria-label", `Date: ${fmtDateFull(input.value)}`);
          input.dispatchEvent(new Event("change", { bubbles: true }));
          closePop();
          btn.focus();
        });
        dayBtn.addEventListener("keydown", (ev) => {
          const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
          if (!(ev.key in moves)) return;
          ev.preventDefault();
          const p = parseIso(dayBtn.dataset.day);
          const next = new Date(p.y, p.m, p.d + moves[ev.key]);
          view = { y: next.getFullYear(), m: next.getMonth() };
          render();
          const target = ensurePop().querySelector(`[data-day="${isoOf(next.getFullYear(), next.getMonth(), next.getDate())}"]`);
          if (target) target.focus();
        });
      });
    };
    render();
    const selBtn = ensurePop().querySelector(".cal-day.sel") || ensurePop().querySelector(".cal-day:not(.dim)");
    if (selBtn) selBtn.focus();
  });
}

/* ---------------- Listbox ---------------- */

function wireSelectField(wrap) {
  const btn = wrap.querySelector("[data-select-btn]");
  const select = wrap.querySelector("select");
  if (!btn || !select || btn.dataset.wired) return;
  btn.dataset.wired = "1";
  const open = () => {
    btn.setAttribute("aria-expanded", "true");
    const opts = [...select.options].map((o) => {
      const catId = o.value;
      return { value: catId, label: o.textContent };
    });
    const html = `<div class="listbox" role="listbox">${opts.map((o) => {
      const sel = o.value === select.value;
      return `<button type="button" class="lb-opt ${sel ? "sel" : ""}" role="option" aria-selected="${sel}" data-value="${o.value}"><span class="lb-label">${o.label}</span>${sel ? icon("check", 15) : ""}</button>`;
    }).join("")}</div>`;
    const el = openPop(btn, html, () => btn.setAttribute("aria-expanded", "false"));
    // Category rows wear their icon tile, matching the tables.
    el.querySelectorAll(".lb-opt").forEach((opt) => {
      const tile = wrap.querySelector(`[data-tile-for="${opt.dataset.value}"]`);
      if (tile && tile.firstElementChild) opt.querySelector(".lb-label").before(tile.firstElementChild.cloneNode(true));
    });
    const choose = (opt) => {
      select.value = opt.dataset.value;
      const chosen = select.options[select.selectedIndex];
      const face = btn.querySelector(".select-face");
      const tile = wrap.querySelector(`[data-tile-for="${select.value}"]`);
      face.innerHTML = (tile && tile.firstElementChild ? tile.firstElementChild.outerHTML : "") + `<span>${chosen.textContent}</span>`;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      closePop();
      btn.focus();
    };
    const optBtns = [...el.querySelectorAll(".lb-opt")];
    optBtns.forEach((opt, i) => {
      opt.addEventListener("click", () => choose(opt));
      opt.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown") { ev.preventDefault(); (optBtns[i + 1] || optBtns[0]).focus(); }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); (optBtns[i - 1] || optBtns[optBtns.length - 1]).focus(); }
        else if (ev.key === "Home") { ev.preventDefault(); optBtns[0].focus(); }
        else if (ev.key === "End") { ev.preventDefault(); optBtns[optBtns.length - 1].focus(); }
        else if (ev.key === "Tab") closePop();
        else if (/^[a-z0-9]$/i.test(ev.key)) {
          const hit = optBtns.find((o) => o.textContent.trim().toLowerCase().startsWith(ev.key.toLowerCase()));
          if (hit) hit.focus();
        }
      });
    });
    const current = el.querySelector(".lb-opt.sel") || optBtns[0];
    if (current) current.focus();
  };
  btn.addEventListener("click", open);
  btn.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); open(); }
  });
}

/* ---------------- Steppers ---------------- */

function wireNumField(wrap) {
  const input = wrap.querySelector("input");
  if (!input || wrap.dataset.wired) return;
  wrap.dataset.wired = "1";
  wrap.querySelectorAll("[data-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.step === "up") input.stepUp(); else input.stepDown();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.focus();
    });
  });
}

/* ---------------- Confirm dialog ---------------- */

let modalEl = null;

export function confirmDialog({ title, body, confirmLabel = "Delete" }) {
  return new Promise((resolve) => {
    if (modalEl) modalEl.remove();
    modalEl = document.createElement("div");
    modalEl.className = "modal-overlay";
    modalEl.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-label="${title}">
      <div class="modal-head"><span class="modal-tile">${icon("trash", 20)}</span><h2>${title}</h2></div>
      <div class="modal-body">${body}</div>
      <div class="modal-actions">
        <button type="button" class="quiet" data-act="cancel">Cancel</button>
        <button type="button" class="danger-solid" data-act="confirm">${confirmLabel}</button>
      </div>
    </div>`;
    document.body.appendChild(modalEl);
    const cancelBtn = modalEl.querySelector('[data-act="cancel"]');
    const confirmBtn = modalEl.querySelector('[data-act="confirm"]');
    const done = (value) => {
      modalEl.remove();
      modalEl = null;
      document.removeEventListener("keydown", onKey, true);
      resolve(value);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); done(false); }
      if (ev.key === "Tab") {
        const focusables = [cancelBtn, confirmBtn];
        const idx = focusables.indexOf(document.activeElement);
        ev.preventDefault();
        focusables[(idx + (ev.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    cancelBtn.addEventListener("click", () => done(false));
    confirmBtn.addEventListener("click", () => done(true));
    modalEl.addEventListener("pointerdown", (ev) => { if (ev.target === modalEl) done(false); });
    cancelBtn.focus();
  });
}

/* ---------------- Toast ---------------- */

let toastTimer = null;

export function toast(message, { actionLabel = "", onAction = null } = {}) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="toast-check">${icon("check", 15)}</span><span class="toast-text">${message}</span>` +
    (actionLabel ? `<button type="button" class="toast-action">${actionLabel}</button>` : "") +
    `<button type="button" class="toast-x" aria-label="Dismiss">${icon("x", 13)}</button>`;
  document.body.appendChild(el);
  void el.offsetWidth;
  el.classList.add("show");
  const dismiss = () => { el.classList.remove("show"); setTimeout(() => el.remove(), 220); };
  el.querySelector(".toast-x").addEventListener("click", dismiss);
  if (actionLabel && onAction) {
    el.querySelector(".toast-action").addEventListener("click", () => { onAction(); dismiss(); });
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(dismiss, 6000);
}

/* ---------------- Field errors ---------------- */

export function fieldError(input, message) {
  if (!input) return;
  clearFieldError(input);
  input.classList.add("invalid");
  input.setAttribute("aria-invalid", "true");
  const msg = document.createElement("p");
  msg.className = "field-msg";
  msg.setAttribute("role", "alert");
  msg.textContent = message;
  const anchor = input.closest(".num-field, .date-field, .select-field") || input;
  anchor.after(msg);
  input.addEventListener("input", () => clearFieldError(input), { once: true });
  input.focus();
}

export function clearFieldError(input) {
  if (!input) return;
  input.classList.remove("invalid");
  input.removeAttribute("aria-invalid");
  const anchor = input.closest(".num-field, .date-field, .select-field") || input;
  const next = anchor.nextElementSibling;
  if (next && next.classList.contains("field-msg")) next.remove();
}

/* ---------------- Enhance pass ---------------- */

// Wires every custom control in the freshly rendered section. Called
// at the end of each bind function; safe to call more than once.
export function enhanceControls() {
  document.querySelectorAll(".num-field").forEach(wireNumField);
  document.querySelectorAll("[data-date-field]").forEach(wireDateField);
  document.querySelectorAll("[data-select-field]").forEach(wireSelectField);
}
