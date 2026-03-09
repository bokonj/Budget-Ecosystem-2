import { useMemo } from "react"
import { buildCategoryMoM } from "../lib/analytics"
import { fmt, P, border, sub, txt } from "../theme"
import type { Transaction } from "../types"

interface Props { txs: Transaction[] }

export function MoMTable({ txs }: Props) {
  const { data, months } = useMemo(() => buildCategoryMoM(txs), [txs])
  const cats = Object.keys(data).sort(
    (a, b) =>
      Object.values(data[b] || {}).reduce((s, v) => s + v, 0) -
      Object.values(data[a] || {}).reduce((s, v) => s + v, 0),
  )
  if (months.length < 2)
    return <div style={{ color: sub, fontSize: 12, padding: 12 }}>Need 2+ months for comparison.</div>

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr style={{ borderBottom: `1px solid ${border}` }}>
            <th style={{ textAlign: "left", padding: "7px 8px", color: sub, fontSize: 10, textTransform: "uppercase", minWidth: 110 }}>Category</th>
            {months.map(m => (
              <th key={m} style={{ padding: "7px 6px", color: sub, fontSize: 10, textTransform: "uppercase", textAlign: "center", minWidth: 80 }}>
                {m.slice(5)}
              </th>
            ))}
            <th style={{ padding: "7px 8px", color: sub, fontSize: 10, textTransform: "uppercase", textAlign: "center", minWidth: 90 }}>MoM</th>
          </tr>
        </thead>
        <tbody>
          {cats.map((cat, ci) => {
            const prev = data[cat][months[months.length - 2]] || 0
            const curr = data[cat][months[months.length - 1]] || 0
            const pct = prev > 0 ? ((curr - prev) / prev) * 100 : null
            const dc = curr - prev
            return (
              <tr
                key={cat}
                style={{ borderBottom: `1px solid #1e274015` }}
                onMouseEnter={e => (e.currentTarget.style.background = "#1a1f2e")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              >
                <td style={{ padding: "9px 8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={{ width: 7, height: 7, borderRadius: "50%", background: P[ci % P.length] }} />
                    <span style={{ color: txt, fontWeight: 500 }}>{cat}</span>
                  </div>
                </td>
                {months.map(m => (
                  <td key={m} style={{ padding: "9px 6px", textAlign: "center", fontFamily: "monospace", color: data[cat][m] ? txt : sub, fontSize: 12 }}>
                    {data[cat][m] ? fmt(data[cat][m]) : "—"}
                  </td>
                ))}
                <td style={{ padding: "9px 8px", textAlign: "center" }}>
                  {pct === null
                    ? <span style={{ color: sub, fontSize: 11 }}>new</span>
                    : (
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
                        <span style={{ color: pct > 0 ? "#fc5c65" : "#26de81", fontWeight: 700, fontSize: 12 }}>
                          {pct > 0 ? "▲" : "▼"}{Math.abs(pct).toFixed(1)}%
                        </span>
                        <span style={{ color: pct > 0 ? "#fc5c6599" : "#26de8199", fontSize: 10, fontFamily: "monospace" }}>
                          {dc > 0 ? "+" : ""}{fmt(dc)}
                        </span>
                      </div>
                    )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
