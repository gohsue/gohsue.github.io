---
title: CRA 환경에서 lockfile 수정했다가 빌드시간 3배 늘어났음
date: "2024-11-10"
template: "post"
draft: false
slug: "/posts/cra-lockfile-build-time"
category: "트러블슈팅"
tags:
  - "번들링"
  - "pnpm"
  - "webpack"
description: "lockfile을 통째로 새로 만들었더니 빌드가 3분에서 8분이 됐다. 범인을 찾기까지의 디깅 기록"
socialImage: "media/attempt-webpack-only.png"
---

미치겠다….. 디깅 시작!

## 문제 발단

이번에 fontawesome 관련 비용을 아끼기 위해 fontawesome 레지스트리를 직접 사용하지 않고,
사내 레지스트리에 저장되어있는 값을 가져와 사용하는 방식으로 변경되었다.

이에 맞춰, 디자인시스템을 전부 수정하고, 프론트엔드 3총사 (b2c, b2b, admin) 을 전부 업데이트 치기로 했다.

### 순서

1. `ds`, 공유 패키지 업데이트
   1. ds: `3.7.12` → `3.9.0`
   2. 공유 패키지 / 인증 모달: `0.1.41` → `1.0.3`
2. 기존 lockfile 제거
3. `@fortawesome` > 사내 스코프로 전체 수정
4. `pnpm install`
5. ds 빌드 터지는 문제 수정
   1. `@emotion/css CSSInterpolation` 타입 제거됨
6. b2c 빌드 터지는 문제 수정
   1. `next/image`: `unstable_getImgProps` → `getImageProps` 로 타입 변경
   2. 공유 패키지 ui 컴포넌트 `lang` props 추가
7. b2b 빌드 터지는 문제 수정
   1. `vm`, `process` 폴리필 추가
   2. `@emotion/css CSSInterpolation` 타입 제거됨
8. `.npmrc` 에서 `@fortawesome` 토큰 제거

## CI 빌드

### admin

아마 문제없음 빌드 잘 된 듯

### B2C

문제 없음

### B2B

빌드 도중에 CI 중단됨

엥? 로컬에서 돌려봄

| **develop**                                                      | **작업 중인 branch**                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------------- |
| ![develop 브랜치 빌드 3분 37.92초](media/build-time-develop.png) | ![작업 브랜치 빌드 8분 18.003초](media/build-time-branch.png) |
| 3 mins, 37.92 secs                                               | **8 mins, 18.003 secs**                                       |

ㅋㅋㅋ **B2B 빌드가 너무 오래 걸려서.. 젠킨스가 뱉어버린거였음**

![에휴..](media/reaction-sigh.png)

에휴..

## 디깅 방식

### 가정 1. ds 업데이트 문제 아냐?

ds 만 다시 다운그레이드, `.npmrc` 토큰 유지 → 여전히 8분

### 가정 2. 사내 레지스트리 문제 아냐?

`@fortawesome` 코드로 revert → 여전히 8분

### 가정 3. webpack 에 추가한 새로운 폴리필 때문 아냐?

`vm`, `process` 폴리필 `false` 처리함 (이러면 런타임에서 동작안하긴 함 ㅠㅠ) → 여전히 8분

#### 번외: b2b vite 못 갈지도~

- **vite로 마이그레이션**을 잠깐 해봤으나, `class-validator decorator` 문제를 해결했더니
  `class-transformer` **에서 node polyfill을 vite가 제대로 지원하지 않아서 런타임 실행이 안되는 문제가 발생**함
- **갈거면.. next 가야할지도? ㅋㅋ** 🙂

### 가정 4. b2b package.json에 업데이트된 다른 의존성 문제 아냐?

ds `react-pdf-html` 버전이 올랐었음: `1.1.18` → `1.1.22`

다운그레이드 해봄 → 여전히 8분

### 가정 5. fontawesome 관련 패키지들을 최상위에만 dependency를 설정하고, b2b 패키지에 추가하지 않은게 문제 아냐?

똑같이 사용하는 fontawesome 패키지를 b2b 패키지에 추가해줌 → 여전히 8분

### 가정 6. lockfile 변경되면서 생긴 의존성 문제 아냐?

진짜 간만에.. `pnpm install` 친거긴 함. `.npmrc` 가 변경됐기 때문에 수정이 필수..

> _아마 나 입사하고.. 새로운 의존성 추가할 때 빼고는 전체 lockfile 업데이트는 한 적 없을 듯.._

(여기까진 오고 싶지 않았는데) 하나씩 테스트해봄..

#### @craco/craco

`6.4.5` → `7.1.0`

변경사항 없었기에 일부러 테스트를 위해 올려봄. 큰 변화 없음

#### react-scripts

`5.0.1` → `5.0.0 / 5.0.1`

변경사항 없음

#### @babel/core

`7.23.0` → `7.26.0`

|                 | **before**                                                                                                                                                                                                                                                                                                                            | **after**                                                                                                                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 설정 버전       | 7.23.0 7.23.7 7.25.8                                                                                                                                                                                                                                                                                                                  | 7.26.0                                                                                                                                                                                                                                                                                                                             |
| 하위 dependency | '@ampproject/remapping': 2.2.1<br>'@babel/code-frame': 7.22.13<br>'@babel/generator': 7.23.0<br>'@babel/helper-compilation-targets': 7.22.15<br>'@babel/helper-module-transforms': 7.23.0<br>'@babel/helpers': 7.23.1<br>'@babel/parser': 7.23.0<br>'@babel/template': 7.22.15<br>'@babel/traverse': 7.23.0<br>'@babel/types': 7.23.0 | '@ampproject/remapping': 2.3.0<br>'@babel/code-frame': 7.26.2<br>'@babel/generator': 7.26.2<br>'@babel/helper-compilation-targets': 7.25.9<br>'@babel/helper-module-transforms': 7.26.0<br>'@babel/helpers': 7.26.0<br>'@babel/parser': 7.26.2<br>'@babel/template': 7.25.9<br>'@babel/traverse': 7.25.9<br>'@babel/types': 7.26.0 |

#### @babel/eslint-parser

`7.22.6` → `7.25.9`

#### eslint

`8.27.0` 변화 없음

#### @babel/types

|                 | **before**                                                                            | **after**                                                                             |
| --------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 설정 버전       | 7.21.4 7.23.0 7.25.6 7.24.5 7.24.7 7.25.8                                             | 7.26.0                                                                                |
| 하위 dependency | '@babel/helper-string-parser': 7.24.7<br>'@babel/helper-validator-identifier': 7.24.7 | '@babel/helper-string-parser': 7.25.9<br>'@babel/helper-validator-identifier': 7.25.9 |

#### @babel/preset-env

|                 | **before**                       | **after**                        |
| --------------- | -------------------------------- | -------------------------------- |
| 설정 버전       | 7.21.4 7.22.20 7.23.7 7.23.8     | 7.26.0                           |
| 하위 dependency | @babel 관련 의존성.. (너무 많음) | @babel 관련 의존성.. (너무 많음) |

분명 `^7.21.4`로 설정되어있는데 `pnpm why @babel/preset-env` 하면, `7.26.0` 으로 찍힘

최고 의심가는 이 친구에게 resolution을 걸어보기로함

```json
"resolutions": {
  // ...
  "@babel/preset-env": "7.23.8"
}
```

![10분 17.54초](media/attempt-preset-env.png)

? zzzz

```json
"resolutions": {
  // ...
  "@babel/preset-env": "7.23.8",
  "@babel/core": "7.25.8"
}
```

`@babel/core` 도 픽스~

![9분 41.6초](media/attempt-babel-core.png)

네모네모 로직 4판해도 안끝나길래 예상함..

의존성 충돌 문젠가 하여 `pnpm dedupe` 잠깐 시도

![9분 24.67초](media/attempt-dedupe.png)

안 됨

`@babel/core@7.23.0` + `@babel/preset-env`, `@babel/core`, `@babel/traverse`, `@babel/types`, `@babel/parser` 도 이전 버전으로 다운그레이드 시도

![9분 50.32초](media/attempt-downgrade.png)

안 됨

#### webpack

번들링 이슈니까 얘도 수상해서 확인 (간절한 마지막..)

`5.88.2` → `5.96.1`

|                          | **before**      | **after**       |
| ------------------------ | --------------- | --------------- |
| specifier (package.json) | 5.88.2          | 5.88.2          |
| version                  | 5.88.2          | 5.96.1          |
| esbuild                  | esbuild@0.17.19 | esbuild@0.17.19 |

resolution 시도

```json
"resolutions": {
  // ...
  "webpack": "5.88.2"
}
```

![1분 7.59초](media/attempt-webpack-resolution.png)

꺄악 드디어;;

이제 resolution (`@babel/preset-env, @babel/core, @babel/traverse, @babel/types, @babel/parser`)
전부 날리고 `webpack` resolution만 두고 확인

![1분 3.46초](media/attempt-webpack-only.png)

눈물나게 잘 됨

### 쭉정이 털기

**pnpm install 강제로해도 lockfile에는 resolution으로 설정했던 값이 그대로 있어 lockfile 삭제 후 새로 진행**

예) `@babel/preset-env` 을 `7.23.8` 로 resolution 걸었다가, 해당 코드를 제거해도 pnpm install 시, `7.23.8` 로 유지됨

1. `rm pnpm-lock.yaml`
2. `pnpm install`
3. resolution 걸려서 다운그레이드 됐던 babel 등의 버전 모두 버전 업(최신 상태)
   1. **모두 최신, 통일된 버전 + webpack 버전만 고정되도록 적용**

---

## Build 결과

| **admin**                                 | **b2b**                               | **b2c** |
| ----------------------------------------- | ------------------------------------- | ------- |
| ![admin 빌드 결과](media/build-admin.png) | ![b2b 빌드 결과](media/build-b2b.png) | -       |
| 36.70s                                    | 1m 41.83s                             | 약 1m   |
| ✅                                        | ✅                                    | ✅      |

모두 성공 ㅠㅠ

런타임 실행도 셋 다 정상이었다.

## 해결 방법

webpack 이전 버전으로 고정하기

```json
"resolutions": {
  // ...
  "webpack": "5.88.2"
}
```

## 후기

- 이런 저런 가정을 해보고 여러 디깅을 해봤지만, 어느 디깅을 해도 거의 유사하게 결론은
  _"webpack 버전 문제였다.."_ 처럼 한 줄의 단순한 정리 되는게 좀 허탈하긴 하다.
  - 결과적으로 아주 단순한 내용만 남지만 디깅 과정을 통해서 얻는게 많다.
    - 여러가지 예상되는 문제점들을 정리해서 하나씩 적용해보고, 확인하면서 원인을 좁혀나가는 방법을 지속적으로 터득한다.
    - 매번 새로운 의존성 라이브러리를 설치하는데만 급급하고, lockfile을 뜯어볼 기회가 없었는데 이번참에 아주 잘 뜯어봤다.
      - 기존에 엉킨 실타래처럼 여러 버전을 갖고 있던 의존성들이 하나로 통일된걸 하나씩 확인해보니 행복감이 두배~ ^^
      - webpack resolution이 굉장히 찝찝하게 남아있지만, 언젠간 올리거나 하루빨리 webpack 탈출 시도 예정
        - 시간이 나면, 그간 버전 업데이트 릴리즈를 가볍게 읽어봐야겠다..
          babel 의존성들과는 상관없는 듯 하다.
    - 예측이 빗나갈 때마다 상태를 원복시키기도 하고, 유지하기도 했다. 이러한 과정 속에서 어떻게 상태를 유지하는게 효율적인지 잘 판단하게 된다. (내 시간은 소중하니까..)
      - 무엇보다 원하는 결과가 나왔을 때는, 기존에 변경된 상태를 모두 원복시키고 다시 하나씩 의존관계가 있는지 뜯어본다.
        - 예를 들어, resolution 하나만 남겨두고 재인스톨해도, lockfile 은 이전 resolution 상태를 물고 있다.
          이런 파일 상태를 끝까지 확인하고 잔여물까지 싹싹 털어낸 다음 최종 확인을 한다.
        - **아무리 지치더라도, 마무리가 중요하다.**
          - 마지막까지 테스트했던 쭉정이 잘 털어내기!
