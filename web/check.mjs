// 자가 점검: node web/check.mjs  (두 기기 기록 합치기, 단어 복습 간격과 퀴즈)
import fs from 'node:fs';
import assert from 'node:assert/strict';
const src = fs.readFileSync(new URL('../malmun-english.html', import.meta.url), 'utf8');
const mergeState = new Function(src.split('/*@merge*/')[1].split('/*@end*/')[0] + ';return mergeState')();
const a = { at: 10, profile: { level: '중급' }, days: { d1: { q: 5, ok: 2 } }, done: { L1: { best: 100 } }, cards: { x: { due: 'old' }, y: { due: 'a' } }, miss: {}, custom: [['one']], exams: [{ at: '2026-01-01', n: 5 }], sheets: { s1: { id: 's1', at: 5 }, s2: { id: 's2', at: 1 } } };
const b = { at: 20, profile: null, days: { d1: { q: 3, ok: 3 }, d2: { q: 1 } }, done: { L1: { best: 60 }, L2: { best: 80 } }, cards: { x: { due: 'new' } }, miss: {}, custom: [['one'], ['two']], exams: [{ at: '2026-01-01', n: 5 }, { at: '2026-02-01', n: 9 }], sheets: { s1: { id: 's1', del: true, at: 9 } } };
for (const m of [mergeState(a, b), mergeState(b, a)]) {
  assert.deepEqual(m.days, { d1: { q: 5, ok: 3 }, d2: { q: 1 } });
  assert.equal(m.done.L1.best, 100); assert.equal(m.done.L2.best, 80);
  assert.equal(m.cards.x.due, 'new'); assert.equal(m.cards.y.due, 'a');
  assert.equal(m.sheets.s1.del, true); assert.ok(m.sheets.s2);
  assert.equal(m.custom.length, 2); assert.equal(m.exams.length, 2); assert.equal(m.exams[0].n, 9);
  assert.equal(m.profile.level, '중급');
}

const W = new Function(src.split('/*@words*/')[1].split('/*@end*/')[0] + ';return {nextCard,dueIds,spellOk,spellHint,wrongPicks,NEW_A_DAY}')();
const plus = n => 'd+' + n;
let card = null; const gaps = [];
for (let i = 0; i < 7; i++) { card = W.nextCard(card, true, 'd', plus); gaps.push(card.due); }
assert.deepEqual(gaps, ['d+1', 'd+3', 'd+7', 'd+14', 'd+30', 'd+60', 'd+60']);
assert.deepEqual(W.nextCard(card, false, 'e', plus), { box: 0, due: 'd+0', first: 'd' });
const ids = Array.from({ length: 40 }, (_, i) => 'c' + i);
assert.equal(W.dueIds(ids, {}, '2026-01-02').length, W.NEW_A_DAY);
const seen = { c0: { due: '2026-01-02', first: '2026-01-02' }, c1: { due: '2026-01-03', first: '2026-01-02' }, c2: { due: '2026-01-01' } };
assert.deepEqual(W.dueIds(ids, seen, '2026-01-02'), ['c0', 'c2', ...ids.slice(3, 11)]);   // 복습 2장 + 오늘 남은 새 단어 8장
assert.ok(W.spellOk('its a deal', "It's a deal.")); assert.ok(W.spellOk('What a rip off', 'What a rip-off.')); assert.ok(!W.spellOk('', 'confirm')); assert.ok(!W.spellOk('confrim', 'confirm'));
assert.ok(!W.spellHint('confirm').includes('onfirm'));
assert.deepEqual(W.wrongPicks(['a', '구매하다; 구매'], [['b', '구매'], ['c', '예약'], ['d', '예약, 약속'], ['e', '점검'], ['f', '이전']]).map(x => x[0]), ['c', 'e', 'f']);
console.log('ok');
