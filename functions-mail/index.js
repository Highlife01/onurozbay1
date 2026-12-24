import dns from "node:dns/promises";
import net from "node:net";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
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

if (!getApps().length) initializeApp();
const db = getFirestore();

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const low = ip.toLowerCase();
  return low === "::1" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80") || low.startsWith("::ffff:127.") || low.startsWith("::ffff:10.");
}

async function assertSafeMailHost(host) {
  const clean = String(host || "").trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(clean) || clean.includes("..")) {
    throw new HttpsError("invalid-argument", "Geçersiz posta sunucu adı.");
  }
  const addrs = await dns.lookup(clean, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new HttpsError("permission-denied", "Özel veya dahili IP adreslerine bağlantı engellendi.");
  }
  return clean;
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
  const host = await assertSafeMailHost(acc.imapHost);
  const client = new ImapFlow({
    host,
    port: Number(acc.imapPort || 993),
    secure: Number(acc.imapPort || 993) === 993,
    auth: { user: acc.email, pass: acc.password },
    logger: false,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.logout().catch(() => {});
  }
}

export const onurozbayMail = onCall(
  {
    region: REGION,
    secrets: [MASTER_KEY],
    timeoutSeconds: 120,
    memory: "512MiB",
    maxInstances: 5,
    cors: [
      "https://www.onurozbay.com.tr",
      "https://onurozbay.com.tr",
      "https://onurozbay1.web.app",
      "https://onurozbay1.firebaseapp.com",
      /^http:\/\/localhost:\d+$/,
    ],
  },
  async (request) => {
    requireAdminActor(request);
    const data = request.data || {};
    const action = String(data.action || "").trim();

    if (action === "health") return { ok: true, masterKeyConfigured: Boolean(MASTER_KEY.value()) };

    if (action === "accounts") {
      const snap = await db.collection("mailAccountMeta").get();
      const accounts = [];
      for (const d of snap.docs) {
        const meta = d.data();
        const vault = await db.collection("mailVault").doc(d.id).get();
        let summary = { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 };
        if (data.withCounts && vault.exists && MASTER_KEY.value()) {
          try {
            const acc = { id: d.id, ...meta, password: decryptSecret(vault.data().encryptedPassword, MASTER_KEY.value()) };
            summary = await withImap(acc, async (c) => {
              const st = await c.status("INBOX", { messages: true, unseen: true });
              return { ok: true, inboxTotal: st.messages || 0, inboxUnseen: st.unseen || 0, usedMb: 0 };
            });
          } catch {
            summary = { ok: false, inboxTotal: 0, inboxUnseen: 0, usedMb: 0 };
          }
        }
        accounts.push({ id: d.id, ...meta, hasCredentials: vault.exists, summary });
      }
      return { accounts, masterKeyConfigured: Boolean(MASTER_KEY.value()) };
    }

    if (action === "saveAccountCredentials") {
      const key = MASTER_KEY.value();
      if (!key) throw new HttpsError("failed-precondition", "ONUROZBAY_MAIL_MASTER_KEY tanımlı değil.");
      const accountId = String(data.accountId || "").trim();
      const imapHost = await assertSafeMailHost(data.imapHost || "mail.kurumsaleposta.com");
      const smtpHost = await assertSafeMailHost(data.smtpHost || imapHost);
      const email = String(data.email || "").trim().toLowerCase();
      const password = String(data.password || "");
      if (!accountId || !email || !password) throw new HttpsError("invalid-argument", "Eksik bilgi.");
      await withImap({ email, password, imapHost, imapPort: Number(data.imapPort || 993) }, async (c) => c.status("INBOX", { messages: true }));
      await db.collection("mailVault").doc(accountId).set({
        encryptedPassword: encryptSecret(password, key),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await db.collection("mailAccountMeta").doc(accountId).set({
        tenantId: TENANT_ID,
        email,
        imapHost,
        imapPort: Number(data.imapPort || 993),
        smtpHost,
        smtpPort: Number(data.smtpPort || 465),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      return { ok: true, id: accountId, email };
    }

    if (action === "testAccount") {
      const acc = await loadAccountWithSecret(String(data.accountId || ""));
      return withImap(acc, async (c) => {
        const st = await c.status("INBOX", { messages: true, unseen: true });
        return { ok: true, inboxMessages: st.messages || 0, inboxUnseen: st.unseen || 0 };
      });
    }

    if (action === "listMessages") {
      const accountIds = data.accountId === "all"
        ? (await db.collection("mailVault").get()).docs.map((d) => d.id)
        : [String(data.accountId || "")];
      const folder = String(data.folder || "INBOX");
      const messages = [];
      let folders = [];
      for (const id of accountIds) {
        try {
          const acc = await loadAccountWithSecret(id);
          await withImap(acc, async (c) => {
            if (data.includeFolders && !folders.length) {
              const list = await c.list();
              folders = list.map((f) => ({ path: f.path, name: f.name, role: f.specialUse?.replace(/^\\/, "").toLowerCase() || "" }));
            }
            const lock = await c.getMailboxLock(folder);
            try {
              const total = c.mailbox.exists || 0;
              if (!total) return;
              const start = Math.max(1, total - 29);
              for await (const msg of c.fetch(`${start}:${total}`, { envelope: true, flags: true, uid: true, bodyStructure: true })) {
                messages.push({
                  accountId: id,
                  folder,
                  uid: msg.uid,
                  subject: msg.envelope?.subject || "",
                  from: msg.envelope?.from || [],
                  to: msg.envelope?.to || [],
                  date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : "",
                  seen: msg.flags?.has("\\Seen") || false,
                  flagged: msg.flags?.has("\\Flagged") || false,
                  hasAttachments: JSON.stringify(msg.bodyStructure || {}).includes("attachment"),
                });
              }
            } finally {
              lock.release();
            }
          });
        } catch {
          // Skip unconfigured accounts gracefully
        }
      }
      messages.sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0));
      return { messages, total: messages.length, unseen: messages.filter((m) => !m.seen).length, folders };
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
          return {
            accountId: acc.id,
            folder,
            uid,
            subject: parsed.subject || "",
            from: parsed.from?.value || [],
            to: parsed.to?.value || [],
            cc: parsed.cc?.value || [],
            date: parsed.date ? parsed.date.toISOString() : "",
            text: parsed.text || "",
            html: parsed.html ? sanitizeHtml(parsed.html, { allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "table", "thead", "tbody", "tr", "td", "th"]), allowedAttributes: false }) : "",
            messageId: parsed.messageId || "",
            attachments: (parsed.attachments || []).map((a) => ({ filename: a.filename || "dosya", contentType: a.contentType, size: a.size })),
          };
        } finally {
          lock.release();
        }
      });
    }

    if (action === "sendMessage") {
      const acc = await loadAccountWithSecret(String(data.accountId || ""));
      const smtpHost = await assertSafeMailHost(acc.smtpHost || acc.imapHost);
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(acc.smtpPort || 465),
        secure: Number(acc.smtpPort || 465) === 465,
        auth: { user: acc.email, pass: acc.password },
      });
      const info = await transporter.sendMail({
        from: `${acc.displayName || acc.email} <${acc.email}>`,
        to: data.to,
        cc: data.cc || undefined,
        bcc: data.bcc || undefined,
        subject: data.subject,
        text: data.text,
        html: data.html || undefined,
        inReplyTo: data.inReplyTo || undefined,
        references: data.references || undefined,
        attachments: (data.attachments || []).map((a) => ({
          filename: a.filename,
          contentType: a.contentType,
          content: Buffer.from(a.contentBase64, "base64"),
        })),
      });
      return { ok: true, messageId: info.messageId };
    }

    if (action === "createFolder") {
      const acc = await loadAccountWithSecret(String(data.accountId || ""));
      await withImap(acc, (c) => c.mailboxCreate(String(data.name || "").trim()));
      return { ok: true };
    }

    throw new HttpsError("unimplemented", `Desteklenmeyen işlem: ${action}`);
  }
);
