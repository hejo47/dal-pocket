<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## 달주머니 UI 작업 원칙

- 반복되는 버튼, 입력, 금액·데이터 표시는 기존 공통 컴포넌트를 재사용한다. 새 패턴이면 공통 컴포넌트로 만든 뒤 같은 역할의 화면과 상태에 함께 적용한다.
- 날짜와 월을 고르는 모든 조회·등록 UI는 공통 날짜 선택 컴포넌트를 사용한다. 브라우저 기본 date/month 입력을 별도로 남기지 않는다.
- 수정 후 해당 컴포넌트의 사용처를 확인한다. 푸시 전에는 사용자에게 먼저 확인한다.

- 사용자가 요청한 기능 변경이나 계산 구현 설명을 화면 안내문으로 덧붙이지 않는다. 분석 화면은 금액·항목·상태 중심으로 구성하고, 필요한 상세 내역은 팝오버 등 요청한 위치에 제공한다.

- 일반 버튼·입력·셀렉트·카드·팝오버·모달의 모서리는 `--radius-ui` 공통 값(12px)을 사용한다. 원형 버튼·스위치·진행 막대와 작은 배지는 형태에 맞는 예외를 유지한다.
