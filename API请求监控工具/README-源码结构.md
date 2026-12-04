# 源码结构与构建

## 为什么分模块

单文件 `api-monitor.user.js` 已有 6600+ 行，改一处容易误伤别处。因此源码拆到 `src/`，
构建后仍然是**单个** `api-monitor.user.js`——油猴只认这一个文件，`@downloadURL` 也指向它。

## 目录

```
API请求监控工具/
├── src/
│   ├── header.txt        油猴元数据（版本号唯一来源）
│   ├── constants.js      全局常量
│   ├── crypto.js         纯 JS 密码学：SHA-256 / AES-256-GCM / RSA-OAEP / DER
│   ├── config.js         密钥配置、环境识别、会话与信封
│   ├── crypto-view.js    加密字段识别、按需解密
│   ├── console.js        控制台拦截与日志
│   ├── window.js         状态图标 + 监控窗口骨架
│   ├── ui/
│   │   ├── styles.css    监控窗口全部样式
│   │   ├── base.js       抽屉开关、标签页、存储面板、控制台视图
│   │   └── settings.js   设置面板（四把密钥）
│   ├── capture.js        fetch / XHR 拦截
│   ├── list.js           历史持久化 + 请求列表
│   ├── detail.js         详情抽屉（三按钮、JSON 树、表单）
│   └── main.js           清空历史 + 初始化入口
├── build.js              构建脚本（零依赖）
├── package.json
├── api-monitor.user.js   ← 产物（勿手改）
└── api-monitor.meta.js   ← 产物（勿手改）
```

## 构建

```bash
node build.js            # 构建一次
node build.js --watch    # 监听 src/ 变化，保存即构建
node build.js --check     # 只校验产物与源码是否一致（CI / 提交前）
npm run build            # 同上（package.json 里已有脚本）
npm run watch
npm run check
```

产物由三部分组成：

```
header.txt（==UserScript== 元数据）
  +
(function () {
  "use strict";
  // 按 ORDER 依次拼接各模块
})();
```

`build.js` 会：
1. 按 `ORDER` 拼模块（`src/ui/styles.css` 注入到 `window.js` 的 CSS 占位符）
2. 用 `vm.Script` 做语法校验，**失败就不覆盖已有产物**
3. 同步生成 `api-monitor.meta.js`

## 改代码时的注意事项

| 事项 | 说明 |
|---|---|
| 模块顺序 | `ORDER` 里靠前的先执行。顶层 `const`/`let` 不会提升，被依赖的必须排前面 |
| 共享作用域 | 所有模块在同一个 IIFE 内，函数直接互相调用；**不要重复声明同名顶层变量** |
| 版本号 | 只改 `src/header.txt` 的 `@version`，build 会自动同步到 `.meta.js` |
| 样式 | 改 `src/ui/styles.css`，不要直接改产物里的 `<style>` |
| 提交前 | 跑一次 `npm run check`，避免忘记构建导致线上是旧代码 |

## 发布与 CI

油猴通过 `@downloadURL` 拉取 raw 文件，所以**产物必须提交进仓库**。

### 自动流程（GitHub Actions）

`.github/workflows/build-userscript.yml` 在 **master / main 分支** 收到涉及
`src/**`、`build.js`、`backup.js`、`package.json` 的提交时自动执行：

1. **备份**：把 `HEAD` 里的旧产物存到 `backup/api-monitor.user.js.<旧版本号>`
2. **构建**：`node build.js` 生成新的 `api-monitor.user.js` / `.meta.js`
3. **校验**：`node build.js --check` 确保产物与源码一致
4. **提交**：把新产物与备份一起提交，commit message 带 `[skip ci]` 防止循环

无变化时不会产生空提交。也支持在 Actions 页面手动触发（`workflow_dispatch`）。

### 手动流程（等价）

```bash
cd API请求监控工具
node backup.js --from-git    # 1. 备份上一版（从 git HEAD 取）
node build.js                # 2. 构建
node build.js --check        # 3. 校验
cd ..
git add "API请求监控工具/api-monitor.user.js" \
        "API请求监控工具/api-monitor.meta.js" \
        "API请求监控工具/backup"
git commit -m "feat: xxx（2.x.x）"
git push
```

### 提交前自检

```bash
npm run precommit     # 构建 + 校验，不会提交
node precommit-check.js --install   # 安装为 git pre-commit hook，自动执行
```

## 备份目录

```
backup/
├── api-monitor.user.js.2.8.6     ← CI 首次运行时备份的旧版本
├── api-monitor.user.js.2.12.0
└── ...
```

每个版本只备份一次（同名跳过），回滚时直接取出对应文件即可。
