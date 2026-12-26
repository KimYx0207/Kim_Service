import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { buildCapabilityIndex } from './capability-catalog.mjs';
import { buildStartPageData, renderStartPage, serializePageData } from './start-page.mjs';

import { createTaskBrowser } from '../src/application/task-browser/model.mjs';
import { copyRequest } from '../src/presentation/task-browser/copy-request.mjs';
const root = path.resolve(import.meta.dirname,'..');
const client = fs.readFileSync(path.join(root,'src/presentation/task-browser/page.js'),'utf8');
const data = buildStartPageData(root);
const { filterCapabilities,buildRequest,fields,packs,packOf,installCommand } = createTaskBrowser(data.ui);

test('the offline page retains every capability, schema and real source link from the canonical builder',()=>{
  const canonical=buildCapabilityIndex(root);
  assert.equal(data.componentCount,canonical.componentCount);
  assert.equal(data.capabilityCount,canonical.capabilityCount);
  assert.deepEqual(data.capabilities.map(({id})=>id),canonical.capabilities.map(({id})=>id));
  for(const source of canonical.capabilities){
    const presented=data.capabilities.find(({id})=>id===source.id);
    for(const key of Object.keys(source))assert.deepEqual(presented[key],source[key],`${source.id}.${key}`);
    for(const relative of [presented.readme,...presented.examples,`${presented.componentPath}/${presented.entrypoint}`].filter(Boolean)){
      assert.ok(fs.lstatSync(path.join(root,relative)).isFile(),relative);
      assert.ok(!relative.includes('..'),relative);
    }
  }
  const html=renderStartPage(root);
  const localExport=path.join(root,'docs','start.html');
  if (fs.existsSync(localExport)) {
    assert.ok(fs.readFileSync(localExport,'utf8') === html,'Outdated optional export. Run npm run start:build');
  }
  assert.deepEqual(JSON.parse(html.match(/<script id="capability-data" type="application\/json">([\s\S]*?)<\/script>/)[1]),data);
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+(?:stylesheet|preload)|@import|\bfetch\s*\(/i);
});

test('every capability is discoverable by its exact id; Chinese result terms reach English contracts',()=>{
  for(const capability of data.capabilities){
    assert.ok(filterCapabilities(data.capabilities,capability.id).some(({id})=>id===capability.id),capability.id);
  }
  for(const [query,id] of [
    ['表情包','kim-sticker-pack-produce'],['我想做表情包','kim-sticker-pack-produce'],
    ['产品设计','product-architect-deliver'],['视频','media-production-engineer-deliver'],
    ['简历','resume-editor-assist'],['小红书','xiaohongshu-create-visual-package'],
    ['店铺','store-performance-analyst-assist'],['决策','kim-decision-analysis']
  ])assert.ok(filterCapabilities(data.capabilities,query).some((item)=>item.id===id),query);
  assert.equal(filterCapabilities(data.capabilities,'不存在的任务-zzzz').length,0);
  const skills=filterCapabilities(data.capabilities,'','skill');
  assert.ok(skills.length>0);
  assert.ok(skills.every((item)=>item.componentType==='skill'));
  assert.equal(filterCapabilities(data.capabilities,'简历','tool').length,0);
});

test('punctuation-only input cannot select or install the catalog, while blank input preserves browsing',()=>{
  const app = createTaskBrowser(data.ui);
  for (const query of ['，；、', '  , ;  ', '。！？', '---']) {
    const { visible, canWiden, counts } = app.catalogResults(data.capabilities, query, 'all', {});
    assert.equal(visible.length, 0, query);
    assert.equal(canWiden, false);
    assert.equal(counts.get('all'), 0);
    assert.deepEqual(app.installSelection(visible), { count: 0, command: '' });
  }
  assert.deepEqual(filterCapabilities(data.capabilities, ' \t　\n'), data.capabilities);
  assert.deepEqual(filterCapabilities(data.capabilities, '　', 'skill'), filterCapabilities(data.capabilities, '', 'skill'));
});

test('long English search tokens retain word boundaries without regular expression limits',()=>{
  const text = summary => ({ id: 'fixture', componentId: 'sample', summary, input: {}, output: {} });
  const word = 'a'.repeat(70_000);
  assert.equal(filterCapabilities(data.capabilities, word).length, 0);
  for (const token of ['quasar', word]) {
    const match = text('prefix-' + token + '-suffix');
    const later = text('prefix' + token + ' ' + token);
    const rows = [text('x' + token), text(token + '5'), match, later];
    assert.deepEqual(filterCapabilities(rows, token.toUpperCase()), [match, later]);
  }
});

test('English search aliases match words and hyphenated ids, not unrelated word fragments',()=>{
  for(const [query,excluded] of [
    ['视频',['assistant-display-contract','prompt-enhancement']],
    ['店铺',['apply-skill-rollback','assistant-display-contract']],
    ['封面',['local-security-scan','skill-search']]
  ]){
    const ids=filterCapabilities(data.capabilities,query).map(({id})=>id);
    for(const id of excluded)assert.ok(!ids.includes(id),`${query} unexpectedly matched ${id}`);
  }
  assert.ok(filterCapabilities(data.capabilities,'product-architect').some(({id})=>id==='product-architect-deliver'));
  assert.ok(filterCapabilities(data.capabilities,'sticker').some(({id})=>id==='kim-sticker-pack-produce'));
  assert.ok(filterCapabilities(data.capabilities,'cover').some(({id})=>id==='headline-cover-optimizer-optimize'));
});

test('copied requests include the exact selected contract, required materials and honest execution boundary',()=>{
  for(const capability of data.capabilities){
    const request=buildRequest(capability);
    assert.ok(request.includes(`${capability.componentPath}/${capability.entrypoint}`));
    assert.ok(request.includes(capability.id));
    assert.ok(request.includes('以 Kim_Service 仓库根目录为基准'));
    assert.ok(request.includes('不要猜测已经安装'));
    assert.ok(request.includes('缺少工具或证据时明确标记未执行'));
    for(const key of capability.input.required)assert.ok(request.includes(key),`${capability.id}: ${key}`);
    for(const key of capability.output.required)assert.ok(request.includes(key),`${capability.id}: ${key}`);
  }
  const source=data.capabilities.find(({id})=>id==='media-production-engineer-deliver');
  assert.ok(fields(source.output).some(({key})=>key==='mediaArtifacts'));
  assert.ok(!buildRequest(source).includes('立即运行'));
});

test('generated requests carry the selected confirmation conditions and repository-relative checks in both languages',()=>{
  const terms=data.ui.locales.en.humanGateTerms;
  for(const locale of ['zh-CN','en']){
    const app=createTaskBrowser(data.ui,{locale});
    for(const key of ['request.humanGate','request.validationNote','request.humanGateSource']){
      assert.ok(data.ui.locales[locale].messages[key]?.trim(),locale+' missing '+key);
    }
    for(const capability of data.capabilities){
      const request=app.buildRequest(capability);
      const label=locale+' '+capability.id;
      const source=capability.humanGate.required?capability.humanGate.when:[];
      const expected=app.detailOf(capability)?.humanGate??source.map(original=>{
        if(locale==='zh-CN'||!/[\u3400-\u9fff]/u.test(original))return original;
        return terms?.[original];
      });
      assert.equal(expected.length,source.length,label);
      for(const [index,condition] of expected.entries()){
        assert.ok(condition?.trim(),label+' missing reviewed translation of humanGate.when['+index+']');
        assert.ok(request.includes(condition),label+' missing confirmation condition '+index);
      }
      assert.deepEqual(app.humanGateOf(capability),expected,label);
      assert.equal(request.includes(app.text('request.humanGate')),capability.humanGate.required,label);
      for(const file of capability.validation){
        assert.ok(request.includes(`${capability.componentPath}/${file}`),label+' missing '+file);
      }
      for(const key of ['request.validationNote','request.unexecuted','request.permissions']){
        assert.ok(request.includes(app.text(key)),label+' missing '+key);
      }
    }
  }
});

test('a changed condition cannot reuse a stale translation or silently remove an approval requirement',()=>{
  const en=createTaskBrowser(data.ui,{locale:'en'});
  const original=data.capabilities.find(item=>item.id==='financial-modeler-deliver');
  const when=['Require a review of the updated scope.','新增条件：涉及第二份方案时由负责人确认。'];
  const changed={...original,contractSha256:'changed-contract',humanGate:{required:true,when}};
  const request=en.buildRequest(changed);
  assert.ok(request.includes(when[0]));
  assert.ok(request.includes(changed.componentPath+'/capability.json'));
  assert.ok(request.includes('humanGate.when[1]'));
  assert.ok(!request.includes(en.detailOf(original).humanGate[0]));
  assert.doesNotMatch(request,/[\u3400-\u9fff]/u);
  const optional={...changed,humanGate:{required:false,when}};
  assert.deepEqual(en.humanGateOf(optional),[]);
  assert.ok(!en.buildRequest(optional).includes(when[0]));
});

test('copy uses the currently edited request and selects text when browser clipboard is denied or absent',async()=>{
  let copied,focused=0,selected=0;
  const editor={open:false};
  const textarea={value:'用户已经补好的真实材料',closest(){return editor},focus(){focused++},select(){selected++}};
  assert.equal(await copyRequest(textarea,{async writeText(text){copied=text}}),true);
  assert.equal(copied,textarea.value);
  assert.equal(selected,0);
  assert.equal(await copyRequest(textarea,{async writeText(){throw new Error('denied')}}),false);
  assert.equal(await copyRequest(textarea,undefined),false);
  assert.equal(focused,2);
  assert.equal(selected,2);
  assert.equal(editor.open,true);
});

test('goals, supplied materials and host selection reach the actual copied request',()=>{
  const capability=data.capabilities.find(item=>item.id==='financial-modeler-deliver');
  const request=buildRequest(capability,{goal:'比较三种回款情景',materials:'输入文件：经营假设.json；只计算12个月',host:'meta-kim'});
  assert.ok(request.startsWith('/meta-theory '));
  assert.ok(request.includes('我的目标：比较三种回款情景'));
  assert.ok(request.includes('输入文件：经营假设.json；只计算12个月'));
  assert.ok(!request.includes('我的目标：【填写'));
  assert.ok(buildRequest(capability,{host:'codex'}).startsWith('请在'));
});

test('published source links resolve to the configured repository while local samples remain portable',()=>{
  const app=createTaskBrowser({...data.ui,repository:{...data.ui.repository,ref:'tested-commit'}});
  assert.equal(app.sourceUrl('agents/design-system-designer/AGENT.md'),'https://github.com/KimYx0207/Kim_Service/blob/tested-commit/agents/design-system-designer/AGENT.md');
  assert.equal(app.sourceUrl('agents/x/AGENT.md','file:'),'../agents/x/AGENT.md');
  assert.equal(app.sampleUrl('agents/x/examples/index.html'),'./agents/x/examples/index.html');
  assert.equal(app.sampleUrl('agents/x/examples/index.html','file:'),'../agents/x/examples/index.html');
});

test('showcases bind an existing capability to a real editable entrypoint without changing evaluation claims',()=>{
  assert.equal(data.showcases.length,2);
  for(const sample of data.showcases){
    assert.ok(data.capabilities.some(item=>item.id===sample.capabilityId));
    assert.equal(sample.exampleData,true);
    assert.ok(fs.lstatSync(path.join(root,sample.entrypoint)).isFile());
  }
  assert.doesNotMatch(fs.readFileSync(path.join(root,'src/application/task-browser/model.mjs'),'utf8'),/node:fs|document\.|localStorage|readFile/);
});

test('contract strings cannot escape the embedded JSON or become HTML',()=>{
  const malicious={summary:'</script><img src=x onerror=alert(1)>&\u2028\u2029'};
  const json=serializePageData(malicious);
  assert.ok(!json.includes('<'));
  assert.ok(!json.includes('&'));
  assert.deepEqual(JSON.parse(json),malicious);
  // User-controlled contract fields are placed via textContent, never innerHTML.
  assert.doesNotMatch(client,/\.innerHTML\s*=|insertAdjacentHTML|\beval\s*\(|new Function/);
});

test('check detects changed source contracts and changed generated HTML without overwriting either',()=>{
  const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'kim-start-page-'));
  try{
    const directory=path.join(temporary,'skills','fixture-skill');
    fs.mkdirSync(directory,{recursive:true});
    fs.writeFileSync(path.join(directory,'SKILL.md'),'# Fixture\n');
    fs.writeFileSync(path.join(directory,'test.mjs'),'// fixture\n');
    const contract={schemaVersion:1,id:'fixture-skill',componentType:'skill',componentVersion:'0.1.0',entrypoint:'SKILL.md',capabilities:[{
      id:'fixture-task',summary:'原始任务',useWhen:['给定材料'],doNotUseWhen:['无材料'],
      input:{type:'object',required:['request']},output:{type:'object',required:['content']},permissions:[],sideEffects:[],humanGate:{required:false,when:[]},validation:['test.mjs']
    }]};
    const contractPath=path.join(directory,'capability.json');
    fs.writeFileSync(contractPath,JSON.stringify(contract));
    const run=(command)=>spawnSync(process.execPath,[path.join(root,'scripts/start-page.mjs'),command,'--root',temporary],{encoding:'utf8',timeout:15000});
    assert.equal(run('build').status,0);
    assert.equal(run('check').status,0);
    const output=path.join(temporary,'docs','start.html');
    const manifest=path.join(temporary,'package.json');
    fs.writeFileSync(manifest,JSON.stringify({repository:{url:'https://github.com/some-owner/fork.git'},homepage:'https://example.org/browse/'}));
    const fork=buildStartPageData(temporary);
    assert.equal(fork.ui.repository.url,'https://github.com/some-owner/fork');
    assert.equal(fork.ui.repository.publishedUrl,'https://example.org/browse/');
    assert.match(createTaskBrowser(fork.ui).installCommand(),/^npx github:some-owner\/fork install all /u);
    fs.writeFileSync(manifest,JSON.stringify({repository:{url:'https://github.com/owner/invalid;cli.git'},homepage:'https://example.org/'}));
    assert.throws(()=>buildStartPageData(temporary),/repository/i);
    fs.unlinkSync(manifest);
    const original=fs.readFileSync(output,'utf8');
    contract.capabilities[0].summary='修改后的任务';
    fs.writeFileSync(contractPath,JSON.stringify(contract));
    const changedContract=run('check');
    assert.equal(changedContract.status,1);
    assert.match(changedContract.stderr,/stale/);
    assert.equal(fs.readFileSync(output,'utf8'),original);
    assert.equal(run('build').status,0);
    fs.appendFileSync(output,'<!-- edited -->');
    const edited=fs.readFileSync(output,'utf8');
    assert.equal(run('check').status,1);
    assert.equal(fs.readFileSync(output,'utf8'),edited);
  }finally{fs.rmSync(temporary,{recursive:true,force:true});}
});

test('curated domain packs partition all components and generate deterministic CLI install commands',()=>{
  assert.equal(packs.length,6);
  const allPackComponents=new Set(packs.flatMap(pack=>pack.components));
  assert.equal(allPackComponents.size,data.componentCount);
  const creatorFiltered=filterCapabilities(data.capabilities,'','all',{packId:'creator-growth'});
  assert.ok(creatorFiltered.length>0);
  assert.ok(creatorFiltered.every(item=>packOf(item)?.id==='creator-growth'));
  const featuredFiltered=filterCapabilities(data.capabilities,'','all',{packId:'engineering',featuredOnly:true});
  assert.ok(featuredFiltered.length>0);
  assert.ok(featuredFiltered.every(item=>packOf(item)?.featured===true));
  assert.equal(installCommand({selector:'creator-growth',target:'antigravity',featured:true}),
    'npx github:KimYx0207/Kim_Service install creator-growth --target antigravity --featured');
});

test('installation scopes match distinct visible components and never expand a partial selection to all',()=>{
  const app=createTaskBrowser(data.ui);
  const subset=filterCapabilities(data.capabilities,'','all',{packId:'engineering',featuredOnly:true});
  assert.equal(app.installSelection(subset,{packId:'engineering',featuredOnly:true,target:'codex'}).command,
    'npx github:KimYx0207/Kim_Service install engineering --target codex --featured');
  const first=subset[0];
  const second=subset.find(item=>item.componentId!==first.componentId);
  const result=app.installSelection([first,first,second],{packId:'engineering',target:'cursor',dryRun:true});
  assert.equal(result.count,2);
  assert.equal(result.command,`npx github:KimYx0207/Kim_Service install ${first.componentId} ${second.componentId} --target cursor --dry-run`);
  assert.deepEqual(app.installSelection([],{}),{count:0,command:''});
  assert.equal(app.installSelection(data.capabilities).command,installCommand());
  assert.throws(()=>installCommand({selector:'bad; echo invalid'}),/selector/);
  assert.throws(()=>installCommand({selector:'not-a-real-component'}),/selector/);
  assert.throws(()=>installCommand({target:'unsupported'}),/target/);
});

test('search uses both languages on either page, ignores outdated translations and normalizes aliases',()=>{
  const original=data.capabilities.find(item=>item.id==='financial-modeler-deliver');
  const config={...data.ui,synonyms:[...data.ui.synonyms,['行情查验','MarketCheck','Check quotes']],
    capabilityTranslations:{[original.id]:{sourceSummary:original.summary,title:'MarketCheck',summary:'Comparative studies'}}};
  for(const locale of ['zh-CN','en']){
    const app=createTaskBrowser(config,{locale});
    for(const query of ['行情查验','Check quotes','我想做行情查验','ＭＡＲＫＥＴＣＨＥＣＫ','Comparative studies','经营预测']){
      assert.deepEqual(app.filterCapabilities([original],query),[original],query);
    }
    assert.deepEqual(app.filterCapabilities([{...original,summary:'changed'}],'MarketCheck'),[]);
  }
});
