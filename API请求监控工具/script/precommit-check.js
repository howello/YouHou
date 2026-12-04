#!/usr/bin/env node
/**
 * 提交前本地自检：等价于 CI 的构建 + 校验，但不会自动提交。
 * 用法：node script/precommit-check.js
 *
 * 通过安装为 git hook 可自动执行：
 *   node script/precommit-check.js --install
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// 脚本位于 script/ 下，项目根目录是其上一级
const ROOT = path.resolve(__dirname, "..");

function run(cmd) {
  execSync(cmd, { cwd: ROOT, stdio: "inherit" });
}

function installHook() {
  const hookPath = execSync("git rev-parse --git-path hooks/pre-commit", {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  const abs = path.isAbsolute(hookPath) ? hookPath : path.join(ROOT, hookPath);
  const script = `#!/bin/sh
# 由 script/precommit-check.js --install 生成
# 提交前确认产物与源码一致（不一致则构建，并把产物一起加入本次提交）
cd "$(git rev-parse --show-toplevel)/API请求监控工具" || exit 0
node script/build.js || exit 1
cd ..
git add "API请求监控工具/api-monitor.user.js" "API请求监控工具/api-monitor.meta.js"
`;
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, script, "utf8");
  try {
    fs.chmodSync(abs, 0o755);
  } catch (e) {
    /* Windows 上可能忽略 */
  }
  console.log("✓ 已安装 pre-commit hook：" + abs);
}

if (process.argv.includes("--install")) {
  installHook();
} else {
  console.log("▶ 构建…");
  run("node script/build.js");
  console.log("▶ 校验…");
  run("node script/build.js --check");
  console.log("\n✓ 通过。可以提交了（记得把产物一起 add）");
}
