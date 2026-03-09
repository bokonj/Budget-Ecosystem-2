import { useState } from "react"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts"
import { ACC_TYPES, bg, card, border, sub, txt, fmt, TIP } from "../theme"
import { ChartCard } from "./ui"
import type { Account } from "../types"

const DEFAULT_ACCOUNTS: Account[] = [
  { id: 1, name: "Chase Checking", type: "checking", balance: 4200 },
  { id: 2, name: "HYSA",           type: "savings",  balance: 12500 },
  { id: 3, name: "Robinhood",      type: "brokerage",balance: 8300 },
  { id: 4, name: "Visa Credit",    type: "credit",   balance: 1840 },
  { id: 5, name: "Car Loan",       type: "loan",     balance: 14200 },
]

export function NetWorthSection() {
  const [accounts, setAccounts] = useState<Account[]>(DEFAULT_ACCOUNTS)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: "", type: "checking", balance: "" })
  const [editId, setEditId] = useState<number | null>(null)
  const [editBal, setEditBal] = useState("")

  const assets  = accounts.filter(a => ACC_TYPES[a.type]?.asset !== false)
  const liabs   = accounts.filter(a => ACC_TYPES[a.type]?.asset === false)
  const totalAssets = assets.reduce((s, a) => s + a.balance, 0)
  const totalLiabs  = liabs.reduce((s, a) => s + a.balance, 0)
  const netWorth    = totalAssets - totalLiabs

  const chartData = [
    { date: "2025-09", netWorth: 8200 },
    { date: "2025-10", netWorth: 9400 },
    { date: "2025-11", netWorth: 10100 },
    { date: "2025-12", netWorth: 10800 },
    { date: "2026-01", netWorth: 11200 },
    { date: "2026-02", netWorth: netWorth },
  ]

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* KPI row */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {[
          { label: "Net Worth",     value: fmt(netWorth),     color: netWorth >= 0 ? "#26de81" : "#fc5c65", icon: "💎" },
          { label: "Total Assets",  value: fmt(totalAssets),  color: "#26de81", icon: "📈" },
          { label: "Liabilities",   value: fmt(totalLiabs),   color: "#fc5c65", icon: "📉" },
        ].map(k => (
          <div key={k.label} style={{ background: card, border: `1px solid ${k.color}33`, borderRadius: 14, padding: "15px 18px", flex: 1, minWidth: 130 }}>
            <div style={{ fontSize: 18, marginBottom: 3 }}>{k.icon}</div>
            <div style={{ color: sub, fontSize: 9, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>{k.label}</div>
            <div style={{ color: k.color, fontSize: 20, fontFamily: "monospace", fontWeight: 700 }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <ChartCard title="📊 Net Worth Over Time">
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="nwg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#26de81" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#26de81" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={border} />
            <XAxis dataKey="date" tick={{ fill: txt, fontSize: 10 }} />
            <YAxis tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} tick={{ fill: txt, fontSize: 11 }} />
            <Tooltip formatter={(v: number) => fmt(v)} contentStyle={TIP} labelStyle={{ color: txt }} />
            <Area type="monotone" dataKey="netWorth" stroke="#26de81" fill="url(#nwg)" strokeWidth={2} name="Net Worth" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Accounts list */}
      <div style={{ background: card, borderRadius: 18, border: `1px solid ${border}`, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: txt }}>🏦 Accounts</div>
          <button
            onClick={() => setShowAdd(v => !v)}
            style={{ background: "linear-gradient(135deg,#F4845F,#F7B731)", border: "none", borderRadius: 8, color: "#fff", padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
          >
            {showAdd ? "Cancel" : "+ Add"}
          </button>
        </div>

        {showAdd && (
          <div style={{ background: bg, borderRadius: 12, border: `1px solid ${border}`, padding: 16, marginBottom: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: 120 }}>
              <div style={{ color: sub, fontSize: 11, marginBottom: 4 }}>Name</div>
              <input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Account name"
                style={{ width: "100%", background: card, border: `1px solid ${border}`, borderRadius: 8, color: txt, padding: "8px 10px", fontSize: 12, outline: "none", boxSizing: "border-box" }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 100 }}>
              <div style={{ color: sub, fontSize: 11, marginBottom: 4 }}>Type</div>
              <select
                value={form.type}
                onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                style={{ width: "100%", background: card, border: `1px solid ${border}`, borderRadius: 8, color: txt, padding: "8px 10px", fontSize: 12, outline: "none" }}
              >
                {Object.entries(ACC_TYPES).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
              </select>
            </div>
            <div style={{ flex: 1, minWidth: 100 }}>
              <div style={{ color: sub, fontSize: 11, marginBottom: 4 }}>Balance ($)</div>
              <input
                type="number"
                value={form.balance}
                onChange={e => setForm(f => ({ ...f, balance: e.target.value }))}
                placeholder="0.00"
                style={{ width: "100%", background: card, border: `1px solid ${border}`, borderRadius: 8, color: txt, padding: "8px 10px", fontSize: 12, outline: "none", boxSizing: "border-box" }}
              />
            </div>
            <button
              onClick={() => {
                if (!form.name.trim()) return
                setAccounts(a => [...a, { id: Date.now(), name: form.name, type: form.type, balance: parseFloat(form.balance) || 0 }])
                setForm({ name: "", type: "checking", balance: "" })
                setShowAdd(false)
              }}
              style={{ background: "linear-gradient(135deg,#F4845F,#F7B731)", border: "none", borderRadius: 8, color: "#fff", padding: "8px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              Save
            </button>
          </div>
        )}

        {[
          { label: "Assets",      list: assets, color: "#26de81" },
          { label: "Liabilities", list: liabs,  color: "#fc5c65" },
        ].map(({ label, list, color }) =>
          list.length > 0 && (
            <div key={label} style={{ marginBottom: 14 }}>
              <div style={{ color, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>{label}</div>
              {list.map(a => {
                const meta = ACC_TYPES[a.type] || ACC_TYPES.other
                return (
                  <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: bg, borderRadius: 10, border: `1px solid ${border}`, marginBottom: 6 }}>
                    <span style={{ fontSize: 18 }}>{meta.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: txt, fontSize: 13, fontWeight: 500 }}>{a.name}</div>
                      <div style={{ color: sub, fontSize: 10 }}>{meta.label}</div>
                    </div>
                    {editId === a.id ? (
                      <>
                        <input
                          type="number" value={editBal} onChange={e => setEditBal(e.target.value)}
                          style={{ background: card, border: `1px solid ${border}`, borderRadius: 7, color: txt, padding: "6px 10px", fontSize: 12, width: 120, outline: "none" }}
                          autoFocus
                        />
                        <button
                          onClick={() => { setAccounts(ac => ac.map(x => x.id === a.id ? { ...x, balance: parseFloat(editBal) || 0 } : x)); setEditId(null) }}
                          style={{ background: "#26de81", border: "none", borderRadius: 7, color: "#0d1117", padding: "6px 12px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                        >Save</button>
                        <button
                          onClick={() => setEditId(null)}
                          style={{ background: "transparent", border: `1px solid ${border}`, borderRadius: 7, color: sub, padding: "6px 10px", fontSize: 11, cursor: "pointer" }}
                        >✕</button>
                      </>
                    ) : (
                      <>
                        <div style={{ fontFamily: "monospace", fontSize: 15, fontWeight: 700, color: meta.color }}>{fmt(a.balance)}</div>
                        <button
                          onClick={() => { setEditId(a.id); setEditBal(String(a.balance)) }}
                          style={{ background: "transparent", border: `1px solid ${border}`, borderRadius: 7, color: sub, padding: "5px 10px", fontSize: 10, cursor: "pointer" }}
                        >Edit</button>
                        <button
                          onClick={() => setAccounts(ac => ac.filter(x => x.id !== a.id))}
                          style={{ background: "transparent", border: "1px solid #fc5c6544", borderRadius: 7, color: "#fc5c65", padding: "5px 10px", fontSize: 10, cursor: "pointer" }}
                        >✕</button>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )
        )}
      </div>
    </div>
  )
}
