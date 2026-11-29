---
title: "AI로 디자인시스템 마이그레이션하기 (1): 여정의 시작"
date: "2026-06-06"
template: "post"
draft: false
slug: "/posts/ds-migration-ai"
category: "외부활동"
tags:
  - "회사 기술블로그"
  - "mantine"
  - "AI"
  - "codemod"
  - "디자인시스템"
description: "앱 20개가 넘는데 디자인시스템을 v6에서 v8로 올려야 한다. 한번에 갈아치우지 않고 공존시키기로 했다. 회사 기술블로그에 쓴 글"
---

> 회사 기술블로그에 발행한 글이다. 초고를 쓰고 **우드**와 함께 다듬었다. 시리즈 1편.
> 전문은 [AI로 디자인시스템 마이그레이션하기 (1): 여정의 시작](https://tech.inflab.com/20260606-ds-migration-ai/)에서 읽을 수 있다.

디자인시스템을 Mantine v6 에서 v8 로 올려야 했다. 쓰는 앱이 20개가 넘는다.

한번에 갈아치우는 건 안 됐다. 제품 개발이 멈춘다.
그래서 **두 버전이 동시에 돌아가는 구조**를 만들고 컴포넌트 단위로 넘겼다.

- 1차 시도는 실패했다. 거기서 배운 걸로 2차를 설계했다
- codemod 로 기계적인 변환을 처리
- 에이전트에게 절차를 주고 컴포넌트별로 돌림
- 문서를 자동으로 만들어서 20개 앱이 같은 기준을 보게 함

원문 목차.

- 변경이 필요했던 이유
- 첫 번째 시도와 실패에서 배운 것
- 두 번째 시도: 공존 설계
- 에이전트와 함께 마이그레이션하기
- 회고

## 작업하면서 따로 적어둔 글들

마이그레이션 중에 만난 문제들은 개별로 정리해뒀다.

- [에이전트에게 디자인시스템 마이그레이션 맡기기](/posts/agent-driven-migration)
- [mantine-core 버전과 앱 쉘의 singleton 충돌](/posts/mantine-singleton-conflict)
- [라이브러리가 TS 5 문법을 쓸 때 pnpm patch로 버티기](/posts/pnpm-patch-const-type-parameter)
- [pnpm peer 의 진실 파헤치기](/posts/pnpm-peer-chain)
- [ESM-only 패키지를 dynamic import 하면 터진다](/posts/esm-only-dynamic-import)
- [styles API 가 css props 를 이긴다](/posts/mantine-styles-api-vs-css-prop)
