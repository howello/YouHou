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
  const FIELD_KEY_RULES = [
    // cw 风格字段（Base64/ECB）
    {
      names: ["accesstoken", "service-mall-accesstoken"],
      suffixes: ["accesstoken"],
      env: "cwToken",
      mode: "ecb-base64",
      label: "ACCESS TOKEN",
    },
    {
      names: ["refreshtoken", "service-mall-refreshtoken"],
      suffixes: ["refreshtoken"],
      env: "cwToken",
      mode: "ecb-base64",
      label: "REFRESH TOKEN",
    },
    { names: ["empid"], suffixes: ["empid"], env: "cwParams", mode: "ecb-base64", label: "EMPID" },
    { names: ["empno"], suffixes: ["empno"], env: "cwParams", mode: "ecb-base64", label: "EMPNO" },
    // pw 风格字段（Hex/CBC）
    { names: ["certno", "cert_no", "certnumber"], suffixes: ["certno"], env: "pwCertNo", mode: "cbc-hex", label: "证件号码" },
    { names: ["psnno", "psn_no", "psnnumber"], suffixes: ["psnno"], env: "pwPsnNo", mode: "cbc-hex", label: "人员编号" },
    // pw 的 AES.token：字段名就叫 token（且必须是 Hex 形态才可解，见 isFieldDecryptable）
    // 不做后缀匹配，避免把 xxxToken 之类的其它令牌误当成 pw token。
    { names: ["token"], env: "pwToken", mode: "cbc-hex", label: "token" },
  ];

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
  function isFieldDecryptable(fieldName, value) {
    if (typeof value !== "string" || value.length < 8) return false;
    const rule = matchFieldRule(fieldName);
    if (!rule) return false;
    if (!getFieldKeySet(rule.env)) return false;
    const text = value.trim();
    if (rule.mode === "cbc-hex") {
      return text.length >= 32 && text.length % 32 === 0 && /^[0-9a-fA-F]+$/.test(text);
    }
    return text.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(text);
  }

  // 解密单个字段；返回 { ok, plain, error, label }
  function decryptFieldValue(fieldName, value) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return { ok: false, error: "不是已知的敏感字段" };
    const keys = getFieldKeySet(rule.env);
    if (!keys) {
      return {
        ok: false,
        error:
          "未配置该字段的密钥（设置 → 敏感字段加密）",
      };
    }
    const text = String(value == null ? "" : value).trim();
    if (!text) return { ok: false, error: "字段值为空" };
    try {
      const plain =
        keys.mode === "ecb-base64"
          ? aesEcbDecryptBase64(text, keys.key)
          : aesCbcDecryptHex(text, keys.key, keys.iv);
      return { ok: true, plain: plain, label: keys.label, kind: keys.kind };
    } catch (e) {
      return {
        ok: false,
        error:
          "解密失败：" +
          (e && e.message ? e.message : String(e)) +
          "（请确认密钥与站点环境一致）",
      };
    }
  }

  // 加密单个字段（还原用：明文 → 原密文格式）
  function encryptFieldValue(fieldName, plainValue) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return { ok: false, error: "不是已知的敏感字段" };
    const keys = getFieldKeySet(rule.env);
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
  function countDecryptableFields(value, depth) {
    depth = depth || 0;
    if (depth > 14 || value == null) return 0;
    if (typeof value !== "object") return 0;
    let n = 0;
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length && i < 200; i++) {
        n += countDecryptableFields(value[i], depth + 1);
      }
      return n;
    }
    Object.keys(value).forEach((key) => {
      const v = value[key];
      if (isFieldDecryptable(key, v)) n++;
      if (v && typeof v === "object") n += countDecryptableFields(v, depth + 1);
    });
    return n;
  }
