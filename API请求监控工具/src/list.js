  // 序列化历史用于落盘：超长 body 截断为前缀 + 标注；内存 requestHistory 保持完整
  // 注意：截断后仍是字符串，恢复历史时详情页可正常按文本展示
  function serializeHistoryForPersist(history) {
    return history.map((item) => {
      const copy = { ...item };
      const truncate = (val) => {
        if (typeof val === "string") {
          if (val.length <= BODY_PERSIST_MAX_CHARS) return val;
          return (
            val.slice(0, BODY_PERSIST_MAX_CHARS) +
            `\n\n[已省略，原始长度 ${val.length} 字符]`
          );
        }
        if (val && typeof val === "object") {
          try {
            const s = JSON.stringify(val);
            if (s.length > BODY_PERSIST_MAX_CHARS) {
              return (
                s.slice(0, BODY_PERSIST_MAX_CHARS) +
                `\n\n[已省略，原始长度 ${s.length} 字符]`
              );
            }
          } catch (e) {}
        }
        return val;
      };
      copy.requestBody = truncate(copy.requestBody);
      copy.responseBody = truncate(copy.responseBody);
      // 解密明文随历史一起落盘：重新打开页面后无需会话密钥也能查看明文
      if (copy.requestBodyPlain != null) copy.requestBodyPlain = truncate(copy.requestBodyPlain);
      if (copy.responseBodyPlain != null) copy.responseBodyPlain = truncate(copy.responseBodyPlain);
      // 去掉仅用于采集去重/中止结算的运行时字段，避免落盘后干扰恢复
      delete copy._sent;
      delete copy._finished;
      delete copy._listed;
      delete copy._startTime;
      // 已省略的条目在恢复后提示
      copy._persisted = true;
      return copy;
    });
  }

  function schedulePersistRequestHistory() {
    if (historyPersistTimer) clearTimeout(historyPersistTimer);
    historyPersistTimer = setTimeout(() => {
      historyPersistTimer = null;
      try {
        GM_setValue(
          "apiRequestHistory",
          JSON.stringify(serializeHistoryForPersist(requestHistory))
        );
      } catch (e) {
        console.error("保存请求历史失败:", e);
      }
    }, HISTORY_PERSIST_DEBOUNCE_MS);
  }

  function persistRequestHistoryNow(valueJson) {
    if (historyPersistTimer) {
      clearTimeout(historyPersistTimer);
      historyPersistTimer = null;
    }
    try {
      GM_setValue("apiRequestHistory", valueJson);
    } catch (e) {
      console.error("保存请求历史失败:", e);
    }
  }

  // 页面卸载时立即落盘：避免请求刚上屏就跳转（如 401/403 回登录页）时
  // debounce 还没触发，记录只留在内存里随页面一起丢失。
  function flushRequestHistoryNow() {
    if (historyPersistTimer) {
      clearTimeout(historyPersistTimer);
      historyPersistTimer = null;
    }
    try {
      GM_setValue(
        "apiRequestHistory",
        JSON.stringify(serializeHistoryForPersist(requestHistory))
      );
    } catch (e) {
      console.error("保存请求历史失败:", e);
    }
  }

  // 添加请求到列表 - 只添加包含监控关键字的URL
  // 同一请求只入库一次：fetch 先拿到响应头就上屏，响应体读完后走
  // updateRequestInList 原地刷新，避免等到大响应体/永不结束的流才显示。
  function addRequestToList(requestInfo) {
    if (!requestInfo || requestInfo._listed) return;
    if (shouldMonitorUrl(requestInfo.url)) {
      requestInfo._listed = true;
      requestHistory.unshift(requestInfo);

      // 限制历史记录数量
      if (requestHistory.length > MAX_HISTORY_SIZE) {
        requestHistory = requestHistory.slice(0, MAX_HISTORY_SIZE);
      }

      // 所有入库请求都 debounce 落盘（内存仍为完整 requestInfo）；
      // 页面卸载时由 flushRequestHistoryNow 立即补写，避免跳转丢记录。
      schedulePersistRequestHistory();

      // 窗口打开时增量 prepend，避免全量重建
      if (monitorWindow && !monitorWindow.closed) {
        updateRequestList({ prependRequest: requestInfo });
      }
    }
  }

  // 已入库请求的内容更新（如响应体稍后才读取完成）：原地替换列表项并落盘
  function updateRequestInList(requestInfo) {
    if (!requestInfo) return;
    schedulePersistRequestHistory();

    if (!monitorWindow || monitorWindow.closed) return;
    const listContainer = monitorWindow.document.getElementById("api-request-list");
    if (!listContainer) return;

    const selector = '[data-request-id="' + String(requestInfo.id) + '"]';
    let node = null;
    try {
      node = listContainer.querySelector(selector);
    } catch (e) {
      node = null;
    }
    if (!node || !node.parentNode) return;

    node.parentNode.replaceChild(buildRequestListItem(requestInfo), node);

    // 详情抽屉正打开着这条请求时，刷新内容（保留滚动位置）
    if (currentlyOpenRequestId === requestInfo.id) {
      showRequestDetails(requestInfo, { force: true });
    }
  }

  // 构建单个请求列表项 DOM（单行：状态 时间 方法 URL 状态码 耗时）
  function buildRequestListItem(request) {
    const doc = monitorWindow.document;
    const item = doc.createElement("div");
    item.className = "api-request-item";
    item.dataset.requestId = String(request.id);

    const tone = getStatusTone(request.status);
    if (currentlyOpenRequestId === request.id) {
      item.classList.add("is-selected");
    } else if (tone) {
      item.classList.add("tone-" + tone);
    }

    // 状态圆点（替代 emoji，视觉更统一）
    const statusIcon = doc.createElement("span");
    statusIcon.className = "status-dot" + (tone ? " " + tone : " pending");
    const statusTitle =
      request.status == null
        ? "进行中"
        : request.status === "ERROR"
        ? "请求错误"
        : String(request.status);
    statusIcon.title = statusTitle;
    item.appendChild(statusIcon);

    const timeColumn = doc.createElement("span");
    timeColumn.className = "time-column";
    timeColumn.textContent = request.timestamp || "";
    item.appendChild(timeColumn);

    const method = String(request.method || "GET").toUpperCase();
    const methodBadge = doc.createElement("span");
    methodBadge.className = "method-badge " + method.toLowerCase();
    methodBadge.textContent = method;
    item.appendChild(methodBadge);

    // 加密接口标记：请求或响应含 encData/encKey 时提示
    // 解密在打开详情时按需进行，列表只标识「可以解密」，不预先解密
    const reqEnc = bodyHasEncFields(request.requestBody);
    const respEnc = bodyHasEncFields(request.responseBody);
    if (reqEnc || respEnc) {
      const lock = doc.createElement("span");
      const decryptable = canDecryptForUrl(request.url);
      lock.className = "enc-tag" + (decryptable ? " decrypted" : "");
      lock.textContent = "🔒";
      lock.title = decryptable
        ? "含加密字段（打开详情可解密）"
        : "含加密字段（该环境未配置私钥）";
      item.appendChild(lock);
    }

    const urlSpan = doc.createElement("span");
    urlSpan.className = "url-text";
    urlSpan.textContent = getDisplayUrl(request.url);
    urlSpan.title = typeof request.url === "string" ? request.url : "";
    item.appendChild(urlSpan);

    // 右侧信息簇：状态码 + 耗时（整体右对齐，长度不挤压 URL）
    const tail = doc.createElement("span");
    tail.className = "request-tail";

    const statusText = doc.createElement("span");
    statusText.className = "status-text" + (tone ? " " + tone : "");
    statusText.textContent = String(request.status == null ? "···" : request.status);
    tail.appendChild(statusText);

    if (request.duration) {
      const durationSpan = doc.createElement("span");
      durationSpan.className = "duration-text";
      const ms = Math.round(request.duration);
      durationSpan.textContent = ms + "ms";
      if (ms >= 3000) durationSpan.classList.add("slow");
      else if (ms >= 1000) durationSpan.classList.add("mid");
      tail.appendChild(durationSpan);
    } else {
      const durationSpan = doc.createElement("span");
      durationSpan.className = "duration-text";
      durationSpan.textContent = "";
      tail.appendChild(durationSpan);
    }
    item.appendChild(tail);

    item.addEventListener("click", () => {
      showRequestDetails(request);
    });

    return item;
  }

  // 更新列表顶部计数（总条数 / 当前展示条数）
  function updateRequestCounter() {
    if (!monitorWindow || monitorWindow.closed) return;
    const counter = monitorWindow.document.getElementById("req-counter");
    if (!counter) return;
    const total = requestHistory.length;
    const shown = Math.min(total, REQUEST_LIST_VIEW_MAX);
    counter.textContent =
      total === 0
        ? "0 条"
        : shown < total
        ? `展示 ${shown} / 共 ${total} 条`
        : `共 ${total} 条`;
  }

  // 列表空状态
  function buildEmptyListState(doc) {
    const wrap = doc.createElement("div");
    wrap.className = "api-empty-state";
    const icon = doc.createElement("div");
    icon.className = "icon";
    icon.textContent = "🛰️";
    const title = doc.createElement("div");
    title.className = "title";
    title.textContent = "暂无匹配的 API 请求";
    const desc = doc.createElement("div");
    desc.className = "desc";
    desc.textContent =
      "触发包含监控关键字的请求后会自动出现在这里。当前关键字：" +
      (monitorKeywords.length ? monitorKeywords.join("、") : "未配置");
    wrap.appendChild(icon);
    wrap.appendChild(title);
    wrap.appendChild(desc);
    return wrap;
  }

  // 更新请求列表 UI：默认全量；{ prependRequest } 增量 prepend
  function updateRequestList(options) {
    options = options || {};

    if (!monitorWindow || monitorWindow.closed) {
      return;
    }

    const listContainer =
      monitorWindow.document.getElementById("api-request-list");
    if (!listContainer) return;

    // 全量路径：清空重建（清空历史、关详情、切换打开项时使用）
    if (options.full !== false && !options.prependRequest) {
      listContainer.innerHTML = "";
      const rows = requestHistory.slice(0, REQUEST_LIST_VIEW_MAX);
      if (rows.length === 0) {
        listContainer.appendChild(
          buildEmptyListState(monitorWindow.document)
        );
      } else {
        rows.forEach((request) => {
          listContainer.appendChild(buildRequestListItem(request));
        });
      }
      updateRequestCounter();
      return;
    }

    // 增量路径：新项 prepend，超上限删末项
    if (options.prependRequest) {
      // 首个请求到来时清掉空状态占位
      if (listContainer.querySelector(".api-empty-state")) {
        listContainer.innerHTML = "";
      }
      listContainer.insertBefore(
        buildRequestListItem(options.prependRequest),
        listContainer.firstChild
      );
      while (listContainer.children.length > REQUEST_LIST_VIEW_MAX) {
        listContainer.removeChild(listContainer.lastChild);
      }
      updateRequestCounter();
    }
  }

  // 列表展示 URL：从命中的监控关键字起显示完整路径，不截断（自动换行）
  function getDisplayUrl(url) {
    if (typeof url !== "string") return "";
    if (monitorKeywords.length > 0) {
      let best = -1;
      for (const keyword of monitorKeywords) {
        const index = url.indexOf(keyword);
        if (index !== -1 && (best === -1 || index < best)) {
          best = index;
        }
      }
      if (best !== -1) return url.substring(best);
    }
    return url;
  }
