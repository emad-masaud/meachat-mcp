#!/usr/bin/env node
import http from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { MeaChatClient } from "./client.js";
import { createMeaChatMcpServer } from "./tools.js";

const HOST = process.env.MCP_HOST || "127.0.0.1";
const PORT = Number(process.env.MCP_PORT || 8788);
const BASE_URL = process.env.MEACHAT_API_BASE || "https://app.meachat.com/api/v1";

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

  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "meachat-remote-mcp",
        version: "1.1.0",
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
          privacy: "Stateless gateway — member API keys are forwarded directly to app.meachat.com/api/v1 and never stored.",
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
        version: "1.1.0",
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
