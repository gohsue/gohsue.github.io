---
title: 처음으로 오픈소스에 기여했다
date: "2026-01-25"
template: "post"
draft: false
slug: "/posts/first-open-source-contribution"
category: "외부활동"
tags:
  - "오픈소스"
  - "React"
description: "오픈소스 기여 모임 10기. react-spectrum 의 툴팁 delay 버그를 고치고, HeroUI 에 $10 기부했다"
---

> 오픈소스 기여 모임 10기에 참여했다.
> PR: [adobe/react-spectrum#9518](https://github.com/adobe/react-spectrum/pull/9518)

몇 년 동안 "언젠가 해봐야지…" 생각만 하던 걸 이번에 처음으로 실천했다.

## 고친 것

`react-stately` 의 `useTooltipTriggerState` 에 `delay` 를 줘도,
`open()` 이 짧은 간격으로 두 번 불리면 딜레이가 무시되고 툴팁이 바로 떴다.

`warmupTooltip` 이 멱등하지 않은 게 원인이었다.

```tsx
let warmupTooltip = () => {
  closeOpenTooltips();
  ensureTooltipEntry();
  if (!isOpen && !globalWarmUpTimeout && !globalWarmedUp) {
    globalWarmUpTimeout = setTimeout(() => {
      /* … */ showTooltip();
    }, delay);
  } else if (!isOpen) {
    showTooltip(); // ← 두 번째 호출이 여기로 빠진다
  }
};
```

첫 호출이 `globalWarmUpTimeout` 을 걸어두고 나가는데,
두 번째 호출은 첫 조건이 깨지니 `else if` 로 들어가 그대로 `showTooltip()` 을 부른다.
기다리라고 걸어둔 타이머를 본인이 건너뛰는 셈이다.

[이슈 #8026](https://github.com/adobe/react-spectrum/issues/8026) 에 올라와 있던 건이고,
2026년 2월 18일에 머지됐다.

## 모임에 남긴 후기

> `heroui` 에 $10 기부했습니다! 체계적인 가이드와 빠른 피드백 덕분에,
> 처음인데도 큰 막힘 없이 오픈소스 기여를 해볼 수 있었어요.
>
> 몇 년 동안 "언젠가 해봐야지…" 생각만 하던 걸 이번에 처음으로 실천하게 됐습니다.
> 그 계기를 만들어주셔서 진심으로 감사드립니다.
> 해외 개발자들과 코드로 자연스럽게 소통하고, 이해관계(?)가 맞아떨어지는 경험이
> 정말 매력적으로 느껴졌어요. 완전 낭만 ☺️
>
> 직접 기여해보니, 이 기부가 단순한 금전 후원이 아니라
> 오픈소스를 존중하는 마음 + 계속하라는 힘 있는(?) 응원 같아서 더 의미 있게 느껴졌어요.
> 이런 방식의 참여도 굉장히 좋다고 느꼈어요. 앞으로도 계속 기부할 것 같아요.
> 정말 소중한 경험입니다.
>
> 현재 진행 중인 이슈들도 끝까지 잘 마무리해보겠습니다!
> 앞으로도 다른 오픈소스에도 계속 기여하겠습니다 ㅎㅎ
>
> 최대한 쉽고 편하게 많은 사람들이 오픈소스에 발을 들일 수 있게
> 고민하신 흔적이 잘 느껴졌습니다. 정말 감사드려요 🙏
