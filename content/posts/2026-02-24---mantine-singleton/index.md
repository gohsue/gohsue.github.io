---
title: mantine-core 버전과 앱 쉘의 singleton 충돌
date: "2026-02-24"
template: "post"
draft: false
slug: "/posts/mantine-singleton-conflict"
category: "디자인시스템 마이그레이션"
tags:
  - "mantine"
  - "Module Federation"
  - "pnpm"
description: "v6를 쓰는 앱에서만 COLORS를 못 찾는 에러가 났다. 범인은 module federation의 singleton 선언이었다"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서, 20개가 넘는 앱을 한꺼번에 옮겨야 했다.
> v6와 v8을 한동안 공존시키는 방식을 택했는데, 그 공존이 문제를 만들기도 했다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.
>
> 이 글은 그 과정에서 만난 module federation singleton 문제 하나의 기록이다.

가지각색

최초 세팅은 A 앱의 manager

이번엔 B 앱

앱 쉘이 있는 곳에서 설치하니까 자꾸 COLOR 못찾는 에러가 발생했다.

```text
Uncaught TypeError: _mantine_core__WEBPACK_IMPORTED_MODULE_4__.MANTINE_COLORS is not iterable
    at eval (index.esm.js:11:442)
    at ./node_modules/.pnpm/@acme+ds-icon@4.1.0_.../node_modules/@acme/ds-icon/dist/index.esm.js
    at options.factory (webpack.js:1234:31)
    at __webpack_require__ (webpack.js:153:33)
    at eval (index.esm.js:8:75)
    at ./node_modules/.pnpm/@acme+ds-accordion@4.0.1_.../node_modules/@acme/ds-accordion/dist/index.esm.js
    …
```

`ds-icon` 은 mantine-core v6에 있는 COLORS를 활용하는데, 그걸 못찾는다고 한다.

COLORS 가 존재하지 않는 곳은 v8이다.

왜? 애초에 의존하고 있는 곳이 다 v6인데 갑자기 v8을 왜 보냔말이다.

## 틀린그림찾기

되던 곳(A)과 안되던 곳(B)의 차이는? **앱 쉘 유무**다.

아무튼간 디깅은 틀린그림찾기다.

호스트의 앱쉘 세팅에서 mantine/core와 mantine/hooks를 싱글톤으로 받아오는게 문제였다.

```diff
  const appShellFederationConfig = {
    name: `host-${packageName}`,
    filename: "static/chunks/appShell.remoteEntry.js",
    remotes: {
      appShell: `appShell@${process.env.NEXT_PUBLIC_CDN_URL}/shared-components/app-shell/...`,
    },
    shared: {
      react: { singleton: true, requiredVersion: "^18.2.0" },
      "react-dom": { singleton: true, requiredVersion: "^18.2.0" },
      "@emotion/react": { singleton: true },
      "@acme/ds-react": { singleton: true },
-     "@mantine/core": { singleton: true },
-     "@mantine/hooks": { singleton: true },
    },
  };
```

이렇게 싱글톤으로 선언하게 되면, import 경로가 바라보는 모든 mantine/core와 mantine/hooks는
한 버전만 보게 된다. requiredVersion도 없기 때문에 가장 높은 버전, 즉 v8을 바라보는 것이다.

그래서 제거했다.

## 제거해도 되는 이유

제거해도 문제가 없다. 왜냐하면, 기본적으로 앱쉘에서 사용하고 있는 ds-react 가 싱글톤이기 때문이다.

ds-react가 싱글톤이면, 여기서 사용하는 모든 패키지들은 mantine-core v6를 볼 것이다.

자연스럽게 v6를 보는 것이다.

신규 ds는 dependency로 core v8를 자체적으로 가지고 있기때문에 앱쉘과의 의존성은 격리된다.

| 패키지               | `@mantine/core` 선언          | resolve 경로                                                         |
| -------------------- | ----------------------------- | -------------------------------------------------------------------- |
| `ds-react` (v6)      | **peer** → root의 v6 사용     | `node_modules/@mantine/core` (v6)                                    |
| `ds-react-next` (v8) | **dependency** → 자체 v8 포함 | `node_modules/.pnpm/…ds-react-next…/node_modules/@mantine/core` (v8) |

`ds-react`가 singleton이니까 host ↔ 앱쉘 간에 `ds-react`는 하나로 공유되고,
그 `ds-react`의 peer인 `@mantine/core@v6`도 자연스럽게 같은 걸 쓴다.

`ds-react-next`는 dependency로 v8을 자체적으로 들고 있으니 pnpm이 알아서 격리해준다.

`ds-react` **singleton이 사실상 v6 mantine을 간접적으로 보장**하고 있는 셈이라,
`@mantine/core` singleton 없어도 된다.

다만!! hooks는 살짝 다르다.

앱쉘 에서 직접적으로 쓰고 있기 때문에..

앱쉘 패키지 안에서만 654곳. 헤더, 검색바, 모달 할 것 없이 `useDisclosure`, `useMediaQuery`.

너무 많이 쓰는디?

어차피 유틸성 훅이고, 번들사이즈가 커져봤자 미미할것이며 컨텍스트를 공유해야할 필요도
없어보여서 인스턴스 중복 안고 가기로 했다.
