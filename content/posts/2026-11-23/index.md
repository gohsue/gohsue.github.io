---
title: /_next/data 의 호스트를 바꾸고 싶어요
date: "2026-11-23"
template: "post"
draft: true
slug: "/posts/next-data-host"
category: "ARTICLE"
tags:
  - "Next.js"
  - "SSG"
  - "S3"
  - "CloudFront"
  - "Static"
description: "Next.js SSG가 만들어내는 _next/data JSON의 호스트를 CDN으로 바꾸려다, 바꿀 수 없다는 걸 알게 된 기록"
socialImage: "media/build-output-json.png"
---

> 2024년 7월, 현업에서 작업한 기록이다.

## 시작하기 전에

미리 읽으면 이해가 더 쉬울 것..

[Next.js를 이용한 정적 페이지 배포에 국제화 더하기](/posts/next-js-static-exports-with-i18n)

## 문제 상황

### getStaticProps (SSG) + Next/Link (Router)

정적 페이지에서는 getStaticProps를 사용하고 있다.
국제화에서 사용할 json 파일을 가져오는 역할을 getStaticProps가 하기 때문이다.

```tsx
const getStaticProps = makeStaticProps(["signup"]);
export { getStaticProps };

function SignUpPage() {
  const { t } = useTranslation("signup");
  // ...
}
```

이 Props를 페이지마다 추가하게 되면, 다음과 같이 빌드 시 JSON 이 같이 떨어진다.

![빌드 결과, SSG 페이지마다 JSON이 함께 생성된다](media/build-output-json.png)

이 JSON 은 언제 어떻게 쓰이는고 하니, 바로 Next.js의 router 기능을 사용할 때 유용하다.

#### 적용 예시

![계정 정보 / 알림 설정 탭](media/tab-notification.png)

예를 들어, 위 화면의 [알림 설정] 버튼이 `next/Link` 또는 `a` 태그라고 가정해보자.

- `next/Link` 일 때,
  - 처음 클릭 시: 깜빡 + 전체 로드 — chunks/pages js 로드
  - 두번째 클릭 시: 부드럽게 화면 이동 — json 로드
- `a` 태그 일 때,
  - 처음 클릭 시: 깜빡 + 전체 로드 — chunks/pages js 로드
  - 두번째 클릭 시: 깜빡 + 전체 로드 — chunks/pages js 로드

즉, json은 `부드러운 화면 전환`에서 사용된다고 볼 수 있다.

`next/Link`는 default 값으로 `prefetch=true` 가 달려있다.
이 기능이 활성화 되어있으면 해당 앵커를 가진 페이지에서는 미리 json을 부르고, 부드럽게 전환되도록 유도한다.

### 경로 이슈

그래서 MPA와 같은 분리된 html에서도 부드러운 화면 전환을 유지하기 위해 `next/Link` 를 사용했으나,
빌드된 페이지에서는 `304` 가 떨어졌다.

![Status Code: 304 Not Modified](media/status-304.png)

이유는 간단하다.
요청 URL인 `http://www.sample.com/_next/data/{해시}/*.json` 은 존재하지 않는 파일이기 때문이다.

삽 들고, 경로를 맞추기 위한 여정을 떠날 차례다.

## S3 파일 위치

현재 Next.js 로 뽑아낸 정적 페이지는 아래와 같은 S3 경로에 저장되고 있다.

```
s3://{버킷}/{서비스}/auth/_next/data/{해시}/*.json
```

## /\_next/data\* 앞에 prefix 추가

### 경로 prefix 추가

우선은 S3 경로와 유사하게 `auth` 라는 prefix를 붙여주기로 한다.

- as-is: `https://www.sample.com/_next/data*`
- to-be: `https://www.sample.com/auth/_next/data*`

`/_next/data` 경로 앞에 무조건 붙여주는 걸로 웹팩 설정 추가

```javascript
const nextConfig = {
  output: "export",
  webpack: (config, { isServer }) => {
    if (!isLocal) {
      // SSG 처리를 위한 _next/data/*.json 경로 대체
      config.module.rules.push({
        test: /.*.js$/,
        loader: "string-replace-loader",
        options: {
          search: "/_next/data",
          replace: "/auth/_next/data",
        },
      });
    }
    // …
```

### 호스트 이슈

호스트도 다음과 같이 수정해야했는데,

- as-is: `https://www.sample.com/auth/_next/data*`
- to-be: `https://cdn.sample.com/auth/_next/data*`

수정이 되지 않았다.

![Next.js 공식 문서 발췌](media/nextjs-docs-assetprefix.png)

공식 문서 발췌. `/_next/data`는 기본 도메인만 사용한다는 의미.

## 해결 방안

1. ~~미채택~~ 클라이언트에서 강제로 cdn host로 수정한다
   1. 빌드된 js 파일이 추상화 되어있어 불가능
2. ~~미채택~~ 특정 S3 버킷 퍼블릭 도메인을 수정한다
   1. 유지 보수, 충돌 우려
3. **채택** CloudFront behavior를 이용하여 특정 주소만 S3로 서빙한다
   1. **채택** `_next/data/{해시}/*.json` 으로 모든 패키지 상관없이 추가
      - 장점: 한 폴더(`_next/data`)에서만 관리 가능 / Jenkinsfile만 수정
      - 단점: 어느 패키지의 폴더인지 해시만 보고서는 확인이 어려움 → S3 "메타데이터"로 해결
   2. ~~미채택~~ `_router/{패키지명}/_next/data*` 로 패키지별 구분
      - 장점: 한 폴더(`_router`)에서 관리 + 패키지별 관리
      - 단점: Jenkinsfile 수정 + webpack plugin을 이용해 prefix 붙여줘야함

## 결론

**SSG의 JSON은 호스트를 못 바꾼다. 기본 도메인을 사용해야한다.**

프론트에서는 Jenkinsfile의 **빌드된** `_next/data` **폴더만** `최상위 루트의 _next/data`**로 복사**하는
코드를 추가하는 걸로 마무리
