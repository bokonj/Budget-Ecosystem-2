import React from "react"
import { bg, card, border, sub, txt, fmt, P, TIP } from "../theme"
import type { Transaction } from "../types"

// ─── KPI Card ────────────────────────────────────────────────────────────────
interface KPICardProps {
  label: string
  value: string | number
  sub?: string
  color: string
  icon: string
}
export function KPICard({ label, value, sub: subTxt, color, icon }: KPICardProps) {
  return (
    <div
      style={{
        background: card, border: `1px solid ${color}33`, borderRadius: 16,
        padding: "16px 18px", flex: 1, minWidth: 130,
        transition: "transform 0.15s", cursor: "default",
      }}
      onMouseEnter={e => (e.currentTarget.style.transform = "translateY(-2px)")}
      onMouseLeave={e => (e.currentTarget.style.transform = "translateY(0)")}
    >
      <div style={{ fontSize: 18, marginBottom: 3 }}>{icon}</div>
      <div style={{ color: sub, fontSize: 9, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>{label}</div>
      <div style={{ color, fontSize: 20, fontFamily: "monospace", fontWeight: 700 }}>{value}</div>
      {subTxt && <div style={{ color: sub, fontSize: 10, marginTop: 2 }}>{subTxt}</div>}
    </div>
  )
}

// ─── Chart Card ──────────────────────────────────────────────────────────────
interface ChartCardProps {
  title: string
  children: React.ReactNode
  extra?: React.ReactNode
}
export function ChartCard({ title, children, extra }: ChartCardProps) {
  return (
    <div
      style={{ background: card, borderRadius: 18, border: `1px solid ${border}`, padding: 20 }}
      onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 4px 24px #00000040")}
      onMouseLeave={e => (e.currentTarget.style.boxShadow = "none")}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#c8d0e0" }}>{title}</div>
        {extra}
      </div>
      {children}
    </div>
  )
}

// ─── Badge ───────────────────────────────────────────────────────────────────
export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span style={{
      background: `${color}22`, color, border: `1px solid ${color}44`,
      borderRadius: 5, padding: "2px 7px", fontSize: 10, fontWeight: 600,
    }}>
      {label}
    </span>
  )
}

// ─── Custom Chart Ticks ──────────────────────────────────────────────────────
export function WhiteTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  return (
    <text x={x} y={(y ?? 0) + 4} fill="#e0e6f0" fontSize={10} textAnchor="end"
      dominantBaseline="middle" transform={`rotate(-22,${x},${y})`}>
      {payload?.value}
    </text>
  )
}
export function WhiteYTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  return (
    <text x={(x ?? 0) - 4} y={y} fill="#e0e6f0" fontSize={11} textAnchor="end" dominantBaseline="middle">
      {payload?.value}
    </text>
  )
}

// ─── Custom Pie Tooltip ──────────────────────────────────────────────────────
export function CustomPieTip({ active, payload }: {
  active?: boolean
  payload?: { name: string; value: number; payload: { fill?: string; pct?: number } }[]
}) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div style={{ ...TIP, padding: "10px 14px" }}>
      <div style={{ color: d.payload.fill || "#fff", fontWeight: 700, marginBottom: 2 }}>{d.name}</div>
      <div style={{ fontFamily: "monospace" }}>{fmt(d.value)}</div>
      <div style={{ color: sub, fontSize: 11 }}>{d.payload.pct?.toFixed(1)}%</div>
    </div>
  )
}

// ─── Transaction Drawer ──────────────────────────────────────────────────────
interface DrawerProps {
  tx: Transaction | null
  onClose: () => void
}
export function Drawer({ tx, onClose }: DrawerProps) {
  if (!tx) return null
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex" }} onClick={onClose}>
      <div style={{ flex: 1, background: "#00000080" }} />
      <div
        style={{
          width: 320, background: "#0d1320", borderLeft: `1px solid ${border}`,
          padding: 24, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14,
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: txt }}>Transaction Detail</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: sub, fontSize: 20, cursor: "pointer" }}>✕</button>
        </div>
        <div style={{ background: card, borderRadius: 12, padding: 14 }}>
          <div style={{ fontFamily: "monospace", fontSize: 24, fontWeight: 700, color: "#26de81", marginBottom: 3 }}>{fmt(tx.amount)}</div>
          <div style={{ color: sub, fontSize: 11 }}>{tx.type?.toUpperCase()}</div>
        </div>
        {([
          ["Category", tx.category],
          ["Merchant", tx.merchant || "—"],
          ["Description", tx.description || tx.raw_col || "—"],
          ["Date", tx.date ? tx.date.toISOString().slice(0, 10) : tx.raw_date || "—"],
          ["Month", tx.month_label || "—"],
          ["Source", tx.source_section || "—"],
        ] as [string, string][]).map(([k, v]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${border}` }}>
            <span style={{ color: sub, fontSize: 12 }}>{k}</span>
            <span style={{ color: txt, fontSize: 12, fontWeight: 500, textAlign: "right", maxWidth: 180 }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── AutoLearn Modal ─────────────────────────────────────────────────────────
interface AutoLearnModalProps {
  prompt: { tx: Transaction; newCategory: string; similarCount: number } | null
  onConfirm: () => void
  onDismiss: () => void
}
export function AutoLearnModal({ prompt, onConfirm, onDismiss }: AutoLearnModalProps) {
  if (!prompt) return null
  const { tx, newCategory, similarCount } = prompt
  const merchant = tx.merchant || tx.description || tx.category
  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "#00000088" }}
      onClick={onDismiss}
    >
      <div
        style={{ background: card, border: `1px solid ${border}`, borderRadius: 18, padding: 26, maxWidth: 400, width: "90%", boxShadow: "0 8px 40px #00000060" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ fontSize: 26, marginBottom: 10 }}>🧠</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: txt, marginBottom: 7 }}>Apply to similar transactions?</div>
        <div style={{ fontSize: 13, color: sub, lineHeight: 1.7, marginBottom: 16 }}>
          You recategorized <strong style={{ color: "#F4845F" }}>{merchant}</strong> as{" "}
          <strong style={{ color: "#26de81" }}>{newCategory}</strong>.
          {similarCount > 0
            ? <> Found <strong style={{ color: txt }}>{similarCount}</strong> similar transaction{similarCount !== 1 ? "s" : ""} that could be updated.</>
            : <> A rule will be saved for future imports.</>}
        </div>
        <div style={{ background: bg, borderRadius: 10, border: `1px solid ${border}`, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: sub }}>
          Pattern: <span style={{ color: "#F4845F", fontFamily: "monospace" }}>"{(tx.merchant || tx.description || "").toLowerCase()}"</span>{" "}
          → <span style={{ color: "#26de81", fontWeight: 600 }}>{newCategory}</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onConfirm} style={{ flex: 1, background: "linear-gradient(135deg,#F4845F,#F7B731)", border: "none", borderRadius: 10, color: "#fff", padding: 11, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            ✅ Apply Rule
          </button>
          <button onClick={onDismiss} style={{ background: "transparent", border: `1px solid ${border}`, borderRadius: 10, color: sub, padding: "11px 16px", fontSize: 13, cursor: "pointer" }}>
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Color palette export for charts ─────────────────────────────────────────
export { P }
