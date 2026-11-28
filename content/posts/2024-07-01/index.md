---
title: 같은 도메인에 경로마다 다른 앱 붙이기
date: "2024-07-01"
template: "post"
draft: false
slug: "/posts/one-domain-many-apps"
category: "기술 공유"
tags:
  - "Next.js"
  - "CloudFront"
  - "S3"
  - "Static Exports"
description: "하나의 도메인에서 경로별로 Next.js 서버와 정적 페이지를 나눠 붙이는 방법. CloudFront behavior로 가르고, 서버와 정적 배포 중 무엇을 고를지 정리했다"
socialImage: "media/nextjs-unsupported-features.png"
---

## 시작

본격적인 내용을 들어가기 전에 기존의 배포 방식이 어떻게 변경되었는지를 소개하고자 한다.

서비스 도메인은 하나인데, 그 아래 모든 페이지를 레거시 서버 한 대가 순수 자바스크립트로
그려내고 있었다.

하지만 목적 조직으로 조직 구성이 바뀌고, 리액트로 전환하면서 하위 경로 별로 저장소를
관리하게 되었다. 그러다보니 자연스레 **경로마다 분리된 애플리케이션을 붙여야되는 상황**이 왔다.

<svg viewBox="0 0 620 260" role="img" aria-label="하나의 도메인 아래 경로별로 서로 다른 애플리케이션이 연결되는 구조">
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="8" y="8" width="250" height="40" rx="8" opacity="0.9"/>
    <rect x="8" y="60" width="250" height="192" rx="8" opacity="0.35"/>
    <rect x="28" y="78" width="210" height="36" rx="6" opacity="0.6"/>
    <rect x="28" y="124" width="210" height="36" rx="6" opacity="0.6"/>
    <rect x="28" y="170" width="210" height="36" rx="6" opacity="0.6"/>
    <rect x="378" y="10" width="226" height="36" rx="6" stroke="#5c92ff"/>
    <rect x="378" y="78" width="226" height="36" rx="6" stroke="#5c92ff"/>
    <rect x="378" y="124" width="226" height="36" rx="6" stroke="#5c92ff"/>
    <rect x="378" y="170" width="226" height="36" rx="6" stroke="#5c92ff"/>
    <path d="M262 28 H370 M358 22 l12 6 -12 6"/>
    <path d="M242 96 H370 M358 90 l12 6 -12 6"/>
    <path d="M242 142 H370 M358 136 l12 6 -12 6"/>
    <path d="M242 188 H370 M358 182 l12 6 -12 6"/>
  </g>
  <g fill="currentColor" font-size="14" font-family="monospace">
    <text x="24" y="33" font-weight="600">www.sample.com</text>
    <text x="44" y="101">/courses</text>
    <text x="44" y="147">/users</text>
    <text x="44" y="193">/conf</text>
    <text x="44" y="228" opacity="0.5">…</text>
  </g>
  <g fill="currentColor" font-size="14">
    <text x="394" y="33">레거시 서버</text>
    <text x="394" y="101">Next.js 서버</text>
    <text x="394" y="147">Next.js 서버</text>
    <text x="394" y="193">정적 페이지</text>
  </g>
  <text x="310" y="238" fill="#e05252" font-size="15" font-style="italic" text-anchor="middle">How?</text>
</svg>

**그렇다면 같은 도메인에 경로마다 애플리케이션을 어떻게 다르게 붙일까?**

### CloudFront

방법은 AWS CloudFront를 이용하는 것이다. 경로마다 서버 또는 정적 페이지를 연결하기 위해서
[AWS CloudFront](https://docs.aws.amazon.com/ko_kr/AmazonCloudFront/latest/DeveloperGuide/Introduction.html)를
사용하고 있다.

CloudFront(a.k.a CF)는 캐싱과 같은 다양한 기능을 제공하지만 이 문서는 이에 대한 내용이
주가 아니므로, 짧게 짚고 넘어가겠다. 간단하게 정리하자면 다음과 같다.

- `Path pattern` : 변경하고자 하는 경로
- `Origin or origin group`: 서버 또는 S3 위치
  - 서버 같은 경우에는 도커 이미지를 저장하고 있는 ECS에 들어가 로드밸런서 DNS name 가리킨다.
  - S3 같은 경우에는 S3 origin 경로를 가리킨다.

Behavior 하나는 이렇게 생겼다.

| Precedence | Path pattern | Origin                                      | Viewer protocol policy |
| ---------- | ------------ | ------------------------------------------- | ---------------------- |
| 1          | `/conf/*`    | `my-static.s3.ap-northeast-2.amazonaws.com` | Redirect HTTP to HTTPS |

### 공유 배경

우리는 앞으로도 별도의 저장소를 구성하거나 모노레포 하위의 패키지를 관리할 때
필수적으로 배포 방식을 Next.js 서버 또는 정적 페이지 중에서 선택하게 될 것이다.

환경을 처음부터 세팅한 경험이 있는 일부 동료들이 더 잘 알 수 있는 내용이나,
나같이 기본 환경 세팅은 처음이거나 해야되는 동료들을 위해 준비했다.
프로젝트를 진행하면서 일부 동료들과 고민했던 내용과 구상했던 방식들의 장단점을 가볍게 설명하여,
해당 선택에 도움이 되었으면 한다.

## 1. 기존 도메인에 Next.js 서버 연결하기

### 1-1. 해당 패키지 basePath 붙이기 (단독)

모노레포 안의 `profile` 패키지

- Next.js 서버 사용
- basePath: `/users`
- CF
  - path pattern: `/users/*`
  - origin: 해당 앱의 로드밸런서

#### 장점

- `next.config.js` 의 `basePath`를 기준으로 `_next` 경로 생성
  - 예시) `www.sample.com/users/_next/data.json`
  - 클라이언트에서 필요한 파일을 불러올 때, `/users/_next/*` 로 연결되므로
    다른 `_next` 경로와 충돌하지 않음

#### 단점

- `/users`가 아닌 다른 경로는 사용할 수 없음
  - 즉, `/src` 하위에서 `basePath`를 구분할 수 없음

이전에 `profile` 패키지에 로그인, 회원가입 로직을 넣으려다 실패한 이유이다.

`users/signin` 처럼 하위로 경로를 가지지 않고,
**독립적인 basePath를 가지기 위해서는 같은 패키지를 사용할 수 없다.**

### 1-2. 해당 패키지 basePath 없애고 함께 쓰기 (공용)

- Next.js 서버
- basePath: `/`
- /src 하위로 경로 구분

#### 장점

- 한 Next.js 서버에서 다양한 경로 추가 가능
- 여러 Next.js 서버를 둘 필요가 없으므로, 비용이 절감됨

#### 문제점

- 데이터를 페칭 시 클라이언트에서 호출하는 모든 경로가
  `www.sample.com/_next/static`, `www.sample.com/_next/data` 를 바라보게 됨
- **어느게 어느 패키지의 데이터인지 CF에서 구분할 수 없음**

이 문제를 해결하기 위한 몸부림은 이랬다.

**시도 1**

- `assetPrefix` 사용 → 클라이언트에서 데이터 페칭 시 `_next` 경로까지 변경하지 않음
- 즉, only 에셋 경로만 변경됨
- 결과: **실패**

**시도 2**

- `_next/static` → S3에 추가
- `_next/data/<build-id>/<route_slug>.json` 방식처럼 `build-id`로 고유한 prefix 추가
  - 쉽게 말하면, `_next` 하위에 여러 패키지의 데이터가 섞여있을 거니 그거를 구분할 prefix를 두잔 의미
  - `_next/data` next.config.js 에 `generateBuildId` 작성
- 확인 완료
  - `.next/BUILD_ID` 설정한 값으로 보임
- 확인 필요
  - `main-*.js` 의 `_next/data/this.buildId` 가 설정한 buildId와 동일한지
- 결과: **중단**

#### 단점

- 신규 Next.js 서버와의 충돌을 피하기 위해 위와 같이 설정할 것이 많음
- `_next` 하위를 패키지별로 static, data를 구분하여 관리하므로 유지보수가 어려움
  (히스토리 파악이 어려움)

## 2. 기존 도메인에 정적 패키지 연결하기

#### 장점

- 서버 없음
  - 모니터링 x
  - 별도 비용 x
  - DevOps가 좋아함
- S3에 페이지별로 html, js, assets 업로드
- CF를 이용하여 경로별 해당 s3 behavior로 연결.
  별도 next 데이터 페칭에 대한 연결을 고민하지 않아도 됨.

#### 단점

- 서버 없음
- rewrites, redirect 안됨
- 국제화 지원하지 않음
  - 직접 만들면 가능
  - [관련 글: Next.js를 이용한 정적 페이지 배포에 국제화 더하기](/posts/next-js-static-exports-with-i18n)
- 경로가 다양해질수록 CF에 연결해야하는 path가 많아짐

![Next.js 공식 문서의 Static Exports 미지원 기능 목록](media/nextjs-unsupported-features.png)
_정적 배포에서 쓸 수 없는 것들_

국제화를 진행하면, CF에 language prefix (`/kr`, `/en`, `/jp`)에 따른 처리가 추가로 필요하다.
경로 하나가 언어 수만큼 늘어난다.

| Path pattern | Origin      |
| ------------ | ----------- |
| `/sign*`     | 레거시 서버 |
| `/en/sign*`  | 레거시 서버 |
| `/jp/sign*`  | 레거시 서버 |

_언어 하나 늘 때마다 behavior 가 한 줄씩 늘어난다._

## 정리

|                   | Next.js 서버                           | 정적 페이지                  |
| ----------------- | -------------------------------------- | ---------------------------- |
| 서버              | 필요                                   | 없음 (모니터링 x, 비용 x)    |
| CF behavior       | 앱 하나당 하나                         | 경로마다, 거기에 언어 수만큼 |
| `_next` 충돌      | basePath 주면 없음, 공용으로 쓰면 있음 | 해당 없음                    |
| rewrites·redirect | 가능                                   | 안 됨                        |
| 국제화            | 내장                                   | 직접 만들어야 함             |

독립적인 basePath 를 줄 수 있으면 Next.js 서버가 편하고,
경로가 고정이고 서버가 아까우면 정적으로 간다.
경로가 계속 늘어날 것 같으면 CF 쪽 비용을 먼저 보는 게 낫다.
