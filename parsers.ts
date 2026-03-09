import type { Transaction } from "../types"

// ─── Lookup tables ───────────────────────────────────────────────────────────
const MONTH_NAMES = [
  "january","february","march","april","may","june",
  "july","august","september","october","november","december",
]
const MONTH_SHORT = [
  "jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec",
]
const CAT_SYN: Record<string, string> = {
  util:"Utilities", utilities:"Utilities",
  sub:"Subscriptions", subscriptions:"Subscriptions",
  transport:"Transportation", transportation:"Transportation",
  food:"Food", dining:"Food", restaurant:"Food", groceries:"Food",
  rent:"Rent", housing:"Rent",
  misc:"Miscellaneous", miscellaneous:"Miscellaneous",
  tithe:"Tithes", tithes:"Tithes",
  shop:"Shopping", shopping:"Shopping",
  entertain:"Entertainment", entertainment:"Entertainment",
  gas:"Gas", fuel:"Gas",
  gamble:"Gambling", gambling:"Gambling",
  income:"Income",
  invest:"Investments", investments:"Investments",
  debt:"Debt", loans:"Debt",
  transfer:"Transfer", transfers:"Transfer",
}

const MERCHANT_RULES: {
  words: string[]
  cat: string
  transfer?: boolean
  income?: boolean
}[] = [
  { words:["starbucks","cava","panera","mcdonald","chipotle","wendy","subway","pizza","cafe","diner","bbq","grill","dunkin","coffee","burger","sushi"], cat:"Food" },
  { words:["amazon","walmart","target","goodwill","ebay","etsy","costco","home depot","best buy","dollar"], cat:"Shopping" },
  { words:["kub","comcast","xfinity","spectrum","att","verizon","t-mobile","duke energy","electric","internet","cable","utility"], cat:"Utilities" },
  { words:["spotify","apple.com","netflix","hulu","disney","hbo","youtube premium","adobe","dropbox","chatgpt","openai"], cat:"Subscriptions" },
  { words:["sallie mae","navient","loan payment","student loan"], cat:"Debt" },
  { words:["draftkings","fanduel"], cat:"Gambling" },
  { words:["church","calvary","tithe","offering","ministry"], cat:"Tithes" },
  { words:["robinhood","acorns invest","fidelity","vanguard","schwab"], cat:"Investments", transfer:true },
  { words:["payroll","direct deposit","paycheck","salary"], cat:"Income", income:true },
  { words:["transfer to savings","venmo","cashapp","zelle","paypal transfer"], cat:"Transfer", transfer:true },
  { words:["uber","lyft","taxi"], cat:"Transportation" },
  { words:["publix","kroger","whole foods","aldi","trader joe","harris teeter"], cat:"Groceries" },
  { words:["shell","exxon","bp","chevron","gas station"], cat:"Gas" },
]

// ─── Helpers ─────────────────────────────────────────────────────────────────
function inferDesc(desc: string): { category: string; isTransfer: boolean; isIncome: boolean } | null {
  if (!desc) return null
  const d = desc.toLowerCase()
  for (const r of MERCHANT_RULES) {
    if (r.words.some(w => d.includes(w)))
      return { category: r.cat, isTransfer: !!r.transfer, isIncome: !!r.income }
  }
  return null
}

function normMerchant(desc: string): string {
  if (!desc) return ""
  const d = desc.toLowerCase()
  for (const r of MERCHANT_RULES) {
    const h = r.words.find(w => d.includes(w))
    if (h) return h.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ")
  }
  return desc.trim().split(/\s+/).slice(0, 2).join(" ")
}

function normCat(raw: string): string {
  if (!raw) return "Uncategorized"
  const k = raw.trim().toLowerCase().replace(/[^a-z]/g, "")
  return CAT_SYN[k] || raw.trim().replace(/\b\w/g, c => c.toUpperCase())
}

function cleanAmt(s: unknown): number | null {
  if (s == null) return null
  let str = String(s).trim()
  if (!str || str === "-" || str === "—") return null
  let neg = false
  if (str.startsWith("(") && str.endsWith(")")) { neg = true; str = str.slice(1, -1) }
  str = str.replace(/[$,\s]/g, "")
  if (str.startsWith("-")) { neg = true; str = str.slice(1) }
  const v = parseFloat(str)
  if (isNaN(v)) return null
  return neg ? -v : v
}

function parseDate(raw: string, yr?: number): Date | null {
  if (!raw || !raw.trim()) return null
  const s = raw.trim()
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3])
  const dm = s.match(/^(\d{1,2})-([A-Za-z]{3,})$/) || s.match(/^([A-Za-z]{3,})-(\d{1,2})$/)
  if (dm) {
    let day: number, mon: string
    if (/^\d/.test(dm[1])) { day = +dm[1]; mon = dm[2] } else { mon = dm[1]; day = +dm[2] }
    const mi = MONTH_SHORT.indexOf(mon.toLowerCase().slice(0, 3))
    if (mi >= 0) return new Date(yr || new Date().getFullYear(), mi, day)
  }
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : d
}

const CUR_RE = /^\s*[$€£]?\s*\(?\s*-?\s*(\d{1,3}(,\d{3})*|\d+)(\.\d+)?\s*\)?\s*$/
const looksNum = (s: string): boolean => {
  if (!s) return false
  const t = String(s).trim()
  if (!t) return false
  if (["date","total","totals","next month goal"].includes(t.toLowerCase())) return false
  return CUR_RE.test(t)
}
const validCat = (c: string): boolean => {
  if (!c) return false
  const s = String(c).trim().toLowerCase()
  return !!s && s !== "date" && !looksNum(s)
}
const isMonName = (s: string): boolean => {
  const k = s.trim().toLowerCase()
  return MONTH_NAMES.includes(k) || MONTH_SHORT.includes(k.slice(0, 3))
}
const getMonIdx = (s: string): number => {
  const k = s.trim().toLowerCase()
  const f = MONTH_NAMES.indexOf(k)
  if (f >= 0) return f
  return MONTH_SHORT.indexOf(k.slice(0, 3))
}

function sanHeaders(raw: string[]): string[] {
  return raw.map(h => {
    const s = (h == null ? "" : String(h)).trim()
    return looksNum(s) ? "" : s
  })
}

function fillHeaders(headers: string[], colVals: number[][]): string[] {
  return headers.map((h, i) => {
    if (h.trim() !== "") return h
    const vs = colVals[i] || []
    if (!vs.length) return h
    const avg = vs.reduce((a, b) => a + b, 0) / vs.length
    return (avg > 200 || vs.some(v => v > 500)) ? "income" : h
  })
}

// ─── Wide Parser ─────────────────────────────────────────────────────────────
export function parseWide(
  text: string,
  yr?: number,
): { transactions: Transaction[]; declaredTotals: Record<string, number>; categoryGoals: Record<string, number> } {
  const baseYr = yr || new Date().getFullYear()
  const lines = text.split(/\r?\n/)
  const txs: Transaction[] = []
  const totals: Record<string, number> = {}
  const goals: Record<string, number> = {}

  let headers: string[] | null = null
  let section: string | null = null
  let monthIdx: number | null = null
  let pendHdr: string[] | null = null
  let colVals: number[][] | null = null
  let pendRows: { cells: string[]; rawDate: string; date: Date | null; mo: number; yr2: number }[] | null = null

  const finalize = () => {
    if (!pendHdr) return
    const filled = fillHeaders(pendHdr, colVals!)
    headers = filled
    if (pendRows) {
      for (const { cells, rawDate, date, mo, yr2 } of pendRows) {
        const ml = `${yr2}-${String((date ? date.getMonth() : mo) + 1).padStart(2, "0")}`
        headers.forEach((h, ci) => {
          if (!h || h.toLowerCase() === "date" || ci === 0) return
          const v = cleanAmt(cells[ci])
          if (v === null) return
          const cat = normCat(h)
          const isInc = h.trim().toLowerCase() === "income"
          txs.push({
            date, category: cat, amount: Math.abs(v),
            type: isInc ? "income" : "expense",
            month_label: ml, source_section: section || "",
            raw_date: rawDate, raw_col: h,
            description: "", merchant: "",
          })
        })
      }
    }
    pendHdr = null; colVals = null; pendRows = null
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const cells = line.split("\t").map(c => c.trim())
    const nonEmpty = cells.filter(c => c !== "")
    if (!nonEmpty.length) continue

    if (nonEmpty.length <= 2 && isMonName(nonEmpty[0])) {
      finalize(); monthIdx = getMonIdx(nonEmpty[0]); section = nonEmpty[0]; continue
    }
    if (cells[0].toLowerCase().trim() === "date") {
      finalize()
      const rh = sanHeaders(cells.map(c => c.toLowerCase().trim()))
      pendHdr = rh; colVals = rh.map(() => []); pendRows = []; headers = null; continue
    }
    if (!pendHdr && !headers) continue

    const fc = cells[0].toLowerCase().trim()
    if (fc === "total" || fc === "totals") {
      finalize()
      headers!.forEach((h, ci) => {
        if (!validCat(h) || h === "date") return
        const v = cleanAmt(cells[ci])
        if (v !== null) totals[normCat(h)] = (totals[normCat(h)] || 0) + Math.abs(v)
      })
      continue
    }
    if (fc.includes("next month") || fc.includes("goal")) {
      finalize()
      headers!.forEach((h, ci) => {
        if (!validCat(h) || h === "date") return
        const v = cleanAmt(cells[ci])
        if (v !== null) goals[normCat(h)] = v
      })
      continue
    }

    const rawDate = cells[0]
    const date = parseDate(rawDate, baseYr)
    let mo = monthIdx ?? (date ? date.getMonth() : 0)
    const dm = rawDate.match(/^(\d{1,2})-([A-Za-z]{3,})$/) || rawDate.match(/^([A-Za-z]{3,})-(\d{1,2})$/)
    if (dm) {
      const ms = /^\d/.test(dm[1]) ? dm[2] : dm[1]
      const mi = MONTH_SHORT.indexOf(ms.toLowerCase().slice(0, 3))
      if (mi >= 0) mo = mi
    }
    const yr2 = date ? date.getFullYear() : baseYr

    if (pendHdr) {
      pendHdr.forEach((_, ci) => {
        if (ci === 0) return
        const v = cleanAmt(cells[ci])
        if (v !== null) colVals![ci].push(Math.abs(v))
      })
      pendRows!.push({ cells: [...cells], rawDate, date, mo, yr2 })
    } else {
      const ml = `${yr2}-${String((date ? date.getMonth() : mo) + 1).padStart(2, "0")}`
      headers!.forEach((h, ci) => {
        if (!h || h.toLowerCase() === "date" || ci === 0) return
        const v = cleanAmt(cells[ci])
        if (v === null) return
        const cat = normCat(h)
        const isInc = h.trim().toLowerCase() === "income"
        txs.push({
          date, category: cat, amount: Math.abs(v),
          type: isInc ? "income" : "expense",
          month_label: ml, source_section: section || "",
          raw_date: rawDate, raw_col: h, description: "", merchant: "",
        })
      })
    }
  }
  finalize()
  return { transactions: txs, declaredTotals: totals, categoryGoals: goals }
}

// ─── Tall Parser ─────────────────────────────────────────────────────────────
export function parseTall(text: string): { rows: Transaction[]; errors: string[] } {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim())
  const rows: Transaction[] = []
  const errors: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    let parts = line.split(/\t/).map(p => p.trim()).filter(p => p)
    if (parts.length === 1) parts = line.split(/\s{2,}/).map(p => p.trim()).filter(p => p)

    const push = (date: Date | null, desc: string, cat: string, amt: number) => {
      const cn = normCat(cat)
      const inf = inferDesc(desc)
      const fc = (cn === "Uncategorized" && inf) ? inf.category : cn
      const mer = normMerchant(desc)
      const isInc = fc === "Income" || (inf?.isIncome ?? false)
      const isTr = fc === "Transfer" || (inf?.isTransfer ?? false)
      rows.push({
        date, description: desc, merchant: mer, category: fc, amount: Math.abs(amt),
        type: isInc ? "income" : isTr ? "transfer" : "expense",
        month_label: date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}` : "",
        isTransfer: isTr, raw_date: "", raw_col: "",
      })
    }

    if (parts.length >= 4) {
      const d = parseDate(parts[0])
      const a = cleanAmt(parts[parts.length - 1])
      if (a !== null) { push(d, parts[1], parts[2], a); continue }
    }
    if (parts.length === 3) {
      const d = parseDate(parts[0])
      const a = cleanAmt(parts[2])
      if (a !== null) { push(d, d ? "" : parts[0], parts[1], a); continue }
    }
    if (parts.length === 2) {
      const a = cleanAmt(parts[1])
      if (a !== null) { push(null, "", parts[0], a); continue }
      const b = cleanAmt(parts[0])
      if (b !== null) { push(null, "", parts[1], b); continue }
    }
    errors.push(`Line ${i + 1}: "${line}"`)
  }
  return { rows, errors }
}

// ─── Format Detector ─────────────────────────────────────────────────────────
export function detectFmt(text: string): "wide" | "tall" {
  const lines = text.trim().split(/\r?\n/).filter(l => l.trim())
  const mx = Math.max(...lines.map(l => (l.match(/\t/g) || []).length))
  if (mx >= 3) return "wide"
  for (const l of lines) {
    if (l.trim().toLowerCase().startsWith("date")) return "wide"
    break
  }
  return "tall"
}

export { validCat }
