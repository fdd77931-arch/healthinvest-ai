'use client'
import { useState } from 'react'
import { assetsByCompany, companies, financeById } from './data'

export default function CompanyExplorer({ open }: { open: (id: string) => void }) {
  const [region, setRegion] = useState('全部')
  const [listing, setListing] = useState('全部')
  const [coverage, setCoverage] = useState('全部')
  const [query, setQuery] = useState('')
  const rows = companies.filter(c => {
    const text = [c.name, c.nameEn, c.ticker, c.kind, c.summary, c.country].join(' ').toLowerCase()
    const r = region === '全部' || c.region === region
    const l = listing === '全部' || (listing === '上市' ? !c.listing.includes('非上市') : listing === '未上市' ? c.listing.includes('非上市') : c.listing.includes(listing))
    const f = coverage === '全部' || (coverage === '有财务序列' ? financeById.has(c.id) : !financeById.has(c.id))
    return r && l && f && text.includes(query.trim().toLowerCase())
  })
  const domestic = companies.filter(c => c.region === '国内').length
  const financial = companies.filter(c => financeById.has(c.id)).length
  return <section>
    <div className="section-head"><div><small>COMPANY UNIVERSE</small><h2>企业与经营样本库</h2></div><p className="counter">{rows.length} / {companies.length} 家</p></div>
    <p className="lede">从龙头到早期 Biotech，从跨国企业到国内 A 股、港股与非上市研发公司。当前收录 <strong>{companies.length} 家</strong>：国内 {domestic} 家、海外 {companies.length - domestic} 家；其中 <strong>{financial} 家</strong>具备本版整理的 2022–2025 年度财务序列。</p>
    <div className="filterbar" aria-label="企业筛选">
      <label>地区<select value={region} onChange={e => setRegion(e.target.value)}><option>全部</option><option>国内</option><option>海外</option></select></label>
      <label>上市地<select value={listing} onChange={e => setListing(e.target.value)}><option>全部</option><option>上市</option><option>未上市</option><option>A股</option><option>港股</option><option>美股</option></select></label>
      <label>财务覆盖<select value={coverage} onChange={e => setCoverage(e.target.value)}><option>全部</option><option>有财务序列</option><option>暂无标准化财务</option></select></label>
      <label className="searchbox">检索<input value={query} onChange={e => setQuery(e.target.value)} placeholder="公司、代码、地区或类型" /></label>
      <button onClick={() => { setRegion('全部'); setListing('全部'); setCoverage('全部'); setQuery('') }}>重置</button>
    </div>
    <div className="company-grid">
      {rows.map(c => {
        const pipe = assetsByCompany.get(c.id) ?? []
        const fin = financeById.get(c.id)
        return <button key={c.id} className="company-card" onClick={() => open('company:' + c.id)}>
          <div className="asset-top"><span className="tiny">{c.ticker} · {c.listing}</span><span className="stage-chip neutral">{c.region}</span></div>
          <h3>{c.name}</h3>
          <p className="asset-alias">{c.nameEn}</p>
          <p className="asset-company">{c.kind}</p>
          <p>{c.summary}</p>
          <div className="asset-foot"><span>{pipe.length ? '关联管线 ' + pipe.length : '财务 / 产业观察'}</span><span>{fin ? '财务 ' + fin.years.length + ' 个财年 ↗' : '标准化财务暂缺 ↗'}</span></div>
        </button>
      })}
    </div>
    {!rows.length && <p className="empty">没有符合当前筛选条件的企业。</p>}
    <p className="note">选择口径：优先纳入已有 GLP-1、肥胖或糖尿病相关临床资产的药企，并补充糖尿病成熟治疗、GLP-1 生物类似药和多肽产业链公司作为经营与竞争对照。这里不是全部上市药企或全部在研项目名单；未上市、被收购或仅处于临床前阶段的企业可能有遗漏。企业财务和管线是不同证据快照，同一公司的集团收入不等于单品或管线收入。</p>
  </section>
}
