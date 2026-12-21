# عقد الربط الموحّد لقنوات مياشات (Omnichannel HTTP API Bridge Spec)

## المبدأ الهندسي: «عقل واحد ← ٤ قنوات»
بما أن API مياشات الرسمي (`app.meachat.com/api/v1`) يغطي **واتساب** بالكامل (22 أداة في MCP)، بينما **إنستغرام، فيسبوك ماسنجر، ودردشة الويب** تُدار عبر «مصمّم المسارات» (`Flow Builder`)، الطريقة الأذكى إنك تبني **Endpoint واحد مركزي** (العقل) وتربطه بـ **HTTP API Connector** موحّد في كل قناة.

أي تعديل في الأسعار، الردود، قواعد البيانات، أو الذكاء الاصطناعي داخل العقل المركزي ينعكس **لحظياً** على كل القنوات الأربع بدون ما تعيد تعديل المسارات.

---

## 1. عقد الطلب الموحّد (`POST <YOUR_BRAIN_ENDPOINT>`)
في «مصمّم المسارات» لكل قناة، أضف عقدة **HTTP API** ترسل JSON بهذا الشكل الموحّد:

```json
{
  "channel": "instagram",
  "subscriber_id": "{{subscriber_id}}",
  "subscriber_name": "{{first_name}}",
  "phone": "{{phone_number}}",
  "user_input": "{{last_user_input}}",
  "custom_fields": {
    "store_name": "{{store_name}}",
    "goal": "{{goal}}"
  }
}
```

## 2. عقد الاستجابة الموحّد (JSON Response Mapping)
السيرفر المركزي يرجّع دائماً نفس الهيكل البسيط عشان ينربط مباشرة في «مصمّم المسارات»:

```json
{
  "ok": true,
  "reply_text": "حياك الله! طلبك جاهز وتقدر تكمل من الزر بالأسفل.",
  "cta_label": "إتمام الطلب",
  "cta_url": "https://meachat.com",
  "tag_to_assign": "qualified_lead",
  "handoff_to_human": false
}
```

### ربط الحقول داخل «مصمّم المسارات» (Response Mapping):
- `$.reply_text` ← Custom Field `ai_reply_text`
- `$.cta_label` ← Custom Field `ai_cta_label`
- `$.cta_url` ← Custom Field `ai_cta_url`
- `$.tag_to_assign` ← Custom Field `ai_tag`

---

## 3. قوالب القنوات الجاهزة (Channel Blueprints)
لأن عناصر واتساب تختلف عن إنستغرام وفيسبوك ودردشة الويب، كل قناة لها ملف JSON جاهز يراعي قدرات القناة:

- [`whatsapp-bridge.json`](./whatsapp-bridge.json) — يدعم أزرار الرد السريع، القوائم (Interactive Lists)، والكتالوج.
- [`instagram-bridge.json`](./instagram-bridge.json) — يدعم Quick Replies وبطاقة زر رابط (Generic Card) ضمن قيود Meta 24h.
- [`facebook-bridge.json`](./facebook-bridge.json) — يدعم Quick Replies وزر URL في Messenger.
- [`webchat-bridge.json`](./webchat-bridge.json) — يدعم الرد الفوري المجاني بدون رسوم رسائل.
