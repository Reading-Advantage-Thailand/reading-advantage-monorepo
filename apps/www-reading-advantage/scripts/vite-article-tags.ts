import type { Plugin } from "vite";

const METADATA_SHIM = /\/vinext\/dist\/shims\/metadata\.js$/;
const ANCHOR = "if (og.authors) for";

/**
 * Adds the `article:tag` elements that vinext 1.2.0 does not write.
 * The build stops when a vinext upgrade moves the anchor line.
 * @returns The Vite plugin.
 */
export function articleTags(): Plugin {
  return {
    name: "article-tags",
    enforce: "pre",
    transform(code, id) {
      if (!METADATA_SHIM.test(id.split("?")[0])) return;
      if (!code.includes(ANCHOR)) this.error("vinext metadata changed: check article:tag");
      const tags = 'if (og.tags) for (const tag of [og.tags].flat()) elements.push(jsx("meta", { property: "article:tag", content: tag }, key++));\n\t\t';
      return { code: code.replace(ANCHOR, tags + ANCHOR), map: null };
    },
  };
}
