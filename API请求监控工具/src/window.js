  // 全局变量用于存储监控窗口
  let monitorWindow = null;

  // 提前定义并初始化监控窗口相关变量，防止在初始化前访问
  let currentlyOpenRequestId = null;
  // 用于存储监控状态提示图标
  let statusIcon = null;


  // 状态图标位置：按域名保存，刷新/重开后保持用户拖到的位置
  function getStatusIconPositionKey() {
    return "apiMonitorIconPos_" + getDomainKey();
  }

  function loadStatusIconPosition() {
    try {
      const raw = GM_getValue(getStatusIconPositionKey(), "");
      if (!raw) return null;
      const pos = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!pos || typeof pos.left !== "number" || typeof pos.top !== "number") return null;
      // 视口变化后把图标收回可见范围
      const maxLeft = Math.max(0, (window.innerWidth || 0) - 48);
      const maxTop = Math.max(0, (window.innerHeight || 0) - 48);
      return {
        left: Math.min(Math.max(0, pos.left), maxLeft),
        top: Math.min(Math.max(0, pos.top), maxTop),
      };
    } catch (e) {
      return null;
    }
  }

  function saveStatusIconPosition(left, top) {
    try {
      GM_setValue(getStatusIconPositionKey(), JSON.stringify({ left: left, top: top }));
    } catch (e) {
      /* 位置保存失败不影响使用 */
    }
  }

  // 更新状态图标视觉效果
  function updateStatusIconVisuals() {
    if (!statusIcon) return;

    if (isMonitoring) {
      statusIcon.style.backgroundColor = "#35dd29c1";
      statusIcon.style.animation = "breathe 2s infinite ease-in-out";
      statusIcon.title = "API监控已启用 - 点击查看监控页面";
    } else {
      statusIcon.style.backgroundColor = "#f44336";
      statusIcon.style.animation = "none";
      statusIcon.title = "API监控未启用 - 点击启用";
    }
  }

  // 创建状态提示图标
  function createStatusIcon() {
    // 如果图标已存在，直接更新状态
    if (statusIcon) {
      updateStatusIconVisuals();
      return;
    }

    // 创建图标元素
    statusIcon = document.createElement("div");
    statusIcon.id = "api-monitor-status-icon";
    statusIcon.style.position = "fixed";
    // 恢复上次拖动后的位置（按域名保存）
    const savedPos = loadStatusIconPosition();
    if (savedPos) {
      statusIcon.style.left = savedPos.left + "px";
      statusIcon.style.top = savedPos.top + "px";
    } else {
      statusIcon.style.top = "100px";
      statusIcon.style.right = "20px";
    }
    statusIcon.style.width = "40px";
    statusIcon.style.height = "40px";
    statusIcon.style.borderRadius = "50%";
    statusIcon.style.color = "white";
    statusIcon.style.display = "flex";
    statusIcon.style.justifyContent = "center";
    statusIcon.style.alignItems = "center";
    statusIcon.style.cursor = "move";
    statusIcon.style.zIndex = "999999";
    statusIcon.style.boxShadow = "0 4px 8px rgba(0,0,0,0.2)";
    statusIcon.style.fontSize = "16px";
    statusIcon.style.transition =
      "background-color 0.3s ease, transform 0.3s ease";

    // 创建动画样式
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes breathe {
        0% {
          transform: scale(1);
          box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
        50% {
          transform: scale(1.1);
          box-shadow: 0 6px 12px rgba(0,0,0,0.3);
        }
        100% {
          transform: scale(1);
          box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
      }
      
      /* 拖动时暂停动画 */
      #api-monitor-status-icon[data-dragging="true"] {
        animation-play-state: paused;
      }
    `;
    document.head.appendChild(styleSheet);

    // 保存动画样式引用
    statusIcon._animationStyleSheet = styleSheet;
    statusIcon.innerHTML = "📡";

    // 添加点击事件（拖动刚结束时忽略这次 click，避免拖完位置就切换监控）
    let lastStatusIconDragAt = 0;
    statusIcon.addEventListener("click", function (e) {
      if (lastStatusIconDragAt && Date.now() - lastStatusIconDragAt < 300) {
        lastStatusIconDragAt = 0;
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if (!isMonitoring) {
        toggleMonitoring();
      } else {
        if (monitorWindow && !monitorWindow.closed) {
          // 如果窗口已存在且未关闭，聚焦到窗口
          monitorWindow.focus();
        } else {
          // 否则创建新的监控窗口
          createMonitorWindow();
        }
      }
    });

    // 实现拖动功能
    let isDragging = false;
    let dragMoved = false;
    let startX = 0;
    let startY = 0;
    let offsetX, offsetY;

    statusIcon.addEventListener("mousedown", function (e) {
      isDragging = true;
      dragMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = statusIcon.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      statusIcon.style.cursor = "grabbing";
      // 暂停呼吸动画
      statusIcon.setAttribute("data-dragging", "true");
    });

    document.addEventListener("mousemove", function (e) {
      if (!isDragging) return;
      // 超过 4px 才算拖动；轻微抖动仍按点击处理
      if (!dragMoved) {
        if (Math.abs(e.clientX - startX) < 4 && Math.abs(e.clientY - startY) < 4) {
          return;
        }
        dragMoved = true;
      }
      const x = e.clientX - offsetX;
      const y = e.clientY - offsetY;
      // 同时设置 left/top 时清除 right，否则 right 与 left 同时生效会拉宽/错位
      statusIcon.style.left = x + "px";
      statusIcon.style.top = y + "px";
      statusIcon.style.right = "auto";
      statusIcon.style.transform = "none"; // 移除居中变换
    });

    document.addEventListener("mouseup", function () {
      if (!isDragging) return;
      isDragging = false;
      statusIcon.style.cursor = "move";
      // 恢复呼吸动画
      statusIcon.removeAttribute("data-dragging");
      if (dragMoved) {
        lastStatusIconDragAt = Date.now();
        const rect = statusIcon.getBoundingClientRect();
        saveStatusIconPosition(Math.round(rect.left), Math.round(rect.top));
      }
    });

    // 阻止默认行为，确保拖动不会触发文本选择等
    statusIcon.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });

    // 将图标添加到页面
    document.body.appendChild(statusIcon);

    // 设置初始状态
    updateStatusIconVisuals();
  }

  // 在新窗口中创建监控UI
  function createMonitorWindow() {
    // 如果窗口已存在，先关闭
    if (monitorWindow && !monitorWindow.closed) {
      monitorWindow.close();
    }

    // 创建新窗口（更大默认尺寸，便于对照列表与详情）
    const windowFeatures =
      "width=1280,height=800,toolbar=no,location=no,directories=no,status=no,menubar=no,scrollbars=yes,resizable=yes";
    monitorWindow = window.open("about:blank", "apiMonitorWindow", windowFeatures);

    if (!monitorWindow) {
      alert("无法打开新窗口，请检查浏览器弹窗设置");
      return;
    }

    // 设置新窗口内容
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>API请求监控工具</title>
        <style>__API_MONITOR_CSS__</style>
      </head>
      <body>
        <div class="app-header">
          <div class="app-title">
            <span class="logo">📡</span>
            <h2>API请求监控工具</h2>
            <span class="req-counter" id="req-counter">0 条</span>
          </div>
          <div class="controls">
            <button id="clear-history-button" class="btn-clear">清空历史</button>
            <button id="close-window-button" class="btn-close">关闭窗口</button>
          </div>
        </div>
        <div class="tabs">
          <div class="tab active" id="api-tab">API请求</div>
          <div class="tab" id="console-tab">控制台日志</div>
          <div class="tab" id="localstorage-tab">LocalStorage</div>
          <div class="tab" id="sessionstorage-tab">SessionStorage</div>
          <div class="tab" id="cookie-tab">Cookie</div>
          <div class="tab" id="cryptotool-tab">加解密工具</div>
        </div>
        <div class="main-content">
          <div id="api-panel">
            <div id="api-request-list"></div>
          </div>
          <div id="console-panel" class="console-panel-wrap">
            <div class="console-toolbar">
              <div class="console-filters" id="console-filters">
                <button class="console-filter active" data-type="all">全部</button>
                <button class="console-filter" data-type="error">错误</button>
                <button class="console-filter" data-type="warn">警告</button>
                <button class="console-filter" data-type="info">信息</button>
                <button class="console-filter" data-type="log">日志</button>
              </div>
              <div class="console-search">
                <input id="console-search-input" type="text" placeholder="搜索日志…" />
              </div>
              <span class="console-total" id="console-total"></span>
            </div>
            <div id="console-logs" class="console-logs"></div>
          </div>
          <div id="localstorage-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">💾</span>
                <div>
                  <h3>LocalStorage</h3>
                  <div class="storage-sub">当前域永久存储</div>
                </div>
              </div>
              <button id="refresh-localstorage" class="btn-primary">刷新</button>
            </div>
            <div id="localstorage-content" class="storage-body"></div>
          </div>
          <div id="sessionstorage-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">🗂️</span>
                <div>
                  <h3>SessionStorage</h3>
                  <div class="storage-sub">当前标签页会话存储</div>
                </div>
              </div>
              <button id="refresh-sessionstorage" class="btn-primary">刷新</button>
            </div>
            <div id="sessionstorage-content" class="storage-body"></div>
          </div>
          <div id="cookie-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">🍪</span>
                <div>
                  <h3>Cookie</h3>
                  <div class="storage-sub">仅可读取非 HttpOnly</div>
                </div>
              </div>
              <button id="refresh-cookie" class="btn-primary">刷新</button>
            </div>
            <div id="cookie-content" class="storage-body"></div>
          </div>
          <div id="cryptotool-panel" class="cryptotool-panel">
            <div class="cryptotool-header">
              <div class="cryptotool-title">
                <span class="cryptotool-icon">🔐</span>
                <div>
                  <h3>加解密工具</h3>
                  <div class="cryptotool-sub">请求可直接解密；返回需同时提供请求与返回密文</div>
                </div>
              </div>
              <div class="cryptotool-actions">
                <button id="cryptotool-clear" class="cryptotool-btn ghost">清空</button>
              </div>
            </div>

            <div id="cryptotool-env" class="cryptotool-env is-test"></div>

            <div class="cryptotool-grid">
              <!-- 左：请求（输入 → 明文） -->
              <div class="cryptotool-col">
                <div class="cryptotool-col-head">
                  <span class="cryptotool-col-title">请求密文</span>
                  <span id="cryptotool-request-badge" class="cryptotool-badge">待输入</span>
                </div>
                <textarea
                  id="cryptotool-request"
                  class="cryptotool-textarea"
                  spellcheck="false"
                  autocomplete="off"
                  placeholder="粘贴请求信封 JSON（version / timestamp / encKey / nonce / encData）&#10;或输入明文后点「加密为密文」&#10;&#10;Ctrl+Enter 解密"
                ></textarea>
                <div class="cryptotool-col-foot">
                  <button id="cryptotool-request-decrypt" class="cryptotool-btn primary">解密请求</button>
                  <button id="cryptotool-request-encrypt" class="cryptotool-btn">加密为密文</button>
                </div>

                <div class="cryptotool-col-head result-head">
                  <span id="cryptotool-request-result-title" class="cryptotool-col-title">请求明文</span>
                  <span id="cryptotool-request-result-badge" class="cryptotool-badge"></span>
                  <button id="cryptotool-request-copy" class="cryptotool-btn ghost small">复制</button>
                  <button id="cryptotool-request-swap" class="cryptotool-btn ghost small">→ 输入</button>
                </div>
                <textarea
                  id="cryptotool-request-output"
                  class="cryptotool-textarea output"
                  spellcheck="false"
                  readonly
                  placeholder="请求解密后的明文（加密时显示信封密文）"
                ></textarea>
              </div>

              <!-- 右：返回（请求 + 返回 → 明文） -->
              <div class="cryptotool-col">
                <div class="cryptotool-col-head">
                  <span class="cryptotool-col-title">返回密文</span>
                  <span id="cryptotool-response-badge" class="cryptotool-badge">待输入</span>
                </div>
                <textarea
                  id="cryptotool-response"
                  class="cryptotool-textarea"
                  spellcheck="false"
                  autocomplete="off"
                  placeholder="粘贴响应体 / 响应内层（含 nonce + encData）&#10;&#10;需左侧同时有「请求密文」才能解密&#10;Ctrl+Enter 解密"
                ></textarea>
                <div class="cryptotool-col-foot">
                  <button id="cryptotool-response-decrypt" class="cryptotool-btn primary">
                    用请求 + 返回解密
                  </button>
                  <span class="cryptotool-hint-inline">返回复用请求的会话密钥</span>
                </div>

                <div class="cryptotool-col-head result-head">
                  <span class="cryptotool-col-title">返回明文</span>
                  <span id="cryptotool-response-result-badge" class="cryptotool-badge"></span>
                  <button id="cryptotool-response-copy" class="cryptotool-btn ghost small">复制</button>
                  <button id="cryptotool-response-swap" class="cryptotool-btn ghost small">→ 输入</button>
                </div>
                <textarea
                  id="cryptotool-response-output"
                  class="cryptotool-textarea output"
                  spellcheck="false"
                  readonly
                  placeholder="返回解密后的明文"
                ></textarea>
              </div>
            </div>

            <div id="cryptotool-status" class="cryptotool-status" style="display: none"></div>
          </div>
        </div>
        <div id="api-detail-mask"></div>
        <div id="api-detail-panel">
          <div class="detail-toolbar">
            <span class="detail-toolbar-title">请求详情</span>
            <button id="close-detail-button" class="btn-close">关闭</button>
          </div>
          <button id="back-to-top-btn" title="回到顶部">↑</button>
        </div>
      </body>
      </html>
    `;

    // 立即写入内容到新窗口
    try {
      monitorWindow.document.open();
      monitorWindow.document.write(html);
      monitorWindow.document.close();
    } catch (e) {
      console.error('写入页面内容失败:', e);
      // 如果 write 失败，尝试备用方案
      setTimeout(() => {
        try {
          const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
          const headMatch = html.match(/<head[^>]*>([\s\S]*)<\/head>/i);
          if (headMatch && monitorWindow.document.head) {
            monitorWindow.document.head.innerHTML = headMatch[1];
          }
          if (bodyMatch && monitorWindow.document.body) {
            monitorWindow.document.body.innerHTML = bodyMatch[1];
          }
        } catch (e2) {
          console.error('备用方案也失败:', e2);
        }
      }, 100);
    }



    // 等待 DOM 完全加载后再添加事件监听器
    const initEventListeners = () => {
      // 添加事件监听器
      const apiTab = monitorWindow.document.getElementById("api-tab");
      const consoleTab = monitorWindow.document.getElementById("console-tab");
      const localstorageTab =
        monitorWindow.document.getElementById("localstorage-tab");
      const sessionstorageTab =
        monitorWindow.document.getElementById("sessionstorage-tab");
      const cookieTab = monitorWindow.document.getElementById("cookie-tab");
      const cryptotoolTab =
        monitorWindow.document.getElementById("cryptotool-tab");
      const refreshLocalstorage = monitorWindow.document.getElementById(
        "refresh-localstorage"
      );
      const refreshSessionstorage = monitorWindow.document.getElementById(
        "refresh-sessionstorage"
      );
      const refreshCookie =
        monitorWindow.document.getElementById("refresh-cookie");
      const clearHistoryBtn = monitorWindow.document.getElementById(
        "clear-history-button"
      );
      const closeWindowBtn = monitorWindow.document.getElementById(
        "close-window-button"
      );

      if (apiTab)
        apiTab.addEventListener("click", function () {
          switchTab("api");
        });
      if (consoleTab)
        consoleTab.addEventListener("click", function () {
          switchTab("console");
        });
      if (localstorageTab)
        localstorageTab.addEventListener("click", function () {
          switchTab("localstorage");
        });
      if (sessionstorageTab)
        sessionstorageTab.addEventListener("click", function () {
          switchTab("sessionstorage");
        });
      if (cookieTab)
        cookieTab.addEventListener("click", function () {
          switchTab("cookie");
        });
      if (cryptotoolTab)
        cryptotoolTab.addEventListener("click", function () {
          switchTab("cryptotool");
        });
      // 加解密工具：绑定输入/按钮事件
      initCryptoToolTab();
      // 控制台筛选：类型按钮 + 搜索框
      const filterBar = monitorWindow.document.getElementById("console-filters");
      if (filterBar) {
        filterBar.addEventListener("click", (e) => {
          const btn = e.target.closest && e.target.closest(".console-filter");
          if (!btn) return;
          const type = btn.getAttribute("data-type") || "all";
          consoleFilterType = type;
          Array.prototype.forEach.call(
            filterBar.querySelectorAll(".console-filter"),
            (b) => b.classList.toggle("active", b === btn)
          );
          applyConsoleFilter();
        });
      }
      const consoleSearch = monitorWindow.document.getElementById("console-search-input");
      if (consoleSearch) {
        consoleSearch.addEventListener("input", () => {
          consoleSearchText = consoleSearch.value || "";
          applyConsoleFilter();
        });
      }

      if (refreshLocalstorage)
        refreshLocalstorage.addEventListener(
          "click",
          updateLocalStorageDisplay
        );
      if (refreshSessionstorage)
        refreshSessionstorage.addEventListener(
          "click",
          updateSessionStorageDisplay
        );
      if (refreshCookie)
        refreshCookie.addEventListener("click", updateCookieDisplay);
      if (clearHistoryBtn)
        clearHistoryBtn.addEventListener("click", clearHistory);
      if (closeWindowBtn) {
        closeWindowBtn.addEventListener("click", () => {
          monitorWindow.close();
          monitorWindow = null;
          // 详情状态随之失效
          detailViewState = null;
          // 停止监控
          if (isMonitoring) {
            toggleMonitoring();
          }
        });
      }

      // 关闭详情抽屉
      const closeDetailBtn = monitorWindow.document.getElementById(
        "close-detail-button"
      );
      if (closeDetailBtn) {
        closeDetailBtn.addEventListener("click", () => {
          closeDetailDrawer();
        });
      }
      // 回到顶部按钮
      const backToTopBtn =
        monitorWindow.document.getElementById("back-to-top-btn");
      const detailPanel =
        monitorWindow.document.getElementById("api-detail-panel");
      if (backToTopBtn && detailPanel) {
        backToTopBtn.addEventListener("click", () => {
          detailPanel.scrollTo({ top: 0, behavior: "smooth" });
        });

        // 监听详情面板滚动事件，显示/隐藏回到顶部按钮
        detailPanel.addEventListener("scroll", () => {
          if (detailPanel.scrollTop > 300) {
            backToTopBtn.style.display = "flex";
          } else {
            backToTopBtn.style.display = "none";
          }
        });
      }

      // API 请求 Tab：↑/↓ 切换选中请求；Esc 关闭抽屉
      monitorWindow.document.addEventListener("keydown", (e) => {
        const activeEl = monitorWindow.document.activeElement;
        const tag = activeEl && activeEl.tagName ? activeEl.tagName.toUpperCase() : "";
        const typing =
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          (activeEl && activeEl.isContentEditable);

        if (e.key === "Escape" && !typing) {
          if (currentlyOpenRequestId != null) {
            e.preventDefault();
            closeDetailDrawer();
          }
          return;
        }

        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        if (typing) return;

        const apiTabEl = monitorWindow.document.getElementById("api-tab");
        if (!apiTabEl || !apiTabEl.classList.contains("active")) return;

        e.preventDefault();
        navigateRequestByArrow(e.key === "ArrowUp" ? "up" : "down");
      });
    };

    // 如果文档已经加载完成，立即执行；否则等待 DOMContentLoaded
    if (
      monitorWindow.document.readyState === "complete" ||
      monitorWindow.document.readyState === "interactive"
    ) {
      // 使用 setTimeout 确保 DOM 已完全解析
      setTimeout(initEventListeners, 0);
    } else {
      monitorWindow.document.addEventListener(
        "DOMContentLoaded",
        initEventListeners
      );
    }

    // 添加自定义消息提示函数到monitorWindow的window对象中
    monitorWindow.window.showMessage = function (
      message,
      type = "success",
      duration = 2000
    ) {
      const doc = monitorWindow.document;

      // 创建消息元素
      const messageEl = doc.createElement("div");
      messageEl.className = "api-message";
      messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%) translateY(-100%);
            padding: 12px 16px;
            border-radius: 4px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            color: #fff;
            font-size: 14px;
            z-index: 9999;
            transition: all 0.3s ease;
            opacity: 0;
            white-space: nowrap;
        `;

      // 设置不同类型的样式
      if (type === "success") {
        messageEl.style.backgroundColor = "#67c23a";
      } else if (type === "error") {
        messageEl.style.backgroundColor = "#f56c6c";
      } else if (type === "warning") {
        messageEl.style.backgroundColor = "#e6a23c";
      } else if (type === "info") {
        messageEl.style.backgroundColor = "#909399";
      }

      messageEl.textContent = message;
      doc.body.appendChild(messageEl);

      // 显示动画
      setTimeout(() => {
        messageEl.style.transform = "translateX(-50%) translateY(0)";
        messageEl.style.opacity = "1";
      }, 10);

      // 自动消失
      setTimeout(() => {
        messageEl.style.transform = "translateX(-50%) translateY(-100%)";
        messageEl.style.opacity = "0";
        setTimeout(() => {
          if (messageEl.parentNode === doc.body) {
            doc.body.removeChild(messageEl);
          }
        }, 300);
      }, duration);
    };

    // 添加复制到剪贴板函数到monitorWindow的window对象中
    monitorWindow.window.copyToClipboard = function (text) {
      // 确保使用monitorWindow的document
      const doc = monitorWindow.document;

      // 先尝试使用execCommand方式（更可靠，不受焦点限制）
      const textarea = doc.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-999999px";
      textarea.style.top = "-999999px";
      doc.body.appendChild(textarea);
      textarea.focus();
      textarea.select();

      try {
        const successful = doc.execCommand("copy");
        if (successful) {
          // 使用自定义消息提示
          monitorWindow.window.showMessage("复制成功", "success");
        } else {
          throw new Error("execCommand返回失败");
        }
      } catch (err) {
        console.error("复制失败:", err);
        monitorWindow.window.showMessage("复制失败: " + err.message, "error");
      } finally {
        // 确保在操作完成后移除textarea
        setTimeout(() => {
          doc.body.removeChild(textarea);
        }, 100);
      }
    };

    // 监听窗口关闭事件：仅释放引用，不在这里停监控
    // （窗口关闭不应停止网络拦截；监控开关由菜单控制）
    monitorWindow.addEventListener("beforeunload", () => {
      detailViewState = null;
      currentlyOpenRequestId = null;
    });

    // 初始化时全量填充列表与控制台（增量路径不会自动带回历史）
    updateRequestList();
    updateConsoleLogs();
  }