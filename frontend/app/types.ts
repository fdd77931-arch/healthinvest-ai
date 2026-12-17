export type Citation = { label: string; url: string }
export type Company = {
  id: string; name: string; nameEn: string; ticker: string; listing: string;
  region: '国内' | '海外'; country: string; kind: string; summary: string;
  website: string; asOf: string
}
export type Trial = {
  nct: string; title: string; officialTitle: string; status: string; statusLabel: string;
  statusDate: string; startDate: string; completionDate: string; phaseList: string[];
  phaseLabel: string; enrollment: number; conditions: string[]; leadSponsor: string; url: string
}
export type Asset = {
  id: string; name: string; aliases: string[]; companyIds: string[];
  mechanism: string; mechanismClass: string; route: string; areas: string[];
  stage: '已上市' | 'III期' | 'II期' | 'I期'; trial: Trial; note: string;
  sources: Citation[]; lastUpdate: string; asOf: string
}
export type FinancialYear = {
  year: number; revenue: number | null; netIncome: number | null; rd: number | null;
  ocf: number | null; cash: number | null; filingUrl: string
}
export type FinancialCompany = {
  companyId: string; ticker: string; currency: string; unit: string; basis: string;
  sourceUrl: string; years: FinancialYear[]
}
export type FinancialData = { asOf: string; period: string; unit: string; companies: FinancialCompany[] }
export type Disease = {
  id: string; name: string; group: string; sub: string; period: string; url: string;
  stats: { label: string; value: string }[]; notes: string[]
}
export type ResearchRecord = {
  id: string; title: string; group: string; sub: string; url: string; period: string;
  fields: Record<string, string>; sources?: Citation[]
}
