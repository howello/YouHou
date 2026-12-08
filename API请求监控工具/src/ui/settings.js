  // 设置面板的 Esc 监听（跨多次打开共享引用，避免重复打开后残留）
  let settingsEscHandler = null;

  function removeSettingsEscHandler() {
    if (settingsEscHandler) {
      document.removeEventListener("keydown", settingsEscHandler);
      settingsEscHandler = null;
    }
  }

  function openSettingsDialog() {
    const existing = document.getElementById("api-monitor-settings-overlay");
    if (existing) {
      removeSettingsEscHandler();
      existing.remove();
    }

    const cfg = getDecryptConfig();
    const keywords = getMonitorKeywords();

    // 样式注入一次（含暗色支持与动效）
    const styleId = "api-monitor-settings-style";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        #api-monitor-settings-overlay {
          position: fixed; inset: 0; z-index: 2147483646;
          background: rgba(15, 23, 42, 0.45);
          display: flex; align-items: center; justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
          animation: apiSettingsFade .16s ease;
        }
        @keyframes apiSettingsFade { from { opacity: 0; } to { opacity: 1; } }
        .api-settings-panel {
          width: min(600px, 94vw);
          max-height: 88vh;
          display: flex;
          flex-direction: column;
          background: #fff;
          border-radius: 14px;
          box-shadow: 0 20px 60px rgba(15, 23, 42, .3);
          overflow: hidden;
          animation: apiSettingsPop .18s cubic-bezier(.2,.9,.3,1.1);
        }
        @keyframes apiSettingsPop { from { transform: translateY(8px) scale(.985); opacity: .6; } to { transform: none; opacity: 1; } }
        .api-settings-head {
          display: flex; align-items: center; justify-content: space-between;
          padding: 16px 20px 12px;
          border-bottom: 1px solid #eef2f7;
        }
        .api-settings-head h3 { margin: 0; font-size: 16px; font-weight: 600; color: #111827; }
        .api-settings-head .sub { font-size: 12px; color: #94a3b8; margin-top: 2px; }
        .api-settings-close {
          width: 28px; height: 28px; border: none; border-radius: 7px;
          background: #f3f6fa; color: #64748b; font-size: 16px; line-height: 1;
          cursor: pointer; transition: background .15s, color .15s;
        }
        .api-settings-close:hover { background: #e8eef5; color: #111827; }
        .api-settings-body { padding: 16px 20px; overflow-y: auto; }
        .api-settings-section + .api-settings-section { margin-top: 18px; }
        .api-settings-section-title {
          display: flex; align-items: center; gap: 7px;
          font-size: 13px; font-weight: 600; color: #1565c0; margin-bottom: 4px;
        }
        .api-settings-section-title::before {
          content: ""; width: 3px; height: 13px; border-radius: 2px; background: #2196F3;
        }
        .api-settings-hint { font-size: 12px; color: #7b8794; line-height: 1.55; margin: 6px 0 10px; }
        .api-settings-field { margin-bottom: 12px; }
        .api-settings-field:last-child { margin-bottom: 0; }
        .api-settings-field label {
          display: flex; align-items: center; gap: 6px;
          font-size: 12px; font-weight: 600; color: #0f172a; margin-bottom: 5px;
        }
        .api-settings-field .badge {
          font-size: 10px; font-weight: 600; padding: 1px 6px;
          border-radius: 999px; background: #eef2f7; color: #64748b; letter-spacing: .3px;
        }
        .api-settings-field .badge[data-state="ok"] { background: #ecfdf3; color: #15803d; }
        .api-settings-field .badge[data-state="warn"] { background: #fef2f2; color: #b91c1c; }
        .api-settings-field input {
          width: 100%; box-sizing: border-box;
          padding: 9px 11px;
          border: 1px solid #d8e0ea; border-radius: 8px;
          font-size: 13px; color: #0f172a;
          font-family: ui-monospace, Consolas, "SFMono-Regular", monospace;
          outline: none; background: #fbfdff;
          transition: border-color .15s, box-shadow .15s, background .15s;
        }
        .api-settings-field input::placeholder { color: #a8b3c1; font-family: inherit; }
        .api-settings-field input:focus {
          border-color: #2196F3; background: #fff;
          box-shadow: 0 0 0 3px rgba(33, 150, 243, .14);
        }
        .api-settings-field .key-toggle {
          margin-left: auto; border: none; background: transparent;
          color: #64748b; font-size: 11px; cursor: pointer; padding: 0 2px;
        }
        .api-settings-field .key-toggle:hover { color: #1565c0; }
        .api-settings-field textarea:focus { border-color: #2196F3; background: #fff; box-shadow: 0 0 0 3px rgba(33,150,243,.14); }
        /* 暗色模式：注意力焦点底色跟随深色主题 */
        @media (prefers-color-scheme: dark) {
          .api-settings-field textarea:focus { background: #0b1220; }
        }
        .api-settings-key-status {
          margin-top: 6px; font-size: 11.5px; line-height: 1.5; color: #7b8794;
        }
        .api-settings-key-status[data-state="ok"] { color: #15803d; }
        .api-settings-key-status[data-state="error"] { color: #b91c1c; }
        /* 自动解密：独立开关卡片，放在密钥区最上方 */
        .api-settings-switch-card {
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px; margin-bottom: 12px; padding: 12px 14px;
          border: 1px solid #dbeafe; border-radius: 10px;
          background: linear-gradient(180deg, #f0f7ff 0%, #f8fbff 100%);
        }
        .api-settings-switch-card.is-on { border-color: #2196F3; background: #eaf4ff; }
        .api-settings-switch-text { display: flex; flex-direction: column; gap: 2px; }
        .api-settings-switch-title { font-size: 13.5px; font-weight: 600; color: #0f172a; }
        .api-settings-switch-desc { font-size: 11.5px; color: #64748b; }
        .api-settings-switch {
          position: relative; width: 40px; height: 22px; flex-shrink: 0;
          border-radius: 999px; border: none; cursor: pointer;
          background: #cbd5e1; transition: background .18s;
          padding: 0;
        }
        .api-settings-switch::after {
          content: ""; position: absolute; top: 3px; left: 3px;
          width: 16px; height: 16px; border-radius: 50%;
          background: #fff; box-shadow: 0 1px 3px rgba(15,23,42,.3);
          transition: transform .18s;
        }
        .api-settings-switch[aria-checked="true"] { background: #2196F3; }
        .api-settings-switch[aria-checked="true"]::after { transform: translateX(18px); }
        .api-settings-switch-label { margin: 0 !important; font-weight: 500 !important; }
        .api-settings-env {
          display: flex; align-items: center; flex-wrap: wrap; gap: 7px;
          margin-bottom: 10px; padding: 7px 10px;
          border-radius: 8px; font-size: 11.5px; line-height: 1.5;
          background: #f3f6fa; border: 1px solid #e8eef5; color: #475569;
        }
        .api-settings-env .env-dot {
          width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; flex-shrink: 0;
        }
        .api-settings-env-test { background: #f0f7ff; border-color: #dbeafe; color: #1d4ed8; }
        .api-settings-env-test .env-dot { background: #2196F3; }
        .api-settings-env-prod { background: #fff8e6; border-color: #f5e0b0; color: #a16207; }
        .api-settings-env-prod .env-dot { background: #f59e0b; }
        .api-settings-env .env-note {
          flex-basis: 100%; color: #7b8794; font-size: 10.5px;
        }
        .env-dot { width: 7px; height: 7px; border-radius: 50%; background: #94a3b8; flex-shrink: 0; display: inline-block; }
        .env-dot.dot-test { background: #2196F3; }
        .env-dot.dot-prod { background: #f59e0b; }
        .api-key-group {
          margin-top: 10px; padding: 10px 12px 6px;
          border: 1px solid #e8eef5; border-radius: 10px; background: #fbfdff;
        }
        .api-key-group-head {
          display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
          margin-bottom: 10px; padding-bottom: 7px; border-bottom: 1px dashed #e8eef5;
        }
        .api-key-group-title { font-size: 13px; font-weight: 600; color: #111827; }
        .api-key-group-head .detail-badge[data-state="warn"] {
          background: #fef2f2; color: #b91c1c;
        }
        .api-key-group-desc { font-size: 11px; color: #94a3b8; font-family: ui-monospace, Consolas, monospace; }
        .api-key-group .api-settings-field { margin-bottom: 10px; }
        .api-key-group .api-settings-field label { font-size: 12px; }
        /* 敏感字段密钥：两列网格，密文遮罩与 RSA 密钥一致 */
        .api-key-grid {
          display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px;
        }
        .api-key-grid .api-settings-field { margin-bottom: 0; }
        @media (max-width: 640px) { .api-key-grid { grid-template-columns: 1fr; } }
        .api-field-input {
          width: 100%; box-sizing: border-box; padding: 8px 10px;
          border: 1px solid #d8e0ea; border-radius: 8px;
          font-size: 12.5px; color: #0f172a; background: #fbfdff;
          outline: none;
          font-family: ui-monospace, Consolas, "SFMono-Regular", monospace;
          transition: border-color .15s, box-shadow .15s, background .15s;
        }
        .api-field-input:focus {
          border-color: #2196F3; background: #fff;
          box-shadow: 0 0 0 3px rgba(33,150,243,.14);
        }
        .api-field-input.is-masked { letter-spacing: .5px; }
        .api-key-textarea {
          width: 100%; box-sizing: border-box;
          padding: 8px 10px; border: 1px solid #d8e0ea; border-radius: 8px;
          font-size: 11px; line-height: 1.45; color: #0f172a; background: #fbfdff;
          outline: none; resize: vertical; min-height: 64px;
          font-family: ui-monospace, Consolas, "SFMono-Regular", monospace;
          transition: border-color .15s, box-shadow .15s, background .15s;
        }
        .api-key-textarea.is-masked,
        .api-field-input.is-masked {
          color: transparent !important;
          text-shadow: 0 0 6px rgba(15, 23, 42, .65);
          caret-color: transparent;
        }
        .api-field-input.is-masked::placeholder { color: transparent; }
        .api-key-pair {
          display: flex; align-items: center; gap: 7px;
          margin: 2px 0 6px; font-size: 11px; color: #7b8794;
        }
        .api-key-pair .detail-badge { font-size: 10px; }
        .api-settings-toast.error { background: #dc2626; }
        .api-settings-tip {
          display: flex; gap: 8px; align-items: flex-start;
          margin-top: 12px; padding: 9px 11px;
          background: #f0f7ff; border: 1px solid #dbeafe; border-radius: 8px;
          font-size: 11.5px; color: #1d4ed8; line-height: 1.55;
        }
        .api-settings-foot {
          display: flex; align-items: center; justify-content: space-between; gap: 10px;
          padding: 12px 20px; border-top: 1px solid #eef2f7; background: #fbfdff;
        }
        .api-settings-foot .left { font-size: 11px; color: #94a3b8; }
        .api-settings-foot .btns { display: flex; gap: 8px; }
        .api-settings-btn {
          padding: 8px 18px; border-radius: 8px; font-size: 13px; cursor: pointer;
          border: 1px solid transparent; transition: background .15s, border-color .15s, transform .05s;
        }
        .api-settings-btn:active { transform: translateY(1px); }
        .api-settings-btn.ghost { background: #fff; border-color: #d8e0ea; color: #334155; }
        .api-settings-btn.ghost:hover { background: #f3f6fa; }
        .api-settings-btn.primary { background: #2196F3; color: #fff; }
        .api-settings-btn.primary:hover { background: #1e88e5; }
        .api-settings-toast {
          position: fixed; left: 50%; top: 24px; transform: translateX(-50%) translateY(-12px);
          padding: 9px 16px; border-radius: 8px; font-size: 13px; color: #fff;
          background: #16a34a; box-shadow: 0 8px 24px rgba(15,23,42,.2);
          opacity: 0; transition: opacity .2s, transform .2s; z-index: 2147483647;
        }
        .api-settings-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
        @media (prefers-color-scheme: dark) {
          .api-settings-panel { background: #1e293b; box-shadow: 0 20px 60px rgba(0,0,0,.55); }
          .api-settings-head { border-bottom-color: #334155; }
          .api-settings-head h3 { color: #e2e8f0; }
          .api-settings-close { background: #27364a; color: #94a3b8; }
          .api-settings-close:hover { background: #334155; color: #e2e8f0; }
          .api-settings-section-title { color: #7dd3fc; }
          .api-settings-hint { color: #94a3b8; }
          .api-settings-field label { color: #cbd5e1; }
          .api-settings-field input { background: #0f172a; border-color: #334155; color: #e2e8f0; }
          .api-settings-field input:focus { background: #0b1220; }
          .api-settings-tip { background: #172554; border-color: #1e3a8a; color: #93c5fd; }
          .api-settings-switch-card { background: #16233a; border-color: #334155; }
          .api-settings-switch-card.is-on { background: #1a2f4a; border-color: #2563eb; }
          .api-settings-switch-title { color: #e2e8f0; }
          .api-settings-switch-desc { color: #94a3b8; }
          .api-settings-field .badge { background: #27364a; color: #94a3b8; }
          .api-settings-field .badge[data-state="ok"] { background: #14351f; color: #4ade80; }
          .api-settings-field .badge[data-state="warn"] { background: #3a1a1a; color: #f87171; }
          .api-key-group { background: #16233a; border-color: #334155; }
          .api-key-group-title { color: #e2e8f0; }
          .api-key-group-head { border-bottom-color: #334155; }
          .api-key-group-head .detail-badge[data-state="warn"] {
            background: #3a1a1a; color: #f87171;
          }
          .api-key-textarea { background: #0f172a; border-color: #334155; color: #e2e8f0; }
          .api-field-input { background: #0f172a; border-color: #334155; color: #e2e8f0; }
          .api-field-input:focus { background: #0b1220; }
          /* 暗色下遮罩必须用浅色描边，否则深色底上完全看不见 */
          .api-key-textarea.is-masked,
          .api-field-input.is-masked {
            color: transparent !important;
            text-shadow: 0 0 7px rgba(226, 232, 240, .7);
          }
          .api-key-pair { color: #94a3b8; }
          .api-settings-foot { background: #16233a; border-top-color: #334155; }
          .api-settings-btn.ghost { background: #27364a; border-color: #3b4a61; color: #cbd5e1; }
          .api-settings-btn.ghost:hover { background: #334155; }
        }
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    const overlay = document.createElement("div");
    overlay.id = "api-monitor-settings-overlay";

    // 统一关闭入口：所有关闭路径（× / 取消 / 保存 / 点遮罩 / Esc）都要
    // 移除 keydown 监听，否则反复打开设置会不断累积闭包。
    const closeSettings = () => {
      // 已被其他路径关闭时不再动全局 Esc 监听（避免误删新打开面板的监听）
      if (!overlay.parentNode) return;
      removeSettingsEscHandler();
      overlay.remove();
    };

    const panel = document.createElement("div");
    panel.className = "api-settings-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");

    // 头部
    const head = document.createElement("div");
    head.className = "api-settings-head";
    const headText = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = "API 监控设置";
    // 副标题直接显示当前站点环境
    const curEnv = currentCryptoEnv();
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.innerHTML =
      '<span class="env-dot ' +
      (curEnv === "prod" ? "dot-prod" : "dot-test") +
      '"></span>当前站点：' +
      (curEnv === "prod" ? "生产环境" : "测试环境") +
      "（" +
      escapeText(window.location.hostname || "unknown") +
      "）";
    headText.appendChild(title);
    headText.appendChild(sub);
    const closeBtn = document.createElement("button");
    closeBtn.className = "api-settings-close";
    closeBtn.type = "button";
    closeBtn.title = "关闭";
    closeBtn.textContent = "×";
    closeBtn.onclick = () => closeSettings();
    head.appendChild(headText);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    const body = document.createElement("div");
    body.className = "api-settings-body";

    // 监控关键字
    const kwSection = document.createElement("div");
    kwSection.className = "api-settings-section";
    const kwTitle = document.createElement("div");
    kwTitle.className = "api-settings-section-title";
    kwTitle.textContent = "监控 URL 关键字";
    kwSection.appendChild(kwTitle);

    const kwField = document.createElement("div");
    kwField.className = "api-settings-field";
    const keywordsInput = document.createElement("input");
    keywordsInput.type = "text";
    keywordsInput.placeholder = "多个关键字用英文逗号分隔，如 has-pss-cw-local, hsa-pss-pw";
    keywordsInput.value = keywords.join(", ");
    keywordsInput.spellcheck = false;
    keywordsInput.autocomplete = "off";
    kwField.appendChild(keywordsInput);
    kwSection.appendChild(kwField);
    body.appendChild(kwSection);

    // 解密参数：生产 / 测试两套密钥（各含私钥 + 公钥）
    const decSection = document.createElement("div");
    decSection.className = "api-settings-section";
    const decTitle = document.createElement("div");
    decTitle.className = "api-settings-section-title";
    decTitle.textContent = "加解密密钥";
    decSection.appendChild(decTitle);

    // 自动解密开关（放在密钥区最上方，最显眼）
    const autoField = document.createElement("div");
    autoField.className = "api-settings-switch-card" + (cfg.autoDecrypt !== false ? " is-on" : "");
    const autoText = document.createElement("div");
    autoText.className = "api-settings-switch-text";
    const autoTitle = document.createElement("span");
    autoTitle.className = "api-settings-switch-title";
    autoTitle.textContent = "自动解密请求/响应体";
    const autoDesc = document.createElement("span");
    autoDesc.className = "api-settings-switch-desc";
    autoDesc.textContent = "打开详情时自动解密加密报文";
    autoText.appendChild(autoTitle);
    autoText.appendChild(autoDesc);
    const autoSwitch = document.createElement("button");
    autoSwitch.type = "button";
    autoSwitch.className = "api-settings-switch";
    autoSwitch.setAttribute("role", "switch");
    autoSwitch.setAttribute("aria-checked", cfg.autoDecrypt !== false ? "true" : "false");
    autoSwitch.setAttribute("aria-label", "自动解密请求/响应体");
    autoSwitch.onclick = () => {
      const on = autoSwitch.getAttribute("aria-checked") !== "true";
      autoSwitch.setAttribute("aria-checked", on ? "true" : "false");
      autoField.classList.toggle("is-on", on);
    };
    autoField.appendChild(autoText);
    autoField.appendChild(autoSwitch);
    decSection.appendChild(autoField);

    // 通用：密钥输入分组
    function buildKeyGroup(envKey, title, dotClass) {
      const group = document.createElement("div");
      group.className = "api-key-group";

      const groupHead = document.createElement("div");
      groupHead.className = "api-key-group-head";
      const dot = document.createElement("span");
      dot.className = "env-dot " + dotClass;
      const groupTitle = document.createElement("span");
      groupTitle.className = "api-key-group-title";
      groupTitle.textContent = title;
      groupHead.appendChild(dot);
      groupHead.appendChild(groupTitle);
      group.appendChild(groupHead);

      const result = { group: group, inputs: {}, status: {} };

      [
        { key: envKey + "PrivateKey", field: "privateKey", label: "私钥（解密用）", rows: 4, placeholder: "-----BEGIN PRIVATE KEY-----\nMIIEv...\n-----END PRIVATE KEY-----" },
        { key: envKey + "PublicKey", field: "publicKey", label: "公钥（加密用）", rows: 3, placeholder: "-----BEGIN PUBLIC KEY-----\nMIIBIj...\n-----END PUBLIC KEY-----" },
      ].forEach((item) => {
        const field = document.createElement("div");
        field.className = "api-settings-field";

        const lab = document.createElement("label");
        lab.textContent = item.label;
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = "未配置";
        lab.appendChild(badge);

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "key-toggle";
        toggle.textContent = "显示";
        lab.appendChild(toggle);

        const input = document.createElement("textarea");
        input.rows = item.rows;
        input.spellcheck = false;
        input.autocomplete = "off";
        input.placeholder = item.placeholder;
        input.value = cfg[item.key] || "";
        input.className = "api-key-textarea";

        let masked = true;
        const applyMask = () => {
          // 空值没有可隐藏的内容，保持占位符正常显示
          input.classList.toggle("is-masked", masked && !!input.value.trim());
          toggle.textContent = masked ? "显示" : "隐藏";
          toggle.setAttribute("aria-label", masked ? "显示密钥" : "隐藏密钥");
        };
        applyMask();
        input.addEventListener("input", applyMask);
        toggle.onclick = () => {
          masked = !masked;
          applyMask();
        };

        const status = document.createElement("div");
        status.className = "api-settings-key-status";

        const validate = () => {
          const pem = input.value.trim();
          if (!pem) {
            badge.textContent = "未配置";
            badge.removeAttribute("data-state");
            status.textContent = "";
            status.dataset.state = "idle";
            result.status[item.field] = { ok: false, parsed: null, empty: true };
            return;
          }
          try {
            const parsed =
              item.field === "privateKey"
                ? parseRsaPrivateKey(pem)
                : parsePublicKeyPem(pem);
            badge.textContent = parsed.bits + " bit";
            badge.setAttribute("data-state", "ok");
            status.textContent = "格式有效";
            status.dataset.state = "ok";
            result.status[item.field] = { ok: true, parsed: parsed, empty: false };
          } catch (e) {
            badge.textContent = "格式错误";
            badge.setAttribute("data-state", "warn");
            status.textContent = e && e.message ? e.message : String(e);
            status.dataset.state = "error";
            result.status[item.field] = { ok: false, parsed: null, error: e.message };
          }
        };

        input.addEventListener("input", validate);
        // 焦点样式交给 CSS（textare:focus 规则已覆盖明暗两套），
        // 这里不要再写内联 background，否则暗色模式会被浅色内联值覆盖成白底
        input.addEventListener("focus", () => {
          input.style.borderColor = "#2196F3";
          input.style.boxShadow = "0 0 0 3px rgba(33,150,243,.14)";
        });
        input.addEventListener("blur", () => {
          input.style.borderColor = "";
          input.style.boxShadow = "none";
        });

        field.appendChild(lab);
        field.appendChild(input);
        field.appendChild(status);
        group.appendChild(field);
        result.inputs[item.field] = input;
        result.inputs[item.field + "Status"] = status;
        validate();
      });

      // 分组头右侧：仅在「两边都有效但配不上」时提示，其余情况不显示
      const pairBadge = document.createElement("span");
      pairBadge.className = "detail-badge";
      pairBadge.style.marginLeft = "auto";
      pairBadge.style.display = "none";
      groupHead.appendChild(pairBadge);

      // 配对校验：私钥模数 vs 公钥（结果显示在分组头右侧）
      result.checkPair = () => {
        const priv = result.status.privateKey;
        const pub = result.status.publicKey;
        if (!priv || !priv.ok || !pub || !pub.ok) {
          pairBadge.style.display = "none";
          return;
        }
        try {
          const privMod = bigIntToFixedBytes(priv.parsed.n, priv.parsed.k);
          const pubMod = bigIntToFixedBytes(
            rsaPublicKeyModulusFromSpki(pub.parsed.der).n,
            priv.parsed.k
          );
          let same = privMod.length === pubMod.length;
          if (same) {
            for (let i = 0; i < privMod.length; i++) {
              if (privMod[i] !== pubMod[i]) { same = false; break; }
            }
          }
          if (same) {
            pairBadge.style.display = "none";
          } else {
            pairBadge.textContent = "公私钥不匹配";
            pairBadge.style.display = "";
            pairBadge.setAttribute("data-state", "warn");
          }
        } catch (e) {
          pairBadge.style.display = "none";
        }
      };

      // 任一输入变化后重新校验配对
      ["privateKey", "publicKey"].forEach((f) => {
        result.inputs[f].addEventListener("input", result.checkPair);
      });
      result.checkPair();

      return result;
    }

    const testGroup = buildKeyGroup("test", "测试环境", "dot-test");
    const prodGroup = buildKeyGroup("prod", "生产环境", "dot-prod");
    decSection.appendChild(testGroup.group);
    decSection.appendChild(prodGroup.group);
    body.appendChild(decSection);

    // ---- 敏感字段加密（cw / pw 业务侧字段级 AES） ----
    const fieldSection = document.createElement("div");
    fieldSection.className = "api-settings-section";
    const fieldTitle = document.createElement("div");
    fieldTitle.className = "api-settings-section-title";
    fieldTitle.textContent = "敏感字段加密";
    fieldSection.appendChild(fieldTitle);

    const fieldInputs = {};

    // 单个密钥输入：与 RSA 密钥一致的「显示 / 隐藏」遮罩
    function buildSecretInput(key, placeholder) {
      const wrap = document.createElement("div");
      wrap.className = "api-settings-field";
      const lab = document.createElement("label");
      lab.textContent = labelOfSecret(key);
      const badge = document.createElement("span");
      badge.className = "badge";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "key-toggle";
      toggle.textContent = "显示";
      lab.appendChild(badge);
      lab.appendChild(toggle);

      const input = document.createElement("input");
      input.type = "text";
      input.className = "api-field-input";
      input.placeholder = placeholder || "";
      input.spellcheck = false;
      input.autocomplete = "off";
      input.value = cfg[key] || "";

      const refresh = () => {
        const v = input.value.trim();
        if (!v) {
          badge.textContent = "未配置";
          badge.removeAttribute("data-state");
        } else if (v.length === 16) {
          badge.textContent = "16 位";
          badge.setAttribute("data-state", "ok");
        } else {
          badge.textContent = v.length + " 位";
          badge.setAttribute("data-state", "warn");
        }
      };
      refresh();
      input.addEventListener("input", refresh);

      let masked = true;
      const applyMask = () => {
        // 空值没有可隐藏的内容，保持占位符正常显示
        const shouldMask = masked && !!input.value.trim();
        input.classList.toggle("is-masked", shouldMask);
        toggle.textContent = masked ? "显示" : "隐藏";
      };
      applyMask();
      input.addEventListener("input", applyMask);
      toggle.onclick = () => {
        masked = !masked;
        applyMask();
      };

      wrap.appendChild(lab);
      wrap.appendChild(input);
      fieldInputs[key] = input;
      return wrap;
    }

    // 按配置项反推显示名
    function labelOfSecret(key) {
      if (key === "cwParamsAesKey") return "paramsAesKey（出入参）";
      if (key === "cwTokenAesKey") return "tokenAesKey（令牌）";
      if (key === "pwTokenPassword") return "AES.token.password";
      if (key === "pwTokenSalt") return "AES.token.salt（IV）";
      if (key === "pwPsnNoPassword") return "AES.psnNo.password";
      if (key === "pwPsnNoSalt") return "AES.psnNo.salt（IV）";
      if (key === "pwCertNoPassword") return "AES.certNo.password";
      if (key === "pwCertNoSalt") return "AES.certNo.salt（IV）";
      return key;
    }

    // cw（单位端）：AES-128-ECB + Base64
    const cwGroup = document.createElement("div");
    cwGroup.className = "api-key-group";
    const cwHead = document.createElement("div");
    cwHead.className = "api-key-group-head";
    cwHead.innerHTML =
      '<span class="env-dot dot-test"></span>' +
      '<span class="api-key-group-title">单位端 cw</span>';
    cwGroup.appendChild(cwHead);
    const cwGrid = document.createElement("div");
    cwGrid.className = "api-key-grid";
    cwGrid.appendChild(buildSecretInput("cwParamsAesKey", "ggfw.jiaMiBiz.paramsAesKey"));
    cwGrid.appendChild(buildSecretInput("cwTokenAesKey", "ggfw.jiaMiBiz.tokenAesKey"));
    cwGroup.appendChild(cwGrid);
    fieldSection.appendChild(cwGroup);

    // pw（个人端）：AES-128-CBC + Hex
    const pwGroup = document.createElement("div");
    pwGroup.className = "api-key-group";
    const pwHead = document.createElement("div");
    pwHead.className = "api-key-group-head";
    pwHead.innerHTML =
      '<span class="env-dot dot-prod"></span>' +
      '<span class="api-key-group-title">个人端 pw</span>';
    pwGroup.appendChild(pwHead);
    const pwGrid = document.createElement("div");
    pwGrid.className = "api-key-grid";
    [
      ["pwTokenPassword", "16 位"],
      ["pwTokenSalt", "16 位 IV"],
      ["pwPsnNoPassword", "16 位"],
      ["pwPsnNoSalt", "16 位 IV"],
      ["pwCertNoPassword", "16 位"],
      ["pwCertNoSalt", "16 位 IV"],
    ].forEach(([k, ph]) => {
      pwGrid.appendChild(buildSecretInput(k, ph));
    });
    pwGroup.appendChild(pwGrid);
    fieldSection.appendChild(pwGroup);

    body.appendChild(fieldSection);
    panel.appendChild(body);

    // 底部
    const foot = document.createElement("div");
    foot.className = "api-settings-foot";
    const footLeft = document.createElement("span");
    footLeft.className = "left";
    footLeft.textContent = "设置保存在本地，不会上传";
    const btnWrap = document.createElement("div");
    btnWrap.className = "btns";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "api-settings-btn ghost";
    cancelBtn.textContent = "取消";
    cancelBtn.onclick = () => closeSettings();

    // 局部 toast（错误提示用，替代 alert）
    function invalidToast(message) {
      const toast = document.createElement("div");
      toast.className = "api-settings-toast error";
      toast.textContent = message;
      document.documentElement.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("show"));
      setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 250);
      }, 2200);
    }

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "api-settings-btn primary";
    saveBtn.textContent = "保存";
    saveBtn.onclick = () => {
      const newKeywords = keywordsInput.value
        .split(",")
        .map((k) => k.trim())
        .filter((k) => k.length > 0);
      if (newKeywords.length === 0) {
        keywordsInput.focus();
        return;
      }

      // 密钥格式非法时不保存，避免“看似配置了却解不开”
      const groups = [
        { env: "test", group: testGroup, label: "测试环境" },
        { env: "prod", group: prodGroup, label: "生产环境" },
      ];
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        for (const field of ["privateKey", "publicKey"]) {
          const st = g.group.status[field];
          if (st && !st.empty && !st.ok) {
            g.group.inputs[field].focus();
            invalidToast(g.label + "的" + (field === "privateKey" ? "私钥" : "公钥") + "格式有误，已取消保存");
            return;
          }
        }
      }

      GM_setValue("apiMonitorKeywords", newKeywords.join(","));
      monitorKeywords = newKeywords;

      // 字段级密钥：长度必须为 16 / 24 / 32 字节（AES），否则阻止保存
      const fieldKeys = [
        "cwParamsAesKey",
        "cwTokenAesKey",
        "pwTokenPassword",
        "pwTokenSalt",
        "pwPsnNoPassword",
        "pwPsnNoSalt",
        "pwCertNoPassword",
        "pwCertNoSalt",
      ];
      for (let i = 0; i < fieldKeys.length; i++) {
        const k = fieldKeys[i];
        const v = fieldInputs[k] ? fieldInputs[k].value.trim() : "";
        if (!v) continue;
        if (k.indexOf("Salt") !== -1) {
          // IV 固定 16 字节（AES-CBC）
          if (v.length !== 16) {
            fieldInputs[k].focus();
            invalidToast("salt / IV 必须为 16 个字符（AES-CBC 固定 16 字节 IV）");
            return;
          }
        } else if ([16, 24, 32].indexOf(v.length) === -1) {
          fieldInputs[k].focus();
          invalidToast("AES 密钥长度必须为 16 / 24 / 32 个字符");
          return;
        }
      }

      const next = Object.assign({}, getDecryptConfig(), {
        testPrivateKey: testGroup.inputs.privateKey.value.trim(),
        testPublicKey: testGroup.inputs.publicKey.value.trim(),
        prodPrivateKey: prodGroup.inputs.privateKey.value.trim(),
        prodPublicKey: prodGroup.inputs.publicKey.value.trim(),
        autoDecrypt: autoSwitch.getAttribute("aria-checked") === "true",
        cwParamsAesKey: fieldInputs.cwParamsAesKey.value.trim(),
        cwTokenAesKey: fieldInputs.cwTokenAesKey.value.trim(),
        pwTokenPassword: fieldInputs.pwTokenPassword.value.trim(),
        pwTokenSalt: fieldInputs.pwTokenSalt.value.trim(),
        pwPsnNoPassword: fieldInputs.pwPsnNoPassword.value.trim(),
        pwPsnNoSalt: fieldInputs.pwPsnNoSalt.value.trim(),
        pwCertNoPassword: fieldInputs.pwCertNoPassword.value.trim(),
        pwCertNoSalt: fieldInputs.pwCertNoSalt.value.trim(),
      });
      saveDecryptConfig(next);
      // 配置变了：清掉已打开详情的解密缓存并重新解密，
      // 否则用户改完密钥/开关后仍看到旧结果。
      refreshDetailAfterConfigChange();

      // 局部 toast 替代 alert，避免打断
      const toast = document.createElement("div");
      toast.className = "api-settings-toast";
      toast.textContent = "设置已保存";
      document.documentElement.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("show"));
      setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 250);
      }, 1200);
      setTimeout(() => closeSettings(), 260);
    };

    btnWrap.appendChild(cancelBtn);
    btnWrap.appendChild(saveBtn);
    foot.appendChild(footLeft);
    foot.appendChild(btnWrap);
    panel.appendChild(foot);

    overlay.appendChild(panel);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeSettings();
    });
    removeSettingsEscHandler();
    settingsEscHandler = function (e) {
      if (e.key === "Escape") closeSettings();
    };
    document.addEventListener("keydown", settingsEscHandler);
    document.documentElement.appendChild(overlay);
    setTimeout(() => keywordsInput.focus(), 30);
  }
