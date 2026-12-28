import { cagr, pct } from './data'
import type { FinancialCompany, FinancialYear } from './types'

export const METRICS = [
  ['revenue', '营业收入'], ['netIncome', '归母净利润'], ['rd', '研发费用'],
  ['ocf', '经营现金流'], ['cash', '现金及等价物'],
] as const
export type Metric = typeof METRICS[number][0]
export type ForecastPoint = { year: number; base: number; low: number; high: number }
export type ForecastResult = { ok: true; points: ForecastPoint[]; growth: number; band: number; lowGrowth: number; highGrowth: number } | { ok: false; reason: string }

export const labelOf = (metric: Metric) => METRICS.find(([key]) => key === metric)?.[1] || metric

export function axisNumber(v: number) {
  const a = Math.abs(v)
  if (a >= 1000) return (v / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k'
  return a >= 10 ? v.toFixed(0) : v.toFixed(1)
}
export function defaultGrowth(fin: FinancialCompany) {
  const value = cagr(fin, 'revenue')
  return value === null ? '0' : String(Math.round(value * 10) / 10)
}
export function yoyRevenue(fin: { years: FinancialYear[] }) {
  const rows = fin.years.filter(y => y.revenue !== null)
  return rows.slice(1).map((row, i) => row.revenue! / rows[i].revenue! - 1).filter(Number.isFinite).map(x => x * 100)
}

export function buildForecast(years: FinancialYear[], metric: Metric, growthText: string, bandText: string, horizon: number): ForecastResult {
  if (metric === 'cash') return { ok: false, reason: '现金余额不纳入外推：它取决于资本开支、融资、分红和并购等额外假设。上方仍可查看现金的实际年度轨迹。' }
  const latest = years[years.length - 1]
  if (latest.revenue === null || latest.revenue <= 0) return { ok: false, reason: '最新年度没有可用的营业收入基期，无法建立情景预测；仍可查看已有历史指标。' }
  const revenueBase = latest.revenue
  if (growthText.trim() === '' || bandText.trim() === '') return { ok: false, reason: '请输入年增速与情景区间，才能生成预测。' }
  const g = Number(growthText), b = Number(bandText)
  if (!Number.isFinite(g) || !Number.isFinite(b) || g <= -100 || g > 300 || b < 0 || b > 50) return { ok: false, reason: '请输入有效假设：年增速需大于 -100% 且不超过 300%，情景区间为 0–50 个百分点。' }
  let multiplier = 1
  if (metric !== 'revenue') {
    const actual = latest[metric]
    if (actual === null) return { ok: false, reason: `${labelOf(metric)} 最新年度缺少数值，无法以收入比例法外推。` }
    multiplier = actual / revenueBase
    if (!Number.isFinite(multiplier) || Math.abs(multiplier) > 1.5) {
      return { ok: false, reason: `${labelOf(metric)} 与营收的最新比值异常（${pct(multiplier * 100)}）。固定比例假设不适用，请查看历史轨迹或切换指标。` }
    }
  }
  const lowGrowth = Math.max(-99, g - b), highGrowth = Math.min(500, g + b)
  const growthFactor = (rate: number, k: number) => Math.pow(1 + rate / 100, k)
  return {
    ok: true, growth: g, band: b, lowGrowth, highGrowth,
    points: Array.from({ length: horizon }, (_, i) => {
      const k = i + 1
      return {
        year: latest.year + k,
        base: revenueBase * growthFactor(g, k) * multiplier,
        low: revenueBase * growthFactor(lowGrowth, k) * multiplier,
        high: revenueBase * growthFactor(highGrowth, k) * multiplier,
      }
    }),
  }
}

