  // 检测 base64 字符串并创建下载按钮
  function detectBase64AndCreateDownload(data, monitorWindow) {
    if (!data || typeof data !== "object") return null;
    // 含 encData/encKey 的报文整体按密文处理，不做 Base64 文件识别
    if (bodyHasEncFields(data)) return null;

    const base64Fields = [];
    let fieldsVisited = 0;

    // 解析 Data URL 格式
    function parseDataUrl(dataUrl) {
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        return {
          mimeType: match[1],
          base64Data: match[2],
        };
      }
      return null;
    }

    // 根据 MIME 类型获取文件扩展名
    function getFileExtension(mimeType) {
      const mimeMap = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/gif": "gif",
        "image/webp": "webp",
        "application/pdf": "pdf",
        "application/zip": "zip",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
          "xlsx",
        "application/vnd.ms-excel": "xls",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
          "docx",
        "application/msword": "doc",
        "text/plain": "txt",
        "application/json": "json",
      };
      return mimeMap[mimeType] || "bin";
    }

    // 递归查找 base64 字符串（有界 DFS）
    function findBase64(obj, path = "", depth = 0) {
      if (depth > BASE64_MAX_DEPTH || fieldsVisited > BASE64_MAX_FIELDS) return;

      if (typeof obj === "string") {
        fieldsVisited++;
        // encData / encKey 视为密文，不做文件识别
        if (isEncFieldPath(path)) {
          return;
        }

        let base64Data = null;
        let mimeType = "application/octet-stream";
        let fileType = "bin";

        // 检测 Data URL 格式
        if (obj.startsWith("data:")) {
          const parsed = parseDataUrl(obj);
          if (parsed) {
            base64Data = parsed.base64Data;
            mimeType = parsed.mimeType;
            fileType = getFileExtension(mimeType);
          }
        }
        // 检测纯 base64 字符串：长度门槛 → 跳过纯 hex → magic 前缀优先 → 全量 regex
        else {
          if (obj.length < BASE64_MIN_LEN) return;
          // 纯十六进制密文（如部分 encData）不是可下载文件
          if (/^[0-9A-Fa-f]+$/.test(obj)) return;

          let magicMatched = false;
          try {
            const header = obj.substring(0, 50);
            if (header.startsWith("iVBORw0KGgo")) {
              fileType = "png";
              mimeType = "image/png";
              magicMatched = true;
            } else if (header.startsWith("/9j/")) {
              fileType = "jpg";
              mimeType = "image/jpeg";
              magicMatched = true;
            } else if (header.startsWith("R0lGOD")) {
              fileType = "gif";
              mimeType = "image/gif";
              magicMatched = true;
            } else if (header.startsWith("UEs")) {
              fileType = "zip";
              mimeType = "application/zip";
              magicMatched = true;
            } else if (header.startsWith("JVBERi0")) {
              fileType = "pdf";
              mimeType = "application/pdf";
              magicMatched = true;
            }
          } catch (e) {
            console.error("检测文件类型失败:", e);
          }

          if (magicMatched) {
            base64Data = obj;
          } else {
            const base64Regex =
              /^(?:[A-Za-z0-9+\/]{4})*(?:[A-Za-z0-9+\/]{2}==|[A-Za-z0-9+\/]{3}=)?$/;
            if (base64Regex.test(obj)) {
              base64Data = obj;
            }
          }
        }

        if (base64Data) {
          base64Fields.push({
            path: path || "root",
            data: base64Data,
            fileType: fileType,
            mimeType: mimeType,
            size: Math.round(base64Data.length * 0.75), // base64 解码后的大致大小
          });
        }
      } else if (typeof obj === "object" && obj !== null) {
        for (const key in obj) {
          if (!obj.hasOwnProperty(key)) continue;
          fieldsVisited++;
          if (fieldsVisited > BASE64_MAX_FIELDS) return;
          const newPath = path ? `${path}.${key}` : key;
          findBase64(obj[key], newPath, depth + 1);
        }
      }
    }

    findBase64(data);

    if (base64Fields.length === 0) return null;

    // 创建下载按钮容器
    const container = monitorWindow.document.createElement("div");
    container.style.marginTop = "10px";
    container.style.padding = "10px";
    container.style.backgroundColor = "#f0f8ff";
    container.style.borderRadius = "4px";
    container.style.border = "1px solid #b0d4ff";

    const title = monitorWindow.document.createElement("div");
    title.innerHTML = `<strong>检测到 ${base64Fields.length} 个 Base64 文件:</strong>`;
    title.style.marginBottom = "8px";
    container.appendChild(title);

    base64Fields.forEach((field, index) => {
      const btn = monitorWindow.document.createElement("button");
      btn.className = "base64-download-btn";

      // 判断是否可预览
      const isPreviewable = [
        "png",
        "jpg",
        "jpeg",
        "gif",
        "webp",
        "pdf",
      ].includes(field.fileType.toLowerCase());
      const buttonText = isPreviewable
        ? `打开 ${field.path} (${field.fileType.toUpperCase()}, ~${(
            field.size / 1024
          ).toFixed(1)}KB)`
        : `下载 ${field.path} (${field.fileType.toUpperCase()}, ~${(
            field.size / 1024
          ).toFixed(1)}KB)`;

      btn.textContent = buttonText;
      btn.onclick = function () {
        try {
          // 解码 base64
          const binaryString = atob(field.data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }

          // 创建 Blob
          const blob = new Blob([bytes], { type: field.mimeType });
          const url = URL.createObjectURL(blob);

          if (isPreviewable) {
            // 在弹窗中预览
            showFilePreviewModal(url, field.fileType, monitorWindow);
            monitorWindow.window.showMessage(`文件预览已打开`, "success");
            // 延迟释放 URL，给浏览器足够时间加载
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          } else {
            // 下载文件
            const a = monitorWindow.document.createElement("a");
            a.href = url;
            a.download = `${field.path.replace(/\./g, "_")}_${Date.now()}.${
              field.fileType
            }`;
            a.click();

            // 释放 URL
            setTimeout(() => URL.revokeObjectURL(url), 100);

            monitorWindow.window.showMessage(
              `文件下载成功: ${a.download}`,
              "success"
            );
          }
        } catch (e) {
          console.error("操作失败:", e);
          monitorWindow.window.showMessage(`操作失败: ${e.message}`, "error");
        }
      };
      container.appendChild(btn);
    });

    return container;
  }

  // 显示文件预览模态框
  function showFilePreviewModal(url, fileType, monitorWindow) {
    // 创建模态框
    let modal = monitorWindow.document.getElementById("file-preview-modal");
    if (!modal) {
      modal = monitorWindow.document.createElement("div");
      modal.id = "file-preview-modal";
      modal.className = "file-preview-modal";

      const content = monitorWindow.document.createElement("div");
      content.className = "file-preview-content";

      const closeBtn = monitorWindow.document.createElement("span");
      closeBtn.className = "file-preview-close";
      closeBtn.innerHTML = "&times;";
      closeBtn.onclick = function () {
        modal.style.display = "none";
        // 清空内容
        const container = modal.querySelector(".file-preview-container");
        if (container) {
          container.innerHTML = "";
        }
      };

      const container = monitorWindow.document.createElement("div");
      container.className = "file-preview-container";
      container.style.width = "100%";
      container.style.height = "100%";

      content.appendChild(closeBtn);
      content.appendChild(container);
      modal.appendChild(content);
      monitorWindow.document.body.appendChild(modal);

      // 点击模态框外部关闭
      modal.onclick = function (event) {
        if (event.target === modal) {
          modal.style.display = "none";
          const container = modal.querySelector(".file-preview-container");
          if (container) {
            container.innerHTML = "";
          }
        }
      };
    }

    // 清空之前的内容
    const container = modal.querySelector(".file-preview-container");
    container.innerHTML = "";

    // 根据文件类型创建预览元素
    if (fileType === "pdf") {
      const iframe = monitorWindow.document.createElement("iframe");
      iframe.className = "file-preview-iframe";
      iframe.src = url;
      container.appendChild(iframe);
    } else {
      // 图片
      const img = monitorWindow.document.createElement("img");
      img.className = "file-preview-img";
      img.src = url;
      container.appendChild(img);
    }

    // 显示模态框
    modal.style.display = "block";
  }

  // ========== 详情面板渲染组件 ==========

  function formatBytesSize(size) {
    if (typeof size !== "number" || !isFinite(size) || size < 0) return "-";
    if (size < 1024) return size + " B";
    if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
    return (size / 1024 / 1024).toFixed(2) + " MB";
  }

  // 详情概要区的信息胶囊（tone: ok | warn | err）
  function createMetaChip(doc, label, value, tone) {
    const chip = doc.createElement("span");
    chip.className = "meta-chip" + (tone ? " " + tone : "");
    const lab = doc.createElement("span");
    lab.className = "lbl";
    lab.textContent = label;
    const val = doc.createElement("span");
    val.className = "val";
    val.textContent = String(value ?? "-");
    chip.appendChild(lab);
    chip.appendChild(val);
    return chip;
  }

  function getStatusTone(status) {
    if (status === "ERROR" || status === "TIMEOUT" || status === "ABORT") return "err";
    if (typeof status === "number") {
      if (status >= 400) return "err";
      if (status >= 300) return "warn";
      if (status >= 200) return "ok";
    }
    return "";
  }

  // body 文本化（对象 → JSON 字符串；FormData → k=v 列表）
  function bodyToText(body) {
    if (body == null) return "";
    if (typeof body === "string") return body;
    if (typeof body === "number" || typeof body === "boolean") return String(body);
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      const lines = [];
      body.forEach((value, key) => {
        lines.push(key + "=" + (typeof value === "string" ? value : "[File]"));
      });
      return lines.join("\n");
    }
    try {
      return JSON.stringify(body, null, 2);
    } catch (e) {
      return String(body);
    }
  }

  // body 分类：json / form / text / binary / empty
  function classifyBody(body) {
    const text = bodyToText(body);
    const trimmed = text.trim();
    const result = {
      text: text,
      trimmed: trimmed,
      kind: "empty",
      data: null,
      byteSize: 0,
      isForm: false,
    };
    if (typeof body === "string") {
      result.byteSize = body.length;
    } else if (body != null) {
      result.byteSize = text.length;
    }
    if (!trimmed) return result;

    if (/^(image|audio|video)\//i.test(trimmed) && trimmed.length > 100 && !/\s/.test(trimmed.slice(0, 64))) {
      result.kind = "binary";
      return result;
    }
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const parsed = tryParseJsonValue(trimmed);
      if (parsed != null) {
        result.kind = "json";
        result.data = parsed;
        return result;
      }
    }
    if (
      /^[^=&\s]+=[^&]*(&[^=&\s]+=[^&]*)*$/.test(trimmed) ||
      (typeof FormData !== "undefined" && body instanceof FormData)
    ) {
      result.kind = "form";
      result.isForm = true;
      return result;
    }
    result.kind = "text";
    return result;
  }

  // 解析 form-urlencoded / FormData 文本为二维数组
  function parseFormEntries(text, body) {
    const entries = [];
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      body.forEach((value, key) => {
        entries.push([
          key,
          typeof value === "string" ? value : "[File] " + (value && value.name ? value.name : ""),
        ]);
      });
      return entries;
    }
    const source = String(text || "").trim();
    if (!source) return entries;
    source.split("&").forEach((pair) => {
      if (!pair) return;
      const idx = pair.indexOf("=");
      const key = idx === -1 ? pair : pair.slice(0, idx);
      const rawVal = idx === -1 ? "" : pair.slice(idx + 1);
      let val = rawVal;
      try {
        val = decodeURIComponent(rawVal.replace(/\+/g, " "));
      } catch (e) {
        /* 保留原始值 */
      }
      let keyText = key;
      try {
        keyText = decodeURIComponent(key.replace(/\+/g, " "));
      } catch (e) {
        /* 保留原始 key */
      }
      entries.push([keyText, val]);
    });
    return entries;
  }

  // ---- JSON 树视图 ----
  function createJsonTree(doc, value, options) {
    options = options || {};
    // 字段级解密上下文：请求 URL（详情页）或页面地址（存储面板）
    const fieldContextUrl = options.contextUrl || "";
    const root = doc.createElement("div");
    root.className = "jt-root";
    let nodeBudget = JSON_VIEW_MAX_NODES;

    const isContainer = (v) => v !== null && typeof v === "object";
    const typeLabel = (v) =>
      Array.isArray(v) ? "Array(" + v.length + ")" : "Object{" + Object.keys(v).length + "}";

    // Base64 文件字符串 → 紧凑占位（可点击展开完整内容）
    function renderBase64Placeholder(v, key) {
      const span = doc.createElement("span");
      span.className = "jt-base64";
      let label = "Base64 文件";
      try {
        const m = v.match(/^data:([^;]+);base64,/);
        if (m) label = "Base64 文件 · " + m[1];
        else label = "Base64 文件 · " + Math.round(v.length * 0.75 / 1024 * 10) / 10 + "KB";
      } catch (e) {
        /* 保底文案 */
      }
      if (key) span.title = key;
      span.textContent = "[" + label + "]";
      span.style.cursor = "pointer";
      const full = JSON.stringify(v);
      span.dataset.expanded = "0";
      span.addEventListener("click", () => {
        const expanded = span.dataset.expanded === "1";
        span.dataset.expanded = expanded ? "0" : "1";
        span.textContent = expanded ? "[" + label + "]" : full;
      });
      return span;
    }

    // 敏感字段（cw/pw 字段级加密）：值后附加「解密 / 还原」按钮
    // 点击解密 → 值就地替换为明文，按钮变「还原」；点击还原 → 回到原密文
    function renderFieldValueWithToggle(parent, v, key) {
      const valueSpan = doc.createElement("span");
      valueSpan.className = "jt-string jt-field-cipher";
      valueSpan.textContent = JSON.stringify(v);
      valueSpan.title = "敏感字段密文（" + v.length + " 字符）";
      parent.appendChild(valueSpan);

      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "jt-field-btn";
      btn.textContent = "解密";
      btn.title = "解密该敏感字段（" + matchFieldRule(key).label + "）";

      let decrypted = false;
      let plainText = "";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!decrypted) {
          const r = decryptFieldValue(key, v, fieldContextUrl);
          if (!r.ok) {
            btn.textContent = "解密失败";
            btn.className = "jt-field-btn is-error";
            btn.title = r.error;
            appToast(r.error, "error");
            return;
          }
          plainText = r.plain;
          valueSpan.textContent = JSON.stringify(plainText);
          valueSpan.className = "jt-string jt-field-plain";
          valueSpan.title = "已解密（" + r.label + "）";
          btn.textContent = "还原";
          btn.className = "jt-field-btn is-plain";
          btn.title = "还原为原始密文";
          decrypted = true;
        } else {
          valueSpan.textContent = JSON.stringify(v);
          valueSpan.className = "jt-string jt-field-cipher";
          valueSpan.title = "敏感字段密文（" + v.length + " 字符）";
          btn.textContent = "解密";
          btn.className = "jt-field-btn";
          btn.title = "解密该敏感字段（" + matchFieldRule(key).label + "）";
          decrypted = false;
        }
      });
      parent.appendChild(btn);
    }

    function renderPrimitive(v, key) {
      // 字段级敏感字段：值 + 解密按钮（需要容器同时容纳两者）
      if (typeof v === "string" && v && isFieldDecryptable(key, v, fieldContextUrl)) {
        const wrap = doc.createElement("span");
        wrap.className = "jt-field-wrap";
        renderFieldValueWithToggle(wrap, v, key);
        return wrap;
      }

      const span = doc.createElement("span");
      if (v === null) {
        span.className = "jt-null";
        span.textContent = "null";
      } else if (typeof v === "string") {
        if (v === "") {
          span.className = "jt-string-empty";
          span.textContent = '""';
        } else if (isEncFieldName(key)) {
          // encData / encKey 是密文语义字段：只做紧凑展示，绝不标为「Base64 文件」
          span.className = "jt-enc";
          const short = v.length > 64 ? v.slice(0, 64) + "…" : v;
          span.textContent = JSON.stringify(short);
          span.title =
            "加密字段（" + v.length + " 字符），点击展开/收起完整密文";
          span.style.cursor = "pointer";
          let expanded = false;
          span.addEventListener("click", (e) => {
            e.stopPropagation();
            expanded = !expanded;
            span.textContent = expanded ? JSON.stringify(v) : JSON.stringify(short);
          });
        } else if (looksLikeBase64File(v)) {
          // 文件类 Base64 不铺开整段，避免淹没有效字段
          return renderBase64Placeholder(v, key);
        } else if (v.length > JSON_INLINE_STRING_MAX) {
          const full = JSON.stringify(v);
          span.className = "jt-string";
          span.textContent = JSON.stringify(v.slice(0, JSON_INLINE_STRING_MAX)) + "…";
          span.title = "共 " + v.length + " 字符，点击展开/收起";
          span.style.cursor = "pointer";
          let expanded = false;
          span.addEventListener("click", () => {
            expanded = !expanded;
            span.textContent = expanded ? full : JSON.stringify(v.slice(0, JSON_INLINE_STRING_MAX)) + "…";
          });
        } else {
          span.className = "jt-string";
          span.textContent = JSON.stringify(v);
        }
      } else if (typeof v === "number") {
        span.className = "jt-number";
        span.textContent = String(v);
      } else if (typeof v === "boolean") {
        span.className = "jt-boolean";
        span.textContent = String(v);
      } else {
        span.className = "jt-null";
        span.textContent = String(v);
      }
      return span;
    }

    function renderNode(key, val, depth) {
      const node = doc.createElement("div");
      node.className = "jt-node";
      const line = doc.createElement("div");
      line.className = "jt-line";
      node.appendChild(line);

      const keySpan = doc.createElement("span");
      // 数组下标是 number：JSON.stringify(0).slice(1,-1) 会得到空串，必须直接 String()
      const isIndex = typeof key === "number";
      if (key !== null && key !== undefined) {
        keySpan.className = "jt-key";
        keySpan.textContent = isIndex ? "[" + key + "]" : String(key);
        line.appendChild(keySpan);
        const sep = doc.createElement("span");
        sep.className = "jt-sep";
        sep.textContent = ": ";
        line.appendChild(sep);
      }

      if (!isContainer(val)) {
        line.appendChild(renderPrimitive(val, key));
        return node;
      }

      // 树形视图按 key 首字母排序（数组保持原序）；原文视图仍是原始顺序
      const entries = Array.isArray(val)
        ? val.map((item, i) => [i, item])
        : Object.keys(val)
            .sort((a, b) =>
              a.localeCompare(b, undefined, { sensitivity: "base", numeric: true })
            )
            .map((k) => [k, val[k]]);

      // 空容器直接内联显示 {} / []，不生成可折叠节点
      if (entries.length === 0) {
        const emptyBracket = doc.createElement("span");
        emptyBracket.className = "jt-bracket";
        emptyBracket.textContent = Array.isArray(val) ? "[]" : "{}";
        line.appendChild(emptyBracket);
        return node;
      }

      nodeBudget -= 1;
      const limited = entries.length > JSON_VIEW_MAX_ARRAY_ITEMS;
      const shown = limited ? entries.slice(0, JSON_VIEW_MAX_ARRAY_ITEMS) : entries;

      line.classList.add("jt-head");
      const toggle = doc.createElement("span");
      toggle.className = "jt-toggle";
      toggle.textContent = "▶";
      line.appendChild(toggle);

      const open = doc.createElement("span");
      open.className = "jt-bracket";
      open.textContent = Array.isArray(val) ? "[" : "{";
      line.appendChild(open);

      const meta = doc.createElement("span");
      meta.className = "jt-meta";
      meta.textContent = typeLabel(val);
      line.appendChild(meta);

      const collapsedMark = doc.createElement("span");
      collapsedMark.className = "jt-collapsed-mark";
      collapsedMark.textContent = Array.isArray(val) ? " … ]" : " … }";
      line.appendChild(collapsedMark);

      const children = doc.createElement("div");
      children.className = "jt-children";
      const closeLine = doc.createElement("div");
      closeLine.className = "jt-close-line jt-line";
      const closeBracket = doc.createElement("span");
      closeBracket.className = "jt-bracket";
      closeBracket.textContent = Array.isArray(val) ? "]" : "}";
      closeLine.appendChild(closeBracket);

      shown.forEach(([k, v]) => {
        if (nodeBudget <= 0) return;
        children.appendChild(renderNode(k, v, depth + 1));
      });

      if (limited) {
        const limitNote = doc.createElement("div");
        limitNote.className = "jt-limit";
        limitNote.textContent =
          "仅展示前 " + JSON_VIEW_MAX_ARRAY_ITEMS + " 项，共 " + entries.length + " 项";
        children.appendChild(limitNote);
      }

      node.appendChild(children);
      node.appendChild(closeLine);

      // 默认展开浅层，深层折叠；只用点击切换，避免与字符串展开冲突
      if (depth <= JSON_VIEW_COLLAPSE_DEPTH) node.classList.add("is-open");
      line.addEventListener("click", () => {
        node.classList.toggle("is-open");
      });

      if (nodeBudget <= 0) {
        const truncated = doc.createElement("div");
        truncated.className = "jt-limit";
        truncated.textContent = "对象过大，已截断展示（复制原文可获取完整内容）";
        children.appendChild(truncated);
      }
      return node;
    }

    root.appendChild(renderNode(options.rootKey != null ? options.rootKey : null, value, 0));
    return root;
  }

  // ---- KV（Header）表格 ----
  function createKeyValuePanel(doc, data, options) {
    options = options || {};
    const entries =
      data && typeof data === "object"
        ? Object.keys(data).map((k) => [k, data[k]])
        : [];
    if (entries.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "detail-empty";
      empty.textContent = options.emptyText || "无内容";
      return empty;
    }
    const table = doc.createElement("table");
    table.className = "detail-form-table";
    const thead = doc.createElement("thead");
    const hr = doc.createElement("tr");
    ["名称", "值"].forEach((t) => {
      const th = doc.createElement("th");
      th.textContent = t;
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    entries.forEach(([key, value]) => {
      const tr = doc.createElement("tr");
      const kd = doc.createElement("td");
      kd.className = "form-key";
      kd.textContent = key;
      const vd = doc.createElement("td");
      vd.className = "form-val";
      const text = typeof value === "string" ? value : bodyToText(value);
      vd.textContent = text;
      const copy = doc.createElement("button");
      copy.className = "form-copy-btn";
      copy.textContent = "复制";
      copy.title = "复制该项";
      copy.addEventListener("click", () => {
        if (monitorWindow && !monitorWindow.closed && monitorWindow.window.copyToClipboard) {
          monitorWindow.window.copyToClipboard(text);
        }
      });
      vd.appendChild(copy);
      tr.appendChild(kd);
      tr.appendChild(vd);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  // ---- 表单（form-urlencoded / FormData）表格 ----
  // entries 传入（解密后）时优先使用，否则从 text/body 解析
  function createFormPanel(doc, text, body, entries) {
    entries = entries || parseFormEntries(text, body);
    if (entries.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "detail-empty";
      empty.textContent = "无表单字段";
      return empty;
    }
    const table = doc.createElement("table");
    table.className = "detail-form-table";
    const thead = doc.createElement("thead");
    const hr = doc.createElement("tr");
    ["字段", "值"].forEach((t) => {
      const th = doc.createElement("th");
      th.textContent = t;
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = doc.createElement("tbody");
    entries.forEach(([key, value]) => {
      const tr = doc.createElement("tr");
      const kd = doc.createElement("td");
      kd.className = "form-key";
      kd.textContent = key;
      const vd = doc.createElement("td");
      vd.className = "form-val";
      const isEnc = isEncFieldName(key);
      vd.textContent = value;
      if (isEnc) vd.style.color = "#b45309";
      const copy = doc.createElement("button");
      copy.className = "form-copy-btn";
      copy.textContent = "复制";
      copy.addEventListener("click", () => {
        if (monitorWindow && !monitorWindow.closed && monitorWindow.window.copyToClipboard) {
          monitorWindow.window.copyToClipboard(value);
        }
      });
      vd.appendChild(copy);
      tr.appendChild(kd);
      tr.appendChild(vd);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }

  // 尝试将正文解析为 JSON 对象（成功返回 object/array，失败返回 null）
  function tryParseJsonValue(text) {
    if (text == null) return null;
    if (typeof text === "object") return text;
    if (typeof text !== "string") return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    if (!(trimmed.startsWith("{") || trimmed.startsWith("["))) return null;
    try {
      return JSON.parse(trimmed);
    } catch (e) {
      return null;
    }
  }

  // 监控窗口内的提示（优先复用 showMessage，退化到 alert）
  function appToast(message, type) {
    try {
      if (monitorWindow && !monitorWindow.closed && monitorWindow.window.showMessage) {
        monitorWindow.window.showMessage(message, type || "success");
        return;
      }
    } catch (e) {
      /* 退化到 alert */
    }
    window.alert(message);
  }

  // 监控窗口内的错误提示（可带换行，alert 更醒目）
  function appAlert(message) {
    try {
      if (monitorWindow && !monitorWindow.closed) {
        monitorWindow.window.alert(message);
        return;
      }
    } catch (e) {
      /* 退化 */
    }
    window.alert(message);
  }

  // 文本转义（用于必须拼接 HTML 的极少数场景）
  function escapeText(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // 生成详情面板的类型/状态徽章
  function createDetailBadge(doc, text, kind) {
    const b = doc.createElement("span");
    b.className = "detail-badge" + (kind ? " " + kind : "");
    b.textContent = text;
    return b;
  }

  function copyTextToMonitor(text) {
    if (monitorWindow && !monitorWindow.closed && monitorWindow.window.copyToClipboard) {
      monitorWindow.window.copyToClipboard(String(text == null ? "" : text));
    }
  }

  // 详情用：请求体解密结果（取按需解密的结果）
  function buildRequestBodyDecrypt(request, pair) {
    if (!bodyHasEncFields(request && request.requestBody)) return { ok: false };
    if (pair && pair.request) return pair.request;
    return { ok: false, error: "解密不可用" };
  }

  // 详情用：响应体解密结果
  function buildResponseBodyDecrypt(request, pair) {
    if (!bodyHasEncFields(request && request.responseBody)) return { ok: false };
    if (pair && pair.response) return pair.response;
    return { ok: false, error: "解密不可用" };
  }

  /**
   * 详情 body 卡片
   * - JSON 默认树形展示，可切换「原文」
   * - Form/urlencoded 转表格展示
   * - 加密报文：显示解密后的明文，可切回原始密文
   *
   * options.decrypt = { attempted, ok, plain, error, noSession, unsupported }
   */
  function createBodyCard(doc, title, body, options) {
    options = options || {};
    const card = doc.createElement("div");
    card.className = "detail-card";

    const head = doc.createElement("div");
    head.className = "detail-card-head";
    const titleEl = doc.createElement("span");
    titleEl.className = "detail-card-title";
    titleEl.textContent = title;
    head.appendChild(titleEl);

    const typeBadgeSlot = doc.createElement("span");
    typeBadgeSlot.className = "detail-badges";
    head.appendChild(typeBadgeSlot);

    const actions = doc.createElement("div");
    actions.className = "detail-card-actions";
    head.appendChild(actions);

    const bodyWrap = doc.createElement("div");
    bodyWrap.className = "detail-card-body";

    card.appendChild(head);
    card.appendChild(bodyWrap);

    const hasEnc = bodyHasEncFields(body);
    const dec = options.decrypt || null;
    let decryptedOk = !!(dec && dec.ok);

    // 解密状态徽章（放入徽章组，与类型/体积徽章同组，不挤占操作区）
    if (hasEnc) {
      if (decryptedOk) {
        typeBadgeSlot.appendChild(createDetailBadge(doc, "已解密", "decrypted"));
        if (options.signer && options.signer.label) {
          typeBadgeSlot.appendChild(
            createDetailBadge(doc, options.signer.label, "")
          );
        }
      } else if (dec && dec.noSession) {
        typeBadgeSlot.appendChild(createDetailBadge(doc, "缺少会话密钥", "failed"));
      } else if (dec && dec.autoDecryptOff) {
        // autoDecryptOff 同时带 error 文案，必须优先于通用「解密失败」
        typeBadgeSlot.appendChild(createDetailBadge(doc, "已关闭自动解密", "encrypted"));
      } else if (dec && dec.error) {
        typeBadgeSlot.appendChild(createDetailBadge(doc, "解密失败", "failed"));
      } else if (!canDecryptForUrl(options.url || window.location.href)) {
        typeBadgeSlot.appendChild(createDetailBadge(doc, "加密字段 · 未配置私钥", "encrypted"));
      } else {
        typeBadgeSlot.appendChild(createDetailBadge(doc, "加密字段", "encrypted"));
      }
    }

    // ========== 三个按钮的状态 ==========
    // beautified : false = 原文 JSON（美化前）；true = 树形（已美化）
    // showOriginal : false = 解密后的明文；true = 请求原始 body（密文）
    let beautified = false;
    let showOriginal = false;

    // 当前可用的「明文/原文」两种内容
    // plainBody : 解密结果（无加密字段时就是 body 本身）
    // rawBody   : 服务端交互的原始 body（含密文）
    const rawBody = body;
    const plainBody = decryptedOk ? dec.plain : body;
    const hasPlain = decryptedOk;
    // 无法解密时只能看原始密文，此时不进入「明文」状态
    showOriginal = !hasPlain;

    // 当前用于展示的内容（未美化）
    function sourceBody() {
      if (showOriginal) return rawBody;
      return plainBody;
    }

    // 当前内容的分类结果
    function currentClass() {
      return classifyBody(sourceBody());
    }

    // 内容转文本（复制 / 原文视图使用）
    // 递归按 key 首字母排序（数组保序），与树形视图展示顺序一致
    function sortDeep(value) {
      if (Array.isArray(value)) return value.map(sortDeep);
      if (value && typeof value === "object") {
        const out = {};
        Object.keys(value)
          .sort((a, b) =>
            a.localeCompare(b, undefined, { sensitivity: "base", numeric: true })
          )
          .forEach((k) => {
            out[k] = sortDeep(value[k]);
          });
        return out;
      }
      return value;
    }

    // 复制文本：美化态复制「排序后」的 JSON，与界面所见一致
    function sourceText() {
      const cls = currentClass();
      if (cls.kind === "json") {
        try {
          const data = beautified ? sortDeep(cls.data) : cls.data;
          return JSON.stringify(data, null, 2);
        } catch (e) {
          return cls.text;
        }
      }
      if (cls.kind === "form") {
        return parseFormEntries(cls.text, sourceBody())
          .map(([k, v]) => k + "=" + v)
          .join("&");
      }
      return cls.text;
    }

    // ---- 按钮 1：美化 / 还原 ----
    const beautifyBtn = doc.createElement("button");
    beautifyBtn.className = "detail-btn";
    beautifyBtn.addEventListener("click", () => {
      beautified = !beautified;
      syncButtons();
      renderBody();
    });
    actions.appendChild(beautifyBtn);

    // ---- 按钮 2：解密 / 加密 ----
    // 仅当 body 含 encData/encKey（或已解密可用）时才显示
    let cryptBtn = null;
    if (hasEnc) {
      cryptBtn = doc.createElement("button");
      cryptBtn.className = "detail-btn";
      cryptBtn.addEventListener("click", () => {
        if (!hasPlain) {
          appAlert(
            (dec && dec.error) ||
              "无法解密：请确认已配置当前环境的私钥，且该请求体是加密信封"
          );
          return;
        }
        showOriginal = !showOriginal;
        // 切换内容后，美化状态重置为「原文」
        beautified = false;
        syncButtons();
        renderBody();
      });
      actions.appendChild(cryptBtn);
    }

    // ---- 按钮 3：复制 ----
    const copyBtn = doc.createElement("button");
    copyBtn.className = "detail-btn";
    copyBtn.textContent = "复制";
    copyBtn.addEventListener("click", () => {
      copyTextToMonitor(sourceText());
    });
    actions.appendChild(copyBtn);

    // 根据状态同步按钮文案/高亮
    function syncButtons() {
      const cls = currentClass();
      const isJson = cls.kind === "json";
      const isForm = cls.kind === "form";

      // 美化按钮：非 JSON/表单时隐藏（纯文本没有美化意义）
      const canBeautify = isJson || isForm;
      beautifyBtn.style.display = canBeautify ? "" : "none";
      beautifyBtn.textContent = beautified ? "还原" : "美化";
      beautifyBtn.title = beautified
        ? "还原为原文 JSON"
        : "美化为树形视图";
      beautifyBtn.classList.toggle("is-active", beautified);

      if (cryptBtn) {
        // 当前显示的是原始 body → 按钮提示「解密」；显示明文 → 按钮提示「加密」
        const viewingRaw = showOriginal || !hasPlain;
        cryptBtn.textContent = viewingRaw ? "解密" : "加密";
        cryptBtn.title = viewingRaw
          ? "解密当前 body，显示明文"
          : "显示请求原始 body（密文）";
        // 「解密」高亮表示当前有明文可看；「加密」不高亮
        cryptBtn.classList.toggle("is-active", !viewingRaw);
        cryptBtn.disabled = !hasPlain;
        if (!hasPlain) cryptBtn.classList.add("is-disabled");
        else cryptBtn.classList.remove("is-disabled");
      }
    }

    // 渲染 body 内容
    function renderBody() {
      bodyWrap.innerHTML = "";
      const cls = currentClass();

      // 徽章
      typeBadgeSlot.innerHTML = "";
      const kindMap = {
        json: ["JSON", "json"],
        form: ["Form", "form"],
        text: ["Text", "text"],
        binary: ["Binary", "binary"],
        empty: ["空", ""],
      };
      const kv = kindMap[cls.kind] || kindMap.text;
      typeBadgeSlot.appendChild(createDetailBadge(doc, kv[0], kv[1]));
      if (cls.byteSize > 0) {
        typeBadgeSlot.appendChild(
          createDetailBadge(doc, formatBytesSize(cls.byteSize), "")
        );
      }
      if (hasEnc) {
        if (showOriginal || !hasPlain) {
          typeBadgeSlot.appendChild(
            createDetailBadge(doc, "密文", "encrypted")
          );
        } else {
          typeBadgeSlot.appendChild(
            createDetailBadge(doc, "已解密", "decrypted")
          );
          if (options.signer && options.signer.label) {
            typeBadgeSlot.appendChild(
              createDetailBadge(doc, options.signer.label, "")
            );
          }
        }
      }

      if (cls.kind === "empty") {
        const empty = doc.createElement("div");
        empty.className = "detail-empty";
        empty.textContent = options.emptyText || "无内容";
        bodyWrap.appendChild(empty);
        return;
      }

      // 美化后 → 树形 / 表格；未美化 → 原文 JSON
      if (beautified && cls.kind === "json") {
        bodyWrap.appendChild(
          createJsonTree(doc, cls.data, { contextUrl: options.url || "" })
        );
      } else if (beautified && cls.kind === "form") {
        bodyWrap.appendChild(createFormPanel(doc, cls.text, sourceBody(), null));
      } else {
        const pre = doc.createElement("pre");
        pre.textContent = sourceText();
        bodyWrap.appendChild(pre);

        // 原文视图无法逐字段插入按钮：提示可切到树形视图按字段解密
        if (cls.kind === "json") {
          const fieldCount = countDecryptableFields(cls.data, 0, options.url || "");
          if (fieldCount > 0) {
            const hint = doc.createElement("div");
            hint.className = "detail-field-hint";
            hint.textContent =
              "检测到 " + fieldCount + " 个敏感字段，点上方「美化」可逐字段解密";
            bodyWrap.appendChild(hint);
          }
        }
      }

      // 解密失败原因：无法解密时必须告诉用户为什么，而不是只显示密文
      if (hasEnc && !hasPlain && dec && dec.error) {
        const note = doc.createElement("div");
        note.className = "detail-decrypt-error";
        note.textContent = dec.autoDecryptOff
          ? dec.error
          : "解密未成功：" + dec.error;
        bodyWrap.appendChild(note);
      }
    }

    // 初始化：默认显示「解密后的明文 + 原文 JSON」
    //   - 能解密 → 显示明文，按钮为「加密」（点击才回到原 body）
    //   - 不能解密 → 只能显示原始密文，按钮为「解密」（禁用态）
    // showOriginal 已在上方按 hasPlain 设定
    beautified = false;
    syncButtons();
    renderBody();

    // Base64 文件识别区（含加密字段的报文不做文件识别）
    if (!hasEnc) {
      try {
        const parsed =
          body && typeof body === "object" ? body : tryParseJsonValue(bodyToText(body));
        const downloads = detectBase64AndCreateDownload(parsed, monitorWindow);
        if (downloads) {
          const wrap = doc.createElement("div");
          wrap.style.padding = "0 12px 12px";
          wrap.appendChild(downloads);
          card.appendChild(wrap);
        }
      } catch (e) {
        console.warn("检测 base64 失败:", e);
      }
    }

    return card;
  }

  // 详情概要卡：URL + 元信息胶囊
  // decrypted: { request: {ok,plain}, response: {ok,plain} } 用于显示明文体积
  function buildRequestSummaryCard(doc, request, decrypted) {
    const card = doc.createElement("div");
    card.className = "detail-summary";

    const urlRow = doc.createElement("div");
    urlRow.className = "detail-url-row";
    const urlText = doc.createElement("div");
    urlText.className = "detail-url";
    urlText.textContent = request.url || "-";
    urlRow.appendChild(urlText);

    const copyUrlBtn = doc.createElement("button");
    copyUrlBtn.className = "detail-btn";
    copyUrlBtn.textContent = "复制 URL";
    copyUrlBtn.addEventListener("click", () => copyTextToMonitor(request.url || ""));
    urlRow.appendChild(copyUrlBtn);
    card.appendChild(urlRow);

    const meta = doc.createElement("div");
    meta.className = "detail-meta-row";
    meta.appendChild(createMetaChip(doc, "时间", request.timestamp || "-"));
    meta.appendChild(
      createMetaChip(doc, "方法", String(request.method || "-").toUpperCase())
    );
    meta.appendChild(
      createMetaChip(
        doc,
        "状态",
        request.status != null ? request.status : "-",
        getStatusTone(request.status)
      )
    );
    meta.appendChild(
      createMetaChip(
        doc,
        "耗时",
        request.duration ? Math.round(request.duration) + "ms" : "-"
      )
    );
    // 体量只在有内容时展示，避免 "0 B" 噪声；已解密的展示明文体积
    const dec = decrypted || {};
    const reqSize = bodyToText(
      dec.request && dec.request.ok ? dec.request.plain : request.requestBody
    ).length;
    const respSize = bodyToText(
      dec.response && dec.response.ok ? dec.response.plain : request.responseBody
    ).length;
    if (reqSize > 0) {
      meta.appendChild(createMetaChip(doc, "请求体", formatBytesSize(reqSize)));
    }
    if (respSize > 0) {
      meta.appendChild(createMetaChip(doc, "响应体", formatBytesSize(respSize)));
    }
    card.appendChild(meta);

    return card;
  }

  // 详情标签栏（概览标签之间切换；同一请求内保持）
  // 返回的 bar 上挂 `_apiMonButtons`，供局部刷新时更新 hint / dot。
  function buildDetailTabs(doc, items, activeId) {
    const bar = doc.createElement("div");
    bar.className = "detail-tabbar";
    const buttons = {};
    const targetId = activeId || (items[0] && items[0].id);
    items.forEach((item) => {
      const btn = doc.createElement("button");
      btn.className = "detail-tab" + (item.id === targetId ? " active" : "");
      const label = doc.createElement("span");
      label.textContent = item.label;
      btn.appendChild(label);
      if (item.hint) {
        const hint = doc.createElement("span");
        hint.className = "tab-count";
        hint.textContent = item.hint;
        btn.appendChild(hint);
      }
      if (item.dot) {
        const dot = doc.createElement("span");
        dot.className = "tab-dot";
        btn.appendChild(dot);
      }
      btn.addEventListener("click", () => {
        Object.keys(buttons).forEach((id) =>
          buttons[id].classList.toggle("active", id === item.id)
        );
        items.forEach((it) => {
          if (it.pane) it.pane.classList.toggle("active", it.id === item.id);
        });
      });
      bar.appendChild(btn);
      buttons[item.id] = btn;
    });
    bar._apiMonButtons = buttons;
    return bar;
  }

  // 更新单个标签按钮的 hint / dot（局部刷新用）
  function updateDetailTabButton(btn, hint, showDot) {
    if (!btn) return;
    let hintEl = btn.querySelector(".tab-count");
    if (hint) {
      if (!hintEl) {
        hintEl = btn.ownerDocument.createElement("span");
        hintEl.className = "tab-count";
        btn.appendChild(hintEl);
      }
      hintEl.textContent = hint;
    } else if (hintEl && hintEl.parentNode) {
      hintEl.parentNode.removeChild(hintEl);
    }
    let dotEl = btn.querySelector(".tab-dot");
    if (showDot && !dotEl) {
      dotEl = btn.ownerDocument.createElement("span");
      dotEl.className = "tab-dot";
      btn.appendChild(dotEl);
    } else if (!showDot && dotEl && dotEl.parentNode) {
      dotEl.parentNode.removeChild(dotEl);
    }
  }

  // 详情底部提示文案（初次渲染与局部刷新共用）
  function buildDetailFootnoteText(reqEnc, respEnc, reqDecrypt, respDecrypt, sessionState) {
    const hints = [];
    hints.push("↑/↓ 切换请求，Esc 关闭");
    if (reqEnc || respEnc) {
      // 优先级：已解密 > 关闭自动解密 > 私钥问题 > 缺会话密钥 > 其它失败
      const keyProblem =
        (reqDecrypt.error && /私钥|配对/.test(reqDecrypt.error)) ||
        (respDecrypt.error && /私钥|配对/.test(respDecrypt.error));
      if (reqDecrypt.ok || respDecrypt.ok) {
        hints.push("点「加密」可查看原始密文，点「美化」切换树形视图");
      } else if (reqDecrypt.autoDecryptOff || respDecrypt.autoDecryptOff) {
        hints.push("已关闭「自动解密」：可在设置中开启，或使用「加解密工具」手动解密");
      } else if (keyProblem) {
        hints.push("私钥不可用：请在设置中粘贴当前环境对应的 RSA 私钥");
      } else if (sessionState === "no-session") {
        hints.push("响应解密需要该请求的会话密钥：请在页面发起请求前开启监控");
      } else if (sessionState === "error" || reqDecrypt.error || respDecrypt.error) {
        hints.push("解密未成功，原因见对应标签内的提示");
      }
    }
    return hints.join(" · ");
  }

  // 详情 body 内容摘要（Tag / 字段数 / 大小），用于标签提示
  function describeBody(body) {
    const cls = classifyBody(body);
    if (cls.kind === "empty") return { type: "空", hint: "" };
    if (cls.kind === "json") {
      const count = Array.isArray(cls.data)
        ? cls.data.length
        : Object.keys(cls.data || {}).length;
      return { type: "JSON", hint: String(count) };
    }
    if (cls.kind === "form") {
      const n = parseFormEntries(cls.text, body).length;
      return { type: "Form", hint: String(n) };
    }
    return { type: "Text", hint: cls.byteSize > 1024 ? formatBytesSize(cls.byteSize) : "" };
  }

  // API 列表 ↑/↓ 导航
  function scrollRequestItemIntoView(requestId) {
    if (!monitorWindow || monitorWindow.closed) return;
    const listContainer =
      monitorWindow.document.getElementById("api-request-list");
    if (!listContainer) return;
    const item = listContainer.querySelector(
      '[data-request-id="' + String(requestId) + '"]'
    );
    if (item && typeof item.scrollIntoView === "function") {
      item.scrollIntoView({ block: "nearest" });
    }
  }

  function navigateRequestByArrow(direction) {
    if (!monitorWindow || monitorWindow.closed) return;
    const list = requestHistory.slice(0, REQUEST_LIST_VIEW_MAX);
    if (list.length === 0) return;

    let idx = list.findIndex((r) => r.id === currentlyOpenRequestId);
    if (idx === -1) {
      idx = 0;
    } else if (direction === "up") {
      idx = Math.max(0, idx - 1);
    } else {
      idx = Math.min(list.length - 1, idx + 1);
    }

    const target = list[idx];
    if (!target) return;

    // 已选中同一项时不 toggle 关闭，仅滚动定位
    if (currentlyOpenRequestId === target.id) {
      scrollRequestItemIntoView(target.id);
      return;
    }
    showRequestDetails(target);
    scrollRequestItemIntoView(target.id);
  }

  // 详情抽屉的渲染状态（detailViewState 声明在 constants.js）：
  // 仅用于「同一请求内容更新」时的局部刷新，关闭抽屉或切换请求时清空。

  // 会话密钥状态（影响响应能否解密）
  function computeSessionState(respEnc, respDecrypt) {
    if (!respEnc) return "";
    if (respDecrypt.ok) return "";
    if (respDecrypt.noSession) return "no-session";
    return "error";
  }

  // 请求体面板内容（首次渲染与局部刷新共用）
  function buildRequestPaneContent(doc, request, reqDecrypt, pair) {
    return createBodyCard(doc, "请求体", request.requestBody, {
      emptyText: "该请求没有请求体",
      decrypt: reqDecrypt,
      // 实际生效的密钥组（多密钥自动识别）
      signer: pair.signer,
      url: request.url,
      env: guessEnvByUrl(request.url),
    });
  }

  // 响应体面板内容
  function buildResponsePaneContent(doc, request, respDecrypt) {
    return createBodyCard(doc, "响应体", request.responseBody, {
      emptyText: "该请求没有响应体",
      decrypt: respDecrypt,
      url: request.url,
    });
  }

  // Header 面板内容（请求头 + 响应头）
  function buildHeaderPaneContent(doc, reqHeaders, respHeaders) {
    const frag = doc.createDocumentFragment();
    const headerCount =
      Object.keys(reqHeaders).length + Object.keys(respHeaders).length;
    if (headerCount === 0) {
      const empty = doc.createElement("div");
      empty.className = "detail-empty";
      empty.textContent = "未采集到请求头/响应头";
      frag.appendChild(empty);
      return frag;
    }

    const reqCard = doc.createElement("div");
    reqCard.className = "detail-card";
    const reqHead = doc.createElement("div");
    reqHead.className = "detail-card-head";
    const reqTitle = doc.createElement("span");
    reqTitle.className = "detail-card-title";
    reqTitle.textContent = "请求头";
    reqHead.appendChild(reqTitle);
    reqHead.appendChild(
      createDetailBadge(doc, String(Object.keys(reqHeaders).length) + " 项", "")
    );
    const reqBody = doc.createElement("div");
    reqBody.className = "detail-card-body";
    reqBody.appendChild(
      createKeyValuePanel(doc, reqHeaders, { emptyText: "无请求头" })
    );
    reqCard.appendChild(reqHead);
    reqCard.appendChild(reqBody);
    frag.appendChild(reqCard);

    const respCard = doc.createElement("div");
    respCard.className = "detail-card";
    respCard.style.marginTop = "12px";
    const respHead = doc.createElement("div");
    respHead.className = "detail-card-head";
    const respTitle = doc.createElement("span");
    respTitle.className = "detail-card-title";
    respTitle.textContent = "响应头";
    respHead.appendChild(respTitle);
    respHead.appendChild(
      createDetailBadge(doc, String(Object.keys(respHeaders).length) + " 项", "")
    );
    const respBody = doc.createElement("div");
    respBody.className = "detail-card-body";
    respBody.appendChild(
      createKeyValuePanel(doc, respHeaders, { emptyText: "无响应头" })
    );
    respCard.appendChild(respHead);
    respCard.appendChild(respBody);
    frag.appendChild(respCard);
    return frag;
  }

  // 工具栏标题区（标题 + 方法 + 状态徽章）
  function fillDetailTitle(doc, titleWrap, request) {
    titleWrap.innerHTML = "";
    const titleEl = doc.createElement("span");
    titleEl.className = "detail-toolbar-title";
    titleEl.textContent = "请求详情";
    titleWrap.appendChild(titleEl);

    const methodTag = doc.createElement("span");
    const methodUpper = String(request.method || "GET").toUpperCase();
    methodTag.className = "detail-badge";
    methodTag.textContent = methodUpper;
    methodTag.style.background =
      methodUpper === "GET"
        ? "#e8f5e9"
        : methodUpper === "POST"
        ? "#e3f2fd"
        : methodUpper === "DELETE"
        ? "#fdecea"
        : "#f1f5f9";
    methodTag.style.color =
      methodUpper === "GET"
        ? "#2e7d32"
        : methodUpper === "POST"
        ? "#1565c0"
        : methodUpper === "DELETE"
        ? "#c62828"
        : "#374151";
    titleWrap.appendChild(methodTag);

    if (request.status != null) {
      const statusTag = doc.createElement("span");
      statusTag.className = "detail-badge";
      const tone = getStatusTone(request.status);
      statusTag.textContent = String(request.status);
      statusTag.style.background =
        tone === "ok" ? "#e8f5e9" : tone === "warn" ? "#fff8e6" : tone === "err" ? "#fdecea" : "#eef2f7";
      statusTag.style.color =
        tone === "ok" ? "#2e7d32" : tone === "warn" ? "#a16207" : tone === "err" ? "#c62828" : "#64748b";
      titleWrap.appendChild(statusTag);
    }
  }

  // 同一请求的局部刷新：响应体异步到达 / 请求体延迟读取时调用。
  // 只替换内容真正变化的区域，保留当前标签页、JSON 树展开状态与滚动位置，
  // 也避免重复执行 RSA/GCM 解密（decryptPairOnDemand 内部已按 body 引用缓存）。
  function refreshOpenRequestDetails(request) {
    const state = detailViewState;
    if (!state || state.requestId !== request.id) return false;
    if (!monitorWindow || monitorWindow.closed) return false;
    const detailPanel = monitorWindow.document.getElementById("api-detail-panel");
    if (!detailPanel || !detailPanel.classList.contains("open")) return false;

    const doc = monitorWindow.document;
    // 每次刷新使用最新解密配置
    applyDecryptConfig(getDecryptConfig());

    const pair = decryptPairOnDemand(request);
    const reqDecrypt = buildRequestBodyDecrypt(request, pair);
    const respDecrypt = buildResponseBodyDecrypt(request, pair);
    const reqHeaders = request.headers || {};
    const respHeaders = request.responseHeaders || {};
    const reqEnc = bodyHasEncFields(request.requestBody);
    const respEnc = bodyHasEncFields(request.responseBody);
    const headerCount =
      Object.keys(reqHeaders).length + Object.keys(respHeaders).length;

    const reqDesc = describeBody(reqDecrypt.ok ? reqDecrypt.plain : request.requestBody);
    const respDesc = describeBody(respDecrypt.ok ? respDecrypt.plain : request.responseBody);

    // body 引用变化（异步补全）或解密结果变化（改配置后重新解密）都要重建面板。
    // 注意不能直接用 reqDecrypt 对象比较：未加密 body 时它是每次新建的
    // `{ ok: false }`，用明文引用比较才稳定。
    const reqPlainRef = reqDecrypt.ok ? reqDecrypt.plain : null;
    const respPlainRef = respDecrypt.ok ? respDecrypt.plain : null;
    const reqChanged =
      state.reqBodyRef !== request.requestBody || state.reqPlainRef !== reqPlainRef;
    const respChanged =
      state.respBodyRef !== request.responseBody || state.respPlainRef !== respPlainRef;

    // 请求体（如 Request.clone().text() 稍后到达）
    if (reqChanged) {
      state.reqPane.innerHTML = "";
      state.reqPane.appendChild(
        buildRequestPaneContent(doc, request, reqDecrypt, pair)
      );
      state.reqBodyRef = request.requestBody;
      state.reqPlainRef = reqPlainRef;
    }

    // 响应体（最常见：响应头先上屏，body 稍后补全）
    if (respChanged) {
      state.respPane.innerHTML = "";
      state.respPane.appendChild(
        buildResponsePaneContent(doc, request, respDecrypt)
      );
      state.respBodyRef = request.responseBody;
      state.respPlainRef = respPlainRef;
    }

    // Header
    if (
      state.reqHeadersRef !== reqHeaders ||
      state.respHeadersRef !== respHeaders
    ) {
      state.headerPane.innerHTML = "";
      state.headerPane.appendChild(
        buildHeaderPaneContent(doc, reqHeaders, respHeaders)
      );
      state.reqHeadersRef = reqHeaders;
      state.respHeadersRef = respHeaders;
    }

    // 标签提示 / 加密圆点
    const buttons = state.tabBar._apiMonButtons || {};
    updateDetailTabButton(buttons.request, reqDesc.hint, reqEnc);
    updateDetailTabButton(buttons.response, respDesc.hint, respEnc);
    updateDetailTabButton(
      buttons.headers,
      headerCount ? String(headerCount) : "",
      false
    );

    // 概要卡
    const nextSummary = buildRequestSummaryCard(doc, request, {
      request: reqDecrypt,
      response: respDecrypt,
    });
    if (state.summaryEl && state.summaryEl.parentNode) {
      state.summaryEl.parentNode.replaceChild(nextSummary, state.summaryEl);
    }
    state.summaryEl = nextSummary;

    // 工具栏状态徽章
    if (state.titleWrap) fillDetailTitle(doc, state.titleWrap, request);

    // 底部提示
    const sessionState = computeSessionState(respEnc, respDecrypt);
    if (state.footnoteEl) {
      state.footnoteEl.textContent = buildDetailFootnoteText(
        reqEnc,
        respEnc,
        reqDecrypt,
        respDecrypt,
        sessionState
      );
    }

    // 更新「复制详情」使用的上下文（按钮闭包读取这里，避免复制到旧内容）
    state.reqDecrypt = reqDecrypt;
    state.respDecrypt = respDecrypt;
    state.pair = pair;
    if (state.copyAllBtn) {
      state.copyAllBtn.title =
        reqDecrypt.ok || respDecrypt.ok
          ? "复制 URL、请求体（明文）、响应体（明文）与 Header"
          : "复制 URL、请求体、响应体与 Header";
    }
    return true;
  }

  // 设置保存后调用：清掉打开中的请求解密缓存并重新渲染详情
  function refreshDetailAfterConfigChange() {
    if (currentlyOpenRequestId == null) return;
    const info = requestHistory.find((r) => r.id === currentlyOpenRequestId);
    if (!info) return;
    info._decryptCache = null;
    // 重新解密后明文缓存也应失效（密钥可能变了）
    delete info.requestBodyPlain;
    delete info.responseBodyPlain;
    showRequestDetails(info, { force: true });
  }

  // 显示请求详情（右侧抽屉，再次点击同一项不关闭）
  // 布局：固定工具栏 → 概要卡 → 视图标签（请求体/响应体/Header）
  // options.force === true：异步补全 body 后要求刷新同一请求。
  //   优先局部刷新（保留标签页 / 树展开 / 滚动位置），仅在无法局部刷新时整块重建。
  function showRequestDetails(request, options) {
    options = options || {};
    if (!monitorWindow || monitorWindow.closed) {
      return;
    }

    const detailPanel =
      monitorWindow.document.getElementById("api-detail-panel");
    if (!detailPanel) return;

    const sameRequest = currentlyOpenRequestId === request.id;
    // 同一项：默认保持打开，仅确保抽屉可见并滚动定位
    if (sameRequest && !options.force) {
      openDetailDrawer();
      scrollRequestItemIntoView(request.id);
      return;
    }
    // 同一项 + 要求刷新：先尝试局部刷新，成功就不破坏用户当前视图
    if (sameRequest && options.force && refreshOpenRequestDetails(request)) {
      scrollRequestItemIntoView(request.id);
      return;
    }

    currentlyOpenRequestId = request.id;
    if (!sameRequest) updateRequestList();

    // 即将整块重建，旧渲染状态立即失效（避免渲染中途异常后局部刷新操作已卸载节点）
    detailViewState = null;

    const doc = monitorWindow.document;

    // 每次重新打开使用最新解密配置
    applyDecryptConfig(getDecryptConfig());

    // ---- 内容准备 ----
    // 解密结果在采集阶段就已算出（响应解密依赖请求会话密钥），此处直接取用；
    // 若历史记录/本次采集未算过，则按需补算一次。
    // 打开详情时才解密（避免采集期的异步时序问题）
    const pair = decryptPairOnDemand(request);
    const reqDecrypt = buildRequestBodyDecrypt(request, pair);
    const respDecrypt = buildResponseBodyDecrypt(request, pair);
    const reqBodyView = reqDecrypt.ok ? reqDecrypt.plain : request.requestBody;
    const respBodyView = respDecrypt.ok ? respDecrypt.plain : request.responseBody;

    const reqDesc = describeBody(reqBodyView);
    const respDesc = describeBody(respBodyView);
    const reqEnc = bodyHasEncFields(request.requestBody);
    const respEnc = bodyHasEncFields(request.responseBody);
    const reqHeaders = request.headers || {};
    const respHeaders = request.responseHeaders || {};
    const headerCount =
      Object.keys(reqHeaders).length + Object.keys(respHeaders).length;

    // 会话密钥状态（影响响应能否解密）
    const sessionState = computeSessionState(respEnc, respDecrypt);

    // 默认标签：响应体有内容时优先（加密接口主要看响应）；
    // 若两者都有加密字段，也优先响应体；请求体为空则退到响应体/Header
    let defaultTab = "request";
    if (respDesc.type !== "空" || reqDesc.type === "空") defaultTab = "response";
    if (respDesc.type === "空" && reqDesc.type === "空" && headerCount > 0) {
      defaultTab = "headers";
    }

    // ---- 视图容器 ----
    const reqPane = doc.createElement("div");
    reqPane.className = "detail-pane" + (defaultTab === "request" ? " active" : "");
    reqPane.appendChild(buildRequestPaneContent(doc, request, reqDecrypt, pair));

    const respPane = doc.createElement("div");
    respPane.className = "detail-pane" + (defaultTab === "response" ? " active" : "");
    respPane.appendChild(buildResponsePaneContent(doc, request, respDecrypt));

    const headerPane = doc.createElement("div");
    headerPane.className = "detail-pane" + (defaultTab === "headers" ? " active" : "");
    headerPane.appendChild(buildHeaderPaneContent(doc, reqHeaders, respHeaders));

    // ---- 标签栏 ----
    const tabBar = buildDetailTabs(doc, [
      {
        id: "request",
        label: "请求体",
        hint: reqDesc.hint,
        dot: reqEnc,
        pane: reqPane,
      },
      {
        id: "response",
        label: "响应体",
        hint: respDesc.hint,
        dot: respEnc,
        pane: respPane,
      },
      {
        id: "headers",
        label: "Header",
        hint: headerCount ? String(headerCount) : "",
        pane: headerPane,
      },
    ], defaultTab);

    const panesWrap = doc.createElement("div");
    panesWrap.appendChild(reqPane);
    panesWrap.appendChild(respPane);
    panesWrap.appendChild(headerPane);

    // ---- 工具栏（保留原有元素引用，避免事件重复绑定） ----
    const detailToolbar = detailPanel.querySelector(".detail-toolbar");
    const closeButton = detailPanel.querySelector("#close-detail-button");
    const backToTopBtn = detailPanel.querySelector("#back-to-top-btn");
    detailPanel.innerHTML = "";

    let toolbar = detailToolbar || doc.createElement("div");
    toolbar.className = "detail-toolbar";
    toolbar.innerHTML = "";

    const titleWrap = doc.createElement("div");
    titleWrap.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;";
    fillDetailTitle(doc, titleWrap, request);
    toolbar.appendChild(titleWrap);

    const toolbarActions = doc.createElement("div");
    toolbarActions.className = "detail-toolbar-actions";

    const copyAllBtn = doc.createElement("button");
    copyAllBtn.className = "detail-btn";
    copyAllBtn.textContent = "复制详情";
    copyAllBtn.title =
      reqDecrypt.ok || respDecrypt.ok
        ? "复制 URL、请求体（明文）、响应体（明文）与 Header"
        : "复制 URL、请求体、响应体与 Header";
    copyAllBtn.addEventListener("click", () => {
      // 局部刷新后解密结果可能已更新：优先取当前详情状态里的结果
      const st =
        detailViewState && detailViewState.requestId === request.id
          ? detailViewState
          : null;
      const reqD = st ? st.reqDecrypt : reqDecrypt;
      const respD = st ? st.respDecrypt : respDecrypt;
      // 已解密的报文优先复制明文
      const bodyForCopy = (dec, raw) => (dec && dec.ok ? dec.plain : raw);
      const payload = {
        url: request.url,
        method: request.method,
        status: request.status,
        duration: request.duration,
        timestamp: request.timestamp,
        requestHeaders: request.headers || {},
        requestBody: bodyForCopy(reqD, request.requestBody),
        responseHeaders: request.responseHeaders || {},
        responseBody: bodyForCopy(respD, request.responseBody),
      };
      let text;
      try {
        text = JSON.stringify(payload, null, 2);
      } catch (e) {
        text = String(payload);
      }
      copyTextToMonitor(text);
    });
    toolbarActions.appendChild(copyAllBtn);

    if (!closeButton) {
      const btn = doc.createElement("button");
      btn.id = "close-detail-button";
      btn.className = "btn-close";
      btn.textContent = "关闭";
      btn.addEventListener("click", () => closeDetailDrawer());
      toolbarActions.appendChild(btn);
    } else {
      closeButton.textContent = "关闭";
      toolbarActions.appendChild(closeButton);
    }
    toolbar.appendChild(toolbarActions);

    detailPanel.appendChild(toolbar);
    const summaryEl = buildRequestSummaryCard(doc, request, {
      request: reqDecrypt,
      response: respDecrypt,
    });
    detailPanel.appendChild(summaryEl);
    detailPanel.appendChild(tabBar);
    detailPanel.appendChild(panesWrap);

    const footnote = doc.createElement("div");
    footnote.className = "detail-footnote";
    footnote.textContent = buildDetailFootnoteText(
      reqEnc,
      respEnc,
      reqDecrypt,
      respDecrypt,
      sessionState
    );
    detailPanel.appendChild(footnote);

    if (backToTopBtn) {
      detailPanel.appendChild(backToTopBtn);
    }

    // 记录渲染状态：同一请求内容稍后补全时做局部刷新（见 refreshOpenRequestDetails）
    detailViewState = {
      requestId: request.id,
      reqPane: reqPane,
      respPane: respPane,
      headerPane: headerPane,
      tabBar: tabBar,
      summaryEl: summaryEl,
      footnoteEl: footnote,
      titleWrap: titleWrap,
      copyAllBtn: copyAllBtn,
      reqBodyRef: request.requestBody,
      respBodyRef: request.responseBody,
      reqPlainRef: reqDecrypt.ok ? reqDecrypt.plain : null,
      respPlainRef: respDecrypt.ok ? respDecrypt.plain : null,
      reqHeadersRef: reqHeaders,
      respHeadersRef: respHeaders,
      reqDecrypt: reqDecrypt,
      respDecrypt: respDecrypt,
      pair: pair,
    };

    // 首次打开滚动到顶部；局部刷新不走这里
    detailPanel.scrollTop = 0;
    openDetailDrawer();
  }

  // 是否像文件 Base64（data URL 或足够长的 base64；纯 hex 视为密文排除）
  function looksLikeBase64File(str) {
    if (typeof str !== "string") return false;
    if (!str) return false;
    if (/^data:[^;,]+;base64,/i.test(str)) return true;
    if (str.length < BASE64_MIN_LEN) return false;
    // 纯十六进制通常是加密载荷（如 encData），不算文件
    if (/^[0-9A-Fa-f]+$/.test(str)) return false;
    if (!/^[A-Za-z0-9+/=\s]+$/.test(str)) return false;
    return /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      str.replace(/\s+/g, "")
    );
  }
