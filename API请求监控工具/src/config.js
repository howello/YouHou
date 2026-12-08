  // ========== 解密配置（四个密钥手动配置，不写死代码） ==========
  // 生产 / 测试两套密钥：按请求 URL 自动选择用哪一套
  const DECRYPT_CONFIG_STORAGE_KEY = "apiMonitorCryptoConfig2";

  const DEFAULT_DECRYPT_CONFIG = {
    // 测试环境（24.x.x.x 网段）
    testPrivateKey: "",
    testPublicKey: "",
    // 生产环境（ybj.shanxi.gov.cn）
    prodPrivateKey: "",
    prodPublicKey: "",
    // 是否自动解密请求/响应体（信封级 RSA+AES-GCM）
    autoDecrypt: true,

    // ---- 字段级敏感字段加密（业务侧 AuthAspect / GCMAESUtils） ----
    // cw（单位端）：AES-128-ECB/PKCS5Padding + Base64，密钥 paramsAesKey
    //   ggfw.jiaMiBiz.needToEncrypt: ACCESSTOKEN,REFRESHTOKEN,EMPID,EMPNO
    //   ggfw.jiaMiBiz.paramsAesKey: 出入参 AES 密钥
    //   ggfw.jiaMiBiz.tokenAesKey : accessToken / refreshToken 专用密钥
    cwParamsAesKey: "",
    cwTokenAesKey: "",
    cwEncFields: "ACCESSTOKEN,REFRESHTOKEN,EMPID,EMPNO",

    // pw（个人端）：AES-128-ECB/PKCS5Padding + Base64（与 cw 同算法，只是密钥不同）
    //   yml 里叫 AES.psnNo.password / AES.token.password，设置页统一显示
    //   paramsAesKey / tokenAesKey，与单位端一致，便于对照填写
    //   注：AES.*.salt 在服务端只注入、从未使用；certNo 只脱敏不加密
    pwParamsAesKey: "",
    pwTokenAesKey: "",

    // 字段解密是否随详情页自动执行（默认关闭，仅手动点按钮）
    autoDecryptFields: false,
  };

  // 旧配置字段 → 新字段。个人端曾用 pwPsnNoPassword / pwTokenPassword，
  // 现在与单位端统一叫 paramsAesKey / tokenAesKey，读取时自动迁移，避免用户重填。
  const LEGACY_FIELD_KEY_MAP = {
    pwPsnNoPassword: "pwParamsAesKey",
    pwTokenPassword: "pwTokenAesKey",
  };

  function getDecryptConfig() {
    try {
      const raw = GM_getValue(DECRYPT_CONFIG_STORAGE_KEY, "");
      if (!raw) return Object.assign({}, DEFAULT_DECRYPT_CONFIG);
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      const merged = Object.assign({}, DEFAULT_DECRYPT_CONFIG, parsed || {});
      // 旧字段有值、新字段为空时，把旧值迁移过来
      Object.keys(LEGACY_FIELD_KEY_MAP).forEach((oldKey) => {
        const newKey = LEGACY_FIELD_KEY_MAP[oldKey];
        const oldVal = parsed && parsed[oldKey];
        if (!merged[newKey] && typeof oldVal === "string" && oldVal) {
          merged[newKey] = oldVal;
        }
      });
      return merged;
    } catch (e) {
      return Object.assign({}, DEFAULT_DECRYPT_CONFIG);
    }
  }

  // 配置版本号：每次保存 +1。详情页的解密结果缓存用它判断“密钥/开关是否变了”，
  // 避免用户改完配置后仍看到旧缓存里的解密失败。
  let decryptConfigVersion = 0;

  function saveDecryptConfig(cfg) {
    const next = Object.assign({}, DEFAULT_DECRYPT_CONFIG, cfg || {});
    GM_setValue(DECRYPT_CONFIG_STORAGE_KEY, JSON.stringify(next));
    applyDecryptConfig(next);
    decryptConfigVersion += 1;
    return next;
  }

  // 已解析密钥缓存：env -> { privPem, priv, pubPem, pubDer, privError, pubError }
  const cryptoState = {
    envs: {
      test: { privPem: "", priv: null, pubPem: "", pubDer: null, privError: "", pubError: "" },
      prod: { privPem: "", priv: null, pubPem: "", pubDer: null, privError: "", pubError: "" },
    },
  };

  function getEnvState(env) {
    return cryptoState.envs[env === "prod" ? "prod" : "test"];
  }

  // 解析公钥 PEM → SPKI DER（用于配对校验）
  function parsePublicKeyPem(pemText) {
    const pem = String(pemText || "").trim();
    if (/BEGIN RSA PUBLIC KEY/.test(pem)) {
      throw new Error("请使用 X.509 公钥（BEGIN PUBLIC KEY），不是 PKCS#1 的 RSA PUBLIC KEY");
    }
    if (!/BEGIN PUBLIC KEY/.test(pem)) {
      throw new Error("公钥格式不正确，应为 PEM（BEGIN PUBLIC KEY）");
    }
    const body = pem
      .replace(/-----BEGIN [^-]+-----/g, "")
      .replace(/-----END [^-]+-----/g, "")
      .replace(/\s+/g, "");
    const der = base64ToBytes(body);
    const root = derReadNode(der, 0);
    if (root.tag !== 0x30) throw new Error("公钥 DER 结构异常");
    const kids = derChildren(der, root);
    // SubjectPublicKeyInfo ::= SEQUENCE { algorithm, subjectPublicKey BIT STRING }
    if (kids.length < 2) throw new Error("公钥 DER 结构异常");
    return { der: der, bits: (der.length - 38) * 8 };
  }

  // 由私钥模数推导指纹，与公钥指纹比对（判断是否配对）
  function getPrivateKeyFingerprint(privKey) {
    // 模数 n 就是公钥 (n, e=65537) 的核心，用 n 的 SHA-256 作为指纹
    return bytesToHex(sha256Bytes(bigIntToFixedBytes(privKey.n, privKey.k)));
  }

  function getPublicKeyFingerprint(pubParsed) {
    return bytesToHex(sha256Bytes(pubParsed.der));
  }

  // 应用配置：解析两套私钥/公钥并缓存
  function applyDecryptConfig(cfg) {
    const c = cfg || getDecryptConfig();
    [
      { env: "test", priv: c.testPrivateKey, pub: c.testPublicKey },
      { env: "prod", priv: c.prodPrivateKey, pub: c.prodPublicKey },
    ].forEach((item) => {
      const st = getEnvState(item.env);
      const privPem = String(item.priv || "").trim();
      const pubPem = String(item.pub || "").trim();

      if (privPem !== st.privPem) {
        st.privPem = privPem;
        st.priv = null;
        st.privError = "";
        if (privPem) {
          try {
            st.priv = parseRsaPrivateKey(privPem);
          } catch (e) {
            st.privError = e && e.message ? e.message : String(e);
            console.warn("[API监控] " + item.env + " 私钥解析失败：", st.privError);
          }
        }
      }

      if (pubPem !== st.pubPem) {
        st.pubPem = pubPem;
        st.pubDer = null;
        st.pubError = "";
        if (pubPem) {
          try {
            st.pubDer = parsePublicKeyPem(pubPem);
          } catch (e) {
            st.pubError = e && e.message ? e.message : String(e);
            console.warn("[API监控] " + item.env + " 公钥解析失败：", st.pubError);
          }
        }
      }
    });
  }

  // 按 URL 推测「应该优先用哪一组」，仅作为尝试顺序的提示，不作为唯一依据。
  // 现实中测试站也可能部署生产密钥，因此解密失败会自动回退到另一组。
  function guessEnvByUrl(url) {
    let host = "";
    try {
      host = new URL(String(url), window.location.href).hostname.toLowerCase();
    } catch (e) {
      host = "";
    }
    if (!host) host = String(window.location.hostname || "").toLowerCase();
    if (host.indexOf("ybj.shanxi.gov.cn") !== -1) return "prod";
    if (/^24\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return "test";
    return "test";
  }

  // 已配置且解析成功的私钥列表（按猜测环境优先排序，忽略「自动解密」开关）
  // 返回 [{ env, label, key }]
  function listConfiguredSigners(preferredEnv) {
    const cfg = getDecryptConfig();
    if (!cryptoState.envs.test.priv && !cryptoState.envs.prod.priv) {
      if (cfg.testPrivateKey || cfg.prodPrivateKey) applyDecryptConfig(cfg);
    }
    const order = preferredEnv === "prod" ? ["prod", "test"] : ["test", "prod"];
    const out = [];
    order.forEach((env) => {
      const st = cryptoState.envs[env];
      if (st && st.priv) {
        out.push({ env: env, label: env === "prod" ? "生产密钥" : "测试密钥", key: st.priv });
      }
    });
    return out;
  }

  // 「自动解密」开关（与「是否配置了私钥」分开判断，避免提示误导）
  function isAutoDecryptEnabled() {
    return getDecryptConfig().autoDecrypt !== false;
  }

  // 详情页自动解密用：受「自动解密」开关约束
  function listAvailableSigners(preferredEnv) {
    if (!isAutoDecryptEnabled()) return [];
    return listConfiguredSigners(preferredEnv);
  }

  // 是否至少有一把可用私钥（与自动解密开关无关：
  // 开关关闭时私钥仍然存在，只是详情页不自动解密）
  function canDecryptForUrl(url) {
    return listConfiguredSigners(guessEnvByUrl(url)).length > 0;
  }

  // 兼容旧调用
  function canDecrypt() {
    return canDecryptForUrl(window.location.href);
  }

  // 当前页面「优先」使用哪组（仅用于展示与尝试顺序）
  function currentCryptoEnv() {
    return guessEnvByUrl(window.location.href);
  }

  // 已配置私钥的诊断信息（用于错误提示）
  function describeSigners(preferredEnv) {
    const cfg = getDecryptConfig();
    const parts = [];
    ["test", "prod"].forEach((env) => {
      const st = cryptoState.envs[env];
      const label = env === "prod" ? "生产" : "测试";
      const hasPem = !!(env === "prod" ? cfg.prodPrivateKey : cfg.testPrivateKey);
      if (!hasPem) parts.push(label + "：未配置");
      else if (st.privError) parts.push(label + "：格式错误");
      else if (st.priv) parts.push(label + "：" + st.priv.bits + " bit 可用");
      else parts.push(label + "：未知");
    });
    return parts.join("，");
  }


  function parseBodyObject(body) {
    if (body == null) return null;
    if (typeof body === "object") return body;
    if (typeof body === "string") {
      try {
        return JSON.parse(body);
      } catch (e) {
        return null;
      }
    }
    return null;
  }
