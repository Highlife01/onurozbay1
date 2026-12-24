/**
 * Son 5 Deploy Kuralı (Deploy Retention Rule)
 * Firebase Hosting `onova-9bf07 / onurozbay1` sitesinde yalnızca son 5 sürümü tutar,
 * daha eski sürümleri otomatik siler.
 *
 * Kullanım:
 *   node scripts/cleanup-hosting-versions.mjs [--dry-run]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "onova-9bf07";
const SITE_ID = process.env.FIREBASE_HOSTING_SITE || "onurozbay1";
const KEEP_COUNT = 5;
const DRY_RUN = process.argv.includes("--dry-run");

function getAccessToken() {
  // 1) Prefer firebase-tools cached access token if valid (cebokar@gmail.com)
  try {
    const cfgPath = path.join(os.homedir(), ".config", "configstore", "firebase-tools.json");
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      if (cfg?.tokens?.access_token && Number(cfg.tokens.expires_at || 0) > Date.now() + 30_000) {
        return String(cfg.tokens.access_token).trim();
      }
    }
  } catch {
    // Fall back to gcloud below
  }
  return execSync("gcloud auth print-access-token", { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
}

try {
  const token = getAccessToken();
  const listUrl = `https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT_ID}/sites/${SITE_ID}/versions?pageSize=100`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!listRes.ok) {
    throw new Error(`Sürümler listelenemedi: HTTP ${listRes.status}`);
  }
  const data = await listRes.json();
  const versions = (data.versions || [])
    .filter((v) => v.status === "FINALIZED")
    .sort((a, b) => new Date(b.finalizeTime || b.createTime).getTime() - new Date(a.finalizeTime || a.createTime).getTime());

  const toDelete = versions.slice(KEEP_COUNT);
  console.log(`[cleanup-hosting-versions] Toplam finalized sürüm: ${versions.length}, tutulacak: ${KEEP_COUNT}, silinecek: ${toDelete.length}`);

  for (const v of toDelete) {
    if (DRY_RUN) {
      console.log(`[DRY RUN] Silinecek: ${v.name}`);
      continue;
    }
    const delRes = await fetch(`https://firebasehosting.googleapis.com/v1beta1/${v.name}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log(delRes.ok ? `Silindi: ${v.name}` : `Silinemedi (${delRes.status}): ${v.name}`);
  }
} catch (err) {
  console.warn("[cleanup-hosting-versions] Otomatik temizlik çalıştırılamadı:", err instanceof Error ? err.message : err);
  process.exit(0);
}
