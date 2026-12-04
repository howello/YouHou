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
  function bodyHasEncFields(body) {
    if (body == null) return false;
    if (typeof body === "object") {
      let found = false;
      const walk = (value, level) => {
        if (found || level > 14 || value == null || typeof value !== "object") return;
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
      if (found) return true;
      return textHasEncKeyword(bodyToText(body));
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
    const signers = options && options.manual
      ? listConfiguredSigners(useEnv)
      : listAvailableSigners(useEnv);
    if (!signers.length) {
      return {
        ok: false,
        error: "没有可用的私钥（" + describeSigners(useEnv) + "）",
      };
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

  // 加解密工具最近一次解出会话（用于「先粘请求信封、再粘响应内层」的连续解密）
  let cryptoToolSession = null;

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
   * 加解密工具：输入 → 输出（自动判断方向）
   *   - 请求信封 JSON       → 解密为明文，并缓存会话（timestamp + sessionKey）
   *   - 响应外包装/内层     → 用会话（或手动填写的 timestamp + sessionKey）解密
   *   - 其它 JSON / 文本    → 按当前环境公钥加密为请求信封 JSON
   *
   * options: { env, timestamp, version, sessionKey }
   * 返回 { ok, mode: "encrypt"|"decrypt", format, output, signer, env, error }
   */
  function transformCryptoInput(text, options) {
    options = options || {};
    const input = String(text == null ? "" : text).trim();
    if (!input) return { ok: false, error: "请输入要加解密的内容" };

    const useEnv = options.env || currentCryptoEnv();
    const obj = parseBodyObject(input);

    // ---------- 1) 解密：请求信封 ----------
    if (obj && typeof obj === "object" && !Array.isArray(obj) && isEnvelopeObject(obj)) {
      const r = decryptRequestBody(obj, useEnv, { manual: true });
      if (!r.ok) return { ok: false, mode: "decrypt", format: "envelope", error: r.error };
      // 缓存会话：紧接着粘响应内层时可直接解密
      cryptoToolSession = {
        timestamp: r.session.timestamp,
        version: r.session.version,
        sessionKey: bytesToBase64(r.session.key),
      };
      return {
        ok: true,
        mode: "decrypt",
        format: "envelope",
        output: r.plain,
        plain: r.plain,
        signer: r.signer,
        session: cryptoToolSession,
      };
    }

    // ---------- 2) 解密：响应外包装 / 内层 ----------
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      const hit = findEncNode(obj, "", 0);
      if (hit) {
        // 嵌套的请求信封（如 { data: { version, timestamp, encKey, ... } }）
        if (isEnvelopeObject(hit.payload)) {
          const r = decryptRequestBody(hit.payload, useEnv, { manual: true });
          if (!r.ok) return { ok: false, mode: "decrypt", format: "envelope", error: r.error };
          cryptoToolSession = {
            timestamp: r.session.timestamp,
            version: r.session.version,
            sessionKey: bytesToBase64(r.session.key),
          };
          return {
            ok: true,
            mode: "decrypt",
            format: "envelope",
            output: r.plain,
            plain: r.plain,
            signer: r.signer,
            session: cryptoToolSession,
          };
        }
        const r = decryptInnerInput(hit.payload, options, useEnv);
        if (!r.ok) return { ok: false, mode: "decrypt", format: "inner", error: r.error };
        return {
          ok: true,
          mode: "decrypt",
          format: "inner",
          output: r.plain,
          plain: r.plain,
          signer: r.signer,
        };
      }
      // 普通 JSON → 加密
      return encryptInputObject(obj, useEnv);
    }

    // ---------- 3) 裸 Base64 密文：按响应内层尝试（必须能确定 AAD 与会话） ----------
    const compact = input.replace(/\s+/g, "");
    if (looksLikeCipherBase64(compact)) {
      const r = decryptInnerInput({ encData: compact, nonce: options.nonce }, options, useEnv);
      if (r.ok) {
        return {
          ok: true,
          mode: "decrypt",
          format: "base64",
          output: r.plain,
          plain: r.plain,
          signer: r.signer,
        };
      }
      return {
        ok: false,
        mode: "decrypt",
        format: "base64",
        error:
          "看起来是 Base64 密文，但信息不足：" +
          r.error +
          "。请粘贴完整的请求信封 JSON 或响应内层对象（含 nonce / encData）。",
      };
    }

    // ---------- 4) 其它（纯文本 / 数字等） → 加密 ----------
    return encryptInputObject(input, useEnv);
  }

  // 明文 → 请求信封 JSON（工具输出）
  function encryptInputObject(value, env) {
    const r = encryptRequestBody(value, env);
    if (!r.ok) return { ok: false, mode: "encrypt", error: r.error };
    return {
      ok: true,
      mode: "encrypt",
      format: "envelope",
      output: JSON.stringify(r.envelope, null, 2),
      envelope: r.envelope,
      env: r.env,
      plain: r.plain,
    };
  }

  /**
   * 解密「响应内层」：AAD = <version>|<请求 timestamp>|RES
   * options: { timestamp, version, sessionKey, nonce }
   * 未显式提供 timestamp / sessionKey 时，回退到「最近一次解出的请求会话」——
   * 这样「先解请求信封、再解响应体」不用手工抄参数。
   */
  function decryptInnerInput(inner, options, env) {
    options = options || {};
    const cached = cryptoToolSession;
    const useEnv = env || currentCryptoEnv();
    const version = isNonEmptyString(options.version)
      ? String(options.version)
      : (cached && cached.version) || CRYPTO_DEFAULT_VERSION;

    let timestamp = Number(options.timestamp);
    if (!isFinite(timestamp) || timestamp <= 0) {
      timestamp = cached ? cached.timestamp : NaN;
    }
    if (!isFinite(timestamp) || timestamp <= 0) {
      return {
        ok: false,
        error: "缺少请求 timestamp（响应 AAD 需要它：先解一次对应的请求信封即可自动带入）",
      };
    }

    const nonce = isNonEmptyString(inner.nonce)
      ? inner.nonce
      : isNonEmptyString(options.nonce)
      ? options.nonce
      : "";
    if (!nonce) return { ok: false, error: "缺少 nonce（12 字节随机数，Base64）" };
    if (!isNonEmptyString(inner.encData)) return { ok: false, error: "缺少 encData" };

    let sessionKey = null;
    if (isNonEmptyString(options.sessionKey)) {
      const bytes = base64ToBytes(options.sessionKey);
      if (bytes.length !== 32) {
        return { ok: false, error: "sessionKey 应为 32 字节（Base64 编码后 44 个字符）" };
      }
      sessionKey = bytes;
    } else if (cached && cached.sessionKey) {
      sessionKey = base64ToBytes(cached.sessionKey);
    }
    if (!sessionKey) {
      return {
        ok: false,
        error: "缺少会话密钥：仅凭 encData 无法还原，请先解密对应的请求信封",
      };
    }

    try {
      const aad = bytesFromUtf8(version + "|" + timestamp + "|RES");
      const plain = bytesToUtf8(
        aesGcmDecryptBytes(
          sessionKey,
          base64ToBytes(nonce),
          aad,
          base64ToBytes(inner.encData)
        )
      );
      return {
        ok: true,
        plain: plain,
        signer: { env: useEnv, label: useEnv === "prod" ? "生产密钥" : "测试密钥" },
      };
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) };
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
    const reqHasEnc = bodyHasEncFields(reqBody);
    const respHasEnc = bodyHasEncFields(respBody);

    // 1) 请求体：优先用已保存的明文（历史记录），否则现场解信封
    if (reqHasEnc) {
      const r = decryptRequestBody(reqBody, env);
      if (r.ok) {
        result.request = {
          ok: true,
          plain: r.plainObject != null ? r.plainObject : r.plain,
        };
        result.session = r.session;
        result.signer = r.signer; // 实际生效的密钥组
      } else {
        result.request = { ok: false, error: r.error };
      }
    }

    // 2) 响应体
    if (respHasEnc) {
      if (requestInfo.responseBodyPlain != null) {
        result.response = { ok: true, plain: requestInfo.responseBodyPlain };
      } else if (!listAvailableSigners(env).length) {
        result.response = {
          ok: false,
          error: "没有可用的私钥（" + describeSigners(env) + "）",
        };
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
      } else {
        const r = decryptResponseBody(respBody, result.session);
        if (r.ok) {
          result.response = {
            ok: true,
            plain: r.plainObject != null ? r.plainObject : r.plain,
          };
        } else {
          result.response = { ok: false, error: r.error };
        }
      }
    }

    return result;
  }
