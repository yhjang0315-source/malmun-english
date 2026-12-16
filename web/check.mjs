// 자가 점검: node web/check.mjs  (두 기기 기록 합치기)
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
console.log('ok');
