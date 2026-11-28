---
title: AI Agent 에게 디자인시스템 마이그레이션 맡기기
date: "2026-04-15"
template: "post"
draft: false
slug: "/posts/agent-driven-migration"
category: "디자인시스템 마이그레이션"
tags:
  - "AI"
  - "codemod"
  - "mantine"
description: "세팅을 스크립트로, 고치는 루프를 에이전트로, 레포 여러 개를 서브에이전트로. 두 달에 걸쳐 사람이 하던 일을 하나씩 떼어낸 기록"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서, 20개가 넘는 앱을 한꺼번에 옮겨야 했다.
> 손으로 할 수 있는 규모가 아니라 코드모드를 만들고 에이전트에게 반복을 맡겼다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.
>
> 이 글은 그 "맡기는 과정"을 두 달에 걸쳐 어떻게 넓혀갔는지의 기록이다.

난 클로드가 있어 행복하다

## 1단계. 세팅

레포마다 똑같은 걸 반복 중. 패키지 설치, CSS import 추가, ThemeProvider 감싸기,
pnpm patch 적용, 빌드 확인.

`ds-codemod init` 을 누르면 기본적인 세팅이 되도록 처리하고 싶다.
원하는 동작을 그대로 적어서 넘김.

> 모노레포와 폴리레포 구분해서 할 수 있어야 해. 질문을 받고, 어느 레포에 할 것인지 물어봤으면 좋겠어.
> 그런 다음 해당 패키지에 `_app.tsx` 를 찾아 CSS import 를 추가하고,
> v6 ThemeProvider 가 있는 경로를 찾아 그 위로 동일하게 감싸주면 돼.
> build 를 하면 터질 거거든. mantine core 는 ts5 를 쓰는데 우리 패키지는 ts4 라서.
> 따라서 root package.json 에 pnpm patches 를 추가해줘야 해.

나온 건 7단계 인터랙티브 스크립트.

| Step | 동작                                                                                      |
| ---- | ----------------------------------------------------------------------------------------- |
| 1    | Polyrepo/Monorepo 선택, 모노레포 시 패키지명·경로 입력                                    |
| 2    | 디자인시스템 패키지 + codemod 설치 (`--filter` 지원)                                      |
| 3    | `_app.tsx` 찾아서 CSS import 위치에 스타일 추가                                           |
| 4    | `ThemeProvider` 사용 파일을 찾아 새 Provider 로 감싸기 (`cdnLink` 자동 추출)              |
| 5    | `@mantine/core` 의 `<const T>` 패턴 스캔 → patch 생성 → `patchedDependencies` 등록 → 설치 |
| 6    | `ds-codemod.config.yaml` 생성                                                             |
| 7    | 빌드 확인 (선택)                                                                          |

5번이 마음에 듦. 내가 알려준 건 `use-modals-stack.d.ts` 하나였는데
`@mantine/core` 의 **모든 `.d.ts` 에서 `<const ` 패턴을 찾아 일괄 패치**하게 짜여있었다.

(이 패치가 왜 필요한지는
[라이브러리가 TS 5 문법을 쓸 때 pnpm patch로 버티기](/posts/pnpm-patch-const-type-parameter) 참고)

## 2단계. 고치는 루프

세팅이 끝나도 빌드는 터진다. codemod 가 놓친 패턴이 남아있으니까.

처음엔 터지는 걸 하나씩 손으로 고쳤는데, 이러면 **다음 레포에서 똑같이 터짐.**
수동 수정은 그 레포에서 끝나고 codemod 엔 아무것도 안 남는다.

그래서 방향을 바꿈.

> 지금 너가 수정하는 일부는 codemod 실행해도 반영이 안된 코드야.
> 반영이 필요한 항목들을 md 파일로 정리하고, 나중에 한번에 수정하자.

고치지 말고 **분류**하라고 시킨 것. 42개 에러가 11가지 패턴으로 묶여 나왔다.

| #   | 패턴                                | 개수 | codemod 개선 가능?                |
| --- | ----------------------------------- | ---- | --------------------------------- |
| 1   | `import { type X }` → `import type` | 3    | O — `importsNotUsedAsValues` 감지 |
| 2   | v6 타입 + v8 컴포넌트 혼용          | 3    | O — type import 도 같이 이동      |
| 3   | styles selector 이름 변경           | 5+   | O — selector 매핑 테이블          |
| 4   | `Select onChange` null 시그니처     | 10+  | O — 콜백 타입 변환                |
| 5   | `theme.colors` → CSS 변수           | 4    | △ — 패턴 다양                     |
| 6   | 제거/변경된 prop                    | 5    | O — prop 매핑                     |
| 7   | 중복 attribute                      | 6    | O — 기존 prop 제거 로직           |
| 8   | Accordion value 타입                | 2    | O                                 |
| 9   | Emotion 타입 충돌                   | 2    | △                                 |
| 10  | `Anchor weight` → `fw`              | 2    | O                                 |
| 11  | `Text size` 숫자 → `fz`             | 1    | O                                 |

11개 중 9개가 codemod 로 흡수 가능. 손으로 고쳤으면 그냥 사라졌을 정보다.

같은 방식으로 ThemeProvider 유틸리티도 훑음.

| import                   | v8 존재        | 마이그레이션            | 파일 수 |
| ------------------------ | -------------- | ----------------------- | ------- |
| `desktopFirstMediaQuery` | ✅             | import 경로만 변경      | 93      |
| `COLOR_PALETTE`          | ✅             | import 경로만 변경      | 78      |
| `VisuallyHidden`         | ✅             | 별도 컴포넌트 transform | 17      |
| `useTheme`               | ✅             | import 경로만 변경      | 6       |
| `createEmotionCache`     | ❌ v8에 없음   | 수동 수정               | 1       |
| `Sx` (type)              | ❌ v8에서 제거 | 수동 수정               | 1       |

171건이 **import 경로만 바꾸면 되는 것**.
codemod 의 ThemeProvider transform 이 v6 위에 v8 을 감싸는 전략을 쓰면서
유틸리티 import 는 안 옮기고 있던 게 원인.

## 3단계. 레포를 병렬로

한 레포에서 루프가 돌기 시작하니 남은 건 반복. 레포가 20개가 넘는다.

마이그레이션을 시작해볼까. 아예 절차 전체를 글로 적어서 넘김.

> 최신 develop 으로 돌아와서 (커밋이 있다면 stash 하고), `migration/ds-next` 브랜치를 만들고,
> frozen-lockfile 설치하고 빌드 한번 때려주고, 디자인시스템과 codemod 최신 버전 설치하고,
> init 으로 환경 구축하고, component 는 codemod all 로 싹 돌려.
> 그 다음 빌드했을 때 터지는지 확인해.
> 터지는 것들 다 패키지별로 문서 작성해. 어떤 버그가 발생했고, 어떻게 수정해야 하는지.
> 그렇게 한 플로우 전부 돌았으면 내가 검토할 때까지 대기해.
>
> 과정에서 분명히 MFE나 TS 버전 충돌 문제도 발생할 거야. 이 부분도 꼭 고려해.

**"내가 검토할 때까지 대기해."** 이 한 줄이 핵심.
고치는 건 안 맡기고, 찾고 정리하는 것까지만 맡긴다.

그리고 레포 두 개를 동시에 돌림.

```text
둘 다 로컬에 있다. 병렬로 진행할게.
두 레포를 병렬로 서브에이전트에 맡길게.

Running 2 agents…
  ├─ A 레포 마이그레이션 · 14 tool uses · 29.8k tokens
  │    └─ Bash: Get package names from package.json
  └─ B 레포 마이그레이션 · 6 tool uses · 27.1k tokens
       └─ Bash: Install dependencies with frozen lockfile
```

돌아온 건 고쳐진 코드가 아니라 **우선순위가 매겨진 개선 목록**.

| 우선순위 | 항목                                  | 영향 범위          |
| -------- | ------------------------------------- | ------------------ |
| P0       | `fz` → `size`, `fw` 변환              | 76건 (A 레포 전체) |
| P0       | codemod patch 가 v8 감지 못함         | 모든 레포          |
| P1       | `SEMANTIC_BREAKPOINTS` 중복 import    | 양쪽 레포          |
| P1       | `DocumentSSR`: styleCache 선언 누락   | B 레포             |
| P2       | 다른 UI 라이브러리 컴포넌트 오인 방지 | 혼용 레포          |
| P2       | `ellipsis` number → boolean           | A 레포             |

## 정리

두 달 동안 떼어낸 순서

1. **세팅** — 레포마다 반복하던 설치·설정을 `init` 스크립트로
2. **분류** — 빌드 에러를 고치지 말고 패턴으로 묶게 해서 codemod 에 환원
3. **반복** — 레포 단위 절차를 서브에이전트로 병렬 실행

공통점은 **고치라고 안 시켰다는 것**.
찾고, 묶고, 정리해서 가져오게만 했다. 판단이랑 반영은 사람이 한번에.

그래야 고친 내용이 그 레포에서 끝나지 않고 codemod 에 반영하며 개선할 수 있다.
