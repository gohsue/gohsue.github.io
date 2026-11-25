#!/usr/bin/env node
/**
 * G1 — 금칙어 스캐너
 *
 * 블로그 `content/` 산출물에서 사내 자산 노출과 D-1 무기명 방침 위반을 찾는다.
 * 설계: archive-work(비공개) docs/2026-11-23-블로그-이관-design.md
 *
 *   node internal/scripts/scan-sensitive.js              # content/ 전체
 *   node internal/scripts/scan-sensitive.js a.md b.md    # 지정 파일 (lint-staged)
 *
 * 코드블록 내부와 frontmatter까지 전문 스캔한다 (스펙 §2.4 R1·R4).
 * 실제 유출 사고가 코드블록 안에서 났기 때문에 마크다운 파싱 없이 원문 그대로 본다.
 *
 * 예외:
 *   - allowed 패턴(출처 링크 등)은 허용 — 본문은 무기명, 출처 표기는 예외
 *   - 줄에 `g1-allow` 가 있으면 그 줄은 건너뛴다
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const CONTENT_DIR = path.join(ROOT, "content");

const PATTERNS_FILE = path.join(__dirname, "sensitive-patterns.json");

/**
 * 패턴은 이 저장소에 두지 않는다.
 *
 * 블로그 저장소는 공개돼 있다. 금칙어 목록을 커밋하면 목록 자체가, 숨기려던 것을
 * 한곳에 모아 공개하는 꼴이 된다. 글마다 흩어진 조각보다 정리된 목록이 더 위험하다.
 * 정본은 비공개 저장소(archive-work/g1-sensitive-patterns.json)에 둔다.
 *
 * 패턴 파일이 없으면 통과시키지 않고 실패한다. 조용히 무력화되는 안전망은
 * 없는 것보다 나쁘다 — 2026-11-23 husky 훅이 정확히 그 상태였다.
 */
function loadPatterns() {
  if (!fs.existsSync(PATTERNS_FILE)) {
    console.error(
      "\nG1 패턴 파일이 없습니다: internal/scripts/sensitive-patterns.json",
    );
    console.error("비공개 저장소에서 복사하세요:");
    console.error(
      "  cp <archive-work>/g1-sensitive-patterns.json internal/scripts/sensitive-patterns.json",
    );
    console.error("형식은 sensitive-patterns.example.json 참고.\n");
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(PATTERNS_FILE, "utf8"));
  const compile = (list) =>
    (list || []).map(({ re, flags, hint }) => ({
      re: new RegExp(re, flags || "g"),
      hint,
    }));

  return {
    allowed: (raw.allowed || []).map((re) => new RegExp(re, "gi")),
    leak: compile(raw.leak),
    tone: compile(raw.tone),
    toneExemptCategories: raw.toneExemptCategories || [],
  };
}

/**
 * allowed — 출처 링크 등 허용 패턴. 스캔 전에 마스킹한다.
 * leak    — 회사가 공개한 적 없는 자산. 노출 시 히스토리 재작성 대상 (스펙 §2.7).
 * tone    — 회사가 이미 공개한 용어. 유출은 아니나 D-1 무기명 방침에 따라 일반화 (스펙 §2.1).
 */
const {
  allowed: ALLOWED,
  leak: LEAK,
  tone: TONE,
  toneExemptCategories: TONE_EXEMPT,
} = loadPatterns();

/**
 * 회고처럼 본인과 동료 이름을 살려 쓰는 글은 무기명(D-1)이 성립하지 않는다.
 * 그런 카테고리는 TONE 검사만 면제하고 LEAK 검사는 그대로 받는다.
 */
function isToneExempt(text) {
  const fm = text.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) return false;
  const category = fm[1].match(/^category:\s*"?([^"\n]+)"?/m);
  return category ? TONE_EXEMPT.includes(category[1].trim()) : false;
}

function collectFiles(args) {
  if (args.length > 0) {
    return args
      .map((f) => path.resolve(ROOT, f))
      .filter((f) => f.endsWith(".md") && fs.existsSync(f));
  }
  if (!fs.existsSync(CONTENT_DIR)) return [];

  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".md")) out.push(full);
    }
  };
  walk(CONTENT_DIR);
  return out;
}

/** 허용 패턴을 같은 길이의 공백으로 치환해 열 번호를 보존한다. */
function maskAllowed(line) {
  let masked = line;
  for (const re of ALLOWED) {
    masked = masked.replace(re, (m) => " ".repeat(m.length));
  }
  return masked;
}

function scanFile(file) {
  const findings = [];
  const raw = fs.readFileSync(file, "utf8");
  const toneExempt = isToneExempt(raw);
  const lines = raw.split("\n");

  lines.forEach((raw, i) => {
    if (raw.includes("g1-allow")) return;

    let line = maskAllowed(raw);

    // LEAK 먼저 검사하고 매치 구간을 지워, TONE 패턴과 중복 보고되지 않게 한다.
    for (const { re, hint } of LEAK) {
      line = line.replace(new RegExp(re.source, re.flags), (m, offset) => {
        findings.push({
          line: i + 1,
          col: offset + 1,
          match: m,
          hint,
          tier: "LEAK",
        });
        return " ".repeat(m.length);
      });
    }
    for (const { re, hint } of toneExempt ? [] : TONE) {
      line = line.replace(new RegExp(re.source, re.flags), (m, offset) => {
        findings.push({
          line: i + 1,
          col: offset + 1,
          match: m,
          hint,
          tier: "TONE",
        });
        return " ".repeat(m.length);
      });
    }
  });

  return findings.sort((a, b) => a.line - b.line || a.col - b.col);
}

function main() {
  const files = collectFiles(process.argv.slice(2));
  const results = files
    .map((file) => ({ file, findings: scanFile(file) }))
    .filter(({ findings }) => findings.length > 0);

  if (results.length === 0) {
    console.log(`G1 금칙어 스캔 통과 — ${files.length}개 파일`);
    return 0;
  }

  let leaks = 0;
  let tones = 0;

  console.error("\nG1 금칙어 스캔 실패\n");
  for (const { file, findings } of results) {
    console.error(path.relative(ROOT, file));
    for (const f of findings) {
      if (f.tier === "LEAK") leaks++;
      else tones++;
      const loc = `${f.line}:${f.col}`.padEnd(9);
      console.error(`  ${loc} [${f.tier}] ${f.match}  → ${f.hint}`);
    }
    console.error("");
  }

  console.error(`LEAK ${leaks}건 · TONE ${tones}건`);
  if (leaks > 0) {
    console.error(
      "LEAK 은 회사가 공개한 적 없는 자산입니다. 이미 푸시됐다면 커밋 히스토리 재작성을 검토하세요 (스펙 §2.7).",
    );
  }
  console.error("의도한 노출이면 해당 줄에 `g1-allow` 주석을 남기세요.\n");
  return 1;
}

process.exit(main());
