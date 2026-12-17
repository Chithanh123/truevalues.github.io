import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {asCatalog, coreQuestions, scenarioFields} from '../js/truevalues.js';

const bank = JSON.parse(await readFile(new URL('../data/truevalues-v2.json', import.meta.url)));
const questions = coreQuestions(bank);

test('v2 contains the reviewed bilingual bank, with no reserve items or duplicated prompts', () => {
  assert.equal(bank.version, 'truevalues-v2');
  assert.equal(new Set(bank.items.map(item => item.id)).size, 236);
  assert.equal(bank.items.filter(q => q.statement).length, 200);
  assert.equal(bank.items.filter(q => q.parts).length, 36);
  for (const language of ['vi', 'en']) {
    assert.equal(new Set(bank.items.filter(q => q.statement).map(q => q.statement[language])).size, 200);
  }
  for (const item of bank.items) {
    assert.ok(item.note && item.topic);
    const pairs = item.parts ?? [item.statement];
    assert.ok(pairs.length);
    for (const {en, vi} of pairs) {
      assert.ok(en.trim() && vi.trim() && en !== vi, item.id);
      assert.deepEqual(en.match(/\d+/g)?.sort(), vi.match(/\d+/g)?.sort(), item.id);
      assert.doesNotMatch(en + vi, /Linden Federation|Union of Alder|Kingdom of Mere|Hoshima|Namoa Republic|An Binh Republic|Suryan Federation|Republic of Mbala/i);
    }
  }
  const catalog = asCatalog(bank);
  assert.equal(catalog.items.length, 236);
  assert.deepEqual(catalog.items.filter(x => x.alias === 'CR-15').map(x => x.id), ['TV-REC05']);
  assert.ok(!catalog.items.some(x => ['CR-15B', 'CR-S18', 'TV-REC01', 'TV-REC04'].includes(x.id)));
  assert.equal(catalog.packages[0].items.length, 55);
});

test('participant form follows the reviewed order, with legal persons at M43 and only urgent housing', () => {
  assert.equal(questions.length, 55);
  assert.equal(new Set(questions.map(q => q.id)).size, 55);
  for (const [i, q] of questions.entries()) {
    const code = i < 50 ? 'M' + String(i + 1).padStart(2, '0') : 'TH0' + (i - 49);
    assert.equal(q.code, code);
    assert.equal(Boolean(q.statement), i < 50);
    assert.ok(!('note' in q) && !('score' in q));
  }
  assert.equal(questions[42].id, 'TV-REC05');
  assert.match(questions[42].statement.vi, /Pháp nhân.*trách nhiệm hình sự/);
  assert.match(questions[42].statement.en, /Legal entities.*criminal liability/);
  assert.deepEqual(questions.slice(50).map(q => q.id), ['housing-urgent', 'CR-S09', 'CR-S17', 'P-AI-S02', 'ORG-S01']);
});

test('all core decisions preserve A/B/C and their tradeoffs, separate reasons and preference', () => {
  for (const [i, q] of questions.slice(50).entries()) {
    for (const lang of ['vi', 'en']) {
      const fields = scenarioFields(q, lang);
      assert.deepEqual(fields.options.map(x => x[0]), ['A', 'B', 'C']);
      assert.equal(fields.reasons.length, [4,6,6,5,5][i]);
      assert.ok(fields.preference.length > 50);
      assert.ok(fields.intro.length >= 3);
      const presented = [...fields.intro, ...fields.options].join('\n');
      const source = q.parts.slice(0, [19,13,13,4,7][i]).map(p => p[lang]).join('\n');
      assert.deepEqual(presented.match(/\d+/g)?.sort(), source.match(/\d+/g)?.sort());
      if (i < 3) assert.ok(fields.options.every(option => option.split('\n').length === 3));
    }
  }
});
