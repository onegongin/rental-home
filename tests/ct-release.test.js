// 계약관리 해제 (2026-12-24) — 가계약을 끄거나 카드를 지우면 전환상태가 상담카드가 바꾸기 전으로 돌아감
//   연락처 없는 손님도 이름으로 같은 사람 · 다른 손님이 그 호실에 진행 중이면 그대로
// 실행: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestHarness } from './harness.js';

const KEY = 'ct-release-office';
let mf;
before(async () => { mf = createTestHarness({ workers: [{ configPath: './wrangler.jsonc', secrets: { STAFF_KEY: KEY, TURNSTILE_SECRET: '' } }] }); await mf.listen(); });
after(() => mf && mf.close());

function agent(ipAddr) {
  const jar = {};
  return async (path, opt = {}) => {
    const headers = { 'content-type': 'application/json', 'cf-connecting-ip': ipAddr };
    const c = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ');
    if (c) headers.cookie = c;
    const r = await mf.fetch('http://localhost' + path, { method: opt.method || (opt.body ? 'POST' : 'GET'), headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
    (r.headers.getSetCookie ? r.headers.getSetCookie() : []).forEach(s => { const m = s.match(/^([^=]+)=([^;]*)/); if (m) { if (/Max-Age=0/.test(s)) delete jar[m[1]]; else jar[m[1]] = m[2]; } });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: r.status, json };
  };
}

let boss;
const card = (id, name, ct, extra = {}) => ({ s: 'c', k: id, v: JSON.stringify(Object.assign({ id, kind: 'client', name, phone: '', mgr: '대표', ct }, extra)), at: Date.now() });
const push = rows => boss('/api/staff/push', { body: { rows } });
const st = async id => { const r = await boss('/api/staff/conv'); const x = (r.json.conv || []).find(c => c.unit_id === id); return x ? x.status : null; };

test('준비: 대표', async () => {
  boss = agent('6.6.6.6');
  await boss('/api/auth/device', { body: { code: KEY } });
  assert.equal((await boss('/api/auth/setup', { body: { name: '대표', pin: '1234' } })).status, 200);
});

test('연락처 없는 손님: 새 카드에서 가계약을 끄면 전환상태가 예전 상태로', async () => {
  assert.equal((await boss('/api/staff/conv/104-701', { body: { status: '퇴거확정(매물동의)' } })).json.ok, true);
  await push([card('c1794920962838', '형주', { prog: '가계약', unit: '104-701' })]);
  assert.equal(await st('104-701'), '가계약');
  await push([card('c1798099362080', '형주', { prog: '', unit: '104-701' })]);
  assert.equal(await st('104-701'), '퇴거확정(매물동의)', '가계약 해제');
});

test('카드를 지워도 해제 · 전에 상태가 없었으면 빈칸(미정)', async () => {
  await push([card('c1798000000001', '갑돌', { prog: '계약중', unit: '103-2002' })]);
  assert.equal(await st('103-2002'), '계약중');
  await push([card('c1798000000001', '갑돌', { prog: '계약중', unit: '103-2002' }, { deleted: { at: Date.now(), by: '대표', reason: '환불' } })]);
  assert.equal(await st('103-2002'), null);
});

test('다른 손님이 같은 호실에 진행 중이면 그대로', async () => {
  await push([card('c1798000000010', '을순', { prog: '가계약', unit: '102-1503' })]);
  await push([card('c1798000000020', '병철', { prog: '가계약', unit: '102-1503' })]);
  await push([card('c1798000000030', '을순', { prog: '', unit: '102-1503' })]);
  assert.equal(await st('102-1503'), '가계약', '병철 가계약 남음');
});
