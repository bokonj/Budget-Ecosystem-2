import { useMemo } from "react"
import { buildHeatmap } from "../lib/analytics"
import { fmtS, P, sub, txt } from "../theme"
import type { Transaction } from "../types"

interface Props { txs: Transaction[] }

export function Heatmap({ txs }: Props) {
  const hd = useMemo(() => buildHeatmap(txs), [txs])
  const months = [...new Set(txs.map(t => t.month_label).filter(Boolean))].sort()
  const cats = Object.keys(hd).sort(
    (a, b) =>
      Object.values(hd[b] || {}).reduce((s, v) => s + v, 0) -
      Object.values(hd[a] || {}).reduce((s, v) => s + v, 0),
  )
  const max = Math.max(...cats.flatMap(c => months.map(m => hd[c]?.[m] || 0)))
  if (!cats.length || !months.length)
    return <div style={{ color: sub, fontSize: 12, padding: 12 }}>Not enough data.</div>

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 11 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "5px 8px", color: sub, minWidth: 100 }}>Category</th>
            {months.map(m => (
              <th key={m} style={{ padding: "5px 6px", color: sub, textAlign: "center", minWidth: 65 }}>
                {m.slice(5)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cats.map((cat, ci) => (
            <tr key={cat}>
              <td style={{ padding: "6px 8px", color: txt, fontWeight: 500 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: P[ci % P.length] }} />
                  {cat}
                </div>
              </td>
              {months.map(m => {
                const val = hd[cat]?.[m] || 0
                const intensity = max > 0 ? val / max : 0
                return (
                  <td key={m} style={{ padding: "4px 3px", textAlign: "center" }}>
                    <div style={{
                      background: `rgba(244,132,95,${intensity * 0.85 + 0.05})`,
                      borderRadius: 5, padding: "4px 3px",
                      color: intensity > 0.4 ? "#fff" : "#c8d0e0",
                      fontSize: 10, fontFamily: "monospace",
                      fontWeight: intensity > 0.3 ? 600 : 400, minWidth: 52,
                    }}>
                      {val ? fmtS(val) : "—"}
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
