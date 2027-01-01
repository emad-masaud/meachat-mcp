#!/usr/bin/env node
import http from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { MeaChatClient } from "./client.js";
import { createMeaChatMcpServer } from "./tools.js";

const HOST = process.env.MCP_HOST || "127.0.0.1";
const PORT = Number(process.env.MCP_PORT || 8788);
const BASE_URL = process.env.MEACHAT_API_BASE || "https://app.meachat.com/api/v2";

const MEACHAT_SQUARE_ICON_SVG = `<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
<rect width="512" height="512" fill="#180C39"/>
<g transform="translate(86, 136) scale(0.81)">
<path d="M333.413 117.752L265.819 235.501H318.224C335.692 235.501 350.122 226.385 359.236 212.711L360.755 210.432L413.919 117.752H333.413Z" fill="#FFB62F"/>
<path d="M268.098 0L200.504 117.749L132.91 235.498H212.656L280.25 117.749H333.413L401.767 0H268.098Z" fill="url(#p0)"/>
<path d="M238.478 52.4174L215.693 0H135.188L67.5941 117.749L0 235.498H79.7458L147.34 117.749L185.314 52.4174H238.478Z" fill="url(#p1)"/>
<circle cx="154.176" cy="280.325" r="15.19" fill="#C400EB"/>
<circle cx="206.581" cy="280.325" r="15.19" fill="#FF4E4C"/>
<circle cx="258.984" cy="280.325" r="15.19" fill="#FFB62F"/>
</g>
<defs>
<linearGradient id="p0" x1="337.388" y1="-8.06165" x2="196.564" y2="245.075" gradientUnits="userSpaceOnUse">
<stop stop-color="#FF4E4C"/><stop offset="1" stop-color="#FFB62F"/>
</linearGradient>
<linearGradient id="p1" x1="197.93" y1="7.39086" x2="54.9188" y2="250.055" gradientUnits="userSpaceOnUse">
<stop stop-color="#C400EB"/><stop offset="1" stop-color="#FF3C53"/>
</linearGradient>
</defs>
</svg>`;

function extractUserApiKey(req: http.IncomingMessage, url: URL): string {
  const auth = req.headers.authorization || "";
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const headerKey = req.headers["x-api-key"] || req.headers["x-meachat-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) {
    return headerKey.trim();
  }
  const queryKey = url.searchParams.get("token") || url.searchParams.get("api_key") || url.searchParams.get("apiToken") || "";
  if (queryKey.trim()) {
    return queryKey.trim();
  }
  return "";
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve(undefined);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function setCorsHeaders(res: http.ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-api-key, x-meachat-api-key, x-phone-number-id, mcp-session-id"
  );
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);

  if (
    (url.pathname === "/favicon.svg" ||
      url.pathname === "/favicon.ico" ||
      url.pathname === "/icon.svg") &&
    req.method === "GET"
  ) {
    res.writeHead(200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    });
    res.end(MEACHAT_SQUARE_ICON_SVG);
    return;
  }

  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "meachat-remote-mcp",
        version: "2.0.0",
        mode: "stateless-multi-tenant",
        tools: 22,
        endpoint: "/mcp",
      })
    );
    return;
  }

  if (url.pathname === "/" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify(
        {
          name: "MeaChat Official Remote MCP Server (مياشات)",
          endpoint: "https://mcp.meachat.com/mcp",
          auth: "Send your personal MeaChat API key via header: Authorization: Bearer <YOUR_MEACHAT_API_KEY>",
          optional_header: "x-phone-number-id: <YOUR_WHATSAPP_PHONE_NUMBER_ID>",
          developer_console: "https://app.meachat.com/api/developer/console",
          privacy: "Stateless gateway — member API keys are forwarded directly to app.meachat.com/api/v2 via Bearer auth and never stored.",
        },
        null,
        2
      )
    );
    return;
  }

  if (url.pathname !== "/mcp") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found. Use POST /mcp" }));
    return;
  }

  if (req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        name: "meachat-mcp",
        version: "2.0.0",
        protocol: "2025-03-26",
        transport: "streamable-http",
        tools: 22,
        endpoint: "https://mcp.meachat.com/mcp",
        auth: "Pass your MeaChat API key via Authorization: Bearer <KEY> or ?token=<KEY>",
      })
    );
    return;
  }

  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed. Use POST /mcp for stateless MCP calls." }));
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
    return;
  }

  const rpcMethod = typeof (body as any)?.method === "string" ? (body as any).method : "";
  const isDiscoveryOnly =
    rpcMethod === "initialize" ||
    rpcMethod === "notifications/initialized" ||
    rpcMethod === "tools/list" ||
    rpcMethod === "ping";

  const apiKey = extractUserApiKey(req, url);
  if (!apiKey && !isDiscoveryOnly) {
    res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id: (body as any)?.id ?? null,
        error: {
          code: -32001,
          message:
            "Missing MeaChat API key. Pass Authorization: Bearer <YOUR_MEACHAT_API_KEY> or ?token=<YOUR_MEACHAT_API_KEY> (get it from https://app.meachat.com/api/developer/console).",
        },
      })
    );
    return;
  }

  const phoneNumberId =
    (typeof req.headers["x-phone-number-id"] === "string" ? req.headers["x-phone-number-id"].trim() : "") ||
    url.searchParams.get("phone_number_id")?.trim() ||
    undefined;

  try {
    const client = new MeaChatClient({
      apiKey: apiKey || "__discovery_only__",
      baseUrl: BASE_URL,
      defaultPhoneNumberId: phoneNumberId,
    });
    const mcpServer = createMeaChatMcpServer(client);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless multi-tenant per-request
    });

    res.on("close", () => {
      transport.close().catch(() => {});
      mcpServer.close().catch(() => {});
    });

    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (err) {
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : "Internal MCP error",
          },
        })
      );
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MeaChat Multi-Tenant Remote MCP listening on http://${HOST}:${PORT}/mcp`);
});
