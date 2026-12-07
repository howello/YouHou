  // API请求历史记录
  let requestHistory = [];
  // 历史记录最大保存数量
  const MAX_HISTORY_SIZE = 100;
  // 列表展示上限：与历史容量一致，避免“存了 100 条却只能看前 50 条”
  const REQUEST_LIST_VIEW_MAX = MAX_HISTORY_SIZE;
  const CONSOLE_VIEW_MAX = 300;
  const CONSOLE_MEM_MAX = 800;
  // 历史落盘 debounce 与大 body 截断（仅磁盘；内存保留完整 body）
  const HISTORY_PERSIST_DEBOUNCE_MS = 800;
  const BODY_PERSIST_MAX_CHARS = 51200;
  // 单次落盘总预算：100 条 × 50KB 时最坏可达 10MB，会周期性阻塞主线程。
  // 超出预算的条目按「请求+响应合计」继续截断。
  const HISTORY_PERSIST_TOTAL_MAX_CHARS = 2 * 1024 * 1024;
  // Base64 DFS 扫描上限
  const BASE64_MAX_DEPTH = 8;
  const BASE64_MAX_FIELDS = 200;
  const BASE64_MIN_LEN = 100;
  // 加密字段关键字（encData / encKey）：命中即视为密文，不参与 Base64 文件识别
  const ENC_FIELD_KEYWORDS = ["encdata", "enckey"];
  // JSON 树渲染上限（避免超大对象阻塞 UI）
  const JSON_VIEW_MAX_NODES = 3000;
  const JSON_VIEW_MAX_ARRAY_ITEMS = 200;
  const JSON_VIEW_COLLAPSE_DEPTH = 2;
  const JSON_INLINE_STRING_MAX = 400;
  // 响应体采集上限（超出后截断并标注，避免历史体积膨胀）
  const RESPONSE_BODY_MAX_CHARS = 500000;
  let historyPersistTimer = null;
  // 是否开始监控
  let isMonitoring = false;
  // 原始fetch和XMLHttpRequest方法
  let originalFetch = window.fetch;
  let originalXHROpen = XMLHttpRequest.prototype.open;
  let originalXHRSend = XMLHttpRequest.prototype.send;
  // 详情抽屉渲染状态（detail.js 使用；ui/base.js 关闭抽屉时需要清空）
  let detailViewState = null;
  // 控制台日志历史
  let consoleLogs = [];
  // 控制台日志批量渲染缓冲（避免每条日志一次 setTimeout / 一次全量过滤）
  let pendingConsoleLogs = [];
  let consoleFlushScheduled = false;
  const CONSOLE_FLUSH_DELAY_MS = 50;
  // 控制台日志短窗口去重（type+content，约 50ms）
  let lastConsoleDedupKey = "";
  let lastConsoleDedupAt = 0;
  const CONSOLE_DEDUP_MS = 50;
  // 原始console方法：按实际存在的方法动态收录，避免拦截 console.trace 等
  // 未收录方法时调用 undefined.apply 抛错，也避免 `if (originalConsole.x)` 永远为假。
  const CONSOLE_INTERCEPT_METHODS = [
    "log", "error", "warn", "info", "debug", "trace",
    "table", "time", "timeEnd", "timeLog", "count", "countReset",
    "group", "groupCollapsed", "groupEnd", "clear", "assert",
    "dir", "dirxml", "profile", "profileEnd", "timeStamp",
  ];
  const originalConsole = {};
  CONSOLE_INTERCEPT_METHODS.forEach((method) => {
    if (typeof console[method] === "function") {
      originalConsole[method] = console[method];
    }
  });
  // 监控URL关键字列表
  let monitorKeywords = [];
