import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMeaChatMcpServer } from "../dist/tools.js";
import { MeaChatClient } from "../dist/client.js";

test("meachat-mcp exposes >= 25 tools with valid schemas", async () => {
  const dummyClient = new MeaChatClient({
    apiKey: "test-key",
    baseUrl: "https://example.invalid/api/v2",
  });
  const server = createMeaChatMcpServer(dummyClient);
  const client = new Client({ name: "smoke-test", version: "2.1.0" });

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);

  try {
    const { tools } = await client.listTools();
    assert.ok(tools.length >= 25, `Expected >= 25 tools, got ${tools.length}`);

    const names = new Set();
    for (const tool of tools) {
      assert.ok(tool.name && tool.name.startsWith("meachat_"), `Invalid tool name: ${tool.name}`);
      assert.ok(!names.has(tool.name), `Duplicate tool name: ${tool.name}`);
      names.add(tool.name);
      assert.ok(tool.description && tool.description.length > 10, `Missing description on ${tool.name}`);
      assert.equal(tool.inputSchema?.type, "object", `Invalid inputSchema on ${tool.name}`);
    }
  } finally {
    await client.close();
    await server.close();
  }
});
