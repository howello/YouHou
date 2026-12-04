#!/usr/bin/env node
/**
 * 备份当前产物到 backup/，文件名带版本号。
 *
 * 用法：
 *   node backup.js            备份当前 api-monitor.user.js
 *   node backup.js --from-git 从 git HEAD 取上一版产物再备份（CI 用：
 *                             这样备份的是「本次提交之前的线上版本」）
 *
 * 命名：backup/api-monitor.user.js.<版本号>
 * 若同名文件已存在则跳过（避免重复备份同一版本）。
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// 脚本位于 script/ 下，项目根目录是其上一级
const ROOT = path.resolve(__dirname, "..");
const BACKUP_DIR = path.join(ROOT, "backup");
const TARGET = path.join(ROOT, "api-monitor.user.js");

function readVersion(text) {
  const m = text.match(/@version\s+([\w.\-]+)/);
  return m ? m[1] : null;
}

function main() {
  const fromGit = process.argv.includes("--from-git");
  let content = "";

  if (fromGit) {
    try {
      // 取「当前 HEAD 里的旧产物」——CI 检出后、构建前调用
      content = execSync("git show HEAD:\"API请求监控工具/api-monitor.user.js\"", {
        cwd: path.resolve(ROOT, ".."), // 仓库根 = 项目根上一级
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch (e) {
      console.log("· HEAD 中没有历史产物（首次提交），跳过备份");
      return;
    }
  } else {
    if (!fs.existsSync(TARGET)) {
      console.log("· 没有产物文件，跳过备份");
      return;
    }
    content = fs.readFileSync(TARGET, "utf8");
  }

  const version = readVersion(content);
  if (!version) {
    console.log("· 无法读取版本号，跳过备份");
    return;
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const name = `api-monitor.user.js.${version}`;
  const dest = path.join(BACKUP_DIR, name);

  if (fs.existsSync(dest)) {
    console.log(`· ${name} 已存在，跳过`);
    return;
  }

  fs.writeFileSync(dest, content, "utf8");
  console.log(`✓ 已备份 ${name}`);
}

main();
