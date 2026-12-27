import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "seo.config.json"), "utf8"));
const ORIGIN = CONFIG.canonicalOrigin.replace(/\/+$/, "");
const IGNORE_DIRS = new Set(["node_modules", ".git", ".firebase", ".preview", "functions-mail", "scripts"]);

function walkHtml(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, out);
    else if (e.name.endsWith(".html")) out.push(path.relative(ROOT, p).replaceAll("\\", "/"));
  }
  return out.sort();
}

function fileToRoute(rel) {
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return "/" + rel.slice(0, -"/index.html".length);
  return "/" + rel.replace(/\.html$/, "");
}

function realLastMod(rel) {
  try {
    const out = execSync(`git log -1 --format=%cs -- "${rel}"`, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(out)) return out;
  } catch {
    // Fallback to file mtime
  }
  return fs.statSync(path.join(ROOT, rel)).mtime.toISOString().slice(0, 10);
}

function priorityFor(route) {
  if (route === "/") return ["weekly", "1.0"];
  if (route === "/biyografi" || route === "/hizmetler" || route.startsWith("/hizmetler/")) return ["monthly", "0.9"];
  if (route === "/egitimler" || route === "/yayinlar" || route === "/iletisim") return ["monthly", "0.85"];
  if (route === "/yazilar") return ["weekly", "0.85"];
  if (route === "/sss") return ["monthly", "0.8"];
  if (route === "/kvkk") return ["yearly", "0.5"];
  return ["monthly", "0.75"];
}

function escXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const entries = [];
for (const rel of walkHtml(ROOT)) {
  const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const route = fileToRoute(rel);
  const robots = (html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i) || [])[1] || "";
  if (/noindex/i.test(robots) || CONFIG.noindexPaths.some((p) => route === p || route.startsWith(p + "/"))) continue;

  const loc = ORIGIN + (route === "/" ? "/" : route);
  const lastmod = realLastMod(rel);
  const [changefreq, priority] = priorityFor(route);

  const images = [];
  const seenImg = new Set();
  for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
    const src = (tag.match(/\bsrc=["']([^"']*)["']/i) || [])[1] || "";
    const alt = (tag.match(/\balt=["']([^"']*)["']/i) || [])[1] || "";
    if (!src.startsWith("/assets/img/")) continue;
    if (src.includes("onova-akademi-logo.png")) continue;
    if (route !== "/" && route !== "/biyografi" && src.includes("onur-ozbay.jpg")) continue;
    if (route === "/yayinlar" || route === "/") {
      if (route === "/" && !src.includes("onur-ozbay.jpg")) continue;
      if (route === "/yayinlar") continue;
    }
    const imgFile = path.join(ROOT, src.replace(/^\/+/, ""));
    if (!fs.existsSync(imgFile) || seenImg.has(src)) continue;
    seenImg.add(src);
    images.push({ loc: ORIGIN + src, title: alt || CONFIG.siteName });
  }
  entries.push({ loc, lastmod, changefreq, priority, images });
}

const xml = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`,
  `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
  ...entries.map((e) => {
    const imgXml = e.images.map((im) => `<image:image><image:loc>${escXml(im.loc)}</image:loc><image:title>${escXml(im.title)}</image:title></image:image>`).join("");
    return `  <url><loc>${escXml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority>${imgXml}</url>`;
  }),
  `</urlset>`,
  "",
].join("\n");

fs.writeFileSync(path.join(ROOT, "sitemap.xml"), xml, "utf8");
console.log(`Generated sitemap.xml with ${entries.length} URLs and ${entries.reduce((n, e) => n + e.images.length, 0)} images.`);
