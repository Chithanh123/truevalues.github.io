import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {axes, buildForm, evaluate, validateState, reflections, VERSION} from '../js/editions.js';
import {instrument} from '../js/content.js';
import {expandedItemIds} from '../js/combined-session.js';
import {applyWording, scenarioFields} from '../js/truevalues.js';

const read = async name => JSON.parse(await readFile(new URL('../data/'+name+'.json', import.meta.url)));
const original = await read('truevalues-v2');
const edits = await read('wording-vi');
const bank = applyWording(original, edits);
const response = (form, choice) => form.map(q => ({id:q.id, choice, reason:'', preference:''}));

test('exact editions and verified membership in the old 109-item route', () => {
  const prior = new Set([...instrument.statements, ...instrument.foundations.items, ...instrument.scenarios]
    .map(q => q.id).concat(expandedItemIds));
  assert.equal(prior.size,109);
  const standard = buildForm(bank,75);
  assert.ok(standard.every(q => prior.has(q.id)));
  assert.equal(standard.filter(q => q.statement).length,70);
  assert.equal(standard.filter(q => q.parts).length,5);
  assert.equal(new Set(standard.filter(q => q.statement && q.id.startsWith('CR')).map(q=>q.id.slice(0,5))).size,12);
  const short = buildForm(bank,50);
  assert.deepEqual(short.map(q=>q.id),original.core.slice(0,50).map(q=>q.id));
  assert.equal(short[42].id,'TV-REC05');
  assert.equal(buildForm(bank,200).filter(q=>q.statement).length,200);
  assert.throws(()=>buildForm(bank,109));
});

test('each form accounts for every response once and distinguishes missing from neutral', () => {
  const ids = new Set(bank.items.filter(q=>q.statement).map(q=>q.id));
  assert.ok(axes.every(g=>Object.keys(g.keys).every(id=>ids.has(id))));
  for (const [size,count] of [[50,5],[75,7],[200,11]]) {
    const form = buildForm(bank,size);
    for (const [choice,score] of [['?',null],['X',null],['3',50]]) {
      const rows = response(form,choice);
      for (const [i,q] of form.entries()) if (q.parts) rows[i].choice = 'K';
      const {scores, individual, situations, totals} = evaluate(form,rows);
      assert.equal(scores.length,count);
      assert.ok(scores.every(group => group.score === score));
      const included = [...individual,...situations.map(q=>q.index),...scores.flatMap(group=>group.evidence.map(q=>q.index))];
      assert.equal(included.length,size);
      assert.equal(new Set(included).size,size);
      assert.equal(totals[{'?':'unsure',X:'skipped',3:'neutral'}[choice]], size-situations.length);
    }
  }
});

test('reverse wording, strict coverage, rounding and a mixed midpoint', () => {
  const form = buildForm(bank,75);
  const rows = response(form,'X');
  const first = () => evaluate(form,rows).scores[0];
  const set = (...choices) => choices.forEach((v,i)=>{rows[first().evidence[i].index].choice=v;});
  assert.equal(first().required,4);
  set('5','1','5','?','X');
  assert.equal(first().score,null);
  set('5','1','5','1','?');
  assert.equal(first().score,100);
  set('1','5','1','5','X');
  assert.equal(first().score,0);
  set('5','5','5','5','X');
  assert.equal(first().score,50);
  assert.equal(first().support,2);
  assert.equal(first().oppose,2);
  set('4','3','3','3','X');
  assert.equal(first().score,56);
});

test('scenarios and personal choices have no effect on scores, even at extremes', () => {
  const form=buildForm(bank,75);
  const rows=response(form,'?');
  rows.slice(0,70).forEach(a=>{a.choice='5';});
  const baseline=evaluate(form,rows);
  for (const [i,q] of form.entries()) {
    if (q.statement) continue;
    const en=scenarioFields(q,'en'), vi=scenarioFields(q,'vi');
    assert.equal(en.reasons.length,vi.reasons.length);
    assert.ok(vi.reasons.length && vi.preference && en.preference);
    assert.deepEqual(vi.options.map(x=>x[0]),['A','B','C']);
    Object.assign(rows[i],{choice:'C',reason:'1',preference:'A'});
  }
  const report=evaluate(form,rows);
  assert.deepEqual(report.scores,baseline.scores);
  assert.ok(report.situations.every(s=>s.match===false));
  assert.ok(baseline.situations.every(s=>s.match===null));
});

test('state cannot cross versions, item positions or forms', () => {
  const form=buildForm(bank,50);
  const saved={version:VERSION,size:50,position:2,answers:response(form,'2').slice(0,2)};
  assert.ok(validateState(form,saved));
  assert.ok(!validateState(buildForm(bank,75),saved));
  for(const change of [{position:3},{size:75},{version:'old'},{answers:[...saved.answers].reverse()}]) {
    assert.equal(validateState(form,{...saved,...change}),false);
  }
  assert.throws(()=>evaluate(form,saved.answers));
});

test('Vietnamese editorial layer preserves English text and numeric constraints across all forms', () => {
  const source = new Map(original.items.map(q=>[q.id,q]));
  assert.ok(Object.keys(edits).every(id => source.has(id)));
  for (const q of [...buildForm(bank,200), ...buildForm(bank,75).slice(70)]) {
    const pairs = q.parts || [q.statement];
    const old = source.get(q.id);
    for (const [i, {en,vi}] of pairs.entries()) {
      assert.equal(en,(old.parts || [old.statement])[i].en);
      assert.deepEqual(en.match(/\d+/g)?.sort(),vi.match(/\d+/g)?.sort(),q.id);
      assert.doesNotMatch(vi,/[–—]|đảm bảo|thứ nhất|thứ hai|như sau:|không chỉ.+mà còn|\b(?:lý|kỳ|kỹ|tỷ)\b/iu,q.id);
    }
  }
  for(const q of bank.items.filter(q=>q.id.startsWith('ORG-'))) {
    assert.match(q.topic,/mô, bộ phận cơ thể người/);
    assert.doesNotMatch(JSON.stringify(q),/hiến tạng|ghép tạng|hiến mô khi còn sống/iu);
  }
  assert.match(edits['ORG-06'],/bộ phận cơ thể không tái sinh/);
  assert.match(edits['ORG-09'],/tiền lương bị mất/);
});

test('only directional responses generate comparisons, with no score for the comparison itself', () => {
  const form = buildForm(bank,50), rows = response(form,'3');
  assert.deepEqual(reflections(form,rows,'vi'),[]);
  for(const a of rows) if(['TV-REC02','TV-REC03'].includes(a.id)) a.choice='4';
  assert.equal(reflections(form,rows,'vi').length,1);
  assert.match(reflections(form,rows,'en')[0].question,/freedom to spend/);
  assert.ok(evaluate(form,rows).scores.every(s=>s.score===50));
});
