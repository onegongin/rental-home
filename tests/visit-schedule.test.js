// 예약방문 스케줄 (시안 r49 · r88 A안 확정 2026-12-11) — 상담카드 예약방문 + 손님 방문상담 예약이 스케줄에 나오는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maskDeep } from '../src/core/mask.js';

const src = readFileSync(new URL('../public/daelasoo/dashboard.dc.html', import.meta.url), 'utf8');
const cut = (a, b) => { const i = src.indexOf('\n  ' + a), j = src.indexOf('\n  ' + b, i + 1); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const K = new Function('return class {' + cut('visLast() {', 'cplxOpts() {') + cut('pAlias() {', 'pKey(c) {') + cut('pKey(c) {', '// 상담 N차') + cut('gDig(p) {', 'gTs(id) {') + cut('gTs(id) {', '//') +
  ' chip() { return {}; } flash() {} blankForm() { return {}; } cardForm(c) { return { from: c.id, vis: c.vis }; } openNote(id) { this.note = id; } setState(p) { this.set = p; } }')();
const iso = n => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10), D2 = iso(2);
const T = 1796971505310, card = (n, phone, time, o) => Object.assign({ id: 'c' + (T + n), at: iso(0), kind: 'client', name: '손님' + n, phone, mgr: '관리가', vis: { on: true, date: D2, time, mgr: '직원다', units: [] }, inflow: { ch: ['메타'], media: [] } }, o);
const mk = (cards, o) => { const k = new K(); k.state = Object.assign({ cards, me: '직원다' }, o); return k; };
const ups = k => k.schedVals().up.map(x => x.when.slice(-5) + ' ' + x.name);

test('화면 이름 겹침 없음: 스케줄(sch)과 학교 안내 창(RV.sc)은 따로', () => {
  const a = src.indexOf('<sc-if value="{{ isSched }}"'), tpl = src.slice(a, src.indexOf('<!-- 공지사항 탭', a));
  assert.match(tpl, /\{\{ sch\.days \}\}/); assert.doesNotMatch(tpl, /\{\{ sc\./);
  assert.match(src, /isSched: tab === 'sched', sch: tab === 'sched' \? this\.schedVals\(\)/); assert.doesNotMatch(src, /RV\.sch\b/);
});

test('상담카드 예약 · 손님 신청이 목록과 시간표에 나옴 · 같은 시간 2건도 모두', () => {
  const g = { id: 'g' + (T + 9), guest: true, kind: 'client', name: '신청', phone: '010-9999-8888', visit: D2 + ' 14:00', at: iso(0) };
  const k = mk([card(2, '010-3333-4496', '15:00'), card(1, '010-1111-2254', '14:00'), g]), v = k.schedVals();
  assert.deepEqual(ups(k), ['14:00 손님1', '14:00 신청', '15:00 손님2']);
  assert.equal(v.days.find(d => d.n === '3건').slots.filter(x => x.on).length, 3);
  v.up[0].go(); assert.equal(k.set.tab, 'card'); assert.equal(k.set.form.from, 'c' + (T + 1));
  v.up[1].go(); assert.equal(k.note, g.id);
});

test('연락처가 가려진 직원도 손님마다 따로 보임', () => {
  const m = [card(1, '010-1111-2254', '14:00'), card(2, '010-3333-4496', '15:00')].map((c, i) => Object.assign(maskDeep(c), { pk: 'p' + i }));
  assert.equal(mk(m).schedVals().up.length, 2);
});

test('예약 변경 · 취소 = 나중에 쓴 카드, 손님이 다시 신청하면 새 신청이 나옴', () => {
  const a = card(1, '010-1111-2254', '14:00'), b = card(5, '01011112254', '16:00'), off = card(6, '010-1111-2254', '', { vis: { on: false, date: '' } });
  assert.deepEqual(ups(mk([a, b])), ['16:00 손님5']); assert.deepEqual(ups(mk([b, a])), ['16:00 손님5']);
  assert.deepEqual(ups(mk([a, off])), []);
  const g = n => ({ id: 'g' + (T + n), guest: true, kind: 'client', name: '다시', phone: '010-1111-2254', visit: D2 + ' 11:00' });
  assert.deepEqual(ups(mk([off, g(3)])), []); assert.deepEqual(ups(mk([off, g(8)])), ['11:00 다시']);
});
