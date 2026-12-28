import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const VIRTUAL_ID = "\0virtual:blog-files";
const BLOG_READERS = /\/src\/(lib\/blog(-blocks)?\.ts|app\/.*\/blog\/\[slug\]\/page\.tsx)$/;

/** Lists every file below a folder. */
function walk(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

/**
 * Builds the blog posts into the bundle, because a Worker has no disk.
 * The blog modules get an in-memory `fs` with the post text, and with the size
 * and the first 12 bytes of each public picture and video.
 * @param root The app folder.
 * @returns The Vite plugin.
 */
export function blogFiles(root: string): Plugin {
  return {
    name: "blog-files",
    enforce: "pre",
    transform(code, id) {
      if (!BLOG_READERS.test(id.split("?")[0])) return;
      return { code: code.replace(/from (["'])(node:)?fs\1/g, 'from "virtual:blog-files"'), map: null };
    },
    resolveId(id) {
      if (id === "virtual:blog-files") return VIRTUAL_ID;
    },
    load(id) {
      if (id !== VIRTUAL_ID) return;
      const relative = (file: string) => path.relative(root, file);
      const posts = walk(path.join(root, "src/app/[locale]/(marketing)/blog/posts"))
        .filter((file) => file.endsWith(".md"))
        .map((file) => [relative(file), fs.readFileSync(file, "utf8")]);
      const publicFiles = ["public/blog", "public/images"]
        .flatMap((folder) => walk(path.join(root, folder)))
        .map((file) => [
          relative(file),
          [fs.statSync(file).size, fs.readFileSync(file).subarray(0, 12).toString("base64")],
        ]);
      return `
const posts = new Map(${JSON.stringify(posts)});
const publicFiles = new Map(${JSON.stringify(publicFiles)});
const key = (file) => {
  const cwd = process.cwd();
  return String(file).startsWith(cwd) ? String(file).slice(cwd.length).replace(/^\\/+/, "") : String(file);
};
const missing = (file) => Object.assign(new Error("ENOENT: " + file), { code: "ENOENT" });
export const existsSync = (file) => posts.has(key(file)) || publicFiles.has(key(file));
export const readdirSync = (folder) => {
  const prefix = key(folder) + "/";
  const names = [...posts.keys()].filter((name) => name.startsWith(prefix)).map((name) => name.slice(prefix.length));
  if (!names.length) throw missing(folder);
  return names;
};
export const readFileSync = (file) => {
  const name = key(file);
  if (posts.has(name)) return posts.get(name);
  const entry = publicFiles.get(name);
  if (!entry) throw missing(file);
  return Uint8Array.from(atob(entry[1]), (char) => char.charCodeAt(0));
};
export const statSync = (file) => {
  const entry = publicFiles.get(key(file));
  if (!entry) throw missing(file);
  return { size: entry[0] };
};
export default { existsSync, readdirSync, readFileSync, statSync };
`;
    },
  };
}
