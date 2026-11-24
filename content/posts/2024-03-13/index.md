---
title: 마지막 글자가 딸려와요. - IME 이슈
date: "2024-03-13"
template: "post"
draft: true
slug: "/posts/ime-composing-issue"
category: "ARTICLE"
tags:
  - "IME"
  - "React"
  - "한글"
  - "Troubleshooting"
description: "한글 입력 중 엔터나 방향키를 누르면 마지막 글자가 중복으로 들어가는 문제의 원인과 해결 방법"
socialImage: "media/enter-todo.gif"
---

## 문제 상황

여러 어플리케이션을 사용하면서 한번 쯤은 다들 경험해봤을 문제입니다.

- 본문 입력
  - 엔터 또는 방향키로 포커싱을 변경할 때 중복으로 글자가 작성되는 문제

![엔터할 때 본문 글자가 중복 입력되는 모습](media/enter-body.gif)
_엔터할 때_

- 할 일 추가
  - 엔터로 할 일을 추가할 때 중복으로 글자가 작성되는 문제
  - 방향키로 input 포커싱을 변경할 때 중복으로 글자가 작성되는 문제

![엔터로 할 일을 추가할 때 글자가 중복 입력되는 모습](media/enter-todo.gif)
_엔터할 때_

![방향키로 포커스를 옮길 때 글자가 중복 입력되는 모습](media/arrow-todo.gif)
_방향키로 이동할 때_

- 태그 검색
  - ios 에서 태그를 검색하고, 엔터 또는 포커싱을 이동했을 때 중복으로 글자가 작성되는 문제

![ios 에서 태그를 검색할 때 글자가 중복 입력되는 모습](media/ios-tag-search.gif)
_ios 태그 검색할 때_

## 왜 이런 문제가 발생하는가?

한글은 초성, 중성, 종성으로 이루어져 있는 합성어입니다.
즉, **합성어는 글자를 입력하는 동안 음절마다 변경이 가능한 상태 (합성 중인 상태, isComposing)가 존재**합니다.

예시) 안 → '아' 를 작성하고 종성으로 'ㄴ'을 붙이기 위해 합성 중인 상태 유지

합성 중인 상태에서 '엔터' 또는 '방향키'를 눌렀을 때 그 상태를 유지하려는 OS로 인해
브라우저에서도 영향받아 글자가 두 번 보이게 됩니다.

### IME Composition

**IME**은 "Input Method Editor"의 약어로, 사용자가 키보드나 마우스를 통해 문자를 입력할 때
사용되는 소프트웨어 도구입니다. 영어 외에 한글, 일본어, 중국어와 같은 언어들이 다양한
브라우저에서 손쉽게 사용하기 위해 **언어를 변환시켜주는 OS단계의 어플리케이션**입니다.

즉, **IME는 한글과 같은 합성어를 작성할 때 필수적으로 사용하는 OS 에디터**입니다.

정리해보면, IME 과정에서 글자를 입력하여 keydown 이벤트를 발생시켰을 때,
합성어로 변환하는 과정(composition)이 존재하고,
이를 OS와 브라우저에서 모두 처리하기 때문에 중복 문제가 발생합니다.

### isComposing

이를 위해서 Web API 스펙에서는 `KeyboardEvent.isComposing` 이라는 프로퍼티를 제공합니다.
[MDN](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing)
합성 상태를 읽기 전용 boolean 값으로 반환하기 때문에 `isComposing`가 `false` 일 때
원하는 기능을 동작시키면 됩니다.

React에서는 `keyboardEvent.nativeEvent.isComposing` 으로 접근 가능합니다.

또한, React 에서는 Composition event를 별도로 제공하고 있습니다.
[공식 문서](https://legacy.reactjs.org/docs/events.html#composition-events)

이에 따라, `onCompositionStart` 와 `onCompositionEnd` 를 이용하여 isComposing 상태 관리를 하면
keydown 중복 이벤트를 막을 수 있습니다.

## 해결 방법

### isComposing을 사용할 수 있을 때

```typescript
if (e.nativeEvent.isComposing) {
  return;
}
```

합성 중인 상태에서는 기능이 동작하지 않도록 처리하면 쉽게 해결됩니다.

### isComposing 을 사용할 수 없을 때

태그 검색 기능 같은 경우에는 isComposing 프로퍼티를 사용할 수 없었습니다.
그 이유는 mantine UI 컴포넌트로 onChange 값이 string만 받을 수 있도록 추상화가 되어있었기 때문입니다.
[테스트용 공식 문서](https://v6.mantine.dev/core/multi-select/#creatable)

- mantine v6에서는 한글 composing 이슈가 발생하고 있던 상황
- isComposing을 강제로 해결하는 방법이 존재하지 않음
- onChange 추상화로 인해 eventTarget에 접근할 수 없음

이로 인해 직접 태그 검색기능을 구현해야할 상황이었습니다.

저는 직접 구현하고 싶지 않아서 잔머리를 굴렸습니다.

```typescript
const clearComposing = useCallback(() => {
  hiddenInputRef.current?.focus();

  setTimeout(() => {
    formContext.setFocus("tags");
  }, 1);
}, [formContext]);

... onKeyDown={(e) => {
    ...
    clearComposing();
    }}
```

'엔터' 또는 '방향키'와 같이 다음 액션을 취하기 위한 키를 입력했을 때 `clearComposing` 함수를
호출하여 강제로 composing 이 해제되도록 처리했습니다. 🙂 ㅋㅋ

![우회 처리 후 정상 동작하는 모습](media/ios-workaround.gif)
_모로 가도 서울만 가면 된다._
