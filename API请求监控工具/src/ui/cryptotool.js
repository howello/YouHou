  // ========== 加解密工具 Tab ==========
  // 手动输入明文 → 加密为密文（请求信封 JSON）；输入密文 → 解密为明文。
  // 密文支持：请求信封 JSON、响应体（含 encData）、单独 encData（需 advanced 参数）。
  // 该 Tab 属于「手动操作」，不受设置里的「自动解密」开关影响。

  let cryptoToolRefs = null;

  // 判断输入将要走哪个方向（用于按钮/徽章提示）
  function detectCryptoToolInput(text) {
    const input = String(text == null ? "" : text).trim();
    if (!input) return { kind: "empty", mode: "", label: "自动识别" };

    const obj = parseBodyObject(input);
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      if (isEnvelopeObject(obj)) {
        return { kind: "envelope", mode: "decrypt", label: "将解密 · 请求信封" };
      }
      if (findEncNode(obj, "", 0)) {
        return { kind: "inner", mode: "decrypt", label: "将解密 · 响应体" };
      }
      return { kind: "json", mode: "encrypt", label: "将加密 · JSON 明文" };
    }

    if (looksLikeCipherBase64(input)) {
      return { kind: "base64", mode: "decrypt", label: "将解密 · Base64 密文" };
    }
    return { kind: "text", mode: "encrypt", label: "将加密 · 文本明文" };
  }

  // 当前站点对应的密钥组（仅展示用；解密时仍会依次尝试所有私钥）
  function updateCryptoToolEnvBadge() {
    if (!cryptoToolRefs) return;
    const el = cryptoToolRefs.env;
    if (!el) return;
    const env = currentCryptoEnv();
    const signers = listConfiguredSigners(env);
    const hasSigner = signers.length > 0;
    const preferred = env === "prod" ? "生产环境" : "测试环境";
    el.className = "cryptotool-env " + (env === "prod" ? "is-prod" : "is-test");
    el.textContent =
      "当前站点：" +
      (window.location.hostname || "unknown") +
      " · " +
      preferred +
      " · " +
      (hasSigner ? "私钥可用（解密时自动匹配）" : "未配置私钥（只能加密）");
  }

  // 结果区提示
  function setCryptoToolStatus(message, tone) {
    if (!cryptoToolRefs || !cryptoToolRefs.status) return;
    const el = cryptoToolRefs.status;
    el.textContent = message || "";
    el.className = "cryptotool-status" + (tone ? " is-" + tone : "");
    el.style.display = message ? "" : "none";
  }

  // 输入变化：更新「将加密 / 将解密」徽章
  function syncCryptoToolDetect() {
    if (!cryptoToolRefs) return;
    const info = detectCryptoToolInput(cryptoToolRefs.input.value);
    cryptoToolRefs.inputBadge.textContent = info.label;
    cryptoToolRefs.inputBadge.className =
      "cryptotool-badge" +
      (info.mode === "decrypt" ? " is-decrypt" : info.mode === "encrypt" ? " is-encrypt" : "");
    cryptoToolRefs.run.textContent =
      info.mode === "decrypt" ? "解密为明文" : info.mode === "encrypt" ? "加密为密文" : "加密 / 解密";
  }

  // 解密请求信封成功后，把会话参数回填到「响应体解密参数」里
  function fillCryptoToolSession(session, nonce) {
    if (!cryptoToolRefs) return;
    if (session) {
      if (session.timestamp) cryptoToolRefs.timestamp.value = String(session.timestamp);
      if (session.sessionKey) cryptoToolRefs.sessionKey.value = session.sessionKey;
      if (session.version) cryptoToolRefs.version.value = session.version;
    }
    if (nonce) cryptoToolRefs.nonce.value = nonce;
  }

  function runCryptoTool() {
    if (!cryptoToolRefs) return;
    const input = cryptoToolRefs.input.value;
    if (!String(input).trim()) {
      setCryptoToolStatus("请输入要加解密的内容", "error");
      return;
    }

    const options = {
      timestamp: cryptoToolRefs.timestamp.value.trim(),
      sessionKey: cryptoToolRefs.sessionKey.value.trim(),
      nonce: cryptoToolRefs.nonce.value.trim(),
      version: cryptoToolRefs.version.value.trim(),
    };

    const result = transformCryptoInput(input, options);
    if (!result.ok) {
      cryptoToolRefs.output.value = "";
      cryptoToolRefs.resultBadge.textContent = "失败";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(result.error || "处理失败", "error");
      return;
    }

    // 解密结果若是 JSON，自动缩进美化（复制/交换也拿到同一份内容）
    let outputText = result.output;
    if (result.mode === "decrypt") {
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
    const label =
      result.mode === "decrypt"
        ? "已解密" + (result.signer && result.signer.label ? " · " + result.signer.label : "")
        : "已加密" + (result.env ? " · " + (result.env === "prod" ? "生产公钥" : "测试公钥") : "");
    cryptoToolRefs.resultBadge.textContent = label;
    cryptoToolRefs.resultBadge.className = "cryptotool-badge " + (result.mode === "decrypt" ? "is-decrypt" : "is-encrypt");

    // 回填会话参数：解请求信封时结果里带 session；解响应内层时把输入里的 nonce 带上
    if (result.session) {
      fillCryptoToolSession(result.session, null);
    } else if (result.format === "inner" || result.format === "base64") {
      const obj = parseBodyObject(input);
      const hit = obj && typeof obj === "object" ? findEncNode(obj, "", 0) : null;
      if (hit && hit.payload.nonce) fillCryptoToolSession(null, hit.payload.nonce);
    }

    let okText;
    if (result.mode === "encrypt") {
      okText = "加密成功。密文为请求信封 JSON，可直接用于抓包对比或接口调试。";
    } else if (result.format === "envelope") {
      okText =
        "解密成功。已缓存该请求的 timestamp 与会话密钥，可直接粘贴对应响应体继续解。";
    } else {
      okText = "解密成功。";
    }
    setCryptoToolStatus(okText, "ok");
  }

  // 绑定加解密 Tab 的交互（只在窗口初始化时调用一次）
  function initCryptoToolTab() {
    if (!monitorWindow || monitorWindow.closed) return;
    const doc = monitorWindow.document;
    const panel = doc.getElementById("cryptotool-panel");
    if (!panel) return;

    cryptoToolRefs = {
      panel: panel,
      env: doc.getElementById("cryptotool-env"),
      input: doc.getElementById("cryptotool-input"),
      output: doc.getElementById("cryptotool-output"),
      inputBadge: doc.getElementById("cryptotool-input-badge"),
      resultBadge: doc.getElementById("cryptotool-result-badge"),
      run: doc.getElementById("cryptotool-run"),
      swap: doc.getElementById("cryptotool-swap"),
      clear: doc.getElementById("cryptotool-clear"),
      copy: doc.getElementById("cryptotool-copy"),
      status: doc.getElementById("cryptotool-status"),
      advanced: doc.getElementById("cryptotool-advanced"),
      timestamp: doc.getElementById("cryptotool-timestamp"),
      nonce: doc.getElementById("cryptotool-nonce"),
      sessionKey: doc.getElementById("cryptotool-sessionkey"),
      version: doc.getElementById("cryptotool-version"),
    };
    if (!cryptoToolRefs.input || !cryptoToolRefs.output) return;

    cryptoToolRefs.input.addEventListener("input", syncCryptoToolDetect);
    cryptoToolRefs.input.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runCryptoTool();
      }
    });

    cryptoToolRefs.run.addEventListener("click", runCryptoTool);

    cryptoToolRefs.swap.addEventListener("click", () => {
      const out = cryptoToolRefs.output.value;
      if (!out) {
        setCryptoToolStatus("结果为空，没有可交换的内容", "error");
        return;
      }
      cryptoToolRefs.input.value = out;
      cryptoToolRefs.output.value = "";
      cryptoToolRefs.resultBadge.textContent = "";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge";
      syncCryptoToolDetect();
      setCryptoToolStatus("已将结果移到输入框", "");
    });

    cryptoToolRefs.clear.addEventListener("click", () => {
      cryptoToolRefs.input.value = "";
      cryptoToolRefs.output.value = "";
      cryptoToolRefs.resultBadge.textContent = "";
      cryptoToolRefs.resultBadge.className = "cryptotool-badge";
      setCryptoToolStatus("", "");
      syncCryptoToolDetect();
    });

    cryptoToolRefs.copy.addEventListener("click", () => {
      if (!cryptoToolRefs.output.value) {
        setCryptoToolStatus("结果为空，没有可复制的内容", "error");
        return;
      }
      copyTextToMonitor(cryptoToolRefs.output.value);
      setCryptoToolStatus("已复制结果", "ok");
    });

    syncCryptoToolDetect();
    updateCryptoToolEnvBadge();
    setCryptoToolStatus("", "");
  }
