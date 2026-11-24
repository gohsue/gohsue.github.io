---
title: 라이브러리 엔트리에 lazy export는 지양하자
date: "2026-04-01"
template: "post"
draft: true
slug: "/posts/avoid-lazy-export-in-library-entry"
category: "ARTICLE"
tags:
  - "React"
  - "Tree-shaking"
  - "번들링"
  - "pnpm"
  - "Troubleshooting"
description: "React.lazy로 export한 컴포넌트가 트리셰이킹되지 않아 소비자 앱까지 끌려간 이야기"
---

## 문제 발단

소비자 앱에 앱 쉘 의존성 최신버전 설치 시, 다음과 같은 에러 발생

```text
Import trace for requested module:
./node_modules/.pnpm/@acme+app-shell@7.32.1_.../node_modules/@acme/app-shell/dist/MissionSubmissionModal-*.mjs
./node_modules/.pnpm/@acme+app-shell@7.32.1_.../node_modules/@acme/app-shell/dist/StickyHeaderSkeleton-*.mjs
./node_modules/.pnpm/@acme+app-shell@7.32.1_.../node_modules/@acme/app-shell/dist/skeleton.mjs

Attempted import error: 'desktopFirstMediaQuery' is not exported from '@acme/ds-react' (imported as 'Kr').
```

### 2가지의 에러 파악

1. MissionSubmissionModal 컴포넌트를 앱 쉘 에서 사용하지 않지만 의존성 모듈에 포함되어있음
   1. 여기서 사용되는 clapButton → ds v4 에는 해당 모듈이 존재하지 않음
2. desktopFirstMediaQuery → ds v4 (legacy) 에는 해당 모듈이 존재하지 않음

## 해결 방법

1. 모달 서브패스 적용 (엔트리에 submission modal이 import 되는것을 방지)
2. desktopFirstMediaQuery 등 v4에서 제거된 미디어 쿼리 re-export

## 왜 MissionSubmissionModal은 계속 포함되었던걸까?

의존성은 다음과 같이 구성되어있다.

1. modals ← MissionSubmissionModal
2. 앱 쉘 ← dependency: `workspace:*` – modals
3. 소비자 앱 ← dependency: `7.x.x` – 앱 쉘

즉, 기대한 바로는 modals 기본 엔트리 파일에 MissionSubmissionModal 이 포함되더라도,
**앱 쉘 이 번들링 될 때 트리셰이킹이 되는 것을 기대한다.**

하지만 트리셰이킹이 되지않고 그대로 consumer 에 전달됐다.

그 이유는 해당 컴포넌트가 **React.lazy로 되어있어 top-level 함수호출**이기 때문이다.
모듈그래프는 사이드이펙트가 있을 것으로 판단하여 유지하기 때문에 번들러가 트리셰이킹을 하지 않는다.

```tsx
import { lazy } from "react";

import type { MissionSubmissionModalProps } from "./types";

export const MissionSubmissionModalLazy = lazy(() =>
  import("./MissionSubmissionModal").then((m) => ({
    default: m.MissionSubmissionModal,
  }))
) as React.LazyExoticComponent<
  React.ComponentType<MissionSubmissionModalProps>
>;

export type { MissionSubmissionModalProps };
```

당장은 앱 쉘에서 사용하고 있는 모달들을 서브 패스로 처리했다.

```tsx
// 앱 쉘

// as-is
import { OnboardingModal, type OnboardingModalProps } from "@acme/modals";

// to-be
import {
  OnboardingModal,
  type OnboardingModalProps,
} from "@acme/modals/OnboardingModal";
```

모달 패키지는 모달별로 엔트리가 모두 분리되어있기 때문에, 이와 같은 방식을 적용하면
**앱 쉘에 불러올 때부터 해당 모달만 불러올 수 있다.**

즉, 기본 엔트리로는 앱 쉘이 번들링될 때 트리셰이킹되지만, 해당 방식을 사용하면
**번들링되기전부터 사용하지 않는 모달은 포함이 되지않게 된다.**

이 방식으로 사용하는 패키지만 의존성을 가져오는 방식으로 체인을 끊어냈다.

## 결론

- 라이브러리에서 React.lazy() export는 지양하자
  - top-level 함수 호출이라 번들러가 tree-shaking할 수 없다
- lazy는 소비자(consumer)에서 처리하고, 라이브러리는 서브패스 엔트리로 분리하자
