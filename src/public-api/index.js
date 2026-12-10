// 게스트용 API — 로그인 없이 누구나. 고객 · 소유자 · 임차인 자료를 읽는 함수는 import 하지 않는다 (설계서 7.2)
// 등록은 '새 행 추가'만, 응답은 '접수됨'만. 로봇 확인(Turnstile) + 같은 IP 10분 5건 + 같은 전화번호 하루 3건
import { J, body, ip } from '../lib/http.js';
import { sha256 } from '../auth/crypto.js';
import { hit } from '../repo/rate.js';
import { insertGuestCard, insertGuestListings } from '../repo/guest.js';
import { publicListings } from './listings.js';
import { verifyTurnstile } from './turnstile.js';
import { commentsApi, issueGuest } from './comments.js';
import { brokerApi } from './broker.js';
import { publicPopups, serveMedia } from '../popups/public.js';
import { publicTrades } from '../gov/index.js';
import { listPubGuest } from '../repo/public-units.js';
import { groupPub } from '../core/conv.js';
import { notify, DEAL_KO, unitLabel } from '../notify/index.js';
import { readComplexes } from '../repo/complexes.js';
import { unitPrice } from './unit-price.js';
import { listPub as newsPub } from '../repo/news.js';
import { CAT as NEWS_CAT, coverOf } from '../core/news.js';

const KINDS = ['buyer', 'seller', 'client', 'owner'];
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const plain = (v, n) => { try { const s = JSON.stringify(v); return v && typeof v === 'object' && s.length <= n ? JSON.parse(s) : undefined; } catch (e) { return undefined; } };

// 광고 유입 (시안 r86 확정 2026-12-10) — 화면이 주소 꼬리표(utm_source · utm_medium · utm_campaign)를 기기에 30일 기억했다가 함께 보냄
//   정해진 글자(영문 · 숫자 · _ - 20자)만 받고 이름은 서버가 붙임 → '유튜브 광고 · 59A'
const AD_SRC = { youtube: '유튜브', yt: '유튜브', meta: '메타', facebook: '메타', fb: '메타', instagram: '메타', ig: '메타', naver: '네이버', google: '구글', kakao: '카카오', daangn: '당근', karrot: '당근' };
const AD_PAID = /^(paid|cpc|ppc|cpm|ad|ads|paid_social|paidsocial|display|video)$/i;
const tok = v => /^[A-Za-z0-9_-]{1,20}$/.test(String(v || '').trim()) ? String(v).trim() : '';
export function cleanAd(a) {
  if (!a || typeof a !== 'object') return null;
  const s = tok(a.s), m = tok(a.m), c = tok(a.c), at = /^\d{4}-\d{2}-\d{2}$/.test(String(a.at || '')) ? a.at : '';
  if (!s) return null;
  const label = (AD_SRC[s.toLowerCase()] || s) + (AD_PAID.test(m) ? ' 광고' : '') + (c ? ' · ' + c : '');
  return { s, m, c, at, label };
}
export const isPaid = m => AD_PAID.test(String(m || ''));

// 화면이 보낸 등록 카드에서 허용한 칸만 골라 담는다. 틀리면 null
export function cleanLead(c) {
  if (!c || typeof c !== 'object') return null;
  const phone = String(c.phone || '').replace(/[^\d-]/g, ''), digits = phone.replace(/\D/g, '');
  const name = str(c.name, 30);
  if (!KINDS.includes(c.kind) || !name || !/^0\d{8,10}$/.test(digits)) return null;
  if (!c.consent || c.consent.req !== true) return null; // [필수] 수집·이용 동의
  const visit = str(c.visit, 40), ad = cleanAd(c.ad);
  const card = {
    id: /^g\d{10,16}$/.test(String(c.id || '')) ? c.id : 'g' + Date.now(),
    kind: c.kind, at: str(c.at, 30), unit: str(c.unit, 20), interest: str(c.interest, 200), complex: str(c.complex, 40) || undefined,
    name, phone, birth: str(c.birth, 20), ask: str(c.ask, 40) || undefined, adj: str(c.adj, 40) || undefined,
    trades: plain(c.trades, 3000), wants: Array.isArray(c.wants) ? c.wants.slice(0, 6).map(x => str(x, 10)) : undefined,
    text: str(c.text, 2000), visit: visit || undefined,
    writer: visit ? '게스트 방문예약' : '게스트 등록', guest: true, synced: true, agree: true,
    consent: { req: true, mkt: !!c.consent.mkt, third: !!c.consent.third, at: str(c.consent.at, 30) },
    tags: visit ? ['상담', '방문예약'] : ['상담'],
    // 유입경로 = 사이트 (상담카드와 같은 모양, 2026-11-17 대표 — 개인 소유자 · 신규분양 매수 모두)
    inflow: { ch: ['사이트'], visitAt: '', visitBy: '', media: [], brokers: [], friend: '' }, inflowText: '사이트(' + (visit ? '방문예약' : '관심등록') + (ad ? ' · ' + ad.label : '') + ')', ad: ad || undefined,
    want: plain(c.want, 3000) || null, gsb: plain(c.gsb, 2000)
  };
  return JSON.stringify(card).length <= 20000 ? card : null;
}

// 그룹방 알림 글 (원문 — 대표가 초대한 사람만 있는 방, 2026-11-02 결정). 담당이 없으니 개인 알림은 없음
const KIND_KO = { buyer: '전세 희망', seller: '임차인', client: '신규분양 매수', owner: '개인 소유자' };   // 상담카드 구분 이름 (시안 r46 확정 2026-11-17)
export function leadNote(c) {
  const deals = c.trades && typeof c.trades === 'object' ? Object.keys(c.trades).filter(k => c.trades[k]).map(k => DEAL_KO[k] || k) : [];
  const sell = c.kind === 'owner' && deals.length;
  const head = c.visit ? '[방문예약]' : sell ? '[내 집 내놓기]' : '[관심등록]';
  const lines = [head + ' ' + (KIND_KO[c.kind] || c.kind) + ' · ' + c.name + ' · ' + c.phone];
  if (c.unit) lines.push(unitLabel(c.unit) + (sell ? ' · ' + deals.join(' · ') + ' 내놓기' : ''));
  if (c.visit) lines.push('방문 희망: ' + c.visit);
  if (c.interest || c.complex) lines.push('관심: ' + (c.complex ? '[' + c.complex + '] ' : '') + String(c.interest || '').slice(0, 80));
  if (c.text) lines.push('문의: ' + c.text.slice(0, 120));
  if (c.ad) lines.push('유입: ' + c.ad.label);
  return { kind: sell ? 'sell' : 'lead', text: lines.join('\n'), path: '?go=c:' + c.id };
}

export async function publicApi(req, env, url) {
  const db = env.DB, p = url.pathname;

  if (p === '/api/public/ping') return J({ ok: true });

  // 관심단지 목록 (손님 방문예약 · 관심등록 창 고르기, 시안 r37)
  if (p === '/api/public/complexes' && req.method === 'GET') return J(Object.assign({ ok: true }, await readComplexes(db)));

  if (p === '/api/public/lead' && req.method === 'POST') {
    const b = await body(req);
    const card = b && cleanLead(b.card);
    if (!card) return J({ ok: false, err: 'input' }, 400);
    const who = ip(req);
    if (!(await verifyTurnstile(env, b.ts, who, url.host))) return J({ ok: false, err: 'robot' }, 403);
    if (!(await hit(db, 'lead-ip:' + who, 5, 10 * 60e3))) return J({ ok: false, err: 'rate' }, 429);
    if (!(await hit(db, 'lead-ph:' + await sha256(card.phone.replace(/\D/g, '')), 3, 86400e3))) return J({ ok: false, err: 'rate' }, 429);
    await insertGuestCard(db, card);
    await insertGuestListings(db, card); // R2: 내 집 내놓기 → 매물보드 '확인중'
    await notify(env, leadNote(card));
    const g = await issueGuest(req, db, card.name, card.id); // 댓글 쓰기용 게스트 출입증 (1년)
    return J({ ok: true }, 200, g.cookie ? [g.cookie] : []);
  }

  if (p === '/api/public/comments') return commentsApi(req, env, url);
  if (p === '/api/public/listings') return publicListings(req, env, url);
  { const m = p.match(/^\/api\/public\/unit-price\/(\d{3}-\d{3,4})$/); if (m && req.method === 'GET') return unitPrice(env, m[1]); }   // 손님 호실 매입보장가 (시안 r62)
  // R2 공개 세대 (공실 · 퇴거확정(매물동의)) — 동 · 층구간 · 타입 · 면적 · 구분 · 세대 수만 (호수 · 가격 없음)
  if (p === '/api/public/units' && req.method === 'GET') return J({ ok: true, rows: groupPub(await listPubGuest(db)) });
  if (p === '/api/public/broker') return brokerApi(req, env, url);   // 공개 매물 중개요청 (관심등록 없이)
  if (p === '/api/public/news' && req.method === 'GET') return J({ ok: true, rows: (await newsPub(db, '', Math.min(60, Math.max(1, parseInt(url.searchParams.get('n'), 10) || 3)))).map(n => ({ slug: n.slug, title: n.title, lead: n.lead || '', cat: NEWS_CAT[n.cat] || '', at: n.pub_at, cover: coverOf(n) })) });   // 단지 화면 '분양 소식' 칸 — 최신 공개 글 (기본 3개 · ?n= 60까지, 시안 r79 · r80 탭)
  if (p === '/api/public/trades' && req.method === 'GET') return J(await publicTrades(env));   // 최근 실거래 (국토부, 서버가 매일 받아 둔 것)
  if (p === '/api/public/popups' && req.method === 'GET') return publicPopups(env);   // 켜진 공개 팝업 (그림 · 글만 · 첨부)
  if (p.startsWith('/api/public/media/') && req.method === 'GET') return serveMedia(env, p.slice(18), false);

  return J({ ok: false, err: 'notfound' }, 404);
}
