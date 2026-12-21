---
name: meachat-operator
description: Official MeaChat (مياشات) Operator Skill for any customer AI agent (Antigravity, Claude, Cursor, Browser Agent). Teaches the agent when to use the MeaChat MCP server (WhatsApp, CRM, Flow triggers, Catalog) and how to safely operate app.meachat.com in the browser for Instagram, Facebook Messenger, WebChat, and Flow Builder HTTP API connectors.
---

# MeaChat Operator Skill (مهارة مشغّل مياشات للوكلاء)

## 1. Golden Rule: MCP-First, Browser-Second
Always choose the fastest, safest path:
1. **Use MeaChat MCP (`https://mcp.meachat.com/mcp`) FIRST** for:
   - Account & usage checks (`meachat_my_info`, `meachat_usage_log`)
   - WhatsApp Cloud API messages, buttons, templates, files, conversation history
   - CRM & Subscribers (`meachat_list_subscribers`, `meachat_create_subscriber`, `meachat_assign_labels`, `meachat_add_note`)
   - Triggering existing flows (`meachat_list_bot_flows`, `meachat_trigger_bot_flow`)
   - WhatsApp Catalog orders (`meachat_list_catalog_orders`)
2. **Use the Browser (`app.meachat.com`) ONLY** for features without public API coverage:
   - Building or editing flows visually in **«مصمّم المسارات» (Flow Builder)**
   - Configuring **Instagram DM**, **Facebook Messenger**, **Telegram**, and **WebChat** bots
   - Creating **HTTP API Connectors** and **User Input Flows**
   - Copying the member's API key from `https://app.meachat.com/api/developer/console`

---

## 2. Mandatory Security & Account Safety Guardrails
- **NEVER ask for or type the user's password, OTP, or 2FA code.** If `app.meachat.com` shows a login screen or CAPTCHA, pause immediately and ask the account owner to sign in on their screen.
- **NEVER send bulk broadcasts, delete live flows, or disconnect Meta/WhatsApp channels** without explicit confirmation from the account owner.
- **NEVER expose `MEACHAT_API_KEY` in client-side JavaScript or public git repos.**

---

## 3. Navigation Map of `app.meachat.com`
When operating the dashboard in the browser:
- **Dashboard Home:** `https://app.meachat.com/dashboard`
- **Bot Manager / Flow Builder («مصمّم المسارات»):** Left/Right sidebar → `Bot Manager` → choose channel (`WhatsApp`, `Instagram`, `Facebook`, `Webchat`, `Telegram`) → `Bot Reply` → `Create`
- **HTTP API Connectors:** Inside `Bot Manager` → `HTTP API` → `Create` → set `POST` URL, headers, body JSON, and map `$.reply_text`, `$.cta_label`, `$.cta_url` to Custom Fields.
- **User Input Flow:** Inside `Bot Manager` → `Input Flow` → create questions mapped to Custom Fields (`name`, `store_name`, `goal`).
- **Developer API Console:** `https://app.meachat.com/api/developer/console`
- **IP Manager (for fixed server gateways):** `https://app.meachat.com/settings?action=ip-manager`

---

## 4. How to Mirror WhatsApp Logic to Instagram, Facebook & WebChat
Follow the **Single Central Brain** pattern (`templates/omnichannel/OMNICHANNEL_BRIDGE_SPEC.md`):
1. Build or point to ONE central HTTP API endpoint (e.g., the member's Cloudflare Worker, n8n webhook, or Sanad AI bridge).
2. In `app.meachat.com`, create ONE **HTTP API** connector pointing to that endpoint with payload `{ channel, subscriber_id, subscriber_name, phone, user_input }` and response mapping `$.reply_text`, `$.cta_label`, `$.cta_url`.
3. Create a thin 3-node flow in each target channel (`WhatsApp`, `Instagram`, `Facebook`, `Webchat`) using the channel-appropriate template from `templates/omnichannel/`:
   - Node 1: Trigger / Capture user input
   - Node 2: Call `MeaChat Central Brain` HTTP API
   - Node 3: Send `{{ai_reply_text}}` with channel-native CTA button (`Interactive CTA` on WhatsApp, `Generic Card` on Instagram, `Button Template` on Facebook, `Text + Button` on WebChat)
4. Test each channel with a single test message before going live.
