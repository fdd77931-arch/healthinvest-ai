'use client'
import { useEffect, useMemo, useState } from 'react'
import Research from './research'
import PipelineExplorer from './pipeline-explorer'
import CompanyExplorer from './company-explorer'
import FinancialAnalysis from './financial-analysis'
import MultiCompare from './multi-compare'
import DiseaseExplorer from './disease-explorer'
import { records, companies, assets, diseases, financials, legacyIds, stageCounts, mechanismClasses, financeById } from './data'
import type { ResearchRecord } from './types'

const pages = ['市场总览', '疾病研究', '药物研发', '投资分析', '多家对比', '企业样本库', 'AI 研究工作区', '研究资料库']
const routes = ['overview', 'diseases', 'pipeline', 'companies', 'compare', 'industry', 'research', 'library']
const groups = ['全部', '企业样本', '药物研发', '疾病研究', '医学文献']
type Draft = { id: string; title: string; text: string }

export default function Terminal() {
  const [papers, setPapers] = useState<ResearchRecord[]>([])
  const [sourceStatus, setSourceStatus] = useState('正在载入 PubMed 文献')
  const data = useMemo(() => [...records, ...papers], [papers])
  const allIds = useMemo(() => new Set(data.map(x => x.id)), [data])
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [saved, setSaved] = useState<string[]>([])
  const [notes, setNotes] = useState<Draft[]>([])
  const [edit, setEdit] = useState<Draft>({ id: '', title: '', text: '' })
  const [notice, setNotice] = useState('')
  const [libGroup, setLibGroup] = useState('全部')
  const [onlySaved, setOnlySaved] = useState(false)

  useEffect(() => {
    function route() {
      setPage(Math.max(0, routes.indexOf(location.hash.slice(1))))
      setSelected('')
    }
    route()
    window.addEventListener('hashchange', route)
    try {
      const rawSaved: string[] = JSON.parse(localStorage.getItem('hi-stars') || '[]')
      setSaved(Array.from(new Set(rawSaved.map(id => legacyIds[id] || id))))
      setNotes(JSON.parse(localStorage.getItem('hi-drafts') || '[]'))
    } catch { setNotice('本机资料读取失败') }
    return () => window.removeEventListener('hashchange', route)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(process.env.NEXT_PUBLIC_PAGES === '1' ? '/healthinvest-ai/publications.json' : '/api/v1/publications', { signal: controller.signal })
        if (!response.ok) throw Error()
        const items: { pmid: string; title: string; doi: string; nct: string; journal: string; published: string; retrieved_at: string }[] = await response.json()
        setPapers(items.map(p => ({ id: 'PMID ' + p.pmid, title: p.title, group: '医学文献', sub: p.journal, url: 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/', period: p.published, fields: { DOI: p.doi, '关联试验': p.nct, '检索时间': p.retrieved_at } })))
        setSourceStatus('PubMed 题录 · ' + items.length + ' 篇')
      } catch { if (!controller.signal.aborted) setSourceStatus('文献服务暂不可用，其他来源快照仍可查看') }
    }
    load()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!selected) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setSelected('') }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  function star(id: string) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id]
    try { localStorage.setItem('hi-stars', JSON.stringify(next)); setSaved(next) } catch { setNotice('浏览器未允许保存') }
  }
  function persist() {
    const doc = { ...edit, id: edit.id || crypto.randomUUID() }
    const next = [doc, ...notes.filter(n => n.id !== doc.id)]
    try { localStorage.setItem('hi-drafts', JSON.stringify(next)); setNotes(next); setEdit(doc); setNotice('草稿已保存到本机') } catch { setNotice('保存失败，请检查浏览器存储权限') }
  }
  function addToDraft(text: string) { setEdit(e => ({ ...e, text: [e.text, text].filter(Boolean).join('\n\n') })) }
  const record = data.find(x => x.id === selected)

  const q = query.trim().toLowerCase()
  const searchRows = q ? data.filter(x => JSON.stringify(x).toLowerCase().includes(q)) : []
  const validSaved = saved.filter(id => allIds.has(id))
  const libraryRows = data.filter(x => (libGroup === '全部' || x.group === libGroup) && (!onlySaved || saved.includes(x.id)))
  const researchPool = validSaved.length ? validSaved : records.filter(x => x.group === '药物研发').slice(0, 12).map(x => x.id)
  const researchIds = researchPool.slice(0, 12)

  return <>
    <aside>
      <a className="brand" href="#overview"><strong><em>H</em> HealthInvest <small>AI</small></strong></a>
      <label>研究终端</label>
      <nav aria-label="主导航">{pages.map((n, i) => <a key={n} href={'#' + routes[i]} aria-current={page === i ? 'page' : undefined}>{n}</a>)}</nav>
      <footer>代谢疾病研究样本<br /><span>{financials.asOf} 资料核查</span></footer>
    </aside>
    <main>
      <header>
        <span>研究工作台　/　{pages[page]}</span>
        <input aria-label="全局检索" value={query} onChange={e => { setQuery(e.target.value); setSelected('') }} placeholder="搜索公司、药物、机制、登记号…" />
      </header>
      <article>
        {q ? <>
          <small>SEARCH THE EVIDENCE</small><h1>检索结果</h1>
          <p className="status">“{query}” 在资料库中匹配 {searchRows.length} 条记录。</p>
          <RecordList rows={searchRows} saved={saved} star={star} open={setSelected} />
        </> : <>
          {page === 0 && <Overview openRecord={setSelected} paperCount={papers.length} />}
          {page === 1 && <DiseaseExplorer open={setSelected} />}
          {page === 2 && <><div className="page-intro"><small>DRUG DEVELOPMENT</small><h1>药物研发</h1></div><PipelineExplorer open={setSelected} /></>}
          {page === 3 && <FinancialAnalysis />}
          {page === 4 && <MultiCompare />}
          {page === 5 && <CompanyExplorer open={setSelected} />}
          {page === 6 && <>
            <div className="page-intro"><small>SOURCE-GROUNDED ANALYSIS</small><h1>AI 研究工作区</h1></div>
            {validSaved.length > 12 && <p className="note warn">已收藏 {validSaved.length} 条，但单次研究请求最多发送 12 条；当前使用最早收藏的 12 条。</p>}
            <Research ids={researchIds} insert={addToDraft} />
            <section className="panel"><h2>研究草稿</h2><p>可把 AI 回答或资料库中的收藏来源插入草稿，保存到本机继续编辑。</p><input aria-label="草稿标题" placeholder="研究问题或标题" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /><textarea aria-label="研究笔记" placeholder="记录研究假设、证据和局限…" value={edit.text} onChange={e => setEdit({ ...edit, text: e.target.value })} /><div className="button-row"><button disabled={!validSaved.length} onClick={() => addToDraft(data.filter(x => validSaved.includes(x.id)).map(x => x.title + ' · ' + x.period + '\n' + x.url).join('\n'))}>插入收藏来源</button><button disabled={!edit.title.trim() || !edit.text.trim()} onClick={persist}>保存草稿</button><button onClick={() => { setEdit({ id: '', title: '', text: '' }); setNotice('已打开空白草稿') }}>新建草稿</button></div></section>
            <section className="panel"><h2>我的草稿</h2>{notes.length ? notes.map(n => <button className="draft-link" key={n.id} onClick={() => { setEdit(n); location.hash = 'research' }}>{n.title} ↗</button>) : <p>研究工作区保存的草稿会出现在这里。</p>}</section>
          </>}
          {page === 7 && <>
            <div className="section-head"><div><small>RESEARCH RECORDS</small><h2>研究资料库</h2></div><span className="counter">{data.length} 条</span></div>
            <p className="lede">这里汇总结构化企业、管线、疾病快照和 PubMed 题录。点击任一记录查看字段与原始链接；收藏记录后，可把它们作为 AI 研究问题的证据范围。收藏最多选取前 12 条进入单次 AI 请求。</p>
            <div className="filterbar"><label>记录类型<select value={libGroup} onChange={e => setLibGroup(e.target.value)}>{groups.map(g => <option key={g}>{g}</option>)}</select></label><button aria-pressed={onlySaved} onClick={() => setOnlySaved(x => !x)}>{onlySaved ? '只看已收藏 ✓' : '只看已收藏'}</button><span className="tiny">{sourceStatus}</span></div>
            <RecordList rows={libraryRows} saved={saved} star={star} open={setSelected} />
          </>}
        </>}
        <p role="status" className="status">{notice || (q ? '' : sourceStatus)}</p>
        <p className="footnote">来源快照 · 2026-12-17 核取　｜　研究范围：GLP-1 机制 · 肥胖症 · 2 型糖尿病　｜　不是实时行情，不构成投资建议</p>
      </article>
    </main>
    {record && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setSelected('') }}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={record.title} tabIndex={-1}>
        <button className="close" onClick={() => setSelected('')}>关闭 ×</button>
        <small>{record.group} / {record.id}</small><h2>{record.title}</h2><p>{record.sub}</p>
        <p className="tiny">{record.period}</p>
        <dl>{Object.entries(record.fields).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h3>来源与进一步核对</h3>
        <ul className="source-list">{Array.from(new Map((record.sources?.length ? record.sources : [{ label: '原始记录', url: record.url }]).map(s => [s.url, s])).values()).map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a></li>)}</ul>
        <button onClick={() => star(record.id)}>{saved.includes(record.id) ? '取消收藏' : '收藏该记录'}</button>
      </section>
    </div>}
  </>
}

function Overview({ openRecord, paperCount }: { openRecord: (id: string) => void; paperCount: number }) {
  const domestic = companies.filter(c => c.region === '国内').length
  const pipelineTotal = assets.length
  const coverage = Math.round(financials.companies.length / companies.length * 100)
  const stages = Object.entries(stageCounts) as [string, number][]
  const openCount = assets.filter(a => a.areas.some(x => x.includes('肥胖'))).length
  return <section>
    <small>METABOLIC RESEARCH TERMINAL</small>
    <div className="hero-copy"><div><h1>GLP-1 · 肥胖症 · 2 型糖尿病</h1><p className="hero-lede">把“公司—药物—临床证据—历史经营”放进同一个研究工作台。当前覆盖 <b>{companies.length} 家企业</b>与 <b>{pipelineTotal} 项药物资产</b>，并用统一的来源与口径说明告诉你能比较什么、还缺什么。</p></div><div className="hero-mark"><span>健康投资</span><b>研究<br />样本库</b><small>{financials.asOf} 资料快照</small></div></div>
    <div className="metric-grid hero-metrics">
      <button onClick={() => { location.hash = 'industry' }}><small>企业样本</small><b>{companies.length}</b><span>国内 {domestic} · 海外 {companies.length - domestic}　企业库 →</span></button>
      <button onClick={() => { location.hash = 'pipeline' }}><small>药物 / 管线资产</small><b>{pipelineTotal}</b><span>{openCount} 项涉及肥胖/超重　管线库 →</span></button>
      <button onClick={() => { location.hash = 'companies' }}><small>财务时间序列</small><b>{financials.companies.length}</b><span>FY2022–FY2025 · 覆盖 {coverage}% 企业　投资分析 →</span></button>
      <button onClick={() => { location.hash = 'library' }}><small>可核对记录</small><span className="biglabel">结构化 + 文献</span><span>{records.length} 条结构化记录 · {paperCount} 篇 PubMed　资料库 →</span></button>
    </div>
    <div className="panel"><div className="section-head compact"><div><small>RESEARCH UNIVERSE</small><h2>当前研究覆盖</h2></div><span className="counter">截至 {financials.asOf}</span></div>
      <div className="universe-grid"><div><span className="universe-num">{companies.length} 家</span><h3>企业与竞争样本</h3><p>国内 {domestic} 家、海外 {companies.length - domestic} 家。覆盖 A 股、港股、美股、非上市 Biotech 与跨国药企；可按上市地、地区、类型与关联管线筛选。</p><a href="#industry">打开企业样本库 →</a></div><div><span className="universe-num">{pipelineTotal} 项</span><h3>药物研发资产</h3><p>按资产去重，覆盖 GLP-1 单靶点、GIP/GLP-1、GLP-1/GCG、三靶点、胰淀素及非肠促胰素机制；每项关联代表试验、登记状态、更新时间和机制说明。</p><a href="#pipeline">打开药物研发 →</a></div><div><span className="universe-num">{financials.companies.length} 家</span><h3>历史经营序列</h3><p>FY2022–FY2025 的营业收入、归母净利润、研发、经营现金流与现金余额；按原始币种与年度报告口径，缺失值透明标记。</p><a href="#companies">打开趋势、预测与财务对比 →</a></div></div>
    </div>
    <div className="overview-grid">
      <div className="panel"><div className="section-head compact"><div><small>PIPELINE LANDSCAPE</small><h2>研发样本的阶段分布</h2></div><a href="#pipeline">筛选 →</a></div><div className="stage-bars">{stages.map(([s, n]) => <div key={s}><span className={'stage-chip stage-' + s}>{s}</span><div className="trail"><i style={{ width: (n / pipelineTotal * 100) + '%' }} /></div><b>{n}</b></div>)}</div><p className="tiny">同一资产只计一次。阶段取其在目标领域中的最高登记进展；不代表适应症全部获批或最终成功率。</p></div>
      <div className="panel"><div className="section-head compact"><div><small>COVERAGE &amp; LIMITS</small><h2>怎样读这个样本库</h2></div></div><ul className="plain-list"><li><b>不是全量名单：</b>按公开发表的管线与经营信息筛选；未上市、被收购、临床前项目仍可能遗漏。</li><li><b>不是实时数据：</b>数据核查日为 {financials.asOf}，登记与监管状态会变化。</li><li><b>不能直接排名疗效：</b>试验设计、人群、终点与时长不同；跨试验数字不能当“头对头”。</li><li><b>不是投资建议：</b>预测与估值输入只是可编辑假设；集团营收不等于单品收入或管线价值。</li></ul><p className="tiny">可核对：<a href="#library">研究资料库</a> · 每条记录支持查看来源链接。</p></div>
    </div>
    <div className="panel"><div className="section-head compact"><div><small>RESEARCH FLOW</small><h2>从样本到投资问题</h2></div></div><div className="flow-grid"><div><b>01</b><h3>选公司</h3><p>先按地区和产业链位置建立对照：全球龙头、国内商业化药企、临床阶段 Biotech，以及糖尿病/多肽产业链样本。</p></div><div><b>02</b><h3>找资产</h3><p>按 GLP-1、GIP、GCG、胰淀素等机制筛选，再核对代表试验和进展阶段，区分单药、复方与合作权益。</p></div><div><b>03</b><h3>回看经营</h3><p>看历史收入、利润、研发强度、现金流与现金余额的趋势，再调整增速与情景区间推演未来；很多研发型公司尚未盈利。</p></div></div></div>
    <p className="note">研究边界：围绕 <b>GLP-1 机制、肥胖症、2 型糖尿病</b>。不把 MASH 等全部合并症展开为独立疾病库；完整来源、统计口径与缺口见页尾。</p>
  </section>
}

function RecordList({ rows, saved, star, open }: { rows: ResearchRecord[]; saved: string[]; star: (id: string) => void; open: (id: string) => void }) {
  return <section className="record-list"><div className="section-head compact"><h2>记录 <small>{rows.length}</small></h2></div><div className="row headings"><span>研究对象 / 来源</span><span>报告期或更新日</span><span>收藏</span></div>{rows.map(x => <div className="row" key={x.id}><button className="name" onClick={() => open(x.id)}>{x.title}<small>{x.id} · {x.group}</small></button><time>{x.period}</time><button aria-pressed={saved.includes(x.id)} onClick={() => star(x.id)}>{saved.includes(x.id) ? '已收藏' : '收藏'}</button></div>)}{!rows.length && <p className="empty">没有匹配的记录。可调整关键词或筛选条件。</p>}</section>
}
