/**
 * 카테고리·태그 이름을 URL 슬러그로 바꾼다.
 *
 * 마지막 분기 `[^\p{ASCII}\s]+` 는 한글처럼 ASCII 가 아닌 글자를 통째로 받는다.
 * 이게 없으면 한글 이름이 빈 문자열이 되어 `/category/` 같은 경로가 만들어진다.
 *
 * 페이지 경로를 만드는 internal/gatsby/utils/to-kebab-case.ts 가 이 파일을
 * 그대로 다시 내보낸다. 두 곳이 어긋나면 링크와 실제 페이지 경로가 달라진다.
 */
const toKebabCase = (str: string = ""): string =>
  str
    .match(
      /[A-Z]{2,}(?=[A-Z][a-z]+[0-9]*|\b)|[A-Z]?[a-z]+[0-9]*|[A-Z]|[0-9]+|[^\p{ASCII}\s]+/gu,
    )
    ?.map((word) => word.toLowerCase())
    .join("-") || "";

export default toKebabCase;
