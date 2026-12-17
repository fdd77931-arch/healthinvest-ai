import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => JSON.parse(readFileSync(new URL('../lib/' + name, import.meta.url), 'utf8'))
const companies = read('companies.json')
const assets = read('pipeline.json')
const financials = read('financials.json')
const records = read('records.json')
const diseases = read('diseases.json')
const byId = new Map(companies.map(c => [c.id, c]))
const validStages = new Set(['已上市', 'III期', 'II期', 'I期'])

test('企业样本 ID 唯一，地区与官网可定位', () => {
  assert.ok(companies.length >= 30)
  assert.equal(byId.size, companies.length)
  assert.ok(companies.some(c => c.region === '国内'))
  assert.ok(companies.some(c => c.region === '海外'))
  for (const c of companies) {
    assert.match(c.id, /^[a-z0-9]+$/)
    assert.ok(c.name && c.nameEn && c.website)
    assert.match(c.website, /^https?:\/\//)
  }
})

test('管线资产都有研发方、机制、领域、代表试验和来源', () => {
  assert.ok(assets.length >= 40)
  assert.equal(new Set(assets.map(a => a.id)).size, assets.length)
  for (const a of assets) {
    assert.ok(a.companyIds.length > 0, a.id + ' company')
    for (const id of a.companyIds) assert.ok(byId.has(id), a.id + ' bad company ' + id)
    assert.ok(a.mechanism && a.mechanismClass && a.route && a.note, a.id + ' description')
    assert.ok(a.areas.length > 0, a.id + ' area')
    assert.ok(validStages.has(a.stage), a.id + ' stage')
    assert.match(a.trial.nct, /^NCT\d{8}$/)
    assert.match(a.trial.url, /^https:\/\/clinicaltrials\.gov\/study\/NCT\d{8}$/)
    assert.ok(a.trial.enrollment > 0, a.id + ' enrollment')
    assert.ok(Number.isFinite(Date.parse(a.lastUpdate)), a.id + ' update')
    assert.ok(a.sources.length > 0)
    for (const s of a.sources) assert.match(s.url, /^https?:\/\//)
  }
})

test('财务公司和年度序列按公司去重且不把缺失写成零', () => {
  assert.ok(financials.companies.length >= 25)
  assert.equal(new Set(financials.companies.map(c => c.companyId)).size, financials.companies.length)
  for (const c of financials.companies) {
    assert.ok(byId.has(c.companyId), c.companyId)
    assert.match(c.sourceUrl, /^https:\/\//)
    assert.ok(c.years.length >= 1)
    const years = c.years.map(y => y.year)
    assert.equal(new Set(years).size, years.length)
    assert.deepEqual(years, [...years].sort())
    for (const y of c.years) {
      assert.ok(y.year >= 2022 && y.year <= 2025)
      assert.ok(y.revenue === null || y.revenue >= 0, c.companyId + ' revenue')
      assert.ok(y.rd === null || y.rd >= 0, c.companyId + ' rd')
      assert.ok(y.cash === null || y.cash >= 0, c.companyId + ' cash')
      assert.ok(Object.values(y).some(v => typeof v === 'number' && Number.isFinite(v)), 'empty year')
    }
  }
  const nullCount = financials.companies.flatMap(c => c.years).flatMap(y => [y.revenue, y.netIncome, y.rd, y.ocf, y.cash]).filter(v => v === null).length
  assert.ok(nullCount > 0, 'The long tail of newly listed companies should expose missing data rather than zeros')
})

test('统一记录覆盖全部结构实体，来源与字段可用于检索和 AI 引用', () => {
  assert.equal(new Set(records.map(r => r.id)).size, records.length)
  assert.equal(records.filter(r => r.group === '企业样本').length, companies.length)
  assert.equal(records.filter(r => r.group === '药物研发').length, assets.length)
  for (const c of companies) assert.ok(records.some(r => r.id === 'company:' + c.id))
  for (const a of assets) assert.ok(records.some(r => r.id === 'asset:' + a.id))
  for (const d of diseases) assert.ok(records.some(r => r.id === 'disease:' + d.id))
  for (const r of records) {
    assert.ok(r.title && r.url && r.group && r.period)
    assert.ok(r.sources && r.sources.length > 0)
    for (const [k, v] of Object.entries(r.fields)) assert.equal(typeof v, 'string', r.id + ' field ' + k)
  }
})

test('疾病快照标注口径限制', () => {
  assert.ok(diseases.length >= 2)
  for (const d of diseases) {
    assert.ok(d.stats.length > 0)
    assert.ok(d.notes.length > 0)
    assert.match(d.url, /^https:\/\//)
  }
})
