'use client'
import { useMemo, useState } from 'react'
import { cagr, companies, companyById, compact, financeById, financials, growth, latestOf, num, pct, ratio } from './data'
import type { FinancialCompany, FinancialYear } from './types'

const METRICS = [
  ['revenue', '营业收入'], ['netIncome', '归母净利润'], ['rd', '研发费用'],
  ['ocf', '经营现金流'], ['cash', '现金及等价物'],
] as const
type Metric = typeof METRICS[number][0]
type ForecastPoint = { year: number; base: number; low: number; high: number }
type ForecastResult = { ok: true; points: ForecastPoint[]; growth: number; band: number; lowGrowth: number; highGrowth: number } | { ok: false; reason: string }

const labelOf = (metric: Metric) => METRICS.find(([key]) => key === metric)?.[1] || metric

function axisNumber(v: number) {
  const a = Math.abs(v)
  if (a >= 1000) return (v / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k'
  return a >= 10 ? v.toFixed(0) : v.toFixed(1)
}
function defaultGrowth(fin: FinancialCompany) {
  const value = cagr(fin, 'revenue')
  return value === null ? '0' : String(Math.round(value * 10) / 10)
}
function yoyRevenue(fin: { years: FinancialYear[] }) {
  const rows = fin.years.filter(y => y.revenue !== null)
  return rows.slice(1).map((row, i) => row.revenue! / rows[i].revenue! - 1).filter(Number.isFinite).map(x => x * 100)
}

function buildForecast(years: FinancialYear[], metric: Metric, growthText: string, bandText: string, horizon: number): ForecastResult {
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

function OutlookChart({ years, metric, forecast, currency }: { years: FinancialYear[]; metric: Metric; forecast: ForecastResult; currency: string }) {
  const history = years.map(y => ({ year: y.year, value: y[metric] as number | null }))
  const future = forecast.ok ? forecast.points : []
  const allYears = Array.from(new Set([...years.map(y => y.year), ...future.map(p => p.year)])).sort((a, b) => a - b)
  const values = [...history.map(h => h.value), ...future.flatMap(p => [p.low, p.high])].filter((v): v is number => v !== null)
  if (!values.length) return <p className="empty">该指标在本序列中无可比较数值。</p>
  let max = Math.max(0, ...values), min = Math.min(0, ...values)
  const padding = (max - min || Math.abs(max) || 1) * 0.07
  max += padding
  if (min < 0) min -= padding
  const W = 900, H = 302, L = 62, R = 27, T = 26, B = 45
  const plotW = W - L - R, plotH = H - T - B, n = allYears.length
  const xOf = (year: number) => L + (n <= 1 ? plotW / 2 : allYears.indexOf(year) * plotW / (n - 1))
  const yOf = (v: number) => T + (max - v) / (max - min || 1) * plotH
  const pathOf = (items: { year: number; value: number | null }[]) => {
    let path = '', open = false
    for (const item of items) {
      if (item.value === null) { open = false; continue }
      path += `${open ? 'L' : 'M'}${xOf(item.year).toFixed(1)},${yOf(item.value).toFixed(1)} `
      open = true
    }
    return path.trim()
  }
  const histPath = pathOf(history)
  const lastHistory = [...history].reverse().find(h => h.value !== null)
  const forecastPoints = forecast.ok && lastHistory ? [lastHistory, ...forecast.points.map(p => ({ year: p.year, value: p.base }))] : []
  const band: { year: number; low: number; high: number }[] = forecast.ok && lastHistory
    ? [{ year: lastHistory.year, low: lastHistory.value!, high: lastHistory.value! }, ...forecast.points.map(p => ({ year: p.year, low: p.low, high: p.high }))]
    : []
  const forecastPath = forecastPoints.length ? pathOf(forecastPoints) : ''
  const bandPath = band.length ? band.map(p => `${xOf(p.year).toFixed(1)},${yOf(p.high).toFixed(1)}`).join(' ') + ' ' + [...band].reverse().map(p => `${xOf(p.year).toFixed(1)},${yOf(p.low).toFixed(1)}`).join(' ') : ''
  return <div className="chart-wrap">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${labelOf(metric)}：历史实际与情景预测折线图`}>
      {[0, .25, .5, .75, 1].map(t => { const v = max - t * (max - min); return <g key={t}><line x1={L - 8} x2={W - 15} y1={yOf(v)} y2={yOf(v)} stroke="#2b3a47" /><text x={L - 16} y={yOf(v) + 4} textAnchor="end">{axisNumber(v)}</text></g> })}
      {min < 0 && <line x1={L} x2={W - R} y1={yOf(0)} y2={yOf(0)} stroke="#5e7c8b" strokeDasharray="3 4" />}
      {bandPath && <polygon points={bandPath} fill="#edbb75" opacity=".15"><title>情景区间：按基准年增速 ±{forecast.ok ? forecast.band : ''} 个百分点</title></polygon>}
      {histPath && <path d={histPath} fill="none" stroke="#7adbc7" strokeWidth="3.5" strokeLinejoin="round" />}
      {forecastPath && <path d={forecastPath} fill="none" stroke="#edbb75" strokeWidth="3" strokeDasharray="8 6" strokeLinejoin="round" />}
      {forecast.ok && lastHistory && <line x1={xOf(lastHistory.year)} x2={xOf(lastHistory.year)} y1={T - 5} y2={H - B + 2} stroke="#4c6778" strokeDasharray="3 5" />}
      {history.map((h, i) => h.value === null ? null : <g key={'h' + i}><circle cx={xOf(h.year)} cy={yOf(h.value)} r="5" fill={h.value < 0 ? '#f39a8a' : '#7adbc7'} stroke="#0b151d" strokeWidth="2"><title>{h.year} 实际：{num(h.value)} 百万 {currency}</title></circle></g>)}
      {forecast.ok && forecast.points.map(p => <circle key={'f' + p.year} cx={xOf(p.year)} cy={yOf(p.base)} r="4" fill="#0b1821" stroke="#edbb75" strokeWidth="2.5"><title>{p.year}E 基准：{num(p.base)} 百万 {currency}；区间 {num(p.low)} – {num(p.high)}</title></circle>)}
      {allYears.map(year => <text key={year} x={xOf(year)} y={H - 14} textAnchor="middle" fill={year > years[years.length - 1].year ? '#edbb75' : undefined}>{year > years[years.length - 1].year ? year + 'E' : year}</text>)}
      {lastHistory && forecast.ok && <text x={W - 17} y={T - 8} textAnchor="end" fill="#edbb75">预测 →</text>}
    </svg>
    <p className="tiny">单位：百万 {currency}。<span className="legend-inline">实线</span>为历史实际，<span className="legend-inline amber">虚线</span>为基准预测，<span className="legend-inline banded">阴影</span>为情景区间（敏感性示例，不是概率置信区间）。{metric === 'cash' && ' 现金余额不作外推。'}</p>
  </div>
}

export default function FinancialAnalysis() {
  const sorted = useMemo(() => [...financials.companies].sort((a, b) => (companyById.get(a.companyId)?.name || '').localeCompare(companyById.get(b.companyId)?.name || '', 'zh-CN')), [])
  const initial = financeById.get('lilly')!
  const [selected, setSelected] = useState('lilly')
  const [metric, setMetric] = useState<Metric>('revenue')
  const [growthInput, setGrowthInput] = useState(() => defaultGrowth(initial))
  const [bandInput, setBandInput] = useState('5')
  const [horizon, setHorizon] = useState(3)
  const [multiple, setMultiple] = useState('5')
  const [cohort, setCohort] = useState('全部')
  const [metricFilter, setMetricFilter] = useState('全部')
  const fin = financeById.get(selected)!
  const company = companyById.get(selected)!
  const latest = latestOf(fin)
  const forecast = useMemo(() => buildForecast(fin.years, metric, growthInput, bandInput, horizon), [fin, metric, growthInput, bandInput, horizon])
  const defaultForCompany = defaultGrowth(fin)
  const historicalYoy = yoyRevenue(fin)
  const growthBase = cagr(fin, 'revenue')
  const volatile = historicalYoy.some(v => Math.abs(v) >= 80) || Math.abs(growthBase ?? 0) >= 50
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
  const switchCompany = (id: string) => {
    setSelected(id); setMetric('revenue')
    setGrowthInput(defaultGrowth(financeById.get(id)!)); setBandInput('5'); setHorizon(3)
  }
  const resetForecast = () => { setGrowthInput(defaultForCompany); setBandInput('5'); setHorizon(3) }
  const validMultiple = multiple !== '' && Number(multiple) >= 0 && Number(multiple) <= 1000
  const terminal = forecast.ok ? forecast.points[forecast.points.length - 1] : null
  const implied = terminal && validMultiple ? terminal.base * Number(multiple) : null
  return <section>
    <div className="section-head"><div><small>TRENDS / FORECAST / VALUATION</small><h2>经营趋势、情景预测与估值</h2></div><span className="counter">{financials.companies.length} 家 × FY2022–FY2025</span></div>
    <p className="lede">用 <strong>{financials.companies.length} 家</strong>可比较企业的历史轨迹提出问题：先看增长、利润、研发和现金如何走到今天，再用可编辑的假设推到未来。预测是机械情景，不是分析师一致预期、统计置信区间或价格目标。</p>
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
      <div className="section-head compact"><div><small>HISTORY + SCENARIO</small><h3>{company.name} · 实际轨迹与情景外推</h3></div><div className="switch" role="group" aria-label="财务指标">{METRICS.map(([key, label]) => <button key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>{label}</button>)}</div></div>
      <OutlookChart years={fin.years} metric={metric} forecast={forecast} currency={fin.currency} />
      {metric !== 'cash' && <div className="filterbar forecast-controls" aria-label="预测假设">
        <label>假设年营收增速（%）<input type="number" min="-99" max="300" step="0.1" value={growthInput} onChange={e => setGrowthInput(e.target.value)} /></label>
        <label>情景区间 ±（百分点）<input type="number" min="0" max="50" step="0.5" value={bandInput} onChange={e => setBandInput(e.target.value)} /></label>
        <label>预测期<select value={horizon} onChange={e => setHorizon(Number(e.target.value))}><option value={2}>2 年</option><option value={3}>3 年</option><option value={5}>5 年</option></select></label>
        <button onClick={resetForecast}>用历史 CAGR 重置</button>
      </div>}
      {forecast.ok ? <>
        <div className="forecast-summary"><div><small>FY{terminal?.year}E 基准 · {labelOf(metric)}</small><b>{compact(terminal?.base, fin.currency)}</b></div><div><small>情景区间</small><b>{compact(terminal?.low, fin.currency)}<span> – </span>{compact(terminal?.high, fin.currency)}</b></div><div><small>基准假设</small><span>{metric === 'revenue' ? '' : `按最新年度${labelOf(metric)}÷营收比例保持不变；`}年营收增速 {forecast.growth}% ± {forecast.band} 个百分点</span></div></div>
        <div className="scrolltable"><table><thead><tr><th>预测年度</th><th>基准</th><th>低情景（{forecast.lowGrowth.toFixed(1)}%）</th><th>高情景（{forecast.highGrowth.toFixed(1)}%）</th></tr></thead><tbody>{forecast.points.map(p => <tr key={p.year}><td>{p.year}E</td><td>{num(p.base)}</td><td>{num(p.low)}</td><td>{num(p.high)}</td></tr>)}</tbody></table></div>
      </> : <p className="note forecast-warning">{forecast.reason}</p>}
      <p className="tiny forecast-method">方法：以 FY{latest.year} 营业收入为基期，按「(1 + 年营收增速)^t」外推；低／高情景分别使用年增速 −／＋情景区间。净利润、研发费用、经营现金流按最近财年各自占营收的比例联动（可由切换指标查看），不代表成本结构或利润率的真实变化。{historicalYoy.length > 0 && ` 历史营收同比：${historicalYoy.map(v => v.toFixed(1) + '%').join(' / ')}。`}{growthBase !== null && ` 默认增速为历史收入 CAGR ${growthBase.toFixed(1)}%。`}{growthBase === null && latest.revenue !== null && ' 仅有不足两个营收年度，无法计算历史 CAGR，默认增速为 0%，请自行设定。'}{volatile && ' 历史同比波动较大，机械外推尤其不能视为预测结论。'}</p>
    </div>

    <div className="panel"><div className="section-head compact"><div><small>AUDITED SNAPSHOT</small><h3>年度数据表</h3></div><a href={latest.filingUrl} target="_blank" rel="noreferrer">原始披露入口 ↗</a></div>
      <div className="scrolltable"><table><thead><tr><th>财年</th><th>营业收入</th><th>净利润</th><th>研发费用</th><th>经营现金流</th><th>现金及等价物</th><th>收入同比</th></tr></thead><tbody>{fin.years.map((r, i) => { const prev = i > 0 ? fin.years[i - 1].revenue : null; const yoy = prev && r.revenue !== null ? (r.revenue / prev - 1) * 100 : null; return <tr key={r.year}><td>{r.year}</td><td>{num(r.revenue)}</td><td className={(r.netIncome ?? 0) < 0 ? 'neg' : ''}>{num(r.netIncome)}</td><td>{num(r.rd)}</td><td>{num(r.ocf)}</td><td>{num(r.cash)}</td><td>{pct(yoy)}</td></tr> })}</tbody></table></div>
      <p className="tiny">数值单位：百万 {fin.currency}。优先按年度合并报表归母口径；跨年度披露重述时取最新申报值。缺失显示为“—”，不当作 0。链接指向申报索引或数据来源页，不是实时行情。</p>
    </div>

    <div className="panel scenario"><div className="section-head compact"><div><small>FROM SCENARIO TO MULTIPLE</small><h3>基于预测终点的 P/S 情景</h3></div><span className="tiny">基准终点：FY {terminal?.year ?? '—'}E 营收</span></div>
      {terminal ? <><div className="scenario-grid"><label>假设 P/S 倍数<input type="number" min="0" max="1000" step="0.1" value={multiple} onChange={e => setMultiple(e.target.value)} /></label><output>隐含股权市值　{validMultiple ? compact(implied, fin.currency) : '请输入有效倍数'}</output></div>
      <p className="tiny">公式：FY {terminal.year}E 基准预测营收 × 假设 P/S = 隐含股权市值。预测营收来自上方增速与情景区间；默认可编辑、仅作机械演练，不是目标价。没有纳入净现金、债务、摊薄、实际股本或可比交易；P/S 对亏损/无收入企业也可能不适用。</p></>
      : <p className="note">当前所选指标/公司的预测不可用，无法计算基于预测终点的 P/S 情景；可切换至营业收入或查看历史财务数据。</p>}
    </div>

    <div className="panel"><div className="section-head compact"><div><small>SCREEN THE COHORT</small><h3>历史经营筛选</h3></div><span className="counter">{ranking.length} 家</span></div>
      <div className="filterbar"><label>地区<select value={cohort} onChange={e => setCohort(e.target.value)}><option>全部</option><option>国内</option><option>海外</option></select></label><label>最新年度净利润<select value={metricFilter} onChange={e => setMetricFilter(e.target.value)}><option>全部</option><option>盈利</option><option>亏损</option></select></label></div>
      <div className="scrolltable"><table><thead><tr><th>公司</th><th>地区</th><th>最新财年</th><th>营收 CAGR*</th><th>最新净利率</th><th>研发强度</th><th>经营现金流</th></tr></thead><tbody>{ranking.map(c => { const l = latestOf(c); const co = companyById.get(c.companyId)!; return <tr key={c.companyId}><td><button className="table-link" onClick={() => { switchCompany(c.companyId); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{co.name} ↗</button></td><td>{co.region}</td><td>{l.year}</td><td>{pct(cagr(c, 'revenue'))}</td><td className={(l.netIncome ?? 0) < 0 ? 'neg' : ''}>{pct(ratio(l.netIncome, l.revenue))}</td><td>{pct(ratio(l.rd, l.revenue))}</td><td className={(l.ocf ?? 0) < 0 ? 'neg' : ''}>{compact(l.ocf, c.currency)}</td></tr> })}</tbody></table></div>
      <p className="tiny">* CAGR 为该企业本序列首末年的营业收入复合增速；只有 1 个年度或缺少基期时显示 “—”。排序按可用 CAGR 降序；缺失值不参与排名。净利率、研发强度是公司整体口径，不代表 GLP-1 业务利润率或研发回报。</p>
    </div>
    <p className="note">财务覆盖 {financials.companies.length}/{companies.length} 家；未采集标准化年度财务序列：{missingFinance.map(c => c.name).join('、')}。这些企业仍可在企业样本库和管线库查看；本版不填造缺失数字。原始数据核查日：{financials.asOf}。</p>
  </section>
}
