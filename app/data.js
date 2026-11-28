// Seed figures for the Rivera household, used the first time the site opens.
// Every number here is a realistic monthly household figure in dollars.
// Each category carries its own two-stop gradient hue and its icon mark,
// so the same colour and glyph follow it through the dashboard bars, the
// Entries pills, the Plan table and the Sankey. Each category also
// carries its monthly budget, which the pace bars measure against.

export const CATEGORIES = [
  { id: "housing", label: "Housing", icon: "home", hueA: "#818CF8", hueB: "#6366F1", bucket: "needs", budget: 1500 },
  { id: "groceries", label: "Groceries", icon: "basket", hueA: "#4ADE80", hueB: "#22C55E", bucket: "needs", budget: 600 },
  { id: "transport", label: "Transport", icon: "car", hueA: "#38BDF8", hueB: "#0EA5E9", bucket: "needs", budget: 200 },
  { id: "utilities", label: "Utilities", icon: "bolt", hueA: "#FACC15", hueB: "#F59E0B", bucket: "needs", budget: 250 },
  { id: "health", label: "Health", icon: "heartPulse", hueA: "#C084FC", hueB: "#A855F7", bucket: "needs", budget: 100 },
  { id: "dining", label: "Dining out", icon: "utensils", hueA: "#FB7185", hueB: "#F43F5E", bucket: "wants", budget: 200 },
  { id: "fun", label: "Entertainment", icon: "ticket", hueA: "#F472B6", hueB: "#EC4899", bucket: "wants", budget: 100 },
  { id: "shopping", label: "Shopping", icon: "bag", hueA: "#2DD4BF", hueB: "#14B8A6", bucket: "wants", budget: 150 },
  { id: "savings", label: "Savings", icon: "piggy", hueA: "#34D399", hueB: "#10B981", bucket: "savings", budget: 970 },
];

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

export const SEED = {
  income: 4850,
  expenses: [
    { id: "e1", name: "Rent, Maple Street flat", amount: 1450, category: "housing", date: "2026-11-01" },
    { id: "e2", name: "Weekly groceries, Market Basket", amount: 168.4, category: "groceries", date: "2026-11-03" },
    { id: "e3", name: "Electricity bill", amount: 96.2, category: "utilities", date: "2026-11-05" },
    { id: "e4", name: "Fuel for the car", amount: 62, category: "transport", date: "2026-11-06" },
    { id: "e5", name: "Weekly groceries, Market Basket", amount: 154.75, category: "groceries", date: "2026-11-10" },
    { id: "e6", name: "Dinner with friends, Casa Verde", amount: 74, category: "dining", date: "2026-11-12" },
    { id: "e7", name: "Internet, fibre plan", amount: 59.99, category: "utilities", date: "2026-11-14" },
    { id: "e8", name: "Pharmacy, prescriptions", amount: 38.5, category: "health", date: "2026-11-15" },
    { id: "e9", name: "Cinema tickets x2", amount: 28, category: "fun", date: "2026-11-16" },
    { id: "e10", name: "Weekly groceries, Market Basket", amount: 171.3, category: "groceries", date: "2026-11-17" },
    { id: "e11", name: "Winter boots for Sofia", amount: 89, category: "shopping", date: "2026-11-19" },
    { id: "e12", name: "Monthly savings transfer", amount: 400, category: "savings", date: "2026-11-20" },
    { id: "e13", name: "Bus passes x2", amount: 96, category: "transport", date: "2026-11-21" },
    { id: "e14", name: "Water bill", amount: 44.6, category: "utilities", date: "2026-11-22" },
  ],
  bills: [
    { id: "b1", name: "Rent, Maple Street flat", amount: 1450, dueDay: 1, paid: true },
    { id: "b2", name: "Electricity, City Power", amount: 96.2, dueDay: 5, paid: true },
    { id: "b3", name: "Internet, fibre plan", amount: 59.99, dueDay: 14, paid: true },
    { id: "b4", name: "Water, City Water", amount: 44.6, dueDay: 22, paid: false },
    { id: "b5", name: "Mobile phones x2", amount: 78, dueDay: 24, paid: false },
    { id: "b6", name: "Home insurance", amount: 112.5, dueDay: 27, paid: false },
    { id: "b7", name: "Music streaming", amount: 11.99, dueDay: 28, paid: false },
    { id: "b8", name: "Gym membership", amount: 45, dueDay: 30, paid: false },
  ],
  goals: [
    { id: "g1", name: "Emergency fund (3 months)", target: 9000, saved: 5400 },
    { id: "g2", name: "Summer holiday in Lisbon", target: 2600, saved: 1150 },
    { id: "g3", name: "New washing machine", target: 850, saved: 620 },
  ],
  // Six months of household history. "spent" is everything that went
  // out, savings transfer included; "saved" is the transfer alone, so
  // went-out spending is spent minus saved. "billsDue" is what was
  // still unpaid when each month closed. These feed the KPI
  // sparklines and the month chart.
  history: [
    { month: "Jun", income: 4600, spent: 3980, saved: 300, billsDue: 310 },
    { month: "Jul", income: 4600, spent: 4210, saved: 250, billsDue: 285 },
    { month: "Aug", income: 4725, spent: 3890, saved: 350, billsDue: 340 },
    { month: "Sep", income: 4725, spent: 4055, saved: 350, billsDue: 265 },
    { month: "Oct", income: 4850, spent: 3760, saved: 350, billsDue: 298 },
  ],
  debt: { balance: 6800, apr: 19.9, payment: 210, extra: 90 },
};
