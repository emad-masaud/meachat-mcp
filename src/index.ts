#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { MeaChatClient } from "./client.js";
import { createMeaChatMcpServer } from "./tools.js";

const apiKey = process.env.MEACHAT_API_KEY || "";
const baseUrl = process.env.MEACHAT_API_BASE || "https://app.meachat.com/api/v2";
const defaultPhoneNumberId = process.env.MEACHAT_PHONE_NUMBER_ID || "";

const client = new MeaChatClient({
  apiKey,
  baseUrl,
  defaultPhoneNumberId,
});

const server = createMeaChatMcpServer(client);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error starting meachat-mcp:", err);
  process.exit(1);
});
