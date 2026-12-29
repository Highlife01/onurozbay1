import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const BASE = "https://www.onurozbay.com.tr";

function walkPublicHtml(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "dashboard" || e.name === "email-signatures" || e.name === "node_modules") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkPublicHtml(p));
    else if (e.name.endsWith(".html") && e.name !== "yazi.html") out.push(p);
  }
  return out.sort();
}

let errors = 0;
const fail = (msg) => {
  console.error("FAIL:", msg);
  errors += 1;
};

const htmlFiles = walkPublicHtml(root);
const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
const smUrls = new Set([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
const cssVersions = new Set();
const jsVersions = new Set();

for (const file of htmlFiles) {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  const c = fs.readFileSync(file, "utf8");

  if (c.includes("Ã") || c.includes("Ä±") || c.includes("ÅŸ")) fail(`${rel}: possible UTF-8 mojibake`);
  const cssM = c.match(/\/assets\/css\/site\.css\?v=(\d+)/);
  const jsM = c.match(/\/assets\/js\/site\.js\?v=(\d+)/);
  if (cssM) cssVersions.add(cssM[1]);
  else fail(`${rel}: missing versioned site.css`);
  if (jsM) jsVersions.add(jsM[1]);
  else fail(`${rel}: missing versioned site.js`);

  // Check local assets
  for (const m of c.matchAll(/(?:src|href)="(\/(?:assets|manifest\.webmanifest)[^"?#]*)/g)) {
    const target = path.join(root, m[1].replace(/^\//, ""));
    if (!fs.existsSync(target)) fail(`${rel}: missing asset ${m[1]}`);
  }

  // Check internal page links
  for (const m of c.matchAll(/href="(\/(?!assets|manifest\.webmanifest)[^"?#]*)(?:\?[^"#]*)?"/g)) {
    const href = m[1];
    let target;
    if (href === "/") target = path.join(root, "index.html");
    else if (href === "/dashboard") target = path.join(root, "dashboard", "index.html");
    else target = path.join(root, `${href.replace(/^\//, "")}.html`);
    if (!fs.existsSync(target)) fail(`${rel}: broken internal link ${href}`);
  }

  // Check JSON-LD parse & self-contained @id refs
  const ldMatch = c.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (ldMatch) {
    try {
      const j = JSON.parse(ldMatch[1]);
      const g = j["@graph"] || [j];
      const ids = new Set(g.map((x) => x["@id"]).filter(Boolean));
      const scan = (node) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) return node.forEach(scan);
        const keys = Object.keys(node);
        if (keys.length === 1 && keys[0] === "@id" && !ids.has(node["@id"])) {
          fail(`${rel}: dangling JSON-LD @id ${node["@id"]}`);
          return;
        }
        Object.values(node).forEach(scan);
      };
      scan(g);
    } catch (e) {
      fail(`${rel}: invalid JSON-LD (${e.message})`);
    }
  } else if (rel !== "404.html") {
    fail(`${rel}: missing JSON-LD`);
  }

  // Check canonical in sitemap
  const canon = (c.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
  if (rel !== "404.html") {
    if (!canon || !canon.startsWith(BASE)) fail(`${rel}: invalid canonical ${canon}`);
    else if (!smUrls.has(canon)) fail(`${rel}: canonical missing from sitemap.xml (${canon})`);
  }
}

if (cssVersions.size !== 1) fail(`inconsistent site.css versions: ${[...cssVersions].join(", ")}`);
if (jsVersions.size !== 1) fail(`inconsistent site.js versions: ${[...jsVersions].join(", ")}`);

for (const cfg of ["firebase.json", "manifest.webmanifest", "entity.jsonld"]) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, cfg), "utf8"));
  } catch (e) {
    fail(`${cfg}: invalid JSON (${e.message})`);
  }
}

for (const txt of ["robots.txt", "llms.txt", "llms-full.txt", "sitemap.xml", "feed.xml"]) {
  if (!fs.existsSync(path.join(root, txt))) fail(`missing ${txt}`);
}

console.log(`Checked ${htmlFiles.length} HTML files, ${smUrls.size} sitemap URLs, css=v${[...cssVersions]}, js=v${[...jsVersions]}, errors=${errors}`);
process.exit(errors > 0 ? 1 : 0);
