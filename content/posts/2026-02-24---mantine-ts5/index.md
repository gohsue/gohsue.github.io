---
title: 라이브러리가 TS 5 문법을 쓸 때 pnpm patch로 버티기
date: "2026-02-24"
template: "post"
draft: false
slug: "/posts/pnpm-patch-const-type-parameter"
category: "디자인시스템 마이그레이션"
tags:
  - "mantine"
  - "TypeScript"
  - "pnpm"
description: "런타임은 멀쩡한데 빌드만 터졌다. 라이브러리가 const 타입 파라미터를 쓰는데 우리는 TS 4였다"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서 만난 문제 중 하나다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.

런타임엔 문제없지만, build 시 에러가 발생한다.

```text
node_modules/.pnpm/@mantine+core@8.3.15_.../node_modules/@mantine/core/lib/components/Modal/use-modals-stack.d.ts(13,40):
error TS1139: Type parameter declaration expected.
```

mantine-core v8은 ts5로 이루어져있는데, 우리 패키지는 ts4를 쓰고 있어서 생기는 문제다.

```typescript
export declare function useModalsStack<const T extends string>(
  modals: T[],
): ModalStackReturnType<T>;
```

제네릭 타입을 명시할 때, `T extends string` 를 `const T extends string` 로 사용하고 있는데,
이는 ts5 문법이다.

## const 제네릭이 뭔데

제네릭에 `const` 를 붙이면 리터럴 타입으로 추론된다.

```typescript
// const 없이
function useModalsStack<T extends string>(modals: T[]): void;

useModalsStack(["login", "signup"]);
// T = string  →  넓은 타입으로 추론

// const 있으면
function useModalsStack<const T extends string>(modals: T[]): void;

useModalsStack(["login", "signup"]);
// T = "login" | "signup"  →  리터럴 유니온으로 추론
```

이 차이가 쓰는 쪽에서는 이렇게 나타난다.

```typescript
const stack = useModalsStack(["login", "signup"]);

// const 없으면: state는 Record<string, boolean>
stack.state.아무문자열; // ✅ 에러 안 남 (의미 없음)

// const 있으면: state는 Record<"login" | "signup", boolean>
stack.state.login; // ✅
stack.state.signup; // ✅
stack.state.typo; // ❌ 컴파일 에러 — 오타 잡아줌
```

### `const`가 없던 시절에는

`as const` 를 호출부에서 직접 써야 함

```typescript
useModalsStack(["login", "signup"] as const);
```

`const` type parameter는 이 부담을 **라이브러리 쪽에서 흡수**해서
사용자가 `as const` 를 안 써도 되게 해주는 문법이다.

## pnpm patch 로 버티기

우리 쪽에서 ts를 쓴다고 mantine/core 내부를 직접 수정할 수도 없는 상황이기에,
`pnpm patch` 를 사용해서 node_modules 내 타입 선언을 패치했다.

```diff
diff --git a/lib/components/Modal/use-modals-stack.d.ts b/lib/components/Modal/use-modals-stack.d.ts
--- a/lib/components/Modal/use-modals-stack.d.ts
+++ b/lib/components/Modal/use-modals-stack.d.ts
@@ -10,6 +10,6 @@ interface ModalStackReturnType<T extends string> {
         stackId: T;
     };
 }
-export declare function useModalsStack<const T extends string>(modals: T[]): ModalStackReturnType<T>;
+export declare function useModalsStack<T extends string>(modals: T[]): ModalStackReturnType<T>;
 export declare const useDrawersStack: typeof useModalsStack;
 export {};
```

package.json에서 붙여주면 끝.

```json
{
  "pnpm": {
    "patchedDependencies": {
      "@mantine/core@8.3.15": "patches/@mantine__core@8.3.15.patch"
    }
  }
}
```

### 순서

1. `pnpm patch @mantine/core@8.3.15` → 임시 디렉터리에 소스 복사
2. 해당 디렉터리에서 파일 수정 (예: `const` 제거)
3. `pnpm patch-commit <임시디렉터리>` → `patches/@mantine__core@8.3.15.patch` 생성 +
   `package.json` 에 `patchedDependencies` 자동 등록
