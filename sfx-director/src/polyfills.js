/**
 * The MP3 decoder's library creates a TextEncoder when it loads and reads tags
 * with TextDecoder. UXP does not document either, so supply small versions when
 * they are missing. Imported first, before any library code runs.
 */
import { fromUtf8 } from "./services/bytes.js";

const scope = typeof globalThis !== "undefined" ? globalThis : window;

if (typeof scope.TextEncoder === "undefined") {
  scope.TextEncoder = class {
    encode(text = "") {
      const out = [];
      for (const ch of String(text)) {
        const c = ch.codePointAt(0);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
      return new Uint8Array(out);
    }
  };
}

if (typeof scope.TextDecoder === "undefined") {
  scope.TextDecoder = class {
    constructor(label = "utf-8") {
      this.encoding = String(label).toLowerCase();
    }
    decode(input) {
      if (!input) return "";
      const b = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
      if (/^utf-?8$/.test(this.encoding)) return fromUtf8(b);
      let s = "";
      if (this.encoding.startsWith("utf-16")) {
        const high = this.encoding.endsWith("be") ? 0 : 1;
        for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode((b[i + high] << 8) | b[i + 1 - high]);
      } else for (const v of b) s += String.fromCharCode(v);
      return s;
    }
  };
}
