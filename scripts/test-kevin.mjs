// Tests der Berechnungen von PROJEKT KEVIN:  node --test scripts/test-kevin.mjs   (Node 22.18+)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Data, crosses, diffDays, inWindow, milestones, monday, parseNum, percent, signed } from '../src/kevin/calc.ts';
const prof = { start: '2027-01-01', end: '2027-06-01', startKg: 100, goalKg: 88, stepGoal: 50000, from: '12:00', to: '18:00', meals: 2, milestones: milestones(100, 88) };
const it = (kind, day, data, id = kind + ':' + day) => ({ id, kind, day, data, deleted: false, updated_at: '' });
const mk = (items, now = new Date(2027, 0, 10, 13, 0)) => new Data([it('profile', null, prof, 'profile'), ...items], now);
test('Fortschritt in Prozent', () => { for (const [k, p] of [[100, 0], [99, 8.3], [94, 50], [88, 100], [101, 0], [87, 100]]) assert.equal(percent(100, 88, k), p); assert.equal(milestones(100, 88).at(-1), 88); assert.equal(diffDays('2027-01-01', '2027-06-01'), 151); });
test('Zahlen und Datum', () => { assert.equal(parseNum('90,4'), 90.4); assert.equal(parseNum('abc'), null); assert.equal(parseNum('9,0,1'), null); assert.equal(signed(-0.5), '−0,5'); assert.equal(signed(0.04), '±0,0'); assert.equal(monday('2027-01-10'), '2027-01-04'); assert.equal(monday('2027-01-04'), '2027-01-04'); });
test('Essensfenster auch über Mitternacht', () => {
  assert.ok(inWindow('12:00', prof)); assert.ok(!inWindow('18:01', prof)); const n = { from: '22:00', to: '04:00' }; assert.ok(crosses(n)); assert.ok(inWindow('02:00', n)); assert.ok(!inWindow('12:00', n));
  assert.deepEqual([mk([]).windowNow().state, mk([]).windowNow().left], ['offen', 300]); assert.equal(mk([], new Date(2027, 0, 10, 9)).windowNow().left, 180); assert.equal(mk([], new Date(2027, 0, 10, 19)).windowNow().state, 'zu');
  const d = mk([it('window', '2027-01-09', n)], new Date(2027, 0, 10, 2, 0)); assert.equal(d.foodDay, '2027-01-09'); assert.deepEqual([d.windowNow().state, d.windowNow().left], ['offen', 120]);
});
test('Wochenwerte ohne erfundene Zahlen', () => {
  const e = mk([]).week('2027-01-04'); assert.ok(e.empty); for (const k of ['from', 'to', 'change', 'steps', 'stepsOk', 'windowOk']) assert.equal(e[k], null);
  const meal = (day, time, protein) => it('meal', day, { time, text: '', result: { kcal: 500, protein, kohlenhydrate: 1, fett: 1 } }, day + time);
  const w = mk([it('weight', '2027-01-01', { kg: 100 }), it('weight', '2027-01-08', { kg: 99.4 }), it('steps', '2027-01-04', { steps: 30000 }), it('steps', '2027-01-10', { steps: 20000 }), it('steps', '2027-01-11', { steps: 9 }), meal('2027-01-05', '13:00', 40), meal('2027-01-05', '19:00', 20), meal('2027-01-06', '12:30', 30), it('sport', '2027-01-06', { art: 'x', min: 45 })]).week('2027-01-04');
  assert.deepEqual([w.from, w.to, w.change, w.steps, w.stepsOk, w.sport, w.sportMin, w.meals, w.windowOk, w.windowDays, w.proteinPerDay], [100, 99.4, -0.6, 50000, true, 1, 45, 3, 1, 2, 45]);
  const one = mk([it('weight', '2027-01-06', { kg: 100 })]).week('2027-01-04'); assert.deepEqual([one.from, one.to, one.change], [null, 100, null]);
});
