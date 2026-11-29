---
title: "MFE 환경에서 공통 헤더(GNB) 개편하기"
date: "2026-03-05"
template: "post"
draft: false
slug: "/posts/mfe-gnb-header"
category: "외부활동"
tags:
  - "회사 기술블로그"
  - "Module Federation"
  - "MFE"
  - "성능"
description: "독립 배포되는 앱 여러 개가 헤더 하나를 같이 쓴다. 깜빡임 없이. 회사 기술블로그에 쓴 글"
---

> 회사 기술블로그에 발행한 글이다.
> 전문은 [MFE 환경에서 공통 헤더(GNB) 개편하기](https://tech.inflab.com/20260305-new-header/)에서 읽을 수 있다.

독립적으로 배포되는 앱이 여러 개 있고, 그 앱들이 헤더 하나를 같이 쓴다.
헤더를 고치면 앱 전부를 다시 배포해야 하는 구조였다.

Module Federation 으로 헤더를 런타임에 불러오도록 바꿨다.
그러니까 이번엔 다른 게 걸렸다. **페이지를 넘어갈 때 헤더가 깜빡인다.**

- 깜빡임: 쿠키와 CSS 로 "스냅샷"을 먼저 그려두고, 런타임 헤더가 올라오면 교체
- 스크롤 애니메이션: `height` 를 건드리면 리플로우가 난다. GPU 타는 `transform` 으로

구조를 완벽하게 짜는 쪽과 현실적으로 돌아가게 짜는 쪽에서 후자를 골랐다.
왜 그랬는지가 원문의 절반이다.

원문 목차.

- 헤더를 왜 개편하게 되었는가
- MFE 아키텍처와 Module Federation
- 기존 헤더의 한계
- UX 요구사항 해결
- 완벽한 구조 대신, 현실적인 구조를 선택하기까지
- 아직 남아 있는 과제

## 같이 보면 좋은 글

- [같은 도메인에 경로마다 다른 앱 붙이기](/posts/one-domain-many-apps): 앱을 여러 개로 쪼갰을 때 도메인 쪽 이야기
- [mantine-core 버전과 앱 쉘의 singleton 충돌](/posts/mantine-singleton-conflict): 런타임에 합치면 생기는 singleton 문제
