import { toKebabCase } from "@/utils";

describe("toKebabCase", () => {
  test("successful conversion to kebab case", () => {
    expect(toKebabCase()).toBe("");
    expect(toKebabCase("lorEm")).toBe("lor-em");
    expect(toKebabCase("LOREM")).toBe("lorem");
    expect(toKebabCase("LOR-EM")).toBe("lor-em");
    expect(toKebabCase("lorem-ipsum")).toBe("lorem-ipsum");
    expect(toKebabCase("lorem ipsum")).toBe("lorem-ipsum");
    expect(toKebabCase("lorem_ipsum")).toBe("lorem-ipsum");
    expect(toKebabCase("lorem #ipsum")).toBe("lorem-ipsum");
    expect(toKebabCase("Lorem Ipsum Dolor")).toBe("lorem-ipsum-dolor");
  });
  test("한글 등 비 ASCII 이름도 슬러그가 된다", () => {
    expect(toKebabCase("트러블슈팅")).toBe("트러블슈팅");
    expect(toKebabCase("기술 공유")).toBe("기술-공유");
    expect(toKebabCase("디자인시스템 마이그레이션")).toBe(
      "디자인시스템-마이그레이션",
    );
    expect(toKebabCase("Next.js")).toBe("next-js");
  });
});
