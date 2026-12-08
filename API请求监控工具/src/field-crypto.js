  // ========== 字段级敏感字段加解密（cw / pw 业务侧算法） ==========
  // 与信封级（RSA + AES-256-GCM）无关：这里处理的是明文字段被二次加密的情况。
  //
  // cw（单位端）AuthAspect.recursionDealData：
  //   SymmetricCrypto(AES, paramsAesKey.getBytes()) → AES-128-ECB/PKCS5Padding
  //   输出 Base64；字段名大写匹配 needToEncrypt（ACCESSTOKEN/REFRESHTOKEN/EMPID/EMPNO）
  //   accessToken / refreshToken 另用 tokenAesKey
  //
  // pw（个人端）AuthAspect / GCMAESUtils.encrypt_HutoolAndAes：
  //   new AES("CBC","PKCS7Padding", password.getBytes(), salt.getBytes())
  //   输出 Hex；证书号用 certNo 那组，人员编号用 psnNo 那组

  // 字段名 → 使用哪组密钥（大小写不敏感）
  // suffixes：允许「前缀命名的字段名」，如 Cookie `service-mall-accesstoken`
  //           只对足够特异的名称开放后缀匹配，避免任意 xxxToken 被误判。
  // kind：字段语义，用于在「个人 / 单位」两套密钥之间找对应项
  //       token → token 密钥；empNo / psnNo → 人员编号密钥；certNo → 证件号密钥
  const FIELD_KEY_RULES = [
    // cw 风格字段（Base64/ECB）
    {
      names: ["accesstoken", "service-mall-accesstoken"],
      suffixes: ["accesstoken"],
      env: "cwToken",
      kind: "token",
      mode: "ecb-base64",
      label: "ACCESS TOKEN",
    },
    {
      names: ["refreshtoken", "service-mall-refreshtoken"],
      suffixes: ["refreshtoken"],
      env: "cwToken",
      kind: "token",
      mode: "ecb-base64",
      label: "REFRESH TOKEN",
    },
    { names: ["empid"], suffixes: ["empid"], env: "cwParams", kind: "empNo", mode: "ecb-base64", label: "EMPID" },
    { names: ["empno"], suffixes: ["empno"], env: "cwParams", kind: "empNo", mode: "ecb-base64", label: "EMPNO" },
    // pw 风格字段（Hex/CBC）
    { names: ["certno", "cert_no", "certnumber"], suffixes: ["certno"], env: "pwCertNo", kind: "certNo", mode: "cbc-hex", label: "证件号码" },
    { names: ["psnno", "psn_no", "psnnumber"], suffixes: ["psnno"], env: "pwPsnNo", kind: "psnNo", mode: "cbc-hex", label: "人员编号" },
    // pw 的 AES.token：字段名就叫 token（且必须是 Hex 形态才可解，见 isFieldDecryptable）
    // 不做后缀匹配，避免把 xxxToken 之类的其它令牌误当成 pw token。
    { names: ["token"], env: "pwToken", kind: "token", mode: "cbc-hex", label: "token" },
  ];

  // 每组密钥属于哪一端、输出什么形态
  const FIELD_ENV_META = {
    cwToken: { family: "unit", mode: "ecb-base64" },
    cwParams: { family: "unit", mode: "ecb-base64" },
    pwToken: { family: "personal", mode: "cbc-hex" },
    pwPsnNo: { family: "personal", mode: "cbc-hex" },
    pwCertNo: { family: "personal", mode: "cbc-hex" },
  };

  // 字段语义 → 两端的对应密钥组
  // 个人端没有单独的 empNo 密钥，人员编号类统一走 AES.psnNo
  const FIELD_KIND_ENVS = {
    token: { unit: "cwToken", personal: "pwToken" },
    empNo: { unit: "cwParams", personal: "pwPsnNo" },
    psnNo: { unit: "cwParams", personal: "pwPsnNo" },
    certNo: { unit: "cwParams", personal: "pwCertNo" },
  };

  /**
   * 从 URL 判断字段级加解密该用哪一端：
   *   请求 URL 含 hsa-pss-pw → personal；含 has-pss-cw → unit
   *   页面地址含 hallPersonal → personal；含 hallUnit → unit
   *   都没有 → null（两套都试，按字段名默认顺序）
   */
  function detectFieldContext(url) {
    const text = String(url || "").toLowerCase();
    if (!text) return null;
    if (text.indexOf("hsa-pss-pw") !== -1) return "personal";
    if (text.indexOf("has-pss-cw") !== -1) return "unit";
    if (text.indexOf("hallpersonal") !== -1) return "personal";
    if (text.indexOf("hallunit") !== -1) return "unit";
    return null;
  }

  // 默认上下文：当前打开页面（SessionStorage / Cookie / LocalStorage 用）
  function currentFieldContextUrl() {
    try {
      return (typeof window !== "undefined" && window.location && window.location.href) || "";
    } catch (e) {
      return "";
    }
  }

  // 密文形态：Hex（CBC）与 Base64（ECB）都可能命中，返回二者集合
  function detectCipherShapes(value) {
    const text = String(value == null ? "" : value).trim();
    const shapes = [];
    if (!text) return shapes;
    // 个人端 CBC：十六进制、整分组（16 字节 = 32 个 hex 字符）
    if (text.length >= 32 && text.length % 32 === 0 && /^[0-9a-fA-F]+$/.test(text)) {
      shapes.push("cbc-hex");
    }
    // 单位端 ECB：标准 Base64
    if (text.length >= 8 && text.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(text)) {
      shapes.push("ecb-base64");
    }
    return shapes;
  }

  // 解密结果合理性校验：错误密钥约有 0.6% 概率恰好通过 PKCS7 校验，
  // 必须再过滤掉乱码，避免「解密成功」显示一串不可读字符。
  function looksLikePlainText(text) {
    if (typeof text !== "string" || !text) return false;
    if (text.indexOf("�") !== -1) return false;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code < 0x20 && code !== 9 && code !== 10 && code !== 13) return false;
      if (code === 0x7f) return false;
    }
    return true;
  }

  // 从配置里取出某组密钥
  function getFieldKeySet(envKey) {
    const c = getDecryptConfig();
    if (envKey === "cwToken") {
      return c.cwTokenAesKey
        ? { kind: "cwToken", key: c.cwTokenAesKey, iv: "", mode: "ecb-base64", label: "tokenAesKey" }
        : null;
    }
    if (envKey === "cwParams") {
      return c.cwParamsAesKey
        ? { kind: "cwParams", key: c.cwParamsAesKey, iv: "", mode: "ecb-base64", label: "paramsAesKey" }
        : null;
    }
    if (envKey === "pwCertNo") {
      return c.pwCertNoPassword && c.pwCertNoSalt
        ? {
            kind: "pwCertNo",
            key: c.pwCertNoPassword,
            iv: c.pwCertNoSalt,
            mode: "cbc-hex",
            label: "AES.certNo",
          }
        : null;
    }
    if (envKey === "pwPsnNo") {
      return c.pwPsnNoPassword && c.pwPsnNoSalt
        ? {
            kind: "pwPsnNo",
            key: c.pwPsnNoPassword,
            iv: c.pwPsnNoSalt,
            mode: "cbc-hex",
            label: "AES.psnNo",
          }
        : null;
    }
    if (envKey === "pwToken") {
      return c.pwTokenPassword && c.pwTokenSalt
        ? {
            kind: "pwToken",
            key: c.pwTokenPassword,
            iv: c.pwTokenSalt,
            mode: "cbc-hex",
            label: "AES.token",
          }
        : null;
    }
    return null;
  }

  /**
   * 按 URL 上下文为某个字段排出候选密钥（去重、按优先级）。
   * context 为 personal / unit / null：
   *   - 指定了上下文：同端同语义密钥优先，另一端的同语义密钥兜底
   *   - 没有上下文：字段名默认那一端优先，另一端兜底
   * 同时按密文形态过滤：Hex 形态不试 ECB 密钥，Base64 形态不试 CBC 密钥。
   */
  function getFieldKeyCandidates(fieldName, value, contextUrl) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return [];
    const ctx = detectFieldContext(contextUrl);
    const shapes = detectCipherShapes(value);
    const kindEnvs = FIELD_KIND_ENVS[rule.kind] || { unit: rule.env, personal: rule.env };
    const defaultFamily = FIELD_ENV_META[rule.env] ? FIELD_ENV_META[rule.env].family : "unit";

    const order = [];
    if (ctx === "personal") order.push(kindEnvs.personal, kindEnvs.unit);
    else if (ctx === "unit") order.push(kindEnvs.unit, kindEnvs.personal);
    else if (defaultFamily === "personal") order.push(kindEnvs.personal, kindEnvs.unit);
    else order.push(kindEnvs.unit, kindEnvs.personal);

    const seen = {};
    const out = [];
    order.forEach((envKey) => {
      if (!envKey || seen[envKey]) return;
      seen[envKey] = true;
      const meta = FIELD_ENV_META[envKey];
      // 形态不匹配的直接跳过，避免无意义的解密尝试
      if (shapes.length && meta && shapes.indexOf(meta.mode) === -1) return;
      const keys = getFieldKeySet(envKey);
      if (keys) out.push(keys);
    });
    return out;
  }

  // 字段名匹配规则（返回 null 表示不处理）
  // 1) 先精确匹配（含下划线/驼峰小写形式）
  // 2) 再按 suffixes 后缀匹配，支持 `service-mall-accesstoken` 这类带前缀的 Cookie 名
  function matchFieldRule(fieldName) {
    if (typeof fieldName !== "string" || !fieldName) return null;
    const lower = fieldName.toLowerCase();
    for (let i = 0; i < FIELD_KEY_RULES.length; i++) {
      if (FIELD_KEY_RULES[i].names.indexOf(lower) !== -1) return FIELD_KEY_RULES[i];
    }
    for (let i = 0; i < FIELD_KEY_RULES.length; i++) {
      const rule = FIELD_KEY_RULES[i];
      const suffixes = rule.suffixes;
      if (!suffixes) continue;
      for (let j = 0; j < suffixes.length; j++) {
        const suffix = suffixes[j];
        // 必须长于后缀（前面得有前缀，如 service-mall-），避免退化成精确匹配
        if (lower.length > suffix.length && lower.slice(-suffix.length) === suffix) {
          // 前缀必须以 - _ . 结尾，避免 xxxaccesstoken 这类粘连词被误判
          const sep = lower.charAt(lower.length - suffix.length - 1);
          if (sep === "-" || sep === "_" || sep === ".") return rule;
        }
      }
    }
    return null;
  }

  // 该字段是否「可能」加密（用于决定是否显示解密按钮）
  // 除字段名外还按密文形态过滤，避免给普通明文误加按钮：
  //   cbc-hex    → 必须是偶数长度纯十六进制（且长度 ≥ 32，即至少 2 个分组）
  //   ecb-base64 → 必须是 4 的倍数的标准 Base64
  // contextUrl：请求 URL（详情页）或页面地址（存储面板），用于决定候选密钥
  function isFieldDecryptable(fieldName, value, contextUrl) {
    if (typeof value !== "string" || value.length < 8) return false;
    const rule = matchFieldRule(fieldName);
    if (!rule) return false;
    const candidates = getFieldKeyCandidates(fieldName, value, contextUrl);
    return candidates.length > 0;
  }

  // 解密单个字段；返回 { ok, plain, error, label, family }
  // 先按 URL 上下文确定优先级，再依次尝试候选密钥；
  // 每次成功解密后校验明文是否可读，避免错误密钥偶发通过 PKCS7 校验。
  function decryptFieldValue(fieldName, value, contextUrl) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return { ok: false, error: "不是已知的敏感字段" };
    const text = String(value == null ? "" : value).trim();
    if (!text) return { ok: false, error: "字段值为空" };

    const candidates = getFieldKeyCandidates(fieldName, text, contextUrl);
    if (!candidates.length) {
      return {
        ok: false,
        error: "未配置该字段的密钥（设置 → 敏感字段加密）",
      };
    }

    let lastError = "";
    for (let i = 0; i < candidates.length; i++) {
      const keys = candidates[i];
      try {
        const plain =
          keys.mode === "ecb-base64"
            ? aesEcbDecryptBase64(text, keys.key)
            : aesCbcDecryptHex(text, keys.key, keys.iv);
        if (!looksLikePlainText(plain)) {
          lastError = "解密结果不是可读文本（密钥不匹配）";
          continue;
        }
        const meta = FIELD_ENV_META[keys.kind] || {};
        return {
          ok: true,
          plain: plain,
          label: keys.label,
          kind: keys.kind,
          family: meta.family || "",
        };
      } catch (e) {
        lastError = e && e.message ? e.message : String(e);
      }
    }
    return {
      ok: false,
      error: "解密失败：" + lastError + "（请确认密钥与站点环境一致）",
    };
  }

  // 加密单个字段（还原用：明文 → 原密文格式）
  // contextUrl 用于在两端密钥中挑出与当前报文一致的那一组
  function encryptFieldValue(fieldName, plainValue, contextUrl) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return { ok: false, error: "不是已知的敏感字段" };
    const candidates = getFieldKeyCandidates(fieldName, "", contextUrl);
    const keys = candidates[0] || null;
    if (!keys) return { ok: false, error: "未配置该字段的密钥" };
    try {
      const cipher =
        keys.mode === "ecb-base64"
          ? aesEcbEncryptBase64(String(plainValue), keys.key)
          : aesCbcEncryptHex(String(plainValue), keys.key, keys.iv);
      return { ok: true, cipher: cipher, label: keys.label };
    } catch (e) {
      return { ok: false, error: "加密失败：" + (e && e.message ? e.message : String(e)) };
    }
  }

  // 该字段当前是不是「已被本工具解密」的明文（用于按钮态判断）
  // 由于无法区分明文与密文，这里改用 DOM 状态记录，不在此函数判断。

  // 递归统计 body 中可解密的敏感字段（用于详情页提示）
  function countDecryptableFields(value, depth, contextUrl) {
    depth = depth || 0;
    if (depth > 14 || value == null) return 0;
    if (typeof value !== "object") return 0;
    let n = 0;
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length && i < 200; i++) {
        n += countDecryptableFields(value[i], depth + 1, contextUrl);
      }
      return n;
    }
    Object.keys(value).forEach((key) => {
      const v = value[key];
      if (isFieldDecryptable(key, v, contextUrl)) n++;
      if (v && typeof v === "object") n += countDecryptableFields(v, depth + 1, contextUrl);
    });
    return n;
  }
