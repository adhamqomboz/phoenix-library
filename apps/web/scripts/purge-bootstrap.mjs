// Builds src/styles/bootstrap-custom.css from the full Bootstrap build (vendor/bootstrap-custom.full.css),
// keeping only the rules whose classes the app's source actually uses.
//
//   node scripts/purge-bootstrap.mjs
//
// Run it after using a Bootstrap class that wasn't used before; tests/bootstrap-purge.test.ts fails until you do.
// Element rules (reboot), :root variables and anything without a class selector are always kept.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FULL_PATH = path.join(webRoot, "src/styles/vendor/bootstrap-custom.full.css");
export const OUT_PATH = path.join(webRoot, "src/styles/bootstrap-custom.css");

/** Every token in the app's .ts/.tsx source that could be a class name. Over-inclusive on purpose. */
export function collectSourceTokens(dir = path.join(webRoot, "src")) {
  const tokens = new Set();
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (/\.(tsx?|mjs)$/.test(entry.name)) {
        for (const t of readFileSync(p, "utf8").match(/[A-Za-z0-9_-]+/g) ?? []) tokens.add(t);
      }
    }
  };
  walk(dir);
  return tokens;
}

/** Split a CSS string into top-level nodes, honouring strings and nested blocks. */
function parse(css) {
  const nodes = [];
  let i = 0;
  const n = css.length;
  while (i < n) {
    while (i < n && /\s/.test(css[i])) i++;
    if (i >= n) break;
    if (css.startsWith("/*", i)) {
      const end = css.indexOf("*/", i + 2) + 2;
      const text = css.slice(i, end);
      if (text.startsWith("/*!")) nodes.push({ type: "comment", text });
      i = end;
      continue;
    }
    // Read the prelude up to `{` or `;`.
    let j = i;
    let quote = null;
    let parens = 0;
    while (j < n) {
      const c = css[j];
      if (quote) {
        if (c === "\\") j++;
        else if (c === quote) quote = null;
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "(") parens++;
      else if (c === ")") parens--;
      else if (parens === 0 && (c === "{" || c === ";")) break;
      j++;
    }
    const prelude = css.slice(i, j).trim();
    if (css[j] === ";") {
      nodes.push({ type: "statement", text: `${prelude};` });
      i = j + 1;
      continue;
    }
    // Find the matching `}`.
    let depth = 1;
    let k = j + 1;
    quote = null;
    while (k < n && depth > 0) {
      const c = css[k];
      if (quote) {
        if (c === "\\") k++;
        else if (c === quote) quote = null;
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      k++;
    }
    const body = css.slice(j + 1, k - 1);
    if (/^@(media|supports|layer|container)\b/.test(prelude)) {
      nodes.push({ type: "group", prelude, children: parse(body) });
    } else if (prelude.startsWith("@")) {
      nodes.push({ type: "atblock", prelude, body });
    } else {
      nodes.push({ type: "rule", selector: prelude, body });
    }
    i = k;
  }
  return nodes;
}

/** Split a selector list on top-level commas (not those inside :is(), :not(), attribute values…). */
function splitSelectors(selector) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      parts.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(selector.slice(start).trim());
  return parts;
}

const classesIn = (selector) =>
  [...selector.replace(/\[[^\]]*\]/g, "").matchAll(/\.((?:\\.|[A-Za-z0-9_-])+)/g)].map((m) => m[1].replace(/\\/g, ""));

function filterNodes(nodes, used) {
  const out = [];
  for (const node of nodes) {
    if (node.type === "rule") {
      const kept = splitSelectors(node.selector).filter((s) => classesIn(s).every((c) => used.has(c)));
      if (kept.length) out.push({ ...node, selector: kept.join(",") });
    } else if (node.type === "group") {
      const children = filterNodes(node.children, used);
      if (children.length) out.push({ ...node, children });
    } else {
      out.push(node);
    }
  }
  return out;
}

function serialize(nodes) {
  return nodes
    .map((node) => {
      if (node.type === "comment" || node.type === "statement") return node.text;
      if (node.type === "rule") return `${node.selector}{${node.body}}`;
      if (node.type === "group") return `${node.prelude}{\n${serialize(node.children)}\n}`;
      return `${node.prelude}{${node.body}}`;
    })
    .join("\n");
}

export function purgeBootstrap(fullCss, usedTokens) {
  let nodes = filterNodes(parse(fullCss), usedTokens);
  // Drop @keyframes nothing references any more.
  const text = serialize(nodes.filter((nd) => !(nd.type === "atblock" && nd.prelude.startsWith("@keyframes"))));
  nodes = nodes.filter((nd) => {
    if (nd.type !== "atblock" || !nd.prelude.startsWith("@keyframes")) return true;
    const name = nd.prelude.replace(/^@keyframes\s+/, "").trim();
    return text.includes(name);
  });
  const header =
    "/* GENERATED by scripts/purge-bootstrap.mjs from vendor/bootstrap-custom.full.css. Do not edit by hand. */";
  return `${header}\n${serialize(nodes)}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const full = readFileSync(FULL_PATH, "utf8");
  const out = purgeBootstrap(full, collectSourceTokens());
  writeFileSync(OUT_PATH, out);
  console.log(`bootstrap-custom.css: ${full.length} -> ${out.length} bytes`);
}
