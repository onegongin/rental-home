// 광고 유입 기록 (시안 r86 확정 2026-12-10) — 주소 꼬리표(utm)를 화면이 기억했다가 등록 때 보냄 → 서버가 정해진 글자만 받고 이름을 붙임
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLead, cleanAd, leadNote, isPaid } from '../src/public-api/index.js';
import { leadPop } from '../src/seo/lead-pop.js';
import fs from 'node:fs';

const base = { kind: 'client', name: '홍길동', phone: '010-1234-5678', consent: { req: true } };

test('광고 이름: 유튜브 · 메타 · 네이버 + 광고(paid) + 캠페인', () => {
  assert.equal(cleanAd({ s: 'youtube', m: 'paid', c: '59A', at: '2026-12-10' }).label, '유튜브 광고 · 59A');
  assert.equal(cleanAd({ s: 'instagram', m: 'paid', c: '80A' }).label, '메타 광고 · 80A');
  assert.equal(cleanAd({ s: 'facebook', m: 'cpc' }).label, '메타 광고');
  assert.equal(cleanAd({ s: 'naver', m: 'organic' }).label, '네이버');
  assert.equal(cleanAd({ s: 'blogX', m: 'paid' }).label, 'blogX 광고');
  assert.equal(cleanAd({ s: '' }), null);
  assert.equal(cleanAd({ s: '<script>' }), null, '정해진 글자만');
  assert.equal(cleanAd({ s: 'youtube', c: '59A 광고!' }).c, '', '이상한 캠페인 이름은 버림');
  assert.equal(cleanAd({ s: 'youtube', at: 'x' }).at, '');
  assert.ok(isPaid('paid') && !isPaid('organic'));
});

test('등록 카드: 광고 유입 → ad · 유입경로 글 · 텔레그램 한 줄, 없으면 예전 그대로', () => {
  const c = cleanLead(Object.assign({}, base, { ad: { s: 'youtube', m: 'paid', c: '59A', at: '2026-12-10', junk: 'x' } }));
  assert.deepEqual(c.ad, { s: 'youtube', m: 'paid', c: '59A', at: '2026-12-10', label: '유튜브 광고 · 59A' });
  assert.equal(c.inflowText, '사이트(관심등록 · 유튜브 광고 · 59A)');
  assert.match(leadNote(c).text, /\n유입: 유튜브 광고 · 59A$/);
  const n = cleanLead(base);
  assert.equal(n.ad, undefined); assert.equal(n.inflowText, '사이트(관심등록)');
  assert.doesNotMatch(leadNote(n).text, /유입:/);
});

test('검색용 페이지 창 · 단지 화면: 광고 유입 보냄 · 개인정보처리방침 링크', () => {
  const lp = leadPop();
  assert.match(lp, /dls-ad/); assert.match(lp, /card\.ad=/); assert.match(lp, /data-lp-priv/);
  const d = fs.readFileSync('public/daelasoo/dashboard.dc.html', 'utf8');
  assert.match(d, /adMem\(\)/); assert.match(d, /card\.ad = \{/); assert.match(d, /href="privacy"[^>]*>개인정보처리방침/);
  assert.match(fs.readFileSync('public/daelasoo/privacy.html', 'utf8'), /팩스 0504-318-3997/);
});

test('상담카드 유입경로: 메타 · 유튜브 단추 · 글 · 광고 손님 자동 (시안 r87)', () => {
  const d = fs.readFileSync('public/daelasoo/dashboard.dc.html', 'utf8');
  assert.match(d, /inChips: \['방문', '유선', '부동산', '지인', '사이트', '메타', '유튜브'\]/);
  assert.match(d, /v === '메타' \|\| v === '유튜브' \? v :/);
  assert.match(d, /\/\^메타\/\.test\(\(c\.ad \|\| \{\}\)\.label/);
});
