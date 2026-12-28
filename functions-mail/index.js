import dns from "node:dns/promises";
import net from "node:net";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineSecret } from "firebase-functions/params";
import { ImapFlow } from "imapflow";
import nodemailer from "nodemailer";
import { simpleParser } from "mailparser";
import sanitizeHtml from "sanitize-html";
import { decryptSecret, encryptSecret } from "./lib/mail-crypto.js";

const REGION = "europe-west1";
const TENANT_ID = "onurozbay";
const MASTER_KEY = defineSecret("ONUROZBAY_MAIL_MASTER_KEY");

const SUPER_ADMINS = new Set(["cebrailkara@gmail.com", "dronurozbay@gmail.com"]);
const ADMINS = new Set(["info@onurozbay.com.tr", "info@onovaakademi.com.tr"]);
const ALLOWED_ACCOUNT_ROLES = new Set(["super_admin", "admin"]);

if (!getApps().length) initializeApp();
const db = getFirestore();

async function writeAuditLog(actor, action, targetId = "", details = {}) {
  try {
    await db.collection("audit_logs").add({
      tenantId: TENANT_ID,
      actorUid: actor?.uid || "",
      actorEmail: actor?.email || "",
      action,
      targetId: String(targetId || "").slice(0, 120),
      details,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    // Non-blocking audit logging
  }
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const low = ip.toLowerCase();
  return low === "::1" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80") || low.startsWith("::ffff:127.") || low.startsWith("::ffff:10.");
}

async function resolveSafeMailHost(host) {
  const clean = String(host || "").trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(clean) || clean.includes("..")) {
    throw new HttpsError("invalid-argument", "Geçersiz posta sunucu adı.");
  }
  const addrs = await dns.lookup(clean, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new HttpsError("permission-denied", "Özel veya dahili IP adreslerine bağlantı engellendi.");
  }
  const preferred = addrs.find((a) => net.isIPv4(a.address)) || addrs[0];
  return { host: clean, address: preferred.address };
}

function requireAdminActor(request) {
  const auth = request.auth;
  if (!auth?.token) throw new HttpsError("unauthenticated", "Oturum açın.");
  const email = String(auth.token.email || "").toLowerCase();
  const roleOk = auth.token.onurozbayRole === "super_admin" || auth.token.onurozbayRole === "admin" || auth.token.onovaAkademiRole === "admin" || auth.token.onovaAkademiRole === "super_admin";
  if (!roleOk && !(auth.token.email_verified && (SUPER_ADMINS.has(email) || ADMINS.has(email)))) {
    throw new HttpsError("permission-denied", "Yetkisiz kullanıcı.");
  }
  return { uid: auth.uid, email };
}

function parseAuthResults(headers) {
  const raw = String(headers?.get?.("authentication-results") || "");
  if (!raw) return null;
  const pick = (k) => {
    const m = raw.match(new RegExp(`${k}\\s*=\\s*([a-z]+)`, "i"));
    return m ? m[1].toLowerCase() : "none";
  };
  const spf = pick("spf");
  const dkim = pick("dkim");
  const dmarc = pick("dmarc");
  return {
    spf,
    dkim,
    dmarc,
    spfPass: spf === "pass",
    dkimPass: dkim === "pass",
    dmarcPass: dmarc === "pass",
    trusted: spf === "pass" && dkim === "pass" && dmarc === "pass",
  };
}

function parseUnsubscribe(headers) {
  const raw = String(headers?.get?.("list-unsubscribe") || "");
  if (!raw) return null;
  const urlMatch = raw.match(/<(https?:\/\/[^>]+)>/i);
  const mailMatch = raw.match(/<mailto:([^>]+)>/i);
  if (!urlMatch && !mailMatch) return null;
  return { url: urlMatch?.[1] || null, mailto: mailMatch?.[1] || null, raw };
}

function parseCalendarEvent(attachments = []) {
  const ics = attachments.find((a) => /text\/calendar/i.test(a.contentType || "") || /\.ics$/i.test(a.filename || ""));
  if (!ics?.content) return null;
  const txt = ics.content.toString("utf8");
  const get = (k) => (txt.match(new RegExp(`^${k}(?:;[^:]*)?:(.*)$`, "im"))?.[1] || "").trim();
  const summary = get("SUMMARY");
  if (!summary) return null;
  return {
    summary,
    location: get("LOCATION"),
    dtstart: get("DTSTART"),
    dtend: get("DTEND"),
    description: get("DESCRIPTION").slice(0, 600),
  };
}

async function loadAccountWithSecret(accountId) {
  const metaSnap = await db.collection("mailAccountMeta").doc(accountId).get();
  const vaultSnap = await db.collection("mailVault").doc(accountId).get();
  if (!metaSnap.exists || !vaultSnap.exists) {
    throw new HttpsError("failed-precondition", `${accountId} için sunucu parolası henüz kasada kayıtlı değil.`);
  }
  const meta = metaSnap.data();
  const key = MASTER_KEY.value();
  if (!key) throw new HttpsError("failed-precondition", "ONUROZBAY_MAIL_MASTER_KEY tanımlı değil.");
  const password = decryptSecret(vaultSnap.data().encryptedPassword, key);
  return { id: accountId, ...meta, password };
}

async function withImap(acc, fn) {
  const resolved = await resolveSafeMailHost(acc.imapHost);
  const port = Number(acc.imapPort || 993);
  const client = new ImapFlow({
    host: resolved.address,
    servername: resolved.host,
    port,
    secure: port === 993,
    tls: { servername: resolved.host },
    auth: { user: acc.email, pass: acc.password },
    logger: false,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.logout().catch(() => {});
  }
}

async function verifySmtp(acc) {
  const resolved = await resolveSafeMailHost(acc.smtpHost || acc.imapHost);
  const port = Number(acc.smtpPort || 465);
  const transporter = nodemailer.createTransport({
    host: resolved.address,
    port,
    secure: port === 465,
    tls: { servername: resolved.host },
    auth: { user: acc.email, pass: acc.password },
    connectionTimeout: 15000,
  });
  await transporter.verify();
  return transporter;
}

function normalizeRole(f) {
  const use = String(f.specialUse || "").replace(/^\\/, "").toLowerCase();
  if (use) return use;
  const low = String(f.path || f.name || "").toLowerCase();
  if (low === "inbox") return "inbox";
  if (/sent|gönder/i.test(low)) return "sent";
  if (/draft|taslak/i.test(low)) return "drafts";
  if (/archive|arşiv/i.test(low)) return "archive";
  if (/junk|spam|gereksiz/i.test(low)) return "junk";
  if (/trash|çöp|deleted/i.test(low)) return "trash";
  return "";
}

async function resolveFolderByRole(client, roleOrPath, { createIfMissing = false } = {}) {
  const raw = String(roleOrPath || "").trim();
  if (!raw) return "INBOX";
  const want = raw.toLowerCase();
  const roleMap = {
    inbox: "inbox",
    sent: "sent",
    drafts: "drafts",
    archive: "archive",
    junk: "junk",
    spam: "junk",
    trash: "trash",
  };
  const fallbackNames = {
    inbox: "INBOX",
    sent: "Sent",
    drafts: "Drafts",
    archive: "Archive",
    junk: "Junk",
    trash: "Trash",
  };
  const targetRole = roleMap[want] || "";
  if (!targetRole) return raw;
  try {
    const list = await client.list();
    const hit = list.find((f) => normalizeRole(f) === targetRole);
    if (hit?.path) return hit.path;
  } catch {
    // Fallback to standard name
  }
  const fallback = fallbackNames[targetRole] || raw;
  if (createIfMissing && targetRole !== "inbox") {
    await client.mailboxCreate(fallback).catch(() => {});
  }
  return fallback;
}

function matchesSearch(msg, search, adv = {}) {
  const q = String(search || "").trim().toLocaleLowerCase("tr-TR");
  const fromStr = (msg.from || []).map((a) => `${a.name || ""} ${a.address || ""}`).join(" ").toLocaleLowerCase("tr-TR");
  const toStr = (msg.to || []).map((a) => `${a.name || ""} ${a.address || ""}`).join(" ").toLocaleLowerCase("tr-TR");
  const subjStr = String(msg.subject || "").toLocaleLowerCase("tr-TR");
  if (q && !`${fromStr} ${toStr} ${subjStr}`.includes(q)) return false;
  if (adv.from && !fromStr.includes(String(adv.from).toLocaleLowerCase("tr-TR"))) return false;
  if (adv.to && !toStr.includes(String(adv.to).toLocaleLowerCase("tr-TR"))) return false;
  if (adv.subject && !subjStr.includes(String(adv.subject).toLocaleLowerCase("tr-TR"))) return false;
  if (adv.since && msg.date && Date.parse(msg.date) < Date.parse(adv.since)) return false;
  if (adv.before && msg.date && Date.parse(msg.date) > Date.parse(adv.before) + 86400000) return false;
  return true;
}

function toSafeError(err) {
  if (err instanceof HttpsError) return err;
  return new HttpsError("internal", String(err?.message || "Beklenmeyen posta hatası.").slice(0, 320));
}

export const onurozbayMail = onCall(
  {
    region: REGION,
    invoker: "public",
    secrets: [MASTER_KEY],
    timeoutSeconds: 120,
    memory: "512MiB",
    minInstances: 0,
    maxInstances: 3,
    cors: [
      "https://www.onurozbay.com.tr",
      "https://onurozbay.com.tr",
      "https://onurozbay1.web.app",
      "https://onurozbay1.firebaseapp.com",
      /^http:\/\/localhost:\d+$/,
    ],
  },
  async (request) => {
    try {
      const actor = requireAdminActor(request);
      const data = request.data || {};
      const action = String(data.action || "").trim();

      if (action === "health") {
        return { ok: true, masterKeyConfigured: Boolean(MASTER_KEY.value()) };
      }

      if (action === "accounts") {
        const [snap, vaultSnap] = await Promise.all([
          db.collection("mailAccountMeta").get(),
          db.collection("mailVault").get(),
        ]);
        const vaultMap = new Map(vaultSnap.docs.map((v) => [v.id, v.data()]));
        const accounts = [];
        for (const d of snap.docs) {
          const meta = d.data();
          const vaultData = vaultMap.get(d.id);
          const hasVault = Boolean(vaultData?.encryptedPassword);
          let summary = { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 };
          if (data.withCounts && hasVault && MASTER_KEY.value()) {
            try {
              const acc = { id: d.id, ...meta, password: decryptSecret(vaultData.encryptedPassword, MASTER_KEY.value()) };
              summary = await withImap(acc, async (c) => {
                const st = await c.status("INBOX", { messages: true, unseen: true });
                let usedMb = 0;
                try {
                  const q = await c.getQuota("INBOX");
                  if (q?.storage?.usage) usedMb = Math.round((Number(q.storage.usage) / 1024) * 10) / 10;
                } catch {
                  // Server may not advertise QUOTA
                }
                return { ok: true, inboxTotal: st.messages || 0, inboxUnseen: st.unseen || 0, usedMb };
              });
            } catch (e) {
              summary = { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0, error: String(e?.message || "Bağlantı hatası").slice(0, 140) };
            }
          }
          accounts.push({
            id: d.id,
            ...meta,
            hasCredentials: hasVault,
            credentialSource: hasVault ? "Şifreli Kasa (AES-256-GCM)" : "Parola tanımlanmadı",
            summary,
          });
        }
        return { accounts, masterKeyConfigured: Boolean(MASTER_KEY.value()) };
      }

      if (action === "saveAccountCredentials") {
        const key = MASTER_KEY.value();
        if (!key) throw new HttpsError("failed-precondition", "ONUROZBAY_MAIL_MASTER_KEY tanımlı değil.");
        const accountId = String(data.accountId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
        const imapResolved = await resolveSafeMailHost(data.imapHost || "mail.kurumsaleposta.com");
        const smtpResolved = await resolveSafeMailHost(data.smtpHost || imapResolved.host);
        const imapHost = imapResolved.host;
        const smtpHost = smtpResolved.host;
        const imapPort = Number(data.imapPort || 993);
        const smtpPort = Number(data.smtpPort || 465);
        const email = String(data.email || "").trim().toLowerCase();
        const password = String(data.password || "");
        if (!accountId || !email || !password) throw new HttpsError("invalid-argument", "Hesap, e-posta ve parola zorunludur.");

        const probe = { email, password, imapHost, imapPort, smtpHost, smtpPort };
        const st = await withImap(probe, (c) => c.status("INBOX", { messages: true, unseen: true }));
        await verifySmtp(probe);

        await db.collection("mailVault").doc(accountId).set({
          encryptedPassword: encryptSecret(password, key),
          updatedAt: FieldValue.serverTimestamp(),
        });
        await db.collection("mailAccountMeta").doc(accountId).set({
          tenantId: TENANT_ID,
          email,
          imapHost,
          imapPort,
          imapSecure: imapPort === 993,
          smtpHost,
          smtpPort,
          smtpSecure: smtpPort === 465,
          quotaLimitMb: Number(data.quotaLimitMb || 1024),
          updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        await writeAuditLog(actor, "mail_credentials_saved", accountId, {
          email,
          imapHost,
          imapPort,
          smtpHost,
          smtpPort,
        });
        return { ok: true, id: accountId, email, inboxMessages: st.messages || 0 };
      }

      if (action === "saveAccountSettings") {
        const accountId = String(data.accountId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
        if (!accountId) throw new HttpsError("invalid-argument", "Hesap kimliği eksik.");
        const patch = {
          tenantId: TENANT_ID,
          updatedAt: FieldValue.serverTimestamp(),
        };
        const changedFields = [];
        for (const k of ["displayName", "department", "defaultReplyTo", "color", "signatureText", "signatureHtml", "signatureReplyText", "signatureReplyHtml", "autoReplySubject", "autoReplyBody"]) {
          if (data[k] !== undefined) {
            patch[k] = String(data[k] || "").slice(0, k.includes("Html") ? 20000 : 2000);
            changedFields.push(k);
          }
        }
        for (const k of ["signatureEnabled", "autoReplyEnabled"]) {
          if (data[k] !== undefined) {
            patch[k] = Boolean(data[k]);
            changedFields.push(k);
          }
        }
        if (data.allowedRoles !== undefined) {
          if (!Array.isArray(data.allowedRoles) || data.allowedRoles.some((r) => typeof r !== "string" || !ALLOWED_ACCOUNT_ROLES.has(r))) {
            throw new HttpsError("invalid-argument", "Geçersiz allowedRoles değeri. Yalnızca super_admin veya admin kabul edilir.");
          }
          patch.allowedRoles = [...new Set(data.allowedRoles)];
          changedFields.push("allowedRoles");
        }
        await db.collection("mailAccountMeta").doc(accountId).set(patch, { merge: true });
        await writeAuditLog(actor, "mail_account_settings_updated", accountId, { changedFields });
        return { ok: true };
      }

      if (action === "removeAccount") {
        const accountId = String(data.accountId || "").trim();
        if (!accountId || accountId === "onurozbay_info" || accountId === "onova_info") {
          throw new HttpsError("failed-precondition", "Ana kurumsal hesaplar silinemez.");
        }
        await db.collection("mailVault").doc(accountId).delete().catch(() => {});
        await db.collection("mailAccountMeta").doc(accountId).delete().catch(() => {});
        await writeAuditLog(actor, "mail_account_removed", accountId, {});
        return { ok: true };
      }

      if (action === "testAccount") {
        let acc;
        if (data.password && data.email) {
          const imapResolved = await resolveSafeMailHost(data.imapHost || "mail.kurumsaleposta.com");
          const smtpResolved = await resolveSafeMailHost(data.smtpHost || imapResolved.host);
          acc = {
            email: String(data.email).trim().toLowerCase(),
            password: String(data.password),
            imapHost: imapResolved.host,
            imapPort: Number(data.imapPort || 993),
            smtpHost: smtpResolved.host,
            smtpPort: Number(data.smtpPort || 465),
          };
        } else {
          acc = await loadAccountWithSecret(String(data.accountId || ""));
          if (data.password) acc.password = String(data.password);
        }
        const st = await withImap(acc, (c) => c.status("INBOX", { messages: true, unseen: true }));
        await verifySmtp(acc);
        return { ok: true, imap: true, smtp: true, inboxMessages: st.messages || 0, inboxUnseen: st.unseen || 0 };
      }

      if (action === "listMessages") {
        const accountIds = data.accountId === "all"
          ? (await db.collection("mailVault").get()).docs.map((d) => d.id)
          : [String(data.accountId || "")];
        const requestedFolder = String(data.folder || "INBOX");
        const page = Math.max(1, Number(data.page || 1));
        const pageSize = Math.min(60, Math.max(10, Number(data.pageSize || 30)));
        const messages = [];
        let folders = [];
        const errors = [];

        for (const id of accountIds) {
          try {
            const acc = await loadAccountWithSecret(id);
            if (data.accountId === "all" && acc.enabled === false) continue;
            await withImap(acc, async (c) => {
              const targetFolder = await resolveFolderByRole(c, requestedFolder);
              if (data.includeFolders && !folders.length) {
                const list = await c.list();
                const outFolders = [];
                for (const f of list.slice(0, 16)) {
                  let unseen = 0;
                  let totalMsgs = 0;
                  try {
                    const st = await c.status(f.path, { messages: true, unseen: true });
                    unseen = Number(st.unseen || 0);
                    totalMsgs = Number(st.messages || 0);
                  } catch {
                    // Skip non-selectable folders
                  }
                  outFolders.push({ path: f.path, name: f.name, role: normalizeRole(f), unseen, total: totalMsgs });
                }
                folders = outFolders;
              }
              const lock = await c.getMailboxLock(targetFolder);
              try {
                const totalInBox = c.mailbox.exists || 0;
                if (!totalInBox) return;
                const hasQuery = Boolean(String(data.search || "").trim() || Object.values(data.advanced || {}).some(Boolean));
                const windowSize = hasQuery ? 350 : 250;
                const start = Math.max(1, totalInBox - windowSize + 1);
                for await (const msg of c.fetch(`${start}:${totalInBox}`, { envelope: true, flags: true, uid: true, bodyStructure: true })) {
                  const row = {
                    accountId: id,
                    folder: targetFolder,
                    uid: msg.uid,
                    subject: msg.envelope?.subject || "",
                    from: msg.envelope?.from || [],
                    to: msg.envelope?.to || [],
                    date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : "",
                    seen: msg.flags?.has("\\Seen") || false,
                    flagged: msg.flags?.has("\\Flagged") || false,
                    hasAttachments: JSON.stringify(msg.bodyStructure || {}).includes("attachment"),
                  };
                  if (!matchesSearch(row, data.search, data.advanced || {})) continue;
                  if (data.filter === "unread" && row.seen) continue;
                  if (data.filter === "flagged" && !row.flagged) continue;
                  if (data.filter === "attachments" && !row.hasAttachments) continue;
                  messages.push(row);
                }
              } finally {
                lock.release();
              }
            });
          } catch (e) {
            errors.push({ accountId: id, error: String(e?.message || "Okuma hatası").slice(0, 140) });
          }
        }
        messages.sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0));
        const total = messages.length;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(page, totalPages);
        const sliceStart = (safePage - 1) * pageSize;
        return {
          messages: messages.slice(sliceStart, sliceStart + pageSize),
          total,
          page: safePage,
          pageSize,
          totalPages,
          hasMore: safePage < totalPages,
          unseen: messages.filter((m) => !m.seen).length,
          folders,
          errors,
        };
      }

      if (action === "getMessage") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const folder = String(data.folder || "INBOX");
        const uid = Number(data.uid);
        return withImap(acc, async (c) => {
          const lock = await c.getMailboxLock(folder);
          try {
            const raw = await c.download(uid, undefined, { uid: true });
            const parsed = await simpleParser(raw.content);
            if (data.markSeen) await c.messageFlagsAdd(uid, ["\\Seen"], { uid: true }).catch(() => {});
            const rawHeaders = [...(parsed.headers?.entries?.() || [])].map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join("\n").slice(0, 12000);
            return {
              accountId: acc.id,
              folder,
              uid,
              subject: parsed.subject || "",
              from: parsed.from?.value || [],
              to: parsed.to?.value || [],
              cc: parsed.cc?.value || [],
              replyTo: parsed.replyTo?.value || [],
              date: parsed.date ? parsed.date.toISOString() : "",
              text: parsed.text || "",
              html: parsed.html
                ? sanitizeHtml(parsed.html, {
                    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "table", "thead", "tbody", "tr", "td", "th", "style", "span", "div"]),
                    allowedAttributes: {
                      "*": ["style", "class", "align", "valign", "bgcolor", "width", "height", "colspan", "rowspan", "cellpadding", "cellspacing", "border"],
                      a: ["href", "target", "rel"],
                      img: ["src", "alt", "width", "height"],
                    },
                    allowedSchemes: ["http", "https", "mailto", "tel", "data"],
                  })
                : "",
              messageId: parsed.messageId || "",
              references: Array.isArray(parsed.references) ? parsed.references : (parsed.references ? [parsed.references] : []),
              authResults: parseAuthResults(parsed.headers),
              unsubscribe: parseUnsubscribe(parsed.headers),
              calendarEvent: parseCalendarEvent(parsed.attachments || []),
              rawHeaders,
              attachments: (parsed.attachments || []).map((a, idx) => ({
                index: idx,
                filename: a.filename || `ek-${idx + 1}`,
                contentType: a.contentType || "application/octet-stream",
                size: a.size || a.content?.length || 0,
              })),
            };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "getRawMessage") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        return withImap(acc, async (c) => {
          const lock = await c.getMailboxLock(String(data.folder || "INBOX"));
          try {
            const raw = await c.download(Number(data.uid), undefined, { uid: true });
            const chunks = [];
            for await (const ch of raw.content) chunks.push(ch);
            return { ok: true, raw: Buffer.concat(chunks).toString("utf8") };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "downloadAttachment") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const idx = Number(data.attachmentIndex || 0);
        return withImap(acc, async (c) => {
          const lock = await c.getMailboxLock(String(data.folder || "INBOX"));
          try {
            const raw = await c.download(Number(data.uid), undefined, { uid: true });
            const parsed = await simpleParser(raw.content);
            const att = (parsed.attachments || [])[idx];
            if (!att) throw new HttpsError("not-found", "Ek dosya bulunamadı.");
            return {
              filename: att.filename || `ek-${idx + 1}`,
              contentType: att.contentType || "application/octet-stream",
              size: att.size || att.content?.length || 0,
              contentBase64: Buffer.from(att.content).toString("base64"),
            };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "sendMessage") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const smtpResolved = await resolveSafeMailHost(acc.smtpHost || acc.imapHost);
        const port = Number(acc.smtpPort || 465);
        const mailOpts = {
          from: `${acc.displayName || acc.email} <${acc.email}>`,
          replyTo: data.replyTo || acc.defaultReplyTo || undefined,
          to: data.to,
          cc: data.cc || undefined,
          bcc: data.bcc || undefined,
          subject: data.subject,
          text: data.text || "",
          html: data.html || undefined,
          priority: ["high", "low", "normal"].includes(data.priority) ? data.priority : "normal",
          inReplyTo: data.inReplyTo || undefined,
          references: Array.isArray(data.references) && data.references.length ? data.references : undefined,
          attachments: (data.attachments || []).map((a) => ({
            filename: a.filename,
            contentType: a.contentType,
            content: Buffer.from(a.contentBase64, "base64"),
          })),
        };
        const transporter = nodemailer.createTransport({
          host: smtpResolved.address,
          port,
          secure: port === 465,
          tls: { servername: smtpResolved.host },
          auth: { user: acc.email, pass: acc.password },
        });
        const info = await transporter.sendMail(mailOpts);
        // Best-effort copy into IMAP Sent folder so Gönderilmiş stays in sync
        try {
          const mimeBuilder = nodemailer.createTransport({ streamTransport: true, buffer: true });
          const built = await mimeBuilder.sendMail({ ...mailOpts, messageId: info.messageId });
          if (built?.message) {
            await withImap(acc, async (c) => {
              const sentPath = await resolveFolderByRole(c, "sent", { createIfMissing: true });
              await c.append(sentPath, built.message, ["\\Seen"]);
            });
          }
        } catch {
          // Non-blocking: SMTP delivery already succeeded
        }
        await db.collection("email_logs").add({
          tenantId: TENANT_ID,
          direction: "outbound",
          from: acc.email,
          to: data.to,
          cc: data.cc || "",
          subject: data.subject || "",
          body: String(data.text || "").slice(0, 4000),
          status: "sent",
          provider: "onurozbayMail_smtp",
          messageId: info.messageId || "",
          trackingId: data.trackingId || null,
          isRead: true,
          isArchived: false,
          createdAt: FieldValue.serverTimestamp(),
        }).catch(() => {});
        return { ok: true, messageId: info.messageId };
      }

      if (action === "setFlags") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const uids = (data.uids || []).map(Number).filter((x) => x > 0);
        if (!uids.length) return { ok: true };
        return withImap(acc, async (c) => {
          const lock = await c.getMailboxLock(String(data.folder || "INBOX"));
          try {
            if (Array.isArray(data.addFlags) && data.addFlags.length) await c.messageFlagsAdd(uids, data.addFlags, { uid: true });
            if (Array.isArray(data.removeFlags) && data.removeFlags.length) await c.messageFlagsRemove(uids, data.removeFlags, { uid: true });
            return { ok: true, count: uids.length };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "moveMessages") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const uids = (data.uids || []).map(Number).filter((x) => x > 0);
        const requestedTarget = String(data.targetRole || data.targetFolder || "Archive");
        if (!uids.length) return { ok: true };
        return withImap(acc, async (c) => {
          const target = await resolveFolderByRole(c, requestedTarget, { createIfMissing: true });
          const lock = await c.getMailboxLock(String(data.folder || "INBOX"));
          try {
            await c.messageMove(uids, target, { uid: true });
            return { ok: true, count: uids.length, targetFolder: target };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "deleteMessages") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const uids = (data.uids || []).map(Number).filter((x) => x > 0);
        const folder = String(data.folder || "INBOX");
        const permanent = Boolean(data.permanent);
        if (!uids.length) return { ok: true };
        return withImap(acc, async (c) => {
          const isTrashOrSpam = /trash|çöp|deleted|junk|spam|gereksiz/i.test(folder);
          const trashPath = !permanent && !isTrashOrSpam
            ? await resolveFolderByRole(c, "trash", { createIfMissing: true })
            : "";
          const lock = await c.getMailboxLock(folder);
          try {
            if (permanent || isTrashOrSpam) {
              await c.messageDelete(uids, { uid: true });
              return { ok: true, count: uids.length, permanent: true };
            }
            await c.messageMove(uids, trashPath, { uid: true }).catch(() => c.messageDelete(uids, { uid: true }));
            return { ok: true, count: uids.length, movedTo: trashPath };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "createFolder") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        await withImap(acc, (c) => c.mailboxCreate(String(data.name || "").trim()));
        return { ok: true };
      }

      if (action === "renameFolder") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        await withImap(acc, (c) => c.mailboxRename(String(data.oldPath || ""), String(data.newPath || "").trim()));
        return { ok: true };
      }

      if (action === "deleteFolder") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        await withImap(acc, (c) => c.mailboxDelete(String(data.path || "")));
        return { ok: true };
      }

      if (action === "markAllRead") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        return withImap(acc, async (c) => {
          const folder = await resolveFolderByRole(c, String(data.folder || "INBOX"));
          const lock = await c.getMailboxLock(folder);
          try {
            const total = c.mailbox.exists || 0;
            if (total > 0) await c.messageFlagsAdd(`1:${total}`, ["\\Seen"]);
            return { ok: true, count: total };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "emptyFolder") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const requested = String(data.folder || "Trash");
        if (!/trash|junk|spam|çöp|gereksiz|deleted/i.test(requested)) {
          throw new HttpsError("permission-denied", "Yalnızca Çöp Kutusu veya Spam klasörü toplu boşaltılabilir.");
        }
        return withImap(acc, async (c) => {
          const folder = await resolveFolderByRole(c, requested);
          const lock = await c.getMailboxLock(folder);
          try {
            const total = c.mailbox.exists || 0;
            if (total > 0) await c.messageDelete(`1:${total}`);
            return { ok: true, count: total };
          } finally {
            lock.release();
          }
        });
      }

      if (action === "applyRules") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const rulesSnap = await db.collection("mailRules").where("tenantId", "==", TENANT_ID).get();
        const rules = rulesSnap.docs.map((d) => d.data()).filter((r) => r.enabled !== false);
        if (!rules.length) return { ok: true, matched: 0 };
        let matched = 0;
        await withImap(acc, async (c) => {
          const folder = await resolveFolderByRole(c, String(data.folder || "INBOX"));
          const lock = await c.getMailboxLock(folder);
          try {
            const total = c.mailbox.exists || 0;
            if (!total) return;
            const start = Math.max(1, total - 99);
            for await (const msg of c.fetch(`${start}:${total}`, { envelope: true, uid: true })) {
              for (const r of rules) {
                const hay = r.field === "from"
                  ? (msg.envelope?.from || []).map((a) => `${a.name || ""} ${a.address || ""}`).join(" ")
                  : r.field === "to"
                    ? (msg.envelope?.to || []).map((a) => `${a.name || ""} ${a.address || ""}`).join(" ")
                    : String(msg.envelope?.subject || "");
                const val = String(r.value || "").toLocaleLowerCase("tr-TR");
                const low = hay.toLocaleLowerCase("tr-TR");
                const ok = r.condition === "equals" ? low === val : r.condition === "starts" ? low.startsWith(val) : low.includes(val);
                if (!ok) continue;
                matched += 1;
                if (r.action === "star") await c.messageFlagsAdd(msg.uid, ["\\Flagged"], { uid: true }).catch(() => {});
                else if (r.action === "read") await c.messageFlagsAdd(msg.uid, ["\\Seen"], { uid: true }).catch(() => {});
                else if (r.action === "label" && r.target) {
                  const mid = `${acc.id}__${folder}__${msg.uid}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 140);
                  await db.collection("mailMeta").doc(mid).set({
                    tenantId: TENANT_ID,
                    tags: FieldValue.arrayUnion(String(r.target).trim()),
                    updatedAt: FieldValue.serverTimestamp(),
                  }, { merge: true }).catch(() => {});
                } else if (r.action === "move" && r.target) {
                  const dest = await resolveFolderByRole(c, r.target, { createIfMissing: true });
                  await c.messageMove(msg.uid, dest, { uid: true }).catch(() => {});
                }
              }
            }
          } finally {
            lock.release();
          }
        });
        return { ok: true, matched };
      }

      if (action === "archiveMessages") {
        const acc = await loadAccountWithSecret(String(data.accountId || ""));
        const olderThanDays = Math.max(30, Number(data.olderThanDays || 365));
        const cutoff = new Date(Date.now() - olderThanDays * 86400000);
        let moved = 0;
        const archivedMeta = [];
        await withImap(acc, async (c) => {
          const archivePath = await resolveFolderByRole(c, "archive", { createIfMissing: true });
          const lock = await c.getMailboxLock("INBOX");
          try {
            const uids = await c.search({ before: cutoff }, { uid: true });
            const batch = Array.isArray(uids) ? uids.slice(0, 50) : [];
            if (batch.length) {
              for await (const msg of c.fetch(batch, { envelope: true, uid: true, size: true }, { uid: true })) {
                archivedMeta.push({
                  accountId: acc.id,
                  accountEmail: acc.email || acc.id,
                  from: String(msg.envelope?.from?.[0]?.address || ""),
                  subject: String(msg.envelope?.subject || "(Konusuz)").slice(0, 180),
                  size: Number(msg.size || 0),
                  archivedAtIso: new Date().toISOString(),
                });
              }
              await c.messageMove(batch, archivePath, { uid: true });
              moved = batch.length;
            }
          } finally {
            lock.release();
          }
        });
        for (const row of archivedMeta) {
          await db.collection("mailArchive").add({ tenantId: TENANT_ID, ...row, createdAt: FieldValue.serverTimestamp() }).catch(() => {});
        }
        return { ok: true, archivedCount: moved };
      }

      if (action === "scanNow") {
        const res = await runUnifiedMailboxScan();
        return { ok: true, ...res };
      }

      throw new HttpsError("unimplemented", `Desteklenmeyen işlem: ${action}`);
    } catch (err) {
      throw toSafeError(err);
    }
  }
);

async function runUnifiedMailboxScan() {
  const key = MASTER_KEY.value();
  if (!key) return { scanned: 0, newCount: 0, accounts: [] };

  const vaultSnap = await db.collection("mailVault").get();
  if (vaultSnap.empty) return { scanned: 0, newCount: 0, accounts: [] };

  const deadline = Date.now() + 45_000;
  let scanned = 0;
  let newCount = 0;
  const accountsOut = [];

  for (const vDoc of vaultSnap.docs) {
    if (Date.now() > deadline) break;
    const accountId = vDoc.id;
    try {
      const metaRef = db.collection("mailAccountMeta").doc(accountId);
      const metaSnap = await metaRef.get();
      if (!metaSnap.exists) continue;
      const meta = metaSnap.data() || {};
      if (meta.enabled === false) continue;

      const password = decryptSecret(vDoc.data().encryptedPassword, key);
      const acc = { id: accountId, ...meta, password };
      const scanRef = db.collection("mailMeta").doc(`hourly_scan_${accountId}`);
      const prevSnap = await scanRef.get();
      const prev = prevSnap.exists ? prevSnap.data() || {} : {};
      const lastUid = Number(prev.lastUid || 0);

      const result = await withImap(acc, async (c) => {
        const st = await c.status("INBOX", { messages: true, unseen: true, uidNext: true });
        const newItems = [];
        const uidNext = Number(st.uidNext || 0);
        let maxSeenUid = lastUid;
        if (st.unseen > 0 && uidNext > lastUid + 1) {
          const lock = await c.getMailboxLock("INBOX");
          try {
            const uids = await c.search({ unseen: true }, { uid: true });
            const sorted = (Array.isArray(uids) ? uids : [])
              .map(Number)
              .filter((u) => u > lastUid)
              .sort((a, b) => a - b);
            const hasMore = sorted.length > 20;
            // On initial scan (lastUid === 0), import the 20 newest unread and set baseline
            // so historic backlog doesn't flood email_logs. On subsequent scans, process oldest
            // 20 first and only advance lastUid through processed UIDs so zero emails are skipped.
            const fresh = lastUid === 0 && hasMore ? sorted.slice(-20) : sorted.slice(0, 20);
            if (fresh.length) {
              for await (const msg of c.fetch(fresh, { envelope: true, uid: true }, { uid: true })) {
                newItems.push({
                  uid: msg.uid,
                  subject: String(msg.envelope?.subject || "(Konusuz)").slice(0, 180),
                  from: String(msg.envelope?.from?.[0]?.address || "").toLowerCase(),
                  date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : new Date().toISOString(),
                });
              }
            }
            if (lastUid > 0 && hasMore) {
              maxSeenUid = Math.max(lastUid, ...fresh);
            } else {
              maxSeenUid = Math.max(lastUid, ...fresh, uidNext > 0 ? uidNext - 1 : 0);
            }
          } finally {
            lock.release();
          }
        } else {
          maxSeenUid = Math.max(lastUid, uidNext > 0 ? uidNext - 1 : 0);
        }
        return {
          inboxTotal: Number(st.messages || 0),
          inboxUnseen: Number(st.unseen || 0),
          maxSeenUid,
          newItems,
        };
      });

      scanned += 1;
      newCount += result.newItems.length;
      const nowIso = new Date().toISOString();
      const countChanged = prev.inboxTotal !== result.inboxTotal || prev.inboxUnseen !== result.inboxUnseen || prev.ok !== true;

      if (countChanged) {
        await metaRef.set({
          summary: {
            ok: true,
            inboxTotal: result.inboxTotal,
            inboxUnseen: result.inboxUnseen,
            lastScanIso: nowIso,
          },
        }, { merge: true });
      }

      if (countChanged || result.maxSeenUid > lastUid) {
        await scanRef.set({
          tenantId: TENANT_ID,
          ok: true,
          inboxTotal: result.inboxTotal,
          inboxUnseen: result.inboxUnseen,
          lastUid: result.maxSeenUid,
          lastScanIso: nowIso,
        }, { merge: true });
      }

      for (const item of result.newItems) {
        const logId = `imap_${accountId}_${item.uid}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
        await db.collection("email_logs").doc(logId).set({
          tenantId: TENANT_ID,
          direction: "inbound",
          mailbox: meta.email || accountId,
          from: item.from || "bilinmeyen",
          to: meta.email || "",
          subject: item.subject,
          body: "",
          status: "received",
          provider: "onurozbayMail_unified",
          isRead: false,
          isArchived: false,
          createdAt: FieldValue.serverTimestamp(),
          receivedAtIso: item.date,
        }, { merge: true });
      }
      accountsOut.push({ accountId, email: meta.email || accountId, ok: true, inboxTotal: result.inboxTotal, inboxUnseen: result.inboxUnseen, newCount: result.newItems.length });
    } catch (e) {
      await db.collection("mailMeta").doc(`hourly_scan_${accountId}`).set({
        tenantId: TENANT_ID,
        ok: false,
        lastError: String(e?.message || "Tarama hatası").slice(0, 180),
        lastScanIso: new Date().toISOString(),
      }, { merge: true }).catch(() => {});
      accountsOut.push({ accountId, ok: false, error: String(e?.message || "Tarama hatası").slice(0, 140) });
    }
  }
  return { scanned, newCount, accounts: accountsOut };
}

// Single unified hourly mail scanner for ALL accounts stored in mailVault
// (e.g. info@onurozbay.com.tr + info@onovaakademi.com.tr in ONE low-cost run/hour).
export const onurozbayMailHourlyScan = onSchedule(
  {
    schedule: "0 * * * *",
    timeZone: "Europe/Istanbul",
    region: REGION,
    memory: "256MiB",
    minInstances: 0,
    maxInstances: 1,
    timeoutSeconds: 60,
    retryConfig: { retryCount: 0 },
    secrets: [MASTER_KEY],
  },
  async () => {
    await runUnifiedMailboxScan();
  }
);
