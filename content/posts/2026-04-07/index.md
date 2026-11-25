---
title: ESM-only 패키지를 dynamic import 하면 터진다
date: "2026-04-07"
template: "post"
draft: false
slug: "/posts/esm-only-dynamic-import"
category: "디자인시스템 마이그레이션"
tags:
  - "Next.js"
  - "ESM"
  - "번들링"
description: "Next.js의 dynamic import는 내부적으로 require()를 쓴다. ESM-only 패키지에 의존하는 컴포넌트를 지연 로드하면 런타임에 터지는 이유"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서 만난 문제 중 하나다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.

모달을 지연 로드했더니 런타임에 이런 에러가 났다.

```text
Error: require() of ES Module /workspace/node_modules/.pnpm/query-string@9.1.0/node_modules/query-string/index.js
from /workspace/node_modules/.pnpm/@acme+ds-image-next@1.0.3_query-string@9.1.0_.../node_modules/@acme/ds-image-next/dist/index.cjs
not supported.

Instead change the require of index.js in .../ds-image-next/dist/index.cjs to a dynamic import()
which is available in all CommonJS modules.
```

Next 의 dynamic import는 내부적으로 cjs(`require()`)를 사용하므로,
**ESM-only 를 의존하는 컴포넌트를 지연 로드하면 런타임 에러가 발생**한다.

`query-string` 은 v9 부터 ESM-only 가 됐는데, 그걸 의존하는 컴포넌트가
`next/dynamic` 으로 불리는 순간 `require()` 경로를 타면서 깨지는 것이다.

## 그래서

따라서 모달 등의 **지연 로드 대상의 라이브러리는 `query-string` v9 아래로 사용하거나,
의존성없이 활용할 것을 권장**한다.

- ESM-only 패키지의 하위 버전(CJS 지원) 사용
- 의존성 없이 네이티브 API(`URLSearchParams` 등)로 대체

지연 로드할 컴포넌트를 만들 때는 그 컴포넌트가 끌고 들어오는 의존성이
ESM-only 인지 한 번 보고 가는 편이 좋다.
