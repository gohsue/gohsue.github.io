---
title: styles API 가 css props 를 이긴다
date: "2026-04-23"
template: "post"
draft: false
slug: "/posts/mantine-styles-api-vs-css-prop"
category: "디자인시스템 마이그레이션"
tags:
  - "mantine"
  - "Emotion"
  - "CSS"
description: "컴포넌트에 css prop 으로 준 값이 안 먹었다. 디자인시스템이 styles API 로 넣은 기본값에 밀리고 있었다"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서 만난 문제 중 하나다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.

## 문제

overrides 순위가 이상하다. 원하는건 `css` 에 들어간 값이 반영되는 것이다.

```tsx
// consumer
function Link({ href, children, date, locale }: LinkProps) {
  return (
    <Anchor href={href} c="dark" underline="never" css={styleLink}>
      <Text fw="400" c="gray.9" css={styleTitle}>
        {children}
      </Text>
      <DateFromNow date={date} locale={locale} />
    </Anchor>
  );
}
```

`Anchor` 에는 styles API 로 기본값 `align-items: center` 가 반영되어 있다.

![DevTools 에서 styles API 의 align-items 가 적용되고, css prop 쪽은 취소선으로 밀려 있는 모습](media/styles-override-devtools.png)
_위가 styles API, 아래가 consumer 의 css prop_

디깅해본 결과 우선 순위는 다음과 같다.

```text
inline style (style prop, w/h/p 등)        ← 가장 높음
  ↑
theme.components.*.styles (emotionTransform)
  ↑
component styles prop (emotionTransform)
  ↑
consumer css prop (Emotion)                ← 가장 낮음
```

즉, consumer 에서 css props 로 넣은게 **우선순위가 가장 낮아** 생기는 문제다.

## 해결

이 문제를 해결하기 위해 기존의 css props 를 `styles.root` 로 이관시키는 codemod 를 추가했다.

다만, styles API 를 사용하지 않는 `Box`, `OptimizedImage` 또는
기본 element (`div`, `aside` 등) 은 그대로 유지했다.

**디자인 시스템을 사용할때는 앞으로 css props를 지양하는 편이 좋다.**

## css 쓰는 방향은 없었나?

유사하게, `theme.styles` 에 대한 overrides 규칙에 대한 이슈를 발견했으나,
메인테이너가 레거시는 지원하지 않는다고 밝혔다..

[관련 이슈](https://github.com/mantinedev/mantine/issues/7762)
