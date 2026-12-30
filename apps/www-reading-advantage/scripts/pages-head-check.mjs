/**
 * Names the kind of page metadata that one tag holds.
 * @param tag The tag name in lower case.
 * @param attributes The attributes of the tag, with names in lower case.
 * @returns The kind, or nothing for a tag without this metadata.
 */
function metadataKind(tag, attributes) {
  if (tag === "title") return "title";
  if (tag === "meta") {
    if (attributes.name === "description") return "description";
    return attributes.property === "og:image" ? "og:image" : undefined;
  }
  if (attributes.rel === "canonical") return "canonical";
  return attributes.rel === "alternate" && attributes.hreflang ? `hreflang ${attributes.hreflang}` : undefined;
}

/**
 * Finds the title, description, canonical, share image and language links that
 * are outside `<head>` or that a page has two times.
 * @param html The HTML of one page.
 * @returns One line for each fault. A good page gives an empty list.
 */
export function headFaults(html) {
  // A drawing has its own <title>. Scripts, styles and comments hold no page metadata.
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|svg)\b[\s\S]*?<\/\1\s*>/gi, "");
  const headEnd = markup.search(/<\/head\s*>/i);
  const seen = new Set();
  const faults = [];
  for (const match of markup.matchAll(/<(title|meta|link)\b((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi)) {
    const attributes = Object.fromEntries(
      [...match[2].matchAll(/([^\s"'=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, double, single]) => [
        name.toLowerCase(),
        double ?? single,
      ]),
    );
    const kind = metadataKind(match[1].toLowerCase(), attributes);
    if (!kind) continue;
    if (match.index > headEnd) faults.push(`${kind} is outside <head>`);
    if (seen.has(kind)) faults.push(`${kind} is there two times`);
    seen.add(kind);
  }
  if (!seen.has("title")) faults.push("no title");
  return faults;
}

/**
 * Removes the second title that vinext gives a 404 page. The first title stays,
 * which is the title that a browser shows.
 * @param html The HTML of one page.
 * @returns The page with one title.
 */
export function oneTitle(html) {
  return html.replace(/(<title>[^<]*<\/title>[\s\S]*?)<title>404: This page could not be found\.<\/title>/, "$1");
}
