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