  // ========== 加解密工具 Tab ==========
  // 两个场景分开，输入与明文各占一块：
  //   请求：请求密文 → 请求明文（也可把明文加密为信封，结果显示在本区）
  //   返回：必须同时提供「请求密文」与「返回密文」→ 返回明文
  //         返回复用请求的会话密钥，单独一个返回体无法还原，因此强制双输入。
  // 该 Tab 属于手动操作，不受设置里的「自动解密」开关影响。

  let cryptoToolRefs = null;
  // 记录「产出该明文时对应的输入」，输入变化后标记结果已过期（不直接清空，避免误删）
  const cryptoToolSource = { request: "", response: "" };

  function setCryptoToolStatus(message, tone) {
    if (!cryptoToolRefs || !cryptoToolRefs.status) return;
    const el = cryptoToolRefs.status;
    el.textContent = message || "";
    el.className = "cryptotool-status" + (tone ? " is-" + tone : "");
    el.style.display = message ? "" : "none";
  }

  // 请求密文框提示：是否真的是信封
  function syncRequestBadge() {
    if (!cryptoToolRefs) return;
    const text = cryptoToolRefs.requestInput.value.trim();
    const badge = cryptoToolRefs.requestBadge;
    if (!text) {
      badge.textContent = "待输入";
      badge.className = "cryptotool-badge";
      return;
    }
    const obj = parseBodyObject(text);
    const envelope = obj && typeof obj === "object" ? findEnvelopeNode(obj, 0) : null;
    if (envelope) {
      badge.textContent = "请求信封 · 可解密";
      badge.className = "cryptotool-badge is-decrypt";
    } else if (looksLikeCipherBase64(text)) {
      badge.textContent = "不是请求信封";
      badge.className = "cryptotool-badge is-failed";
    } else {
      badge.textContent = "非信封文本";
      badge.className = "cryptotool-badge is-failed";
    }
  }

  // 返回密文框提示：必须是含 nonce + encData 的对象
  function syncResponseBadge() {
    if (!cryptoToolRefs) return;
    const text = cryptoToolRefs.responseInput.value.trim();
    const badge = cryptoToolRefs.responseBadge;
    if (!text) {
      badge.textContent = "待输入";
      badge.className = "cryptotool-badge";
      return;
    }
    const obj = parseBodyObject(text);
    if (obj && typeof obj === "object" && findEncNode(obj, "", 0)) {
      badge.textContent = "返回体 · 含 encData";
      badge.className = "cryptotool-badge is-decrypt";
    } else {
      badge.textContent = "缺 nonce / encData";
      badge.className = "cryptotool-badge is-failed";
    }
  }

  // 输出到指定明文块（JSON 自动缩进）
  function writeCryptoToolOutput(side, text, mode, label, source) {
    if (source) cryptoToolSource[side] = source;
    const outEl = side === "response" ? cryptoToolRefs.responseOutput : cryptoToolRefs.requestOutput;
    const badgeEl =
      side === "response" ? cryptoToolRefs.responseResultBadge : cryptoToolRefs.requestResultBadge;
    let outputText = text;
    if (mode === "decrypt") {
      const parsed = tryParseJsonValue(outputText);
      if (parsed != null) {
        try {
          outputText = JSON.stringify(parsed, null, 2);
        } catch (e) {
          /* 保持原样 */
        }
      }
    }
    outEl.value = outputText;
    badgeEl.textContent = label || "";
    badgeEl.className =
      "cryptotool-badge" +
      (mode === "decrypt" ? " is-decrypt" : mode === "encrypt" ? " is-encrypt" : "");
  }

  function clearCryptoToolOutput(side) {
    if (side === "response") {
      cryptoToolRefs.responseOutput.value = "";
      cryptoToolRefs.responseResultBadge.textContent = "";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge";
      cryptoToolSource.response = "";
    } else {
      cryptoToolRefs.requestOutput.value = "";
      cryptoToolRefs.requestResultBadge.textContent = "";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge";
      cryptoToolSource.request = "";
      // 加密态标题复位
      if (cryptoToolRefs.requestResultTitle) {
        cryptoToolRefs.requestResultTitle.textContent = "请求明文";
      }
    }
  }

  // 输入变化后，若旧明文对应的输入已不同，打上「已过期」标记
  function markCryptoToolStale() {
    if (!cryptoToolRefs) return;
    if (
      cryptoToolRefs.requestOutput.value &&
      cryptoToolSource.request &&
      cryptoToolRefs.requestInput.value.trim() !== cryptoToolSource.request
    ) {
      cryptoToolRefs.requestResultBadge.textContent = "已过期 · 输入已变更";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-stale";
    }
    if (
      cryptoToolRefs.responseOutput.value &&
      cryptoToolSource.response &&
      cryptoToolRefs.requestInput.value.trim() + "\u0000" + cryptoToolRefs.responseInput.value.trim() !==
        cryptoToolSource.response
    ) {
      cryptoToolRefs.responseResultBadge.textContent = "已过期 · 输入已变更";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge is-stale";
    }
  }

  // 当前站点密钥环境
  function updateCryptoToolEnvBadge() {
    if (!cryptoToolRefs || !cryptoToolRefs.env) return;
    const el = cryptoToolRefs.env;
    const env = currentCryptoEnv();
    const signers = listConfiguredSigners(env);
    el.className = "cryptotool-env " + (env === "prod" ? "is-prod" : "is-test");
    el.textContent =
      "当前站点：" +
      (window.location.hostname || "unknown") +
      " · " +
      (env === "prod" ? "生产环境" : "测试环境") +
      " · " +
      (signers.length ? "私钥可用（解密时自动匹配）" : "未配置私钥（只能加密）");
  }

  // 【请求】解密：结果写入「请求明文」块
  function runRequestDecrypt() {
    clearCryptoToolOutput("request");
    const r = decryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      cryptoToolRefs.requestResultBadge.textContent = "失败";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    writeCryptoToolOutput(
      "request",
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : ""),
      cryptoToolRefs.requestInput.value.trim()
    );
    setCryptoToolStatus(
      "请求解密成功（timestamp=" +
        r.session.timestamp +
        "）。解对应返回体时，请保留左侧请求密文不要清空。",
      "ok"
    );
  }

  // 【请求】加密：结果（信封密文）写入「请求明文」位置，标题临时改为「请求密文」
  function runRequestEncrypt() {
    clearCryptoToolOutput("request");
    const r = encryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      cryptoToolRefs.requestResultBadge.textContent = "失败";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    if (cryptoToolRefs.requestResultTitle) {
      cryptoToolRefs.requestResultTitle.textContent = "加密结果";
    }
    writeCryptoToolOutput(
      "request",
      r.output,
      "encrypt",
      "已加密 · " + (r.env === "prod" ? "生产公钥" : "测试公钥"),
      cryptoToolRefs.requestInput.value.trim()
    );
    setCryptoToolStatus("加密成功。上方为请求信封 JSON，可直接用于抓包对比或接口调试。", "ok");
  }

  // 【返回】解密：请求 + 返回 → 返回明文块
  function runResponseDecrypt() {
    clearCryptoToolOutput("response");
    const r = decryptResponseInput(
      cryptoToolRefs.requestInput.value,
      cryptoToolRefs.responseInput.value
    );
    if (!r.ok) {
      cryptoToolRefs.responseResultBadge.textContent = "失败";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    writeCryptoToolOutput(
      "response",
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : ""),
      // 返回的明文同时依赖左侧请求密文，两侧任一变化都视为过期
      cryptoToolRefs.requestInput.value.trim() + "\u0000" + cryptoToolRefs.responseInput.value.trim()
    );
    setCryptoToolStatus(
      "返回解密成功（复用请求会话：timestamp=" + r.session.timestamp + "）。",
      "ok"
    );
  }

  function initCryptoToolTab() {
    if (!monitorWindow || monitorWindow.closed) return;
    const doc = monitorWindow.document;
    const panel = doc.getElementById("cryptotool-panel");
    if (!panel) return;

    cryptoToolRefs = {
      panel: panel,
      env: doc.getElementById("cryptotool-env"),
      requestInput: doc.getElementById("cryptotool-request"),
      responseInput: doc.getElementById("cryptotool-response"),
      requestBadge: doc.getElementById("cryptotool-request-badge"),
      responseBadge: doc.getElementById("cryptotool-response-badge"),
      requestOutput: doc.getElementById("cryptotool-request-output"),
      responseOutput: doc.getElementById("cryptotool-response-output"),
      requestResultTitle: doc.getElementById("cryptotool-request-result-title"),
      requestResultBadge: doc.getElementById("cryptotool-request-result-badge"),
      responseResultBadge: doc.getElementById("cryptotool-response-result-badge"),
      status: doc.getElementById("cryptotool-status"),
      runDecrypt: doc.getElementById("cryptotool-request-decrypt"),
      runEncrypt: doc.getElementById("cryptotool-request-encrypt"),
      runResponse: doc.getElementById("cryptotool-response-decrypt"),
      requestCopy: doc.getElementById("cryptotool-request-copy"),
      requestSwap: doc.getElementById("cryptotool-request-swap"),
      responseCopy: doc.getElementById("cryptotool-response-copy"),
      responseSwap: doc.getElementById("cryptotool-response-swap"),
      clear: doc.getElementById("cryptotool-clear"),
    };
    if (!cryptoToolRefs.requestInput || !cryptoToolRefs.requestOutput) return;

    cryptoToolRefs.requestInput.addEventListener("input", () => {
      syncRequestBadge();
      syncResponseBadge();
      markCryptoToolStale();
    });
    cryptoToolRefs.responseInput.addEventListener("input", () => {
      syncResponseBadge();
      markCryptoToolStale();
    });

    // Ctrl+Enter：在请求框执行请求解密；在返回框执行返回解密
    const bindEnter = (el, fn) => {
      el.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          fn();
        }
      });
    };
    bindEnter(cryptoToolRefs.requestInput, runRequestDecrypt);
    bindEnter(cryptoToolRefs.responseInput, runResponseDecrypt);

    cryptoToolRefs.runDecrypt.addEventListener("click", runRequestDecrypt);
    cryptoToolRefs.runEncrypt.addEventListener("click", runRequestEncrypt);
    cryptoToolRefs.runResponse.addEventListener("click", runResponseDecrypt);

    // 每个结果块自己的「复制 / → 输入」
    const bindResultActions = (side, copyEl, swapEl, inputEl) => {
      const outEl = side === "response" ? cryptoToolRefs.responseOutput : cryptoToolRefs.requestOutput;
      copyEl.addEventListener("click", () => {
        if (!outEl.value) {
          setCryptoToolStatus("结果为空，没有可复制的内容", "error");
          return;
        }
        copyTextToMonitor(outEl.value);
        setCryptoToolStatus("已复制" + (side === "response" ? "返回明文" : "请求明文"), "ok");
      });
      swapEl.addEventListener("click", () => {
        if (!outEl.value) {
          setCryptoToolStatus("结果为空，没有可交换的内容", "error");
          return;
        }
        inputEl.value = outEl.value;
        clearCryptoToolOutput(side);
        syncRequestBadge();
        syncResponseBadge();
        setCryptoToolStatus(
          "已将结果移到" + (side === "response" ? "「返回」" : "「请求」") + "输入框",
          ""
        );
      });
    };
    bindResultActions(
      "request",
      cryptoToolRefs.requestCopy,
      cryptoToolRefs.requestSwap,
      cryptoToolRefs.requestInput
    );
    bindResultActions(
      "response",
      cryptoToolRefs.responseCopy,
      cryptoToolRefs.responseSwap,
      cryptoToolRefs.responseInput
    );

    cryptoToolRefs.clear.addEventListener("click", () => {
      cryptoToolRefs.requestInput.value = "";
      cryptoToolRefs.responseInput.value = "";
      clearCryptoToolOutput("request");
      clearCryptoToolOutput("response");
      syncRequestBadge();
      syncResponseBadge();
      setCryptoToolStatus("", "");
    });

    syncRequestBadge();
    syncResponseBadge();
    updateCryptoToolEnvBadge();
    setCryptoToolStatus("", "");
  }
