---
title: 랠릿 standalone 적용기
date: "2023-09-18"
template: "post"
draft: false
slug: "/posts/nextjs-standalone-docker"
category: "외부활동"
tags:
  - "회사 기술블로그"
  - "Next.js"
  - "Docker"
  - "배포"
description: "배포용 도커 이미지 4.67GB를 625MB로, 배포 시간 3분 38초를 1분 7초로. 회사 기술블로그에 쓴 글"
---

> 회사 기술블로그에 발행한 글이다.
> 전문은 [랠릿 standalone 적용기](https://tech.inflab.com/20230918-rallit-standalone/)에서 읽을 수 있다.

배포용 도커 이미지가 4.67GB 였다. 빌드도 배포도 느렸다.

Next.js 의 `output: "standalone"` 을 적용해서 625MB 로 줄였다.
ECR(리눅스) 기준으로는 2.46GB → 404MB.
배포 시간은 3분 38초 → 1분 7초.

모노레포라 옵션만 켜서 되진 않았다. 걸렸던 지점들.

- standalone 번들에 안 들어오는 모듈: 빌드 전에 미리 로드
- `/static`, `/public` 은 직접 복사
- 환경변수가 비는 문제: 셸 스크립트로 주입해보다가, 원인을 찾아서 걷어냄
- 안 쓰는 의존성 제거

원문에는 이 과정이 다 들어있다.

- Standalone 이 뭐고 뭘 기대했는지
- 배포용 도커를 로컬에서 돌려보기
- standalone 적용: 기본 구성과 실행
- 빌드 전에 필요한 라이브러리 미리 로드하기
- `/static`, `/public` 직접 복사
- 환경변수 관리: 안 넘어오는 변수, 시도했던 방법, 근본 원인
- MAC / 리눅스 측정값 비교
