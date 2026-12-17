import companiesRaw from '../lib/companies.json'
import pipelineRaw from '../lib/pipeline.json'
import financialsRaw from '../lib/financials.json'
import diseasesRaw from '../lib/diseases.json'
import recordsRaw from '../lib/records.json'
import type { Company, Asset, FinancialData, Disease, ResearchRecord } from './types'

export const companies = companiesRaw as unknown as Company[]
export const assets = pipelineRaw as unknown as Asset[]
export const financials = financialsRaw as unknown as FinancialData
export const diseases = diseasesRaw as unknown as Disease[]
export const records = recordsRaw as unknown as ResearchRecord[]
export const companyById = new Map(companies.map(c => [c.id, c]))
export const companyName = (id: string) => companyById.get(id)?.name ?? id
export const assetById = new Map(assets.map(a => [a.id, a]))
export const financeById = new Map(financials.companies.map(c => [c.companyId, c]))
export const assetsByCompany = new Map(companies.map(c => [c.id, assets.filter(a => a.companyIds.includes(c.id))]))
export const financeCount = financials.companies.length
export const stages = ['已上市', 'III期', 'II期', 'I期'] as const
export const stageCounts = Object.fromEntries(stages.map(s => [s, assets.filter(a => a.stage === s).length])) as Record<(typeof stages)[number], number>
export const mechanismClasses = Array.from(new Set(assets.map(a => a.mechanismClass)))

export const legacyIds: Record<string, string> = {
  LLY: 'company:lilly', NVO: 'company:novo', NHANES: 'disease:obesity',
  NCT04184622: 'asset:tirzepatide', NCT03548935: 'asset:semaglutide',
}

export function num(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined) return '—'
  return value.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}
export function compact(value: number | null | undefined, currency: string) {
  if (value === null || value === undefined) return '—'
  if (Math.abs(value) >= 1000) return (value / 1000).toFixed(2) + ' 十亿 ' + currency
  return num(value) + ' 百万 ' + currency
}
export function ratio(a: number | null | undefined, b: number | null | undefined) {
  if (a === null || a === undefined || b === null || b === undefined || b === 0) return null
  return a / b * 100
}
export function pct(v: number | null | undefined) {
  return v === null || v === undefined ? '—' : v.toFixed(1) + '%'
}
export function latestOf(c: FinancialData['companies'][number]) {
  return c.years[c.years.length - 1]
}
export function growth(c: FinancialData['companies'][number], key: 'revenue' | 'netIncome' | 'rd' | 'ocf' | 'cash') {
  const withVal = c.years.filter(y => y[key] !== null && y[key] !== undefined)
  if (withVal.length < 2) return null
  const first = withVal[0][key] as number
  const last = withVal[withVal.length - 1][key] as number
  if (first === 0) return null
  return (last / first - 1) * 100
}
export function cagr(c: FinancialData['companies'][number], key: 'revenue' | 'netIncome' | 'rd' | 'ocf' | 'cash') {
  const withVal = c.years.filter(y => y[key] !== null && y[key] !== undefined)
  if (withVal.length < 2) return null
  const first = withVal[0][key] as number
  const last = withVal[withVal.length - 1][key] as number
  const periods = withVal[withVal.length - 1].year - withVal[0].year
  if (first <= 0 || periods <= 0) return null
  return (Math.pow(last / first, 1 / periods) - 1) * 100
}
