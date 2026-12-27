# 연말정산 막차 계산기 — 독립 웹 + 제휴(CPA·CPS) 트랙

검색(SEO) 유입을 받는 **독립 정적 웹사이트** 버전입니다. 앱인토스 미니앱 빌드(`build/apps-in-toss-yearend-calc/`)와는 **완전히 분리**되어 있으며, 앱인토스 정책(광고는 앱인토스 SDK만·제휴 링크 금지)의 영향을 받지 않는 자체 도메인용 패키지입니다.

- 구성: 정적 HTML 1장 + `assets/app.js`(계산·리포트·제휴 슬롯 렌더) + `config/affiliates.js`(제휴 슬롯 설정)
- 계산 로직·문구·`localStorage` 키(`yt2_*`)·디자인은 프로토타입(`mini-apps/yearend-limit-calc/index.html`)과 앱인토스 빌드와 **동일**
- 웹 버전의 「절세 리포트」는 **무료**(광고 잠금 없음 — 앱 버전의 리워드 구조와 무관)
- 외부 요청 0 (CDN·폰트·분석 스크립트 없음) · 개인정보 수집 없음 · 로그인 없음
- 입력값은 방문자 브라우저의 `localStorage`에만 저장 — 서버로 아무것도 보내지 않음

---

## 1. 파일 구성

```
web-yearend-calc/
├── index.html               # 페이지 전체 (SEO 메타·OG·JSON-LD·계산기·리포트·기준표·놓친 돈 더 챙기기·도움 받을 곳·제휴 슬롯·FAQ)
├── config/
│   └── affiliates.js        # ★ 제휴 슬롯 설정 (window.AFFILIATE_SLOTS) — 기본 전부 비활성 + .invalid 자리표시 URL
├── assets/
│   ├── app.js               # 계산 로직 + 절세 리포트 + 제휴 슬롯 렌더 + 복사/공유
│   ├── app-icon.svg         # 파비콘 (짙은 네이비 + 12/30 + 게이지 막대)
│   └── og-image.png         # OG 이미지 1200×600 (SNS·검색 미리보기)
├── manifest.webmanifest   # PWA 매니페스트 (설치 가능 · standalone · 테마 #121A2B)
├── sw.js                    # 서비스 워커 (프리캐시 · 옛 캐시 정리 · 오프라인 폴백)
├── icons/
│   ├── icon-192.png         # PWA 아이콘 192×192
│   ├── icon-512.png         # PWA 아이콘 512×512
│   ├── icon-512-maskable.png # 마스커블 아이콘 512×512 (안전원 80% 안에 내용 배치)
│   └── apple-touch-icon-180.png # iOS 홈 화면 아이콘 180×180
├── robots.txt               # 크롤링 허용 + sitemap 주소 (배포 도메인 기준)
├── sitemap.xml              # 배포 도메인 기준 sitemap
└── README.md                # 이 문서
```

정적 파일만 있으므로 아무 정적 호스팅(회사 홈페이지 하위 경로, GitHub Pages, Cloudflare Pages, Netlify, S3+CloudFront 등)에 폴더째 올리면 됩니다. 빌드 과정 없음.

로컬 미리보기:

```bash
cd build/web-yearend-calc
python3 -m http.server 8080      # → http://localhost:8080/
```

---

## 2. 제휴(CPA·CPS) 슬롯 — 3분 교체 방법

제휴 링크는 **지금 하나도 켜져 있지 않습니다.** `config/affiliates.js` 의 3개 슬롯은 모두 `enabled: false` 이고 `url` 은 `https://REPLACE_WITH_CAMPAIGN_LINK.invalid/...` 자리표시 주소입니다. 이 주소는 `app.js` 가 링크로 렌더하지 않을 뿐 아니라, `SHOW_PLACEHOLDERS_WHEN_DISABLED: false` 라서 **켜진 링크가 0개인 동안에는 제휴 영역·고지 배너·푸터 제휴 안내가 화면에 나오지 않습니다**. 실수로 가짜 주소가 노출될 일이 없습니다.

### 3분 교체 순서

1. 제휴 플랫폼(애드데이 / 링크프라이스 / 쿠팡파트너스 등)에서 캠페인 심의·승인을 받고 **발급 링크(https://…)** 를 복사한다.
2. `config/affiliates.js` 에서 해당 슬롯의 두 줄만 바꾼다.

   ```js
   {
     id: "insurance",
     ...
     enabled: true,                                          // ← false → true
     url: "https://실제발급받은제휴링크",                       // ← 발급 링크로 교체
   },
   ```

   제목·설명·버튼 문구(`title` · `description` · `cta`)도 캠페인에 맞게 바꿀 수 있다.
3. 파일을 저장하고 다시 배포한다. 끝.

### 동작 규칙 (`assets/app.js`)

| 상황 | 화면 |
| --- | --- |
| `enabled: true` + `https://` 실제 링크 | **제휴 카드(링크)** — `target="_blank"` · `rel="nofollow sponsored noopener"` · 배지 「제휴」 · 버튼 문구 |
| `enabled: false` 또는 `.invalid` 자리표시 주소 | `SHOW_PLACEHOLDERS_WHEN_DISABLED: true` 일 때만 클릭 불가 「준비 중」 카드(미리보기용) · 기본값 `false` 에서는 숨김 |
| 켜진 슬롯 0개 + `SHOW_PLACEHOLDERS_WHEN_DISABLED: false` (**현재 기본값**) | 제휴 영역·고지 배너와 푸터의 제휴 안내 문구를 **통째로 숨김** (실서비스 공개 시 권장) |
| 켜진 슬롯 1개 이상 | 켜진 슬롯만 표시 (꺼진 슬롯은 안 보임) |

### 필수 고지 배너 (지우지 말 것)

제휴 슬롯 영역 **바로 위**에 고정된 고지 배너가 있습니다(`#affiliate-disclosure`).

> **이 영역의 제휴 링크를 통해 상품을 구매하거나 서비스를 신청하면, 이 사이트 운영자는 해당 사업자로부터 수수료를 지급받습니다.**

- 문구는 `index.html` 에 하드코딩되어 있고, `config/affiliates.js` 의 `DISCLOSURE` 값이 비어 있지 않으면 그 값으로 덮어씁니다. **문구를 지우거나 약하게 바꾸지 마세요** (표시광고법·공정거래위원회 「추천·보증 등에 관한 표시·광고 심사지침」: 경제적 이해관계 표시).
- 제휴 카드에는 「제휴」 배지와 `rel="sponsored"` 가 자동으로 붙습니다.
- 제휴 링크로 연결되는 페이지에는 운영자가 수수료를 지급받는다는 사실을 단정형으로 한 번 더 표기하는 것을 권장합니다.
- 제휴 수익이 있는 페이지에는 계산 결과와 별개로 **광고/제휴임을 오인시키지 않는 문구**("계산 결과와 무관하게 정리한 정보입니다")를 유지합니다.

### 슬롯 3종 (기본 설정)

| id | 분류 | 예시 플랫폼 | 용도 |
| --- | --- | --- | --- |
| `insurance` | 보험·보장 비교 | 애드데이 심의 캠페인 | 실손·암·뇌·심장 등 보장 비교 제휴 |
| `card-pension` | 카드·연금·금융 | 링크프라이스 | 신용카드·연금계좌 관련 제휴 |
| `hometown-gift` | 고향사랑기부제 답례품 · 생활 제휴 | 쿠팡파트너스 | 지자체 답례품·생활용품 제휴 |

> 플랫폼 이름은 **예시**이며 계약 여부·심의 결과는 별도 확인이 필요합니다. 금융상품(연금저축·IRP 등) 광고·중개는 인허가·금융소비자보호법 규제 대상일 수 있으므로, 해당 캠페인은 **플랫폼 심의와 별도로 자격·표시 요건을 먼저 확인**한 뒤 켜세요.

---

## 3. 배포 도메인 · OG (설정 완료)

- **배포 주소: `https://muncheol1017.github.io/year-calc/`** (GitHub Pages · 공개 저장소 `MUNCHEOL1017/year-calc`, `main` 브랜치 `/` 루트)
- 아래 5곳과 `robots.txt` 의 `Sitemap:`, `sitemap.xml` 의 `<loc>` 은 위 주소로 **이미 교체 완료**(2026-12-26):

1. `<link rel="canonical" href="…">`
2. `<meta property="og:url" content="…">`
3. `<meta property="og:image" content="…assets/og-image.png">`
4. `<meta name="twitter:image" content="…">`
5. JSON-LD `WebApplication.url` · `image`

- `assets/og-image.png`(1200×600)는 저장소의 같은 경로(`/year-calc/assets/og-image.png`)에 그대로 올라갑니다.
- 나중에 별도 도메인(예: `taesansolution.co.kr/yearend` 또는 자체 도메인)으로 옮기면 위 주소를 새 주소로 한꺼번에 바꿉니다.
- 배포: `taesan-ai-office` 저장소의 `web-yearend-calc/` 폴더 내용을 `MUNCHEOL1017/year-calc` 저장소 루트에 복사해 push → GitHub Pages 가 `main` / `/` 에서 바로 서빙.

### 넣어 둔 SEO 요소

- `<title>` · `meta description` · `meta keywords` · `robots(index,follow)` · `canonical` · `hreflang` 대신 `lang="ko"`
- Open Graph + Twitter Card (1200×600 이미지, `og:image:width/height/alt`)
- JSON-LD: `WebApplication` + `FAQPage` (화면에 보이는 「자주 묻는 질문」 6문항과 같은 내용 — 구글 FAQ 리치 결과 가이드라인 충족)
- 본문 콘텐츠: H1 + 리드 문단 · **2026년 세액공제·소득공제 기준 표** · FAQ 6문항 — 크롤러가 읽을 텍스트가 HTML에 정적으로 들어 있음
- 모바일 우선 반응형(최대 740px 폭, 680px 이상 2열·제휴 3열), 라이트/다크(`prefers-color-scheme`)
- 시맨틱 태그(`header` · `section` · `h1/h2` · `table` · `details/summary`) + 폼 라벨(`aria-label`)

### 배포 후 할 일

1. 네이버 서치어드바이저 · Google Search Console 에 사이트(또는 `sitemap.xml`) 등록.
2. [리치 결과 테스트](https://search.google.com/test/rich-results) 로 FAQ 구조화 데이터 확인.
3. 카카오톡/텔레그램 등에 링크를 붙여 OG 미리보기(이미지·제목·설명) 확인.
4. 검색 유입 키워드: `연말정산 계산기`, `연말정산 막차`, `연금저축 IRP 세액공제 계산`, `연말정산 미리보기` — 시즌(9~1월)에 맞춰 콘텐츠(FAQ·기준표)를 갱신.

---

## 3-1. PWA (홈 화면에 추가 · 오프라인)

- `manifest.webmanifest`: `name` 연말정산 막차 계산기 / `short_name` 막차계산기 / `start_url`·`scope` `./` / `display` standalone / `theme_color` `#121A2B` / `background_color` `#F6F7F9` / 아이콘 192·512·maskable 512.
- `index.html` head: `<link rel="manifest">`, `apple-touch-icon`, PNG 파비콘 192, `theme-color`(라이트 `#121A2B` · 다크 `#0F172A`), iOS web-app 메타 4종.
- `sw.js`: 프리캐시(`./`, `index.html`, `app.js`, `affiliates.js`, `manifest.webmanifest`, 아이콘, `app-icon.svg`) → `activate`에서 `year-calc-` 옛 캐시 삭제 → 페이지 이동은 네트워크 우선(오프라인이면 캐시된 `index.html`), 정적 자산은 캐시 우선 + 뒤에서 갱신. `assets/app.js` 끝에서 `./sw.js`를 조용히 등록(실패해도 앱은 그대로 동작).
- **정적 파일을 바꿔 배포할 때**: `sw.js`의 `CACHE_VERSION`을 올리면 방문자 캐시가 새로 받아집니다. GitHub Pages `cache-control: max-age=600` 때문에 반영까지 최대 약 10분 걸릴 수 있습니다.
- 로컬 확인: `python3 -m http.server 8080` 후 `http://localhost:8080/` → DevTools Application 탭 Manifest 오류 0·Service Worker 활성 → 네트워크 Offline 후 새로고침.

---

## 4. 앱인토스 버전과의 관계

| | 앱인토스 빌드 (`build/apps-in-toss-yearend-calc/`) | 웹 + 제휴 트랙 (`build/web-yearend-calc/`) |
| --- | --- | --- |
| 대상 | 토스 미니앱 (`intoss://yearend-calc`) | 자체 도메인 정적 웹 |
| 수익 | 앱인토스 리워드·배너 광고 (자연 유입 500명 조건) | 제휴(CPA·CPS) 슬롯 |
| 절세 리포트 | 리워드 광고 시청 후 · 광고 불가 시 무료 | 무료 |
| 외부 링크 | 공공기관 공식 3곳만 | 공공기관·공식 기관 5곳 + 제휴 슬롯(별도 고지) |
| 제휴 링크 | **없음** (앱인토스 정책상 금지) | `config/affiliates.js` 로 제어 |

> 두 버전은 코드·설정·호스팅이 완전히 분리되어 있습니다. 앱인토스 빌드에는 제휴 링크·외부 광고·제휴 배너를 절대 넣지 마세요.

---

## 5. 🧭 내 상황 30초 체크 (100% 브라우저 로컬)

계산 입력 전에 `🧭 내 상황 30초 체크` 카드가 있습니다. 주민등록번호·로그인·서버 저장 없이, 버튼(칩) 선택만으로 내 상황에 맞는 연말정산 우선순위 TOP 3~5개(예상 우선순위·한 줄 이유·국세청/공식 근거)를 바로 보여 줍니다.

- 선택 항목: 연령(3) · 총급여 구간(3) · 주거(3) · 가족(3) · 연금·절세 계좌(3) + 다중 토글(신용카드 위주 소비 / 중소기업 재직(청년 등) / 올해 기부금 있음)
- `계산기에 적용` 버튼: 총급여 구간 → 계산기의 `총급여 구간`(5,500만 이하 = 16.5% / 초과 = 13.2%), 주거 → `주택 보유 여부`(무주택 = 청약 O / 1주택 이상 = 제외)로 연동. 연금 납입액은 실제 금액을 사용자가 입력하도록 자동으로 채우지 않습니다.
- 저장: 선택 상태는 `localStorage`의 `yt2_diag_v1`(선택), `yt2_diag_collapsed`(접기 상태)에만 저장. 외부 전송 0건. `선택 초기화` 버튼으로 삭제.
- 면책·제휴 고지·`config/affiliates.js`(`enabled: false`)는 기존 그대로이며, 체크 결과 하단에 참고용 안내(세무 자문 아님)를 함께 표시합니다.

---

## 5-1. 💳 놓친 돈 더 챙기기 — 카드포인트 현금화 · 숨은·휴면계좌 잔고이전

절세 리포트 카드 바로 아래에 **「놓친 돈 더 챙기기」** 컴팩트 카드(2줄 요약 + 공식 링크 버튼)를 두었습니다. 절세 리포트 화면과 `요약 복사`·`공유하기` 문구에도 같은 내용이 들어갑니다. **광고·제휴가 아니며** 수수료를 받지 않습니다.

- ① **카드포인트 현금화** — 어카운트인포 `내카드 한눈에 → 포인트현금화`(금융결제원, https://www.payinfo.or.kr/), 여신금융협회 `카드포인트 통합조회`(https://www.cardpoint.or.kr/). 포인트 유형(전환 불가 제휴포인트 등)·카드사 정책에 따라 현금화 가능 여부와 최소 금액이 다를 수 있습니다.
- ② **숨은·휴면계좌 해지 및 잔고이전** — 어카운트인포 `내계좌 한눈에`. 만 19세 이상 내국인, 소액 비활동성 계좌(최종 입출금일 또는 만기일부터 1년 초과, 잔고 100만 원 이하) 대상이며, 마이너스통장·세금우대·청약 등 일부 계좌는 제외됩니다. 평일 영업시간 등 이용시간 제한이 있고, 해지 시 연결된 자동이체·카드가 함께 중단·해지될 수 있으며 신청 후 취소할 수 없습니다. (계좌통합관리서비스 이용약관 제2조·제11조, 어카운트인포 이용안내 기준)
- 공식 링크 2곳은 `target="_blank" rel="noopener noreferrer"`, 외부 기관과 무관·로그인/개인정보 미수집 안내를 함께 표시합니다. 실제 조회·입금·해지 신청은 공식 사이트/앱에서 본인이 직접 진행합니다.

---

## 6. 확인 필요 (정직하게 남겨 둔 것)

- 2026년 세법 숫자(혼인세액공제 종료 연도, 자녀세액공제 대상 연령 표기)는 공개 전 국세청 자료로 최종 대조가 필요합니다.
- `robots.txt` · `sitemap.xml` · `canonical` · `og:*` 은 GitHub Pages 배포 주소 `https://muncheol1017.github.io/year-calc/` 로 설정되어 있습니다(2026-12-26). 도메인을 바꾸면 이 주소를 함께 바꿉니다.
- 제휴 플랫폼 가입·심의·계약은 아직 하지 않았습니다(이 패키지는 설정 파일과 UI만 준비한 상태).
