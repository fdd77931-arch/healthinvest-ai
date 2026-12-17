'use client'
import { useMemo, useState } from 'react'
import { cagr, companies, companyById, compact, financeById, financials, growth, latestOf, num, pct, ratio } from './data'
import type { FinancialYear } from './types'

const METRICS = [
  ['revenue', '营业收入'], ['netIncome', '归母净利润'], ['rd', '研发费用'],
  ['ocf', '经营现金流'], ['cash', '现金及等价物'],
] as const
type Metric = typeof METRICS[number][0]

function axisNumber(v: number) {
  const a = Math.abs(v)
  if (a >= 1000) return (v / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k'
  return a >= 10 ? v.toFixed(0) : v.toFixed(1)
}

function TrendChart({ years, metric, currency }: { years: FinancialYear[]; metric: Metric; currency: string }) {
  const values = years.map(y => y[metric] as number | null)
  const present = values.filter((v): v is number => v !== null)
  if (!present.length) return <p className="empty">该指标在本序列中无可比较数值。</p>
  const max = Math.max(0, ...present), min = Math.min(0, ...present), span = (max - min) || 1
  const top = 26, bottom = 170
  const yy = (v: number) => top + (max - v) / span * (bottom - top)
  const zero = yy(0), x0 = 56, step = 140, bw = 64
  return <div className="chart-wrap"><svg viewBox="0 0 640 225" role="img" aria-label={'年度' + METRICS.find(m => m[0] === metric)?.[1] + '柱状图'}>
    {[0, .25, .5, .75, 1].map(t => { const v = max - t * span; return <g key={t}><line x1="48" x2="628" y1={yy(v)} y2={yy(v)} stroke="#2b3a47" /><text x="43" y={yy(v) + 4} textAnchor="end">{axisNumber(v)}</text></g> })}
    {years.map((row, i) => { const v = row[metric]; if (v === null) return <g key={row.year}><text x={x0 + i * step + bw / 2} y={bottom + 27} textAnchor="middle">{row.year}</text><text x={x0 + i * step + bw / 2} y={zero - 8} textAnchor="middle" className="chart-missing">—</text></g>; const y = yy(v); return <g key={row.year}><rect x={x0 + i * step} y={Math.min(y, zero)} width={bw} height={Math.max(2, Math.abs(y - zero))} rx="2" fill={v < 0 ? '#f39a8a' : '#7adbc7'} /><text x={x0 + i * step + bw / 2} y={v >= 0 ? y - 7 : y + 16} textAnchor="middle">{axisNumber(v)}</text><text x={x0 + i * step + bw / 2} y={bottom + 27} textAnchor="middle">{row.year}</text></g> })}
  </svg><p className="tiny">单位：百万 {currency}。Y 轴从 {Math.min(0, ...present).toLocaleString('zh-CN')} 到 {Math.max(0, ...present).toLocaleString('zh-CN')}；数值标签经过四舍五入。{metric === 'netIncome' && '负值表示报告期净亏损。'}</p></div>
}

export default function FinancialAnalysis() {
  const sorted = useMemo(() => [...financials.companies].sort((a, b) => (companyById.get(a.companyId)?.name || '').localeCompare(companyById.get(b.companyId)?.name || '', 'zh-CN')), [])
  const [selected, setSelected] = useState('lilly')
  const [metric, setMetric] = useState<Metric>('revenue')
  const [assumedGrowth, setAssumedGrowth] = useState('10')
  const [multiple, setMultiple] = useState('5')
  const [cohort, setCohort] = useState('全部')
  const [metricFilter, setMetricFilter] = useState('全部')
  const fin = financeById.get(selected)!
  const company = companyById.get(selected)!
  const latest = latestOf(fin)
  const earlier = fin.years[0]
  const revWithValue = fin.years.filter(y => y.revenue !== null)
  const valuationYear = revWithValue[revWithValue.length - 1]
  const implied = valuationYear?.revenue !== null && valuationYear?.revenue !== undefined
    ? valuationYear.revenue * (1 + Number(assumedGrowth) / 100) * Number(multiple) : null
  const validScenario = assumedGrowth !== '' && multiple !== '' && Number(assumedGrowth) >= -100 && Number(assumedGrowth) <= 1000 && Number(multiple) >= 0 && Number(multiple) <= 1000
  const ranking = financials.companies.filter(c => {
    const hitRegion = cohort === '全部' || companyById.get(c.companyId)?.region === cohort
    if (!hitRegion) return false
    if (!metricFilter.length || metricFilter === '全部') return true
    const l = latestOf(c)
    if (metricFilter === '盈利') return (l.netIncome ?? 0) > 0
    if (metricFilter === '亏损') return (l.netIncome ?? 0) < 0
    return true
  }).sort((a, b) => (cagr(a, 'revenue') ?? -999) - (cagr(b, 'revenue') ?? -999)).reverse()
  const missingFinance = companies.filter(c => !financeById.has(c.id))
  const switchCompany = (id: string) => { setSelected(id); setMetric('revenue') }
  return <section>
    <div className="section-head"><div><small>HISTORY BEFORE OPINION</small><h2>历史经营与估值情景</h2></div><span className="counter">{financials.companies.length} 家 × FY2022–FY2025</span></div>
    <p className="lede">将研究样本从 2 家扩展到 <strong>{financials.companies.length} 家</strong>可比较企业：原始币种、年度报告口径。先看收入、利润、研发和现金的历史轨迹，再做估值假设；这里不是实时行情，也不提供投资买卖建议。</p>
    <div className="analysis-controls panel">
      <label>研究公司<select value={selected} onChange={e => switchCompany(e.target.value)}>{sorted.map(c => <option key={c.companyId} value={c.companyId}>{companyById.get(c.companyId)?.name} · {c.ticker}</option>)}</select></label>
      <div><b>{company.nameEn}</b><p>{company.ticker} · {company.listing} · {company.kind} · 单位：百万 {fin.currency}</p></div>
      <a href={fin.sourceUrl} target="_blank" rel="noreferrer">查看财务来源页 ↗</a>
      <p className="tiny">{fin.basis}。覆盖 {fin.years[0]?.year}–{latest.year}，共 {fin.years.length} 个年度。{fin.years.length < 4 && '该企业上市/披露较晚，较早年度缺失不按 0 处理。'}</p>
    </div>
    <div className="metric-grid">
      <div><small>营业收入 · {latest.year}</small><b>{compact(latest.revenue, fin.currency)}</b><span>2022 至最新：{pct(growth(fin, 'revenue'))}</span></div>
      <div><small>归母净利润 · {latest.year}</small><b className={(latest.netIncome ?? 0) < 0 ? 'neg' : ''}>{compact(latest.netIncome, fin.currency)}</b><span>净利率 {pct(ratio(latest.netIncome, latest.revenue))}</span></div>
      <div><small>研发费用 · {latest.year}</small><b>{compact(latest.rd, fin.currency)}</b><span>研发强度 {pct(ratio(latest.rd, latest.revenue))}</span></div>
      <div><small>经营现金流 · {latest.year}</small><b className={(latest.ocf ?? 0) < 0 ? 'neg' : ''}>{compact(latest.ocf, fin.currency)}</b><span>现金及等价物 {compact(latest.cash, fin.currency)}</span></div>
    </div>
    <div className="panel chart-panel">
      <div className="section-head compact"><div><small>COMPANY HISTORY</small><h3>{company.name} · 年度轨迹</h3></div><div className="switch" role="group" aria-label="财务指标">{METRICS.map(([key, label]) => <button key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>{label}</button>)}</div></div>
      <TrendChart years={fin.years} metric={metric} currency={fin.currency} />
    </div>
    <div className="panel"><div className="section-head compact"><div><small>AUDITED SNAPSHOT</small><h3>年度数据表</h3></div><a href={latest.filingUrl} target="_blank" rel="noreferrer">原始披露入口 ↗</a></div>
      <div className="scrolltable"><table><thead><tr><th>财年</th><th>营业收入</th><th>净利润</th><th>研发费用</th><th>经营现金流</th><th>现金及等价物</th><th>收入同比</th></tr></thead><tbody>{fin.years.map((r, i) => { const prev = i > 0 ? fin.years[i - 1].revenue : null; const yoy = prev && r.revenue !== null ? (r.revenue / prev - 1) * 100 : null; return <tr key={r.year}><td>{r.year}</td><td>{num(r.revenue)}</td><td className={(r.netIncome ?? 0) < 0 ? 'neg' : ''}>{num(r.netIncome)}</td><td>{num(r.rd)}</td><td>{num(r.ocf)}</td><td>{num(r.cash)}</td><td>{pct(yoy)}</td></tr> })}</tbody></table></div>
      <p className="tiny">数值单位：百万 {fin.currency}。优先按年度合并报表归母口径；跨年度披露重述时取最新申报值。缺失显示为“—”，不当作 0。链接指向申报索引或数据来源页，不是实时行情。</p>
    </div>
    <div className="panel scenario"><div className="section-head compact"><div><small>ILLUSTRATIVE ONLY</small><h3>收入倍数情景</h3></div><span className="tiny">基期：FY {valuationYear?.year ?? '—'} 集团营收</span></div>
      <div className="scenario-grid"><label>假设下一年营收增速（%）<input type="number" min="-100" max="1000" value={assumedGrowth} onChange={e => setAssumedGrowth(e.target.value)} /></label><label>假设 P/S 倍数<input type="number" min="0" max="1000" step="0.1" value={multiple} onChange={e => setMultiple(e.target.value)} /></label><output>隐含股权市值　{validScenario && implied !== null ? compact(implied, fin.currency) : '请输入有效假设'}</output></div>
      <p className="tiny">公式：FY {valuationYear?.year ?? '—'} 营业收入 ×（1 + 假设收入增速）× 假设 P/S。默认值仅为可编辑示例，不是预测或目标价；P/S 不适用于亏损/无收入企业，也没有纳入净现金、债务、摊薄和板块差异。实际估值需另行接入同期市值、股本、现金与可比交易。</p>
    </div>
    <div className="panel"><div className="section-head compact"><div><small>SCREEN THE COHORT</small><h3>历史经营筛选</h3></div><span className="counter">{ranking.length} 家</span></div>
      <div className="filterbar"><label>地区<select value={cohort} onChange={e => setCohort(e.target.value)}><option>全部</option><option>国内</option><option>海外</option></select></label><label>最新年度净利润<select value={metricFilter} onChange={e => setMetricFilter(e.target.value)}><option>全部</option><option>盈利</option><option>亏损</option></select></label></div>
      <div className="scrolltable"><table><thead><tr><th>公司</th><th>地区</th><th>最新财年</th><th>营收 CAGR*</th><th>最新净利率</th><th>研发强度</th><th>经营现金流</th></tr></thead><tbody>{ranking.map(c => { const l = latestOf(c); const co = companyById.get(c.companyId)!; return <tr key={c.companyId}><td><button className="table-link" onClick={() => { switchCompany(c.companyId); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{co.name} ↗</button></td><td>{co.region}</td><td>{l.year}</td><td>{pct(cagr(c, 'revenue'))}</td><td className={(l.netIncome ?? 0) < 0 ? 'neg' : ''}>{pct(ratio(l.netIncome, l.revenue))}</td><td>{pct(ratio(l.rd, l.revenue))}</td><td className={(l.ocf ?? 0) < 0 ? 'neg' : ''}>{compact(l.ocf, c.currency)}</td></tr> })}</tbody></table></div>
      <p className="tiny">* CAGR 为该企业本序列首末年的营业收入复合增速；只有 1 个年度或缺少基期时显示 “—”。排序按可用 CAGR 降序；缺失值不参与排名。净利率、研发强度是公司整体口径，不代表 GLP-1 业务利润率或研发回报。</p>
    </div>
    <p className="note">财务覆盖 {financials.companies.length}/{companies.length} 家；未采集标准化年度财务序列：{missingFinance.map(c => c.name).join('、')}。这些企业仍可在企业样本库和管线库查看；本版不填造缺失数字。原始数据核查日：{financials.asOf}。</p>
  </section>
}
