/**
 * 제휴(CPA·CPS) 슬롯 설정 — 웹 버전(build/web-yearend-calc) 전용
 * 앱인토스 미니앱(build/apps-in-toss-yearend-calc)에는 이 파일이 들어가지 않습니다. (앱인토스 정책상 제휴 링크 금지)
 *
 * ── 3분 교체 방법 (제휴 플랫폼 가입·심의·링크 발급이 끝난 뒤) ──────────────────
 *   1) 제휴 플랫폼에서 캠페인 링크(https://...)를 발급받는다.
 *   2) 아래 SLOTS 에서 해당 슬롯의 url 을 발급 링크로 바꾸고 enabled: true 로 바꾼다.
 *   3) 배포한다. (index.html 의 DISCLOSURE 고지 문구는 그대로 둔다 — 지우거나 약화 금지)
 *
 * ── 지켜야 할 것 ────────────────────────────────────────────────────────────
 *   · url 은 반드시 https:// 로 시작하는 실제 발급 링크. .invalid 자리표시 주소는 링크로 렌더되지 않는다.
 *   · 고지 배너(이 영역의 제휴 링크를 통해 구매·신청 시 운영자가 수수료를 지급받습니다)는 제휴 슬롯 바로 위에 항상 표시된다.
 *   · 링크에는 rel="nofollow sponsored noopener" 가 자동으로 붙는다(app.js).
 *   · 특정 상품의 수익률·환급액을 보장하는 문구, "최대 환급" 같은 과장 표현은 쓰지 않는다.
 *   · 슬롯을 하나도 켜지 않을 때: SHOW_PLACEHOLDERS_WHEN_DISABLED = false 로 두면 제휴 영역·고지 배너가 통째로 숨는다.
 */
window.AFFILIATE_SLOTS = {
  // true  = 켜진 슬롯이 없을 때 '준비 중' 자리표시 카드를 보여 준다 (레이아웃 미리보기용)
  // false = 켜진 슬롯이 없으면 제휴 영역과 고지 배너를 숨긴다 (실서비스 공개 시 권장)
  SHOW_PLACEHOLDERS_WHEN_DISABLED: true,

  // 제휴 슬롯 영역 바로 위 필수 고지 문구 (표시광고법·공정위 추천보증 심사지침)
  DISCLOSURE: "이 영역의 제휴 링크를 통해 상품을 구매하거나 서비스를 신청하면, 이 사이트 운영자는 해당 사업자로부터 수수료를 지급받습니다.",

  SLOTS: [
    {
      id: "insurance",
      category: "보험·보장 비교",
      // 예: 애드데이 심의 캠페인 — 플랫폼 심의가 끝난 캠페인만 켠다
      title: "내 보험 보장, 한 번에 비교해 보기",
      description: "실손·암·뇌·심장 등 보장 비교 제휴 캠페인 자리입니다. (예: 애드데이 심의 캠페인)",
      cta: "보장 비교 보기",
      enabled: false,
      url: "https://REPLACE_WITH_CAMPAIGN_LINK.invalid/insurance",
    },
    {
      id: "card-pension",
      category: "카드·연금·금융",
      // 예: 링크프라이스 — 카드·연금계좌 관련 제휴 캠페인
      title: "연말정산에 맞는 카드·연금 혜택 확인",
      description: "신용카드·연금계좌 관련 제휴 캠페인 자리입니다. (예: 링크프라이스)",
      cta: "혜택 확인하기",
      enabled: false,
      url: "https://REPLACE_WITH_CAMPAIGN_LINK.invalid/card-pension",
    },
    {
      id: "hometown-gift",
      category: "고향사랑기부제 답례품 · 생활 제휴",
      // 예: 위기브 · 쿠팡파트너스 — 지자체 답례품·생활용품 제휴
      title: "고향사랑기부제 답례품 둘러보기",
      description: "지자체 답례품·생활용품 제휴 캠페인 자리입니다. (예: 위기브·쿠팡파트너스)",
      cta: "답례품 보기",
      enabled: false,
      url: "https://REPLACE_WITH_CAMPAIGN_LINK.invalid/hometown-gift",
    },
  ],
};
