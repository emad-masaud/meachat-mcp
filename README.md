# MeaChat Official MCP Server (`@meachat/mcp-server`)

خادم **Model Context Protocol (MCP)** الرسمي لمنصة **مياشات (MeaChat)** — يربط **واتساب الرسمي (WhatsApp Cloud API)**، **مصمّم المسارات (Flow Builder)**، **المشتركين والـ CRM**، والكتالوج مباشرة مع **Google Antigravity** وأي عميل MCP آخر.

---

## المميزات (22 أداة جاهزة)
- **الحساب والنظام**: `meachat_my_info`, `meachat_usage_log`, `meachat_list_users`, `meachat_list_packages`, `meachat_list_team_members`
- **رسائل واتساب الرسمي**: `meachat_send_whatsapp_text`, `meachat_send_whatsapp_buttons`, `meachat_send_whatsapp_template`, `meachat_send_whatsapp_file`, `meachat_get_conversation`, `meachat_get_message_status`
- **مصمّم المسارات والقوالب**: `meachat_list_bot_flows`, `meachat_trigger_bot_flow`, `meachat_list_templates`
- **المشتركين والـ CRM**: `meachat_list_subscribers`, `meachat_get_subscriber`, `meachat_create_subscriber`, `meachat_list_labels`, `meachat_assign_labels`, `meachat_add_note`, `meachat_set_automation_status`
- **الكتالوج والطلبات**: `meachat_list_catalog_orders`

---

## التثبيت والبناء السريع
```bash
git clone https://github.com/emad-masaud/meachat-mcp.git meachat-mcp
cd meachat-mcp
npm install
npm run build
```

---

## الربط مع Google Antigravity (في 30 ثانية)
1. احصل على مفتاح API من لوحة مطور مياشات: `https://app.meachat.com/api/developer/console`
2. أضف الإعداد التالي إلى ملف `mcp_config.json` في Antigravity:

```json
{
  "mcpServers": {
    "meachat": {
      "command": "node",
      "args": ["/srv/agents-data/workspaces/emad/meachat-mcp/dist/index.js"],
      "env": {
        "MEACHAT_API_KEY": "ضع-مفتاح-مياشات-هنا",
        "MEACHAT_API_BASE": "https://app.meachat.com/api/v1",
        "MEACHAT_PHONE_NUMBER_ID": "اختياري-معرف-رقم-الواتساب"
      }
    }
  }
}
```

3. أعد تحميل MCP في Antigravity، وجرّب تكتب له:
   - *«تحقق من حسابي في مياشات واعرض لي استخدام الباقة»*
   - *«اعرض لي آخر 10 مشتركين في واتساب مياشات»*
   - *«أرسل رسالة واتساب ترحيبية بأزرار تفاعلية للرقم 9665XXXXXXXX»*
   - *«شغّل مسار البوت الفلاني للعميل مباشرة من أنتيجرافيتي»*
