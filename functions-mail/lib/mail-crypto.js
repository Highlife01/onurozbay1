import crypto from "node:crypto";

export function encryptSecret(plainText, masterKey) {
  const key = crypto.createHash("sha256").update(String(masterKey || "")).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plainText), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
}

export function decryptSecret(payload, masterKey) {
  const [ivB64, tagB64, encB64] = String(payload || "").split(".");
  if (!ivB64 || !tagB64 || !encB64) throw new Error("Şifreli parola formatı geçersiz.");
  const key = crypto.createHash("sha256").update(String(masterKey || "")).digest();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encB64, "base64")), decipher.final()]).toString("utf8");
}
