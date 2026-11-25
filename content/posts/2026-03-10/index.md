---
title: pnpm peer 의 진실 파헤치기
date: "2026-03-10"
template: "post"
draft: false
slug: "/posts/pnpm-peer-chain"
category: "디자인시스템 마이그레이션"
tags:
  - "pnpm"
  - "mantine"
  - "번들링"
description: "peer dependency가 2단계로 엮이면 중간 패키지를 건너뛰고 최상위 버전을 바라본다. v6와 v8이 공존하는 환경에서 그게 어떻게 터지는지"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서, 20개가 넘는 앱을 한꺼번에 옮겨야 했다.
> 한 번에 갈아엎는 대신 v6와 v8을 공존시키고 코드모드를 돌리는 방식을 택했다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.
>
> 이 글은 그 과정에서 만난 pnpm peer 의존성 문제 하나를 끝까지 판 기록이다.

peer 에 대해 완전 잘못 알고 있었던 사실을 디깅을 통해 깨달았다.

## 증상

너무 익숙한 에러.

```text
Server Error
TypeError: core.createUseExternalEvents is not a function or its return value is not iterable
```

콜스택을 확인해보면, modals 의 peer 의존성이 이상한걸 바라보고 있단걸 알 수 있다.

mantine core 6.0.22 요?

lockfile 을 열어보니 이렇다.

```text
'@acme/ds-textinput-next':      1.0.2(@mantine/core@8.3.16)(@mantine/hooks@8.3.16)...
'@acme/ds-theme-provider-next': 1.0.3(@mantine/core@6.0.22)(@mantine/emotion@8.3.16)...
'@acme/ds-timeline-next':       1.0.2(@mantine/core@8.3.16)(@mantine/hooks@8.3.16)...
'@acme/ds-tooltip-next':        1.0.2(@mantine/core@8.3.16)(@mantine/hooks@8.3.16)...

'@mantine/core':          8.3.16(@mantine/hooks@8.3.16)(@types/react@18.2.7)(react@18.3.1)
'@mantine/modals':        8.3.16(@mantine/core@6.0.22)(@mantine/hooks@6.0.22)(react@18.3.1)
'@mantine/notifications': 8.3.16(@mantine/core@6.0.22)(@mantine/hooks@6.0.22)(react@18.3.1)
```

제정신이 아니다. theme provider 와 emotion 과 modals, notifications 모두 core 6.0.22 를
바라보고 있다.

여기서 6.0.22 는 뭘까?

## 디깅 순서

1. 6.0.22 버전이 어디서 왔는지 확인 → root (manager) 에 깔린 버전
2. 터지기 전 버전에서는 문제 없었는지 확인 → type 1 마이그레이션에선 문제 없었음
   → 이유: modals, notifications 를 추가하지 않았음
   (core v8에서만 사용하는 특정 api를 부르지 않았기 때문)
3. 엔트리 패키지인 ds-react-next 에 dependency로 core를 추가했는데 왜 이걸 안바라보는지 확인
   → peer 기본 기능
4. 해결 방법: mantine 내부에서 core, hooks를 peer 의존하고 있는 친구들은 모두
   dependency core로 peer chain 해제
5. 번들링 사이즈엔 문제가 없나 확인

## 번들 사이즈부터 확인

peer 를 dependency 로 올리면 중복 설치가 생겨 번들이 커지지 않을까?
두 버전의 타볼을 비교해봤다. (npm registry에 unpackedSize 정보가 없어서 타볼 비교)

| 항목                      | v1.1.4    | v1.1.10   | 차이                 |
| ------------------------- | --------- | --------- | -------------------- |
| tarball (gzip)            | 42,738 B  | 43,156 B  | **+418 B (+1.0%)**   |
| unpacked 총합             | 298,377 B | 300,497 B | **+2,120 B (+0.7%)** |
| `index.js` (ESM)          | 6,868 B   | 6,817 B   | **−51 B**            |
| `index.cjs` (CJS)         | 15,238 B  | 15,152 B  | **−86 B**            |
| `mantine-core-styles.css` | 231,651 B | 234,296 B | **+2,645 B (+1.1%)** |
| 파일 수                   | 8         | 8         | 동일                 |

아 생각해보니, 타볼엔 영향이 없다.. 타볼은 node_modules 가 안들어가고 메타정보만 담고있음.
JS 번들은 오히려 소폭 줄었고, 늘어난 2.6KB는 Mantine AppShell 의 `data-mode='static'`
관련 스타일이 추가된 것이었다.

peer 에서 dependency로 간다고 번들사이즈 자체를 늘리지 않는다.

### 그럼 설치 시점에는?

`ds-react-next` 자체가 이미 `@mantine/core: ^8.3.16` 을 dependency로 들고 있고,
하위 패키지들도 동일한 `^8.3.16` 을 선언하고 있으니 pnpm이 **같은 버전으로 resolve해서
하나의 인스턴스를 공유**한다. 중복 설치가 일어나지 않는다.

만약 하위 패키지들이 다른 range를 선언했다면 이야기가 달라진다.

```text
# @mantine/core 최신이 8.4.5 인 상황에서

ds-react-next           → @mantine/core: ^8.3.16  → 8.4.5 ✓
ds-modals-provider-next → @mantine/core: ^8.5.0   → 만족하는 버전 없음

node_modules/
  .pnpm/
    @mantine+core@8.4.5/   ← ds-react-next 가 사용
    @mantine+core@8.5.2/   ← ds-modals-provider-next 가 사용
```

이렇게 **두 카피가 깔리고**, 런타임에 React context 불일치 같은 문제가 생길 수 있다.
Mantine은 내부적으로 context를 쓰니까 core가 두 개면 provider-consumer 연결이 끊어진다.

결국 핵심은 `ds-react-next` 가 선언한 mantine 버전 range 안에 하위 패키지들의 range가
들어와야 한다는 건데, 현재 전부 `^8.3.16` 으로 동일하니 당분간은 괜찮다.

아무튼 당장 문제 없다 해산.

## 그래서 peer chain 이 뭐길래 core가 v6을 바라봤나

peer 의 뜻은 다음과 같다.

> 나는 이걸 직접 안 가져올 테니, 나를 설치하는 쪽에서 제공해줘

```text
manager
  ├─ @mantine/core@6.0.22 (dependency)        ← Mantine v6
  └─ ds-react-next
       ├─ @mantine/core@^8.3.16 (dependency)  ← dependency 경로로는 8.x ✅
       └─ ds-notifications-provider-next
            ├─ @mantine/core (peer)           ← depth 1
            └─ @mantine/notifications (peer)
                 └─ @mantine/core (peer)      ← depth 2, 여기서 6.0.22 를 봄 ❌
```

peer chain 이 일어나면 최상위를 바라본다.
peer chain 이 끊기지 않으면 dependency graph의 상위 consumer까지 올라가서 resolve 된다.

peer는 해당 패키지가 직접 의존성을 설치하지 않고,
**패키지를 사용하는 쪽(consumer)이 제공해야 하는 의존성**이다.
따라서 peer dependency는 **패키지 내부 dependency**가 아니라
dependency graph 상위에서 resolve된다.

peer가 또 다른 peer를 의존하는 경우(peer chain), 중간에서 dependency로 닫히지 않으면
해당 peer는 consumer 쪽 dependency graph까지 올라가서 resolve된다.

그래서 위 구조에서는 `@mantine/notifications` → peer core가
manager(root)의 `@mantine/core@6` 을 바라보게 된다.

## 진짜 그런지 직접 만들어봤다

궁금해서 verdaccio 에 fake 타볼 만들어서 테스트해봤다.

| 패키지                | 역할                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| `fake-core@1.0.0`     | manager 의 `@mantine/core@6.x`                                             |
| `fake-core@2.0.0`     | `ds-react-next` 의 `@mantine/core@8.x`                                     |
| `fake-notifications`  | `@mantine/notifications` (peer: `fake-core@^2.0.0`)                        |
| `fake-notif-provider` | `ds-notifications-provider-next` (peer: `fake-core`, `fake-notifications`) |
| `fake-ds-react-next`  | dep: `fake-core@^2.0.0`, `fake-notifications`, `fake-notif-provider`       |
| `fake-manager`        | dep: `fake-core@1.0.0`, `fake-ds-react-next`                               |

lockfile 결과:

```text
# fake-notifications 가 ^2.0.0 을 요구하지만 1.0.0 으로 resolve 됨
/fake-notifications@1.0.1(fake-core@1.0.0):
  peerDependencies:
    fake-core: ^2.0.0      # 요구: ^2.0.0
  dependencies:
    fake-core: 1.0.0       # 실제: 1.0.0 ❌ (manager 의 버전)

# fake-ds-react-next 본인의 dependency 는 2.0.0 으로 정상
/fake-ds-react-next@1.0.1:
  dependencies:
    fake-core: 2.0.0                        # ✅
    fake-notifications: 1.0.1(fake-core@1.0.0)  # ❌ peer core 가 1.0.0
```

그리고 pnpm은 **warning만 출력하고 설치를 진행한다.**

```text
✕ unmet peer fake-core@^2.0.0: found 1.0.0
```

재현 성공. 가설이 맞았다.

## 해결: peer chain 끊기

`ds-notifications-provider-next` 에서 `@mantine/core`, `@mantine/notifications` 를
peer → dependency 로 변경한다.

```diff
  # ds-notifications-provider-next
- peerDependencies:
-   "@mantine/core": "^8.0.0"
-   "@mantine/notifications": "^8.0.0"
+ dependencies:
+   "@mantine/core": "^8.3.16"
+   "@mantine/notifications": "^8.3.16"
```

이렇게 하면 peer chain이 끊기고, 해당 패키지 자체에서 8.x를 확정하므로
상위 사용처의 버전에 영향받지 않는다.

실제로 올린 패키지는 이렇다.

| 하위 패키지                                  | peer에서 dependency로 이동된 항목                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `ds-theme-provider-next` 1.0.3→1.0.4         | `@mantine/core`, `@mantine/emotion`, `@mantine/hooks`                                                  |
| `ds-notifications-provider-next` 1.0.1→1.0.5 | `@mantine/core`, `@mantine/hooks`, `@mantine/notifications` + `ds-icon-next`, `ds-theme-provider-next` |
| `ds-modals-provider-next` 1.0.1→1.0.2        | `@mantine/core`, `@mantine/hooks`, `@mantine/modals`                                                   |

## 핵심 정리

- pnpm에서 peer-of-peer는 중간 dependency를 건너뛰고 **최상위 사용처까지 전파**됨
- **중간 패키지가 같은 dependency를 갖고 있어도** peer resolve 경로와
  dependency resolve 경로는 별개
- Mantine v6 → v8 마이그레이션처럼 같은 패키지의 다른 major가 공존하는 환경에서 문제가 발생
- 해결책: **peer chain의 중간 지점에서 dependency로 선언하여 chain을 끊기**

## 결론

v6 올릴때까진 notifications, modals, theme-provider 모두 core, hooks,
각 래핑 패키지 dependency로 추가하겠습니다~
