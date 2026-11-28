// State store: loads the household figures, persists every change to
// localStorage, and offers the totals each section needs.

import { SEED, categoryById } from "./data.js";

const STORAGE_KEY = "hearthledger-v1";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export const state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    // Storage unavailable (private mode): fall back to the seed figures.
  }
  return clone(SEED);
}

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // Keep the site working in memory when storage is blocked.
  }
}

export function nextId(prefix) {
  return prefix + Date.now().toString(36) + Math.floor(Math.random() * 999);
}

export function money(value) {
  return "$" + Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function totalSpent() {
  return state.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
}

export function spentByCategory() {
  const totals = new Map();
  for (const e of state.expenses) {
    totals.set(e.category, (totals.get(e.category) || 0) + Number(e.amount || 0));
  }
  return [...totals.entries()]
    .map(([id, amount]) => ({ category: categoryById(id), amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function spentByBucket() {
  const buckets = { needs: 0, wants: 0, savings: 0 };
  for (const e of state.expenses) {
    buckets[categoryById(e.category).bucket] += Number(e.amount || 0);
  }
  return buckets;
}

export function savingsRate() {
  if (!state.income) return 0;
  return Math.max(0, (state.income - totalSpent()) / state.income);
}

export function billsTotal() {
  return state.bills.reduce((sum, b) => sum + Number(b.amount || 0), 0);
}

export function unpaidBillsTotal() {
  return state.bills.filter((b) => !b.paid).reduce((sum, b) => sum + Number(b.amount || 0), 0);
}
