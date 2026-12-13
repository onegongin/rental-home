// 구글 애즈 측정 (2026-12-13 대표 A안) — 손님 화면에만. 번호는 config.js 의 GADS_ID · GADS_LABEL (비어 있으면 아무것도 안 함)
//   신청이 서버에 접수된 뒤에만 window.gadsLead(등록번호) → '신청완료' 전환 1건. 이름 · 전화번호는 보내지 않음
//   직원 화면(staff/)에는 넣지 말 것. 진짜 주소(rental-home.kr)에서만 켜짐 — 로컬 · 미리보기 신청이 광고 숫자에 섞이지 않게
(function () {
  var id = String(window.GADS_ID || '').trim(), label = String(window.GADS_LABEL || '').trim();
  var on = /^AW-\d+$/.test(id) && /^(www\.)?rental-home\.kr$/.test(location.hostname);
  window.gadsLead = function (no) {
    try { if (on && label) window.gtag('event', 'conversion', { send_to: id + '/' + label, transaction_id: String(no || '') }); } catch (e) { /* 측정이 안 돼도 신청은 그대로 */ }
  };
  if (!on) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, { allow_enhanced_conversions: false });   // 연락처를 보내는 '향상된 전환' 끔
  var s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(s);
})();
