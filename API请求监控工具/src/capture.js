  // ========== 请求采集辅助（归一化 URL / Header / Body） ==========

  // fetch 的入参可能是 Request 对象；统一取字符串 URL
  function normalizeRequestUrl(input) {
    if (typeof input === "string") return input;
    if (!input) return "";
    if (input.url) return String(input.url);
    try {
      return String(input);
    } catch (e) {
      return "";
    }
  }

  // Headers 实例 / 数组 / 普通对象 → 普通对象
  function headersToPlainObject(headers) {
    const out = {};
    if (!headers) return out;
    try {
      if (typeof headers.forEach === "function" && typeof headers.get === "function") {
        headers.forEach((value, key) => {
          out[key] = value;
        });
        return out;
      }
      if (Array.isArray(headers)) {
        headers.forEach((pair) => {
          if (pair && pair.length >= 2) out[String(pair[0])] = String(pair[1]);
        });
        return out;
      }
      if (typeof headers === "object") {
        Object.keys(headers).forEach((key) => {
          const value = headers[key];
          out[key] = value == null ? "" : String(value);
        });
      }
    } catch (e) {
      /* 无法读取时返回已采集部分 */
    }
    return out;
  }

  /**
   * 详情页按需解密：直接从已保存的「请求体信封」现场解出会话密钥，
   * 再用它解「响应体」。不在采集阶段做，避免异步时序与性能开销。
   *
   * 返回 { session, request, response }
   *   session  — { key, version, timestamp } 或 null（无法解出时）
   *   request  — 请求体解密结果
   *   response — 响应体解密结果（依赖 session）
   */

  // 请求体归一化：FormData/URLSearchParams 转字符串，二进制转描述
  function normalizeRequestBody(body) {
    if (body == null) return null;
    if (typeof body === "string") return body;
    if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
      return body.toString();
    }
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      const lines = [];
      body.forEach((value, key) => {
        if (typeof value === "string") lines.push(key + "=" + encodeURIComponent(value));
        else lines.push(key + "=" + encodeURIComponent("[File] " + (value && value.name ? value.name : "")));
      });
      return lines.join("&");
    }
    if (typeof Blob !== "undefined" && body instanceof Blob) {
      return "[Blob] " + (body.type || "application/octet-stream") + " · " + formatBytesSize(body.size);
    }
    if (typeof ArrayBuffer !== "undefined" && (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) {
      const size = body.byteLength != null ? body.byteLength : body.length;
      return "[Binary] " + formatBytesSize(size);
    }
    if (typeof Document !== "undefined" && body instanceof Document) {
      return "[Document] " + (body.documentElement && body.documentElement.outerHTML ? body.documentElement.outerHTML.slice(0, 500) : "");
    }
    try {
      return JSON.stringify(body);
    } catch (e) {
      return String(body);
    }
  }

  // 响应体安全解析：text → JSON；超长截断标记
  function parseResponseText(text) {
    const raw = typeof text === "string" ? text : String(text == null ? "" : text);
    if (!raw) return { truncated: false, value: "" };
    // 先按原文解析：加密响应必须先拿到完整 JSON 才能解出 encData，
    // 若先截断会得到不完整字符串，导致“缺会话密钥/无法解密”。
    try {
      const parsed = JSON.parse(raw);
      return { truncated: false, value: parsed };
    } catch (e) {
      /* 非 JSON，按文本处理 */
    }
    if (raw.length > RESPONSE_BODY_MAX_CHARS) {
      return {
        truncated: true,
        value:
          raw.slice(0, RESPONSE_BODY_MAX_CHARS) +
          "\n\n[响应体过大，已截断展示，原文 " +
          raw.length +
          " 字符]",
      };
    }
    return { truncated: false, value: raw };
  }

  // ---- XHR 采集辅助：每份 capture 独立绑定，避免实例复用时串到别的请求 ----

  // 读取响应头（line 可能没有空格，如 "x-a:1"）
  function readXhrResponseHeaders(xhr) {
    const headers = {};
    let raw = "";
    try {
      raw = xhr.getAllResponseHeaders() || "";
    } catch (e) {
      raw = "";
    }
    raw.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      const idx = line.indexOf(":");
      if (idx === -1) return;
      const key = line.slice(0, idx).trim();
      if (key) headers[key] = line.slice(idx + 1).trim();
    });
    return headers;
  }

  // 结算一份 XHR 采集并入库；_finished 保证只结算一次
  // （_listed 由 addRequestToList 管理，表示「是否已进入历史列表」）
  function finishXhrCapture(xhr, capture, status, body) {
    if (!capture || capture._finished) return;
    capture._finished = true;
    capture.status = status;
    capture.duration = performance.now() - capture._startTime;
    if (body !== undefined) {
      capture.responseBody = body;
    } else {
      let raw = "";
      try {
        raw = xhr.responseType === "json"
          ? JSON.stringify(xhr.response)
          : xhr.responseText || "";
      } catch (e) {
        raw = "";
      }
      capture.responseBody = parseResponseText(raw || "").value;
    }
    // 响应头阶段可能已入列（readyState 2），此时只更新内容，避免重复入库
    if (capture._listed) {
      updateRequestInList(capture);
    } else {
      addRequestToList(capture);
    }
  }

  // 解绑实例上的采集监听器并返回被解绑的 capture（可能为 null）
  function detachXhrCapture(xhr) {
    const state = xhr._apiMonXhr;
    if (!state) return null;
    Object.keys(state.listeners).forEach(function (type) {
      try {
        xhr.removeEventListener(type, state.listeners[type]);
      } catch (e) {
        /* 忽略解绑失败 */
      }
    });
    xhr._apiMonXhr = null;
    if (xhr._requestInfo === state.capture) xhr._requestInfo = null;
    return state.capture;
  }

  // open() 会中止该实例上进行中的请求：被解绑且尚未结算的旧 capture
  // 按中止入库，避免记录丢失；已结算（含正常完成）的不再重复入库。
  function settleAbortedXhrCapture(xhr, capture) {
    if (!capture || !capture._sent || capture._finished) return;
    finishXhrCapture(xhr, capture, "ABORT", "[XHR中止]");
  }

  // 检查URL是否包含任一监控关键字
  function shouldMonitorUrl(url) {
    const target = normalizeRequestUrl(url);
    if (!target) return false;
    // 如果监控关键字列表为空，获取保存的列表
    if (monitorKeywords.length === 0) {
      getMonitorKeywords();
    }
    // 检查URL是否包含任一监控关键字
    return monitorKeywords.some((keyword) => target.includes(keyword));
  }

  // 开始监控
  function startMonitoring() {
    console.log("开始监控API请求");

    // 拦截fetch请求
    window.fetch = function (input, init) {
      if (!isMonitoring) return originalFetch.apply(this, arguments);

      const url = normalizeRequestUrl(input);
      if (!shouldMonitorUrl(url)) return originalFetch.apply(this, arguments);

      // Request 对象与 init 参数合并取值
      const isRequest = typeof Request !== "undefined" && input instanceof Request;
      const requestInfo = {
        id: Date.now() + Math.random().toString(36).substr(2, 9),
        url: url,
        method: (init && init.method) || (isRequest && input.method) || "GET",
        timestamp: new Date().toLocaleString(),
        headers: headersToPlainObject((init && init.headers) || (isRequest && input.headers)),
        requestBody: null,
        responseBody: null,
        status: null,
        responseHeaders: null,
        duration: null,
      };

      // 请求体：init.body 优先，其次 Request.clone().text()
      if (init && init.body != null) {
        requestInfo.requestBody = normalizeRequestBody(init.body);
        // 采集阶段不做解密：打开详情时再按需解（避免异步时序问题）

      } else if (isRequest && input.method && input.method.toUpperCase() !== "GET") {
        try {
          input
            .clone()
            .text()
            .then((text) => {
              if (text) {
                requestInfo.requestBody = text;
                // 已上屏时补刷详情（保留滚动位置）
                if (currentlyOpenRequestId === requestInfo.id) {
                  showRequestDetails(requestInfo, { force: true });
                }
              }
            })
            .catch(() => {});
        } catch (e) {
          /* 无法读取请求体时忽略 */
        }
      }

      const startTime = performance.now();

      return originalFetch
        .apply(this, arguments)
        .then((response) => {
          requestInfo.status = response.status;
          requestInfo.duration = performance.now() - startTime;

          // 获取响应头
          requestInfo.responseHeaders = headersToPlainObject(response.headers);

          // 先上屏：拿到响应头就入库（非 2xx、流式响应、响应体迟迟读不完时也不会缺记录）
          requestInfo.responseBody = null;
          addRequestToList(requestInfo);

          // 克隆响应以便读取 body（先 text 再 JSON.parse，兼容非 JSON）。
          // clone 失败属于「响应体采集失败」，不能冒泡到外层 catch，
          // 否则会把已经成功上屏的 2xx 记录改成 ERROR（且 _listed 去重后 UI 不更新）。
          let clonedResponse = null;
          try {
            clonedResponse = response.clone();
          } catch (e) {
            requestInfo.responseBody = "[无法克隆响应体]";
            updateRequestInList(requestInfo);
            return response;
          }
          clonedResponse
            .text()
            .then((text) => {
              const parsed = parseResponseText(text);
              requestInfo.responseBody = parsed.value;
              updateRequestInList(requestInfo);
            })
            .catch(() => {
              requestInfo.responseBody = "[无法解析响应体]";
              updateRequestInList(requestInfo);
            });

          return response;
        })
        .catch((error) => {
          // 这里只会收到原始 fetch 失败（或上游 .then 的意外异常）。
          // 若记录已经上屏，必须原地更新，不能只调用 addRequestToList（会被 _listed 直接忽略）。
          requestInfo.status = "ERROR";
          // 提供更详细的错误信息
          const errorMessage = error?.message || "[未知Fetch错误]";
          requestInfo.responseBody = `[Fetch错误] ${errorMessage}`;
          requestInfo.duration = performance.now() - startTime;
          if (requestInfo._listed) {
            updateRequestInList(requestInfo);
          } else {
            addRequestToList(requestInfo);
          }
          // 同时将错误信息添加到控制台
          addConsoleLog("error", `Fetch错误: ${errorMessage}`, requestInfo.url);
          throw error;
        });
    };

    // 拦截XMLHttpRequest请求
    // 关键：每次 open 都生成独立的 capture，监听器直接绑定该 capture。
    // 业务复用同一个 XHR 实例（先发 A、再发 B）时，若监听器读取实例上的
    // this._requestInfo，会把 B 的请求体/响应体写进 A 的记录，造成错配。
    XMLHttpRequest.prototype.open = function (method, url) {
      const xhr = this;

      // open() 会终止该实例上进行中的请求：先解绑旧监听器，再调用原方法。
      // 旧 capture 此时仍是完整独立的对象，不会读到新请求的字段。
      const previous = detachXhrCapture(xhr);
      const result = originalXHROpen.apply(this, arguments);
      settleAbortedXhrCapture(xhr, previous);

      if (!isMonitoring || !shouldMonitorUrl(url)) {
        return result;
      }

      const capture = {
        id: Date.now() + Math.random().toString(36).substr(2, 9),
        url: normalizeRequestUrl(url),
        method: method,
        timestamp: new Date().toLocaleString(),
        headers: {},
        requestBody: null,
        responseBody: null,
        status: null,
        responseHeaders: null,
        duration: null,
        _startTime: performance.now(),
        _sent: false,
        _listed: false,
      };

      // 拦截 setRequestHeader（每个实例只包裹一次，避免重复 open 时嵌套）
      if (!xhr._wrappedSetRequestHeader) {
        xhr._wrappedSetRequestHeader = true;
        const originalSetRequestHeader = xhr.setRequestHeader;
        xhr.setRequestHeader = function (header, value) {
          if (this._requestInfo) this._requestInfo.headers[header] = value;
          return originalSetRequestHeader.call(this, header, value);
        };
      }

      // 旁路采集：addEventListener 不覆盖业务 onload/onerror
      const listeners = {
        // 响应头到达即上屏：错误响应体很慢或页面随即跳转时，
        // 只等 load 会整条丢失（403/429/503 常见）
        readystatechange: function () {
          if (!capture._sent || capture._listed || xhr.readyState !== 2) return;
          capture.status = xhr.status;
          capture.duration = performance.now() - capture._startTime;
          capture.responseHeaders = readXhrResponseHeaders(xhr);
          capture.responseBody = null;
          addRequestToList(capture);
        },
        load: function () {
          if (!capture._sent) return;
          capture.responseHeaders = readXhrResponseHeaders(xhr);
          finishXhrCapture(xhr, capture, xhr.status);
        },
        error: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "ERROR", "[XHR错误] [XHR网络错误]");
          addConsoleLog("error", "XHR错误: [XHR网络错误]", capture.url);
        },
        timeout: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "TIMEOUT", "[XHR超时]");
        },
        abort: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "ABORT", "[XHR中止]");
        },
      };

      Object.keys(listeners).forEach(function (type) {
        xhr.addEventListener(type, listeners[type]);
      });

      xhr._apiMonXhr = { capture: capture, listeners: listeners };
      xhr._requestInfo = capture;
      return result;
    };

    XMLHttpRequest.prototype.send = function (body) {
      const state = this._apiMonXhr;
      if (isMonitoring && state && state.capture) {
        state.capture._sent = true;
        state.capture.requestBody = normalizeRequestBody(body);
        // 采集阶段不做解密：打开详情时再按需解
      }
      return originalXHRSend.apply(this, arguments);
    };

    // 注意：控制台方法已经在脚本初始化时被拦截，这里不需要重复拦截
    // 确保控制台日志能够继续被捕获
    console.log(`监控已为${getDomainKey()}启动，控制台日志将继续被捕获`);
  }

  // 停止监控
  function stopMonitoring() {
    // 恢复原始方法
    window.fetch = originalFetch;
    XMLHttpRequest.prototype.open = originalXHROpen;
    XMLHttpRequest.prototype.send = originalXHRSend;

    // 注意：不再恢复原始console方法，以确保始终捕获控制台日志
    // 但仍然记录停止监控的日志
    console.log(`监控已为${getDomainKey()}停止，但控制台日志仍将被捕获`);
  }
