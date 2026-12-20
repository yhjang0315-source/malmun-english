// 자가 점검: node web/check.mjs  (기록 합치기와 백업, 단어 복습 간격과 퀴즈, 눌러 담기, 실전 시험 2회차)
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

const readBackup = new Function(src.split('/*@merge*/')[1].split('/*@end*/')[0] + ';return readBackup')();
const pack = (state, ink) => JSON.stringify({ app: 'malmun-english', v: 1, state, ink });
const good = { at: 5, days: { '2026-01-02': { q: 3, ok: 2 } }, cards: { 'toeic:deadline': { box: 2, due: '2026-01-05' } }, custom: [['clinic', '진료소', '']], plan: { exam: 'toeic', weeks: 8, mins: 30, days: [1, 2], start: '2026-01-01' }, sheets: { q1: { id: 'q1', kind: 'q', exam: 'toeic', title: 't', at: 3, ans: {}, qs: [['t1', [2, 0, 1, 3]]] } } };
const ink = { q1: { at: 3, pages: { 0: [{ t: 'pen', c: '#000000', w: 9, p: [1, 2] }] } } };
assert.deepEqual(readBackup(pack(good, ink)), { state: good, ink });
for (const t of ['', 'x', '[]', '{}', '{"app":"other","state":{}}', '{"app":"malmun-english"}']) assert.equal(readBackup(t), null);
const junk = readBackup('{"app":"malmun-english","state":{"days":{"__proto__":{"q":1},"x":{"q":1},"2026-01-01":{"q":"9"}},"cards":{"a":null},"custom":[["a"],[1,2,3]],"exams":[{"at":"2026-01-01","n":0,"ok":0}],"sheets":{"a":{"id":"b","at":1,"del":true}},"customAccent":"red;x","plan":{"days":[9]},"evil":1},"ink":{"a":{"at":1,"pages":{}}}}');
assert.deepEqual(junk, { state: { at: 0, days: {}, cards: {}, custom: [], exams: [], sheets: {} }, ink: {} });

const T = new Function(src.split('/*@tap*/')[1].split('/*@end*/')[0] + ';return {wordAt,wordForms}')();
const txt = 'We met Dr. Lee. The shipment wasn\'t late! It arrived early.';
assert.deepEqual(T.wordAt(txt, txt.indexOf('ship') + 2), { w: 'shipment', ex: 'The shipment wasn\'t late!' });
assert.equal(T.wordAt(txt, 3).ex, 'We met Dr. Lee.'); assert.equal(T.wordAt('Ms. Park is in.\nOK', 5).ex, 'Ms. Park is in.');
assert.equal(T.wordAt(txt, txt.indexOf('wasn') + 1).w, 'wasn\'t'); assert.equal(T.wordAt('한글만 있어요', 2), null);
for (const [a, b] of [['shipped', 'ship'], ['companies', 'company'], ['reimbursed', 'reimburse'], ['Deadlines', 'deadline']]) assert.ok(T.wordForms(a).includes(b), a);

// 2회차는 1회차와 영역·파트·문항 수·보기 수가 같아야 한다
const X = new Function(src.split('/* ---------- 실전 시험: 문제')[1].replace(/^[\s\S]*?\*\//, '').split('/* OPIc: 설문')[0] + ';return {FORMS,FORMS2,form2}')();
const shape = f => f.secs.map(s => s.parts.map(p => p.bank ? 'bank' : p.items.map(i => i.qs ? i.qs.map(q => q.c ? q.c.length : q.w ? 'w' : 't') : i.cloze ? i.cloze.split('{').length : 'open')));
for (const id of Object.keys(X.FORMS).filter(x => x !== 'opic')) {
  const two = X.form2(id); assert.deepEqual(shape(two), shape(X.FORMS[id]), id);
  for (const p of two.secs.flatMap(s => s.parts)) for (const it of p.items || []) {
    if (it.img != null) assert.ok(fs.existsSync(new URL(`../ill/${String(it.img).padStart(2, '0')}.webp`, import.meta.url)));
    for (const q of it.qs || []) { assert.ok(q.e); if (q.c) { assert.equal(new Set(q.c).size, q.c.length); assert.ok((q.a || 0) < q.c.length); } }
    if (!it.qs && !it.cloze && !it.rep && !it.read) assert.ok(it.model);
  }
}
console.log('ok');
