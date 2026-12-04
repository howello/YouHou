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
   * 返回 { ok, plain, plainObject, session, error }
   */
  function decryptRequestBody(body, env) {
    const obj = parseBodyObject(body);
    if (!obj || !isEnvelopeObject(obj)) {
      return { ok: false, error: "不是加密信封（缺少 version/timestamp/encKey/nonce/encData）" };
    }
    const signers = listAvailableSigners(env || currentCryptoEnv());
    if (!signers.length) {
      return {
        ok: false,
        error:
          "没有可用的私钥（" + describeSigners(env || currentCryptoEnv()) + "）",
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

  /**
   * 手动加密请求体（详情页「加密」功能使用）
   * 需要私钥（用于反推配对公钥）或直接配置的公钥。
   * 返回 { ok, envelope, session, error }
   */
  function encryptRequestBody(plainObject, env) {
    const st = getEnvState(env || currentCryptoEnv());
    if (!st.pubDer) {
      return {
        ok: false,
        error: st.pubError
          ? "公钥格式错误：" + st.pubError
          : "该环境未配置公钥，无法加密",
      };
    }
    try {
      const sessionKey = randomBytesSecure(32);
      const nonce = randomBytesSecure(12);
      const timestamp = Date.now();
      const version = CRYPTO_DEFAULT_VERSION;
      const plain = JSON.stringify(plainObject);
      const sealed = aesGcmEncryptBytes(
        sessionKey,
        nonce,
        bytesFromUtf8(version + "|" + timestamp + "|REQ"),
        bytesFromUtf8(plain)
      );
      const encKey = rsaOaepSha256Encrypt(sessionKey, st.pubDer);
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
        session: { key: sessionKey, version: version, timestamp: timestamp },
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
