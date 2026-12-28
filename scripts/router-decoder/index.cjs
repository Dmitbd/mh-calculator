// query-string 7 calls require("decode-uri-component") directly.
// The patched decoder is ESM-only. Keep its default function callable.
module.exports = require("uri-decoder-esm").default;
