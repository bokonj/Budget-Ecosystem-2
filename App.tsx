import { useState, useMemo, useCallback } from "react"
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line, Legend, AreaChart, Area,
  ComposedChart, ReferenceLine,
} from "recharts"

import { bg, card, border, sub, txt, fmt, fmtS, P, TIP, TABS, FREQ_COLOR } from "./theme"
import { SAMPLE_WIDE, SAMPLE_TALL } from "./data/constants"
import { parseWide, parseTall, detectFmt, validCat } from "./lib/parsers"
import {
  buildSummary, buildTimeSeries, buildMonthly,
  buildCashflow, detectRecurring, buildInsights,
} from "./lib/analytics"
import {
  KPICard, ChartCard, Badge, WhiteTick, WhiteYTick, CustomPieTip,
  Drawer, AutoLearnModal,
} from "./components/ui"
import { Heatmap } from "./components/Heatmap"
import { MoMTable } from "./components/MoMTable"
import { NetWorthSection } from "./components/NetWorthSection"

import type { Transaction, ParseResult, AutoLearnPrompt, UserRule } from "./types"

export default function App() {
  const [paste, setPaste]         = useState("")
  const [yearHint, setYearHint]   = useState(2026)
  const [result, setResult]       = useState<ParseResult | null>(null)
  const [parseErrors, setParseErrors]         = useState<string[]>([])
  const [mismatchWarnings, setMismatchWarnings] = useState<string[]>([])
  const [showDebug, setShowDebug] = useState(false)
  const [debugInfo, setDebugInfo] = useState<string[]>([])
  const [sampleMode, setSampleMode] = useState<string | null>(null)
  const [tab, setTab]             = useState("Overview")
  const [search, setSearch]       = useState("")
  const [filterCat, setFilterCat] = useState("All")
  const [filterType, setFilterType] = useState("All")
  const [excludeTransfers, setExcludeTransfers] = useState(false)
  const [minAmt, setMinAmt]       = useState(0)
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  const [autoLearnPrompt, setAutoLearnPrompt] = useState<AutoLearnPrompt | null>(null)
  const [userRules, setUserRules] = useState<UserRule[]>([])

  const handleGenerate = useCallback(() => {
    const text = paste.trim() || SAMPLE_TALL
    const format = detectFmt(text)
    let transactions: Transaction[] = []
    let errors: string[] = []
    let dbg: string[] = []
    let declaredTotals: Record<string, number> = {}
    let categoryGoals: Record<string, number> = {}

    if (format === "wide") {
      const r = parseWide(text, yearHint)
      transactions = r.transactions; declaredTotals = r.declaredTotals; categoryGoals = r.categoryGoals
      dbg = [`[Wide] ${transactions.length} txs`]
    } else {
      const r = parseTall(text)
      transactions = r.rows; errors = r.errors
      dbg = [`[Classic] ${transactions.length} txs, ${errors.length} errors`]
    }

    const warnings: string[] = []
    if (Object.keys(declaredTotals).length > 0) {
      const computed: Record<string, number> = {}
      transactions.filter(t => t.type === "expense").forEach(t => {
        computed[t.category] = (computed[t.category] || 0) + t.amount
      })
      Object.entries(declaredTotals).forEach(([cat, declared]) => {
        if (!validCat(cat) || cat.toLowerCase() === "income") return
        const comp = computed[cat] || 0
        if (Math.abs(comp - declared) > 0.05)
          warnings.push(`${cat}: declared ${fmt(declared)} vs computed ${fmt(comp)}`)
      })
    }

    setResult({ transactions, declaredTotals, categoryGoals, format })
    setParseErrors(errors); setDebugInfo(dbg); setMismatchWarnings(warnings)
    setSearch(""); setFilterCat("All"); setFilterType("All"); setTab("Overview")
  }, [paste, yearHint])

  const workingTxs = useMemo(() => {
    if (!result) return []
    let txs = excludeTransfers
      ? result.transactions.filter(t => t.type !== "transfer")
      : result.transactions
    if (userRules.length) {
      txs = txs.map(t => {
        const h = `${t.description || ""} ${t.merchant || ""}`.toLowerCase()
        const match = userRules.find(r => h.includes(r.pattern.toLowerCase()))
        if (match && t.category !== match.category) return { ...t, category: match.category }
        return t
      })
    }
    return txs
  }, [result, excludeTransfers, userRules])

  const summary       = useMemo(() => buildSummary(workingTxs), [workingTxs])
  const timeSeries    = useMemo(() => buildTimeSeries(workingTxs), [workingTxs])
  const monthly       = useMemo(() => buildMonthly(workingTxs), [workingTxs])
  const cashflow      = useMemo(() => buildCashflow(workingTxs), [workingTxs])
  const recurringList = useMemo(() => detectRecurring(workingTxs), [workingTxs])
  const insights      = useMemo(() => buildInsights(workingTxs, summary, monthly), [workingTxs, summary, monthly])
  const allCategories = useMemo(() => summary.categories.map(c => c.category), [summary])
  const hasIncome     = summary.totalIncome > 0
  const hasGoals      = result && Object.keys(result.categoryGoals || {}).length > 0

  const filteredRows = useMemo(() => {
    if (!result) return []
    return workingTxs.filter(t => {
      if (filterType !== "All" && t.type !== filterType.toLowerCase()) return false
      if (filterCat !== "All" && t.category !== filterCat) return false
      if (t.amount < minAmt) return false
      if (search && !(
        (t.category || "").toLowerCase().includes(search.toLowerCase()) ||
        (t.description || "").toLowerCase().includes(search.toLowerCase()) ||
        (t.merchant || "").toLowerCase().includes(search.toLowerCase())
      )) return false
      return true
    })
  }, [workingTxs, filterCat, filterType, minAmt, search, result])

  const handleCategoryChange = useCallback((tx: Transaction, newCategory: string) => {
    const similar = workingTxs.filter(t =>
      t !== tx && t.type === "expense" &&
      ((t.merchant || t.description || "").toLowerCase().includes((tx.merchant || tx.description || "").toLowerCase().slice(0, 6))) &&
      t.category !== newCategory,
    )
    setAutoLearnPrompt({ tx, newCategory, similarCount: similar.length, similar })
    setResult(prev => prev
      ? { ...prev, transactions: prev.transactions.map(t => t === tx ? { ...t, category: newCategory } : t) }
      : prev)
  }, [workingTxs])

  const handleAutoLearnConfirm = useCallback(() => {
    if (!autoLearnPrompt) return
    const { tx, newCategory, similar } = autoLearnPrompt
    const pattern = (tx.merchant || tx.description || "").toLowerCase().slice(0, 30)
    setUserRules(prev => [...prev, { pattern, category: newCategory }])
    if (similar?.length) {
      setResult(prev => prev
        ? { ...prev, transactions: prev.transactions.map(t => similar.includes(t) ? { ...t, category: newCategory } : t) }
        : prev)
    }
    setAutoLearnPrompt(null)
  }, [autoLearnPrompt])

  const downloadCSV = (rows: Transaction[], name: string) => {
    const h = "date,category,merchant,amount,type,month_label"
    const data = rows.map(t => `${t.date ? t.date.toISOString().slice(0, 10) : ""},${t.category},${t.merchant || ""},${t.amount},${t.type},${t.month_label}`)
    const blob = new Blob([[h, ...data].join("\n")], { type: "text/csv" })
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  }

  const monthlyChartData = monthly.map(m => ({
    name: m.month.slice(5) || m.month,
    expenses: +m.expenses.toFixed(2),
    income:   +m.income.toFixed(2),
    net:      +m.net.toFixed(2),
  }))

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: bg, color: txt, fontFamily: "'DM Sans',sans-serif,Arial" }}>

      {/* HEADER */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, borderBottom: `1px solid ${border}`, padding: "12px 24px", background: "#0a0e17ee", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, background: "linear-gradient(135deg,#F4845F,#F7B731)", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>💸</div>
          <div>
            <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: 14 }}>Budget Ecosystem</div>
            <div style={{ color: sub, fontSize: 10 }}>Premium Finance Dashboard</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 5, color: sub, fontSize: 11, cursor: "pointer", background: card, padding: "5px 9px", borderRadius: 7, border: `1px solid ${border}` }}>
            <input type="checkbox" checked={excludeTransfers} onChange={e => setExcludeTransfers(e.target.checked)} style={{ accentColor: "#F4845F" }} />
            Exclude Transfers
          </label>
          <label style={{ color: sub, fontSize: 11 }}>Year:</label>
          <input type="number" value={yearHint} onChange={e => setYearHint(+e.target.value)} min={2020} max={2035}
            style={{ background: card, border: `1px solid ${border}`, borderRadius: 7, color: txt, padding: "4px 8px", fontSize: 12, width: 68, outline: "none" }} />
        </div>
      </div>

      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "20px 24px" }}>

        {/* IMPORT PANEL */}
        <div style={{ background: card, borderRadius: 18, border: `1px solid ${border}`, padding: 20, marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 7, marginBottom: 9, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: sub }}>Quick load:</span>
            {([["🗂 Wide Excel", SAMPLE_WIDE, "wide"], ["📋 Classic", SAMPLE_TALL, "tall"]] as const).map(([label, data, mode]) => (
              <button key={mode} onClick={() => { setPaste(data); setSampleMode(mode) }}
                style={{ padding: "4px 12px", borderRadius: 7, border: `1px solid ${sampleMode === mode ? "#F4845F" : border}`, background: sampleMode === mode ? "#F4845F18" : "transparent", color: sampleMode === mode ? "#F4845F" : sub, fontSize: 11, cursor: "pointer", fontWeight: 500 }}>
                {label}
              </button>
            ))}
            <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, color: sub, fontSize: 11, cursor: "pointer" }}>
              <input type="checkbox" checked={showDebug} onChange={e => setShowDebug(e.target.checked)} style={{ accentColor: "#F4845F" }} />
              Debug
            </label>
          </div>
          <textarea
            value={paste}
            onChange={e => { setPaste(e.target.value); setSampleMode(null) }}
            placeholder={"Paste Excel data — wide table or classic format. Auto-detected.\n\nOr click a quick load button above to try sample data."}
            style={{ width: "100%", minHeight: 100, background: bg, border: `1px solid ${border}`, borderRadius: 10, color: txt, padding: 12, fontSize: 12, fontFamily: "monospace", resize: "vertical", outline: "none", boxSizing: "border-box" }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 11, flexWrap: "wrap" }}>
            <button onClick={handleGenerate}
              style={{ background: "linear-gradient(135deg,#F4845F,#F7B731)", border: "none", borderRadius: 10, color: "#fff", padding: "10px 24px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Generate Dashboard →
            </button>
            {result && (
              <>
                <button onClick={() => downloadCSV(filteredRows, "transactions.csv")}
                  style={{ background: card, border: `1px solid ${border}`, borderRadius: 9, color: sub, padding: "8px 14px", fontSize: 12, cursor: "pointer" }}>
                  ⬇ Export Filtered
                </button>
                <button onClick={() => { setResult(null); setPaste(""); setSampleMode(null) }}
                  style={{ background: "transparent", border: "1px solid #fc5c6544", borderRadius: 9, color: "#fc5c65", padding: "8px 14px", fontSize: 12, cursor: "pointer" }}>
                  🗑 Clear
                </button>
              </>
            )}
            {result && <span style={{ color: sub, fontSize: 11 }}>{result.format === "wide" ? "🗂 Wide" : "📋 Classic"} · {result.transactions.length} rows</span>}
          </div>
          {mismatchWarnings.length > 0 && (
            <div style={{ marginTop: 10, background: "#F7B73115", border: "1px solid #F7B73140", borderRadius: 9, padding: "9px 14px" }}>
              <div style={{ color: "#F7B731", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>⚠ Total mismatches</div>
              {mismatchWarnings.map((w, i) => <div key={i} style={{ color: sub, fontSize: 10 }}>{w}</div>)}
            </div>
          )}
          {showDebug && debugInfo.length > 0 && (
            <div style={{ marginTop: 9, background: bg, border: `1px solid ${border}`, borderRadius: 9, padding: "9px 14px" }}>
              {debugInfo.map((d, i) => <div key={i} style={{ color: sub, fontSize: 11, fontFamily: "monospace", lineHeight: 1.9 }}>{d}</div>)}
            </div>
          )}
          {parseErrors.length > 0 && (
            <div style={{ marginTop: 9, background: "#fc5c6510", border: "1px solid #fc5c6530", borderRadius: 9, padding: "9px 14px" }}>
              <div style={{ color: "#fc5c65", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Parse errors</div>
              {parseErrors.map((e, i) => <div key={i} style={{ color: sub, fontSize: 10 }}>{e}</div>)}
            </div>
          )}
        </div>

        {result && summary ? (
          <>
            {/* KPIs */}
            <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
              <KPICard label="Total Expenses" value={fmt(summary.totalExpense)} icon="💳" color="#F4845F" sub={`${workingTxs.filter(t => t.type === "expense").length} txns`} />
              {hasIncome && <KPICard label="Total Income" value={fmt(summary.totalIncome)} icon="💰" color="#26de81" sub="all sources" />}
              {hasIncome && <KPICard label="Net" value={fmt(summary.net)} icon={summary.net >= 0 ? "📈" : "📉"} color={summary.net >= 0 ? "#26de81" : "#fc5c65"} sub={summary.net >= 0 ? "surplus" : "deficit"} />}
              {summary.savingsRate != null && <KPICard label="Savings Rate" value={`${summary.savingsRate.toFixed(1)}%`} icon="🎯" color="#45aaf2" sub="income − expenses" />}
              <KPICard label="Categories" value={summary.categories.length} icon="🏷" color="#a55eea" sub="tracked" />
              {monthly.length > 0 && <KPICard label="Months" value={monthly.length} icon="📅" color="#F7B731" sub="of data" />}
            </div>

            {/* TABS */}
            <div style={{ display: "flex", gap: 4, marginBottom: 20, flexWrap: "wrap" }}>
              {TABS.map(t => (
                <button key={t} onClick={() => setTab(t)}
                  style={{ padding: "7px 15px", borderRadius: 9, border: `1px solid ${tab === t ? "#F4845F" : border}`, background: tab === t ? "#F4845F18" : card, color: tab === t ? "#F4845F" : sub, fontSize: 12, cursor: "pointer", fontWeight: tab === t ? 600 : 400, transition: "all 0.15s" }}>
                  {t}
                </button>
              ))}
            </div>

            {/* ── OVERVIEW ── */}
            {tab === "Overview" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 16 }}>
                  <ChartCard title="📊 Category Share">
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie data={summary.categories} dataKey="total" nameKey="category" cx="50%" cy="50%" innerRadius={48} outerRadius={85} paddingAngle={2}>
                          {summary.categories.map((_, i) => <Cell key={i} fill={P[i % P.length]} />)}
                        </Pie>
                        <Tooltip content={<CustomPieTip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginTop: 8 }}>
                      {summary.categories.map((c, i) => (
                        <div key={c.category} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: txt }}>
                          <div style={{ width: 7, height: 7, borderRadius: "50%", background: P[i % P.length] }} />
                          {c.category}
                        </div>
                      ))}
                    </div>
                  </ChartCard>
                  <ChartCard title="📈 Spend by Category">
                    <ResponsiveContainer width="100%" height={230}>
                      <BarChart data={summary.categories} margin={{ left: 10, bottom: 48 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="category" tick={<WhiteTick />} interval={0} height={58} />
                        <YAxis tick={<WhiteYTick />} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Bar dataKey="total" radius={[5, 5, 0, 0]}>
                          {summary.categories.map((_, i) => <Cell key={i} fill={P[i % P.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                </div>

                {timeSeries.length > 0 && (
                  <ChartCard title="📅 Daily & Cumulative Spend">
                    <ResponsiveContainer width="100%" height={170}>
                      <LineChart data={timeSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="date" tick={{ fill: txt, fontSize: 10 }} />
                        <YAxis tickFormatter={v => `$${v}`} tick={{ fill: txt, fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Legend wrapperStyle={{ color: txt, fontSize: 12 }} />
                        <Line type="monotone" dataKey="amount" stroke="#F4845F" strokeWidth={2} dot={{ r: 3 }} name="Daily" />
                        <Line type="monotone" dataKey="cumulative" stroke="#45aaf2" strokeWidth={2} dot={false} name="Cumulative" strokeDasharray="5 5" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}

                {recurringList.length > 0 && (
                  <ChartCard title="🔁 Recurring Bills Detected">
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(190px,1fr))", gap: 10 }}>
                      {recurringList.map((r, i) => {
                        const c = FREQ_COLOR[r.frequency] || "#8892a4"
                        const nd = Math.round((r.nextExpected.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                        return (
                          <div key={i} style={{ background: bg, borderRadius: 12, padding: "12px 14px", border: `1px solid ${border}`, borderLeft: `3px solid ${c}` }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                              <span style={{ fontSize: 12, fontWeight: 600, color: txt }}>{r.label}</span>
                              <Badge label={r.frequency} color={c} />
                            </div>
                            <div style={{ fontFamily: "monospace", fontSize: 18, color: c, fontWeight: 700, marginBottom: 5 }}>{fmt(r.avgAmount)}</div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: sub }}>
                              <span>{r.occurrences}× seen</span>
                              <span style={{ color: nd <= 5 ? "#fc5c65" : nd <= 10 ? "#F7B731" : sub }}>
                                {nd < 0 ? `${Math.abs(nd)}d overdue` : nd === 0 ? "Due today" : `Due in ${nd}d`}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </ChartCard>
                )}
              </div>
            )}

            {/* ── TRENDS ── */}
            {tab === "Trends" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {monthly.length > 1 && (
                  <ChartCard title="📆 Monthly Expense Trend">
                    <ResponsiveContainer width="100%" height={210}>
                      <BarChart data={monthlyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="name" tick={{ fill: txt, fontSize: 11 }} />
                        <YAxis tickFormatter={fmtS} tick={{ fill: txt, fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Legend wrapperStyle={{ color: txt, fontSize: 12 }} />
                        <Bar dataKey="expenses" fill="#F4845F" radius={[5, 5, 0, 0]} name="Expenses" />
                        {hasIncome && <Bar dataKey="income" fill="#26de81" radius={[5, 5, 0, 0]} name="Income" />}
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
                {monthly.length > 1 && hasIncome && (
                  <ChartCard title="💹 Income vs Expenses vs Net">
                    <ResponsiveContainer width="100%" height={190}>
                      <LineChart data={monthlyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="name" tick={{ fill: txt, fontSize: 11 }} />
                        <YAxis tickFormatter={fmtS} tick={{ fill: txt, fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Legend wrapperStyle={{ color: txt, fontSize: 12 }} />
                        <Line type="monotone" dataKey="income"   stroke="#26de81" strokeWidth={2} dot={{ r: 4 }} name="Income" />
                        <Line type="monotone" dataKey="expenses" stroke="#F4845F" strokeWidth={2} dot={{ r: 4 }} name="Expenses" />
                        <Line type="monotone" dataKey="net"      stroke="#45aaf2" strokeWidth={2} dot={false} strokeDasharray="5 5" name="Net" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
                {timeSeries.length > 0 && (
                  <ChartCard title="⚡ Spending Velocity">
                    <ResponsiveContainer width="100%" height={170}>
                      <AreaChart data={timeSeries}>
                        <defs>
                          <linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#F4845F" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#F4845F" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="date" tick={{ fill: txt, fontSize: 10 }} />
                        <YAxis tickFormatter={fmtS} tick={{ fill: txt, fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Area type="monotone" dataKey="cumulative" stroke="#F4845F" fill="url(#vg)" strokeWidth={2} name="Cumulative" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
              </div>
            )}

            {/* ── CATEGORIES ── */}
            {tab === "Categories" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <ChartCard title="📅 Month-over-Month by Category"><MoMTable txs={workingTxs} /></ChartCard>
                <ChartCard title="🌡 Category × Month Heatmap"><Heatmap txs={workingTxs} /></ChartCard>
                <ChartCard title="📋 Category Breakdown">
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead>
                        <tr style={{ borderBottom: `1px solid ${border}` }}>
                          {["Category", "Total", "% of Total", "Avg Txn", "Max", "Count"].map(h => (
                            <th key={h} style={{ textAlign: "left", padding: "7px 9px", color: sub, fontWeight: 500, fontSize: 10, textTransform: "uppercase" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {summary.categories.map((c, i) => (
                          <tr key={c.category} style={{ borderBottom: `1px solid #1e274018` }}>
                            <td style={{ padding: "9px 9px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                                <div style={{ width: 7, height: 7, borderRadius: "50%", background: P[i % P.length] }} />
                                {c.category}
                              </div>
                            </td>
                            <td style={{ padding: "9px 9px", fontFamily: "monospace", color: "#F4845F" }}>{fmt(c.total)}</td>
                            <td style={{ padding: "9px 9px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                <div style={{ flex: 1, height: 4, background: border, borderRadius: 2 }}>
                                  <div style={{ height: "100%", width: `${c.pct}%`, background: P[i % P.length], borderRadius: 2 }} />
                                </div>
                                <span style={{ fontFamily: "monospace", fontSize: 11, color: sub }}>{c.pct.toFixed(1)}%</span>
                              </div>
                            </td>
                            <td style={{ padding: "9px 9px", fontFamily: "monospace", color: sub }}>{fmt(c.avg)}</td>
                            <td style={{ padding: "9px 9px", fontFamily: "monospace", color: "#F7B731" }}>{fmt(c.max)}</td>
                            <td style={{ padding: "9px 9px", color: sub }}>{c.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </ChartCard>
              </div>
            )}

            {/* ── CASHFLOW ── */}
            {tab === "Cashflow" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {cashflow.length > 1 && (
                  <ChartCard title="💹 Income vs Expenses + Net">
                    <ResponsiveContainer width="100%" height={230}>
                      <ComposedChart data={cashflow.map(m => ({ name: m.month.slice(5), income: +m.income.toFixed(2), expenses: +m.expenses.toFixed(2), net: +m.savings.toFixed(2) }))}>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="name" tick={{ fill: txt, fontSize: 11 }} />
                        <YAxis tickFormatter={fmtS} tick={{ fill: txt, fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <Legend wrapperStyle={{ color: txt, fontSize: 12 }} />
                        <Bar dataKey="income"   fill="#26de81" radius={[5, 5, 0, 0]} name="Income" />
                        <Bar dataKey="expenses" fill="#F4845F" radius={[5, 5, 0, 0]} name="Expenses" />
                        <Line type="monotone" dataKey="net" stroke="#45aaf2" strokeWidth={2} dot={{ r: 4 }} name="Net" />
                        <ReferenceLine y={0} stroke="#ffffff22" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
                {cashflow.filter(m => m.savingsRate !== null).length > 0 && (
                  <ChartCard title="🎯 Savings Rate % by Month">
                    <ResponsiveContainer width="100%" height={190}>
                      <AreaChart data={cashflow.filter(m => m.savingsRate !== null).map(m => ({ name: m.month.slice(5), rate: m.savingsRate }))}>
                        <defs>
                          <linearGradient id="srg" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#26de81" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#26de81" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={border} />
                        <XAxis dataKey="name" tick={{ fill: txt, fontSize: 11 }} />
                        <YAxis tickFormatter={v => `${v}%`} tick={{ fill: txt, fontSize: 11 }} domain={["auto", "auto"]} />
                        <Tooltip formatter={(v: number) => `${v}%`} contentStyle={TIP} labelStyle={{ color: txt }} />
                        <ReferenceLine y={20} stroke="#26de8155" strokeDasharray="4 4" />
                        <ReferenceLine y={0}  stroke="#fc5c6544" />
                        <Area type="monotone" dataKey="rate" stroke="#26de81" fill="url(#srg)" strokeWidth={2} name="Savings Rate" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </ChartCard>
                )}
                {recurringList.length > 0 && (
                  <ChartCard title="🔁 Recurring Expenses">
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 10 }}>
                      {recurringList.map((r, i) => {
                        const c = FREQ_COLOR[r.frequency] || "#8892a4"
                        const nd = Math.round((r.nextExpected.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                        return (
                          <div key={i} style={{ background: bg, borderRadius: 12, padding: "12px 14px", border: `1px solid ${border}`, borderLeft: `3px solid ${c}` }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                              <span style={{ color: txt, fontSize: 12, fontWeight: 600 }}>{r.label}</span>
                              <Badge label={r.frequency} color={c} />
                            </div>
                            <div style={{ fontFamily: "monospace", fontSize: 18, color: c, fontWeight: 700, marginBottom: 4 }}>{fmt(r.avgAmount)}</div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: sub }}>
                              <span>{r.occurrences}× · {r.category}</span>
                              <span style={{ color: nd <= 5 ? "#fc5c65" : nd <= 10 ? "#F7B731" : sub }}>
                                {nd < 0 ? `${Math.abs(nd)}d overdue` : nd === 0 ? "Due today" : `In ${nd}d`}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </ChartCard>
                )}
              </div>
            )}

            {/* ── TRANSACTIONS ── */}
            {tab === "Transactions" && (
              <div style={{ background: card, borderRadius: 18, border: `1px solid ${border}`, padding: 20 }}>
                <div style={{ display: "flex", gap: 7, marginBottom: 13, flexWrap: "wrap", alignItems: "center" }}>
                  <input placeholder="🔍 Search…" value={search} onChange={e => setSearch(e.target.value)}
                    style={{ background: bg, border: `1px solid ${border}`, borderRadius: 7, color: txt, padding: "6px 11px", fontSize: 12, outline: "none", width: 150 }} />
                  <select value={filterType} onChange={e => setFilterType(e.target.value)}
                    style={{ background: bg, border: `1px solid ${border}`, borderRadius: 7, color: txt, padding: "6px 9px", fontSize: 12, outline: "none" }}>
                    {["All", "Expense", "Income", "Transfer"].map(t => <option key={t}>{t}</option>)}
                  </select>
                  <select value={filterCat} onChange={e => setFilterCat(e.target.value)}
                    style={{ background: bg, border: `1px solid ${border}`, borderRadius: 7, color: txt, padding: "6px 9px", fontSize: 12, outline: "none" }}>
                    <option>All</option>
                    {allCategories.map(c => <option key={c}>{c}</option>)}
                  </select>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, color: sub, fontSize: 11 }}>
                    Min ${minAmt}
                    <input type="range" min={0} max={300} value={minAmt} onChange={e => setMinAmt(+e.target.value)} style={{ accentColor: "#F4845F", width: 60 }} />
                  </div>
                  <button onClick={() => { setSearch(""); setFilterCat("All"); setFilterType("All"); setMinAmt(0) }}
                    style={{ background: "transparent", border: `1px solid ${border}`, borderRadius: 7, color: sub, padding: "5px 10px", fontSize: 11, cursor: "pointer" }}>
                    Reset
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${border}` }}>
                        {["Date", "Merchant", "Category", "Amount", "Type", "Month"].map(h => (
                          <th key={h} style={{ textAlign: "left", padding: "6px 9px", color: sub, fontWeight: 500, fontSize: 10, textTransform: "uppercase" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.length === 0
                        ? <tr><td colSpan={6} style={{ padding: 20, textAlign: "center", color: sub }}>No transactions match</td></tr>
                        : filteredRows.map((t, i) => (
                          <tr key={i} style={{ borderBottom: `1px solid #1e274018`, cursor: "pointer" }}
                            onClick={() => setSelectedTx(t)}
                            onMouseEnter={e => (e.currentTarget.style.background = "#1a1f2e")}
                            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                          >
                            <td style={{ padding: "8px 9px", color: sub, fontFamily: "monospace", fontSize: 10 }}>
                              {t.date ? t.date.toISOString().slice(0, 10) : t.raw_date || "—"}
                            </td>
                            <td style={{ padding: "8px 9px", color: txt }}>{t.merchant || t.description || "—"}</td>
                            <td style={{ padding: "8px 9px" }} onClick={e => e.stopPropagation()}>
                              <select value={t.category} onChange={e => handleCategoryChange(t, e.target.value)}
                                style={{ background: "#1e2740", border: "none", borderRadius: 5, color: P[allCategories.indexOf(t.category) % P.length] || sub, padding: "2px 6px", fontSize: 10, cursor: "pointer", outline: "none" }}>
                                {allCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                              </select>
                            </td>
                            <td style={{ padding: "8px 9px", fontFamily: "monospace", color: t.type === "income" ? "#26de81" : t.type === "transfer" ? "#45aaf2" : "#e0e6f0", fontWeight: 600 }}>
                              {fmt(t.amount)}
                            </td>
                            <td style={{ padding: "8px 9px" }}>
                              <Badge label={t.type} color={t.type === "income" ? "#26de81" : t.type === "transfer" ? "#45aaf2" : "#8892a4"} />
                            </td>
                            <td style={{ padding: "8px 9px", color: sub, fontFamily: "monospace", fontSize: 10 }}>{t.month_label || "—"}</td>
                          </tr>
                        ))
                      }
                    </tbody>
                  </table>
                </div>
                <div style={{ marginTop: 9, color: sub, fontSize: 11 }}>
                  Showing {filteredRows.length} of {workingTxs.length} · Click a row for detail · Change category dropdown to trigger auto-learn
                </div>
              </div>
            )}

            {/* ── GOALS ── */}
            {tab === "Goals" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {hasGoals ? (
                  <ChartCard title="🎯 Goal Performance">
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 12, marginTop: 4 }}>
                      {summary.categories.map((c, i) => {
                        const goal = result.categoryGoals[c.category]
                        if (!goal) return null
                        const pct = Math.min((c.total / goal) * 100, 100)
                        const over = c.total > goal
                        return (
                          <div key={c.category} style={{ background: bg, borderRadius: 13, padding: "15px 16px", border: `1px solid ${border}` }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7, alignItems: "center" }}>
                              <span style={{ color: txt, fontWeight: 600, fontSize: 13 }}>{c.category}</span>
                              <Badge label={over ? "OVER" : "ON TRACK"} color={over ? "#fc5c65" : "#26de81"} />
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7, fontSize: 11, color: sub }}>
                              <span>Actual: <span style={{ color: over ? "#fc5c65" : "#26de81", fontFamily: "monospace", fontWeight: 600 }}>{fmt(c.total)}</span></span>
                              <span>Goal: <span style={{ fontFamily: "monospace" }}>{fmt(goal)}</span></span>
                            </div>
                            <div style={{ height: 6, background: "#1e2740", borderRadius: 3 }}>
                              <div style={{ height: "100%", width: `${pct}%`, background: over ? "#fc5c65" : P[i % P.length], borderRadius: 3 }} />
                            </div>
                            <div style={{ color: over ? "#fc5c65" : "#26de81", fontSize: 10, marginTop: 3 }}>
                              {over ? `Over by ${fmt(c.total - goal)}` : `Under by ${fmt(goal - c.total)}`}
                            </div>
                          </div>
                        )
                      }).filter(Boolean)}
                    </div>
                  </ChartCard>
                ) : (
                  <div style={{ background: card, borderRadius: 18, border: `1px solid ${border}`, padding: 32, textAlign: "center", color: sub }}>
                    <div style={{ fontSize: 32, marginBottom: 10 }}>🎯</div>
                    <div style={{ fontSize: 14, color: txt, marginBottom: 6 }}>No goals detected</div>
                    <div style={{ fontSize: 12 }}>Add a "Next Month Goal" row to your wide Excel table.</div>
                  </div>
                )}
              </div>
            )}

            {/* ── NET WORTH ── */}
            {tab === "Net Worth" && <NetWorthSection />}

            {/* ── INSIGHTS ── */}
            {tab === "Insights" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ color: sub, fontSize: 12, marginBottom: 2 }}>{insights.length} insights · Each includes an actionable suggestion.</div>
                {insights.map((ins, i) => (
                  <div key={i} style={{
                    background: ins.isFunFact ? `${ins.color}10` : card,
                    borderRadius: 15, padding: "18px 22px",
                    border: `1px solid ${ins.isFunFact ? ins.color + "44" : border}`,
                    borderLeft: `4px solid ${ins.color}`,
                  }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <div style={{ fontSize: 24, flexShrink: 0, marginTop: 1 }}>{ins.icon}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 5, flexWrap: "wrap" }}>
                          <span style={{ color: ins.color, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em" }}>{ins.label}</span>
                          {ins.type === "positive" && <Badge label="POSITIVE"  color="#26de81" />}
                          {ins.type === "danger"   && <Badge label="ATTENTION" color="#fc5c65" />}
                          {ins.type === "warning"  && <Badge label="WATCH"     color="#F7B731" />}
                          {ins.isFunFact           && <Badge label="DID YOU KNOW?" color="#fed330" />}
                        </div>
                        <div style={{ fontSize: 13, color: txt, lineHeight: 1.7, marginBottom: (ins.suggestion || ins.benchmarks) ? 9 : 0 }}>{ins.text}</div>
                        {ins.benchmarks && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: ins.suggestion ? 9 : 0 }}>
                            {ins.benchmarks.map((b, bi) => (
                              <div key={bi} style={{ background: `${b.color}15`, border: `1px solid ${b.color}44`, borderRadius: 9, padding: "6px 12px", display: "flex", flexDirection: "column", alignItems: "center", minWidth: 90 }}>
                                <div style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: b.color }}>{b.value}</div>
                                <div style={{ fontSize: 10, color: sub, marginTop: 1 }}>{b.label}</div>
                              </div>
                            ))}
                          </div>
                        )}
                        {ins.suggestion && (
                          <div style={{ background: `${ins.color}12`, borderRadius: 9, padding: "9px 13px", borderLeft: `2px solid ${ins.color}55` }}>
                            <div style={{ fontSize: 10, color: ins.color, fontWeight: 700, letterSpacing: "0.07em", marginBottom: 2 }}>💡 SUGGESTION</div>
                            <div style={{ fontSize: 12, color: "#c8d0e0", lineHeight: 1.7 }}>{ins.suggestion}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {monthly.length > 0 && (
                  <ChartCard title="📆 Monthly Summary">
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                        <thead>
                          <tr style={{ borderBottom: `1px solid ${border}` }}>
                            {["Month", "Expenses", "Income", "Net", "Top Category", "Txns"].map(h => (
                              <th key={h} style={{ textAlign: "left", padding: "6px 9px", color: sub, fontWeight: 500, fontSize: 10, textTransform: "uppercase" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {monthly.map(m => (
                            <tr key={m.month} style={{ borderBottom: `1px solid #1e274018` }}>
                              <td style={{ padding: "8px 9px", fontFamily: "monospace", color: sub }}>{m.month}</td>
                              <td style={{ padding: "8px 9px", fontFamily: "monospace", color: "#F4845F" }}>{fmt(m.expenses)}</td>
                              <td style={{ padding: "8px 9px", fontFamily: "monospace", color: "#26de81" }}>{m.income ? fmt(m.income) : "—"}</td>
                              <td style={{ padding: "8px 9px", fontFamily: "monospace", color: m.net >= 0 ? "#26de81" : "#fc5c65" }}>{fmt(m.net)}</td>
                              <td style={{ padding: "8px 9px", color: txt }}>{m.topCat || "—"}</td>
                              <td style={{ padding: "8px 9px", color: sub }}>{m.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </ChartCard>
                )}
              </div>
            )}
          </>
        ) : (
          /* ── EMPTY STATE ── */
          <div style={{ textAlign: "center", padding: "70px 0", color: sub }}>
            <div style={{ fontSize: 52, marginBottom: 14 }}>📊</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: txt, marginBottom: 8 }}>Your financial picture, at a glance</div>
            <div style={{ fontSize: 13, maxWidth: 480, margin: "0 auto", lineHeight: 1.9 }}>
              Paste any Excel budget or bank export. Supports wide tables with category columns and classic date-description-category-amount formats. Auto-detected.
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 22, flexWrap: "wrap" }}>
              <button onClick={() => { setPaste(SAMPLE_WIDE); setSampleMode("wide") }}
                style={{ background: "linear-gradient(135deg,#F4845F,#F7B731)", border: "none", borderRadius: 11, color: "#fff", padding: "11px 22px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                🗂 Try Wide Excel →
              </button>
              <button onClick={() => { setPaste(SAMPLE_TALL); setSampleMode("tall") }}
                style={{ background: card, border: `1px solid ${border}`, borderRadius: 11, color: sub, padding: "11px 22px", fontSize: 13, cursor: "pointer" }}>
                📋 Try Classic Format
              </button>
            </div>
          </div>
        )}
      </div>

      <Drawer tx={selectedTx} onClose={() => setSelectedTx(null)} />
      <AutoLearnModal prompt={autoLearnPrompt} onConfirm={handleAutoLearnConfirm} onDismiss={() => setAutoLearnPrompt(null)} />
    </div>
  )
}
