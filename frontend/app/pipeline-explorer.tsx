'use client'
import { useState } from 'react'
import { assets, companyById, companyName, mechanismClasses, stages, stageCounts } from './data'

export default function PipelineExplorer({ open }: { open: (id: string) => void }) {
  const [region, setRegion] = useState('全部')
  const [phase, setPhase] = useState('全部')
  const [mechanism, setMechanism] = useState('全部')
  const [area, setArea] = useState('全部')
  const [query, setQuery] = useState('')
  const areas = Array.from(new Set(assets.flatMap(a => a.areas)))
  const rows = assets.filter(a => {
    const text = [a.name, ...a.aliases, a.mechanism, a.mechanismClass, ...a.areas,
      ...a.companyIds.map(companyName)].join(' ').toLowerCase()
    const inRegion = region === '全部' || a.companyIds.some(id => companyById.get(id)?.region === region)
    return inRegion && (phase === '全部' || a.stage === phase) &&
      (mechanism === '全部' || a.mechanismClass === mechanism) &&
      (area === '全部' || a.areas.includes(area)) && text.includes(query.trim().toLowerCase())
  })
  const clear = () => { setRegion('全部'); setPhase('全部'); setMechanism('全部'); setArea('全部'); setQuery('') }
  return <section>
    <div className="section-head">
      <div><small>PIPELINE UNIVERSE</small><h2>代谢药物研发样本库</h2></div>
      <p className="counter">{rows.length} / {assets.length} 项</p>
    </div>
    <p className="lede">按资产去重，关联研发方、作用机制、给药方式与代表性试验。阶段取该资产在肥胖/超重、2 型糖尿病及相关代谢目标中的<strong>最高登记进展</strong>；“已上市”表示至少一个目标领域已获批，不代表全部领域获批。</p>
    <div className="filterbar" aria-label="管线筛选">
      <label>地区<select value={region} onChange={e => setRegion(e.target.value)}><option>全部</option><option>国内</option><option>海外</option></select></label>
      <label>阶段<select value={phase} onChange={e => setPhase(e.target.value)}><option>全部</option>{stages.map(s => <option key={s} value={s}>{s} · {stageCounts[s]}</option>)}</select></label>
      <label>机制<select value={mechanism} onChange={e => setMechanism(e.target.value)}><option>全部</option>{mechanismClasses.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>研究领域<select value={area} onChange={e => setArea(e.target.value)}><option>全部</option>{areas.map(s => <option key={s}>{s}</option>)}</select></label>
      <label className="searchbox">检索<input value={query} onChange={e => setQuery(e.target.value)} placeholder="药物、代号、公司或机制" /></label>
      <button onClick={clear}>重置</button>
    </div>
    <div className="legend-row" aria-label="阶段分布">
      {stages.map(s => <span key={s} className={'pill stage-' + s}><b>{stageCounts[s]}</b> {s}</span>)}
      <span className="tiny">阶段来自 ClinicalTrials.gov 登记；监管获批另行核对。</span>
    </div>
    <div className="asset-grid">
      {rows.map(a => <button key={a.id} className="asset-card" onClick={() => open('asset:' + a.id)}>
        <div className="asset-top"><span className="mono">{a.areas[0] || '代谢'}</span><span className={'stage-chip stage-' + a.stage}>{a.stage}</span></div>
        <h3>{a.name}</h3>
        <p className="asset-alias">{a.aliases.filter(x => x !== '—').slice(0, 3).join(' · ') || ' '}</p>
        <p className="asset-company">{a.companyIds.map(companyName).join(' × ')}</p>
        <p>{a.mechanism}</p>
        <p className="tiny">{a.route}　·　{a.areas.join(' / ')}</p>
        <div className="asset-foot"><span>{a.trial.nct} · {a.trial.statusLabel}</span><span>更新 {a.lastUpdate || '—'} ↗</span></div>
      </button>)}
    </div>
    {!rows.length && <p className="empty">没有符合当前筛选条件的资产。可重置筛选后重试。</p>}
    <p className="note">边界说明：样本按“有公开可核验的药物资产或核心代谢业务”纳入，并非全球全部在研项目穷举。资产可能同时由境内外公司共同开发；同一药物不同适应症不拆分为多条资产，具体人群、终点、疗效与安全性需回到原始试验及监管资料核对。跨试验疗效不能直接比较。</p>
  </section>
}
