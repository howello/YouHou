#!/usr/bin/env node
/**
 * 把 src/ 下的多个模块拼成单个油猴脚本。
 *
 * 用法：
 *   node build.js            构建一次
 *   node build.js --watch    监听 src/ 变化并自动构建
 *   node build.js --check    只校验产物是否与源码一致（CI / 提交前用）
 *
 * 原理：所有模块共享同一个 IIFE 作用域，因此模块之间直接引用函数/常量，
 *       不需要 import/export，也不产生额外运行时开销。
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// 脚本位于 script/ 下，项目根目录是其上一级
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const OUT_USER = path.join(ROOT, "api-monitor.user.js");
const OUT_META = path.join(ROOT, "api-monitor.meta.js");
const CSS_PLACEHOLDER = "__API_MONITOR_CSS__";

// 模块加载顺序（顶层 const 不会提升，顺序必须与依赖一致）
const ORDER = [
  "constants.js",   // 全局常量
  "crypto.js",      // 纯 JS 密码学（SHA-256 / AES-GCM / RSA-OAEP / DER）
  "config.js",      // 密钥配置、环境识别、会话与信封
  "crypto-view.js", // 加密字段识别、按需解密
  "field-crypto.js", // 字段级敏感字段加解密（cw/pw 业务算法）
  "console.js",     // 控制台拦截与日志
  "window.js",      // 状态图标 + 监控窗口 HTML/CSS/事件
  "ui/base.js",     // 详情抽屉开关、标签页、存储面板
  "ui/settings.js", // 设置面板（密钥配置）
  "ui/cryptotool.js", // 加解密工具 Tab（手动加解密）
  "capture.js",     // fetch / XHR 拦截
  "list.js",        // 历史持久化 + 请求列表
  "detail.js",      // 详情抽屉（三按钮、概要卡、标签页、JSON 树）
  "main.js",        // 清空历史 + 初始化入口
];

function readModule(name) {
  const file = path.join(SRC, name);
  if (!fs.existsSync(file)) {
    throw new Error("缺少模块：" + name);
  }
  let code = fs.readFileSync(file, "utf8").replace(/\s+$/, "");
  if (!code.trim()) throw new Error("模块为空：" + name);

  // 把外部 CSS 注入占位符（产物仍是单文件）
  if (code.indexOf(CSS_PLACEHOLDER) !== -1) {
    const cssFile = path.join(SRC, "ui", "styles.css");
    const rawCss = toLf(fs.readFileSync(cssFile, "utf8"));
    if (!rawCss.trim()) throw new Error("ui/styles.css 为空");
    // 统一缩进到模板内的 8 空格；首尾各留一个换行，避免挤在 <style> 标签后
    const css = rawCss
      .replace(/\s+$/, "")
      .split("\n")
      .map((line) => (line.trim() ? "          " + line.trim() : ""))
      .join("\n");
    code = code
      .split(CSS_PLACEHOLDER)
      .join("\n" + css + "\n        ");
  }

  return `\n  // ========== ${name} ==========\n${code}\n`;
}

function buildBody() {
  const parts = ORDER.map(readModule);
  return `(function () {\n  "use strict";\n${parts.join("")}})();\n`;
}

function render() {
  const header = fs
    .readFileSync(path.join(SRC, "header.txt"), "utf8")
    .replace(/\s+$/, "");
  const body = buildBody();

  // 语法校验：失败就不要覆盖已有产物
  try {
    new vm.Script(body, { filename: "bundle.js" });
  } catch (e) {
    throw new Error("语法错误：\n" + e.message);
  }

  return {
    header,
    user: header + "\n\n" + body,
    meta: header + "\n",
    version: (header.match(/@version\s+([\d.]+)/) || [])[1] || "?",
  };
}

// 统一输出 LF：Windows 与 Linux(CI) 产物保持一致，避免纯换行差异
function toLf(text) {
  return text.replace(/\r\n/g, "\n");
}

function write() {
  const r = render();
  fs.writeFileSync(OUT_USER, toLf(r.user), "utf8");
  fs.writeFileSync(OUT_META, toLf(r.meta), "utf8");
  const kb = (Buffer.byteLength(r.user, "utf8") / 1024).toFixed(1);
  console.log(`✓ v${r.version}  api-monitor.user.js  ${kb} KB`);
}

function check() {
  const r = render();
  const cur = fs.existsSync(OUT_USER)
    ? toLf(fs.readFileSync(OUT_USER, "utf8"))
    : "";
  if (cur !== toLf(r.user)) {
    console.error("✗ 产物与源码不一致，请执行：node build.js");
    process.exit(1);
  }
  console.log("✓ 产物与源码一致");
}

function watch() {
  write();
  let timer = null;
  const onChange = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        write();
      } catch (e) {
        console.error("✗", e.message);
      }
    }, 150);
  };
  fs.watch(SRC, { recursive: true }, onChange);
  fs.watch(path.join(SRC, "ui"), { recursive: true }, onChange);
  console.log("👀 监听 src/ 变化中（Ctrl+C 退出）…");
}

try {
  if (process.argv.includes("--check")) check();
  else if (process.argv.includes("--watch")) watch();
  else write();
} catch (e) {
  console.error("✗ " + e.message);
  process.exit(1);
}
