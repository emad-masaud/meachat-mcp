# دليل توثيق Google OAuth لمنصة مياشات (`meachat-455909`)

## 1. الصلاحيات المضافة والمحفوظة في `Data Access` (بدون أي Restricted / بدون CASA)
- **Non-sensitive (4)**:
  - `openid`
  - `https://www.googleapis.com/auth/userinfo.email`
  - `https://www.googleapis.com/auth/userinfo.profile`
  - `https://www.googleapis.com/auth/drive.file`
- **Sensitive (3 — توثيق مجاني بدون فحص CASA)**:
  - `https://www.googleapis.com/auth/spreadsheets`
  - `https://www.googleapis.com/auth/calendar`
  - `https://www.googleapis.com/auth/contacts`
- **Restricted (0)**: لا يوجد ✅

## 2. نص تبرير الصلاحيات (`Scope Justification` — جاهز ومحفوظ)
> MeaChat (app.meachat.com) is an omnichannel WhatsApp, Instagram, Facebook, Telegram, and Webchat automation platform for businesses. Users explicitly connect their own Google account to automate workflows:
> 1. spreadsheets (with non-sensitive drive.file): Users create/select their own spreadsheets to automatically log chatbot leads, form responses, and fetch dynamic lookup rows during customer conversations.
> 2. calendar: Users enable automated appointment booking inside chat flows, creating/updating calendar events and Google Meet links on their selected calendar.
> 3. contacts: Users optionally sync opted-in chatbot subscribers into their Google Contacts.
> Each scope is used strictly for user-initiated workspace automations; no user data is sold, shared with third parties, or used for advertising.

## 3. متطلبات فيديو الديمو (دقيقتين — Unlisted على يوتيوب) عشان ينقبل من أول مرة
1. افتح `https://app.meachat.com` وسجّل دخولك.
2. اضغط زر **ربط حساب Google** وأظهر **شريط العنوان (URL bar)** بوضوح عشان يبان `client_id=1087979039854-...` الخاص بـ `meachat-455909`.
3. أظهر شاشة الموافقة (`OAuth Consent Screen`) وتجاوز شاشة `Unverified app` (طبيعي ومطلوب ظهورها في الفيديو).
4. أظهر بشكل سريع (15 ثانية لكل ميزة):
   - إنشاء/اختيار **Google Sheet** وحفظ صف من المسار.
   - اختيار **Google Calendar** في إعدادات حجز المواعيد.
   - مزامنة جهة اتصال في **Google Contacts**.
5. ارفع الفيديو على YouTube كـ **Unlisted (غير مدرج)** والصق الرابط في خانة `YouTube link` في:
   `https://console.cloud.google.com/auth/scopes?project=meachat-455909`
   ثم اضغط **Save** → **Verification Center** → **Submit for verification**.
