// 대라수(rental-home) 게스트 화면 설정
// 구글 Apps Script 웹앱 URL — 아이파크 · 기존 대라수 시트로 자료가 가지 않도록 비워 둠 (필요하면 대라수용 새 시트로)
window.CC_SYNC_URL = '';

// 로봇 확인(Cloudflare Turnstile) 사이트 키. 아이파크 위젯과 나눔 — 배포(R5) 때 rental-home 위젯을 새로 만들어 진짜 키를 넣는다
// 그 전에는 Cloudflare 시험용 키(항상 통과)
window.HWIP_TS_KEY = '0x4AAAAAAGC-i_g1Eh_tFw6l';

// 구글 애즈 측정 (measure.js) — 목표 › 전환 › '첨단대라수_관심등록_신청완료' › 태그 직접 설치에 나오는 값. 비밀값 아님. 비우면 꺼짐
window.GADS_ID = 'AW-11401862962';      // 전환 ID
window.GADS_LABEL = 'hKZ7CMTP0MsdELK-6rwq';   // 전환 라벨 (첨단대라수_관심등록_신청완료, 2026-12-14)
