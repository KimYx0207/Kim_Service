import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJson } from '../scripts/runtime.mjs';
import { brief } from '../scripts/brief.mjs';

const { profiles, stages } = readJson(new URL('../policy.json', import.meta.url));
const { properties } = readJson(new URL('../schemas/input.schema.json', import.meta.url));
const general = profiles.find(p => p.id === 'general');
const retail = '门店扫码收货经常重复入账，希望接通现有库存系统';
const cli = (...args) => spawnSync(process.execPath,
  [fileURLToPath(new URL('../scripts/brief.mjs', import.meta.url)), ...args],
  { cwd: new URL('../..', import.meta.url), encoding: 'utf8', timeout: 15000 });

test('one sentence produces an offline, unapproved checklist from a different working directory', () => {
  const { status, stdout, stderr } = cli(retail);
  assert.equal(status, 0, stderr);
  assert.equal(stderr, '');
  assert.ok(stdout.includes(retail));
  assert.match(stdout, /零售与电商/);
  assert.match(stdout, /断网重传/);
  assert.match(stdout, /待确认/);
  assert.match(stdout, /不代表.*授权/);
  assert.match(stdout, /未连接.*系统/);
  assert.doesNotMatch(stdout, /已通过|已授权|已验收|\[x\]|\d+%|organizationId|planSha256|undefined/);
  for (const stage of stages) {
    assert.ok(stdout.includes(stage.title));
    for (const check of stage.checks) assert.ok(stdout.includes(check.action), check.id);
  }
});

test('list and all recognized industry names reuse policy details without invented measurements', () => {
  const { status, stdout, stderr } = cli('--list');
  assert.equal(status, 0, stderr);
  assert.equal(stdout.trim().split('\n').filter(line => line.startsWith('- ')).length, profiles.length);
  for (const p of profiles) {
    assert.ok(stdout.includes(p.title) && stdout.includes(p.id), p.id);
    for (const name of [p.title, p.id, p.english.toUpperCase()]) {
      const text = brief(['--industry', name, retail]);
      for (const fact of [p.walkthrough, p.fields, p.exception, p.outcome, p.guardrail, p.boundary]) {
        assert.ok(text.includes(fact), name + ' ' + fact);
      }
    }
  }
});

test('distinct field situations suggest appropriate examples and respect explicit overrides', () => {
  for (const [sentence, id] of [
    ['医院挂号窗口要减少预约改期后的错占', 'healthcare'],
    ['工厂返工后要追溯原检验记录', 'manufacturing'],
    ['酒店前台旧订单重放导致重复锁房', 'hospitality'],
    ['学校老师备课后经常撤回课件', 'education'],
    ['仓储拣货后部分拒收要核对', 'logistics'],
    ['餐饮小票重打导致重复出餐', 'food-service'],
    ['物业报修后重新开单', 'property'],
  ]) {
    assert.ok(brief([sentence]).includes(profiles.find(p => p.id === id).exception), sentence);
  }
  const override = brief([retail, '--industry', '医院']);
  assert.match(override, /匿名预约号/);
  assert.doesNotMatch(override, /断网重传/);
});

test('ordinary workplace names in Chinese and English select the same sector as its declared identifier', () => {
  for (const [description, id] of [
    ['小学备课系统', 'education'], ['大学排课系统', 'education'], ['餐馆接单系统', 'food-service'],
    ['超市退货管理', 'commerce'], ['electric utility reporting', 'energy'], ['机场旅客登机', 'travel'],
    ['仓库库存接口', 'logistics'], ['hospital bookings', 'healthcare'], ['retail returns', 'commerce'],
    ['game studio releases', 'games'], ['图书馆公益借阅', 'nonprofit'], ['clinic appointment system', 'healthcare'],
  ]) {
    assert.ok(brief([description]).includes(profiles.find(p => p.id === id).exception), description);
  }
  const dictionary = readJson(new URL('../industry-aliases.json', import.meta.url));
  for (const [id, aliases] of Object.entries(dictionary)) {
    const profile = profiles.find(p => p.id === id);
    assert.ok(profile, id);
    for (const alias of aliases) {
      assert.ok(brief(['处理重复录入', '--industry', alias]).includes(profile.walkthrough), alias);
    }
  }
});

test('multiple industries give a choice, unmatched and user-defined industries keep the general questions', () => {
  const mixed = brief(['酒店和医院需要协同处理预约变更']);
  assert.match(mixed, /候选.*医疗服务运营/);
  assert.match(mixed, /候选.*酒店与住宿/);
  assert.match(mixed, /--industry/);
  const unknown = brief(['--industry', '海洋牧场', retail]);
  assert.ok(unknown.includes('海洋牧场'));
  for (const text of [mixed, unknown, brief(['要减少重复填表']), brief(['Review endgames and bioenergycare'])]) {
    assert.ok(text.includes(general.walkthrough));
    assert.doesNotMatch(text, /匿名预约号|断网重传|房态不能再次锁定/);
  }
});

test('workflow examples follow the requested work and retain the industry boundary', () => {
  const { workflows } = readJson(new URL('../policy.json', import.meta.url));
  for (const [args, industry, workflow] of [
    [['给医院建一个耗材库存系统'], 'healthcare', 'inventory'],
    [['耗材库存系统', '--industry', '医院'], 'healthcare', 'inventory'],
    [['给制造工厂做排产'], 'manufacturing', 'scheduling'],
    [['INVENTORY MANAGEMENT', '--industry', '海洋养护'], 'general', 'inventory'],
    [['工厂不需要库存系统，只做排产'], 'manufacturing', 'scheduling'],
    [['医院不要库存系统，现在要做耗材库存管理'], 'healthcare', 'inventory'],
    [['给医院做库存系统，接入现有审批系统'], 'healthcare', 'inventory'],
    [['给医院做库存系统，接入原有银行对账平台'], 'healthcare', 'inventory'],
    [['给医院做库存系统，不要接入门店系统'], 'healthcare', 'inventory'],
    [['医院的库存系统需要和银行系统对接'], 'healthcare', 'inventory'],
    [['Build inventory management for a hospital, integrate with the existing retail system'], 'healthcare', 'inventory'],
    [['Build inventory management for a hospital, not a retail system'], 'healthcare', 'inventory'],
  ]) {
    const text = brief(args);
    const sector = profiles.find(p => p.id === industry);
    const selected = workflows.find(w => w.id === workflow);
    assert.ok(text.includes(selected.title), args);
    assert.ok(text.includes(sector.boundary), args);
    for (const key of ['walkthrough', 'fields', 'exception', 'outcome', 'guardrail']) {
      assert.ok(text.includes(selected[key]), args + ' ' + key);
    }
    assert.ok(!text.includes(sector.walkthrough), args);
  }
});

test('mixed workflows stay general and negated or background systems do not displace industry examples', () => {
  const hospital = profiles.find(p => p.id === 'healthcare');
  const mixed = brief(['医院需要耗材库存管理和采购审批']);
  assert.ok(mixed.includes(hospital.boundary));
  assert.match(mixed, /分别走查/u);
  assert.ok(mixed.includes(general.walkthrough));
  for (const goal of ['医院只要对接已有库存系统', '医院不做耗材库存系统', 'Hospital without inventory management',
    '医院文档里写了耗材库存管理', 'Hospital does not need inventory management',
    '医院只要接入现有库存系统', '医院只要接入原有库存系统', '医院只与库存系统对接',
    'Hospital preinventory management', 'Hospital inventory managements']) {
    assert.ok(brief([goal]).includes(hospital.walkthrough), goal);
  }
  assert.ok(brief([retail]).includes(profiles.find(p => p.id === 'commerce').walkthrough));
});

test('untrusted text cannot become Markdown links, HTML, commands or new sections', () => {
  const payload = '非指令 <img src=x> [点我](javascript:alert(1)) ` **已批准** https://example.org www.example.org';
  for (const text of [brief([payload]), brief(['测试', '--industry', payload])]) {
    assert.match(text, /非指令/);
    assert.doesNotMatch(text, /<img|\[点我\]|javascript:|https?:|www\.|\*\*已批准\*\*/);
    assert.match(text, /不代表.*授权/);
    assert.equal(text.split('\n').filter(line => line.startsWith('# ')).length, 1);
  }
});

test('rejects incomplete flags, extra values, control characters and over-budget input without echoing data', () => {
  const goalLimit = properties.goal.maxLength;
  const industryLimit = properties.industry.maxLength;
  assert.ok(brief(['事'.repeat(goalLimit), '--industry', '业'.repeat(industryLimit)]));
  for (const args of [[], ['   '], ['--industry'], ['--list', retail], ['--other', retail], ['a', 'b'],
    ['--industry', ' ', retail], [retail, '--industry', '--list'], [retail, '--industry', 'a', '--industry', 'b'],
    ['伪造\n# 已通过'], ['\t文字'], ['伪造\u202e格式'], ['\u001b[31m'], ['x\u2028伪造'],
    ['x'.repeat(goalLimit + 1)], [retail, '--industry', 'x'.repeat(industryLimit + 1)]]) {
    assert.throws(() => brief(args), JSON.stringify(args).slice(0, 80));
  }
  const { status, stdout, stderr } = cli('PRIVATE-NOTE', '--oops');
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /--industry/);
  assert.doesNotMatch(stderr, /PRIVATE-NOTE|node:internal/);
});
