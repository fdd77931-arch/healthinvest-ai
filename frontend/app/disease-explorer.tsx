'use client'
import { diseases } from './data'
export default function DiseaseExplorer({ open }: { open: (id: string) => void }) {
  return <section>
    <div className="section-head"><div><small>DISEASE LANDSCAPE</small><h2>代谢疾病研究视角</h2></div><span className="counter">{diseases.length} 条疾病快照</span></div>
    <p className="lede">这个工作台先聚焦三个相互关联的研究对象：<strong>GLP-1 等肠促胰素机制、肥胖／超重、2 型糖尿病</strong>。疾病患病率和药企管线分别回答“患者池有多大”与“有哪些竞争者”，两者不能直接相乘成市场规模。</p>
    <div className="disease-grid">
      {diseases.map(d => <button className="disease-card" key={d.id} onClick={() => open('disease:' + d.id)}>
        <small>{d.sub} · {d.period}</small><h3>{d.name}</h3>
        <div className="disease-stats">{d.stats.map(s => <div key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}</div>
        <p>{d.notes[0]}</p><span className="tiny">查看口径与原始来源 ↗</span>
      </button>)}
    </div>
    <div className="two-col">
      <div className="panel"><small>WHY THESE THREE</small><h3>纳入边界</h3><p>企业样本以 GLP-1 受体激动剂、GIP／胰高血糖素／胰淀素等肠促胰素相关机制为主，并纳入肥胖症与 2 型糖尿病的其他已获批机制作为治疗对照。</p><p>不把 MASH、慢性肾病、心血管结局等全部拓展为独立疾病领域；相关合并症试验仅在对应资产的进展说明中出现。</p></div>
      <div className="panel"><small>READING THE EVIDENCE</small><h3>不能直接比较的四件事</h3><p>1. 不同试验的入组标准、终点、观察时长与估计方法不同；跨试验数值不能当作头对头结论。<br/>2. 公司总营收不是 GLP-1 单品收入，也不能代表其在研管线价值。<br/>3. “最高阶段”只是样本的时间切面，失败、暂停、撤回项目并不都被登记披露。<br/>4. 财务数据按公司原始币种列示；不同币种、会计年度与口径不能直接按绝对额比较。</p></div>
    </div>
  </section>
}
