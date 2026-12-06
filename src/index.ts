#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MeaChatClient } from "./client.js";

const apiKey = process.env.MEACHAT_API_KEY || "";
const baseUrl = process.env.MEACHAT_API_BASE || "https://app.meachat.com/api/v1";
const defaultPhoneNumberId = process.env.MEACHAT_PHONE_NUMBER_ID || "";

const client = new MeaChatClient({
  apiKey,
  baseUrl,
  defaultPhoneNumberId,
});

const server = new McpServer({
  name: "meachat-mcp",
  version: "1.0.0",
});

function ok(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function fail(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ error: true, message }, null, 2),
      },
    ],
  };
}

// ============================================================================
// 1. Account & System API
// ============================================================================

server.tool(
  "meachat_my_info",
  "Get authenticated MeaChat account information, plan details, and limits.",
  {},
  async () => {
    try {
      return ok(await client.postForm("/user/myInfo"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_usage_log",
  "Get MeaChat account usage statistics (subscribers, messages, AI tokens).",
  {},
  async () => {
    try {
      return ok(await client.postForm("/user/usage/log"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_list_users",
  "List registered users in MeaChat (admin/agency accounts) or look up a user by ID/email.",
  {
    id: z.string().optional().describe("Optional user ID or email filter"),
    limit: z.number().int().min(1).max(1000).default(50).describe("Max records to return"),
    offset: z.number().int().min(1).default(1).describe("Pagination offset (starts at 1)"),
  },
  async ({ id, limit, offset }) => {
    try {
      return ok(await client.postForm("/user/list", { id, limit, offset }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_list_packages",
  "List available subscription packages and team roles in MeaChat.",
  {
    package_type: z.string().optional().describe("Optional package type filter"),
  },
  async ({ package_type }) => {
    try {
      return ok(await client.postForm("/user/package/list", { package_type }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_list_team_members",
  "List team members in the MeaChat workspace.",
  {},
  async () => {
    try {
      return ok(await client.postForm("/user/team-member/list"));
    } catch (e) {
      return fail(e);
    }
  }
);

// ============================================================================
// 2. WhatsApp Messaging API
// ============================================================================

server.tool(
  "meachat_send_whatsapp_text",
  "Send a WhatsApp text message to a customer via MeaChat official WhatsApp Cloud API.",
  {
    phone_number: z.string().describe("Recipient WhatsApp number with country code (e.g. 966501234567)"),
    message: z.string().min(1).describe("Text message content"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID (uses MEACHAT_PHONE_NUMBER_ID if omitted)"),
  },
  async ({ phone_number, message, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/send", {
          phone_number_id: pid,
          phone_number,
          message,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_send_whatsapp_buttons",
  "Send an interactive WhatsApp message with up to 3 quick-reply buttons.",
  {
    phone_number: z.string().describe("Recipient WhatsApp number with country code"),
    message: z.string().min(1).describe("Main message body"),
    buttons: z
      .array(
        z.object({
          id: z.string().describe("Button payload ID"),
          title: z.string().max(20).describe("Button label (max 20 chars)"),
        })
      )
      .min(1)
      .max(3)
      .describe("Interactive buttons (1 to 3)"),
    button_header_text: z.string().optional().describe("Optional header text"),
    button_footer_text: z.string().optional().describe("Optional footer text"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, message, buttons, button_header_text, button_footer_text, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/send/interactive-buttons", {
          phone_number_id: pid,
          phone_number,
          message,
          buttons: JSON.stringify(buttons),
          button_header_text,
          button_footer_text,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_send_whatsapp_template",
  "Send an approved WhatsApp template message (for outside 24h window or notifications).",
  {
    phone_number: z.string().describe("Recipient WhatsApp number with country code"),
    template_id: z.string().describe("MeaChat Template ID (get via meachat_list_templates)"),
    template_header_media_url: z.string().url().optional().describe("Optional header media URL"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, template_id, template_header_media_url, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/send/template", {
          phone_number_id: pid,
          phone_number,
          template_id,
          template_header_media_url,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_send_whatsapp_file",
  "Send an image, document, video, or audio file via WhatsApp.",
  {
    phone_number: z.string().describe("Recipient WhatsApp number with country code"),
    media_type: z.enum(["image", "document", "video", "audio"]).describe("Media type"),
    media_url: z.string().url().describe("Public URL of the media file"),
    media_caption_text: z.string().optional().describe("Optional caption"),
    media_name: z.string().optional().describe("Filename for documents (e.g. invoice.pdf)"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, media_type, media_url, media_caption_text, media_name, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/send/file", {
          phone_number_id: pid,
          phone_number,
          media_type,
          media_url,
          media_caption_text,
          media_name,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_get_conversation",
  "Fetch recent WhatsApp conversation messages with a specific customer.",
  {
    phone_number: z.string().describe("Customer WhatsApp number with country code"),
    limit: z.number().int().min(1).max(100).default(20).describe("Number of messages"),
    offset: z.number().int().min(1).default(1).describe("Pagination offset"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, limit, offset, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/get/conversation", {
          phone_number_id: pid,
          phone_number,
          limit,
          offset,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_get_message_status",
  "Check delivery/read status of a sent WhatsApp message by its WAMID.",
  {
    wa_message_id: z.string().describe("WhatsApp Message ID (e.g. wamid.HBgM...)"),
  },
  async ({ wa_message_id }) => {
    try {
      return ok(await client.postForm("/whatsapp/get/message-status", { wa_message_id }));
    } catch (e) {
      return fail(e);
    }
  }
);

// ============================================================================
// 3. Flow Builder & Templates API
// ============================================================================

server.tool(
  "meachat_list_bot_flows",
  "List all WhatsApp Flow Builder flows (مصمّم المسارات) for a bot.",
  {
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(await client.postForm("/whatsapp/get/bot-flow-list", { phone_number_id: pid }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_trigger_bot_flow",
  "Trigger a specific MeaChat Flow Builder flow for a WhatsApp subscriber.",
  {
    phone_number: z.string().describe("Recipient WhatsApp number with country code"),
    bot_flow_unique_id: z.string().describe("Flow unique ID (get via meachat_list_bot_flows)"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, bot_flow_unique_id, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/trigger-bot", {
          phone_number_id: pid,
          phone_number,
          bot_flow_unique_id,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_list_templates",
  "List approved WhatsApp message templates for a bot.",
  {
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(await client.postForm("/whatsapp/template/list", { phone_number_id: pid }));
    } catch (e) {
      return fail(e);
    }
  }
);

// ============================================================================
// 4. Subscribers, Labels & CRM API
// ============================================================================

server.tool(
  "meachat_list_subscribers",
  "List WhatsApp subscribers in MeaChat.",
  {
    limit: z.number().int().min(1).max(200).default(50).describe("Max subscribers"),
    offset: z.number().int().min(1).default(1).describe("Pagination offset"),
    orderBy: z.number().int().min(0).max(1).default(0).describe("0 = newest first, 1 = oldest first"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ limit, offset, orderBy, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/list", {
          phone_number_id: pid,
          limit,
          offset,
          orderBy,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_get_subscriber",
  "Get full details of a WhatsApp subscriber by phone number.",
  {
    phone_number: z.string().describe("Customer WhatsApp number with country code"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/get", {
          phone_number_id: pid,
          phone_number,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_create_subscriber",
  "Create a new WhatsApp subscriber in MeaChat.",
  {
    name: z.string().min(1).describe("Subscriber full name"),
    phone_number: z.string().describe("Subscriber WhatsApp number with country code"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ name, phone_number, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/create", {
          phoneNumberID: pid,
          name,
          phoneNumber: phone_number,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_list_labels",
  "List all CRM labels in MeaChat.",
  {},
  async () => {
    try {
      return ok(await client.postForm("/label/list"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_assign_labels",
  "Assign one or more CRM label IDs to a WhatsApp subscriber.",
  {
    phone_number: z.string().describe("Subscriber WhatsApp number"),
    label_ids: z.string().describe("Comma-separated label IDs (e.g. 484493,484495)"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, label_ids, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/chat/assign-labels", {
          phone_number_id: pid,
          phone_number,
          label_ids,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_add_note",
  "Add an internal CRM note to a WhatsApp subscriber.",
  {
    phone_number: z.string().describe("Subscriber WhatsApp number"),
    note: z.string().min(1).describe("Note content"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, note, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/chat/add-notes", {
          phone_number_id: pid,
          phone_number,
          note,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

server.tool(
  "meachat_set_automation_status",
  "Pause or resume Bot and AI Agent automation for a specific WhatsApp subscriber.",
  {
    phone_number: z.string().describe("Subscriber WhatsApp number"),
    bot_status: z.enum(["0", "1"]).describe("0 = pause bot, 1 = enable bot"),
    ai_status: z.enum(["0", "1"]).optional().describe("0 = pause AI agent, 1 = enable AI agent"),
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number, bot_status, ai_status, phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(
        await client.postForm("/whatsapp/subscriber/chat/automation-status", {
          phone_number_id: pid,
          phone_number,
          bot_status,
          ai_status,
        })
      );
    } catch (e) {
      return fail(e);
    }
  }
);

// ============================================================================
// 5. WhatsApp Catalog API
// ============================================================================

server.tool(
  "meachat_list_catalog_orders",
  "List WhatsApp catalog orders for a connected store.",
  {
    phone_number_id: z.string().optional().describe("WhatsApp Phone Number ID"),
  },
  async ({ phone_number_id }) => {
    try {
      const pid = client.resolvePhoneNumberId(phone_number_id);
      return ok(await client.postForm("/whatsapp/catalog/order/list", { phone_number_id: pid }));
    } catch (e) {
      return fail(e);
    }
  }
);

// ============================================================================
// Start MCP Server over stdio
// ============================================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error starting meachat-mcp:", err);
  process.exit(1);
});
