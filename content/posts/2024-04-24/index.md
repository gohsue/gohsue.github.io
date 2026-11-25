---
title: 정적 파일에는 process.env가 없을 줄 알았다
date: "2024-04-24"
template: "post"
draft: false
slug: "/posts/static-export-process-env"
category: "트러블슈팅"
tags:
  - "Next.js"
  - "Static Exports"
  - "환경변수"
description: "Static Exports로 배포한 페이지에서 소셜 로그인이 계속 운영 환경변수를 바라봤다. 빌드 시점에 process.env.NODE_ENV가 production으로 박제돼 있었기 때문이다"
socialImage: "media/build-time-env.png"
---

## 배경

소셜 로그인을 직접 구현하지 않고
**module federation으로 구성되어 있는 GNB 영역의 로그인 모달을 사용**하는
기적의 방법을 생각해냈다.

이 GNB 영역은 헤더와 로그인 모달 같은 공통 UI를 런타임에 내려주는 별도 번들이다.
여러 서비스가 같은 것을 가져다 쓰기 때문에, 로그인 모달도 이미 거기에 들어 있었다.
아래에서는 줄여서 **앱쉘**이라고 부른다.

새로 만든 로그인 페이지에서 소셜 로그인 버튼을 누르면, 이미 다른 서비스에서 쓰고 있던
앱쉘의 로그인 모달이 그대로 뜨도록 붙였다.

## 환경

### 로그인/회원가입 프로젝트

#### 배포 방식

- Next.js + Static Exports
- S3 업로드

## 문제

_앱쉘 쓰면 되겠지~_ 라는 마음으로 공유 패키지 깔고 룰루랄라 개발 서버에 배포 했으나,
**개발 환경에서 소셜 로그인 기능이 작동하지 않았다.**

왜냐하면, 환경변수가 운영 환경변수인 `PRODUCTION_ENV`를 바라봤기 때문이다.

## 해결방법

결론부터 말하자면, `window.env`**를 사용하면 된다.**

기존에 revert 되어있던 `getEnv()` 함수를 부활시켜서 해결했다.

```typescript
// 기존 코드
function helper() {
  const env = process.env.NODE_ENV;

  if (!env) {
    console.error("app-shell env is not defined");

    return PRODUCTION_ENV;
  }

  if (env === "localhost") {
    return LOCALHOST_ENV;
  }

  if (env === "production") {
    return PRODUCTION_ENV;
  }

  return DEVELOPMENT_ENV;
}

// 변경 코드
function getEnv() {
  if (typeof window !== "undefined") {
    return window.env;
  }

  if (global?.env) {
    return global?.env;
  }

  return process.env.NODE_ENV;
}

function helper() {
  const env = getEnv();

  if (!env) {
    console.error("app-shell env is not defined");

    return PRODUCTION_ENV;
  }

  if (env === "localhost") {
    return LOCALHOST_ENV;
  }

  if (env === "production") {
    return PRODUCTION_ENV;
  }

  return DEVELOPMENT_ENV;
}
```

```jsx
// _document.tsx
<Html lang={currentLocale}>
      <script
        dangerouslySetInnerHTML={{
          __html: `window.env="${process.env.NEXT_PUBLIC_ENV}"`,
        }}
        /// ...
```

## 왜 디깅이 오래 걸렸을까?

분명 디깅할 때는 window.env 를 세팅해도 동작하지 않았다.

> _**왜 getEnv() 는 동작하고, 내가 작성했던 코드는 동작하지 않았을까?**_

```typescript
// 직접 작성했던 코드
export function helper(env?: string): { [k: string]: string } {
  if (env === undefined) {
    console.error("app-shell env is not defined");

    if (typeof window !== undefined && window.env !== undefined) {
      // 추가한 부분
      return helper(window.env);
    }

    return PRODUCTION_ENV;
  }

  if (env === "localhost") {
    return LOCALHOST_ENV;
  }

  if (env === "production") {
    return PRODUCTION_ENV;
  }

  if (env === "development") {
    return DEVELOPMENT_ENV;
  }

  return PRODUCTION_ENV;
}

const env = process.env.NODE_ENV;
const ENV = helper(env);
```

둘의 차이점은 **반환 분기 순서**다.

| 순서 | **getEnv()**           | **직접 작성한 코드**   |
| ---- | ---------------------- | ---------------------- |
| 1    | `window.env`           | `process.env.NODE_ENV` |
| 2    | `global.env`           | `window.env`           |
| 3    | `process.env.NODE_ENV` | —                      |

(버전 관리를 하고 있지만) 앱쉘을 사용하고 있는 다른 프로젝트에 영향이 가지 않도록 하기 위해서
`process.env.NODE_ENV`**가 존재하지 않을 때** `window.env`**를 확인하도록 처리했다.**

### 왜 `process.env.NODE_ENV` 존재하지 않을 때로 처리했나?

- process.env는 Node.js에서 사용하는 값. 즉 서버가 있어야 실행되기 때문
  - 정적 파일은 서버가 존재하지 않으므로 undefined 일거라고 생각
- 또한, 클라이언트에서는 process.env에 접근할 수 없기 때문
- `process.env.NODE_ENV === undefined` 일 때도 `PRODUCTION_ENV` 를 리턴하기 때문

### 빌드 시점에는 process.env.NODE_ENV 는 'production'으로 잡힌다.

→ undefined 일 때로 처리하면 조건이 false 이기 때문에 해당 루트를 타지 않는다.

![빌드 시점에 process.env.NODE_ENV 가 production 으로 평가되는 모습](media/build-time-env.png)

**런타임 시점**에는 이미 process.env.NODE_ENV는 **production으로 평가된 상태**이기 때문에,
window.env에 접근할 수 없었다.

## 정리

- 정적 파일 빌드 당시에는 서버가 있으므로 `process.env.NODE_ENV가 production` 으로 존재
- 정적 파일에는 서버가 없으므로 `process.env.NODE_ENV`가 존재하지 않음

## 추후 작업

- 공유 패키지에 social login provider 분리
- process.NODE_ENV 가 아닌 다른 방식으로 환경변수 관리

## 참고

- [공식문서](https://nextjs.org/docs/pages/building-your-application/configuring/environment-variables#environment-variable-load-order)
