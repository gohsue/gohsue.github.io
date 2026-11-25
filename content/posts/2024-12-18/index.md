---
title: 다국어 지원 페이지, 웬만하면 SSR 대신 ISR을 씁시다
date: "2024-12-18"
template: "post"
draft: false
slug: "/posts/i18n-ssr-to-isr"
category: "기술 공유"
tags:
  - "Next.js"
  - "ISR"
  - "캐싱"
  - "CloudFront"
description: "SSG 페이지의 기본 캐시 정책이 1년이라 CDN 캐시를 못 쓰고 있었다. ISR로 바꿔 응답 시간을 6배 줄인 기록"
socialImage: "media/nextjs-automatic-caching.png"
---

## 인프라 쪽 요청 내용

### 문제 상황

- `Hit from cloudfront` 를 사용할 수 없음
- `/sign*` 페이지들이 모두 캐시 정책으로 `s-maxage=31536000, stale-while-revalidate` 를
  사용하고 있어 CF 에서 캐시를 비활성화하고 있는 상태

### 수정 방안

- as-is
  - `s-maxage=31536000, stale-while-revalidate`
- to-be
  - `max-age=60, must-revalidate`

### 기대 효과

- 브라우저에서 페이지 최초 진입 시, document를 불러올 때마다 배포 서버에 요청하지 않고,
  CF의 엣지 서버에 요청하기 때문에 응답 시간이 짧아지고 로딩 속도가 빨라짐

## 기존 캐시 정책

우선 문제가 발생한 `/sign*` 하위 경로가 무엇인지 확인 → **모두 SSG를 적용한 페이지**

현재 해당 레포에서는 SSG (getStaticProps) 와 SSR (getServerSideProps)를 혼용해서 사용하고 있음

초반에는 서버 운용 비용을 아끼기 위해 exports 방식을 static으로 처리 + 다국어를 적용했음
([관련 글: Next.js를 이용한 정적 페이지 배포에 국제화 더하기](/posts/next-js-static-exports-with-i18n))

하지만, dynamic path를 지원할 수 없어 SSR 방식으로 적용하고 현재는 서버를 띄워둠 😭
기존에 서버 없이 작업했던 작업( `/sign*` )을 서버 레포지토리로 이관하면서, SSG 형태를 그대로 남겨둠

따라서 SSG 랜더링 페이지에서 캐시 정책을 수정하는 방법을 찾아야했음

### SSG 와 SSR 캐시 정책 비교

| **SSG (getStaticProps)**                    | **SSR (getServerSideProps)**                              |
| ------------------------------------------- | --------------------------------------------------------- |
| `s-maxage=31536000, stale-while-revalidate` | `private, no-cache, no-store, max-age=0, must-revalidate` |

하지만.. 수정하기 앞서, 의문이 생겼음

> `s-maxage=3153600`와 `stale-while-revalidate`를 설정한 곳이 없는데, 어디서 설정되는걸까?

### Automatic Caching in Next.js

[공식 문서](https://nextjs.org/docs/14/pages/building-your-application/deploying#automatic-caching)를
확인해보니, Next.js 에서는 랜더링 방식에 따라 자동 캐싱 처리를 지원하고 있었음

![Next.js 공식 문서의 Automatic Caching 설명](media/nextjs-automatic-caching.png)
_우린 v13을 사용하고 있는데, 해당 내용은 v14부터 있음..ㅋㅋ_

내용에 의하면, getStaticProps의 return 값에 revalidate 를 설정하지 않으면
무조건 1년을 default로 설정한다는 얘기임

| **랜더링 방식** | **revalidate (sec)** | **Cache Control**                          |
| --------------- | -------------------- | ------------------------------------------ |
| **SSG**         | undefined, false     | `s-maxage=3153600, stale-while-revalidate` |
| **ISR**         | 60                   | `s-maxage=60, stale-while-revalidate`      |

## 적용 방법

아주 간단!!

```tsx
// as-is: SSR
export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale, ["common"])),
  },
});

// to-be: ISR (getStaticProps + revalidate)
export const getStaticProps = async ({ locale }: { locale: string }) => ({
  props: {
    ...(await serverSideTranslations(locale, ["common"])),
  },
  revalidate: 60, // 이거 안넣으면 배포 때마다 매번 캐시 무효화 해줘야하기 때문에 필수로 진행해야함
});
```

## 결과

`/signup` 페이지 개발서버 기준 123ms → 22ms

적용 이후 개발 환경에서 전체적으로 지연시간이 **2배에서 최대 6배까지 개선**되었다.

**dynamic path를 사용하지 않는 곳에서는 ISR 처리 요청드립니다!**

---

## 질문

### 기존 요청은 must-revalidate 였는데 이방식으로 ISR 적용은 못하나?

→ cache handler를 전부 수정해야함. 이는 기존에 사용하던 automatic caching 방식을 사용하지 않고
변경하는 것이기 때문에 이후 유지보수나 안정성 측면에서 다소 위험성이 있음

### stale-while-revalidate=59 로 설정하지 않고 stale-while-revalidate로 설정해도 되나?

그렇다. 저 숫자가 의미하는 것은 새로운 데이터를 불러오기 시작한 순간부터 59초 동안
기존 캐싱 처리하고 있던 데이터를 유지한단 의미기 때문
값이 존재하지 않으면 0과 유사하다. 즉, 0초 동안 유지하기 때문에, 바로 새로운 데이터를
불러오기 시작하고, 이로 인해 로딩이 보일 수 있음을 의미함
