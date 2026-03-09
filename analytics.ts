import type {
  Transaction, Summary, TimeSeriesEntry, MonthData,
  CashflowEntry, RecurringItem, Insight,
} from "../types"
import { fmt } from "../theme"
import { NATIONAL } from "../data/constants"

export function buildSummary(txs: Transaction[]): Summary {
  const exp = txs.filter(t => t.type === "expense")
  const inc = txs.filter(t => t.type === "income")
  const te = exp.reduce((s, t) => s + t.amount, 0)
  const ti = inc.reduce((s, t) => s + t.amount, 0)
  const cats: Record<string, { total: number; count: number; amounts: number[] }> = {}
  exp.forEach(t => {
    if (!cats[t.category]) cats[t.category] = { total: 0, count: 0, amounts: [] }
    cats[t.category].total += t.amount
    cats[t.category].count++
    cats[t.category].amounts.push(t.amount)
  })
  const categories = Object.entries(cats)
    .map(([cat, v]) => ({
      category: cat,
      total: v.total,
      count: v.count,
      pct: te > 0 ? (v.total / te) * 100 : 0,
      avg: v.total / v.count,
      max: Math.max(...v.amounts),
    }))
    .sort((a, b) => b.total - a.total)
  return {
    totalExpense: te, totalIncome: ti, net: ti - te, categories,
    savingsRate: ti > 0 ? ((ti - te) / ti) * 100 : null,
  }
}

export function buildTimeSeries(txs: Transaction[]): TimeSeriesEntry[] {
  const bd: Record<string, number> = {}
  txs.filter(t => t.date && t.type === "expense").forEach(t => {
    const k = t.date!.toISOString().slice(0, 10)
    bd[k] = (bd[k] || 0) + t.amount
  })
  const s = Object.entries(bd).sort((a, b) => a[0].localeCompare(b[0]))
  let c = 0
  return s.map(([date, amount]) => {
    c += amount
    return { date, amount: +amount.toFixed(2), cumulative: +c.toFixed(2) }
  })
}

export function buildMonthly(txs: Transaction[]): MonthData[] {
  const m: Record<string, MonthData & { cats: Record<string, number> }> = {}
  txs.forEach(t => {
    const k = t.month_label || "Unknown"
    if (!m[k]) m[k] = { month: k, expenses: 0, income: 0, count: 0, cats: {}, net: 0, topCat: "" }
    if (t.type === "expense") {
      m[k].expenses += t.amount
      m[k].count++
      m[k].cats[t.category] = (m[k].cats[t.category] || 0) + t.amount
    }
    if (t.type === "income") m[k].income += t.amount
  })
  return Object.values(m)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(mo => ({
      ...mo,
      net: mo.income - mo.expenses,
      topCat: Object.entries(mo.cats).sort((a, b) => b[1] - a[1])[0]?.[0] || "",
    }))
}

export function buildCategoryMoM(txs: Transaction[]): {
  data: Record<string, Record<string, number>>
  months: string[]
} {
  const data: Record<string, Record<string, number>> = {}
  txs.filter(t => t.type === "expense").forEach(t => {
    if (!data[t.category]) data[t.category] = {}
    data[t.category][t.month_label] = (data[t.category][t.month_label] || 0) + t.amount
  })
  const months = [...new Set(txs.map(t => t.month_label).filter(Boolean))].sort()
  return { data, months }
}

export function buildHeatmap(txs: Transaction[]): Record<string, Record<string, number>> {
  const d: Record<string, Record<string, number>> = {}
  txs.filter(t => t.type === "expense").forEach(t => {
    if (!d[t.category]) d[t.category] = {}
    d[t.category][t.month_label] = (d[t.category][t.month_label] || 0) + t.amount
  })
  return d
}

export function buildCashflow(txs: Transaction[]): CashflowEntry[] {
  const bm: Record<string, { month: string; income: number; expenses: number }> = {}
  txs.forEach(t => {
    const k = t.month_label || (t.date
      ? `${t.date.getFullYear()}-${String(t.date.getMonth() + 1).padStart(2, "0")}`
      : null)
    if (!k) return
    if (!bm[k]) bm[k] = { month: k, income: 0, expenses: 0 }
    if (t.type === "income") bm[k].income += t.amount
    if (t.type === "expense") bm[k].expenses += t.amount
  })
  return Object.values(bm)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map(m => ({
      ...m,
      savings: +(m.income - m.expenses).toFixed(2),
      savingsRate: m.income > 0 ? +((m.income - m.expenses) / m.income * 100).toFixed(1) : null,
    }))
}

export function detectRecurring(txs: Transaction[]): RecurringItem[] {
  const groups: Record<string, { label: string; category: string; txs: Transaction[] }> = {}
  txs.filter(t => t.type === "expense" && t.date).forEach(t => {
    const buck = Math.round(t.amount / 2) * 2
    const k = `${(t.merchant || t.category || "").toLowerCase()}::${buck}`
    if (!groups[k]) groups[k] = { label: t.merchant || t.category, category: t.category, txs: [] }
    groups[k].txs.push(t)
  })
  const out: RecurringItem[] = []
  Object.values(groups).forEach(g => {
    if (g.txs.length < 2) return
    const sorted = [...g.txs].sort((a, b) => a.date!.getTime() - b.date!.getTime())
    const gaps: number[] = []
    for (let i = 1; i < sorted.length; i++)
      gaps.push((sorted[i].date!.getTime() - sorted[i - 1].date!.getTime()) / (1000 * 60 * 60 * 24))
    const avg = gaps.reduce((s, v) => s + v, 0) / gaps.length
    const std = Math.sqrt(gaps.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / gaps.length)
    if (std > 7) return
    let freq = "Unknown"
    if (avg <= 2) freq = "Daily"
    else if (avg >= 6 && avg <= 8) freq = "Weekly"
    else if (avg >= 13 && avg <= 16) freq = "Bi-Weekly"
    else if (avg >= 28 && avg <= 33) freq = "Monthly"
    else if (avg >= 88 && avg <= 95) freq = "Quarterly"
    else if (avg >= 355) freq = "Annual"
    else return
    const avgAmt = g.txs.reduce((s, t) => s + t.amount, 0) / g.txs.length
    const last = sorted.at(-1)!.date!
    const next = new Date(last.getTime() + avg * 24 * 60 * 60 * 1000)
    out.push({
      label: g.label, category: g.category, avgAmount: +avgAmt.toFixed(2),
      frequency: freq, occurrences: g.txs.length, nextExpected: next, avgGapDays: +avg.toFixed(1),
    })
  })
  return out.sort((a, b) => b.avgAmount - a.avgAmount)
}

export function buildInsights(txs: Transaction[], summary: Summary, monthly: MonthData[]): Insight[] {
  const ins: Insight[] = []
  if (!summary || !txs.length) return ins

  const top = summary.categories[0]
  if (top) ins.push({
    color: "#F4845F", icon: "📊", label: "TOP SPEND", type: "info",
    text: `${top.category} dominates at ${top.pct.toFixed(1)}% of total expenses (${fmt(top.total)}).`,
    suggestion: `Consider setting a monthly budget cap for ${top.category}.`,
  })

  if (summary.savingsRate != null) {
    const sr = summary.savingsRate
    ins.push({
      color: sr >= 20 ? "#26de81" : sr >= 10 ? "#F7B731" : "#fc5c65",
      icon: sr >= 20 ? "💚" : sr >= 10 ? "⚠️" : "🚨",
      label: "SAVINGS RATE",
      type: sr >= 20 ? "positive" : sr >= 0 ? "warning" : "danger",
      text: `Savings rate is ${sr.toFixed(1)}% — ${summary.net >= 0 ? "surplus" : "deficit"} of ${fmt(Math.abs(summary.net))}.`,
      suggestion: sr < 10
        ? "Aim for a 20% savings rate. Try cutting discretionary categories first."
        : sr < 20
          ? "Push toward 20% by trimming your top 2 spending categories."
          : "Great! Move surplus into an emergency fund or investments.",
    })
  }

  if (monthly.length >= 2) {
    const last = monthly[monthly.length - 1], prev = monthly[monthly.length - 2]
    const chg = prev.expenses > 0 ? ((last.expenses - prev.expenses) / prev.expenses) * 100 : 0
    ins.push({
      color: chg > 10 ? "#fc5c65" : chg < -5 ? "#26de81" : "#F7B731",
      icon: chg > 0 ? "📈" : "📉",
      label: "MONTH-OVER-MONTH",
      type: chg > 10 ? "danger" : chg < 0 ? "positive" : "warning",
      text: `Expenses ${chg > 0 ? "rose" : "fell"} ${Math.abs(chg).toFixed(1)}% (${fmt(prev.expenses)} → ${fmt(last.expenses)}).`,
      suggestion: chg > 10
        ? `Spending jumped. Review what drove costs up in ${last.month}.`
        : chg < -5 ? `Nice reduction! Target ${fmt(last.expenses * 0.95)} next month.` : null,
    })
  }

  const subs = summary.categories.find(c => c.category === "Subscriptions")
  if (subs) ins.push({
    color: "#a55eea", icon: "🔁", label: "SUBSCRIPTIONS", type: "info",
    text: `Subscription burden: ${fmt(subs.total)} (${subs.pct.toFixed(1)}% of spend).`,
    suggestion: subs.pct > 10 ? "Over 10% in subscriptions. Cancel any unused in 30 days." : "Subscriptions look reasonable.",
  })

  const rent = summary.categories.find(c => c.category === "Rent")
  if (rent) ins.push({
    color: "#45aaf2", icon: "🏠", label: "HOUSING BURDEN", type: "info",
    text: `Rent: ${fmt(rent.total)} — ${rent.pct.toFixed(1)}% of total spend.`,
    suggestion: rent.pct > 35 ? "Housing exceeds 35% — consider roommates or refinancing." : null,
  })

  const concentration = summary.categories.slice(0, 3).reduce((s, c) => s + c.pct, 0)
  if (concentration > 65) ins.push({
    color: "#F7B731", icon: "⚡", label: "CONCENTRATION", type: "warning",
    text: `Top 3 categories = ${concentration.toFixed(0)}% of all spending.`,
    suggestion: `High concentration in ${summary.categories.slice(0, 3).map(c => c.category).join(", ")}.`,
  })

  if (summary.categories.length > 0) ins.push({
    color: "#2bcbba", icon: "✅", label: "LOWEST CATEGORY", type: "positive",
    text: `${summary.categories.at(-1)!.category} is your smallest at ${fmt(summary.categories.at(-1)!.total)}.`,
  })

  const nm = monthly.length || 1
  const yourMo = summary.totalExpense / nm
  const natMo = NATIONAL.monthlyTotal
  const diff = yourMo - natMo
  ins.push({
    color: "#4b7bec", icon: "🇺🇸", label: "VS NATIONAL AVERAGE",
    type: diff < 0 ? "positive" : diff < 500 ? "warning" : "danger",
    text: `Your monthly avg is ${fmt(yourMo)} vs U.S. avg ${fmt(natMo)}/mo. You spend ${
      Math.abs(diff) < 1 ? "right at" : diff < 0 ? `${fmt(Math.abs(diff))} less than` : `${fmt(diff)} more than`
    } the average American.`,
    suggestion: diff > 500
      ? "Significantly above average. Trim 2–3 categories for big savings."
      : diff < -200 ? "Well below national average — excellent efficiency!" : "Right in line with averages.",
    benchmarks: [
      { label: "Your Monthly",    value: fmt(yourMo),             color: diff > 0 ? "#fc5c65" : "#26de81" },
      { label: "National Avg",   value: fmt(natMo),              color: "#8892a4" },
      { label: "Your Daily",     value: fmt(yourMo / 30),        color: "#45aaf2" },
      { label: "National Daily", value: fmt(NATIONAL.dailyTotal), color: "#8892a4" },
    ],
  })

  const fact = NATIONAL.funFacts[Math.floor(Math.random() * NATIONAL.funFacts.length)]
  ins.push({ color: "#fed330", icon: "🎉", label: "FUN FACT", type: "info", text: fact, isFunFact: true })

  return ins
}
