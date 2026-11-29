---
title: 처음으로 오픈소스에 기여했다
date: "2026-01-25"
template: "post"
draft: false
slug: "/posts/first-open-source-contribution"
category: "외부활동"
tags:
  - "네트워킹"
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

![모임에 남긴 후기 전문. heroui 에 $10 기부했고, 체계적인 가이드와 빠른 피드백 덕분에 처음인데도 큰 막힘 없이 기여할 수 있었다는 내용. 몇 년 동안 "언젠가 해봐야지" 생각만 하던 걸 처음 실천했고, 해외 개발자들과 코드로 소통하는 경험이 매력적이었다고 적었다. 기부가 단순한 금전 후원이 아니라 오픈소스를 존중하는 마음이자 응원으로 느껴져 앞으로도 계속할 것 같다는 이야기로 이어진다](media/oss-review.png)
