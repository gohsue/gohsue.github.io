---
title: v8 로 옮기니 Emotion css prop 이 styles API 에 밀린다
date: "2026-04-23"
template: "post"
draft: false
slug: "/posts/mantine-styles-api-vs-css-prop"
category: "디자인시스템 마이그레이션"
tags:
  - "mantine"
  - "Emotion"
  - "CSS"
description: "v6 에서 css prop 으로 덮어쓰던 코드가 v8 에서는 디자인시스템의 styles API 기본값에 밀린다. 그대로 둘 수 없어 codemod 로 옮긴 이야기"
---

> Mantine v6를 쓰던 디자인시스템을 v8로 올리면서 만난 문제 중 하나다.
> 배경과 전체 전략은
> [AI로 디자인시스템 마이그레이션하기 (1)](https://tech.inflab.com/20260606-ds-migration-ai/)에 정리돼 있다.

# 배경

v6 는 Emotion 기반이라, 디자인시스템 컴포넌트를 가져다 쓰는 쪽에서
`css` prop 으로 스타일을 덮어쓰는 코드가 쌓여 있었다.

v8 로 올리면서도 Emotion 을 버리진 않았다. `emotionTransform` 을 끼워서
`styles` 와 `css` 를 계속 쓸 수 있게 해뒀다.
그런데 **그러면서 우선순위가 바뀌었다.**

기존 코드의 `css` 가 디자인시스템이 `styles` 로 넣어둔 기본값에 밀린다.
v6 때 멀쩡하던 화면이 v8 에서 틀어진다는 뜻이다.
그대로 둘 수 없어서 codemod 로 옮겼다. 그 과정의 기록이다.

## 스타일 주는 방법이 두 가지다

**styles API** 는 Mantine 이 주는 방법이다. 컴포넌트 내부 요소를 이름으로 골라 스타일을 꽂는다.

```tsx
<Anchor styles={{ root: { alignItems: "flex-start" } }} />
```

`theme.components.Anchor.styles` 로 전역 기본값도 줄 수 있다. 디자인시스템이 쓰는 게 이쪽.

**css prop** 은 Emotion 이 주는 방법이다. 컴포넌트를 쓰는 쪽에서 바깥에서 덮어쓴다.

```tsx
<Anchor css={styleLink} />
```

둘 다 결국 Emotion 클래스로 나간다. 그래서 같은 속성을 양쪽에서 주면 하나가 진다.

# 문제

overrides 순위가 이상하다.

원하는건 css 에 들어간 값이 반영되는 것이다.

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

anchor 에는 styles api 로 기본값 `align-items: center` 이 반영되어 있다.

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

# 해결

이 문제를 해결하기 위해 기존의 css props 를 styles.root 로 이관시키는 codemod 를 추가했다.

다만, styles api 를 사용하지 않는 Box, OptimizedImage 또는 기본 element (div, aside 등) 은 그대로 유지했다.

**디자인 시스템을 사용할때는 앞으로 css props를 지양하는 편이 좋다.**

# css 쓰는 방향은 없었나?

유사하게, theme.styles 에 대한 overrides 규칙에 대한 이슈를 발견했으나,  
메인테이너가 레거시는 지원하지 않는다고 밝혔다..

[관련 이슈](https://github.com/mantinedev/mantine/issues/7762)
