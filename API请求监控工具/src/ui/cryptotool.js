  // ========== 加解密工具 Tab ==========
  // 两个场景分开：
  //   请求：可直接解密（信封自带 encKey/nonce/timestamp）；也可把明文加密为信封。
  //   返回：必须同时提供「请求密文」与「返回密文」——返回复用请求的会话密钥，
  //         单独一个返回体无法还原会话，因此强制双输入。
  // 该 Tab 属于手动操作，不受设置里的「自动解密」开关影响。

  let cryptoToolRefs = null;

  // 响应区提示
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

  // 结果输出（JSON 自动缩进）
  function setCryptoToolOutput(text, mode, label) {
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
    cryptoToolRefs.output.value = outputText;
    cryptoToolRefs.resultBadge.textContent = label || "";
    cryptoToolRefs.resultBadge.className =
      "cryptotool-badge" +
      (mode === "decrypt" ? " is-decrypt" : mode === "encrypt" ? " is-encrypt" : "");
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

  function clearCryptoToolResult() {
    cryptoToolRefs.output.value = "";
    cryptoToolRefs.resultBadge.textContent = "";
    cryptoToolRefs.resultBadge.className = "cryptotool-badge";
    setCryptoToolStatus("", "");
  }

  // 【请求】解密
  function runRequestDecrypt() {
    const r = decryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      clearCryptoToolResult();
      cryptoToolRefs.resultBadge.textContent = "失败";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    setCryptoToolOutput(
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : "")
    );
    setCryptoToolStatus(
      "请求解密成功。timestamp=" +
        r.session.timestamp +
        " 已记录，可用于解对应返回体。",
      "ok"
    );
  }

  // 【请求】加密
  function runRequestEncrypt() {
    const r = encryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      clearCryptoToolResult();
      cryptoToolRefs.resultBadge.textContent = "失败";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    setCryptoToolOutput(
      r.output,
      "encrypt",
      "已加密 · " + (r.env === "prod" ? "生产公钥" : "测试公钥")
    );
    setCryptoToolStatus("加密成功。密文为请求信封 JSON，可直接用于抓包对比或接口调试。", "ok");
  }

  // 【返回】解密：请求 + 返回 双输入
  function runResponseDecrypt() {
    const r = decryptResponseInput(
      cryptoToolRefs.requestInput.value,
      cryptoToolRefs.responseInput.value
    );
    if (!r.ok) {
      clearCryptoToolResult();
      cryptoToolRefs.resultBadge.textContent = "失败";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    setCryptoToolOutput(
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : "")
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
      output: doc.getElementById("cryptotool-output"),
      resultBadge: doc.getElementById("cryptotool-result-badge"),
      status: doc.getElementById("cryptotool-status"),
      runDecrypt: doc.getElementById("cryptotool-request-decrypt"),
      runEncrypt: doc.getElementById("cryptotool-request-encrypt"),
      runResponse: doc.getElementById("cryptotool-response-decrypt"),
      swap: doc.getElementById("cryptotool-swap"),
      clear: doc.getElementById("cryptotool-clear"),
      copy: doc.getElementById("cryptotool-copy"),
    };
    if (!cryptoToolRefs.requestInput || !cryptoToolRefs.output) return;

    cryptoToolRefs.requestInput.addEventListener("input", () => {
      syncRequestBadge();
      syncResponseBadge();
    });
    cryptoToolRefs.responseInput.addEventListener("input", syncResponseBadge);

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

    cryptoToolRefs.swap.addEventListener("click", () => {
      const out = cryptoToolRefs.output.value;
      if (!out) {
        setCryptoToolStatus("结果为空，没有可交换的内容", "error");
        return;
      }
      cryptoToolRefs.requestInput.value = out;
      cryptoToolRefs.responseInput.value = "";
      clearCryptoToolResult();
      syncRequestBadge();
      syncResponseBadge();
      setCryptoToolStatus("已将结果移到「请求」输入框", "");
    });

    cryptoToolRefs.clear.addEventListener("click", () => {
      cryptoToolRefs.requestInput.value = "";
      cryptoToolRefs.responseInput.value = "";
      clearCryptoToolResult();
      syncRequestBadge();
      syncResponseBadge();
    });

    cryptoToolRefs.copy.addEventListener("click", () => {
      if (!cryptoToolRefs.output.value) {
        setCryptoToolStatus("结果为空，没有可复制的内容", "error");
        return;
      }
      copyTextToMonitor(cryptoToolRefs.output.value);
      setCryptoToolStatus("已复制结果", "ok");
    });

    syncRequestBadge();
    syncResponseBadge();
    updateCryptoToolEnvBadge();
    setCryptoToolStatus("", "");
  }
