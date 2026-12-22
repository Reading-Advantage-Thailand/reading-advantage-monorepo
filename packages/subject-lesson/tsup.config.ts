import { defineConfig } from "tsup";

export default defineConfig({
  // Two entries: the root entry stays free of Node file functions, so a client
  // screen can import the contract and the screen types from the browser.
  // The loader reads files and is imported as `@reading-advantage/subject-lesson/loader`.
  entry: { index: "src/index.ts", loader: "src/loader.ts" },
  format: ["esm"],
  external: ["react", "react-dom", "zod"],
});
