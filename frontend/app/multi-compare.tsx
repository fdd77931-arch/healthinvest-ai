'use client'
import { useMemo, useState } from 'react'
import { cagr, companies, companyById, compact, financeById, financials, latestOf, num, pct, ratio } from './data'
import { buildForecast } from './forecast'
import type { FinancialYear } from './types'

type CompareMetric = 'revenueIndex' | 'netMargin' | 'rdIntensity' | 'ocfMargin'
type ChartPoint = { year: number; value: number | null }
const COLORS = ['#7adbc7', '#efbb75', '#93bdf1', '#dca5f5']
const DEFAULT_IDS = ['lilly', 'novo', 'innovent']
const SHIFTS = [-5, 0, 5]
const METRICS: { id: CompareMetric; label: string; unit: string }[] = [
  { id: 'revenueIndex', label: '营收增长指数', unit: 'FY2025 = 100' },
  { id: 'netMargin', label: '归母净利率', unit: '%' },
  { id: 'rdIntensity', label: '研发强度', unit: '%' },
  { id: 'ocfMargin', label: '经营现金流率', unit: '%' },
]
const metricLabel = (m: CompareMetric) => METRICS.find(x => x.id === m)?.label || m

function metricAt(y: FinancialYear, metric: CompareMetric, anchorRevenue: number | null): number | null {
  if (metric === 'revenueIndex') return anchorRevenue && y.revenue !== null ? y.revenue / anchorRevenue * 100 : null
  if (metric === 'netMargin') return ratio(y.netIncome, y.revenue)
  if (metric === 'rdIntensity') return ratio(y.rd, y.revenue)
  return ratio(y.ocf, y.revenue)
}

function CompareChart({ series, metric, forecastYears }: {
  series: { id: string; name: string; color: string; points: ChartPoint[]; forecast: ChartPoint[] }[]
  metric: CompareMetric
  forecastYears: number[]
}) {
  const allYears = Array.from(new Set(series.flatMap(s => [...s.points.map(p => p.year), ...s.forecast.map(p => p.year), ...(metric === 'revenueIndex' ? forecastYears : [])]))).sort((a, b) => a - b)
  const values = series.flatMap(s => [...s.points.map(p => p.value), ...s.forecast.map(p => p.value)]).filter((v): v is number => v !== null && Number.isFinite(v))
  if (!values.length) return <p className="empty">所选公司在当前指标下没有可用数值。请切换指标或更换公司。</p>
  let max = Math.max(0, ...values), min = Math.min(0, ...values)
  const pad = (max - min || Math.abs(max) || 1) * 0.07
  max += pad
  if (min < 0) min -= pad
  const W = 1040, H = 365, L = 64, R = 28, T = 25, B = 46
  const plotW = W - L - R, plotH = H - T - B, n = allYears.length
  const xOf = (year: number) => L + (n <= 1 ? plotW / 2 : Math.max(0, allYears.indexOf(year)) * plotW / (n - 1))
  const yOf = (v: number) => T + (max - v) / (max - min || 1) * plotH
  const pathOf = (pts: { year: number; value: number | null }[]) => {
    let path = '', open = false
    for (const p of pts) {
      if (p.value === null) { open = false; continue }
      path += `${open ? 'L' : 'M'}${xOf(p.year).toFixed(1)},${yOf(p.value).toFixed(1)} `
      open = true
    }
    return path.trim()
  }
  const axis = (v: number) => Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.abs(v) >= 100 || Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1)
  return <div className="chart-wrap compare-chart"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${metricLabel(metric)}：${series.map(s => s.name).join('、')}多公司对比图`}>
    {[0, .25, .5, .75, 1].map(t => { const v = max - t * (max - min); return <g key={t}><line x1={L - 8} x2={W - 14} y1={yOf(v)} y2={yOf(v)} stroke="#2b3a47" /><text x={L - 16} y={yOf(v) + 4} textAnchor="end">{axis(v)}</text></g> })}
    {metric === 'revenueIndex' && min <= 100 && max >= 100 && <line x1={L} x2={W - R} y1={yOf(100)} y2={yOf(100)} stroke="#547b88" strokeDasharray="3 5" />}
    {metric !== 'revenueIndex' && min < 0 && max > 0 && <line x1={L} x2={W - R} y1={yOf(0)} y2={yOf(0)} stroke="#6d8896" strokeDasharray="3 5" />}
    {series.map(s => <g key={s.id}>
      {s.points.some(p => p.value !== null) && <path d={pathOf(s.points)} fill="none" stroke={s.color} strokeWidth="3.2" strokeLinejoin="round" />}
      {s.forecast.length > 0 && <path d={pathOf([s.points.filter(p => p.value !== null).slice(-1)[0], ...s.forecast])} fill="none" stroke={s.color} strokeWidth="2.8" strokeDasharray="8 6" strokeLinejoin="round" />}
      {s.points.map(p => p.value === null ? null : <circle key={p.year} cx={xOf(p.year)} cy={yOf(p.value)} r="4.5" fill={s.color} stroke="#0b151d" strokeWidth="1.8"><title>{s.name} · {p.year}：{p.value.toFixed(1)}{metric === 'revenueIndex' ? '（指数）' : '%'}</title></circle>)}
      {s.forecast.map(p => p.value === null ? null : <circle key={'f' + p.year} cx={xOf(p.year)} cy={yOf(p.value)} r="4" fill="#0b1821" stroke={s.color} strokeWidth="2.4"><title>{s.name} · {p.year}E：{p.value.toFixed(1)}（指数）</title></circle>)}
    </g>)}
    {allYears.map(year => <text key={year} x={xOf(year)} y={H - 14} textAnchor="middle" fill={year >= 2026 ? '#c8d8dc' : undefined}>{year >= 2026 ? year + 'E' : year}</text>)}
    {metric !== 'revenueIndex' && <text x={L} y={16} fill="#9bb5bf" fontSize="12">单位：%</text>}
  </svg></div>
}

export default function MultiCompare() {
  const eligible = useMemo(() => financials.companies.filter(c => latestOf(c).revenue !== null && latestOf(c).revenue! > 0), [])
  const anchorYear = useMemo(() => Math.max(...eligible.map(c => latestOf(c).year)), [eligible])
  const [ids, setIds] = useState<string[]>(DEFAULT_IDS.filter(id => financeById.has(id)))
  const [metric, setMetric] = useState<CompareMetric>('revenueIndex')
  const [shift, setShift] = useState(0)
  const [horizon, setHorizon] = useState(3)

  const rows = useMemo(() => ids.map((id, i) => {
    const fin = financeById.get(id)!
    const latest = latestOf(fin)
    const revCagr = cagr(fin, 'revenue')
    const assumed = revCagr === null ? null : Math.min(300, Math.max(-99, revCagr + shift))
    const forecast = assumed === null ? null : buildForecast(fin.years, 'revenue', assumed.toFixed(1), '0', horizon)
    const fc = forecast?.ok ? forecast.points.map(p => ({ year: p.year, value: latest.revenue ? p.base / latest.revenue * 100 : null })) : []
    const points = fin.years.map(y => ({ year: y.year, value: metricAt(y, metric, latest.revenue) }))
    return { id, fin, latest, revCagr, assumed, forecast, points, fc, color: COLORS[i % COLORS.length], name: companyById.get(id)?.name || id }
  }), [ids, metric, shift, horizon])
  const series = rows.map(r => ({ id: r.id, name: r.name, color: r.color, points: r.points, forecast: metric === 'revenueIndex' ? r.fc : [] }))
  const forecastEnd = rows[0]?.forecast?.ok ? rows[0].forecast.points[rows[0].forecast.points.length - 1].year : anchorYear + horizon
  const withoutRevenue = companies.filter(c => financeById.has(c.id) && !eligible.some(e => e.companyId === c.id))

  const addCompany = (id: string) => { if (id && ids.length < 4 && !ids.includes(id)) setIds([...ids, id]) }
  const removeCompany = (id: string) => { if (ids.length <= 2) return; setIds(ids.filter(x => x !== id)) }
  const reset = () => { setIds(DEFAULT_IDS.filter(id => financeById.has(id))); setMetric('revenueIndex'); setShift(0); setHorizon(3) }

  return <section>
    <div className="section-head"><div><small>MULTI-COMPANY COMPARE</small><h2>多家对比</h2></div><span className="counter">{ids.length} / 4 家</span></div>
    <p className="lede">把 2–4 家公司放到同一时间轴：比较收入如何走到今天、利润率与研发强度处在什么水平，以及在不同增速假设下未来 2–5 年可能如何分化。不同币种的金额不直接混比，营收使用 <strong>FY{anchorYear}=100</strong> 的指数，利润率与强度使用百分比。</p>

    <div className="panel compare-picker">
      <div className="section-head compact"><div><small>COMPANY SET</small><h3>选择对比公司</h3></div><button onClick={reset}>恢复默认组合</button></div>
      <div className="compare-chips">
        {rows.map((r, i) => <span className="compare-chip" key={r.id}>
          <i style={{ background: r.color }} aria-hidden="true" /><b>{r.name}</b><small>{r.fin.ticker}</small>
          <button aria-label={`移除 ${r.name}`} title={ids.length <= 2 ? '至少保留两家公司' : '移除'} disabled={ids.length <= 2} onClick={() => removeCompany(r.id)}>×</button>
        </span>)}
        <select aria-label="添加对比公司" value="" disabled={ids.length >= 4} onChange={e => addCompany(e.target.value)}>
          <option value="">{ids.length >= 4 ? '已达到 4 家上限' : '＋ 添加公司…'}</option>
          {eligible.filter(c => !ids.includes(c.companyId)).sort((a, b) => (companyById.get(a.companyId)?.name || '').localeCompare(companyById.get(b.companyId)?.name || '', 'zh-CN')).map(c => <option key={c.companyId} value={c.companyId}>{companyById.get(c.companyId)?.name} · {c.ticker}</option>)}
        </select>
      </div>
      <p className="tiny">可对比范围为有营业收入基期的 {eligible.length} 家企业。通过右侧下拉框添加；移除后再添加其他公司，同一时间轴的颜色会随当前排序重新对应。</p>
    </div>

    <div className="panel compare-chart-panel">
      <div className="compare-chart-head"><div><small>RELATIVE VIEW</small><h3>{metricLabel(metric)} · 多公司轨迹</h3></div><div className="switch compare-tabs" role="group" aria-label="对比指标">{METRICS.map(m => <button key={m.id} aria-pressed={metric === m.id} onClick={() => setMetric(m.id)}>{m.label}</button>)}</div></div>
      <div className="compare-legend">{rows.map(r => <span key={r.id}><i style={{ background: r.color }} />{r.name} · {r.fin.ticker}</span>)}<em>{metric === 'revenueIndex' ? '实线：历史实际　虚线：基准预测' : '实线：历史实际（本指标不外推）'}</em></div>
      <CompareChart series={series} metric={metric} forecastYears={metric === 'revenueIndex' ? rows.flatMap(r => r.fc.map(p => p.year)) : []} />
      <p className="tiny">{metric === 'revenueIndex' ? `各公司 FY${anchorYear} 营业收入 = 100。预测部分使用其 FY2022–FY2025 历史营收 CAGR，并按下方统一情景偏移外推；无足够历史收入基期的公司只显示实际点。` : `${metricLabel(metric)} = 对应财务科目 ÷ 营业收入 × 100%。这里是历史年度观察，未对利润率或现金流率外推；切回“营收增长指数”查看多家预测。`}</p>
      {metric === 'revenueIndex' && <div className="compare-scenario">
        <span className="compare-scenario-label">预测情景</span>
        {SHIFTS.map(v => <button key={v} aria-pressed={shift === v} onClick={() => setShift(v)}>{v === 0 ? '基准' : v < 0 ? `保守 ${v}pp` : `乐观 +${v}pp`}</button>)}
        <label>预测期<select value={horizon} onChange={e => setHorizon(Number(e.target.value))}><option value={2}>2 年</option><option value={3}>3 年</option><option value={5}>5 年</option></select></label>
        <span className="tiny">统一以各公司历史 CAGR 为基准加减百分点；只是敏感性演练。</span>
      </div>}
    </div>

    <div className="panel">
      <div className="section-head compact"><div><small>LATEST FUNDAMENTALS</small><h3>核心指标 · 最新财年</h3></div><span className="tiny">各自原始币种 / 最新年度</span></div>
      <div className="scrolltable"><table className="compare-table"><thead><tr><th>公司</th><th>最新财年</th><th>营业收入</th><th>营收 CAGR*</th><th>归母净利率</th><th>研发强度</th><th>经营现金流率</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}><td><i className="series-dot" style={{ background: r.color }} />{r.name}</td><td>{r.latest.year}</td><td>{compact(r.latest.revenue, r.fin.currency)}</td><td>{pct(r.revCagr)}</td><td className={(r.latest.netIncome ?? 0) < 0 ? 'neg' : ''}>{pct(ratio(r.latest.netIncome, r.latest.revenue))}</td><td>{pct(ratio(r.latest.rd, r.latest.revenue))}</td><td className={(r.latest.ocf ?? 0) < 0 ? 'neg' : ''}>{pct(ratio(r.latest.ocf, r.latest.revenue))}</td></tr>)}</tbody>
      </table></div>
      <p className="tiny">* 营收 CAGR 使用该企业可用收入序列的首末年；收入 CAGR 和百分比指标跨越不同会计制度时只作方向性参照。集团数据不是 GLP-1 单品收入，不能据此判断单品市场份额。</p>
    </div>

    {metric === 'revenueIndex' && <div className="panel">
      <div className="section-head compact"><div><small>SCENARIO COMPARISON</small><h3>预测对比 · {shift === 0 ? '基准情景' : shift < 0 ? '保守情景' : '乐观情景'}</h3></div><span className="tiny">FY{anchorYear} → FY{forecastEnd}E</span></div>
      <div className="scrolltable"><table className="compare-table"><thead><tr><th>公司</th><th>历史营收 CAGR</th><th>假设年增速</th><th>FY{anchorYear} 营收</th><th>FY{forecastEnd}E 营收</th><th>指数变化</th></tr></thead>
        <tbody>{rows.map(r => { const end = r.forecast?.ok ? r.forecast.points[r.forecast.points.length - 1] : null; return <tr key={r.id}><td><i className="series-dot" style={{ background: r.color }} />{r.name}</td><td>{pct(r.revCagr)}</td><td>{r.assumed === null ? '—' : pct(r.assumed)}</td><td>{compact(r.latest.revenue, r.fin.currency)}</td><td>{end ? compact(end.base, r.fin.currency) : '—'}</td><td>{end && r.latest.revenue ? pct((end.base / r.latest.revenue - 1) * 100) : '—'}</td></tr> })}</tbody>
      </table></div>
      <p className="tiny">假设：各公司历史 CAGR {shift === 0 ? '保持不变' : shift > 0 ? `统一上调 ${shift} 个百分点` : `统一下调 ${Math.abs(shift)} 个百分点`}，然后按年复利外推 {horizon} 年；无足够历史 CAGR 的公司不外推。不同公司的历史收入基数、币种和增长速度不可直接排序；这里只是可编辑的机械情景，不是分析师预测或投资建议。</p>
    </div>}

    <div className="panel"><div className="section-head compact"><div><small>HOW TO READ</small><h3>多公司对比怎么用</h3></div></div>
      <div className="two-col"><div><p><b>看相对速度，不混币种。</b>营收指数把各公司变成自己的最新财年=100，可比较增速形状；利润率与研发强度看商业模式与投入的差异。</p><p><b>同一情景，一起推演。</b>基准、保守和乐观按钮对所有公司统一加减百分点，让你看到不同的初步假设如何改变排序。</p></div><div><p><b>保留单公司细操。</b>这里聚焦组合对比；要修改某家公司的增速、情景区间或查看净利润和研发预测，请回到<a href="#companies">投资分析</a>。</p><p><b>边界仍保留。</b>预测仅使用历史营收与最新年度比率，不预测股价，不等同于分析师目标价；不同会计准则与披露口径需要回到原始年报。</p></div></div></div>
    <p className="note">对比范围：有可用营业收入基期的 {eligible.length} 家企业。{withoutRevenue.length > 0 && <>另有 {withoutRevenue.length} 家未采集到收入序列（{withoutRevenue.map(c => c.name).join('、')}），仍可在企业库与投资分析查看已有的其他历史指标。</>}数据核查日：{financials.asOf}。</p>
  </section>
}
