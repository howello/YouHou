#!/usr/bin/env node
/**
 * 版本号自增（CI 用）
 *
 * 规则：
 *   - 用户只维护第二位（minor），例如 2.12.0 → 2.13.0
 *   - 第三位（patch）由本脚本自动 +1，例如 2.13.0 → 2.13.1
 *
 * 基数选取：取「工作区 src/header.txt」与「git HEAD 的 src/header.txt」中
 * 较大的版本，避免用户没拉取 CI 提交时把版本改小。
 *
 * 输出：写回 src/header.txt；若存在 GITHUB_OUTPUT 则追加 version=xxx
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// 脚本位于 script/ 下，项目根目录是其上一级
const ROOT = path.resolve(__dirname, "..");
const HEADER = path.join(ROOT, "src", "header.txt");

function parseVersion(raw) {
  const m = String(raw || "").trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

function compare(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

function readVersion(text) {
  const m = String(text || "").match(/@version\s+([\w.\-]+)/);
  return m ? m[1] : null;
}

function readHeadVersion() {
  try {
    const repoRoot = execSync("git rev-parse --show-toplevel", {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const rel = path.relative(repoRoot, HEADER).split(path.sep).join("/");
    const text = execSync(`git show HEAD:"${rel}"`, {
      cwd: repoRoot,
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return readVersion(text);
  } catch (e) {
    return null; // 首次提交时 HEAD 里还没有该文件
  }
}

function main() {
  if (!fs.existsSync(HEADER)) {
    console.error("✗ 缺少 src/header.txt");
    process.exit(1);
  }

  // 统一换行符为 LF，避免 Windows 上写出 CRLF 与 CI 产生差异
  const headerText = fs.readFileSync(HEADER, "utf8").replace(/\r\n/g, "\n");
  const curRaw = readVersion(headerText);
  const prevRaw = readHeadVersion();
  const cur = parseVersion(curRaw);
  const prev = parseVersion(prevRaw);

  if (!cur && !prev) {
    console.error(`✗ 无法解析版本号（当前：${curRaw}，HEAD：${prevRaw}）`);
    process.exit(1);
  }

  let base;
  if (cur && prev) base = compare(cur, prev) > 0 ? cur : prev;
  else base = cur || prev;

  const next = `${base.major}.${base.minor}.${base.patch + 1}`;

  // 只替换 @version 那一行，保留文件其余内容与换行风格
  const updated = headerText.replace(/(@version\s+)[\w.\-]+/, `$1${next}`);
  fs.writeFileSync(HEADER, updated.replace(/\r\n/g, "\n"), "utf8");

  console.log(`✓ 版本 ${curRaw || "-"} → ${next}` + (prevRaw ? `（HEAD ${prevRaw}）` : ""));

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${next}\n`);
  }
}

main();
