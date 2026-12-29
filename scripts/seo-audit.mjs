import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "seo.config.json"), "utf8"));
const ORIGIN = CONFIG.canonicalOrigin.replace(/\/+$/, "");
const IGNORE_DIRS = new Set(["node_modules", ".git", ".firebase", ".preview", "functions-mail", "scripts", "email-signatures"]);

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith(".html")) out.push(path.relative(ROOT, full).replaceAll("\\", "/"));
  }
  return out.sort();
}

function fileToRoute(rel) {
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return "/" + rel.slice(0, -"/index.html".length);
  return "/" + rel.replace(/\.html$/, "");
}

function routeExistsLocally(route) {
  const clean = route.split("?")[0].split("#")[0];
  if (clean === "/") return fs.existsSync(path.join(ROOT, "index.html"));
  const noLead = clean.replace(/^\/+/, "");
  return (
    fs.existsSync(path.join(ROOT, noLead)) ||
    fs.existsSync(path.join(ROOT, noLead + ".html")) ||
    fs.existsSync(path.join(ROOT, noLead, "index.html"))
  );
}

const htmlFiles = walkHtml(ROOT);
const titles = new Map();
const descs = new Map();
const errors = [];
const warnings = [];
const stats = {
  htmlFiles: htmlFiles.length,
  indexablePages: 0,
  noindexPages: 0,
  images: 0,
  missingAlt: 0,
  missingDimensions: 0,
  missingImgFile: 0,
  jsonLdBlocks: 0,
  invalidJsonLd: 0,
  danglingIds: 0,
  internalLinksChecked: 0,
  brokenInternalLinks: 0,
  wpLeaks: 0,
  altHostLeaks: 0,
  localhostLeaks: 0,
};

for (const rel of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const route = fileToRoute(rel);
  const robots = (html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i) || [])[1] || "";
  const isNoindex = /noindex/i.test(robots) || CONFIG.noindexPaths.some((p) => route === p || route.startsWith(p + "/"));

  if (isNoindex) stats.noindexPages++;
  else stats.indexablePages++;

  if (!/<html[^>]*\blang=["']tr/i.test(html)) errors.push(`${rel}: missing lang="tr"`);
  if (!/<meta[^>]*name=["']viewport["']/i.test(html)) errors.push(`${rel}: missing viewport meta`);

  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() || "";
  const desc = (html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i) || [])[1]?.trim() || "";
  const canon = (html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i) || [])[1]?.trim() || "";
  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;

  if (!isNoindex) {
    if (!title) errors.push(`${rel}: missing <title>`);
    else {
      titles.set(title, [...(titles.get(title) || []), rel]);
      if (title.length > 72) warnings.push(`${rel}: long title (${title.length} chars)`);
      if (title.length < 25) warnings.push(`${rel}: short title (${title.length} chars)`);
    }
    if (!desc) errors.push(`${rel}: missing meta description`);
    else {
      descs.set(desc, [...(descs.get(desc) || []), rel]);
      if (desc.length < 110 || desc.length > 165) warnings.push(`${rel}: meta description length=${desc.length}`);
    }
    const expectedCanon = ORIGIN + (route === "/" ? "/" : route);
    if (!canon) errors.push(`${rel}: missing canonical`);
    else if (canon !== expectedCanon) errors.push(`${rel}: canonical mismatch (${canon} !== ${expectedCanon})`);
    if (h1Count !== 1) errors.push(`${rel}: expected 1 H1, found ${h1Count}`);
    for (const og of ["og:title", "og:description", "og:image", "og:image:alt", "og:url", "og:type", "og:site_name", "og:locale"]) {
      if (!new RegExp(`property=["']${og}["']`, "i").test(html)) errors.push(`${rel}: missing ${og}`);
    }
    for (const tw of ["twitter:card", "twitter:title", "twitter:description", "twitter:image"]) {
      if (!new RegExp(`name=["']${tw}["']`, "i").test(html)) errors.push(`${rel}: missing ${tw}`);
    }
  } else {
    if (!/noindex/i.test(robots)) warnings.push(`${rel}: configured noindex path missing robots noindex meta`);
  }

  // Leak checks
  if (/onurozbay\.com\/wp-content/i.test(html)) {
    stats.wpLeaks++;
    errors.push(`${rel}: legacy WordPress wp-content URL leak`);
  }
  if (/onurozbay1\.web\.app|onurozbay1\.firebaseapp\.com|vercel\.app|netlify\.app/i.test(html)) {
    stats.altHostLeaks++;
    errors.push(`${rel}: alternative hosting domain leaked in HTML`);
  }
  if (/https?:\/\/(?:localhost|127\.0\.0\.1)/i.test(html)) {
    stats.localhostLeaks++;
    errors.push(`${rel}: localhost URL leaked in HTML`);
  }
  if (/http:\/\/www\.onurozbay\.com\.tr|http:\/\/onurozbay\.com\.tr/i.test(html)) {
    errors.push(`${rel}: insecure http:// canonical domain link`);
  }

  // Image checks
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgs) {
    stats.images++;
    const src = (tag.match(/\bsrc=["']([^"']*)["']/i) || [])[1] || "";
    if (!/\balt=/i.test(tag)) {
      stats.missingAlt++;
      errors.push(`${rel}: img missing alt (${src})`);
    }
    if (!/\bwidth=/i.test(tag) || !/\bheight=/i.test(tag)) {
      if (src) {
        stats.missingDimensions++;
        warnings.push(`${rel}: img missing width/height (${src})`);
      }
    }
    if (src.startsWith("/")) {
      const localImg = path.join(ROOT, src.split("?")[0].replace(/^\/+/, ""));
      if (!fs.existsSync(localImg)) {
        stats.missingImgFile++;
        errors.push(`${rel}: missing local img file (${src})`);
      }
    }
  }

  // Internal link checks
  const hrefs = [...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]);
  for (const href of hrefs) {
    if (/^(mailto:|tel:|javascript:|#|https?:\/\/(?!www\.onurozbay\.com\.tr))/i.test(href)) continue;
    let routePart = href;
    if (href.startsWith(ORIGIN)) routePart = href.slice(ORIGIN.length) || "/";
    if (!routePart.startsWith("/")) continue;
    stats.internalLinksChecked++;
    if (routePart.endsWith(".html")) warnings.push(`${rel}: .html internal link (${href})`);
    if (!routeExistsLocally(routePart)) {
      stats.brokenInternalLinks++;
      errors.push(`${rel}: broken internal link (${href})`);
    }
  }

  // JSON-LD checks
  const jlds = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of jlds) {
    stats.jsonLdBlocks++;
    try {
      const obj = JSON.parse(m[1]);
      const definedIds = new Set();
      const refIds = new Set();
      const collect = (node, inRef = false) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) { node.forEach((x) => collect(x, inRef)); return; }
        const keys = Object.keys(node);
        if (keys.length === 1 && keys[0] === "@id") { refIds.add(node["@id"]); return; }
        if (typeof node["@id"] === "string") definedIds.add(node["@id"]);
        for (const [k, v] of Object.entries(node)) {
          if (k === "@id") continue;
          collect(v);
        }
      };
      collect(obj);
      for (const id of refIds) {
        if (!definedIds.has(id) && id.startsWith(ORIGIN)) {
          stats.danglingIds++;
          errors.push(`${rel}: dangling JSON-LD @id reference (${id})`);
        }
      }
    } catch (err) {
      stats.invalidJsonLd++;
      errors.push(`${rel}: invalid JSON-LD (${err.message})`);
    }
  }
}

for (const [t, list] of titles) if (list.length > 1) errors.push(`Duplicate title "${t}": ${list.join(", ")}`);
for (const [d, list] of descs) if (list.length > 1) errors.push(`Duplicate description: ${list.join(", ")}`);

// robots.txt check
const robotsPath = path.join(ROOT, "robots.txt");
if (!fs.existsSync(robotsPath)) errors.push("Missing robots.txt");
else {
  const rtxt = fs.readFileSync(robotsPath, "utf8");
  if (!rtxt.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) errors.push("robots.txt missing canonical Sitemap line");
  if (/Disallow:\s*\/assets/i.test(rtxt)) errors.push("robots.txt disallows /assets");
  for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Google-Extended"]) {
    if (!new RegExp(`User-agent:\\s*${bot}`, "i").test(rtxt)) warnings.push(`robots.txt has no explicit rule for ${bot}`);
  }
}

// sitemap.xml check
const smPath = path.join(ROOT, "sitemap.xml");
if (!fs.existsSync(smPath)) errors.push("Missing sitemap.xml");
else {
  const sm = fs.readFileSync(smPath, "utf8");
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const uniqueLocs = new Set(locs);
  if (locs.length !== uniqueLocs.size) errors.push("sitemap.xml contains duplicate <loc> entries");
  for (const loc of locs) {
    if (!loc.startsWith(ORIGIN + "/")) errors.push(`sitemap.xml non-canonical loc: ${loc}`);
    const route = loc.slice(ORIGIN.length) || "/";
    if (CONFIG.noindexPaths.some((p) => route === p || route.startsWith(p + "/"))) errors.push(`sitemap.xml includes noindex path: ${loc}`);
    if (!routeExistsLocally(route)) errors.push(`sitemap.xml missing local file for: ${loc}`);
  }
  const imgLocs = [...sm.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1]);
  for (const imgLoc of imgLocs) {
    if (!imgLoc.startsWith(ORIGIN + "/")) errors.push(`sitemap.xml non-canonical image:loc: ${imgLoc}`);
    const p = path.join(ROOT, imgLoc.slice(ORIGIN.length).replace(/^\/+/, ""));
    if (!fs.existsSync(p)) errors.push(`sitemap.xml missing local image file: ${imgLoc}`);
  }
  stats.sitemapUrls = locs.length;
  stats.sitemapImages = imgLocs.length;
}

// entity.jsonld, feed.xml, manifest.webmanifest, llms.txt checks
for (const asset of ["entity.jsonld", "feed.xml", "manifest.webmanifest", "llms.txt", "llms-full.txt", ".well-known/security.txt"]) {
  const p = path.join(ROOT, asset);
  if (!fs.existsSync(p)) errors.push(`Missing recommended SEO/GEO asset: ${asset}`);
  else if (asset.endsWith(".jsonld") || asset.endsWith(".webmanifest")) {
    try { JSON.parse(fs.readFileSync(p, "utf8")); } catch (err) { errors.push(`Invalid JSON in ${asset}: ${err.message}`); }
  }
}

console.log(JSON.stringify({ stats, errorCount: errors.length, warningCount: warnings.length, errors, warnings }, null, 2));
if (process.argv.includes("--strict") && errors.length > 0) process.exit(1);
