export const P = [
  "#F4845F","#F7B731","#26de81","#45aaf2","#a55eea",
  "#fd9644","#fc5c65","#2bcbba","#4b7bec","#fed330",
  "#eb3b5a","#0fb9b1",
]

export const TIP = {
  background: "#1a1f2e",
  border: "1px solid #2a3350",
  borderRadius: 8,
  color: "#e0e6f0",
  fontSize: 12,
}

export const bg     = "#0d1117"
export const card   = "#161b27"
export const border = "#1e2740"
export const sub    = "#8892a4"
export const txt    = "#e0e6f0"

export const fmt = (n: number | null | undefined): string => {
  if (n == null || isNaN(n)) return "—"
  return `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export const fmtS = (n: number): string => {
  if (!n) return "$0"
  if (Math.abs(n) >= 1000) return `$${(n / 1000).toFixed(1)}k`
  return fmt(n)
}

export const ACC_TYPES: Record<string, { label: string; asset: boolean; icon: string; color: string }> = {
  checking:  { label: "Checking",    asset: true,  icon: "🏦", color: "#45aaf2" },
  savings:   { label: "Savings",     asset: true,  icon: "💰", color: "#26de81" },
  brokerage: { label: "Brokerage",   asset: true,  icon: "📈", color: "#a55eea" },
  credit:    { label: "Credit Card", asset: false, icon: "💳", color: "#fc5c65" },
  loan:      { label: "Loan",        asset: false, icon: "🏠", color: "#F4845F" },
  other:     { label: "Other",       asset: true,  icon: "📋", color: "#8892a4" },
}

export const TABS = [
  "Overview","Trends","Categories","Cashflow",
  "Transactions","Goals","Net Worth","Insights",
]

export const FREQ_COLOR: Record<string, string> = {
  Monthly:    "#45aaf2",
  Weekly:     "#F7B731",
  "Bi-Weekly":"#fd9644",
  Annual:     "#a55eea",
  Daily:      "#fc5c65",
  Quarterly:  "#26de81",
}
