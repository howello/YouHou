  // ========== 加密字段识别与信封解密 ==========
  // encData / encKey 属于密文语义字段：不能当 Base64 文件，且应优先解密展示。

  function isEncFieldName(name) {
    if (typeof name !== "string" || !name) return false;
    const lower = name.toLowerCase();
    return ENC_FIELD_KEYWORDS.some((kw) => lower === kw || lower.endsWith(kw));
  }

  function isEncFieldPath(path) {
    if (!path) return false;
    return String(path)
      .split(/[.[\]]+/)
      .filter(Boolean)
      .some((seg) => isEncFieldName(seg));
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
  }

  // 深度优先查找含 encData 的内层对象（支持任意层级与数组）
  function findEncNode(value, path, depth) {
    path = path || "";
    depth = depth || 0;
    if (depth > 12 || value == null || typeof value !== "object") return null;
    if (!Array.isArray(value) && isNonEmptyString(value.encData)) {
      return { payload: value, parent: null, path: path || "encData" };
    }
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const child = value[key];
      if (child && typeof child === "object") {
        const hit = findEncNode(child, path ? path + "." + key : key, depth + 1);
        if (hit) {
          hit.parent = value;
          return hit;
        }
      }
    }
    return null;
  }

  // 文本中是否出现 encData / encKey 键名（如 form-urlencoded）
  function textHasEncKeyword(text) {
    if (typeof text !== "string" || !text) return false;
    return /(?:"|')?\benc(?:Data|Key)\b(?:"|')?\s*[:=]/i.test(text);
  }

  // body 是否含加密字段（对象递归 + 文本关键字兜底）
  // 注意：对象只做递归遍历，不再兜底 JSON.stringify 整棵对象——
  // 列表每项渲染与详情重建都会调用本函数，大对象全量美化序列化会明显卡顿。
  function bodyHasEncFields(body) {
    if (body == null) return false;
    if (typeof body === "object") {
      let found = false;
      const walk = (value, level) => {
        if (found || level > 14 || value == null) return;
        if (typeof value === "string") {
          // 兼容「JSON 被当作字符串字段」的报文：只对字符串做关键字检测，
          // 不整棵对象 JSON.stringify（大对象全量序列化是列表渲染的主要卡顿点）。
          if (textHasEncKeyword(value)) found = true;
          return;
        }
        if (typeof value !== "object") return;
        if (Array.isArray(value)) {
          value.forEach((item) => walk(item, level + 1));
          return;
        }
        Object.keys(value).forEach((key) => {
          if (isEncFieldName(key) && isNonEmptyString(value[key])) found = true;
          if (!found) walk(value[key], level + 1);
        });
      };
      walk(body, 0);
      return found;
    }
    return textHasEncKeyword(bodyToText(body));
  }

  /**
   * 解密「请求体」：请求是完整信封 {version,timestamp,encKey,nonce,encData}
   * options.manual = true 时忽略「自动解密」开关（手动工具用）
   * 返回 { ok, plain, plainObject, session, signer, error }
   */
  function decryptRequestBody(body, env, options) {
    const obj = parseBodyObject(body);
    if (!obj || !isEnvelopeObject(obj)) {
      return { ok: false, error: "不是加密信封（缺少 version/timestamp/encKey/nonce/encData）" };
    }
    const useEnv = env || currentCryptoEnv();
    const manual = !!(options && options.manual);
    const signers = manual
      ? listConfiguredSigners(useEnv)
      : listAvailableSigners(useEnv);
    if (!signers.length) {
      const hasKeys = listConfiguredSigners(useEnv).length > 0;
      // 区分「私钥未配置 / 格式错误」与「只是关闭了自动解密」，
      // 否则明明配置了私钥却提示“没有可用的私钥”，排查时非常误导。
      const message =
        !manual && hasKeys
          ? "已关闭「自动解密」：请在设置中开启，或使用加解密工具手动解密"
          : "没有可用的私钥（" + describeSigners(useEnv) + "）";
      return { ok: false, error: message, autoDecryptOff: !manual && hasKeys };
    }
    // 多把私钥依次尝试：站点环境与密钥环境不一定一致
    const picked = createSessionWithAnyKey(obj, signers);
    if (!picked.ok) {
      return {
        ok: false,
        error:
          picked.error +
          "（已尝试 " + picked.tried.map((t) => t.label).join("、") + "）",
        tried: picked.tried,
      };
    }
    try {
      const plain = decryptRequestEnvelope(obj, picked.session);
      return {
        ok: true,
        plain: plain,
        plainObject: tryParseJsonValue(plain),
        session: picked.session,
        signer: picked.signer,
      };
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) };
    }
  }

  // 当前环境可用的加密公钥（先按 URL 猜测环境，再退回另一组已配置公钥）
  function pickEncryptPublicKey(env) {
    const order = env === "prod" ? ["prod", "test"] : ["test", "prod"];
    for (let i = 0; i < order.length; i++) {
      const st = getEnvState(order[i]);
      if (st && st.pubDer) {
        return { st: st, env: order[i] };
      }
    }
    const preferred = getEnvState(env);
    return {
      st: preferred,
      env: env,
      error: preferred.pubError
        ? "公钥格式错误：" + preferred.pubError
        : "未配置可用于加密的公钥（请在设置中填写「公钥（加密用）」）",
    };
  }

  /**
   * 手动加密请求体（详情页「加密」功能 / 加解密工具使用）
   * 需要配置的公钥。
   * options.prefix  — 加密前附加到明文前的字符串（如 AAD 前缀，工具页避免污染正文）
   * 返回 { ok, envelope, session, plain, env, error }
   */
  function encryptRequestBody(plainObject, env, options) {
    options = options || {};
    const useEnv = env || currentCryptoEnv();
    const picked = pickEncryptPublicKey(useEnv);
    if (!picked.st || !picked.st.pubDer) {
      return { ok: false, error: picked.error };
    }
    try {
      const sessionKey = randomBytesSecure(32);
      const nonce = randomBytesSecure(12);
      const timestamp = Date.now();
      const version = CRYPTO_DEFAULT_VERSION;
      const plain =
        (options.prefix ? String(options.prefix) : "") +
        (typeof plainObject === "string" ? plainObject : JSON.stringify(plainObject));
      const sealed = aesGcmEncryptBytes(
        sessionKey,
        nonce,
        bytesFromUtf8(version + "|" + timestamp + "|REQ"),
        bytesFromUtf8(plain)
      );
      const encKey = rsaOaepSha256Encrypt(sessionKey, picked.st.pubDer);
      const envelope = {
        version: version,
        timestamp: timestamp,
        encKey: bytesToBase64(encKey),
        nonce: bytesToBase64(nonce),
        encData: bytesToBase64(sealed),
      };
      return {
        ok: true,
        envelope: envelope,
        plain: plain,
        env: picked.env,
        session: { key: sessionKey, version: version, timestamp: timestamp },
      };
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) };
    }
  }

  // 深度优先查找「请求信封」节点（支持被外层包装的报文）
  function findEnvelopeNode(value, depth) {
    depth = depth || 0;
    if (depth > 12 || value == null || typeof value !== "object") return null;
    if (!Array.isArray(value) && isEnvelopeObject(value)) return value;
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const child = value[keys[i]];
      if (child && typeof child === "object") {
        const hit = findEnvelopeNode(child, depth + 1);
        if (hit) return hit;
      }
    }
    return null;
  }

  // 是否像「密文 Base64」：标准 Base64 字母表、长度足够，且明显不是普通英文单词拼成的文本。
  // 英文句子恰好只含字母时也满足 Base64 规则，用「连续 4 字符无分隔 + 长度」做保守判断。
  function looksLikeCipherBase64(text) {
    const s = String(text || "").replace(/\s+/g, "");
    if (s.length < 44) return false;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return false;
    // 标准 Base64 总长度（含 `=` 填充）必须是 4 的倍数
    if (s.length % 4 !== 0) return false;
    // 纯小写长单词串更可能是文本，交给「加密」分支
    if (!/[A-Z0-9+/=]/.test(s)) return false;
    return true;
  }

  /**
   * 【请求】解密：输入请求密文（信封），输出明文
   * 支持外层包装（自动深度查找信封节点）
   * 返回 { ok, plain, plainObject, session, signer, error }
   */
  function decryptRequestInput(text, env) {
    const input = String(text == null ? "" : text).trim();
    if (!input) return { ok: false, error: "请输入请求密文（请求信封 JSON）" };

    const obj = parseBodyObject(input);
    const envelope = obj && typeof obj === "object" ? findEnvelopeNode(obj, 0) : null;
    if (!envelope) {
      return {
        ok: false,
        error: "不是请求信封：需要包含 version / timestamp / encKey / nonce / encData",
      };
    }

    const useEnv = env || currentCryptoEnv();
    const r = decryptRequestBody(envelope, useEnv, { manual: true });
    if (!r.ok) return { ok: false, error: r.error };

    return {
      ok: true,
      plain: r.plain,
      plainObject: r.plainObject,
      session: {
        timestamp: r.session.timestamp,
        version: r.session.version,
        sessionKey: bytesToBase64(r.session.key),
      },
      signer: r.signer,
      env: useEnv,
    };
  }

  /**
   * 【请求】加密：输入明文，输出请求信封 JSON
   * 返回 { ok, envelope, output, plain, env, error }
   */
  function encryptRequestInput(text, env) {
    const input = String(text == null ? "" : text).trim();
    if (!input) return { ok: false, error: "请输入要加密的明文" };
    const obj = tryParseJsonValue(input);
    const r = encryptRequestBody(obj != null ? obj : input, env || currentCryptoEnv());
    if (!r.ok) return { ok: false, error: r.error };
    return {
      ok: true,
      envelope: r.envelope,
      output: JSON.stringify(r.envelope, null, 2),
      plain: r.plain,
      env: r.env,
    };
  }

  /**
   * 【返回】解密：必须同时提供「请求密文」与「返回密文」
   * 请求密文用于解出会话密钥（响应复用请求的会话），返回密文才是被解密的内容。
   * 返回 { ok, plain, plainObject, session, signer, requestPlain, error }
   */
  function decryptResponseInput(requestText, responseText, env) {
    const reqInput = String(requestText == null ? "" : requestText).trim();
    const respInput = String(responseText == null ? "" : responseText).trim();
    if (!reqInput && !respInput) {
      return { ok: false, error: "请先填写请求密文与返回密文" };
    }
    if (!reqInput) {
      return {
        ok: false,
        error: "返回密文必须配合请求密文才能解密：请粘贴产生该返回的请求信封",
      };
    }
    if (!respInput) {
      return { ok: false, error: "请粘贴需要解密的返回密文" };
    }

    const useEnv = env || currentCryptoEnv();

    // 1) 请求密文 → 会话
    const req = decryptRequestInput(reqInput, useEnv);
    if (!req.ok) {
      return { ok: false, error: "请求密文解密失败：" + req.error };
    }

    // 2) 返回密文 → 定位 encData 节点
    const obj = parseBodyObject(respInput);
    if (!obj || typeof obj !== "object") {
      return { ok: false, error: "返回密文不是 JSON 对象" };
    }
    const hit = findEncNode(obj, "", 0);
    if (!hit) {
      return { ok: false, error: "返回密文中没有 encData 字段" };
    }

    // 3) 用请求会话解返回
    try {
      const aad = bytesFromUtf8(req.session.version + "|" + req.session.timestamp + "|RES");
      const plain = bytesToUtf8(
        aesGcmDecryptBytes(
          base64ToBytes(req.session.sessionKey),
          base64ToBytes(hit.payload.nonce),
          aad,
          base64ToBytes(hit.payload.encData)
        )
      );
      const parsed = tryParseJsonValue(plain);
      return {
        ok: true,
        plain: plain,
        plainObject: parsed,
        session: req.session,
        requestPlain: req.plain,
        signer: req.signer,
        env: useEnv,
      };
    } catch (e) {
      return {
        ok: false,
        error:
          "返回体解密失败：" +
          (e && e.message ? e.message : String(e)) +
          "（请确认请求密文与返回密文来自同一次调用）",
      };
    }
  }

  /**
   * 解密「响应体」：结构为
   *   { code, type, message, data: { code, type, message, nonce, encData } }
   * 解密结果「内层整体替换外层」，与前端拦截器行为一致。
   * 必须传入产生该请求时保存的 session（响应复用请求会话密钥）。
   * 返回 { ok, plainObject, plain, error }
   */
  function decryptResponseBody(body, session) {
    const obj = parseBodyObject(body);
    if (!obj || typeof obj !== "object") {
      return { ok: false, error: "响应体不是 JSON 对象" };
    }
    const hit = findEncNode(obj, "", 0);
    if (!hit) return { ok: false, error: "响应体不含 encData" };
    if (!session) return { ok: false, error: "缺少该请求的会话密钥（无法解密响应）" };
    try {
      const plain = decryptResponseInner(hit.payload, session);
      const parsed = tryParseJsonValue(plain);
      return { ok: true, plain: plain, plainObject: parsed == null ? plain : parsed };
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) };
    }
  }

  function decryptPairOnDemand(requestInfo) {
    const result = {
      session: null,
      request: { ok: false },
      response: { ok: false },
    };
    if (!requestInfo) return result;

    const env = guessEnvByUrl(requestInfo.url);
    result.env = env;

    const reqBody = requestInfo.requestBody;
    const respBody = requestInfo.responseBody;

    // 明文缓存：按「body 引用」失效。响应体异步补全时 requestInfo.responseBody
    // 会被替换为新对象，引用变化即重新解密；否则重复打开详情/重建 UI 不再重跑
    // RSA(80~500ms) + AES-GCM(约 1.2ms/KB)。
    const cache = requestInfo._decryptCache;
    const cacheValid =
      cache &&
      cache.reqBody === reqBody &&
      cache.respBody === respBody &&
      cache.configVersion === decryptConfigVersion;
    if (cacheValid) {
      result.session = cache.session;
      result.signer = cache.signer;
      result.request = cache.request;
      result.response = cache.response;
      return result;
    }

    const reqHasEnc = bodyHasEncFields(reqBody);
    const respHasEnc = bodyHasEncFields(respBody);
    const nextCache = {
      reqBody: reqBody,
      respBody: respBody,
      configVersion: decryptConfigVersion,
      session: null,
      signer: null,
      request: { ok: false },
      response: { ok: false },
    };

    // 会话密钥跨「响应体变化」复用：慢接口常见「详情已打开 → 响应体才到达」，
    // 此时上面的 body 引用缓存会失效，但请求信封没变，不必再跑一次 RSA。
    const prevSession = requestInfo._decryptSession;
    if (
      prevSession &&
      prevSession.configVersion === decryptConfigVersion &&
      prevSession.reqBody === reqBody
    ) {
      result.session = prevSession.session;
      result.signer = prevSession.signer;
      nextCache.session = prevSession.session;
      nextCache.signer = prevSession.signer;
    }

    // 1) 请求体：有已保存明文时优先使用；若同时缺少会话密钥（如历史记录），
    //    仍尝试解一次信封以恢复会话，失败则退回已保存明文。
    if (reqHasEnc) {
      const needSession = !result.session;
      if (requestInfo.requestBodyPlain == null || needSession) {
        const r = decryptRequestBody(reqBody, env);
        if (r.ok) {
          const plain = r.plainObject != null ? r.plainObject : r.plain;
          result.request = { ok: true, plain: plain };
          result.session = r.session;
          result.signer = r.signer; // 实际生效的密钥组
          // 明文随历史落盘（serializeHistoryForPersist 已支持这两个字段），
          // 刷新页面后无需会话密钥也能查看。
          requestInfo.requestBodyPlain = plain;
          requestInfo._decryptSession = {
            configVersion: decryptConfigVersion,
            reqBody: reqBody,
            session: r.session,
            signer: r.signer,
          };
          nextCache.session = r.session;
          nextCache.signer = r.signer;
        } else if (requestInfo.requestBodyPlain == null) {
          result.request = { ok: false, error: r.error };
          if (r.autoDecryptOff) result.request.autoDecryptOff = true;
        }
      }
      if (requestInfo.requestBodyPlain != null && !result.request.ok) {
        // 解不出会话但有历史明文：至少让用户能看到明文
        result.request = { ok: true, plain: requestInfo.requestBodyPlain };
      }
      nextCache.request = result.request;
    }

    // 2) 响应体
    if (respHasEnc) {
      if (requestInfo.responseBodyPlain != null) {
        result.response = { ok: true, plain: requestInfo.responseBodyPlain };
        nextCache.response = result.response;
      } else if (!listAvailableSigners(env).length) {
        // 私钥可用但开关关闭时，给出准确原因，不要报“没有私钥”
        const hasKeys = listConfiguredSigners(env).length > 0;
        result.response = {
          ok: false,
          autoDecryptOff: hasKeys,
          error: hasKeys
            ? "已关闭「自动解密」：请在设置中开启，或使用加解密工具手动解密"
            : "没有可用的私钥（" + describeSigners(env) + "）",
        };
        nextCache.response = result.response;
      } else if (!result.session) {
        // 响应必须复用请求的会话密钥；请求解不开时，响应必然解不开
        result.response = {
          ok: false,
          noSession: true,
          error:
            "响应需要用「请求体 encKey 解出的会话密钥」才能解密；" +
            "当前请求体未能解出会话密钥" +
            (result.request.error ? "（原因：" + result.request.error + "）" : ""),
        };
        nextCache.response = result.response;
      } else {
        const r = decryptResponseBody(respBody, result.session);
        if (r.ok) {
          const plain = r.plainObject != null ? r.plainObject : r.plain;
          result.response = { ok: true, plain: plain };
          requestInfo.responseBodyPlain = plain;
          nextCache.response = result.response;
        } else {
          result.response = { ok: false, error: r.error };
          nextCache.response = result.response;
        }
      }
    }

    requestInfo._decryptCache = nextCache;
    // 解出明文后触发一次 debounce 落盘，保证「刷新页面后仍能看到明文」
    if (result.request.ok || result.response.ok) {
      try {
        schedulePersistRequestHistory();
      } catch (e) {
        /* list.js 未加载时忽略（正常运行时已加载） */
      }
    }
    return result;
  }
