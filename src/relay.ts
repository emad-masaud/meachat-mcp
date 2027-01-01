import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export type OmnichannelName = "whatsapp" | "instagram" | "facebook" | "telegram" | "webchat" | "other";

export interface OmnichannelEvent {
  id: string;
  received_at: string;
  channel: OmnichannelName;
  event: string;
  bot_id?: string;
  subscriber_id?: string;
  subscriber_name?: string;
  username_or_phone?: string;
  last_message?: string;
  label?: string;
  simulated?: boolean;
  raw?: Record<string, unknown>;
}

const MAX_EVENTS_PER_TENANT = 200;
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const VALID_CHANNELS = new Set<OmnichannelName>([
  "whatsapp",
  "instagram",
  "facebook",
  "telegram",
  "webchat",
  "other",
]);

function getRelaySalt(): string {
  return process.env.MEACHAT_MCP_RELAY_SALT || "meachat-mcp-default-local-salt-change-in-prod";
}

function getDataDir(): string {
  return process.env.MEACHAT_MCP_DATA_DIR || "/srv/agents-data/state/meachat-mcp-relay";
}

function getPublicBaseUrl(): string {
  return (process.env.MEACHAT_MCP_PUBLIC_URL || "https://mcp.meachat.com").replace(/\/+$/, "");
}

function hmacHex(salt: string, data: string): string {
  return crypto.createHmac("sha256", salt).update(data).digest("hex");
}

export function deriveTenantHook(apiKey: string): {
  hookId: string;
  secret: string;
  webhookUrl: string;
} {
  const salt = getRelaySalt();
  const hookId = hmacHex(salt, `hook:${apiKey.trim()}`).slice(0, 24);
  const secret = hmacHex(salt, `sig:${hookId}`).slice(0, 32);
  const webhookUrl = `${getPublicBaseUrl()}/hook/${hookId}?secret=${secret}`;
  return { hookId, secret, webhookUrl };
}

export function verifyTenantHookSecret(hookId: string, providedSecret: string): boolean {
  if (!/^[a-f0-9]{24}$/.test(hookId) || !providedSecret) return false;
  const expected = hmacHex(getRelaySalt(), `sig:${hookId}`).slice(0, 32);
  const a = Buffer.from(providedSecret.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function tenantFilePath(hookId: string): string {
  if (!/^[a-f0-9]{24}$/.test(hookId)) {
    throw new Error("Invalid hookId");
  }
  return path.join(getDataDir(), `${hookId}.json`);
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
}

function loadTenantEvents(hookId: string): OmnichannelEvent[] {
  const file = tenantFilePath(hookId);
  if (!fs.existsSync(file)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - RETENTION_MS;
    return parsed.filter((ev) => {
      const ts = Date.parse(ev?.received_at || "");
      return Number.isFinite(ts) && ts >= cutoff;
    });
  } catch {
    return [];
  }
}

function saveTenantEvents(hookId: string, events: OmnichannelEvent[]) {
  const dir = getDataDir();
  ensureDir(dir);
  const file = tenantFilePath(hookId);
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(events.slice(0, MAX_EVENTS_PER_TENANT), null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function normalizeChannel(raw: unknown): OmnichannelName {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "ig" || s === "insta" || s.includes("instagram")) return "instagram";
  if (s === "fb" || s.includes("facebook") || s.includes("messenger")) return "facebook";
  if (s === "tg" || s.includes("telegram")) return "telegram";
  if (s === "web" || s.includes("webchat") || s.includes("website")) return "webchat";
  if (s === "wa" || s.includes("whatsapp")) return "whatsapp";
  return VALID_CHANNELS.has(s as OmnichannelName) ? (s as OmnichannelName) : "other";
}

function clip(val: unknown, maxLen = 500): string | undefined {
  if (val === undefined || val === null) return undefined;
  const str = String(val).trim();
  if (!str) return undefined;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

export function recordOmnichannelEvent(
  hookId: string,
  payload: Record<string, unknown>,
  simulated = false
): OmnichannelEvent {
  const ev: OmnichannelEvent = {
    id: `evt_${crypto.randomBytes(6).toString("hex")}`,
    received_at: new Date().toISOString(),
    channel: normalizeChannel(payload.channel || payload.platform || payload.source_channel),
    event: clip(payload.event || payload.event_type || payload.type || "message", 64) || "message",
    bot_id: clip(payload.bot_id, 64),
    subscriber_id: clip(payload.subscriber_id || payload.chat_id, 128),
    subscriber_name: clip(payload.subscriber_name || payload.name || payload.first_name, 120),
    username_or_phone: clip(payload.username_or_phone || payload.phone || payload.username || payload.phone_number, 120),
    last_message: clip(payload.last_message || payload.message || payload.text, 1000),
    label: clip(payload.label || payload.labels, 120),
    simulated,
    raw: payload,
  };

  const existing = loadTenantEvents(hookId);
  existing.unshift(ev);
  saveTenantEvents(hookId, existing);
  return ev;
}

export function listOmnichannelEvents(
  apiKey: string,
  opts: { channel?: string; event?: string; limit?: number } = {}
): { hookId: string; total: number; events: OmnichannelEvent[] } {
  const { hookId } = deriveTenantHook(apiKey);
  let events = loadTenantEvents(hookId);
  if (opts.channel && opts.channel.trim()) {
    const targetCh = normalizeChannel(opts.channel);
    events = events.filter((e) => e.channel === targetCh);
  }
  if (opts.event && opts.event.trim()) {
    const targetEv = opts.event.trim().toLowerCase();
    events = events.filter((e) => e.event.toLowerCase() === targetEv);
  }
  const limit = Math.min(Math.max(Number(opts.limit || 25), 1), 100);
  return {
    hookId,
    total: events.length,
    events: events.slice(0, limit),
  };
}
