# HealthInvest AI

代谢疾病投资研究工作台，范围为 **GLP-1 机制、肥胖症与 2 型糖尿病**。站点：[fdd77931-arch.github.io/healthinvest-ai](https://fdd77931-arch.github.io/healthinvest-ai/)

## 当前研究范围

- **企业样本库**：38 家，其中中国 23 家、海外 15 家；覆盖 A 股、港股、美股、非上市 Biotech 与跨国药企。
- **药物研发**：42 项按资产去重的管线，按 GLP-1 单靶点、GIP/GLP-1、GLP-1/GCG、三靶点、胰淀素及其他机制分类，支撑按地区、阶段、机制和领域筛选。每项关联一条代表性 ClinicalTrials.gov 登记。
- **历史经营**：27 家企业的 FY2022–FY2025 年度序列，含营业收入、归母净利润、研发费用、经营现金流与现金余额；保留原始币种。未采集的企业明确显示为缺失，不填造数字。
- **趋势与预测**：投资分析把历史年度轨迹与未来 2／3／5 年情景区间放在同一张图上；年营收增速与情景区间可编辑。净利润、研发费用、经营现金流可按最近财年占营收比例联动；现金余额只展示历史、不进行外推。
- **多家对比**：可同时选择 2–4 家企业，比较 FY2025=100 的营收增长指数、归母净利率、研发强度与经营现金流率；在营收指数图中统一应用基准／保守／乐观增速情景，并查看预测终点营收与指数变化。
- **研究工作流**：全局检索、公司/管线/疾病来源弹窗、收藏、AI 基于来源提问、研究草稿（本机保存）。

资料核查日为 **2026-12-17**。结构化记录 82 条（企业 38、管线 42、疾病 2），另有 PubMed 题录快照。

## 数据来源与限制

- 财务：美国/欧洲发行人的 SEC XBRL companyfacts（10-K/20-F），以及 A 股和港股公司年度报表聚合数据（新浪财经、东方财富口径）。页面逐企业保留来源链接。
- 管线：ClinicalTrials.gov API v2 的研究记录，结合公司公告与监管/批准文件。每条资产都有一个 ClinicalTrials.gov 链接及必要时的监管/企业补充来源。
- 疾病：CDC/NCHS NHANES 与 CDC National Diabetes Statistics Report。
- **不是全市场穷举**。样本优先纳入有公开可核验管线或核心糖尿病业务的企业；未上市、被收购、临床前或披露不全的资产仍可能遗漏。
- “阶段”是该资产在目标领域中的最高登记/获批快照。同一资产可能有多个适应症，不能把阶段理解为所有领域均获批；跨试验的疗效数据不能直接比较。
- 不是实时行情，不提供投资建议。场景预测为可编辑的机械外推，不是分析师一致预期、统计置信区间或目标价；默认增速为历史营收 CAGR，用户可修改。

## 开发

```bash
cd frontend
npm ci
npm test
npm run typecheck
NEXT_PUBLIC_PAGES=1 npm run build
```

Node.js 22。`npm test` 校验公司、管线、财务与统一研究记录的计数、ID、来源、年份及缺失值一致性。GitHub Actions 在推送到 `main` 后执行测试并构建，将静态产物发布至 GitHub Pages。

页面核心文件：

- `frontend/app/page.tsx`：导航、检索、收藏/草稿、研究记录与总览；
- `pipeline-explorer.tsx` / `company-explorer.tsx` / `financial-analysis.tsx` / `disease-explorer.tsx`：四个研究视图；
- `frontend/lib/{companies,pipeline,financials,diseases,records}.json`：数据；
- `edge/index.js`：公开版 AI 研究请求的 Cloudflare Worker（最多 12 条来源/请求，每日限额 100）；
- `backend/service.py`：本地 FastAPI + PostgreSQL 版本。

更详细的口径、字段定义和已知缺口见 [docs/data-methodology.md](docs/data-methodology.md)。
