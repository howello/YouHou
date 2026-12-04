  // API请求历史记录
  let requestHistory = [];
  // 历史记录最大保存数量
  const MAX_HISTORY_SIZE = 100;
  // 列表/控制台 DOM 显示上限（内存历史另计）
  const REQUEST_LIST_VIEW_MAX = 50;
  const CONSOLE_VIEW_MAX = 200;
  const CONSOLE_MEM_MAX = 800;
  // 历史落盘 debounce 与大 body 截断（仅磁盘；内存保留完整 body）
  const HISTORY_PERSIST_DEBOUNCE_MS = 800;
  const BODY_PERSIST_MAX_CHARS = 51200;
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
  // 控制台日志历史
  let consoleLogs = [];
  // 控制台日志短窗口去重（type+content，约 50ms）
  let lastConsoleDedupKey = "";
  let lastConsoleDedupAt = 0;
  const CONSOLE_DEDUP_MS = 50;
  // 原始console方法
  let originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug,
  };
  // 监控URL关键字列表
  let monitorKeywords = [];
