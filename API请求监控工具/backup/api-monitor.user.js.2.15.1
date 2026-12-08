// ==UserScript==
// @name         API请求监控工具
// @namespace    http://howe.com
// @version      2.15.1
// @author       howe
// @description  监控网页API请求并在新窗口中显示详细信息
// @include      *://24.*
// @include      *://ybj.shanxi.gov.cn/ybfw/*
// @grant        GM_registerMenuCommand
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @run-at       document-start
// @noframes
// @icon         https://ybj.shanxi.gov.cn/ybfw/hallEnter/favicon.ico
// @license      GPL-3.0-only
// @downloadURL  https://gh-proxy.org/https://raw.githubusercontent.com/howello/YouHou/master/API%E8%AF%B7%E6%B1%82%E7%9B%91%E6%8E%A7%E5%B7%A5%E5%85%B7/api-monitor.user.js
// @updateURL    https://gh-proxy.org/https://raw.githubusercontent.com/howello/YouHou/master/API%E8%AF%B7%E6%B1%82%E7%9B%91%E6%8E%A7%E5%B7%A5%E5%85%B7/api-monitor.meta.js
// ==/UserScript==

(function () {
  "use strict";

  // ========== constants.js ==========
  // API请求历史记录
  let requestHistory = [];
  // 历史记录最大保存数量
  const MAX_HISTORY_SIZE = 100;
  // 列表展示上限：与历史容量一致，避免“存了 100 条却只能看前 50 条”
  const REQUEST_LIST_VIEW_MAX = MAX_HISTORY_SIZE;
  const CONSOLE_VIEW_MAX = 300;
  const CONSOLE_MEM_MAX = 800;
  // 历史落盘 debounce 与大 body 截断（仅磁盘；内存保留完整 body）
  const HISTORY_PERSIST_DEBOUNCE_MS = 800;
  const BODY_PERSIST_MAX_CHARS = 51200;
  // 单次落盘总预算：100 条 × 50KB 时最坏可达 10MB，会周期性阻塞主线程。
  // 超出预算的条目按「请求+响应合计」继续截断。
  const HISTORY_PERSIST_TOTAL_MAX_CHARS = 2 * 1024 * 1024;
  // Base64 DFS 扫描上限
  const BASE64_MAX_DEPTH = 8;
  const BASE64_MAX_FIELDS = 200;
  const BASE64_MIN_LEN = 100;
  // 加密字段关键字（encData / encKey）：命中即视为密文，不参与 Base64 文件识别
  const ENC_FIELD_KEYWORDS = ["encdata", "enckey"];
  // JSON 树渲染上限（避免超大对象阻塞 UI）
  const JSON_VIEW_MAX_NODES = 3000;
  const JSON_VIEW_MAX_ARRAY_ITEMS = 200;
  const JSON_VIEW_COLLAPSE_DEPTH = 2;
  const JSON_INLINE_STRING_MAX = 400;
  // 响应体采集上限（超出后截断并标注，避免历史体积膨胀）
  const RESPONSE_BODY_MAX_CHARS = 500000;
  let historyPersistTimer = null;
  // 是否开始监控
  let isMonitoring = false;
  // 原始fetch和XMLHttpRequest方法
  let originalFetch = window.fetch;
  let originalXHROpen = XMLHttpRequest.prototype.open;
  let originalXHRSend = XMLHttpRequest.prototype.send;
  // 详情抽屉渲染状态（detail.js 使用；ui/base.js 关闭抽屉时需要清空）
  let detailViewState = null;
  // 控制台日志历史
  let consoleLogs = [];
  // 控制台日志批量渲染缓冲（避免每条日志一次 setTimeout / 一次全量过滤）
  let pendingConsoleLogs = [];
  let consoleFlushScheduled = false;
  const CONSOLE_FLUSH_DELAY_MS = 50;
  // 控制台日志短窗口去重（type+content，约 50ms）
  let lastConsoleDedupKey = "";
  let lastConsoleDedupAt = 0;
  const CONSOLE_DEDUP_MS = 50;
  // 原始console方法：按实际存在的方法动态收录，避免拦截 console.trace 等
  // 未收录方法时调用 undefined.apply 抛错，也避免 `if (originalConsole.x)` 永远为假。
  const CONSOLE_INTERCEPT_METHODS = [
    "log", "error", "warn", "info", "debug", "trace",
    "table", "time", "timeEnd", "timeLog", "count", "countReset",
    "group", "groupCollapsed", "groupEnd", "clear", "assert",
    "dir", "dirxml", "profile", "profileEnd", "timeStamp",
  ];
  const originalConsole = {};
  CONSOLE_INTERCEPT_METHODS.forEach((method) => {
    if (typeof console[method] === "function") {
      originalConsole[method] = console[method];
    }
  });
  // 监控URL关键字列表
  let monitorKeywords = [];

  // ========== crypto.js ==========
  // ========== 纯 JS 密码学实现（RSA-2048 OAEP-SHA256 + AES-256-GCM） ==========
  // 说明：测试环境站点是 http，WebCrypto 的 crypto.subtle 不可用，
  // 因此这里用纯 JS 实现，保证在任意页面上下文（含 http）都能工作。
  // 协议对齐见 docs/接口加解密说明与工具开发指导.md：
  //   请求信封 {version, timestamp, encKey, nonce, encData}
  //   响应内层 {code, type, message, nonce, encData}
  //   encKey  = Base64( RSA-OAEP-SHA256(32 字节会话密钥) )
  //   nonce   = Base64(12 字节 IV)
  //   encData = Base64( AES-256-GCM(明文) ‖ 16 字节 tag )
  //   AAD     = "2.0|<timestamp>|REQ" 或 "2.0|<请求timestamp>|RES"

  const CRYPTO_DEFAULT_VERSION = "2.0";

  // ---- SHA-256 ----
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function sha256Bytes(dataBytes) {
    const H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ]);
    const len = dataBytes.length;
    const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
    padded.set(dataBytes);
    padded[len] = 0x80;
    const dv = new DataView(padded.buffer);
    const bitLen = len * 8;
    dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
    dv.setUint32(padded.length - 4, bitLen >>> 0);

    const w = new Uint32Array(64);
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15];
        const b = w[i - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const odv = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
    return out;
  }

  // ---- AES（仅解密侧需要：密钥扩展 + 单块加密，用于 GCM 的 CTR 与 H） ----
  const AES_SBOX = new Uint8Array([
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16,
  ]);

  // AES 逆 S 盒（解密用）
  const AES_INV_SBOX = (function () {
    const t = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      t[AES_SBOX[i]] = i;
    }
    return t;
  })();

  function gfMul(a, b) {
    let p = 0;
    let x = a;
    let y = b;
    for (let i = 0; i < 8; i++) {
      if (y & 1) p ^= x;
      const hi = x & 0x80;
      x = (x << 1) & 0xff;
      if (hi) x ^= 0x1b;
      y >>>= 1;
    }
    return p;
  }

  function aesExpandKey256(keyBytes) {
    const Nk = 8;
    const Nr = 14;
    const w = new Uint8Array(16 * (Nr + 1));
    w.set(keyBytes.subarray(0, 32));
    let rcon = 1;
    for (let i = Nk; i < 4 * (Nr + 1); i++) {
      let t0 = w[(i - 1) * 4];
      let t1 = w[(i - 1) * 4 + 1];
      let t2 = w[(i - 1) * 4 + 2];
      let t3 = w[(i - 1) * 4 + 3];
      if (i % Nk === 0) {
        const tmp = t0;
        t0 = AES_SBOX[t1] ^ rcon;
        t1 = AES_SBOX[t2];
        t2 = AES_SBOX[t3];
        t3 = AES_SBOX[tmp];
        rcon = ((rcon << 1) ^ (rcon & 0x80 ? 0x1b : 0)) & 0xff;
      } else if (i % Nk === 4) {
        t0 = AES_SBOX[t0];
        t1 = AES_SBOX[t1];
        t2 = AES_SBOX[t2];
        t3 = AES_SBOX[t3];
      }
      w[i * 4] = w[(i - Nk) * 4] ^ t0;
      w[i * 4 + 1] = w[(i - Nk) * 4 + 1] ^ t1;
      w[i * 4 + 2] = w[(i - Nk) * 4 + 2] ^ t2;
      w[i * 4 + 3] = w[(i - Nk) * 4 + 3] ^ t3;
    }
    return { w, Nr };
  }

  function aesEncryptBlock(block, ks) {
    const st = new Uint8Array(block);
    const { w, Nr } = ks;
    for (let i = 0; i < 16; i++) st[i] ^= w[i];
    for (let round = 1; round <= Nr; round++) {
      for (let i = 0; i < 16; i++) st[i] = AES_SBOX[st[i]];
      const t = new Uint8Array(st);
      // ShiftRows（状态按列存储：st[c*4+r]）
      st[0] = t[0]; st[1] = t[5]; st[2] = t[10]; st[3] = t[15];
      st[4] = t[4]; st[5] = t[9]; st[6] = t[14]; st[7] = t[3];
      st[8] = t[8]; st[9] = t[13]; st[10] = t[2]; st[11] = t[7];
      st[12] = t[12]; st[13] = t[1]; st[14] = t[6]; st[15] = t[11];
      if (round !== Nr) {
        for (let c = 0; c < 4; c++) {
          const a0 = st[c * 4];
          const a1 = st[c * 4 + 1];
          const a2 = st[c * 4 + 2];
          const a3 = st[c * 4 + 3];
          st[c * 4] = gfMul(a0, 2) ^ gfMul(a1, 3) ^ a2 ^ a3;
          st[c * 4 + 1] = a0 ^ gfMul(a1, 2) ^ gfMul(a2, 3) ^ a3;
          st[c * 4 + 2] = a0 ^ a1 ^ gfMul(a2, 2) ^ gfMul(a3, 3);
          st[c * 4 + 3] = gfMul(a0, 3) ^ a1 ^ a2 ^ gfMul(a3, 2);
        }
      }
      for (let i = 0; i < 16; i++) st[i] ^= w[round * 16 + i];
    }
    return st;
  }

  // ---- GCM ----
  function gcmGfMul128(X, Y) {
    const Z = new Uint8Array(16);
    const V = new Uint8Array(Y);
    for (let i = 0; i < 128; i++) {
      if ((X[i >> 3] >> (7 - (i & 7))) & 1) {
        for (let j = 0; j < 16; j++) Z[j] ^= V[j];
      }
      const lsb = V[15] & 1;
      for (let j = 15; j > 0; j--) {
        V[j] = ((V[j] >> 1) | ((V[j - 1] & 1) << 7)) & 0xff;
      }
      V[0] = (V[0] >> 1) & 0xff;
      if (lsb) V[0] ^= 0xe1;
    }
    return Z;
  }

  function gcmGhash(H, aadBytes, ctBytes) {
    let X = new Uint8Array(16);
    const feed = (bytes) => {
      for (let off = 0; off < bytes.length; off += 16) {
        const blk = new Uint8Array(16);
        blk.set(bytes.subarray(off, Math.min(off + 16, bytes.length)));
        for (let i = 0; i < 16; i++) X[i] ^= blk[i];
        X = gcmGfMul128(X, H);
      }
    };
    feed(aadBytes);
    feed(ctBytes);
    // GCM 规范：长度块记录的是 **比特** 数（左 64 位 AAD，右 64 位密文）
    const lenBlock = new Uint8Array(16);
    const dv = new DataView(lenBlock.buffer);
    const aadBitsHi = Math.floor((aadBytes.length * 8) / 0x100000000);
    const aadBitsLo = (aadBytes.length * 8) >>> 0;
    const ctBitsHi = Math.floor((ctBytes.length * 8) / 0x100000000);
    const ctBitsLo = (ctBytes.length * 8) >>> 0;
    dv.setUint32(0, aadBitsHi);
    dv.setUint32(4, aadBitsLo);
    dv.setUint32(8, ctBitsHi);
    dv.setUint32(12, ctBitsLo);
    for (let i = 0; i < 16; i++) X[i] ^= lenBlock[i];
    return gcmGfMul128(X, H);
  }

  function gcmInc32(block) {
    const out = new Uint8Array(block);
    let c = 1;
    for (let i = 15; i >= 12; i--) {
      const v = out[i] + c;
      out[i] = v & 0xff;
      c = v >> 8;
    }
    return out;
  }

  // AES-256-GCM 解密；sealed = 密文 ‖ tag
  function aesGcmDecryptBytes(keyBytes, nonceBytes, aadBytes, sealedBytes) {
    if (keyBytes.length !== 32) throw new Error("AES 密钥必须 32 字节");
    if (nonceBytes.length !== 12) throw new Error("nonce 必须 12 字节，实际 " + nonceBytes.length);
    if (sealedBytes.length < 16) throw new Error("密文长度不足，缺少 GCM tag");
    const ks = aesExpandKey256(keyBytes);
    const H = aesEncryptBlock(new Uint8Array(16), ks);
    const ct = sealedBytes.subarray(0, sealedBytes.length - 16);
    const tag = sealedBytes.subarray(sealedBytes.length - 16);

    const J0 = new Uint8Array(16);
    J0.set(nonceBytes);
    J0[15] = 1;

    const S = gcmGhash(H, aadBytes, ct);
    const ej0 = aesEncryptBlock(J0, ks);
    let diff = 0;
    for (let i = 0; i < 16; i++) diff |= (S[i] ^ ej0[i]) ^ tag[i];
    if (diff !== 0) {
      throw new Error("AES-GCM 完整性校验失败（密钥、AAD 或密文不匹配）");
    }

    const out = new Uint8Array(ct.length);
    let counter = gcmInc32(J0);
    for (let off = 0; off < ct.length; off += 16) {
      const stream = aesEncryptBlock(counter, ks);
      const n = Math.min(16, ct.length - off);
      for (let i = 0; i < n; i++) out[off + i] = ct[off + i] ^ stream[i];
      counter = gcmInc32(counter);
    }
    return out;
  }

  // ========== AES-128 / ECB / CBC（Hutool SymmetricCrypto 等价实现） ==========
  // 业务侧字段级加密使用 Hutool：
  //   new SymmetricCrypto(SymmetricAlgorithm.AES, key.getBytes())
  //   → AES/ECB/PKCS5Padding，key 为 UTF-8 字节（16 字节即 AES-128），输出 Base64
  //   new AES("CBC", "PKCS7Padding", key.getBytes(), iv.getBytes())
  //   → AES/CBC/PKCS7Padding，输出 Hex

  // 通用 AES 块加密：支持 128/192/256 位密钥
  function aesExpandKey(keyBytes) {
    if (keyBytes.length === 32) return aesExpandKey256(keyBytes);
    const Nk = keyBytes.length / 4;
    if (keyBytes.length !== 16 && keyBytes.length !== 24) {
      throw new Error("AES 密钥长度必须为 16 / 24 / 32 字节，实际 " + keyBytes.length);
    }
    const Nr = Nk + 6;
    const w = new Uint8Array(16 * (Nr + 1));
    w.set(keyBytes);
    let rcon = 1;
    for (let i = Nk; i < 4 * (Nr + 1); i++) {
      let t0 = w[(i - 1) * 4];
      let t1 = w[(i - 1) * 4 + 1];
      let t2 = w[(i - 1) * 4 + 2];
      let t3 = w[(i - 1) * 4 + 3];
      if (i % Nk === 0) {
        const tmp = t0;
        t0 = AES_SBOX[t1] ^ rcon;
        t1 = AES_SBOX[t2];
        t2 = AES_SBOX[t3];
        t3 = AES_SBOX[tmp];
        rcon = ((rcon << 1) ^ (rcon & 0x80 ? 0x1b : 0)) & 0xff;
      } else if (Nk > 6 && i % Nk === 4) {
        t0 = AES_SBOX[t0];
        t1 = AES_SBOX[t1];
        t2 = AES_SBOX[t2];
        t3 = AES_SBOX[t3];
      }
      w[i * 4] = w[(i - Nk) * 4] ^ t0;
      w[i * 4 + 1] = w[(i - Nk) * 4 + 1] ^ t1;
      w[i * 4 + 2] = w[(i - Nk) * 4 + 2] ^ t2;
      w[i * 4 + 3] = w[(i - Nk) * 4 + 3] ^ t3;
    }
    return { w, Nr };
  }

  function aesDecryptBlock(block, ks) {
    const st = new Uint8Array(block);
    const { w, Nr } = ks;
    for (let i = 0; i < 16; i++) st[i] ^= w[Nr * 16 + i];
    for (let round = Nr - 1; round >= 0; round--) {
      // InvShiftRows
      const t = new Uint8Array(st);
      st[0] = t[0]; st[1] = t[13]; st[2] = t[10]; st[3] = t[7];
      st[4] = t[4]; st[5] = t[1]; st[6] = t[14]; st[7] = t[11];
      st[8] = t[8]; st[9] = t[5]; st[10] = t[2]; st[11] = t[15];
      st[12] = t[12]; st[13] = t[9]; st[14] = t[6]; st[15] = t[3];
      // InvSubBytes
      for (let i = 0; i < 16; i++) st[i] = AES_INV_SBOX[st[i]];
      // AddRoundKey
      for (let i = 0; i < 16; i++) st[i] ^= w[round * 16 + i];
      if (round !== 0) {
        // InvMixColumns
        for (let c = 0; c < 4; c++) {
          const a0 = st[c * 4];
          const a1 = st[c * 4 + 1];
          const a2 = st[c * 4 + 2];
          const a3 = st[c * 4 + 3];
          st[c * 4] = gfMul(a0, 14) ^ gfMul(a1, 11) ^ gfMul(a2, 13) ^ gfMul(a3, 9);
          st[c * 4 + 1] = gfMul(a0, 9) ^ gfMul(a1, 14) ^ gfMul(a2, 11) ^ gfMul(a3, 13);
          st[c * 4 + 2] = gfMul(a0, 13) ^ gfMul(a1, 9) ^ gfMul(a2, 14) ^ gfMul(a3, 11);
          st[c * 4 + 3] = gfMul(a0, 11) ^ gfMul(a1, 13) ^ gfMul(a2, 9) ^ gfMul(a3, 14);
        }
      }
    }
    return st;
  }

  // PKCS7 填充 / 去填充
  function pkcs7Pad(bytes, blockSize) {
    blockSize = blockSize || 16;
    const pad = blockSize - (bytes.length % blockSize);
    const out = new Uint8Array(bytes.length + pad);
    out.set(bytes);
    out.fill(pad, bytes.length);
    return out;
  }

  function pkcs7Unpad(bytes, blockSize) {
    blockSize = blockSize || 16;
    if (!bytes.length || bytes.length % blockSize !== 0) {
      throw new Error("密文长度不是分组大小的整数倍");
    }
    const pad = bytes[bytes.length - 1];
    if (pad < 1 || pad > blockSize) throw new Error("PKCS7 填充无效（可能是密钥错误）");
    for (let i = bytes.length - pad; i < bytes.length; i++) {
      if (bytes[i] !== pad) throw new Error("PKCS7 填充无效（可能是密钥错误）");
    }
    return bytes.subarray(0, bytes.length - pad);
  }

  // AES-ECB（无 IV），mode: "encrypt" | "decrypt"
  function aesEcbProcess(keyBytes, dataBytes, mode) {
    const ks = aesExpandKey(keyBytes);
    if (mode === "decrypt") {
      if (dataBytes.length % 16 !== 0) throw new Error("ECB 密文长度必须为 16 的倍数");
      const out = new Uint8Array(dataBytes.length);
      for (let off = 0; off < dataBytes.length; off += 16) {
        out.set(aesDecryptBlock(dataBytes.subarray(off, off + 16), ks), off);
      }
      return pkcs7Unpad(out);
    }
    const padded = pkcs7Pad(dataBytes);
    const out = new Uint8Array(padded.length);
    for (let off = 0; off < padded.length; off += 16) {
      out.set(aesEncryptBlock(padded.subarray(off, off + 16), ks), off);
    }
    return out;
  }

  // AES-CBC，iv 必须 16 字节
  function aesCbcProcess(keyBytes, ivBytes, dataBytes, mode) {
    if (ivBytes.length !== 16) throw new Error("CBC 的 IV 必须 16 字节，实际 " + ivBytes.length);
    const ks = aesExpandKey(keyBytes);
    if (mode === "decrypt") {
      if (dataBytes.length % 16 !== 0) throw new Error("CBC 密文长度必须为 16 的倍数");
      const out = new Uint8Array(dataBytes.length);
      let prev = ivBytes;
      for (let off = 0; off < dataBytes.length; off += 16) {
        const blk = aesDecryptBlock(dataBytes.subarray(off, off + 16), ks);
        for (let i = 0; i < 16; i++) out[off + i] = blk[i] ^ prev[i];
        prev = dataBytes.subarray(off, off + 16);
      }
      return pkcs7Unpad(out);
    }
    const padded = pkcs7Pad(dataBytes);
    const out = new Uint8Array(padded.length);
    let prev = ivBytes;
    for (let off = 0; off < padded.length; off += 16) {
      const blk = new Uint8Array(16);
      for (let i = 0; i < 16; i++) blk[i] = padded[off + i] ^ prev[i];
      const enc = aesEncryptBlock(blk, ks);
      out.set(enc, off);
      prev = enc;
    }
    return out;
  }

  // 字段级加解密：AES-ECB（Hutool SymmetricCrypto 默认，Base64 输出）
  function aesEcbEncryptBase64(plainText, keyText) {
    const keyBytes = bytesFromUtf8(keyText);
    const out = aesEcbProcess(keyBytes, bytesFromUtf8(plainText), "encrypt");
    return bytesToBase64(out);
  }

  function aesEcbDecryptBase64(cipherText, keyText) {
    const keyBytes = bytesFromUtf8(keyText);
    // Hutool 先尝试按 Base64 解，失败再按 Hex 解
    let data;
    try {
      data = base64ToBytes(String(cipherText || "").trim());
    } catch (e) {
      data = hexToBytes(String(cipherText || "").trim());
    }
    return bytesToUtf8(aesEcbProcess(keyBytes, data, "decrypt"));
  }

  // 字段级加解密：AES-CBC（Hutool new AES("CBC","PKCS7Padding",key,iv)，Hex 输出）
  function aesCbcEncryptHex(plainText, keyText, ivText) {
    const out = aesCbcProcess(
      bytesFromUtf8(keyText),
      bytesFromUtf8(ivText),
      bytesFromUtf8(plainText),
      "encrypt"
    );
    return bytesToHex(out);
  }

  function aesCbcDecryptHex(cipherText, keyText, ivText) {
    return bytesToUtf8(
      aesCbcProcess(
        bytesFromUtf8(keyText),
        bytesFromUtf8(ivText),
        hexToBytes(String(cipherText || "").trim()),
        "decrypt"
      )
    );
  }

  // ---- DER（PKCS#8 / PKCS#1 私钥解析） ----
  function derReadNode(bytes, pos) {
    const tag = bytes[pos];
    let len = bytes[pos + 1];
    let p = pos + 2;
    if (len & 0x80) {
      const n = len & 0x7f;
      len = 0;
      for (let i = 0; i < n; i++) len = len * 256 + bytes[p++];
    }
    return { tag, len, start: p, end: p + len, next: p + len };
  }

  function derChildren(bytes, node) {
    const out = [];
    let p = node.start;
    while (p < node.end) {
      const child = derReadNode(bytes, p);
      out.push(child);
      p = child.next;
    }
    return out;
  }

  function bytesToBigInt(bytes) {
    // 必须带 0x 前缀：BigInt("000ee1") 会按十进制解析，遇到 a-f 直接抛错
    let hex = "0x0";
    for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, "0");
    return BigInt(hex);
  }

  function bigIntToFixedBytes(n, len) {
    let hex = n.toString(16);
    if (hex.length % 2) hex = "0" + hex;
    const raw = new Uint8Array(hex.length / 2);
    for (let i = 0; i < raw.length; i++) raw[i] = parseInt(hex.substr(i * 2, 2), 16);
    const out = new Uint8Array(len);
    const copyLen = Math.min(raw.length, len);
    out.set(raw.subarray(raw.length - copyLen), len - copyLen);
    return out;
  }

  // RSA 私钥：支持 PKCS#8（BEGIN PRIVATE KEY）与 PKCS#1（BEGIN RSA PRIVATE KEY）
  function parseRsaPrivateKey(pemText) {
    const pem = String(pemText || "").trim();
    if (!pem) throw new Error("私钥为空");
    const isPkcs1 = /BEGIN RSA PRIVATE KEY/.test(pem);
    if (!/BEGIN [A-Z ]*PRIVATE KEY/.test(pem)) {
      throw new Error("私钥格式不正确，应为 PEM（BEGIN ... PRIVATE KEY）");
    }
    const body = pem
      .replace(/-----BEGIN [^-]+-----/g, "")
      .replace(/-----END [^-]+-----/g, "")
      .replace(/\s+/g, "");
    const der = base64ToBytes(body);
    const root = derReadNode(der, 0);
    let rsaNode = root;
    if (!isPkcs1) {
      const kids = derChildren(der, root);
      const octet = kids.find((c) => c.tag === 0x04);
      if (!octet) throw new Error("PKCS#8 结构异常：未找到私钥数据段");
      rsaNode = derReadNode(der, octet.start);
    }
    const parts = derChildren(der, rsaNode);
    // RSAPrivateKey ::= SEQUENCE { version, n, e, d, p, q, dp, dq, qinv }
    if (parts.length < 4) throw new Error("RSA 私钥结构异常");
    const n = bytesToBigInt(der.subarray(parts[1].start, parts[1].end));
    const d = bytesToBigInt(der.subarray(parts[3].start, parts[3].end));
    if (n <= 0n || d <= 0n) throw new Error("RSA 私钥数值无效");
    const k = Math.ceil(n.toString(16).length / 2);
    if (k < 128) throw new Error("RSA 密钥长度过短（" + k * 8 + " bit）");
    return { n, d, k, bits: k * 8 };
  }

  // ---- RSA-OAEP(SHA-256) ----
  function bigIntModPow(base, exp, mod) {
    let result = 1n;
    let b = base % mod;
    let e = exp;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % mod;
      b = (b * b) % mod;
      e >>= 1n;
    }
    return result;
  }

  function mgf1Sha256(seed, len) {
    const out = new Uint8Array(len);
    let counter = 0;
    let off = 0;
    while (off < len) {
      const input = new Uint8Array(seed.length + 4);
      input.set(seed);
      input[seed.length] = (counter >>> 24) & 0xff;
      input[seed.length + 1] = (counter >>> 16) & 0xff;
      input[seed.length + 2] = (counter >>> 8) & 0xff;
      input[seed.length + 3] = counter & 0xff;
      const h = sha256Bytes(input);
      const n = Math.min(h.length, len - off);
      out.set(h.subarray(0, n), off);
      off += n;
      counter++;
    }
    return out;
  }

  function rsaOaepSha256Decrypt(cipherBytes, key) {
    const { n, d, k } = key;
    if (cipherBytes.length !== k) {
      throw new Error(
        "RSA 密文长度不匹配：密文 " + cipherBytes.length * 8 + " bit，" +
        "当前私钥 " + k * 8 + " bit —— 请检查是否配置了另一个环境的私钥"
      );
    }
    const c = bytesToBigInt(cipherBytes);
    if (c >= n) {
      throw new Error(
        "RSA 密文超出模数范围：当前私钥与站点公钥不配对" +
        "（该站点可能使用的是另一环境的密钥，请改成对应环境的私钥）"
      );
    }
    const m = bigIntModPow(c, d, n);
    const EM = bigIntToFixedBytes(m, k);
    const hLen = 32;
    // 用不配对的私钥解 encKey，结果会呈随机字节，通常在此处就暴露
    if (EM[0] !== 0x00) {
      throw new Error(
        "RSA 解密失败：私钥与站点公钥不配对（可能用了另一环境的私钥）"
      );
    }

    const maskedSeed = EM.subarray(1, 1 + hLen);
    const maskedDB = EM.subarray(1 + hLen);
    const seedMask = mgf1Sha256(maskedDB, hLen);
    const seed = new Uint8Array(hLen);
    for (let i = 0; i < hLen; i++) seed[i] = maskedSeed[i] ^ seedMask[i];

    const dbMask = mgf1Sha256(seed, k - hLen - 1);
    const DB = new Uint8Array(k - hLen - 1);
    for (let i = 0; i < DB.length; i++) DB[i] = maskedDB[i] ^ dbMask[i];

    const lHash = sha256Bytes(new Uint8Array(0));
    for (let i = 0; i < hLen; i++) {
      if (DB[i] !== lHash[i]) {
        throw new Error(
          "私钥与站点公钥不配对（RSA-OAEP 校验失败）：请确认使用的是当前环境对应的私钥"
        );
      }
    }

    let idx = hLen;
    while (idx < DB.length && DB[idx] === 0x00) idx++;
    if (idx >= DB.length || DB[idx] !== 0x01) throw new Error("OAEP 填充结构错误");
    return DB.subarray(idx + 1);
  }

  // AES-256-GCM 加密；返回 密文 ‖ tag
  function aesGcmEncryptBytes(keyBytes, nonceBytes, aadBytes, plainBytes) {
    if (keyBytes.length !== 32) throw new Error("AES 密钥必须 32 字节");
    if (nonceBytes.length !== 12) throw new Error("nonce 必须 12 字节");
    const ks = aesExpandKey256(keyBytes);
    const H = aesEncryptBlock(new Uint8Array(16), ks);
    const J0 = new Uint8Array(16);
    J0.set(nonceBytes);
    J0[15] = 1;

    const ct = new Uint8Array(plainBytes.length);
    let counter = gcmInc32(J0);
    for (let off = 0; off < plainBytes.length; off += 16) {
      const stream = aesEncryptBlock(counter, ks);
      const n = Math.min(16, plainBytes.length - off);
      for (let i = 0; i < n; i++) ct[off + i] = plainBytes[off + i] ^ stream[i];
      counter = gcmInc32(counter);
    }

    const S = gcmGhash(H, aadBytes, ct);
    const ej0 = aesEncryptBlock(J0, ks);
    const tag = new Uint8Array(16);
    for (let i = 0; i < 16; i++) tag[i] = S[i] ^ ej0[i];

    const out = new Uint8Array(ct.length + 16);
    out.set(ct);
    out.set(tag, ct.length);
    return out;
  }

  // 安全随机字节（优先 crypto.getRandomValues，退化到 Math.random）
  function randomBytesSecure(len) {
    const out = new Uint8Array(len);
    try {
      if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        crypto.getRandomValues(out);
        return out;
      }
    } catch (e) {
      /* 退化到下面的方式 */
    }
    for (let i = 0; i < len; i++) out[i] = Math.floor(Math.random() * 256);
    return out;
  }

  // 从 SPKI DER 中取出模数 n（RSA PublicKey ::= SEQUENCE { n, e }）
  function rsaPublicKeyModulusFromSpki(spkiDer) {
    const root = derReadNode(spkiDer, 0);
    const kids = derChildren(spkiDer, root);
    // SubjectPublicKeyInfo: [algorithm(SEQUENCE), subjectPublicKey(BIT STRING)]
    const bitStringNode = kids.find((c) => c.tag === 0x03);
    if (!bitStringNode) throw new Error("公钥 DER 缺少 BIT STRING");
    // BIT STRING 首个字节是未使用位数（通常 0）
    const innerStart = bitStringNode.start + 1;
    const rsaKeyNode = derReadNode(spkiDer, innerStart);
    const rsaKids = derChildren(spkiDer, rsaKeyNode);
    if (rsaKids.length < 2) throw new Error("RSA 公钥结构异常");
    const n = bytesToBigInt(spkiDer.subarray(rsaKids[0].start, rsaKids[0].end));
    const k = Math.ceil(n.toString(16).length / 2);
    return { n, k };
  }

  function bigIntToBytesUnsigned(n) {
    let hex = n.toString(16);
    if (hex.length % 2) hex = "0" + hex;
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  // RSA-OAEP-SHA256 加密核心（n / k 来自公钥模数）
  function rsaOaepEncryptCore(messageBytes, n, k) {
    const hLen = 32;
    if (messageBytes.length > k - 2 * hLen - 2) {
      throw new Error("明文过长，无法用该 RSA 密钥加密");
    }
    // DB = lHash ‖ PS(全 0) ‖ 0x01 ‖ M，其中 PS 长度 = k - mLen - 2*hLen - 2
    const lHash = sha256Bytes(new Uint8Array(0));
    const DB = new Uint8Array(k - hLen - 1);
    DB.set(lHash, 0);
    const psLen = k - messageBytes.length - 2 * hLen - 2;
    DB[hLen + psLen] = 0x01; // 分隔符
    DB.set(messageBytes, DB.length - messageBytes.length);

    const seed = randomBytesSecure(hLen);
    const dbMask = mgf1Sha256(seed, k - hLen - 1);
    const maskedDB = new Uint8Array(DB.length);
    for (let i = 0; i < DB.length; i++) maskedDB[i] = DB[i] ^ dbMask[i];
    const seedMask = mgf1Sha256(maskedDB, hLen);
    const maskedSeed = new Uint8Array(hLen);
    for (let i = 0; i < hLen; i++) maskedSeed[i] = seed[i] ^ seedMask[i];

    const EM = new Uint8Array(k);
    EM.set(maskedSeed, 1);
    EM.set(maskedDB, 1 + hLen);

    const m = bytesToBigInt(EM);
    const e = 65537n;
    const c = bigIntModPow(m, e, n);
    return bigIntToFixedBytes(c, k);
  }

  // RSA-OAEP-SHA256 加密（使用公钥 SPKI）
  function rsaOaepSha256Encrypt(messageBytes, pubSpki) {
    const { n, k } = rsaPublicKeyModulusFromSpki(pubSpki.der || pubSpki);
    return rsaOaepEncryptCore(messageBytes, n, k);
  }

  // ---- 会话与信封 ----
  // 判断是否形如请求信封（必须有 version/timestamp/encKey/nonce/encData）
  function isEnvelopeObject(obj) {
    return (
      obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      isNonEmptyString(obj.encKey) &&
      isNonEmptyString(obj.nonce) &&
      isNonEmptyString(obj.encData)
    );
  }

  // 由请求信封解出会话（RSA 解 encKey），返回 { key, version, timestamp }
  function createSessionFromEnvelope(envelope, key) {
    if (!key) throw new Error("未配置私钥");
    if (!isEnvelopeObject(envelope)) throw new Error("不是加密信封结构");
    const version = isNonEmptyString(envelope.version)
      ? envelope.version
      : CRYPTO_DEFAULT_VERSION;
    const timestamp = Number(envelope.timestamp);
    if (!isFinite(timestamp) || timestamp <= 0) throw new Error("信封 timestamp 无效");

    const encKeyBytes = base64ToBytes(envelope.encKey);
    const sessionKey = rsaOaepSha256Decrypt(encKeyBytes, key);
    if (sessionKey.length !== 32) {
      throw new Error("会话密钥长度异常（" + sessionKey.length + " 字节）");
    }
    return { key: sessionKey, version: version, timestamp: timestamp };
  }

  /**
   * 用多把私钥依次尝试解出会话密钥（方案 A：自动识别）
   * 返回 { ok, session, signer, error, tried }
   *   signer — 实际生效的 { env, label }
   */
  function createSessionWithAnyKey(envelope, signers) {
    if (!signers || !signers.length) {
      return { ok: false, error: "没有可用的私钥", tried: [] };
    }
    const tried = [];
    for (let i = 0; i < signers.length; i++) {
      const s = signers[i];
      try {
        const session = createSessionFromEnvelope(envelope, s.key);
        return { ok: true, session: session, signer: s, tried: tried };
      } catch (e) {
        tried.push({
          label: s.label,
          env: s.env,
          error: e && e.message ? e.message : String(e),
        });
      }
    }
    // 全部失败：优先展示更有信息量的错误（私钥不配对 > 其它）
    const mismatch = tried.find((t) => /不配对|超出模数|OAEP/.test(t.error));
    return {
      ok: false,
      error: mismatch ? mismatch.error : tried[0] && tried[0].error,
      tried: tried,
    };
  }

  // 解密请求体（信封 encData，AAD 用 REQ）
  function decryptRequestEnvelope(envelope, session) {
    const aad = bytesFromUtf8(session.version + "|" + session.timestamp + "|REQ");
    const plain = aesGcmDecryptBytes(
      session.key,
      base64ToBytes(envelope.nonce),
      aad,
      base64ToBytes(envelope.encData)
    );
    return bytesToUtf8(plain);
  }

  // 解密响应内层（AAD 用请求 timestamp + RES）
  function decryptResponseInner(inner, session) {
    const aad = bytesFromUtf8(session.version + "|" + session.timestamp + "|RES");
    const plain = aesGcmDecryptBytes(
      session.key,
      base64ToBytes(inner.nonce),
      aad,
      base64ToBytes(inner.encData)
    );
    return bytesToUtf8(plain);
  }

  // ---- 字节 / 文本 / Base64 工具 ----
  function bytesFromUtf8(str) {
    return new TextEncoder().encode(String(str));
  }

  function bytesToUtf8(bytes) {
    return new TextDecoder().decode(bytes);
  }

  function base64ToBytes(b64) {
    const clean = String(b64 || "").replace(/\s+/g, "");
    if (!clean) throw new Error("Base64 内容为空");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
      throw new Error("不是合法的标准 Base64（可能含换行或使用了 URL-safe 字母表）");
    }
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToBase64(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function hexToBytes(hex) {
    const clean = String(hex || "").replace(/\s+/g, "");
    if (clean.length % 2 !== 0) throw new Error("十六进制长度必须为偶数");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
    return out;
  }

  function bytesToHex(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) {
      s += (bytes[i] & 0xff).toString(16).padStart(2, "0");
    }
    return s;
  }

  // ========== config.js ==========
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

    // pw（个人端）：AES-128-CBC/PKCS7Padding + Hex，key=password iv=salt
    //   AES.token  : token 字段
    //   AES.psnNo  : 人员编号
    //   AES.certNo : 证件号码
    pwTokenPassword: "",
    pwTokenSalt: "",
    pwPsnNoPassword: "",
    pwPsnNoSalt: "",
    pwCertNoPassword: "",
    pwCertNoSalt: "",

    // 字段解密是否随详情页自动执行（默认关闭，仅手动点按钮）
    autoDecryptFields: false,
  };

  function getDecryptConfig() {
    try {
      const raw = GM_getValue(DECRYPT_CONFIG_STORAGE_KEY, "");
      if (!raw) return Object.assign({}, DEFAULT_DECRYPT_CONFIG);
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      return Object.assign({}, DEFAULT_DECRYPT_CONFIG, parsed || {});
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

  // ========== crypto-view.js ==========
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

  // ========== field-crypto.js ==========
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

  // 是否「看起来像密文」：Hex（个人 CBC 输出）或标准 Base64（单位 ECB 输出）
  // 只用于决定要不要显示解密按钮，不再用它排除某一端的密钥——
  // 实际用哪一端由解密时依次尝试决定。
  function looksLikeCipherText(value) {
    const text = String(value == null ? "" : value).trim();
    if (text.length < 8) return false;
    // 个人端 CBC：十六进制、整分组（16 字节 = 32 个 hex 字符）
    if (text.length >= 32 && text.length % 32 === 0 && /^[0-9a-fA-F]+$/.test(text)) {
      return true;
    }
    // 单位端 ECB：标准 Base64
    if (text.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(text)) {
      return true;
    }
    return false;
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
   * 为某个字段排出候选密钥（去重、按尝试顺序）。
   * 两端都会参与：URL/页面能判断出上下文时，对应那一端优先，另一端兜底；
   * 判断不出时按字段名默认那一端优先，另一端兜底。
   * 不再按密文形态排除某一端 —— 形态判断可能误判，依次尝试更可靠。
   */
  function getFieldKeyCandidates(fieldName, value, contextUrl) {
    const rule = matchFieldRule(fieldName);
    if (!rule) return [];
    const ctx = detectFieldContext(contextUrl);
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
  // 字段名命中 + 值看起来像密文 + 至少配置了一端的密钥
  // contextUrl：请求 URL（详情页）或页面地址（存储面板），用于决定尝试顺序
  function isFieldDecryptable(fieldName, value, contextUrl) {
    if (typeof value !== "string" || value.length < 8) return false;
    const rule = matchFieldRule(fieldName);
    if (!rule) return false;
    if (!looksLikeCipherText(value)) return false;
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

  // ========== console.js ==========
  function addConsoleLog(type, ...args) {
    const timestamp = new Date().toLocaleTimeString();
    const content = args
      .map((arg) => {
        if (arg === null) return "null";
        if (arg === undefined) return "undefined";
        // 处理 Error 对象，包括堆栈信息
        if (arg instanceof Error) {
          return `${arg.name}: ${arg.message}${
            arg.stack ? "\n" + arg.stack : ""
          }`;
        }
        // 处理异常对象，即使不是Error实例
        if (arg && typeof arg === "object" && (arg.message || arg.stack || arg.name)) {
          const name = arg.name || "Object";
          const message = arg.message || "";
          const stack = arg.stack || "";
          if (stack) {
            return `${name}: ${message}\n${stack}`;
          } else if (message) {
            return `${name}: ${message}`;
          }
        }
        if (typeof arg === "object") {
          try {
            return JSON.stringify(arg, null, 2);
          } catch (e) {
            try {
              const seen = new WeakSet();
              return JSON.stringify(arg, (key, value) => {
                if (typeof value === "object" && value !== null) {
                  if (seen.has(value)) {
                    return "[Circular]";
                  }
                  seen.add(value);
                }
                return value;
              }, 2);
            } catch (e2) {
              return String(arg);
            }
          }
        }
        return String(arg);
      })
      .join(" ");

    const dedupKey = type + "\0" + content;
    const now = Date.now();
    if (dedupKey === lastConsoleDedupKey && now - lastConsoleDedupAt < CONSOLE_DEDUP_MS) {
      return;
    }
    lastConsoleDedupKey = dedupKey;
    lastConsoleDedupAt = now;

    consoleLogs.push({ type, timestamp, content });

    // 限制日志数量（环形缓冲：shift 循环，禁止 splice 大展开）
    while (consoleLogs.length > CONSOLE_MEM_MAX) {
      consoleLogs.shift();
    }

    // 增量追加显示：先入缓冲，按帧级批量追加（仅当监控窗口可用）。
    // 原实现每条日志一个 setTimeout + 一次全量 applyConsoleFilter，日志密集时 O(n²)。
    try {
      if (typeof monitorWindow !== "undefined" && monitorWindow && !monitorWindow.closed) {
        pendingConsoleLogs.push({ type, timestamp, content });
        if (pendingConsoleLogs.length > CONSOLE_MEM_MAX) {
          pendingConsoleLogs = pendingConsoleLogs.slice(-CONSOLE_MEM_MAX);
        }
        if (!consoleFlushScheduled) {
          consoleFlushScheduled = true;
          setTimeout(flushPendingConsoleLogs, CONSOLE_FLUSH_DELAY_MS);
        }
      }
    } catch (e) {
    }
  }

  // 批量追加待渲染的控制台日志（由 addConsoleLog 调度）
  function flushPendingConsoleLogs() {
    consoleFlushScheduled = false;
    if (!pendingConsoleLogs.length) return;
    if (typeof monitorWindow === "undefined" || !monitorWindow || monitorWindow.closed) {
      pendingConsoleLogs = [];
      return;
    }
    const panel = monitorWindow.document.getElementById("console-logs");
    if (!panel) {
      pendingConsoleLogs = [];
      return;
    }
    const batch = pendingConsoleLogs;
    pendingConsoleLogs = [];
    appendConsoleLogEntries(batch);
  }

  // 立即拦截控制台方法，确保从页面加载开始就能捕获所有日志
  // 按 CONSOLE_INTERCEPT_METHODS 统一包装：只处理当前环境真实存在的方法，
  // 不再逐个手写 if 判断（原实现漏了 trace 的兜底，且 table/time 等永远拦不到）。
  (function interceptConsoleMethods() {
    CONSOLE_INTERCEPT_METHODS.forEach((method) => {
      const original = originalConsole[method];
      if (typeof original !== "function") return;
      console[method] = function (...args) {
        // console.assert 只在断言失败时输出，成功时保持静默
        if (method !== "assert" || !args[0]) {
          addConsoleLog(method, ...args);
        }
        original.apply(console, args);
      };
    });
  })();

  // 注入脚本以捕获页面主上下文（Main World）的控制台日志
  // 解决沙箱隔离导致无法捕获页面脚本（如Vue、ElementUI）产生的日志的问题
  (function injectConsoleInterceptor() {
    try {
      const scriptContent = `
        (function() {
          // 防止重复注入
          if (window.__api_monitor_intercepted) return;
          window.__api_monitor_intercepted = true;
          
          // 与用户脚本侧共用同一份方法清单，避免两边拦截范围不一致
          const METHODS = ${JSON.stringify(CONSOLE_INTERCEPT_METHODS)};
          const originalConsole = {};
          METHODS.forEach(function (m) {
            if (typeof console[m] === "function") originalConsole[m] = console[m];
          });

          // 格式化参数为字符串，处理循环引用和Error对象
          function formatArgs(args) {
            return args.map(arg => {
              try {
                if (arg === null) return "null";
                if (arg === undefined) return "undefined";
                if (arg instanceof Error) {
                  return arg.name + ": " + arg.message + (arg.stack ? "\\n" + arg.stack : "");
                }
                // 处理类似Error的对象
                if (arg && typeof arg === "object" && (arg.message || arg.stack || arg.name)) {
                   const name = arg.name || "Object";
                   const message = arg.message || "";
                   const stack = arg.stack || "";
                   if (stack) return name + ": " + message + "\\n" + stack;
                   if (message) return name + ": " + message;
                }
                if (typeof arg === "object") {
                  const seen = new WeakSet();
                  return JSON.stringify(arg, (key, value) => {
                    if (typeof value === "object" && value !== null) {
                      if (seen.has(value)) return "[Circular]";
                      seen.add(value);
                    }
                    return value;
                  }, 2);
                }
                return String(arg);
              } catch (e) {
                return String(arg);
              }
            }).join(" ");
          }

          // 拦截指定的控制台方法
          // 只有 error / warn 才采集调用栈：每条日志都 new Error() 会明显拖慢
          // 高频日志页面，而普通 log/info/debug 的栈大多没有排查价值。
          const STACK_METHODS = { error: 1, warn: 1, assert: 1 };
          function intercept(type) {
            if (!originalConsole[type]) return;
            console[type] = function(...args) {
              try {
                // console.assert 只在断言失败时上报，成功时保持静默
                if (type !== "assert" || !args[0]) {
                  let content = formatArgs(args);
                  if (STACK_METHODS[type]) {
                    try {
                      const err = new Error();
                      if (err.stack) {
                        const lines = err.stack.split('\\n');
                        if (lines.length > 2) {
                          const callerStack = lines.slice(2).join('\\n');
                          if (callerStack) {
                            content += '\\n\\n[Stack Trace]\\n' + callerStack;
                          }
                        }
                      }
                    } catch (stackErr) {
                      // ignore stack capture errors
                    }
                  }
                  // 发送自定义事件给用户脚本
                  window.dispatchEvent(new CustomEvent('api-monitor-console-log', {
                    detail: { type, content }
                  }));
                }
              } catch (e) {
                // 忽略错误，防止破坏应用
              }
              // 调用原始方法
              originalConsole[type].apply(console, args);
            };
          }

          METHODS.forEach(intercept);
        })();
      `;

      const script = document.createElement('script');
      script.textContent = scriptContent;
      // document-start 阶段 head/documentElement 可能都还没就绪
      const mountTarget =
        document.head ||
        document.documentElement ||
        (document.body || null);
      if (mountTarget) {
        mountTarget.appendChild(script);
        script.remove(); // 执行后移除标签
      } else {
        // 实在没有挂载点：等 DOM 解析出根节点后再注入
        document.addEventListener(
          "DOMContentLoaded",
          function injectLater() {
            const target = document.head || document.documentElement;
            if (target) {
              const s2 = document.createElement("script");
              s2.textContent = scriptContent;
              target.appendChild(s2);
              s2.remove();
            }
          },
          { once: true }
        );
      }

      // 监听来自页面上下文的日志事件
      window.addEventListener('api-monitor-console-log', function(e) {
        if (e.detail) {
          addConsoleLog(e.detail.type, e.detail.content);
        }
      });

    } catch (e) {
      console.error('注入控制台拦截脚本失败:', e);
    }
  })();

  // 捕获未处理的异常
  window.addEventListener('error', function(event) {
    addConsoleLog('error', `Uncaught Error: ${event.message}\n${event.filename}:${event.lineno}:${event.colno}\nSTACK: ${event.error?.stack || 'No stack trace'}`);
  });

  // 捕获未处理的Promise拒绝
  window.addEventListener('unhandledrejection', function(event) {
    addConsoleLog('error', `Unhandled Promise Rejection: ${event.reason || 'Unknown reason'}\nSTACK: ${event.reason?.stack || 'No stack trace'}`);
  });

  // 捕获资源加载错误
  window.addEventListener('load', function() {
    // 使用 PerformanceObserver 捕获资源加载问题
    if (window.PerformanceObserver) {
      const perfObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.entryType === 'resource') {
            // 检查资源加载时间过长的情况
            if (entry.duration > 5000) { // 超过5秒的资源加载
              addConsoleLog('warn', `Slow Resource Loading: ${entry.name} took ${Math.round(entry.duration)}ms`);
            }

            // 检查资源加载错误
            if (entry.transferSize === 0 && entry.decodedBodySize > 0) {
              addConsoleLog('error', `Resource Failed to Load: ${entry.name}`);
            }
          } else if (entry.entryType === 'navigation') {
            // 检查页面加载性能问题
            if (entry.loadEventEnd - entry.fetchStart > 10000) { // 页面加载超过10秒
              addConsoleLog('warn', `Slow Page Load: took ${Math.round(entry.loadEventEnd - entry.fetchStart)}ms`);
            }
          }
        });
      });

      try {
        perfObserver.observe({entryTypes: ['resource', 'navigation']});
      } catch(e) {
        console.warn('Could not start PerformanceObserver:', e.message);
      }
    }
  });

  // 监听资源加载错误
  window.addEventListener('error', function(event) {
    if (event.target !== window) {
      // 这是一个资源加载错误（如图片、脚本、样式表等）
      addConsoleLog('error', `Resource Load Error: ${event.target.localName || 'Unknown'} - ${event.target.src || event.target.href || 'Unknown source'}`);
    }
  }, true);  // 使用捕获阶段

  // ========== window.js ==========
  // 全局变量用于存储监控窗口
  let monitorWindow = null;

  // 提前定义并初始化监控窗口相关变量，防止在初始化前访问
  let currentlyOpenRequestId = null;
  // 用于存储监控状态提示图标
  let statusIcon = null;


  // 状态图标位置：按域名保存，刷新/重开后保持用户拖到的位置
  function getStatusIconPositionKey() {
    return "apiMonitorIconPos_" + getDomainKey();
  }

  function loadStatusIconPosition() {
    try {
      const raw = GM_getValue(getStatusIconPositionKey(), "");
      if (!raw) return null;
      const pos = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!pos || typeof pos.left !== "number" || typeof pos.top !== "number") return null;
      // 视口变化后把图标收回可见范围
      const maxLeft = Math.max(0, (window.innerWidth || 0) - 48);
      const maxTop = Math.max(0, (window.innerHeight || 0) - 48);
      return {
        left: Math.min(Math.max(0, pos.left), maxLeft),
        top: Math.min(Math.max(0, pos.top), maxTop),
      };
    } catch (e) {
      return null;
    }
  }

  function saveStatusIconPosition(left, top) {
    try {
      GM_setValue(getStatusIconPositionKey(), JSON.stringify({ left: left, top: top }));
    } catch (e) {
      /* 位置保存失败不影响使用 */
    }
  }

  // 更新状态图标视觉效果
  function updateStatusIconVisuals() {
    if (!statusIcon) return;

    if (isMonitoring) {
      statusIcon.style.backgroundColor = "#35dd29c1";
      statusIcon.style.animation = "breathe 2s infinite ease-in-out";
      statusIcon.title = "API监控已启用 - 点击查看监控页面";
    } else {
      statusIcon.style.backgroundColor = "#f44336";
      statusIcon.style.animation = "none";
      statusIcon.title = "API监控未启用 - 点击启用";
    }
  }

  // 创建状态提示图标
  function createStatusIcon() {
    // 如果图标已存在，直接更新状态
    if (statusIcon) {
      updateStatusIconVisuals();
      return;
    }

    // 创建图标元素
    statusIcon = document.createElement("div");
    statusIcon.id = "api-monitor-status-icon";
    statusIcon.style.position = "fixed";
    // 恢复上次拖动后的位置（按域名保存）
    const savedPos = loadStatusIconPosition();
    if (savedPos) {
      statusIcon.style.left = savedPos.left + "px";
      statusIcon.style.top = savedPos.top + "px";
    } else {
      statusIcon.style.top = "100px";
      statusIcon.style.right = "20px";
    }
    statusIcon.style.width = "40px";
    statusIcon.style.height = "40px";
    statusIcon.style.borderRadius = "50%";
    statusIcon.style.color = "white";
    statusIcon.style.display = "flex";
    statusIcon.style.justifyContent = "center";
    statusIcon.style.alignItems = "center";
    statusIcon.style.cursor = "move";
    statusIcon.style.zIndex = "999999";
    statusIcon.style.boxShadow = "0 4px 8px rgba(0,0,0,0.2)";
    statusIcon.style.fontSize = "16px";
    statusIcon.style.transition =
      "background-color 0.3s ease, transform 0.3s ease";

    // 创建动画样式
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes breathe {
        0% {
          transform: scale(1);
          box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
        50% {
          transform: scale(1.1);
          box-shadow: 0 6px 12px rgba(0,0,0,0.3);
        }
        100% {
          transform: scale(1);
          box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
      }
      
      /* 拖动时暂停动画 */
      #api-monitor-status-icon[data-dragging="true"] {
        animation-play-state: paused;
      }
    `;
    document.head.appendChild(styleSheet);

    // 保存动画样式引用
    statusIcon._animationStyleSheet = styleSheet;
    statusIcon.innerHTML = "📡";

    // 添加点击事件（拖动刚结束时忽略这次 click，避免拖完位置就切换监控）
    let lastStatusIconDragAt = 0;
    statusIcon.addEventListener("click", function (e) {
      if (lastStatusIconDragAt && Date.now() - lastStatusIconDragAt < 300) {
        lastStatusIconDragAt = 0;
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      if (!isMonitoring) {
        toggleMonitoring();
      } else {
        if (monitorWindow && !monitorWindow.closed) {
          // 如果窗口已存在且未关闭，聚焦到窗口
          monitorWindow.focus();
        } else {
          // 否则创建新的监控窗口
          createMonitorWindow();
        }
      }
    });

    // 实现拖动功能
    let isDragging = false;
    let dragMoved = false;
    let startX = 0;
    let startY = 0;
    let offsetX, offsetY;

    statusIcon.addEventListener("mousedown", function (e) {
      isDragging = true;
      dragMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = statusIcon.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      statusIcon.style.cursor = "grabbing";
      // 暂停呼吸动画
      statusIcon.setAttribute("data-dragging", "true");
    });

    document.addEventListener("mousemove", function (e) {
      if (!isDragging) return;
      // 超过 4px 才算拖动；轻微抖动仍按点击处理
      if (!dragMoved) {
        if (Math.abs(e.clientX - startX) < 4 && Math.abs(e.clientY - startY) < 4) {
          return;
        }
        dragMoved = true;
      }
      const x = e.clientX - offsetX;
      const y = e.clientY - offsetY;
      // 同时设置 left/top 时清除 right，否则 right 与 left 同时生效会拉宽/错位
      statusIcon.style.left = x + "px";
      statusIcon.style.top = y + "px";
      statusIcon.style.right = "auto";
      statusIcon.style.transform = "none"; // 移除居中变换
    });

    document.addEventListener("mouseup", function () {
      if (!isDragging) return;
      isDragging = false;
      statusIcon.style.cursor = "move";
      // 恢复呼吸动画
      statusIcon.removeAttribute("data-dragging");
      if (dragMoved) {
        lastStatusIconDragAt = Date.now();
        const rect = statusIcon.getBoundingClientRect();
        saveStatusIconPosition(Math.round(rect.left), Math.round(rect.top));
      }
    });

    // 阻止默认行为，确保拖动不会触发文本选择等
    statusIcon.addEventListener("dragstart", function (e) {
      e.preventDefault();
    });

    // 将图标添加到页面
    document.body.appendChild(statusIcon);

    // 设置初始状态
    updateStatusIconVisuals();
  }

  // 在新窗口中创建监控UI
  function createMonitorWindow() {
    // 如果窗口已存在，先关闭
    if (monitorWindow && !monitorWindow.closed) {
      monitorWindow.close();
    }

    // 创建新窗口（更大默认尺寸，便于对照列表与详情）
    const windowFeatures =
      "width=1280,height=800,toolbar=no,location=no,directories=no,status=no,menubar=no,scrollbars=yes,resizable=yes";
    monitorWindow = window.open("about:blank", "apiMonitorWindow", windowFeatures);

    if (!monitorWindow) {
      alert("无法打开新窗口，请检查浏览器弹窗设置");
      return;
    }

    // 设置新窗口内容
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>API请求监控工具</title>
        <style>
          *, *::before, *::after { box-sizing: border-box; }
          html, body {
          height: 100%;
          margin: 0;
          }
          body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
          font-size: 13px;
          color: #1f2937;
          background-color: #f3f4f6;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          }
          .app-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 10px 14px;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
          flex-shrink: 0;
          }
          .app-title {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          }
          .app-title .logo {
          width: 26px;
          height: 26px;
          border-radius: 8px;
          background: linear-gradient(135deg, #2196F3, #1565c0);
          color: #fff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          flex-shrink: 0;
          }
          .app-header h2 {
          margin: 0;
          font-size: 15px;
          font-weight: 600;
          color: #111827;
          letter-spacing: 0.2px;
          white-space: nowrap;
          }
          .app-header .req-counter {
          font-size: 11.5px;
          color: #6b7280;
          padding: 2px 8px;
          border-radius: 999px;
          background: #f3f6fa;
          border: 1px solid #e8eef5;
          font-variant-numeric: tabular-nums;
          }
          .controls {
          display: flex;
          gap: 8px;
          align-items: center;
          }
          .tabs {
          display: flex;
          gap: 2px;
          padding: 0 10px;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
          flex-shrink: 0;
          overflow-x: auto;
          }
          .tab {
          padding: 10px 14px;
          cursor: pointer;
          color: #6b7280;
          border-bottom: 2px solid transparent;
          user-select: none;
          font-size: 13px;
          transition: color 0.15s, border-color 0.15s, background 0.15s;
          }
          .tab:hover {
          color: #111827;
          background: #f9fafb;
          }
          .tab.active {
          color: #1565c0;
          border-bottom-color: #2196F3;
          font-weight: 600;
          background: #f0f7ff;
          }
          .main-content {
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          padding: 10px;
          gap: 0;
          }
          button {
          padding: 6px 12px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 12px;
          line-height: 1.2;
          }
          button:hover { filter: brightness(0.97); }
          .btn-clear { background-color: #ff9800; color: #fff; }
          .btn-close { background-color: #f44336; color: #fff; }
          .btn-primary { background-color: #2196F3; color: #fff; }
          .copy-btn {
          padding: 2px 8px;
          font-size: 12px;
          background-color: transparent;
          color: #666;
          border: 1px solid #ddd;
          border-radius: 4px;
          cursor: pointer;
          width: 30px;
          height: 25px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          }
          .copy-btn:hover {
          background-color: #f5f5f5;
          color: #333;
          border-color: #bbb;
          }
          #api-panel {
          display: flex;
          flex: 1;
          min-height: 0;
          width: 100%;
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          overflow: hidden;
          }
          #api-request-list {
          width: 100%;
          height: 100%;
          overflow-y: auto;
          background: #fff;
          }
          .api-request-item {
          padding: 9px 14px;
          border-bottom: 1px solid #f1f4f8;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: background-color 0.12s, box-shadow 0.12s;
          min-width: 0;
          }
          .api-request-item .time-column {
          color: #7b8794;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          flex-shrink: 0;
          width: 136px;
          }
          .api-request-item:hover {
          background-color: #f6f8fb;
          }
          .api-request-item.is-selected {
          background-color: #eaf2ff !important;
          box-shadow: inset 3px 0 0 #2196F3;
          }
          .api-request-item.tone-ok { box-shadow: inset 3px 0 0 #a5d6a7; }
          .api-request-item.tone-ok.is-selected { box-shadow: inset 3px 0 0 #2196F3; }
          .api-request-item.tone-warn { box-shadow: inset 3px 0 0 #ffd28a; }
          .api-request-item.tone-err { box-shadow: inset 3px 0 0 #ef9a9a; }
          .status-dot {
          flex: 0 0 8px;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #cbd5e1;
          }
          .status-dot.ok { background: #22c55e; }
          .status-dot.warn { background: #f59e0b; }
          .status-dot.err { background: #ef4444; }
          .status-dot.pending {
          background: #94a3b8;
          animation: api-dot-pulse 1.2s infinite ease-in-out;
          }
          @keyframes api-dot-pulse {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 1; }
          }
          .request-tail {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
          }
          .request-tail .duration-text.mid { color: #b45309; }
          .request-tail .duration-text.slow { color: #b91c1c; font-weight: 600; }
          .enc-tag {
          flex-shrink: 0;
          font-size: 10.5px;
          line-height: 1;
          opacity: 0.85;
          filter: grayscale(0.6);
          }
          .enc-tag.decrypted { filter: none; opacity: 1; }
          .api-empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 64px 24px;
          text-align: center;
          color: #94a3b8;
          }
          .api-empty-state .icon { font-size: 34px; opacity: 0.75; }
          .api-empty-state .title { font-size: 14px; color: #4b5563; font-weight: 600; }
          .api-empty-state .desc { font-size: 12px; line-height: 1.6; max-width: 460px; }
          .method-badge {
          display: inline-block;
          min-width: 42px;
          text-align: center;
          padding: 1px 6px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 700;
          color: #fff;
          background: #607d8b;
          flex-shrink: 0;
          }
          .method-badge.get { background: #2e7d32; }
          .method-badge.post { background: #1565c0; }
          .method-badge.put { background: #ef6c00; }
          .method-badge.delete { background: #c62828; }
          .method-badge.patch { background: #6a1b9a; }
          .status-text {
          color: #4b5563;
          font-size: 12px;
          white-space: nowrap;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
          min-width: 34px;
          text-align: right;
          }
          .status-text.ok { color: #15803d; font-weight: 600; }
          .status-text.warn { color: #b45309; font-weight: 600; }
          .status-text.err { color: #b91c1c; font-weight: 600; }
          .url-text {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-family: ui-monospace, Consolas, monospace;
          font-size: 12px;
          color: #111827;
          }
          .duration-text {
          color: #6b7280;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          flex-shrink: 0;
          white-space: nowrap;
          }
          /* 遮罩仅轻微变暗，且不拦截列表点击，便于直接切换请求 */
          #api-detail-mask {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.08);
          z-index: 2000;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.22s ease;
          }
          #api-detail-mask.open {
          opacity: 1;
          pointer-events: none;
          }
          #api-detail-panel {
          position: fixed;
          top: 0;
          right: 0;
          width: min(900px, 96vw);
          height: 100%;
          overflow-y: auto;
          padding: 0 0 32px;
          background: #f8fafc;
          z-index: 2001;
          box-shadow: -8px 0 28px rgba(15, 23, 42, 0.18);
          transform: translateX(100%);
          transition: transform 0.24s ease;
          will-change: transform;
          }
          #api-detail-panel.open {
          transform: translateX(0);
          }
          #api-detail-panel .detail-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          position: sticky;
          top: 0;
          margin: 0;
          padding: 12px 16px;
          background: rgba(255, 255, 255, 0.97);
          backdrop-filter: blur(6px);
          z-index: 5;
          border-bottom: 1px solid #e8eef5;
          }
          #api-detail-panel .detail-toolbar-title {
          font-size: 15px;
          font-weight: 600;
          color: #111827;
          letter-spacing: 0.2px;
          }
          .detail-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          }
          .detail-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          height: 28px;
          padding: 0 10px;
          border: 1px solid #dbe3ec;
          border-radius: 6px;
          background: #fff;
          color: #374151;
          font-size: 12px;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s, color 0.15s;
          white-space: nowrap;
          }
          .detail-btn:hover {
          background: #f1f5f9;
          border-color: #c2cedd;
          color: #111827;
          }
          .detail-btn.is-disabled,
          .detail-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          }
          .detail-btn.is-active {
          background: #e8f1ff;
          border-color: #9dc2f5;
          color: #1565c0;
          }
          .detail-btn.icon-only {
          width: 28px;
          padding: 0;
          font-family: ui-monospace, Consolas, monospace;
          }
          /* —— 概要卡片 —— */
          .detail-summary {
          margin: 12px 16px 0;
          padding: 12px 14px;
          background: #fff;
          border: 1px solid #e8eef5;
          border-radius: 10px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          }
          .detail-url-row {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          }
          .detail-url {
          flex: 1;
          min-width: 0;
          font-family: ui-monospace, Consolas, monospace;
          font-size: 12.5px;
          line-height: 1.55;
          color: #0f172a;
          word-break: break-all;
          white-space: pre-wrap;
          user-select: text;
          }
          .detail-meta-row {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
          margin-top: 10px;
          }
          .meta-chip {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 9px;
          border-radius: 999px;
          background: #f3f6fa;
          border: 1px solid #e8eef5;
          font-size: 12px;
          color: #374151;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
          }
          .meta-chip .lbl { color: #7b8794; }
          .meta-chip .val { font-weight: 600; color: #111827; }
          .meta-chip.ok { background: #ecfdf3; border-color: #c7f0d8; }
          .meta-chip.ok .val { color: #15803d; }
          .meta-chip.warn { background: #fff8e6; border-color: #f5e0b0; }
          .meta-chip.warn .val { color: #a16207; }
          .meta-chip.err { background: #fef2f2; border-color: #f6d5d5; }
          .meta-chip.err .val { color: #b91c1c; }
          /* —— 标签页 —— */
          .detail-tabbar {
          display: flex;
          gap: 4px;
          margin: 12px 16px 0;
          padding: 4px;
          background: #eef2f7;
          border-radius: 10px;
          position: sticky;
          top: 53px;
          z-index: 4;
          }
          .detail-tab {
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 14px;
          border: none;
          border-radius: 7px;
          background: transparent;
          color: #5b6775;
          font-size: 12.5px;
          cursor: pointer;
          transition: background 0.15s, color 0.15s, box-shadow 0.15s;
          }
          .detail-tab:hover { color: #111827; background: rgba(255, 255, 255, 0.7); }
          .detail-tab.active {
          background: #fff;
          color: #1565c0;
          font-weight: 600;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
          }
          .detail-tab .tab-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 17px;
          height: 17px;
          padding: 0 5px;
          border-radius: 9px;
          background: #dbe4ef;
          color: #4b5563;
          font-size: 10.5px;
          font-weight: 600;
          }
          .detail-tab.active .tab-count { background: #dbeafe; color: #1d4ed8; }
          .detail-tab .tab-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #ef6c00;
          }
          /* —— 内容卡片 —— */
          .detail-pane { display: none; margin: 12px 16px 0; }
          .detail-pane.active { display: block; }
          .detail-card {
          background: #fff;
          border: 1px solid #e8eef5;
          border-radius: 10px;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          overflow: hidden;
          }
          .detail-card-head {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          padding: 9px 12px;
          background: #fbfdff;
          border-bottom: 1px solid #eef3f9;
          }
          .detail-card-title {
          font-size: 13px;
          font-weight: 600;
          color: #111827;
          margin-right: 2px;
          }
          .detail-badges {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          }
          .detail-badge {
          display: inline-flex;
          align-items: center;
          padding: 1px 7px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.2px;
          background: #eef2f7;
          color: #64748b;
          }
          .detail-badge.json { background: #eaf2ff; color: #1d4ed8; }
          .detail-badge.form { background: #f0fdf4; color: #15803d; }
          .detail-badge.text { background: #f5f3ff; color: #6d28d9; }
          .detail-badge.binary { background: #fff7ed; color: #c2410c; }
          .detail-badge.encrypted { background: #fff4e5; color: #b45309; }
          .detail-badge.decrypted { background: #ecfdf3; color: #15803d; }
          .detail-badge.failed { background: #fef2f2; color: #b91c1c; }
          .detail-card-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-left: auto;
          }
          .detail-card-body {
          padding: 10px 12px 12px;
          max-height: 62vh;
          overflow: auto;
          font-size: 12px;
          }
          .detail-card-body > pre {
          margin: 0;
          background: #fbfdff;
          }
          /* —— JSON 树 —— */
          .jt-root {
          font-family: ui-monospace, Consolas, "Courier New", monospace;
          font-size: 12px;
          line-height: 1.6;
          color: #1f2937;
          }
          .jt-node { position: relative; }
          .jt-children {
          margin-left: 14px;
          padding-left: 8px;
          border-left: 1px dashed #e2e8f0;
          }
          .jt-line {
          display: flex;
          align-items: flex-start;
          gap: 4px;
          padding: 1px 4px;
          border-radius: 4px;
          word-break: break-all;
          }
          .jt-line:hover { background: #f5f9ff; }
          .jt-line.jt-head { cursor: pointer; user-select: none; }
          .jt-toggle {
          flex: 0 0 12px;
          width: 12px;
          color: #94a3b8;
          font-size: 10px;
          line-height: 18px;
          text-align: center;
          transition: transform 0.12s ease;
          }
          .jt-node.is-open > .jt-line .jt-toggle { transform: rotate(90deg); }
          .jt-node:not(.is-open) > .jt-children { display: none; }
          .jt-node:not(.is-open) > .jt-close-line { display: none; }
          .jt-node.is-open > .jt-collapsed-mark { display: none; }
          .jt-key { color: #0f766e; }
          .jt-sep { color: #94a3b8; }
          .jt-bracket { color: #64748b; }
          .jt-meta {
          color: #94a3b8;
          font-size: 10.5px;
          margin-left: 4px;
          }
          .jt-collapsed-mark { color: #94a3b8; }
          .jt-string { color: #b91c1c; }
          .jt-number { color: #9a3412; }
          .jt-boolean { color: #1d4ed8; }
          .jt-null { color: #7c3aed; }
          .jt-string-empty { color: #a1a1aa; font-style: italic; }
          .jt-value {
          cursor: text;
          word-break: break-all;
          white-space: pre-wrap;
          }
          .jt-value[title] { cursor: copy; }
          .jt-base64 {
          display: inline-block;
          padding: 0 6px;
          border-radius: 4px;
          background: #fff7ed;
          border: 1px solid #fed7aa;
          color: #b45309;
          font-size: 11px;
          cursor: pointer;
          }
          .jt-base64:hover { background: #ffedd5; }
          .jt-enc {
          display: inline-block;
          max-width: 100%;
          padding: 0 6px;
          border-radius: 4px;
          background: #fef3f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          font-size: 11px;
          word-break: break-all;
          cursor: pointer;
          }
          .jt-enc:hover { background: #fee2e2; }

          .detail-field-hint {
          margin-top: 6px;
          padding: 6px 10px;
          border-radius: 6px;
          background: #eff6ff;
          border: 1px solid #dbeafe;
          color: #1d4ed8;
          font-size: 11.5px;
          line-height: 1.5;
          }

          /* —— 字段级敏感字段：解密 / 还原 —— */
          .jt-field-wrap,
          .kv-field-wrap {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          max-width: 100%;
          }
          .jt-field-cipher {
          background: #fef3f2;
          border-radius: 4px;
          padding: 0 5px;
          word-break: break-all;
          }
          .jt-field-plain {
          background: #ecfdf3;
          border-radius: 4px;
          padding: 0 5px;
          color: #15803d;
          word-break: break-all;
          }
          .jt-field-btn {
          flex-shrink: 0;
          padding: 0 7px;
          height: 18px;
          font-size: 10.5px;
          line-height: 18px;
          border-radius: 4px;
          border: 1px solid #bfdbfe;
          background: #eff6ff;
          color: #1d4ed8;
          cursor: pointer;
          transition: background .12s, border-color .12s, color .12s;
          }
          .jt-field-btn:hover { background: #dbeafe; border-color: #93c5fd; }
          .jt-field-btn.is-plain {
          border-color: #bbf7d0;
          background: #ecfdf3;
          color: #15803d;
          }
          .jt-field-btn.is-plain:hover { background: #d1fae5; border-color: #86efac; }
          .jt-field-btn.is-error {
          border-color: #fecaca;
          background: #fef2f2;
          color: #b91c1c;
          }
          .jt-more {
          border: none;
          background: #eef4ff;
          color: #1d4ed8;
          border-radius: 4px;
          font-size: 10.5px;
          padding: 0 6px;
          margin-left: 4px;
          cursor: pointer;
          }
          .jt-limit {
          margin-top: 6px;
          color: #a16207;
          font-size: 11px;
          }
          /* —— 表单表格 —— */
          .detail-form-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12px;
          }
          .detail-form-table th {
          text-align: left;
          padding: 6px 10px;
          background: #f8fafc;
          color: #64748b;
          font-weight: 600;
          font-size: 11.5px;
          border-bottom: 1px solid #eef3f9;
          position: sticky;
          top: 0;
          }
          .detail-form-table td {
          padding: 6px 10px;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: top;
          font-family: ui-monospace, Consolas, monospace;
          word-break: break-all;
          }
          .detail-form-table tr:last-child td { border-bottom: none; }
          .detail-form-table tr:hover td { background: #f9fbff; }
          .detail-form-table .form-key { color: #0f766e; white-space: nowrap; width: 34%; }
          .detail-form-table .form-val { color: #1f2937; white-space: pre-wrap; }
          .detail-form-table .form-val .file-tag { color: #b45309; }
          .form-copy-btn {
          margin-left: 6px;
          border: none;
          background: transparent;
          color: #94a3b8;
          cursor: pointer;
          font-size: 11px;
          padding: 0 2px;
          opacity: 0;
          transition: opacity 0.12s;
          }
          .detail-form-table tr:hover .form-copy-btn { opacity: 1; }
          .detail-empty {
          padding: 20px;
          text-align: center;
          color: #94a3b8;
          font-size: 12px;
          }
          .detail-decrypt-error {
          margin-top: 8px;
          padding: 8px 10px;
          border-radius: 6px;
          background: #fef2f2;
          border: 1px solid #f6d5d5;
          color: #b91c1c;
          font-size: 11.5px;
          line-height: 1.55;
          word-break: break-all;
          }
          /* —— 抽屉底部 —— */
          #api-detail-panel .detail-footnote {
          margin: 10px 16px 0;
          font-size: 11px;
          color: #94a3b8;
          line-height: 1.6;
          }
          .console-panel-wrap {
          flex: 1;
          min-height: 0;
          display: none;
          flex-direction: column;
          background-color: #1a1d23;
          border: 1px solid #2f3542;
          border-radius: 10px;
          overflow: hidden;
          }
          .console-toolbar {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          padding: 8px 10px;
          background: #14171c;
          border-bottom: 1px solid #2a2f3a;
          flex-shrink: 0;
          }
          .console-filters { display: flex; gap: 4px; }
          .console-filter {
          border: 1px solid transparent;
          background: transparent;
          color: #8b95a5;
          font-size: 11px;
          padding: 3px 9px;
          border-radius: 6px;
          cursor: pointer;
          transition: background .12s, color .12s;
          }
          .console-filter:hover { background: #232833; color: #cbd5e1; }
          .console-filter.active { background: #2b3648; color: #93c5fd; border-color: #3b4a63; }
          .console-search { margin-left: auto; }
          .console-search input {
          width: 180px;
          box-sizing: border-box;
          padding: 5px 9px;
          border: 1px solid #2f3542;
          border-radius: 6px;
          background: #1a1d23;
          color: #cbd5e1;
          font-size: 11.5px;
          outline: none;
          transition: border-color .15s, box-shadow .15s;
          }
          .console-search input::placeholder { color: #5b6474; }
          .console-search input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,.15); }
          .console-total { font-size: 10.5px; color: #6b7280; font-variant-numeric: tabular-nums; }
          .console-logs {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 8px 10px;
          color: #d4d4d4;
          font-family: ui-monospace, Consolas, "Courier New", monospace;
          font-size: 12px;
          }
          .console-log {
          margin-bottom: 5px;
          padding: 6px 9px;
          border-radius: 6px;
          border-left: 3px solid transparent;
          white-space: pre-wrap;
          word-break: break-word;
          transition: background-color 0.12s;
          }
          .console-log:hover { background-color: rgba(255, 255, 255, 0.04); }
          .console-log.log { color: #d4d4d4; border-left-color: #475569; }
          .console-log.error { color: #fca5a5; background-color: rgba(244, 67, 54, 0.1); border-left-color: #ef4444; }
          .console-log.warn { color: #fcd34d; background-color: rgba(255, 152, 0, 0.1); border-left-color: #f59e0b; }
          .console-log.info { color: #7dd3fc; background-color: rgba(33, 150, 243, 0.1); border-left-color: #2196F3; }
          .console-log.debug { color: #a3a3a3; background-color: rgba(158, 158, 158, 0.08); border-left-color: #64748b; }
          .console-log-head {
          display: flex; align-items: center; gap: 8px; margin-bottom: 3px;
          }
          .console-type {
          flex-shrink: 0; font-size: 9.5px; font-weight: 700; letter-spacing: 0.4px;
          padding: 1px 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.1);
          color: inherit; opacity: 0.85;
          }
          .console-time {
          font-size: 10.5px; color: #6b7280; font-variant-numeric: tabular-nums;
          }
          .console-copy {
          margin-left: auto; border: none; background: transparent;
          color: #6b7280; font-size: 10.5px; cursor: pointer; padding: 0 2px;
          opacity: 0; transition: opacity 0.12s, color 0.12s;
          }
          .console-log:hover .console-copy { opacity: 1; }
          .console-copy:hover { color: #cbd5e1; }
          .console-content { display: block; }

          /* —— 加解密工具 —— */
          .cryptotool-panel {
          flex: 1;
          min-height: 0;
          display: none;
          flex-direction: column;
          gap: 10px;
          overflow-y: auto;
          overflow-x: hidden;
          }
          .cryptotool-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          }
          .cryptotool-title {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          }
          .cryptotool-icon {
          width: 26px; height: 26px; border-radius: 8px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 13px; flex-shrink: 0;
          background: #fff4e5; color: #b45309;
          }
          .cryptotool-title h3 {
          margin: 0; font-size: 14px; font-weight: 600; color: #111827;
          }
          .cryptotool-sub { font-size: 11px; color: #94a3b8; margin-top: 1px; }
          .cryptotool-env {
          flex-shrink: 0;
          font-size: 11.5px;
          line-height: 1.5;
          padding: 6px 10px;
          border-radius: 8px;
          border: 1px solid #e8eef5;
          background: #f3f6fa;
          color: #475569;
          }
          .cryptotool-env.is-test { background: #f0f7ff; border-color: #dbeafe; color: #1d4ed8; }
          .cryptotool-env.is-prod { background: #fff8e6; border-color: #f5e0b0; color: #a16207; }
          .cryptotool-grid {
          flex: 1;
          min-height: 0;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          }
          .cryptotool-col {
          display: flex;
          flex-direction: column;
          min-height: 0;
          min-width: 0;
          background: #f8fafc;
          border: 1px solid #e8eef5;
          border-radius: 10px;
          overflow: hidden;
          }
          .cryptotool-col-head {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 7px 10px;
          border-bottom: 1px solid #eef3f9;
          background: #fff;
          flex-shrink: 0;
          }
          .cryptotool-col-title {
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          }
          .cryptotool-badge {
          font-size: 10px;
          font-weight: 600;
          padding: 1px 7px;
          border-radius: 999px;
          background: #eef2f7;
          color: #64748b;
          white-space: nowrap;
          }
          .cryptotool-badge.is-encrypt { background: #fff4e5; color: #b45309; }
          .cryptotool-badge.is-decrypt { background: #ecfdf3; color: #15803d; }
          .cryptotool-badge.is-failed { background: #fef2f2; color: #b91c1c; }
          .cryptotool-badge.is-stale { background: #f1f5f9; color: #94a3b8; }
          .cryptotool-col-head .cryptotool-btn { margin-left: auto; }
          .cryptotool-textarea {
          flex: 1;
          min-height: 120px;
          width: 100%;
          resize: none;
          border: none;
          outline: none;
          padding: 10px 12px;
          background: #fff;
          color: #0f172a;
          font-family: ui-monospace, Consolas, "SFMono-Regular", monospace;
          font-size: 12px;
          line-height: 1.55;
          }
          .cryptotool-textarea:focus { background: #fff; box-shadow: inset 0 0 0 2px rgba(33,150,243,.25); }
          .cryptotool-textarea.output { background: #fbfdff; }
          .cryptotool-textarea::placeholder { color: #a8b3c1; }
          .cryptotool-col-foot {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          padding: 8px 10px;
          border-top: 1px solid #eef3f9;
          border-bottom: 1px solid #eef3f9;
          background: #fff;
          flex-shrink: 0;
          }
          .cryptotool-hint-inline {
          font-size: 10.5px;
          color: #a1a1aa;
          }
          /* 明文块：与输入块同列，浅色底区分 */
          .cryptotool-col-head.result-head {
          border-top: 1px solid #e8eef5;
          background: #f4f9ff;
          }
          .cryptotool-col-head.result-head .cryptotool-col-title {
          flex: 1;
          }
          .cryptotool-col-head.result-head .cryptotool-btn.small {
          margin-left: 0;
          }
          .cryptotool-textarea.output {
          min-height: 100px;
          border-top: 1px dashed #e2e8f0;
          }
          .cryptotool-toolbar {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          flex-shrink: 0;
          }
          .cryptotool-btn {
          padding: 6px 12px;
          border: 1px solid #dbe3ec;
          border-radius: 7px;
          background: #fff;
          color: #334155;
          font-size: 12px;
          cursor: pointer;
          transition: border-color .15s, color .15s, background .15s;
          }
          .cryptotool-btn:hover { border-color: #b8c6d8; color: #111827; background: #f8fafc; }
          .cryptotool-btn.primary {
          background: #2196F3; border-color: #1e88e5; color: #fff; font-weight: 600;
          }
          .cryptotool-btn.primary:hover { background: #1e88e5; }
          .cryptotool-btn.ghost { background: transparent; }
          .cryptotool-btn.small { padding: 2px 8px; font-size: 11px; }
          .cryptotool-status {
          flex-shrink: 0;
          font-size: 11.5px;
          line-height: 1.5;
          color: #64748b;
          min-width: 0;
          padding: 2px 2px;
          }
          .cryptotool-status.is-ok { color: #15803d; }
          .cryptotool-status.is-error { color: #b91c1c; }
          @media (max-width: 820px) {
          .cryptotool-grid {
          grid-template-columns: 1fr;
          grid-auto-rows: minmax(150px, auto);
          flex: none;
          }
          }

          .storage-panel {
          flex: 1;
          min-height: 0;
          display: none;
          flex-direction: column;
          overflow: hidden;
          }
          .storage-panel .storage-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-bottom: 10px;
          flex-shrink: 0;
          }
          .storage-panel .storage-header .storage-title {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          }
          .storage-panel .storage-header .storage-icon {
          width: 26px; height: 26px; border-radius: 8px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 13px; flex-shrink: 0;
          background: #eef4ff; color: #1d4ed8;
          }
          .storage-panel .storage-header h3 {
          margin: 0;
          font-size: 14px;
          font-weight: 600;
          color: #111827;
          }
          .storage-panel .storage-header .storage-sub {
          font-size: 11px; color: #94a3b8; margin-top: 1px;
          }
          .storage-panel .storage-body {
          flex: 1;
          min-height: 0;
          background-color: #f8fafc;
          border: 1px solid #e8eef5;
          border-radius: 10px;
          padding: 10px;
          overflow-y: auto;
          }

          /* —— 存储键值卡片 —— */
          .kv-toolbar {
          display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
          margin-bottom: 8px; position: sticky; top: -10px; z-index: 2;
          padding: 8px 2px; background: linear-gradient(#f8fafc 70%, rgba(248,250,252,0));
          }
          .kv-count { font-size: 11.5px; color: #64748b; font-variant-numeric: tabular-nums; }
          .kv-search { position: relative; margin-left: auto; width: min(300px, 60%); }
          .kv-search input {
          width: 100%; box-sizing: border-box;
          padding: 6px 26px 6px 10px;
          border: 1px solid #dbe3ec; border-radius: 7px;
          font-size: 12px; outline: none; background: #fff; color: #0f172a;
          transition: border-color .15s, box-shadow .15s;
          }
          .kv-search input:focus { border-color: #2196F3; box-shadow: 0 0 0 3px rgba(33,150,243,.12); }
          .kv-search-clear {
          position: absolute; right: 4px; top: 50%; transform: translateY(-50%);
          width: 18px; height: 18px; border: none; border-radius: 50%;
          background: #eef2f7; color: #64748b; font-size: 12px; line-height: 1;
          cursor: pointer; padding: 0;
          }
          .kv-search-clear:hover { background: #e2e8f0; color: #111827; }
          .kv-note {
          font-size: 11px; color: #94a3b8; margin: 0 0 8px; line-height: 1.5;
          }
          .kv-list { display: flex; flex-direction: column; gap: 6px; }
          .kv-row {
          background: #fff; border: 1px solid #e8eef5; border-radius: 8px;
          overflow: hidden; transition: border-color .12s, box-shadow .12s;
          }
          .kv-row:hover { border-color: #d5e2f2; box-shadow: 0 1px 4px rgba(15,23,42,.05); }
          .kv-head {
          display: flex; align-items: center; gap: 8px;
          padding: 7px 10px; cursor: pointer; user-select: none;
          }
          .kv-key {
          font-family: ui-monospace, Consolas, monospace;
          font-size: 12px; color: #0f766e; font-weight: 600;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          min-width: 0; flex: 1 1 auto;
          }
          .kv-kind {
          flex-shrink: 0; font-size: 10px; padding: 1px 6px; border-radius: 999px;
          background: #eef2f7; color: #64748b; font-weight: 600;
          }
          .kv-kind.object, .kv-kind.array { background: #eaf2ff; color: #1d4ed8; }
          .kv-kind.number { background: #fff7ed; color: #c2410c; }
          .kv-kind.boolean { background: #f5f3ff; color: #6d28d9; }
          .kv-kind.null { background: #f1f5f9; color: #94a3b8; }
          .kv-kind.binary { background: #fff7ed; color: #b45309; }
          .kv-size { flex-shrink: 0; font-size: 10.5px; color: #a1a1aa; font-variant-numeric: tabular-nums; }
          .kv-copy {
          flex-shrink: 0; border: none; background: transparent; color: #94a3b8;
          font-size: 10.5px; cursor: pointer; padding: 0 2px; opacity: 0;
          transition: opacity .12s, color .12s;
          }
          .kv-row:hover .kv-copy { opacity: 1; }
          .kv-copy:hover { color: #1565c0; }
          .kv-toggle { flex-shrink: 0; color: #94a3b8; font-size: 10px; width: 12px; text-align: center; }
          .kv-body { display: none; padding: 0 10px 10px; }
          .kv-row.is-open .kv-body { display: block; }
          .kv-body pre {
          margin: 0; padding: 8px 10px; background: #fbfdff; border: 1px solid #eef3f9;
          border-radius: 6px; font-size: 11.5px; line-height: 1.5;
          white-space: pre-wrap; word-break: break-all;
          }
          .kv-body .jt-root { font-size: 11.5px; }
          .kv-empty-value { color: #a1a1aa; font-style: italic; }
          .kv-no-result { padding: 24px; text-align: center; color: #94a3b8; font-size: 12px; }
          pre {
          white-space: pre-wrap;
          word-wrap: break-word;
          background-color: #f8fafc;
          border: 1px solid #eef2f7;
          padding: 10px;
          border-radius: 6px;
          overflow-x: auto;
          font-size: 12px;
          line-height: 1.45;
          margin: 0 0 8px 0;
          }
          h3, h4 {
          margin-top: 14px;
          margin-bottom: 8px;
          color: #111827;
          }
          h3:first-child, h4:first-child { margin-top: 0; }
          #back-to-top-btn {
          position: fixed;
          bottom: 20px;
          right: 20px;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background-color: #2196F3;
          color: white;
          border: none;
          cursor: pointer;
          display: none;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.25);
          z-index: 1000;
          transition: opacity 0.3s;
          padding: 0;
          }
          #back-to-top-btn:hover {
          background-color: #1976D2;
          }
          .base64-download-btn {
          padding: 4px 12px;
          font-size: 12px;
          background-color: #4CAF50;
          color: white;
          border: 1px solid #45a049;
          border-radius: 4px;
          cursor: pointer;
          margin: 5px 5px 5px 0;
          display: inline-block;
          }
          .base64-download-btn:hover {
          background-color: #45a049;
          }
          .file-preview-modal {
          display: none;
          position: fixed;
          z-index: 10000;
          left: 0;
          top: 0;
          width: 100%;
          height: 100%;
          background-color: rgba(0,0,0,0.9);
          }
          .file-preview-content {
          position: relative;
          margin: auto;
          padding: 0;
          width: 90%;
          max-width: 1200px;
          height: 90%;
          margin-top: 2%;
          }
          .file-preview-close {
          position: absolute;
          top: 15px;
          right: 35px;
          color: #f1f1f1;
          font-size: 40px;
          font-weight: bold;
          cursor: pointer;
          z-index: 10001;
          }
          .file-preview-close:hover,
          .file-preview-close:focus {
          color: #bbb;
          }
          .file-preview-iframe {
          width: 100%;
          height: 100%;
          border: none;
          background: white;
          }
          .file-preview-img {
          max-width: 100%;
          max-height: 100%;
          display: block;
          margin: auto;
          }
          /* 存储面板（LocalStorage/SessionStorage/Cookie）通用表格样式 */
          .storage-body table {
          width: 100%;
          border-collapse: collapse;
          }
          .storage-body table th,
          .storage-body table td {
          text-align: left;
          padding: 8px 10px;
          border-bottom: 1px solid #eee;
          vertical-align: top;
          }
          .storage-body table th {
          background: #f9fafb;
          color: #4b5563;
          font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="app-header">
          <div class="app-title">
            <span class="logo">📡</span>
            <h2>API请求监控工具</h2>
            <span class="req-counter" id="req-counter">0 条</span>
          </div>
          <div class="controls">
            <button id="clear-history-button" class="btn-clear">清空历史</button>
            <button id="close-window-button" class="btn-close">关闭窗口</button>
          </div>
        </div>
        <div class="tabs">
          <div class="tab active" id="api-tab">API请求</div>
          <div class="tab" id="console-tab">控制台日志</div>
          <div class="tab" id="localstorage-tab">LocalStorage</div>
          <div class="tab" id="sessionstorage-tab">SessionStorage</div>
          <div class="tab" id="cookie-tab">Cookie</div>
          <div class="tab" id="cryptotool-tab">加解密工具</div>
        </div>
        <div class="main-content">
          <div id="api-panel">
            <div id="api-request-list"></div>
          </div>
          <div id="console-panel" class="console-panel-wrap">
            <div class="console-toolbar">
              <div class="console-filters" id="console-filters">
                <button class="console-filter active" data-type="all">全部</button>
                <button class="console-filter" data-type="error">错误</button>
                <button class="console-filter" data-type="warn">警告</button>
                <button class="console-filter" data-type="info">信息</button>
                <button class="console-filter" data-type="log">日志</button>
              </div>
              <div class="console-search">
                <input id="console-search-input" type="text" placeholder="搜索日志…" />
              </div>
              <span class="console-total" id="console-total"></span>
            </div>
            <div id="console-logs" class="console-logs"></div>
          </div>
          <div id="localstorage-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">💾</span>
                <div>
                  <h3>LocalStorage</h3>
                  <div class="storage-sub">当前域永久存储</div>
                </div>
              </div>
              <button id="refresh-localstorage" class="btn-primary">刷新</button>
            </div>
            <div id="localstorage-content" class="storage-body"></div>
          </div>
          <div id="sessionstorage-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">🗂️</span>
                <div>
                  <h3>SessionStorage</h3>
                  <div class="storage-sub">当前标签页会话存储</div>
                </div>
              </div>
              <button id="refresh-sessionstorage" class="btn-primary">刷新</button>
            </div>
            <div id="sessionstorage-content" class="storage-body"></div>
          </div>
          <div id="cookie-panel" class="storage-panel">
            <div class="storage-header">
              <div class="storage-title">
                <span class="storage-icon">🍪</span>
                <div>
                  <h3>Cookie</h3>
                  <div class="storage-sub">仅可读取非 HttpOnly</div>
                </div>
              </div>
              <button id="refresh-cookie" class="btn-primary">刷新</button>
            </div>
            <div id="cookie-content" class="storage-body"></div>
          </div>
          <div id="cryptotool-panel" class="cryptotool-panel">
            <div class="cryptotool-header">
              <div class="cryptotool-title">
                <span class="cryptotool-icon">🔐</span>
                <div>
                  <h3>加解密工具</h3>
                  <div class="cryptotool-sub">请求可直接解密；返回需同时提供请求与返回密文</div>
                </div>
              </div>
              <div class="cryptotool-actions">
                <button id="cryptotool-clear" class="cryptotool-btn ghost">清空</button>
              </div>
            </div>

            <div id="cryptotool-env" class="cryptotool-env is-test"></div>

            <div class="cryptotool-grid">
              <!-- 左：请求（输入 → 明文） -->
              <div class="cryptotool-col">
                <div class="cryptotool-col-head">
                  <span class="cryptotool-col-title">请求密文</span>
                  <span id="cryptotool-request-badge" class="cryptotool-badge">待输入</span>
                </div>
                <textarea
                  id="cryptotool-request"
                  class="cryptotool-textarea"
                  spellcheck="false"
                  autocomplete="off"
                  placeholder="粘贴请求信封 JSON（version / timestamp / encKey / nonce / encData）&#10;或输入明文后点「加密为密文」&#10;&#10;Ctrl+Enter 解密"
                ></textarea>
                <div class="cryptotool-col-foot">
                  <button id="cryptotool-request-decrypt" class="cryptotool-btn primary">解密请求</button>
                  <button id="cryptotool-request-encrypt" class="cryptotool-btn">加密为密文</button>
                </div>

                <div class="cryptotool-col-head result-head">
                  <span id="cryptotool-request-result-title" class="cryptotool-col-title">请求明文</span>
                  <span id="cryptotool-request-result-badge" class="cryptotool-badge"></span>
                  <button id="cryptotool-request-copy" class="cryptotool-btn ghost small">复制</button>
                  <button id="cryptotool-request-swap" class="cryptotool-btn ghost small">→ 输入</button>
                </div>
                <textarea
                  id="cryptotool-request-output"
                  class="cryptotool-textarea output"
                  spellcheck="false"
                  readonly
                  placeholder="请求解密后的明文（加密时显示信封密文）"
                ></textarea>
              </div>

              <!-- 右：返回（请求 + 返回 → 明文） -->
              <div class="cryptotool-col">
                <div class="cryptotool-col-head">
                  <span class="cryptotool-col-title">返回密文</span>
                  <span id="cryptotool-response-badge" class="cryptotool-badge">待输入</span>
                </div>
                <textarea
                  id="cryptotool-response"
                  class="cryptotool-textarea"
                  spellcheck="false"
                  autocomplete="off"
                  placeholder="粘贴响应体 / 响应内层（含 nonce + encData）&#10;&#10;需左侧同时有「请求密文」才能解密&#10;Ctrl+Enter 解密"
                ></textarea>
                <div class="cryptotool-col-foot">
                  <button id="cryptotool-response-decrypt" class="cryptotool-btn primary">
                    用请求 + 返回解密
                  </button>
                  <span class="cryptotool-hint-inline">返回复用请求的会话密钥</span>
                </div>

                <div class="cryptotool-col-head result-head">
                  <span class="cryptotool-col-title">返回明文</span>
                  <span id="cryptotool-response-result-badge" class="cryptotool-badge"></span>
                  <button id="cryptotool-response-copy" class="cryptotool-btn ghost small">复制</button>
                  <button id="cryptotool-response-swap" class="cryptotool-btn ghost small">→ 输入</button>
                </div>
                <textarea
                  id="cryptotool-response-output"
                  class="cryptotool-textarea output"
                  spellcheck="false"
                  readonly
                  placeholder="返回解密后的明文"
                ></textarea>
              </div>
            </div>

            <div id="cryptotool-status" class="cryptotool-status" style="display: none"></div>
          </div>
        </div>
        <div id="api-detail-mask"></div>
        <div id="api-detail-panel">
          <div class="detail-toolbar">
            <span class="detail-toolbar-title">请求详情</span>
            <button id="close-detail-button" class="btn-close">关闭</button>
          </div>
          <button id="back-to-top-btn" title="回到顶部">↑</button>
        </div>
      </body>
      </html>
    `;

    // 立即写入内容到新窗口
    try {
      monitorWindow.document.open();
      monitorWindow.document.write(html);
      monitorWindow.document.close();
    } catch (e) {
      console.error('写入页面内容失败:', e);
      // 如果 write 失败，尝试备用方案
      setTimeout(() => {
        try {
          const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
          const headMatch = html.match(/<head[^>]*>([\s\S]*)<\/head>/i);
          if (headMatch && monitorWindow.document.head) {
            monitorWindow.document.head.innerHTML = headMatch[1];
          }
          if (bodyMatch && monitorWindow.document.body) {
            monitorWindow.document.body.innerHTML = bodyMatch[1];
          }
        } catch (e2) {
          console.error('备用方案也失败:', e2);
        }
      }, 100);
    }



    // 等待 DOM 完全加载后再添加事件监听器
    const initEventListeners = () => {
      // 添加事件监听器
      const apiTab = monitorWindow.document.getElementById("api-tab");
      const consoleTab = monitorWindow.document.getElementById("console-tab");
      const localstorageTab =
        monitorWindow.document.getElementById("localstorage-tab");
      const sessionstorageTab =
        monitorWindow.document.getElementById("sessionstorage-tab");
      const cookieTab = monitorWindow.document.getElementById("cookie-tab");
      const cryptotoolTab =
        monitorWindow.document.getElementById("cryptotool-tab");
      const refreshLocalstorage = monitorWindow.document.getElementById(
        "refresh-localstorage"
      );
      const refreshSessionstorage = monitorWindow.document.getElementById(
        "refresh-sessionstorage"
      );
      const refreshCookie =
        monitorWindow.document.getElementById("refresh-cookie");
      const clearHistoryBtn = monitorWindow.document.getElementById(
        "clear-history-button"
      );
      const closeWindowBtn = monitorWindow.document.getElementById(
        "close-window-button"
      );

      if (apiTab)
        apiTab.addEventListener("click", function () {
          switchTab("api");
        });
      if (consoleTab)
        consoleTab.addEventListener("click", function () {
          switchTab("console");
        });
      if (localstorageTab)
        localstorageTab.addEventListener("click", function () {
          switchTab("localstorage");
        });
      if (sessionstorageTab)
        sessionstorageTab.addEventListener("click", function () {
          switchTab("sessionstorage");
        });
      if (cookieTab)
        cookieTab.addEventListener("click", function () {
          switchTab("cookie");
        });
      if (cryptotoolTab)
        cryptotoolTab.addEventListener("click", function () {
          switchTab("cryptotool");
        });
      // 加解密工具：绑定输入/按钮事件
      initCryptoToolTab();
      // 控制台筛选：类型按钮 + 搜索框
      const filterBar = monitorWindow.document.getElementById("console-filters");
      if (filterBar) {
        filterBar.addEventListener("click", (e) => {
          const btn = e.target.closest && e.target.closest(".console-filter");
          if (!btn) return;
          const type = btn.getAttribute("data-type") || "all";
          consoleFilterType = type;
          Array.prototype.forEach.call(
            filterBar.querySelectorAll(".console-filter"),
            (b) => b.classList.toggle("active", b === btn)
          );
          applyConsoleFilter();
        });
      }
      const consoleSearch = monitorWindow.document.getElementById("console-search-input");
      if (consoleSearch) {
        consoleSearch.addEventListener("input", () => {
          consoleSearchText = consoleSearch.value || "";
          applyConsoleFilter();
        });
      }

      if (refreshLocalstorage)
        refreshLocalstorage.addEventListener(
          "click",
          updateLocalStorageDisplay
        );
      if (refreshSessionstorage)
        refreshSessionstorage.addEventListener(
          "click",
          updateSessionStorageDisplay
        );
      if (refreshCookie)
        refreshCookie.addEventListener("click", updateCookieDisplay);
      if (clearHistoryBtn)
        clearHistoryBtn.addEventListener("click", clearHistory);
      if (closeWindowBtn) {
        closeWindowBtn.addEventListener("click", () => {
          monitorWindow.close();
          monitorWindow = null;
          // 详情状态随之失效
          detailViewState = null;
          // 停止监控
          if (isMonitoring) {
            toggleMonitoring();
          }
        });
      }

      // 关闭详情抽屉
      const closeDetailBtn = monitorWindow.document.getElementById(
        "close-detail-button"
      );
      if (closeDetailBtn) {
        closeDetailBtn.addEventListener("click", () => {
          closeDetailDrawer();
        });
      }
      // 回到顶部按钮
      const backToTopBtn =
        monitorWindow.document.getElementById("back-to-top-btn");
      const detailPanel =
        monitorWindow.document.getElementById("api-detail-panel");
      if (backToTopBtn && detailPanel) {
        backToTopBtn.addEventListener("click", () => {
          detailPanel.scrollTo({ top: 0, behavior: "smooth" });
        });

        // 监听详情面板滚动事件，显示/隐藏回到顶部按钮
        detailPanel.addEventListener("scroll", () => {
          if (detailPanel.scrollTop > 300) {
            backToTopBtn.style.display = "flex";
          } else {
            backToTopBtn.style.display = "none";
          }
        });
      }

      // API 请求 Tab：↑/↓ 切换选中请求；Esc 关闭抽屉
      monitorWindow.document.addEventListener("keydown", (e) => {
        const activeEl = monitorWindow.document.activeElement;
        const tag = activeEl && activeEl.tagName ? activeEl.tagName.toUpperCase() : "";
        const typing =
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          (activeEl && activeEl.isContentEditable);

        if (e.key === "Escape" && !typing) {
          if (currentlyOpenRequestId != null) {
            e.preventDefault();
            closeDetailDrawer();
          }
          return;
        }

        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        if (typing) return;

        const apiTabEl = monitorWindow.document.getElementById("api-tab");
        if (!apiTabEl || !apiTabEl.classList.contains("active")) return;

        e.preventDefault();
        navigateRequestByArrow(e.key === "ArrowUp" ? "up" : "down");
      });
    };

    // 如果文档已经加载完成，立即执行；否则等待 DOMContentLoaded
    if (
      monitorWindow.document.readyState === "complete" ||
      monitorWindow.document.readyState === "interactive"
    ) {
      // 使用 setTimeout 确保 DOM 已完全解析
      setTimeout(initEventListeners, 0);
    } else {
      monitorWindow.document.addEventListener(
        "DOMContentLoaded",
        initEventListeners
      );
    }

    // 添加自定义消息提示函数到monitorWindow的window对象中
    monitorWindow.window.showMessage = function (
      message,
      type = "success",
      duration = 2000
    ) {
      const doc = monitorWindow.document;

      // 创建消息元素
      const messageEl = doc.createElement("div");
      messageEl.className = "api-message";
      messageEl.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%) translateY(-100%);
            padding: 12px 16px;
            border-radius: 4px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            color: #fff;
            font-size: 14px;
            z-index: 9999;
            transition: all 0.3s ease;
            opacity: 0;
            white-space: nowrap;
        `;

      // 设置不同类型的样式
      if (type === "success") {
        messageEl.style.backgroundColor = "#67c23a";
      } else if (type === "error") {
        messageEl.style.backgroundColor = "#f56c6c";
      } else if (type === "warning") {
        messageEl.style.backgroundColor = "#e6a23c";
      } else if (type === "info") {
        messageEl.style.backgroundColor = "#909399";
      }

      messageEl.textContent = message;
      doc.body.appendChild(messageEl);

      // 显示动画
      setTimeout(() => {
        messageEl.style.transform = "translateX(-50%) translateY(0)";
        messageEl.style.opacity = "1";
      }, 10);

      // 自动消失
      setTimeout(() => {
        messageEl.style.transform = "translateX(-50%) translateY(-100%)";
        messageEl.style.opacity = "0";
        setTimeout(() => {
          if (messageEl.parentNode === doc.body) {
            doc.body.removeChild(messageEl);
          }
        }, 300);
      }, duration);
    };

    // 添加复制到剪贴板函数到monitorWindow的window对象中
    monitorWindow.window.copyToClipboard = function (text) {
      // 确保使用monitorWindow的document
      const doc = monitorWindow.document;

      // 先尝试使用execCommand方式（更可靠，不受焦点限制）
      const textarea = doc.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-999999px";
      textarea.style.top = "-999999px";
      doc.body.appendChild(textarea);
      textarea.focus();
      textarea.select();

      try {
        const successful = doc.execCommand("copy");
        if (successful) {
          // 使用自定义消息提示
          monitorWindow.window.showMessage("复制成功", "success");
        } else {
          throw new Error("execCommand返回失败");
        }
      } catch (err) {
        console.error("复制失败:", err);
        monitorWindow.window.showMessage("复制失败: " + err.message, "error");
      } finally {
        // 确保在操作完成后移除textarea
        setTimeout(() => {
          doc.body.removeChild(textarea);
        }, 100);
      }
    };

    // 监听窗口关闭事件：仅释放引用，不在这里停监控
    // （窗口关闭不应停止网络拦截；监控开关由菜单控制）
    monitorWindow.addEventListener("beforeunload", () => {
      detailViewState = null;
      currentlyOpenRequestId = null;
    });

    // 初始化时全量填充列表与控制台（增量路径不会自动带回历史）
    updateRequestList();
    updateConsoleLogs();
  }

  // ========== ui/base.js ==========
  // 控制台筛选状态（增量渲染与全量过滤共用；提前声明避免 TDZ）
  let consoleFilterType = "all";
  let consoleSearchText = "";

  // 打开/关闭请求详情抽屉（从右向左）
  function openDetailDrawer() {
    if (!monitorWindow || monitorWindow.closed) return;
    const panel = monitorWindow.document.getElementById("api-detail-panel");
    const mask = monitorWindow.document.getElementById("api-detail-mask");
    if (panel) panel.classList.add("open");
    if (mask) mask.classList.add("open");
  }

  function closeDetailDrawer() {
    // 关闭时丢弃详情渲染状态，避免之后对已关闭的抽屉做局部刷新
    detailViewState = null;
    if (!monitorWindow || monitorWindow.closed) {
      currentlyOpenRequestId = null;
      return;
    }
    const panel = monitorWindow.document.getElementById("api-detail-panel");
    const mask = monitorWindow.document.getElementById("api-detail-mask");
    if (panel) panel.classList.remove("open");
    if (mask) mask.classList.remove("open");
    currentlyOpenRequestId = null;
    updateRequestList();
  }

  // 切换标签页 - 暴露到window对象上以便监控窗口访问
  function switchTab(tabName) {
    if (!monitorWindow || monitorWindow.closed) return;

    const apiTab = monitorWindow.document.getElementById("api-tab");
    const consoleTab = monitorWindow.document.getElementById("console-tab");
    const localStorageTab =
      monitorWindow.document.getElementById("localstorage-tab");
    const sessionStorageTab =
      monitorWindow.document.getElementById("sessionstorage-tab");
    const cookieTab = monitorWindow.document.getElementById("cookie-tab");
    const cryptoToolTab =
      monitorWindow.document.getElementById("cryptotool-tab");

    const apiList = monitorWindow.document.getElementById("api-request-list");
    const consolePanel = monitorWindow.document.getElementById("console-panel");
    const localStoragePanel =
      monitorWindow.document.getElementById("localstorage-panel");
    const sessionStoragePanel = monitorWindow.document.getElementById(
      "sessionstorage-panel"
    );
    const cookiePanel = monitorWindow.document.getElementById("cookie-panel");
    const cryptoToolPanel =
      monitorWindow.document.getElementById("cryptotool-panel");
    const apiPanel = apiList ? apiList.parentElement : null;

    // 重置所有标签和面板
    [apiTab, consoleTab, localStorageTab, sessionStorageTab, cookieTab, cryptoToolTab]
      .forEach((el) => el && el.classList.remove("active"));

    // 隐藏所有面板
    if (apiPanel) apiPanel.style.display = "none";
    [consolePanel, localStoragePanel, sessionStoragePanel, cookiePanel, cryptoToolPanel]
      .forEach((el) => el && (el.style.display = "none"));

    // 根据标签名显示对应内容
    if (tabName === "api") {
      apiTab.classList.add("active");
      if (apiPanel) apiPanel.style.display = "flex";
    } else if (tabName === "console") {
      consoleTab.classList.add("active");
      consolePanel.style.display = "flex";
      updateConsoleLogs();
    } else if (tabName === "localstorage") {
      localStorageTab.classList.add("active");
      // storage-panel 依赖 flex 列布局填满高度
      localStoragePanel.style.display = "flex";
      updateLocalStorageDisplay();
    } else if (tabName === "sessionstorage") {
      sessionStorageTab.classList.add("active");
      sessionStoragePanel.style.display = "flex";
      updateSessionStorageDisplay();
    } else if (tabName === "cookie") {
      cookieTab.classList.add("active");
      cookiePanel.style.display = "flex";
      updateCookieDisplay();
    } else if (tabName === "cryptotool") {
      cryptoToolTab.classList.add("active");
      cryptoToolPanel.style.display = "flex";
      updateCryptoToolEnvBadge();
    }
  }

  // 将switchTab函数暴露到window对象上
  window.switchTab = switchTab;

  // 创建 KV 值展示节点（对象 pretty JSON，其它 String；超过 3 行默认折叠）
  const STORAGE_VALUE_COLLAPSE_LINES = 3;

  function createExpandableValue(monitorWindow, value) {
    const isObject = value && typeof value === "object";
    const fullValueText = isObject ? JSON.stringify(value, null, 2) : String(value);
    const lines = fullValueText.split("\n");
    const needsCollapse = lines.length > STORAGE_VALUE_COLLAPSE_LINES;

    const wrapper = monitorWindow.document.createElement("div");
    const pre = monitorWindow.document.createElement("pre");
    pre.style.cssText =
      "margin:0;white-space:pre-wrap;word-break:break-all;font-family:monospace;font-size:12px;";

    if (!needsCollapse) {
      pre.textContent = fullValueText;
      wrapper.appendChild(pre);
      return wrapper;
    }

    const collapsedText =
      lines.slice(0, STORAGE_VALUE_COLLAPSE_LINES).join("\n") + "\n…";
    let expanded = false;
    pre.textContent = collapsedText;
    pre.style.cursor = "pointer";
    pre.title = "点击展开/收起";

    const toggleBtn = monitorWindow.document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = "展开全部";
    toggleBtn.style.cssText =
      "margin-top:4px;padding:2px 8px;font-size:12px;border:1px solid #ddd;border-radius:4px;background:#f5f5f5;color:#333;cursor:pointer;";

    const sync = () => {
      pre.textContent = expanded ? fullValueText : collapsedText;
      toggleBtn.textContent = expanded ? "收起" : "展开全部";
    };

    const toggle = (e) => {
      if (e) e.stopPropagation();
      expanded = !expanded;
      sync();
    };

    pre.addEventListener("click", toggle);
    toggleBtn.addEventListener("click", toggle);

    wrapper.appendChild(pre);
    wrapper.appendChild(toggleBtn);
    return wrapper;
  }

  // 值的类型标签（存储面板用）
  function storageValueKind(value) {
    if (value === null) return { label: "null", cls: "null" };
    if (Array.isArray(value)) return { label: "Array(" + value.length + ")", cls: "array" };
    if (typeof value === "object") {
      return { label: "Object(" + Object.keys(value).length + ")", cls: "object" };
    }
    if (typeof value === "number") return { label: "Number", cls: "number" };
    if (typeof value === "boolean") return { label: "Boolean", cls: "boolean" };
    const text = String(value == null ? "" : value);
    if (looksLikeBase64File(text)) return { label: "Base64", cls: "binary" };
    if (text.length > 200) return { label: "Text(" + text.length + ")", cls: "text" };
    return { label: "String", cls: "text" };
  }

  // 存储面板：单条键值卡片（可折叠 + 复制 + 搜索高亮）
  function buildStorageRow(doc, key, value, contextUrl) {
    const row = doc.createElement("div");
    row.className = "kv-row";

    const head = doc.createElement("div");
    head.className = "kv-head";

    const keyEl = doc.createElement("span");
    keyEl.className = "kv-key";
    keyEl.textContent = key;
    keyEl.title = key;
    head.appendChild(keyEl);

    const kind = storageValueKind(value);
    const kindEl = doc.createElement("span");
    kindEl.className = "kv-kind " + kind.cls;
    kindEl.textContent = kind.label;
    head.appendChild(kindEl);

    const sizeEl = doc.createElement("span");
    sizeEl.className = "kv-size";
    const rawText =
      value && typeof value === "object" ? JSON.stringify(value, null, 2) : String(value == null ? "" : value);
    sizeEl.textContent = formatBytesSize(rawText.length);
    head.appendChild(sizeEl);

    const copyBtn = doc.createElement("button");
    copyBtn.className = "kv-copy";
    copyBtn.textContent = "复制";
    copyBtn.title = "复制该值";
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyTextToMonitor(rawText);
    });
    head.appendChild(copyBtn);

    const toggleEl = doc.createElement("span");
    toggleEl.className = "kv-toggle";
    toggleEl.textContent = "▾";
    head.appendChild(toggleEl);

    const bodyEl = doc.createElement("div");
    bodyEl.className = "kv-body";
    if (value && typeof value === "object") {
      try {
        bodyEl.appendChild(createJsonTree(doc, value, { contextUrl: contextUrl }));
      } catch (e) {
        const pre = doc.createElement("pre");
        pre.textContent = rawText;
        bodyEl.appendChild(pre);
      }
    } else if (typeof value === "string" && isFieldDecryptable(key, value, contextUrl)) {
      // 存储项本身就是敏感字段（如 localStorage.accessToken = 密文）
      const row2 = doc.createElement("div");
      row2.className = "kv-field-wrap";
      const valueSpan = doc.createElement("span");
      valueSpan.className = "jt-string jt-field-cipher";
      valueSpan.textContent = JSON.stringify(value);
      row2.appendChild(valueSpan);

      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "jt-field-btn";
      btn.textContent = "解密";
      btn.title = "解密该敏感字段（" + matchFieldRule(key).label + "）";
      let decrypted = false;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!decrypted) {
          const r = decryptFieldValue(key, value, contextUrl);
          if (!r.ok) {
            btn.textContent = "解密失败";
            btn.className = "jt-field-btn is-error";
            btn.title = r.error;
            appToast(r.error, "error");
            return;
          }
          valueSpan.textContent = JSON.stringify(r.plain);
          valueSpan.className = "jt-string jt-field-plain";
          valueSpan.title = "已解密（" + r.label + "）";
          btn.textContent = "还原";
          btn.className = "jt-field-btn is-plain";
          decrypted = true;
        } else {
          valueSpan.textContent = JSON.stringify(value);
          valueSpan.className = "jt-string jt-field-cipher";
          btn.textContent = "解密";
          btn.className = "jt-field-btn";
          decrypted = false;
        }
      });
      row2.appendChild(btn);
      bodyEl.appendChild(row2);
    } else {
      const pre = doc.createElement("pre");
      pre.textContent = rawText || "(空字符串)";
      if (!rawText) pre.className = "kv-empty-value";
      bodyEl.appendChild(pre);
    }

    const collapsedByDefault = rawText.length > 300;
    if (!collapsedByDefault) row.classList.add("is-open");
    toggleEl.textContent = collapsedByDefault ? "▸" : "▾";

    head.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("button")) return;
      const open = row.classList.toggle("is-open");
      toggleEl.textContent = open ? "▾" : "▸";
    });

    row.appendChild(head);
    row.appendChild(bodyEl);
    row.dataset.search = (key + " " + rawText.slice(0, 500)).toLowerCase();
    return row;
  }

  // 存储面板错误提示（错误信息来自浏览器，走 textContent 避免注入）
  function renderStorageError(contentElement, prefix, error) {
    contentElement.innerHTML = "";
    const box = monitorWindow.document.createElement("div");
    box.style.cssText = "color:#f44336;padding:10px;word-break:break-all;";
    box.textContent = prefix + ": " + (error && error.message ? error.message : String(error));
    contentElement.appendChild(box);
  }

  /**
   * 公共存储面板渲染（LocalStorage / SessionStorage / Cookie 共用）
   * options: { emptyText, note, source }
   */
  function renderKeyValueTable(monitorWindow, contentElement, data, emptyText, options) {
    options = options || {};
    const doc = monitorWindow.document;
    contentElement.innerHTML = "";

    const entries = data && typeof data === "object" ? Object.entries(data) : [];
    if (entries.length === 0) {
      const empty = doc.createElement("div");
      empty.className = "api-empty-state";
      const icon = doc.createElement("div");
      icon.className = "icon";
      icon.textContent = "🗂️";
      const title = doc.createElement("div");
      title.className = "title";
      title.textContent = emptyText || "暂无数据";
      empty.appendChild(icon);
      empty.appendChild(title);
      contentElement.appendChild(empty);
      return;
    }

    // 工具栏：计数 + 搜索
    const bar = doc.createElement("div");
    bar.className = "kv-toolbar";
    const countEl = doc.createElement("span");
    countEl.className = "kv-count";
    countEl.textContent = "共 " + entries.length + " 项";
    bar.appendChild(countEl);

    const searchWrap = doc.createElement("div");
    searchWrap.className = "kv-search";
    const searchInput = doc.createElement("input");
    searchInput.type = "text";
    searchInput.placeholder = "搜索键或值…";
    const clearBtn = doc.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "kv-search-clear";
    clearBtn.textContent = "×";
    clearBtn.title = "清空搜索";
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(clearBtn);
    bar.appendChild(searchWrap);
    contentElement.appendChild(bar);

    if (options.note) {
      const note = doc.createElement("div");
      note.className = "kv-note";
      note.textContent = options.note;
      contentElement.appendChild(note);
    }

    // 存储面板按「当前打开页面」的地址判断用个人还是单位密钥
    const storageContextUrl = currentFieldContextUrl();
    const list = doc.createElement("div");
    list.className = "kv-list";
    entries.forEach(([key, value]) => {
      list.appendChild(buildStorageRow(doc, key, value, storageContextUrl));
    });
    contentElement.appendChild(list);

    const emptySearch = doc.createElement("div");
    emptySearch.className = "kv-no-result";
    emptySearch.textContent = "没有匹配的键值";
    emptySearch.style.display = "none";
    contentElement.appendChild(emptySearch);

    const applyFilter = () => {
      const q = searchInput.value.trim().toLowerCase();
      let shown = 0;
      Array.prototype.forEach.call(list.children, (row) => {
        const hit = !q || (row.dataset.search || "").indexOf(q) !== -1;
        row.style.display = hit ? "" : "none";
        if (hit) shown++;
      });
      emptySearch.style.display = shown === 0 ? "" : "none";
      countEl.textContent = q ? "匹配 " + shown + " / " + entries.length + " 项" : "共 " + entries.length + " 项";
    };
    searchInput.addEventListener("input", applyFilter);
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      applyFilter();
      searchInput.focus();
    });
  }

  // 更新LocalStorage显示
  function updateLocalStorageDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement = monitorWindow.document.getElementById(
        "localstorage-content"
      );

      const localStorageData = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        try {
          localStorageData[key] = JSON.parse(localStorage.getItem(key));
        } catch (e) {
          localStorageData[key] = localStorage.getItem(key);
        }
      }

      renderKeyValueTable(
        monitorWindow,
        contentElement,
        localStorageData,
        "LocalStorage 为空",
        { note: "当前域永久存储；JSON 值已自动解析为可折叠树。" }
      );
    } catch (error) {
      const contentElement = monitorWindow.document.getElementById(
        "localstorage-content"
      );
      renderStorageError(contentElement, "获取 LocalStorage 失败", error);
    }
  }

  // 更新SessionStorage显示
  function updateSessionStorageDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement = monitorWindow.document.getElementById(
        "sessionstorage-content"
      );

      const sessionStorageData = {};
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        try {
          sessionStorageData[key] = JSON.parse(sessionStorage.getItem(key));
        } catch (e) {
          sessionStorageData[key] = sessionStorage.getItem(key);
        }
      }

      renderKeyValueTable(
        monitorWindow,
        contentElement,
        sessionStorageData,
        "SessionStorage 为空",
        { note: "当前标签页会话存储，关闭标签页后清空。" }
      );
    } catch (error) {
      const contentElement = monitorWindow.document.getElementById(
        "sessionstorage-content"
      );
      renderStorageError(contentElement, "获取 SessionStorage 失败", error);
    }
  }

  // 更新Cookie显示
  function updateCookieDisplay() {
    if (!monitorWindow || monitorWindow.closed) return;

    try {
      const contentElement =
        monitorWindow.document.getElementById("cookie-content");

      const cookies = document.cookie.split(";");
      const cookieData = {};

      cookies.forEach((cookie) => {
        const parts = cookie.split("=");
        if (parts.length >= 2) {
          const key = parts[0].trim();
          const value = parts.slice(1).join("=").trim();
          try {
            // 尝试解码并解析JSON
            const decodedValue = decodeURIComponent(value);
            try {
              cookieData[key] = JSON.parse(decodedValue);
            } catch (e) {
              cookieData[key] = decodedValue;
            }
          } catch (e) {
            cookieData[key] = value;
          }
        }
      });

      renderKeyValueTable(monitorWindow, contentElement, cookieData, "Cookie 为空", {
        note: "仅显示可被脚本读取的 Cookie（HttpOnly 不可见）。",
      });
    } catch (error) {
      const contentElement =
        monitorWindow.document.getElementById("cookie-content");
      renderStorageError(contentElement, "获取 Cookie 失败", error);
    }
  }

  // 构建单条控制台日志 DOM 节点
  // 控制台日志类型配色（与 DevTools 语义对齐）
  const CONSOLE_TYPE_STYLE = {
    log: { cls: "log", label: "LOG" },
    info: { cls: "info", label: "INFO" },
    warn: { cls: "warn", label: "WARN" },
    error: { cls: "error", label: "ERROR" },
    debug: { cls: "debug", label: "DEBUG" },
    trace: { cls: "debug", label: "TRACE" },
    table: { cls: "info", label: "TABLE" },
    dir: { cls: "info", label: "DIR" },
    dirxml: { cls: "info", label: "DIRXML" },
    group: { cls: "debug", label: "GROUP" },
    groupCollapsed: { cls: "debug", label: "GROUP" },
    groupEnd: { cls: "debug", label: "END" },
    time: { cls: "debug", label: "TIME" },
    timeEnd: { cls: "debug", label: "TIME" },
    timeLog: { cls: "debug", label: "TIME" },
    count: { cls: "debug", label: "COUNT" },
    countReset: { cls: "debug", label: "COUNT" },
    assert: { cls: "error", label: "ASSERT" },
    clear: { cls: "debug", label: "CLEAR" },
    profile: { cls: "debug", label: "PROFILE" },
    profileEnd: { cls: "debug", label: "PROFILE" },
    timeStamp: { cls: "debug", label: "STAMP" },
  };

  function buildConsoleLogElement(log) {
    const doc = monitorWindow.document;
    const style = CONSOLE_TYPE_STYLE[log.type] || { cls: "log", label: String(log.type || "LOG").toUpperCase() };
    const logElement = doc.createElement("div");
    logElement.className = `console-log ${style.cls}`;

    const head = doc.createElement("div");
    head.className = "console-log-head";

    const badge = doc.createElement("span");
    badge.className = "console-type";
    badge.textContent = style.label;
    head.appendChild(badge);

    const timeSpan = doc.createElement("span");
    timeSpan.className = "console-time";
    timeSpan.textContent = log.timestamp;
    head.appendChild(timeSpan);

    const copyBtn = doc.createElement("button");
    copyBtn.className = "console-copy";
    copyBtn.textContent = "复制";
    copyBtn.title = "复制该条日志";
    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyTextToMonitor(log.content);
    });
    head.appendChild(copyBtn);

    const contentSpan = doc.createElement("span");
    contentSpan.className = "console-content";
    contentSpan.textContent = log.content;

    logElement.appendChild(head);
    logElement.appendChild(contentSpan);
    return logElement;
  }

  // 增量追加控制台日志（批量；超 CONSOLE_VIEW_MAX 删最旧）
  // 仅过滤新插入的节点，且只有用户本来就停在底部时才自动滚动，
  // 避免高频日志页面 O(n²) 过滤 + 上翻查看时被不断拉回底部。
  function appendConsoleLogEntries(logs) {
    if (typeof monitorWindow === "undefined" || !monitorWindow || monitorWindow.closed) {
      return;
    }
    const consolePanel = monitorWindow.document.getElementById("console-logs");
    if (!consolePanel || !logs || !logs.length) return;

    const nearBottom =
      consolePanel.scrollHeight - consolePanel.scrollTop - consolePanel.clientHeight < 40;
    const totalEl = monitorWindow.document.getElementById("console-total");

    logs.forEach((log) => {
      const entry = buildConsoleLogElement(log);
      consolePanel.appendChild(entry);
      if (!consoleRowMatchesFilter(entry)) entry.style.display = "none";
    });
    while (consolePanel.children.length > CONSOLE_VIEW_MAX) {
      consolePanel.removeChild(consolePanel.firstChild);
    }
    updateConsoleTotal(totalEl, consolePanel);
    if (nearBottom) consolePanel.scrollTop = consolePanel.scrollHeight;
  }

  // 单条控制台日志是否命中当前筛选（供增量渲染使用）
  function consoleRowMatchesFilter(row) {
    const type = (row.className.match(/console-log\s+(\w+)/) || [])[1] || "log";
    let typeOk = consoleFilterType === "all";
    if (!typeOk) {
      if (consoleFilterType === "error") typeOk = type === "error";
      else if (consoleFilterType === "warn") typeOk = type === "warn";
      else if (consoleFilterType === "info") typeOk = type === "info";
      else if (consoleFilterType === "log") typeOk = type === "log";
    }
    const q = consoleSearchText.trim().toLowerCase();
    const textOk = !q || (row.textContent || "").toLowerCase().indexOf(q) !== -1;
    return typeOk && textOk;
  }

  // 更新控制台计数文案
  function updateConsoleTotal(totalEl, consolePanel) {
    if (!totalEl) return;
    const rows = consolePanel.children.length;
    let shown = 0;
    Array.prototype.forEach.call(consolePanel.children, (row) => {
      if (row.style.display !== "none") shown++;
    });
    const filtered = consoleSearchText.trim() || consoleFilterType !== "all";
    totalEl.textContent = filtered ? "匹配 " + shown + " / " + rows : "共 " + rows + " 条";
  }

  // 全量重建控制台日志显示（切换 Tab / 清空历史时使用）
  function updateConsoleLogs() {
    if (typeof monitorWindow === "undefined" || !monitorWindow || monitorWindow.closed) {
      return;
    }

    const consolePanel = monitorWindow.document.getElementById("console-logs");
    if (!consolePanel) return;

    consolePanel.innerHTML = "";
    // 全量重建已包含内存里的全部日志（含尚未渲染的批次），
    // 清空待渲染缓冲，避免随后的批量追加产生重复行。
    pendingConsoleLogs = [];
    const recentLogs = consoleLogs.slice(-CONSOLE_VIEW_MAX);
    recentLogs.forEach((log) => {
      consolePanel.appendChild(buildConsoleLogElement(log));
    });
    applyConsoleFilter();
    consolePanel.scrollTop = consolePanel.scrollHeight;
  }

  // 控制台筛选：类型 + 关键字（作用于已渲染的 DOM，避免重建）
  function applyConsoleFilter() {
    if (!monitorWindow || monitorWindow.closed) return;
    const doc = monitorWindow.document;
    const logs = doc.getElementById("console-logs");
    if (!logs) return;
    const totalEl = doc.getElementById("console-total");
    const rows = Array.prototype.slice.call(logs.children);
    rows.forEach((row) => {
      row.style.display = consoleRowMatchesFilter(row) ? "" : "none";
    });
    updateConsoleTotal(totalEl, logs);
  }

  // 获取当前域名的唯一标识
  function getDomainKey() {
    try {
      const url = new URL(window.location.href);
      // 返回域名作为键，去除www前缀（如果有）
      return url.hostname.replace(/^www\./, "");
    } catch (e) {
      console.error("获取域名失败:", e);
      return "default-domain";
    }
  }

  // 从存储恢复监控状态 - 根据当前域名
  function restoreMonitoringState() {
    const domainKey = getDomainKey();
    const savedState = GM_getValue(`apiMonitorEnabled_${domainKey}`, false);
    isMonitoring = savedState;
    console.log(`已恢复${domainKey}的监控状态:`, isMonitoring);
  }

  // 初始化用户脚本菜单
  function initializeMenu() {
    GM_registerMenuCommand("切换API监控", function () {
      toggleMonitoring();
    });
    GM_registerMenuCommand("设置", function () {
      openSettingsDialog();
    });
  }

  // 切换监控状态 - 根据当前域名保存状态
  function toggleMonitoring() {
    const domainKey = getDomainKey();

    if (!isMonitoring) {
      // 开始监控
      isMonitoring = true;
      GM_setValue(`apiMonitorEnabled_${domainKey}`, true);
      console.log(`开始监控${domainKey}的API请求`);
      // 创建监控窗口，但尝试在后台打开
      createMonitorWindow();
      if (monitorWindow) {
        try {
          monitorWindow.blur();
          window.focus();
        } catch (e) {
          console.log("无法在后台打开窗口");
        }
      }
      startMonitoring();
      // 更新状态提示图标
      updateStatusIconVisuals();
    } else {
      // 停止监控
      isMonitoring = false;
      GM_setValue(`apiMonitorEnabled_${domainKey}`, false);
      console.log(`停止监控${domainKey}的API请求`);
      // 关闭监控窗口
      if (monitorWindow && !monitorWindow.closed) {
        monitorWindow.close();
        monitorWindow = null;
      }
      stopMonitoring();
      // 更新状态提示图标
      updateStatusIconVisuals();
    }
  }

  // 获取保存的监控关键字列表
  function getMonitorKeywords() {
    const saved = GM_getValue("apiMonitorKeywords", "");
    // 如果没有保存的关键字，使用默认值
    if (!saved) {
      const defaultKeywords = ["has-pss-cw-local", "hsa-pss-pw"];
      GM_setValue("apiMonitorKeywords", defaultKeywords.join(","));
      monitorKeywords = defaultKeywords;
      return defaultKeywords;
    }
    monitorKeywords = saved
      .split(",")
      .map((keyword) => keyword.trim())
      .filter((keyword) => keyword.length > 0);
    return monitorKeywords;
  }

  // ========== ui/settings.js ==========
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

  // ========== ui/cryptotool.js ==========
  // ========== 加解密工具 Tab ==========
  // 两个场景分开，输入与明文各占一块：
  //   请求：请求密文 → 请求明文（也可把明文加密为信封，结果显示在本区）
  //   返回：必须同时提供「请求密文」与「返回密文」→ 返回明文
  //         返回复用请求的会话密钥，单独一个返回体无法还原，因此强制双输入。
  // 该 Tab 属于手动操作，不受设置里的「自动解密」开关影响。

  let cryptoToolRefs = null;
  // 记录「产出该明文时对应的输入」，输入变化后标记结果已过期（不直接清空，避免误删）
  const cryptoToolSource = { request: "", response: "" };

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

  // 输出到指定明文块（JSON 自动缩进）
  function writeCryptoToolOutput(side, text, mode, label, source) {
    if (source) cryptoToolSource[side] = source;
    const outEl = side === "response" ? cryptoToolRefs.responseOutput : cryptoToolRefs.requestOutput;
    const badgeEl =
      side === "response" ? cryptoToolRefs.responseResultBadge : cryptoToolRefs.requestResultBadge;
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
    outEl.value = outputText;
    badgeEl.textContent = label || "";
    badgeEl.className =
      "cryptotool-badge" +
      (mode === "decrypt" ? " is-decrypt" : mode === "encrypt" ? " is-encrypt" : "");
  }

  function clearCryptoToolOutput(side) {
    if (side === "response") {
      cryptoToolRefs.responseOutput.value = "";
      cryptoToolRefs.responseResultBadge.textContent = "";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge";
      cryptoToolSource.response = "";
    } else {
      cryptoToolRefs.requestOutput.value = "";
      cryptoToolRefs.requestResultBadge.textContent = "";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge";
      cryptoToolSource.request = "";
      // 加密态标题复位
      if (cryptoToolRefs.requestResultTitle) {
        cryptoToolRefs.requestResultTitle.textContent = "请求明文";
      }
    }
  }

  // 输入变化后，若旧明文对应的输入已不同，打上「已过期」标记
  function markCryptoToolStale() {
    if (!cryptoToolRefs) return;
    if (
      cryptoToolRefs.requestOutput.value &&
      cryptoToolSource.request &&
      cryptoToolRefs.requestInput.value.trim() !== cryptoToolSource.request
    ) {
      cryptoToolRefs.requestResultBadge.textContent = "已过期 · 输入已变更";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-stale";
    }
    if (
      cryptoToolRefs.responseOutput.value &&
      cryptoToolSource.response &&
      cryptoToolRefs.requestInput.value.trim() + "\u0000" + cryptoToolRefs.responseInput.value.trim() !==
        cryptoToolSource.response
    ) {
      cryptoToolRefs.responseResultBadge.textContent = "已过期 · 输入已变更";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge is-stale";
    }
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

  // 【请求】解密：结果写入「请求明文」块
  function runRequestDecrypt() {
    clearCryptoToolOutput("request");
    const r = decryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      cryptoToolRefs.requestResultBadge.textContent = "失败";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    writeCryptoToolOutput(
      "request",
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : ""),
      cryptoToolRefs.requestInput.value.trim()
    );
    setCryptoToolStatus(
      "请求解密成功（timestamp=" +
        r.session.timestamp +
        "）。解对应返回体时，请保留左侧请求密文不要清空。",
      "ok"
    );
  }

  // 【请求】加密：结果（信封密文）写入「请求明文」位置，标题临时改为「请求密文」
  function runRequestEncrypt() {
    clearCryptoToolOutput("request");
    const r = encryptRequestInput(cryptoToolRefs.requestInput.value);
    if (!r.ok) {
      cryptoToolRefs.requestResultBadge.textContent = "失败";
      cryptoToolRefs.requestResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    if (cryptoToolRefs.requestResultTitle) {
      cryptoToolRefs.requestResultTitle.textContent = "加密结果";
    }
    writeCryptoToolOutput(
      "request",
      r.output,
      "encrypt",
      "已加密 · " + (r.env === "prod" ? "生产公钥" : "测试公钥"),
      cryptoToolRefs.requestInput.value.trim()
    );
    setCryptoToolStatus("加密成功。上方为请求信封 JSON，可直接用于抓包对比或接口调试。", "ok");
  }

  // 【返回】解密：请求 + 返回 → 返回明文块
  function runResponseDecrypt() {
    clearCryptoToolOutput("response");
    const r = decryptResponseInput(
      cryptoToolRefs.requestInput.value,
      cryptoToolRefs.responseInput.value
    );
    if (!r.ok) {
      cryptoToolRefs.responseResultBadge.textContent = "失败";
      cryptoToolRefs.responseResultBadge.className = "cryptotool-badge is-failed";
      setCryptoToolStatus(r.error, "error");
      return;
    }
    writeCryptoToolOutput(
      "response",
      r.plain,
      "decrypt",
      "已解密" + (r.signer && r.signer.label ? " · " + r.signer.label : ""),
      // 返回的明文同时依赖左侧请求密文，两侧任一变化都视为过期
      cryptoToolRefs.requestInput.value.trim() + "\u0000" + cryptoToolRefs.responseInput.value.trim()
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
      requestOutput: doc.getElementById("cryptotool-request-output"),
      responseOutput: doc.getElementById("cryptotool-response-output"),
      requestResultTitle: doc.getElementById("cryptotool-request-result-title"),
      requestResultBadge: doc.getElementById("cryptotool-request-result-badge"),
      responseResultBadge: doc.getElementById("cryptotool-response-result-badge"),
      status: doc.getElementById("cryptotool-status"),
      runDecrypt: doc.getElementById("cryptotool-request-decrypt"),
      runEncrypt: doc.getElementById("cryptotool-request-encrypt"),
      runResponse: doc.getElementById("cryptotool-response-decrypt"),
      requestCopy: doc.getElementById("cryptotool-request-copy"),
      requestSwap: doc.getElementById("cryptotool-request-swap"),
      responseCopy: doc.getElementById("cryptotool-response-copy"),
      responseSwap: doc.getElementById("cryptotool-response-swap"),
      clear: doc.getElementById("cryptotool-clear"),
    };
    if (!cryptoToolRefs.requestInput || !cryptoToolRefs.requestOutput) return;

    cryptoToolRefs.requestInput.addEventListener("input", () => {
      syncRequestBadge();
      syncResponseBadge();
      markCryptoToolStale();
    });
    cryptoToolRefs.responseInput.addEventListener("input", () => {
      syncResponseBadge();
      markCryptoToolStale();
    });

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

    // 每个结果块自己的「复制 / → 输入」
    const bindResultActions = (side, copyEl, swapEl, inputEl) => {
      const outEl = side === "response" ? cryptoToolRefs.responseOutput : cryptoToolRefs.requestOutput;
      copyEl.addEventListener("click", () => {
        if (!outEl.value) {
          setCryptoToolStatus("结果为空，没有可复制的内容", "error");
          return;
        }
        copyTextToMonitor(outEl.value);
        setCryptoToolStatus("已复制" + (side === "response" ? "返回明文" : "请求明文"), "ok");
      });
      swapEl.addEventListener("click", () => {
        if (!outEl.value) {
          setCryptoToolStatus("结果为空，没有可交换的内容", "error");
          return;
        }
        inputEl.value = outEl.value;
        clearCryptoToolOutput(side);
        syncRequestBadge();
        syncResponseBadge();
        setCryptoToolStatus(
          "已将结果移到" + (side === "response" ? "「返回」" : "「请求」") + "输入框",
          ""
        );
      });
    };
    bindResultActions(
      "request",
      cryptoToolRefs.requestCopy,
      cryptoToolRefs.requestSwap,
      cryptoToolRefs.requestInput
    );
    bindResultActions(
      "response",
      cryptoToolRefs.responseCopy,
      cryptoToolRefs.responseSwap,
      cryptoToolRefs.responseInput
    );

    cryptoToolRefs.clear.addEventListener("click", () => {
      cryptoToolRefs.requestInput.value = "";
      cryptoToolRefs.responseInput.value = "";
      clearCryptoToolOutput("request");
      clearCryptoToolOutput("response");
      syncRequestBadge();
      syncResponseBadge();
      setCryptoToolStatus("", "");
    });

    syncRequestBadge();
    syncResponseBadge();
    updateCryptoToolEnvBadge();
    setCryptoToolStatus("", "");
  }

  // ========== capture.js ==========
  // ========== 请求采集辅助（归一化 URL / Header / Body） ==========

  // fetch 的入参可能是 Request 对象；统一取字符串 URL
  function normalizeRequestUrl(input) {
    if (typeof input === "string") return input;
    if (!input) return "";
    if (input.url) return String(input.url);
    try {
      return String(input);
    } catch (e) {
      return "";
    }
  }

  // Headers 实例 / 数组 / 普通对象 → 普通对象
  function headersToPlainObject(headers) {
    const out = {};
    if (!headers) return out;
    try {
      if (typeof headers.forEach === "function" && typeof headers.get === "function") {
        headers.forEach((value, key) => {
          out[key] = value;
        });
        return out;
      }
      if (Array.isArray(headers)) {
        headers.forEach((pair) => {
          if (pair && pair.length >= 2) out[String(pair[0])] = String(pair[1]);
        });
        return out;
      }
      if (typeof headers === "object") {
        Object.keys(headers).forEach((key) => {
          const value = headers[key];
          out[key] = value == null ? "" : String(value);
        });
      }
    } catch (e) {
      /* 无法读取时返回已采集部分 */
    }
    return out;
  }

  /**
   * 详情页按需解密：直接从已保存的「请求体信封」现场解出会话密钥，
   * 再用它解「响应体」。不在采集阶段做，避免异步时序与性能开销。
   *
   * 返回 { session, request, response }
   *   session  — { key, version, timestamp } 或 null（无法解出时）
   *   request  — 请求体解密结果
   *   response — 响应体解密结果（依赖 session）
   */

  // 请求体归一化：FormData/URLSearchParams 转字符串，二进制转描述
  function normalizeRequestBody(body) {
    if (body == null) return null;
    if (typeof body === "string") return body;
    if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
      return body.toString();
    }
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      const lines = [];
      body.forEach((value, key) => {
        if (typeof value === "string") lines.push(key + "=" + encodeURIComponent(value));
        else lines.push(key + "=" + encodeURIComponent("[File] " + (value && value.name ? value.name : "")));
      });
      return lines.join("&");
    }
    if (typeof Blob !== "undefined" && body instanceof Blob) {
      return "[Blob] " + (body.type || "application/octet-stream") + " · " + formatBytesSize(body.size);
    }
    if (typeof ArrayBuffer !== "undefined" && (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) {
      const size = body.byteLength != null ? body.byteLength : body.length;
      return "[Binary] " + formatBytesSize(size);
    }
    if (typeof Document !== "undefined" && body instanceof Document) {
      return "[Document] " + (body.documentElement && body.documentElement.outerHTML ? body.documentElement.outerHTML.slice(0, 500) : "");
    }
    try {
      return JSON.stringify(body);
    } catch (e) {
      return String(body);
    }
  }

  // 响应体安全解析：text → JSON；超长截断标记
  function parseResponseText(text) {
    const raw = typeof text === "string" ? text : String(text == null ? "" : text);
    if (!raw) return { truncated: false, value: "" };
    // 先按原文解析：加密响应必须先拿到完整 JSON 才能解出 encData，
    // 若先截断会得到不完整字符串，导致“缺会话密钥/无法解密”。
    try {
      const parsed = JSON.parse(raw);
      return { truncated: false, value: parsed };
    } catch (e) {
      /* 非 JSON，按文本处理 */
    }
    if (raw.length > RESPONSE_BODY_MAX_CHARS) {
      return {
        truncated: true,
        value:
          raw.slice(0, RESPONSE_BODY_MAX_CHARS) +
          "\n\n[响应体过大，已截断展示，原文 " +
          raw.length +
          " 字符]",
      };
    }
    return { truncated: false, value: raw };
  }

  // ---- XHR 采集辅助：每份 capture 独立绑定，避免实例复用时串到别的请求 ----

  // 读取响应头（line 可能没有空格，如 "x-a:1"）
  function readXhrResponseHeaders(xhr) {
    const headers = {};
    let raw = "";
    try {
      raw = xhr.getAllResponseHeaders() || "";
    } catch (e) {
      raw = "";
    }
    raw.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      const idx = line.indexOf(":");
      if (idx === -1) return;
      const key = line.slice(0, idx).trim();
      if (key) headers[key] = line.slice(idx + 1).trim();
    });
    return headers;
  }

  // 结算一份 XHR 采集并入库；_finished 保证只结算一次
  // （_listed 由 addRequestToList 管理，表示「是否已进入历史列表」）
  function finishXhrCapture(xhr, capture, status, body) {
    if (!capture || capture._finished) return;
    capture._finished = true;
    capture.status = status;
    capture.duration = performance.now() - capture._startTime;
    if (body !== undefined) {
      capture.responseBody = body;
    } else {
      let raw = "";
      try {
        raw = xhr.responseType === "json"
          ? JSON.stringify(xhr.response)
          : xhr.responseText || "";
      } catch (e) {
        raw = "";
      }
      capture.responseBody = parseResponseText(raw || "").value;
    }
    // 响应头阶段可能已入列（readyState 2），此时只更新内容，避免重复入库
    if (capture._listed) {
      updateRequestInList(capture);
    } else {
      addRequestToList(capture);
    }
  }

  // 解绑实例上的采集监听器并返回被解绑的 capture（可能为 null）
  function detachXhrCapture(xhr) {
    const state = xhr._apiMonXhr;
    if (!state) return null;
    Object.keys(state.listeners).forEach(function (type) {
      try {
        xhr.removeEventListener(type, state.listeners[type]);
      } catch (e) {
        /* 忽略解绑失败 */
      }
    });
    xhr._apiMonXhr = null;
    if (xhr._requestInfo === state.capture) xhr._requestInfo = null;
    return state.capture;
  }

  // open() 会中止该实例上进行中的请求：被解绑且尚未结算的旧 capture
  // 按中止入库，避免记录丢失；已结算（含正常完成）的不再重复入库。
  function settleAbortedXhrCapture(xhr, capture) {
    if (!capture || !capture._sent || capture._finished) return;
    finishXhrCapture(xhr, capture, "ABORT", "[XHR中止]");
  }

  // 检查URL是否包含任一监控关键字
  function shouldMonitorUrl(url) {
    const target = normalizeRequestUrl(url);
    if (!target) return false;
    // 如果监控关键字列表为空，获取保存的列表
    if (monitorKeywords.length === 0) {
      getMonitorKeywords();
    }
    // 检查URL是否包含任一监控关键字
    return monitorKeywords.some((keyword) => target.includes(keyword));
  }

  // 开始监控
  function startMonitoring() {
    console.log("开始监控API请求");

    // 拦截fetch请求
    window.fetch = function (input, init) {
      if (!isMonitoring) return originalFetch.apply(this, arguments);

      const url = normalizeRequestUrl(input);
      if (!shouldMonitorUrl(url)) return originalFetch.apply(this, arguments);

      // Request 对象与 init 参数合并取值
      const isRequest = typeof Request !== "undefined" && input instanceof Request;
      const requestInfo = {
        id: Date.now() + Math.random().toString(36).substr(2, 9),
        url: url,
        method: (init && init.method) || (isRequest && input.method) || "GET",
        timestamp: new Date().toLocaleString(),
        headers: headersToPlainObject((init && init.headers) || (isRequest && input.headers)),
        requestBody: null,
        responseBody: null,
        status: null,
        responseHeaders: null,
        duration: null,
      };

      // 请求体：init.body 优先，其次 Request.clone().text()
      if (init && init.body != null) {
        requestInfo.requestBody = normalizeRequestBody(init.body);
        // 采集阶段不做解密：打开详情时再按需解（避免异步时序问题）

      } else if (isRequest && input.method && input.method.toUpperCase() !== "GET") {
        try {
          input
            .clone()
            .text()
            .then((text) => {
              if (text) {
                requestInfo.requestBody = text;
                // 已上屏时补刷详情（保留滚动位置）
                if (currentlyOpenRequestId === requestInfo.id) {
                  showRequestDetails(requestInfo, { force: true });
                }
              }
            })
            .catch(() => {});
        } catch (e) {
          /* 无法读取请求体时忽略 */
        }
      }

      const startTime = performance.now();

      return originalFetch
        .apply(this, arguments)
        .then((response) => {
          requestInfo.status = response.status;
          requestInfo.duration = performance.now() - startTime;

          // 获取响应头
          requestInfo.responseHeaders = headersToPlainObject(response.headers);

          // 先上屏：拿到响应头就入库（非 2xx、流式响应、响应体迟迟读不完时也不会缺记录）
          requestInfo.responseBody = null;
          addRequestToList(requestInfo);

          // 克隆响应以便读取 body（先 text 再 JSON.parse，兼容非 JSON）。
          // clone 失败属于「响应体采集失败」，不能冒泡到外层 catch，
          // 否则会把已经成功上屏的 2xx 记录改成 ERROR（且 _listed 去重后 UI 不更新）。
          let clonedResponse = null;
          try {
            clonedResponse = response.clone();
          } catch (e) {
            requestInfo.responseBody = "[无法克隆响应体]";
            updateRequestInList(requestInfo);
            return response;
          }
          clonedResponse
            .text()
            .then((text) => {
              const parsed = parseResponseText(text);
              requestInfo.responseBody = parsed.value;
              updateRequestInList(requestInfo);
            })
            .catch(() => {
              requestInfo.responseBody = "[无法解析响应体]";
              updateRequestInList(requestInfo);
            });

          return response;
        })
        .catch((error) => {
          // 这里只会收到原始 fetch 失败（或上游 .then 的意外异常）。
          // 若记录已经上屏，必须原地更新，不能只调用 addRequestToList（会被 _listed 直接忽略）。
          requestInfo.status = "ERROR";
          // 提供更详细的错误信息
          const errorMessage = error?.message || "[未知Fetch错误]";
          requestInfo.responseBody = `[Fetch错误] ${errorMessage}`;
          requestInfo.duration = performance.now() - startTime;
          if (requestInfo._listed) {
            updateRequestInList(requestInfo);
          } else {
            addRequestToList(requestInfo);
          }
          // 同时将错误信息添加到控制台
          addConsoleLog("error", `Fetch错误: ${errorMessage}`, requestInfo.url);
          throw error;
        });
    };

    // 拦截XMLHttpRequest请求
    // 关键：每次 open 都生成独立的 capture，监听器直接绑定该 capture。
    // 业务复用同一个 XHR 实例（先发 A、再发 B）时，若监听器读取实例上的
    // this._requestInfo，会把 B 的请求体/响应体写进 A 的记录，造成错配。
    XMLHttpRequest.prototype.open = function (method, url) {
      const xhr = this;

      // open() 会终止该实例上进行中的请求：先解绑旧监听器，再调用原方法。
      // 旧 capture 此时仍是完整独立的对象，不会读到新请求的字段。
      const previous = detachXhrCapture(xhr);
      const result = originalXHROpen.apply(this, arguments);
      settleAbortedXhrCapture(xhr, previous);

      if (!isMonitoring || !shouldMonitorUrl(url)) {
        return result;
      }

      const capture = {
        id: Date.now() + Math.random().toString(36).substr(2, 9),
        url: normalizeRequestUrl(url),
        method: method,
        timestamp: new Date().toLocaleString(),
        headers: {},
        requestBody: null,
        responseBody: null,
        status: null,
        responseHeaders: null,
        duration: null,
        _startTime: performance.now(),
        _sent: false,
        _listed: false,
      };

      // 拦截 setRequestHeader（每个实例只包裹一次，避免重复 open 时嵌套）
      if (!xhr._wrappedSetRequestHeader) {
        xhr._wrappedSetRequestHeader = true;
        const originalSetRequestHeader = xhr.setRequestHeader;
        xhr.setRequestHeader = function (header, value) {
          if (this._requestInfo) this._requestInfo.headers[header] = value;
          return originalSetRequestHeader.call(this, header, value);
        };
      }

      // 旁路采集：addEventListener 不覆盖业务 onload/onerror
      const listeners = {
        // 响应头到达即上屏：错误响应体很慢或页面随即跳转时，
        // 只等 load 会整条丢失（403/429/503 常见）
        readystatechange: function () {
          if (!capture._sent || capture._listed || xhr.readyState !== 2) return;
          capture.status = xhr.status;
          capture.duration = performance.now() - capture._startTime;
          capture.responseHeaders = readXhrResponseHeaders(xhr);
          capture.responseBody = null;
          addRequestToList(capture);
        },
        load: function () {
          if (!capture._sent) return;
          capture.responseHeaders = readXhrResponseHeaders(xhr);
          finishXhrCapture(xhr, capture, xhr.status);
        },
        error: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "ERROR", "[XHR错误] [XHR网络错误]");
          addConsoleLog("error", "XHR错误: [XHR网络错误]", capture.url);
        },
        timeout: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "TIMEOUT", "[XHR超时]");
        },
        abort: function () {
          if (!capture._sent) return;
          finishXhrCapture(xhr, capture, "ABORT", "[XHR中止]");
        },
      };

      Object.keys(listeners).forEach(function (type) {
        xhr.addEventListener(type, listeners[type]);
      });

      xhr._apiMonXhr = { capture: capture, listeners: listeners };
      xhr._requestInfo = capture;
      return result;
    };

    XMLHttpRequest.prototype.send = function (body) {
      const state = this._apiMonXhr;
      if (isMonitoring && state && state.capture) {
        state.capture._sent = true;
        state.capture.requestBody = normalizeRequestBody(body);
        // 采集阶段不做解密：打开详情时再按需解
      }
      return originalXHRSend.apply(this, arguments);
    };

    // 注意：控制台方法已经在脚本初始化时被拦截，这里不需要重复拦截
    // 确保控制台日志能够继续被捕获
    console.log(`监控已为${getDomainKey()}启动，控制台日志将继续被捕获`);
  }

  // 停止监控
  function stopMonitoring() {
    // 恢复原始方法
    window.fetch = originalFetch;
    XMLHttpRequest.prototype.open = originalXHROpen;
    XMLHttpRequest.prototype.send = originalXHRSend;

    // 注意：不再恢复原始console方法，以确保始终捕获控制台日志
    // 但仍然记录停止监控的日志
    console.log(`监控已为${getDomainKey()}停止，但控制台日志仍将被捕获`);
  }

  // ========== list.js ==========
  // 单条历史序列化：超长 body 截断为前缀 + 标注；内存 requestHistory 保持完整
  // 注意：截断后仍是字符串，恢复历史时详情页可正常按文本展示
  function serializeHistoryItem(item) {
    const copy = { ...item };
    const truncate = (val) => {
      if (typeof val === "string") {
        if (val.length <= BODY_PERSIST_MAX_CHARS) return val;
        return (
          val.slice(0, BODY_PERSIST_MAX_CHARS) +
          `\n\n[已省略，原始长度 ${val.length} 字符]`
        );
      }
      if (val && typeof val === "object") {
        try {
          const s = JSON.stringify(val);
          if (s.length > BODY_PERSIST_MAX_CHARS) {
            // 必须返回截断后的字符串：原实现虽检测了长度却仍返回完整对象，
            // 导致 obj 形态的明文/密文根本不截断。
            return (
              s.slice(0, BODY_PERSIST_MAX_CHARS) +
              `\n\n[已省略，原始长度 ${s.length} 字符]`
            );
          }
        } catch (e) {}
      }
      return val;
    };
    copy.requestBody = truncate(copy.requestBody);
    copy.responseBody = truncate(copy.responseBody);
    // 解密明文随历史一起落盘：重新打开页面后无需会话密钥也能查看明文
    if (copy.requestBodyPlain != null) copy.requestBodyPlain = truncate(copy.requestBodyPlain);
    if (copy.responseBodyPlain != null) copy.responseBodyPlain = truncate(copy.responseBodyPlain);
    // 去掉仅用于采集去重/中止结算的运行时字段，避免落盘后干扰恢复
    delete copy._sent;
    delete copy._finished;
    delete copy._listed;
    delete copy._startTime;
    // 解密缓存含会话密钥与完整明文，绝不能落盘（恢复时会重新按需解密）；
    // _decryptSession 里的 RSA 私钥字段含 BigInt，序列化会直接抛错，必须剔除。
    delete copy._decryptCache;
    delete copy._decryptSession;
    // 已省略的条目在恢复后提示
    copy._persisted = true;
    return copy;
  }

  // 单条序列化结果缓存：仅当 请求体/响应体/明文 的引用变化时才重新序列化。
  // 历史 100 条、body 各 50KB 时，全量 stringify 每次可达数 MB，流量大时会周期性卡顿。
  const historyItemJsonCache = new WeakMap();

  function serializeHistoryForPersist(history) {
    const parts = [];
    let totalChars = 0;
    let budgetExceeded = false;
    for (let i = 0; i < history.length; i++) {
      const item = history[i];
      if (!item || typeof item !== "object") {
        parts.push("null");
        continue;
      }
      const cached = historyItemJsonCache.get(item);
      let json = null;
      if (
        cached &&
        cached.status === item.status &&
        cached.duration === item.duration &&
        cached.requestBody === item.requestBody &&
        cached.responseBody === item.responseBody &&
        cached.requestBodyPlain === item.requestBodyPlain &&
        cached.responseBodyPlain === item.responseBodyPlain &&
        cached.headers === item.headers &&
        cached.responseHeaders === item.responseHeaders
      ) {
        json = cached.json;
      }
      if (json == null) {
        try {
          json = JSON.stringify(serializeHistoryItem(item));
        } catch (e) {
          json = "null";
        }
        historyItemJsonCache.set(item, {
          status: item.status,
          duration: item.duration,
          requestBody: item.requestBody,
          responseBody: item.responseBody,
          requestBodyPlain: item.requestBodyPlain,
          responseBodyPlain: item.responseBodyPlain,
          headers: item.headers,
          responseHeaders: item.responseHeaders,
          json: json,
        });
      }

      // 总预算保护：累计超过预算后，后续条目只保留精简摘要（最近的在最前，优先保留）
      totalChars += json.length;
      if (!budgetExceeded && totalChars > HISTORY_PERSIST_TOTAL_MAX_CHARS) {
        budgetExceeded = true;
        // 当前这条本身已超预算：替换为精简版，避免单条就撑爆存储
        if (json.length > BODY_PERSIST_MAX_CHARS) {
          try {
            json = JSON.stringify({
              id: item.id,
              url: item.url,
              method: item.method,
              status: item.status,
              duration: item.duration,
              timestamp: item.timestamp,
              headers: item.headers || {},
              responseHeaders: item.responseHeaders || {},
              requestBody: "[超出历史落盘预算，已省略]",
              responseBody: "[超出历史落盘预算，已省略]",
              _persisted: true,
            });
          } catch (e) {
            /* 保持原 json */
          }
        }
      } else if (budgetExceeded) {
        try {
          json = JSON.stringify({
            id: item.id,
            url: item.url,
            method: item.method,
            status: item.status,
            duration: item.duration,
            timestamp: item.timestamp,
            headers: item.headers || {},
            responseHeaders: item.responseHeaders || {},
            requestBody: "[超出历史落盘预算，已省略]",
            responseBody: "[超出历史落盘预算，已省略]",
            _persisted: true,
          });
        } catch (e) {
          /* 保持原 json */
        }
      }
      parts.push(json);
    }
    return "[" + parts.join(",") + "]";
  }

  function schedulePersistRequestHistory() {
    if (historyPersistTimer) clearTimeout(historyPersistTimer);
    historyPersistTimer = setTimeout(() => {
      historyPersistTimer = null;
      try {
        GM_setValue(
          "apiRequestHistory",
          serializeHistoryForPersist(requestHistory)
        );
      } catch (e) {
        console.error("保存请求历史失败:", e);
      }
    }, HISTORY_PERSIST_DEBOUNCE_MS);
  }

  function persistRequestHistoryNow(valueJson) {
    if (historyPersistTimer) {
      clearTimeout(historyPersistTimer);
      historyPersistTimer = null;
    }
    try {
      GM_setValue("apiRequestHistory", valueJson);
    } catch (e) {
      console.error("保存请求历史失败:", e);
    }
  }

  // 页面卸载时立即落盘：避免请求刚上屏就跳转（如 401/403 回登录页）时
  // debounce 还没触发，记录只留在内存里随页面一起丢失。
  function flushRequestHistoryNow() {
    if (historyPersistTimer) {
      clearTimeout(historyPersistTimer);
      historyPersistTimer = null;
    }
    try {
      GM_setValue(
        "apiRequestHistory",
        serializeHistoryForPersist(requestHistory)
      );
    } catch (e) {
      console.error("保存请求历史失败:", e);
    }
  }

  // 添加请求到列表 - 只添加包含监控关键字的URL
  // 同一请求只入库一次：fetch 先拿到响应头就上屏，响应体读完后走
  // updateRequestInList 原地刷新，避免等到大响应体/永不结束的流才显示。
  function addRequestToList(requestInfo) {
    if (!requestInfo || requestInfo._listed) return;
    if (shouldMonitorUrl(requestInfo.url)) {
      requestInfo._listed = true;
      requestHistory.unshift(requestInfo);

      // 限制历史记录数量
      if (requestHistory.length > MAX_HISTORY_SIZE) {
        requestHistory = requestHistory.slice(0, MAX_HISTORY_SIZE);
      }

      // 所有入库请求都 debounce 落盘（内存仍为完整 requestInfo）；
      // 页面卸载时由 flushRequestHistoryNow 立即补写，避免跳转丢记录。
      schedulePersistRequestHistory();

      // 窗口打开时增量 prepend，避免全量重建
      if (monitorWindow && !monitorWindow.closed) {
        updateRequestList({ prependRequest: requestInfo });
      }
    }
  }

  // 已入库请求的内容更新（如响应体稍后才读取完成）：原地替换列表项并落盘
  function updateRequestInList(requestInfo) {
    if (!requestInfo) return;
    schedulePersistRequestHistory();

    if (!monitorWindow || monitorWindow.closed) return;
    const listContainer = monitorWindow.document.getElementById("api-request-list");
    if (!listContainer) return;

    const selector = '[data-request-id="' + String(requestInfo.id) + '"]';
    let node = null;
    try {
      node = listContainer.querySelector(selector);
    } catch (e) {
      node = null;
    }
    if (!node || !node.parentNode) return;

    node.parentNode.replaceChild(buildRequestListItem(requestInfo), node);

    // 详情抽屉正打开着这条请求时，刷新内容（保留滚动位置）
    if (currentlyOpenRequestId === requestInfo.id) {
      showRequestDetails(requestInfo, { force: true });
    }
  }

  // 构建单个请求列表项 DOM（单行：状态 时间 方法 URL 状态码 耗时）
  function buildRequestListItem(request) {
    const doc = monitorWindow.document;
    const item = doc.createElement("div");
    item.className = "api-request-item";
    item.dataset.requestId = String(request.id);

    const tone = getStatusTone(request.status);
    if (currentlyOpenRequestId === request.id) {
      item.classList.add("is-selected");
    } else if (tone) {
      item.classList.add("tone-" + tone);
    }

    // 状态圆点（替代 emoji，视觉更统一）
    const statusIcon = doc.createElement("span");
    statusIcon.className = "status-dot" + (tone ? " " + tone : " pending");
    const statusTitle =
      request.status == null
        ? "进行中"
        : request.status === "ERROR"
        ? "请求错误"
        : String(request.status);
    statusIcon.title = statusTitle;
    item.appendChild(statusIcon);

    const timeColumn = doc.createElement("span");
    timeColumn.className = "time-column";
    timeColumn.textContent = request.timestamp || "";
    item.appendChild(timeColumn);

    const method = String(request.method || "GET").toUpperCase();
    const methodBadge = doc.createElement("span");
    methodBadge.className = "method-badge " + method.toLowerCase();
    methodBadge.textContent = method;
    item.appendChild(methodBadge);

    // 加密接口标记：请求或响应含 encData/encKey 时提示
    // 解密在打开详情时按需进行，列表只标识「可以解密」，不预先解密
    const reqEnc = bodyHasEncFields(request.requestBody);
    const respEnc = bodyHasEncFields(request.responseBody);
    if (reqEnc || respEnc) {
      const lock = doc.createElement("span");
      const decryptable = canDecryptForUrl(request.url);
      const autoDecryptOff = decryptable && !isAutoDecryptEnabled();
      lock.className = "enc-tag" + (decryptable ? " decrypted" : "");
      lock.textContent = "🔒";
      lock.title = !decryptable
        ? "含加密字段（该环境未配置私钥）"
        : autoDecryptOff
        ? "含加密字段（已关闭自动解密，可在设置中开启）"
        : "含加密字段（打开详情可解密）";
      item.appendChild(lock);
    }

    const urlSpan = doc.createElement("span");
    urlSpan.className = "url-text";
    urlSpan.textContent = getDisplayUrl(request.url);
    urlSpan.title = typeof request.url === "string" ? request.url : "";
    item.appendChild(urlSpan);

    // 右侧信息簇：状态码 + 耗时（整体右对齐，长度不挤压 URL）
    const tail = doc.createElement("span");
    tail.className = "request-tail";

    const statusText = doc.createElement("span");
    statusText.className = "status-text" + (tone ? " " + tone : "");
    statusText.textContent = String(request.status == null ? "···" : request.status);
    tail.appendChild(statusText);

    if (request.duration) {
      const durationSpan = doc.createElement("span");
      durationSpan.className = "duration-text";
      const ms = Math.round(request.duration);
      durationSpan.textContent = ms + "ms";
      if (ms >= 3000) durationSpan.classList.add("slow");
      else if (ms >= 1000) durationSpan.classList.add("mid");
      tail.appendChild(durationSpan);
    } else {
      const durationSpan = doc.createElement("span");
      durationSpan.className = "duration-text";
      durationSpan.textContent = "";
      tail.appendChild(durationSpan);
    }
    item.appendChild(tail);

    item.addEventListener("click", () => {
      showRequestDetails(request);
    });

    return item;
  }

  // 更新列表顶部计数（列表展示上限已与历史容量一致，直接显示总数）
  function updateRequestCounter() {
    if (!monitorWindow || monitorWindow.closed) return;
    const counter = monitorWindow.document.getElementById("req-counter");
    if (!counter) return;
    const total = requestHistory.length;
    const shown = Math.min(total, REQUEST_LIST_VIEW_MAX);
    counter.textContent =
      total === 0
        ? "0 条"
        : shown < total
        ? `展示 ${shown} / 共 ${total} 条`
        : `共 ${total} 条`;
  }

  // 列表空状态
  function buildEmptyListState(doc) {
    const wrap = doc.createElement("div");
    wrap.className = "api-empty-state";
    const icon = doc.createElement("div");
    icon.className = "icon";
    icon.textContent = "🛰️";
    const title = doc.createElement("div");
    title.className = "title";
    title.textContent = "暂无匹配的 API 请求";
    const desc = doc.createElement("div");
    desc.className = "desc";
    desc.textContent =
      "触发包含监控关键字的请求后会自动出现在这里。当前关键字：" +
      (monitorKeywords.length ? monitorKeywords.join("、") : "未配置");
    wrap.appendChild(icon);
    wrap.appendChild(title);
    wrap.appendChild(desc);
    return wrap;
  }

  // 更新请求列表 UI：默认全量；{ prependRequest } 增量 prepend
  function updateRequestList(options) {
    options = options || {};

    if (!monitorWindow || monitorWindow.closed) {
      return;
    }

    const listContainer =
      monitorWindow.document.getElementById("api-request-list");
    if (!listContainer) return;

    // 全量路径：清空重建（清空历史、关详情、切换打开项时使用）
    if (options.full !== false && !options.prependRequest) {
      listContainer.innerHTML = "";
      const rows = requestHistory.slice(0, REQUEST_LIST_VIEW_MAX);
      if (rows.length === 0) {
        listContainer.appendChild(
          buildEmptyListState(monitorWindow.document)
        );
      } else {
        rows.forEach((request) => {
          listContainer.appendChild(buildRequestListItem(request));
        });
      }
      updateRequestCounter();
      return;
    }

    // 增量路径：新项 prepend，超上限删末项
    if (options.prependRequest) {
      // 首个请求到来时清掉空状态占位
      if (listContainer.querySelector(".api-empty-state")) {
        listContainer.innerHTML = "";
      }
      listContainer.insertBefore(
        buildRequestListItem(options.prependRequest),
        listContainer.firstChild
      );
      while (listContainer.children.length > REQUEST_LIST_VIEW_MAX) {
        listContainer.removeChild(listContainer.lastChild);
      }
      updateRequestCounter();
    }
  }

  // 列表展示 URL：从命中的监控关键字起显示完整路径，不截断（自动换行）
  function getDisplayUrl(url) {
    if (typeof url !== "string") return "";
    if (monitorKeywords.length > 0) {
      let best = -1;
      for (const keyword of monitorKeywords) {
        const index = url.indexOf(keyword);
        if (index !== -1 && (best === -1 || index < best)) {
          best = index;
        }
      }
      if (best !== -1) return url.substring(best);
    }
    return url;
  }

  // ========== detail.js ==========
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

  // ========== main.js ==========
  // 清空历史记录
  //测试版本新增
  function clearHistory() {
    requestHistory = [];
    consoleLogs = []; // 清空控制台日志
    pendingConsoleLogs = []; // 丢弃尚未渲染的日志，避免清空后又冒出来

    // 立即清除落盘历史并取消 pending debounce
    persistRequestHistoryNow("[]");

    updateRequestList();
    updateConsoleLogs(); // 更新控制台日志显示

    // 关闭详情抽屉并重置选中
    closeDetailDrawer();
  }

  // 恢复历史记录时做基本清洗：丢弃结构异常的条目，避免渲染报错
  function sanitizeRestoredHistory(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item === "object" && (item.id != null || item.url))
      .map((item) => {
        const copy = Object.assign({}, item);
        if (copy.id == null) copy.id = String(Date.now() + Math.random());
        if (copy.headers == null) copy.headers = {};
        if (copy.responseHeaders == null) copy.responseHeaders = {};
        return copy;
      })
      .slice(0, MAX_HISTORY_SIZE);
  }

  // 确保在DOM加载完成后初始化
  function initializeScript() {
    // 获取监控关键字列表
    getMonitorKeywords();

    // 从GM_getValue加载保存的请求历史记录
    try {
      const savedHistory = GM_getValue("apiRequestHistory", "[]");
      if (savedHistory) {
        requestHistory = sanitizeRestoredHistory(
          typeof savedHistory === "string" ? JSON.parse(savedHistory) : savedHistory
        );
        console.log(`已恢复 ${requestHistory.length} 条API请求历史记录`);
      }
    } catch (e) {
      console.error("加载请求历史失败:", e);
      requestHistory = [];
    }

    // 添加调试日志
    console.log(
      `API监控工具已加载 - 监控关键字: ${monitorKeywords.join(", ")}`
    );

    // 页面卸载（含 401/403 跳登录页、刷新）前把内存历史立即落盘，
    // 避免只依赖 debounce 导致刚记录的请求随页面丢失。
    window.addEventListener("pagehide", flushRequestHistoryNow);
    window.addEventListener("beforeunload", flushRequestHistoryNow);

    // 恢复保存的监控状态
    restoreMonitoringState();
    // 加载解密配置（解析并缓存私钥）
    applyDecryptConfig(getDecryptConfig());
    // 初始化菜单
    initializeMenu();

    // 始终创建状态图标
    createStatusIcon();

    // 如果之前保存的状态是开启的，恢复监控
    if (isMonitoring) {
      console.log("根据保存的状态恢复监控");
      createMonitorWindow();
      // startMonitoring函数已经包含了console方法的拦截，无需重复添加
      startMonitoring();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeScript);
  } else {
    initializeScript();
  }
})();
