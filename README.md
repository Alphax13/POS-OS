# SMART SHOP POS — Vercel + Google Apps Script

หน้าเว็บ POS ภาษาไทยรันบน **Vercel** ส่วน **Google Apps Script เป็น Backend และ Google Sheets เป็นฐานข้อมูลเดิม** เก็บฟังก์ชัน Mobile Scanner V1.1, Owner/Seller, เช็กราคา, ปลีก/แพ็ก, รายงาน และการป้องกันบิลซ้ำ

```text
มือถือ / คอมพิวเตอร์
        │ HTTPS โดเมน Vercel เดียวกัน
        ▼
Vercel static frontend ── POST /api/rpc
                              │ คำขอ JSON ลงลายเซ็น HMAC
                              ▼
                       Apps Script doPost
                              │ Session + Role + Lock + Journal
                              ▼
                         Google Sheets เดิม
```

หน้าเว็บไม่อยู่ใน iframe ของ Apps Script และไม่ต้องเรียก Google API ข้ามโดเมนโดยตรง เหมาะกับการเปิดกล้องแบบหน้าเว็บปกติ แต่ยังต้องอนุญาตกล้องและทดสอบบนมือถือจริง ความเร็วการเขียนข้อมูลยังขึ้นกับ Apps Script/Sheets ไม่ใช่ฐานข้อมูลแบบ realtime

## ติดตั้งกับ repository ของร้าน

- Repository: [Alphax13/POS-OS](https://github.com/Alphax13/POS-OS)
- Backend: ใช้ URL `/exec` ของร้านที่เตรียมไว้ใน `.env.example`
- คู่มือหลัก: **[Deploy Vercel + Apps Script](docs/VERCEL_DEPLOY.md)**
- การตรวจรับ: [Test Checklist](docs/TEST_CHECKLIST.md)

ไม่มี Secret จริงใน Git หรือไฟล์ ZIP `.env.local` เป็นไฟล์ส่วนตัวบนเครื่อง หากมีไฟล์นี้แล้วให้ใช้ค่าเดียวกันตั้งใน Vercel และ Apps Script ไม่ต้องส่ง Secret ในแชต

## ไฟล์หลัก

| ไฟล์ | หน้าที่ |
|---|---|
| Index.html, Styles.html, App.html, Scanner.html, Transport.html | ซอร์สหน้าเว็บชุดเดียวกัน รองรับ Vercel และ HtmlService เดิม |
| scripts/build.mjs | แปลง template เป็น dist/index.html และ assets CSS/JS โดยไม่คัดลอก Backend/Secret |
| api/rpc.js | Vercel Function รับคำขอ same-origin ตรวจ action/ขนาด และลงลายเซ็นก่อนเรียก Google |
| Code.gs | Backend, doPost, Authentication, Products/Sales API, Lock/Journal และ Migration |
| vercel.json | Build/output/API duration และ HTTP security/camera policy |
| .env.example | ตัวอย่างชื่อ Environment Variables ไม่มี Secret |
| scripts/dev.mjs | Local server สำหรับหน้าเว็บและ API เส้นทางเดียวกับ Vercel |

`dist/` เป็นไฟล์จาก Build ไม่ต้องแก้เองหรืออัปโหลด Code.gs ไว้ใน static directory

## เปิดบนเครื่อง

ใช้ Node.js 22 ขึ้นไป:

```powershell
npm install
# หากยังไม่มี .env.local ให้คัดลอก .env.example และตั้ง Secret เอง
npm run dev
```

เปิด `http://127.0.0.1:3000` หากยังไม่อัปเดต Apps Script doPost/ตั้ง Secret ตรงกัน หน้าเว็บจะเปิดได้แต่ API จะแจ้งให้ตรวจการตั้งค่า `npm run dev` Build ตอนเริ่มงาน ให้ restart หลังแก้ซอร์ส ไม่ใช่ hot reload

```powershell
npm run build
npm test
```

`npm test` ตรวจ Backend 15 กรณี, Scanner lifecycle 7 กรณี และ Vercel proxy/gateway/build 10 กรณี ไม่เชื่อมฐานจริง

ทดสอบ UI บน Chrome ที่ติดตั้งในเครื่อง โดยใช้ dependency ในโฟลเดอร์ทดสอบชั่วคราว:

```powershell
npm install --prefix "$env:TEMP\smartshop-qa" playwright bwip-js --no-audit --no-fund
$env:QA_NODE_MODULES="$env:TEMP\smartshop-qa\node_modules"
npm run test:ui
```

UI test ใช้ static Build จริง + Vercel handler จริงบน local HTTP server พร้อม CSP/Permissions Policy ตาม vercel.json แยก fixture เฉพาะฝั่ง Google ออกจากข้อมูลร้านจริง ทดสอบไม่มี google.script.run, Login/เช็กราคา/ขาย/Retry และอ่านภาพบาร์โค้ดจริงครบ 7 รูปแบบ ภาพหน้าจออยู่ `%TEMP%\smartshop-qa-evidence`

## ใช้งานร้าน

- **เช็กราคา:** เมนูเช็กราคา → สแกน/เลือกภาพ/ถ่ายภาพ/พิมพ์หรือยิง Bluetooth → เห็นราคา ไม่เพิ่มตะกร้าและไม่ตัดสต๊อก
- **ขาย:** ค้นหาในรายการที่โหลดแบบ Batch หรือสแกน ดูรายละเอียด กำหนดจำนวน ปลีก/แพ็ก และเพิ่มตะกร้า เปิด auto-add ได้ครั้งละ 1 หน่วยปลีก
- **สแกนต่อเนื่อง:** รหัสเดิมที่ค้างในภาพถูกระงับ ต้องนำออกอย่างน้อยประมาณ 1.6 วินาทีก่อนอ่านซ้ำ หรือยืนยันผ่านกรอกเอง
- **ชำระ:** ตรวจสรุปก่อนยืนยัน ถ้าคำตอบขาดหายให้ Retry บิลเดิม ระบบเก็บเลขบิลใน sessionStorage ของแท็บนั้น ห้ามล้าง storage/ปิดแท็บระหว่างยังไม่ทราบผล
- **เจ้าของร้าน:** เพิ่ม/แก้/ปิดสินค้า ตั้งหน่วย หมวดหมู่ แพ็ก จุดเตือน รูปภาพ และตรวจรายการรหัสไม่พบจาก Seller สินค้าขายบ่อย/ล่าสุดเป็นสถิติบนเครื่องนั้น

## ความปลอดภัยและข้อมูลเดิม

- API_SHARED_SECRET อยู่ฝั่ง Vercel server และ Apps Script Properties เท่านั้น ไม่ใช่ password เจ้าของร้าน และไม่ส่งลง Browser
- ลายเซ็น HMAC-SHA256 ครอบคลุม payload/timestamp/nonce จำกัดอายุคำขอ 5 นาที และใช้ cache ตรวจ nonce ซ้ำ (CacheService อาจ evict ได้ ไม่ใช้แทนการป้องกันบิลซ้ำถาวร)
- Backend ยังตรวจ Session/Owner/Seller ทุกคำสั่ง ไม่ส่ง cost/profit ให้ Seller Session token เดิมเก็บใน sessionStorage อายุ 8 ชั่วโมง ไม่มี token ใน URL หรือ Log
- API ใช้ POST JSON, allowlist คำสั่ง, ตรวจ Origin ที่ Browser ส่งมา และ no-store ไม่ใช่ open proxy และไม่อนุญาต setup/migration ผ่าน HTTP
- ไม่ cache คำตอบบัญชี/ข้อมูลร้านบน CDN ไม่ Retry การเขียนให้อัตโนมัติเมื่อ timeout ผู้ใช้ยืนยันบิลเดิมซ้ำได้โดยใช้ journal/idempotency เดิม
- Products/Sales เดิมยังอยู่ Migration เพิ่มเฉพาะท้ายคอลัมน์/ชีต รันซ้ำได้ ไม่มีการล้างข้อมูล ไม่ต้องย้ายฐานออกจากชีตเดิม
- ต้องไม่แก้ Products/Sales โดยตรงขณะขาย หรือใช้ Apps Script หลาย project เขียนฐานเดียวกัน เพราะ ScriptLock ไม่ล็อกข้าม project
- ภาพสินค้าอัปโหลดเป็น JPEG ย่อไม่เกิน 45,000 ตัวอักษรต่อเซลล์ ส่วนภาพที่ใช้สแกนประมวลผลเฉพาะบน Browser

ข้อจำกัดยังมี: ต้องออนไลน์, Apps Script มี quota/latency และไม่มี transaction แบบฐานข้อมูล, ยังไม่มีคืนสินค้า/ลบบิล/รีเซ็ตรหัสผ่านผ่าน UI/ตรวจเงินโอนกับธนาคาร API ตั้งขนาด request ไม่เกิน 256 KiB และ response ไม่เกิน 3.8 MB หากรายการสินค้าพร้อมรูปมีขนาดมากควรเปลี่ยนไปใช้ URL รูปภายนอกหรือเพิ่ม pagination ก่อนขยายร้าน

ยังคงใช้ html5-qrcode 2.3.8, Lucide 0.468.0 และ Noto Sans Thai ผ่าน HTTPS CDN ต้องเข้าถึงโดเมนเหล่านี้ได้ กล้องใช้ Native เมื่อรองรับครบ 7 รูปแบบ มิฉะนั้นใช้ html5-qrcode/ZXing เลือกภาพและกรอกเองเป็นทางเลือกเสมอ

## สถานะส่งมอบ

ส่งซอร์สขึ้น branch `main` ของ [Alphax13/POS-OS](https://github.com/Alphax13/POS-OS) แล้ว Build และ automated tests ผ่านในเครื่อง รวม UI 1440×1000/390×844 และตัวอ่านภาพจริง แต่ **ยังไม่ได้ Deploy Vercel หรือแก้ Apps Script ในบัญชีร้าน** และยังไม่รับรองกล้อง Android/iPhone จริง ต้องทำตามคู่มือและ Checklist หลัง Deploy

ข้อมูลการติดตั้ง HtmlService เดิมเก็บไว้ที่ [คู่มือเดิม](docs/DEPLOY.md) และ [รายละเอียด V1.1 เดิม](docs/HTMLSERVICE_V1_1.md) หากใช้หน้าจอเดิมด้วย ต้องใส่ Transport.html ใน Apps Script เพิ่มจาก HTML 4 ไฟล์เดิม

เอกสารอ้างอิง: [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [Vercel Environment Variables](https://vercel.com/docs/environment-variables), [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web), [Content Service และการ redirect](https://developers.google.com/apps-script/guides/content)
