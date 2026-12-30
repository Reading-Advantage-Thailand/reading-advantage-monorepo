import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import vinext from "vinext";
import { defineConfig } from "vite";
import nextConfig from "./next.config";
import { articleTags } from "./scripts/vite-article-tags";
import { blogFiles } from "./scripts/vite-blog-files";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(async () => ({
  // The Pages worker reads this to know a redirect from an unknown address.
  define: { __REDIRECTS__: JSON.stringify(await nextConfig.redirects!()) },
  plugins: [
    blogFiles(root),
    articleTags(),
    vinext(),
    cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } }),
  ],
  resolve: {
    alias: { "@": path.resolve(root, "src") },
  },
}));
