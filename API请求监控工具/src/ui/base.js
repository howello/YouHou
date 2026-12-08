  // 控制台筛选状态（增量渲染与全量过滤共用；提前声明避免 TDZ）
  let consoleFilterType = "all";
  let consoleSearchText = "";

  // 打开/关闭请求详情抽屉（从右向左）
  function openDetailDrawer() {
    if (!monitorWindow || monitorWindow.closed) return;
    const panel = monitorWindow.document.getElementById("api-detail-panel");
    const mask = monitorWindow.document.getElementById("api-detail-mask");
    if (panel) panel.classList.add("open");
    if (mask) mask.classList.add("open");
  }

  function closeDetailDrawer() {
    // 关闭时丢弃详情渲染状态，避免之后对已关闭的抽屉做局部刷新
    detailViewState = null;
    if (!monitorWindow || monitorWindow.closed) {
      currentlyOpenRequestId = null;
      return;
    }
    const panel = monitorWindow.document.getElementById("api-detail-panel");
    const mask = monitorWindow.document.getElementById("api-detail-mask");
    if (panel) panel.classList.remove("open");
    if (mask) mask.classList.remove("open");
    currentlyOpenRequestId = null;
    updateRequestList();
  }

  // 切换标签页 - 暴露到window对象上以便监控窗口访问
  function switchTab(tabName) {
    if (!monitorWindow || monitorWindow.closed) return;

    const apiTab = monitorWindow.document.getElementById("api-tab");
    const consoleTab = monitorWindow.document.getElementById("console-tab");
    const localStorageTab =
      monitorWindow.document.getElementById("localstorage-tab");
    const sessionStorageTab =
      monitorWindow.document.getElementById("sessionstorage-tab");
    const cookieTab = monitorWindow.document.getElementById("cookie-tab");
    const cryptoToolTab =
      monitorWindow.document.getElementById("cryptotool-tab");

    const apiList = monitorWindow.document.getElementById("api-request-list");
    const consolePanel = monitorWindow.document.getElementById("console-panel");
    const localStoragePanel =
      monitorWindow.document.getElementById("localstorage-panel");
    const sessionStoragePanel = monitorWindow.document.getElementById(
      "sessionstorage-panel"
    );
    const cookiePanel = monitorWindow.document.getElementById("cookie-panel");
    const cryptoToolPanel =
      monitorWindow.document.getElementById("cryptotool-panel");
    const apiPanel = apiList ? apiList.parentElement : null;

    // 重置所有标签和面板
    [apiTab, consoleTab, localStorageTab, sessionStorageTab, cookieTab, cryptoToolTab]
      .forEach((el) => el && el.classList.remove("active"));

    // 隐藏所有面板
    if (apiPanel) apiPanel.style.display = "none";
    [consolePanel, localStoragePanel, sessionStoragePanel, cookiePanel, cryptoToolPanel]
      .forEach((el) => el && (el.style.display = "none"));

    // 根据标签名显示对应内容
    if (tabName === "api") {
      apiTab.classList.add("active");
      if (apiPanel) apiPanel.style.display = "flex";
    } else if (tabName === "console") {
      consoleTab.classList.add("active");
      consolePanel.style.display = "flex";
      updateConsoleLogs();
    } else if (tabName === "localstorage") {
      localStorageTab.classList.add("active");
      // storage-panel 依赖 flex 列布局填满高度
      localStoragePanel.style.display = "flex";
      updateLocalStorageDisplay();
    } else if (tabName === "sessionstorage") {
      sessionStorageTab.classList.add("active");
      sessionStoragePanel.style.display = "flex";
      updateSessionStorageDisplay();
    } else if (tabName === "cookie") {
      cookieTab.classList.add("active");
      cookiePanel.style.display = "flex";
      updateCookieDisplay();
    } else if (tabName === "cryptotool") {
      cryptoToolTab.classList.add("active");
      cryptoToolPanel.style.display = "flex";
      updateCryptoToolEnvBadge();
    }
  }

  // 将switchTab函数暴露到window对象上
  window.switchTab = switchTab;

  // 创建 KV 值展示节点（对象 pretty JSON，其它 String；超过 3 行默认折叠）
  const STORAGE_VALUE_COLLAPSE_LINES = 3;

  function createExpandableValue(monitorWindow, value) {
    const isObject = value && typeof value === "object";
    const fullValueText = isObject ? JSON.stringify(value, null, 2) : String(value);
    const lines = fullValueText.split("\n");
    const needsCollapse = lines.length > STORAGE_VALUE_COLLAPSE_LINES;

    const wrapper = monitorWindow.document.createElement("div");
    const pre = monitorWindow.document.createElement("pre");
    pre.style.cssText =
      "margin:0;white-space:pre-wrap;word-break:break-all;font-family:monospace;font-size:12px;";

    if (!needsCollapse) {
      pre.textContent = fullValueText;
      wrapper.appendChild(pre);
      return wrapper;
    }

    const collapsedText =
      lines.slice(0, STORAGE_VALUE_COLLAPSE_LINES).join("\n") + "\n…";
    let expanded = false;
    pre.textContent = collapsedText;
    pre.style.cursor = "pointer";
    pre.title = "点击展开/收起";

    const toggleBtn = monitorWindow.document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = "展开全部";
    toggleBtn.style.cssText =
      "margin-top:4px;padding:2px 8px;font-size:12px;border:1px solid #ddd;border-radius:4px;background:#f5f5f5;color:#333;cursor:pointer;";

    const sync = () => {
      pre.textContent = expanded ? fullValueText : collapsedText;
      toggleBtn.textContent = expanded ? "收起" : "展开全部";
    };

    const toggle = (e) => {
      if (e) e.stopPropagation();
      expanded = !expanded;
      sync();
    };

    pre.addEventListener("click", toggle);
    toggleBtn.addEventListener("click", toggle);

    wrapper.appendChild(pre);
    wrapper.appendChild(toggleBtn);
    return wrapper;
  }

  // 值的类型标签（存储面板用）
  function storageValueKind(value) {
    if (value === null) return { label: "null", cls: "null" };
    if (Array.isArray(value)) return { label: "Array(" + value.length + ")", cls: "array" };
    if (typeof value === "object") {
      return { label: "Object(" + Object.keys(value).length + ")", cls: "object" };
    }
    if (typeof value === "number") return { label: "Number", cls: "number" };
    if (typeof value === "boolean") return { label: "Boolean", cls: "boolean" };
    const text = String(value == null ? "" : value);
    if (looksLikeBase64File(text)) return { label: "Base64", cls: "binary" };
    if (text.length > 200) return { label: "Text(" + text.length + ")", cls: "text" };
    return { label: "String", cls: "text" };
  }

  // 存储面板：单条键值卡片（可折叠 + 复制 + 搜索高亮）
  function buildStorageRow(doc, key, value, contextUrl) {
    const row = doc.createElement("div");
    row.className = "kv-row";

    const head = doc.createElement("div");
    head.className = "kv-head";

    const keyEl = doc.createElement("span");
    keyEl.className = "kv-key";
    keyEl.textContent = key;
    keyEl.title = key;
    head.appendChild(keyEl);

    const kind = storageValueKind(value);
    const kindEl = doc.createElement("span");
    kindEl.className = "kv-kind " + kind.cls;
    kindEl.textContent = kind.label;
    head.appendChild(kindEl);

    const sizeEl = doc.createElement("span");
    sizeEl.className = "kv-size";
    const rawText =
      value && typeof value === "object" ? JSON.stringify(value, null, 2) : String(value == null ? "" : value);
    sizeEl.textContent = formatBytesSize(rawText.length);
    head.appendChild(sizeEl);

    const copyBtn = doc.createElement("button");
    copyBtn.className = "kv-copy";
    copyBtn.textContent = "复制";
    copyBtn.title = "复制该值";
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyTextToMonitor(rawText);
    });
    head.appendChild(copyBtn);

    const toggleEl = doc.createElement("span");
    toggleEl.className = "kv-toggle";
    toggleEl.textContent = "▾";
    head.appendChild(toggleEl);

    const bodyEl = doc.createElement("div");
    bodyEl.className = "kv-body";
    if (value && typeof value === "object") {
      try {
        bodyEl.appendChild(createJsonTree(doc, value, { contextUrl: contextUrl }));
      } catch (e) {
        const pre = doc.createElement("pre");
        pre.textContent = rawText;
        bodyEl.appendChild(pre);
      }
    } else if (typeof value === "string" && isFieldDecryptable(key, value, contextUrl)) {
      // 存储项本身就是敏感字段（如 localStorage.accessToken = 密文）
      const row2 = doc.createElement("div");
      row2.className = "kv-field-wrap";
      const valueSpan = doc.createElement("span");
      valueSpan.className = "jt-string jt-field-cipher";
      valueSpan.textContent = JSON.stringify(value);
      row2.appendChild(valueSpan);

      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "jt-field-btn";
      btn.textContent = "解密";
      btn.title = "解密该敏感字段（" + matchFieldRule(key).label + "）";
      let decrypted = false;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!decrypted) {
          const r = decryptFieldValue(key, value, contextUrl);
          if (!r.ok) {
            btn.textContent = "解密失败";
            btn.className = "jt-field-btn is-error";
            btn.title = r.error;
            appToast(r.error, "error");
            return;
          }
          valueSpan.textContent = JSON.stringify(r.plain);
          valueSpan.className = "jt-string jt-field-plain";
          valueSpan.title = "已解密（" + r.label + "）";
          btn.textContent = "还原";
          btn.className = "jt-field-btn is-plain";
          decrypted = true;
        } else {
          valueSpan.textContent = JSON.stringify(value);
          valueSpan.className = "jt-string jt-field-cipher";
          btn.textContent = "解密";
          btn.className = "jt-field-btn";
          decrypted = false;
        }
      });
      row2.appendChild(btn);
      bodyEl.appendChild(row2);
    } else {
      const pre = doc.createElement("pre");
      pre.textContent = rawText || "(空字符串)";
      if (!rawText) pre.className = "kv-empty-value";
      bodyEl.appendChild(pre);
    }

    const collapsedByDefault = rawText.length > 300;
    if (!collapsedByDefault) row.classList.add("is-open");
    toggleEl.textContent = collapsedByDefault ? "▸" : "▾";

    head.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("button")) return;
      const open = row.classList.toggle("is-open");
      toggleEl.textContent = open ? "▾" : "▸";
    });

    row.appendChild(head);
    row.appendChild(bodyEl);
    row.dataset.search = (key + " " + rawText.slice(0, 500)).toLowerCase();
    return row;
  }

  // 存储面板错误提示（错误信息来自浏览器，走 textContent 避免注入）
  function renderStorageError(contentElement, prefix, error) {
    contentElement.innerHTML = "";
    const box = monitorWindow.document.createElement("div");
    box.style.cssText = "color:#f44336;padding:10px;word-break:break-all;";
    box.textContent = prefix + ": " + (error && error.message ? error.message : String(error));
    contentElement.appendChild(box);
  }

  /**
   * 公共存储面板渲染（LocalStorage / SessionStorage / Cookie 共用）
   * options: { emptyText, note, source }
   */
  function renderKeyValueTable(monitorWindow, contentElement, data, emptyText, options) {
    options = options || {};
    const doc = monitorWindow.document;
    contentElement.innerHTML = "";

    const entries = data && typeof data === "object" ? Object.entries(data) : [];
    if (entries.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "api-empty-state";
      const icon = doc.createElement("div");
      icon.className = "icon";
      icon.textContent = "🗂️";
      const title = doc.createElement("div");
      title.className = "title";
      title.textContent = emptyText || "暂无数据";
      empty.appendChild(icon);
      empty.appendChild(title);
      contentElement.appendChild(empty);
      return;
    }

    // 工具栏：计数 + 搜索
    const bar = doc.createElement("div");
    bar.className = "kv-toolbar";
    const countEl = doc.createElement("span");
    countEl.className = "kv-count";
    countEl.textContent = "共 " + entries.length + " 项";
    bar.appendChild(countEl);

    const searchWrap = doc.createElement("div");
    searchWrap.className = "kv-search";
    const searchInput = doc.createElement("input");
    searchInput.type = "text";
    searchInput.placeholder = "搜索键或值…";
    const clearBtn = doc.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "kv-search-clear";
    clearBtn.textContent = "×";
    clearBtn.title = "清空搜索";
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(clearBtn);
    bar.appendChild(searchWrap);
    contentElement.appendChild(bar);

    if (options.note) {
      const note = doc.createElement("div");
      note.className = "kv-note";
      note.textContent = options.note;
      contentElement.appendChild(note);
    }

    // 存储面板按「当前打开页面」的地址判断用个人还是单位密钥
    const storageContextUrl = currentFieldContextUrl();
    const list = doc.createElement("div");
    list.className = "kv-list";
    entries.forEach(([key, value]) => {
      list.appendChild(buildStorageRow(doc, key, value, storageContextUrl));
    });
    contentElement.appendChild(list);

    const emptySearch = doc.createElement("div");
    emptySearch.className = "kv-no-result";
    emptySearch.textContent = "没有匹配的键值";
    emptySearch.style.display = "none";
    contentElement.appendChild(emptySearch);

    const applyFilter = () => {
      const q = searchInput.value.trim().toLowerCase();
      let shown = 0;
      Array.prototype.forEach.call(list.children, (row) => {
        const hit = !q || (row.dataset.search || "").indexOf(q) !== -1;
        row.style.display = hit ? "" : "none";
        if (hit) shown++;
      });
      emptySearch.style.display = shown === 0 ? "" : "none";
      countEl.textContent = q ? "匹配 " + shown + " / " + entries.length + " 项" : "共 " + entries.length + " 项";
    };
    searchInput.addEventListener("input", applyFilter);
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      applyFilter();
      searchInput.focus();
    });
  }

  // 更新LocalStorage显示
  function updateLocalStorageDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement = monitorWindow.document.getElementById(
        "localstorage-content"
      );

      const localStorageData = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        try {
          localStorageData[key] = JSON.parse(localStorage.getItem(key));
        } catch (e) {
          localStorageData[key] = localStorage.getItem(key);
        }
      }

      renderKeyValueTable(
        monitorWindow,
        contentElement,
        localStorageData,
        "LocalStorage 为空",
        { note: "当前域永久存储；JSON 值已自动解析为可折叠树。" }
      );
    } catch (error) {
      const contentElement = monitorWindow.document.getElementById(
        "localstorage-content"
      );
      renderStorageError(contentElement, "获取 LocalStorage 失败", error);
    }
  }

  // 更新SessionStorage显示
  function updateSessionStorageDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement = monitorWindow.document.getElementById(
        "sessionstorage-content"
      );

      const sessionStorageData = {};
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        try {
          sessionStorageData[key] = JSON.parse(sessionStorage.getItem(key));
        } catch (e) {
          sessionStorageData[key] = sessionStorage.getItem(key);
        }
      }

      renderKeyValueTable(
        monitorWindow,
        contentElement,
        sessionStorageData,
        "SessionStorage 为空",
        { note: "当前标签页会话存储，关闭标签页后清空。" }
      );
    } catch (error) {
      const contentElement = monitorWindow.document.getElementById(
        "sessionstorage-content"
      );
      renderStorageError(contentElement, "获取 SessionStorage 失败", error);
    }
  }

  // 更新Cookie显示
  function updateCookieDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement =
        monitorWindow.document.getElementById("cookie-content");

      const cookies = document.cookie.split(";");
      const cookieData = {};

      cookies.forEach((cookie) => {
        const parts = cookie.split("=");
        if (parts.length >= 2) {
          const key = parts[0].trim();
          const value = parts.slice(1).join("=").trim();
          try {
            // 尝试解码并解析JSON
            const decodedValue = decodeURIComponent(value);
            try {
              cookieData[key] = JSON.parse(decodedValue);
            } catch (e) {
              cookieData[key] = decodedValue;
            }
          } catch (e) {
            cookieData[key] = value;
          }
        }
      });

      renderKeyValueTable(monitorWindow, contentElement, cookieData, "Cookie 为空", {
        note: "仅显示可被脚本读取的 Cookie（HttpOnly 不可见）。",
      });
    } catch (error) {
      const contentElement =
        monitorWindow.document.getElementById("cookie-content");
      renderStorageError(contentElement, "获取 Cookie 失败", error);
    }
  }

  // 构建单条控制台日志 DOM 节点
  // 控制台日志类型配色（与 DevTools 语义对齐）
  const CONSOLE_TYPE_STYLE = {
    log: { cls: "log", label: "LOG" },
    info: { cls: "info", label: "INFO" },
    warn: { cls: "warn", label: "WARN" },
    error: { cls: "error", label: "ERROR" },
    debug: { cls: "debug", label: "DEBUG" },
    trace: { cls: "debug", label: "TRACE" },
    table: { cls: "info", label: "TABLE" },
    dir: { cls: "info", label: "DIR" },
    dirxml: { cls: "info", label: "DIRXML" },
    group: { cls: "debug", label: "GROUP" },
    groupCollapsed: { cls: "debug", label: "GROUP" },
    groupEnd: { cls: "debug", label: "END" },
    time: { cls: "debug", label: "TIME" },
    timeEnd: { cls: "debug", label: "TIME" },
    timeLog: { cls: "debug", label: "TIME" },
    count: { cls: "debug", label: "COUNT" },
    countReset: { cls: "debug", label: "COUNT" },
    assert: { cls: "error", label: "ASSERT" },
    clear: { cls: "debug", label: "CLEAR" },
    profile: { cls: "debug", label: "PROFILE" },
    profileEnd: { cls: "debug", label: "PROFILE" },
    timeStamp: { cls: "debug", label: "STAMP" },
  };

  function buildConsoleLogElement(log) {
    const doc = monitorWindow.document;
    const style = CONSOLE_TYPE_STYLE[log.type] || { cls: "log", label: String(log.type || "LOG").toUpperCase() };
    const logElement = doc.createElement("div");
    logElement.className = `console-log ${style.cls}`;

    const head = doc.createElement("div");
    head.className = "console-log-head";

    const badge = doc.createElement("span");
    badge.className = "console-type";
    badge.textContent = style.label;
    head.appendChild(badge);

    const timeSpan = doc.createElement("span");
    timeSpan.className = "console-time";
    timeSpan.textContent = log.timestamp;
    head.appendChild(timeSpan);

    const copyBtn = doc.createElement("button");
    copyBtn.className = "console-copy";
    copyBtn.textContent = "复制";
    copyBtn.title = "复制该条日志";
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyTextToMonitor(log.content);
    });
    head.appendChild(copyBtn);

    const contentSpan = doc.createElement("span");
    contentSpan.className = "console-content";
    contentSpan.textContent = log.content;

    logElement.appendChild(head);
    logElement.appendChild(contentSpan);
    return logElement;
  }

  // 增量追加控制台日志（批量；超 CONSOLE_VIEW_MAX 删最旧）
  // 仅过滤新插入的节点，且只有用户本来就停在底部时才自动滚动，
  // 避免高频日志页面 O(n²) 过滤 + 上翻查看时被不断拉回底部。
  function appendConsoleLogEntries(logs) {
    if (typeof monitorWindow === "undefined" || !monitorWindow || monitorWindow.closed) {
      return;
    }
    const consolePanel = monitorWindow.document.getElementById("console-logs");
    if (!consolePanel || !logs || !logs.length) return;

    const nearBottom =
      consolePanel.scrollHeight - consolePanel.scrollTop - consolePanel.clientHeight < 40;
    const totalEl = monitorWindow.document.getElementById("console-total");

    logs.forEach((log) => {
      const entry = buildConsoleLogElement(log);
      consolePanel.appendChild(entry);
      if (!consoleRowMatchesFilter(entry)) entry.style.display = "none";
    });
    while (consolePanel.children.length > CONSOLE_VIEW_MAX) {
      consolePanel.removeChild(consolePanel.firstChild);
    }
    updateConsoleTotal(totalEl, consolePanel);
    if (nearBottom) consolePanel.scrollTop = consolePanel.scrollHeight;
  }

  // 单条控制台日志是否命中当前筛选（供增量渲染使用）
  function consoleRowMatchesFilter(row) {
    const type = (row.className.match(/console-log\s+(\w+)/) || [])[1] || "log";
    let typeOk = consoleFilterType === "all";
    if (!typeOk) {
      if (consoleFilterType === "error") typeOk = type === "error";
      else if (consoleFilterType === "warn") typeOk = type === "warn";
      else if (consoleFilterType === "info") typeOk = type === "info";
      else if (consoleFilterType === "log") typeOk = type === "log";
    }
    const q = consoleSearchText.trim().toLowerCase();
    const textOk = !q || (row.textContent || "").toLowerCase().indexOf(q) !== -1;
    return typeOk && textOk;
  }

  // 更新控制台计数文案
  function updateConsoleTotal(totalEl, consolePanel) {
    if (!totalEl) return;
    const rows = consolePanel.children.length;
    let shown = 0;
    Array.prototype.forEach.call(consolePanel.children, (row) => {
      if (row.style.display !== "none") shown++;
    });
    const filtered = consoleSearchText.trim() || consoleFilterType !== "all";
    totalEl.textContent = filtered ? "匹配 " + shown + " / " + rows : "共 " + rows + " 条";
  }

  // 全量重建控制台日志显示（切换 Tab / 清空历史时使用）
  function updateConsoleLogs() {
    if (typeof monitorWindow === "undefined" || !monitorWindow || monitorWindow.closed) {
      return;
    }

    const consolePanel = monitorWindow.document.getElementById("console-logs");
    if (!consolePanel) return;

    consolePanel.innerHTML = "";
    // 全量重建已包含内存里的全部日志（含尚未渲染的批次），
    // 清空待渲染缓冲，避免随后的批量追加产生重复行。
    pendingConsoleLogs = [];
    const recentLogs = consoleLogs.slice(-CONSOLE_VIEW_MAX);
    recentLogs.forEach((log) => {
      consolePanel.appendChild(buildConsoleLogElement(log));
    });
    applyConsoleFilter();
    consolePanel.scrollTop = consolePanel.scrollHeight;
  }

  // 控制台筛选：类型 + 关键字（作用于已渲染的 DOM，避免重建）
  function applyConsoleFilter() {
    if (!monitorWindow || monitorWindow.closed) return;
    const doc = monitorWindow.document;
    const logs = doc.getElementById("console-logs");
    if (!logs) return;
    const totalEl = doc.getElementById("console-total");
    const rows = Array.prototype.slice.call(logs.children);
    rows.forEach((row) => {
      row.style.display = consoleRowMatchesFilter(row) ? "" : "none";
    });
    updateConsoleTotal(totalEl, logs);
  }

  // 获取当前域名的唯一标识
  function getDomainKey() {
    try {
      const url = new URL(window.location.href);
      // 返回域名作为键，去除www前缀（如果有）
      return url.hostname.replace(/^www\./, "");
    } catch (e) {
      console.error("获取域名失败:", e);
      return "default-domain";
    }
  }

  // 从存储恢复监控状态 - 根据当前域名
  function restoreMonitoringState() {
    const domainKey = getDomainKey();
    const savedState = GM_getValue(`apiMonitorEnabled_${domainKey}`, false);
    isMonitoring = savedState;
    console.log(`已恢复${domainKey}的监控状态:`, isMonitoring);
  }

  // 初始化用户脚本菜单
  function initializeMenu() {
    GM_registerMenuCommand("切换API监控", function () {
      toggleMonitoring();
    });
    GM_registerMenuCommand("设置", function () {
      openSettingsDialog();
    });
  }

  // 切换监控状态 - 根据当前域名保存状态
  function toggleMonitoring() {
    const domainKey = getDomainKey();

    if (!isMonitoring) {
      // 开始监控
      isMonitoring = true;
      GM_setValue(`apiMonitorEnabled_${domainKey}`, true);
      console.log(`开始监控${domainKey}的API请求`);
      // 创建监控窗口，但尝试在后台打开
      createMonitorWindow();
      if (monitorWindow) {
        try {
          monitorWindow.blur();
          window.focus();
        } catch (e) {
          console.log("无法在后台打开窗口");
        }
      }
      startMonitoring();
      // 更新状态提示图标
      updateStatusIconVisuals();
    } else {
      // 停止监控
      isMonitoring = false;
      GM_setValue(`apiMonitorEnabled_${domainKey}`, false);
      console.log(`停止监控${domainKey}的API请求`);
      // 关闭监控窗口
      if (monitorWindow && !monitorWindow.closed) {
        monitorWindow.close();
        monitorWindow = null;
      }
      stopMonitoring();
      // 更新状态提示图标
      updateStatusIconVisuals();
    }
  }

  // 获取保存的监控关键字列表
  function getMonitorKeywords() {
    const saved = GM_getValue("apiMonitorKeywords", "");
    // 如果没有保存的关键字，使用默认值
    if (!saved) {
      const defaultKeywords = ["has-pss-cw-local", "hsa-pss-pw"];
      GM_setValue("apiMonitorKeywords", defaultKeywords.join(","));
      monitorKeywords = defaultKeywords;
      return defaultKeywords;
    }
    monitorKeywords = saved
      .split(",")
      .map((keyword) => keyword.trim())
      .filter((keyword) => keyword.length > 0);
    return monitorKeywords;
  }