// 입주청소 혜택 자동 연장 (2026-12-29 대표): 2027-01-01 (한국 날짜)부터 1월 31일까지로 바뀜
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kstDay, promoOn, promoNews, promoHtml } from '../src/core/promo.js';
const rd = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('한국 시각 1월 1일 0시부터 켜짐', () => {
  assert.equal(promoOn(kstDay(Date.parse('2026-12-31T23:59:59+09:00'))), false);
  assert.equal(promoOn(kstDay(Date.parse('2027-01-01T00:00:00+09:00'))), true);
});

test('분양 소식: 혜택 글만 바뀌고 다른 글 · 12월에는 그대로', () => {
  const n = { slug: 'ipju-cheongso-jiwon', title: '입주청소', lead: '2026년 12월 31일까지 방문예약', body: '[{"t":"p","x":"· 2026년 12월 31일까지 방문예약"}]' };
  assert.equal(promoNews(n, '2026-12-31'), n);
  const o = promoNews(n, '2027-01-01');
  assert.match(o.lead, /^2027년 1월 31일까지/); assert.ok(!/12월/.test(o.lead + o.body)); JSON.parse(o.body);
  const x = Object.assign({}, n, { slug: 'other' }); assert.equal(promoNews(x, '2027-01-01'), x);
  assert.equal(promoNews(null, '2027-01-01'), null);
});

test('링크 미리보기 설명: 12월 → 1월 → 끝나면 문장 빼기 (첫 화면 · 단지 화면)', () => {
  for (const f of ['public/index.html', 'public/daelasoo/index.html']) {
    const h = rd(f);
    assert.match(promoHtml(h, '2026-12-31'), /12월 계약 고객 입주청소 무료/, f);
    const j = promoHtml(h, '2027-01-31'); assert.match(j, / 1월 계약 고객 입주청소 무료/, f); assert.ok(!/12월 계약/.test(j));
    assert.ok(!/계약 고객 입주청소 무료/.test(promoHtml(h, '2027-02-01')), f);
  }
});

test('팝업: 1100px 아래는 한 장씩 아래 시트 (시안 r89 A안)', () => {
  const d = rd('public/daelasoo/dashboard.dc.html');
  assert.match(d, /cpVw >= 1240 \? 3 : cpVw >= 1100 \? 2 : 1/);
  for (const k of ['cpov', 'cpin', 'cpim', 'cpit', 'cptxt', 'cpfl', 'cpft', 'cplb']) assert.ok(d.includes('data-m="' + k + '"'), k);
});
