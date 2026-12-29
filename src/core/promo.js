// 기간 한정 혜택 자동 연장 (2026-12-29 대표) — site.json content.promo.next 의 from(한국 날짜)부터 새 기간으로 바뀜
//   단지 화면 띠 = dashboard.dc.html 이 같은 promo.next 를 읽음 · 여기는 서버가 만드는 글(분양 소식 그 글 · 링크 미리보기 설명)
import SITE from '../../public/daelasoo/data/site.json' with { type: 'json' };

const P = (SITE.content || {}).promo || {}, N = P.next || {};
export const kstDay = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
export const promoOn = (day = kstDay()) => !!N.from && day >= N.from;   // 끝난 뒤에도 '1월 31일까지'가 맞는 글이라 되돌리지 않음
const swap = (s, list) => (list || []).reduce((a, [x, y]) => a.split(x).join(y), String(s));

// 분양 소식: 혜택 글(promo.news) 한 편만, 손님에게 보낼 때만 바꿈 — 저장된 글 · 직원 편집 화면은 그대로
export function promoNews(n, day) {
  if (!n || !P.news || n.slug !== P.news || !promoOn(day)) return n;
  const o = Object.assign({}, n);
  ['title', 'lead', 'body'].forEach(k => { if (typeof o[k] === 'string') o[k] = swap(o[k], N.swap); });
  return o;
}

// 첫 화면 · 단지 화면의 링크 미리보기 설명 (카톡 등). 혜택이 끝나면 그 문장만 뺌
export function promoHtml(h, day = kstDay()) {
  if (!promoOn(day) || !N.og) return h;
  return h.split(N.og[0]).join(day > N.until ? '' : N.og[1]);
}
