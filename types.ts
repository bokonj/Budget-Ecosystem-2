export interface Transaction {
  date: Date | null
  description: string
  merchant: string
  category: string
  amount: number
  type: "expense" | "income" | "transfer"
  month_label: string
  isTransfer?: boolean
  source_section?: string
  raw_date?: string
  raw_col?: string
}

export interface CategorySummary {
  category: string
  total: number
  count: number
  pct: number
  avg: number
  max: number
}

export interface Summary {
  totalExpense: number
  totalIncome: number
  net: number
  categories: CategorySummary[]
  savingsRate: number | null
}

export interface MonthData {
  month: string
  expenses: number
  income: number
  count: number
  cats: Record<string, number>
  net: number
  topCat: string
}

export interface CashflowEntry {
  month: string
  income: number
  expenses: number
  savings: number
  savingsRate: number | null
}

export interface TimeSeriesEntry {
  date: string
  amount: number
  cumulative: number
}

export interface RecurringItem {
  label: string
  category: string
  avgAmount: number
  frequency: string
  occurrences: number
  nextExpected: Date
  avgGapDays: number
}

export interface Insight {
  color: string
  icon: string
  label: string
  type: "positive" | "warning" | "danger" | "info"
  text: string
  suggestion?: string | null
  benchmarks?: { label: string; value: string; color: string }[]
  isFunFact?: boolean
}

export interface ParseResult {
  transactions: Transaction[]
  declaredTotals: Record<string, number>
  categoryGoals: Record<string, number>
  format: "wide" | "tall"
}

export interface AutoLearnPrompt {
  tx: Transaction
  newCategory: string
  similarCount: number
  similar: Transaction[]
}

export interface UserRule {
  pattern: string
  category: string
}

export interface Account {
  id: number
  name: string
  type: string
  balance: number
}
