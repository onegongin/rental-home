// 구글 애즈 측정 (measure.js): 번호가 있을 때 · 진짜 주소에서만, 접수된 뒤에만, 개인정보 없이
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { leadPop } from '../src/seo/lead-pop.js';

const rd = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
function run(id, label, host) {
  const added = [], w = { GADS_ID: id, GADS_LABEL: label, location: { hostname: host }, document: { createElement: () => ({}), head: { appendChild: s => added.push(s.src) } } };
  w.window = w; vm.runInNewContext(rd('daelasoo/measure.js'), w);
  w.gadsLead('g1765600000000');
  return { added, ev: JSON.parse(JSON.stringify((w.dataLayer || []).map(a => Array.from(a)))) };
}
test('번호 + 진짜 주소: 태그 1번 · 전환 1건 (등록번호만)', () => {
  const r = run('AW-123', 'abC_d', 'rental-home.kr');
  assert.deepEqual(r.added, ['https://www.googletagmanager.com/gtag/js?id=AW-123']);
  assert.deepEqual(r.ev.filter(e => e[0] === 'event'), [['event', 'conversion', { send_to: 'AW-123/abC_d', transaction_id: 'g1765600000000' }]]);
});
test('번호가 비었거나 로컬 · 미리보기면 아무것도 안 보냄', () => {
  for (const a of [['', '', 'rental-home.kr'], ['AW-123', 'x', 'localhost'], ['AW-123', 'x', 'stage1-rental-home.onegongin.workers.dev']]) { const r = run(...a); assert.equal(r.added.length, 0); assert.equal(r.ev.length, 0); }
});
test('손님 화면에만 있고 직원 화면에는 없음 · 접수 성공 뒤에만 부름', () => {
  for (const f of ['index.html', 'daelasoo/index.html']) assert.ok(rd(f).includes('measure.js'), f);
  for (const f of readdirSync(new URL('../public/daelasoo/staff/', import.meta.url)).filter(f => /\.(html|js)$/.test(f))) assert.ok(!/measure\.js|gtag/.test(rd('daelasoo/staff/' + f)), f);
  const pop = leadPop(); assert.ok(pop.includes('/measure.js'));
  for (const h of [pop, rd('daelasoo/index.html'), rd('daelasoo/dashboard.dc.html')]) { const i = h.indexOf('window.gadsLead(card.id)'); assert.ok(i > 0 && h.lastIndexOf('!j.ok', i) > h.lastIndexOf('/api/public/lead', i)); }
});
// 등록 창 코드가 글자 하나 때문에 통째로 멈춘 일 (2026-12-10 ~ 13, 글 속의 \\ 가 사라짐) 막기
test('짧은 등록 창 코드에 문법 오류 없음 (검색용 페이지 · 단지 화면)', () => {
  for (const h of [leadPop(), rd('daelasoo/index.html'), rd('index.html')]) for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
});
