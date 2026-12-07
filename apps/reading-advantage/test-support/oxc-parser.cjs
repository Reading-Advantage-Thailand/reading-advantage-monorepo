/* eslint-env node */
/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
/**
 * Jest-only CJS bridge for `oxc-parser`. The package is ESM-only and declares
 * `__dirname` inside its `bindings.js`, which the SWC Jest transform turns into
 * a CommonJS file that already holds `__dirname`. The bridge loads the native
 * binding directly. Reading-advantage tests only need the module to load; no
 * test calls the parser.
 */
module.exports = require("@oxc-parser/binding-linux-x64-gnu");
