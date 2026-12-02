# 소상공인 대출 이자 계산기 (`boss-loan`)

소상공인·자영업자를 위한 **정책자금·사업자대출 원리금 상환 계산기**입니다.
원금·금리·기간·거치기간·상환방식을 입력하면 월 납입액, 총이자, 중도상환수수료, 상환 안전도(월 순수익 대비)를 계산합니다.
외부 프레임워크 없이 순수 HTML5 / CSS3 / Vanilla JS로 구현되어 Cloudflare Pages에 그대로 배포할 수 있습니다.

## 파일 구조

```text
boss-loan/
├── index.html          # 계산기 UI, 실전 가이드, FAQ(JSON-LD), SEO/OG
├── about.html          # 서비스 소개 (계산 근거·운영 정보)
├── privacy.html        # 개인정보처리방침 (AdSense 쿠키 고지 포함)
├── terms.html          # 이용약관·면책
├── contact.html        # 문의
├── css/
│   ├── style.css       # 디자인 토큰, 반응형(900px·560px)
│   └── doc.css         # 정보 페이지용 스타일
├── js/
│   ├── calculator.js   # DOM 비의존 상환 계산 엔진 (UMD, Node 테스트 가능)
│   └── app.js          # UI 컨트롤러, localStorage, CSV 저장
├── robots.txt
└── sitemap.xml
```

## 계산 방식

- **원리금균등**: `월 납입액 = P·r·(1+r)^n / ((1+r)^n − 1)` — 거치 후 n개월
- **원금균등**: `원금/n + 잔액·r` — 매달 원금이 일정
- **만기일시**: 매달 이자만, 만기에 원금 전액
- **거치기간**: 이자만 납부, 거치 종료 후 원금 상환 시작
- **중도상환수수료**: `상환금액 × 수수료율 × 잔여기간 ÷ 전체기간` (월 단위 근사)
- **상환 안전도**: `월 납입액 ÷ 월 순수익 × 100` → 30% 이하 안전 / 30~50% 주의 / 50% 초과 위험

계산 엔진은 DOM에 의존하지 않으므로 Node에서 바로 검증할 수 있습니다.

```bash
node -e "const c=require('./js/calculator.js');console.log(c.calculate({principal:50000000,annualRate:5,months:60,graceMonths:0,method:'equal'}).firstPayment)"
```

## 확인된 계산 예시 (5,000만 원 · 연 5% · 60개월)

| 상환 방식 | 첫 달 납입액 | 총이자 |
|---|---|---|
| 원리금균등 | 943,562원 | 6,613,695원 |
| 원금균등 | 1,041,666원 | 6,354,169원 |
| 만기일시 | 208,333원 | 12,499,980원 |
| 원리금균등 + 12개월 거치 | 거치 208,333원 → 상환 1,151,465원 | 7,770,302원 |

## 내부 링크

- 1호기 `boss-margin` — https://boss-margin.pages.dev/
- 2호기 `alba-cost` — https://alba-cost.pages.dev/
- 3호기 `boss-loan` — https://boss-loan.pages.dev/ (도메인 연결 후 `loan.bossmargin.kr`)

## 배포

Cloudflare Pages에 GitHub 저장소를 연결하면 빌드 없이 정적 파일로 배포됩니다.
도메인 연결 시 `index.html`의 canonical, `sitemap.xml`, `robots.txt`의 주소를 새 도메인으로 바꿔야 합니다.
