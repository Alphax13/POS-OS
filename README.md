# SMART SHOP POS — Vercel + Google Apps Script

## ปรับปรุงสแกน 1.2.3

- ขอภาพกล้อง 1920×1080 แบบ ideal เปิดโฟกัสต่อเนื่องและแสดงซูมเฉพาะเมื่ออุปกรณ์รายงานว่ารองรับ ความละเอียดจริงดูได้ใน Diagnostics
- ถ้า Native เปิดได้แต่ไม่อ่านรหัสนานกว่า 6 วินาที จะลอง html5-qrcode ให้ หรือกดปุ่มลองตัวอ่านอื่นได้ ไม่ต้องปิดหน้าสแกนเอง
- แสดงรหัสและส่งเสียงทันทีที่อ่านได้ แยกข้อความค้นหาสินค้าล้มเหลว พร้อมลองค้นหาซ้ำโดยไม่ต้องสแกนใหม่
- อ่านภาพโดยไม่บังคับย่อลงเหลือ 300 พิกเซล ทดสอบตัวอ่านจริงครบ 10 รูปแบบ: EAN-13/EAN-8/UPC-A/UPC-E/Code128/Code39/QR/ITF/Data Matrix/PDF417
- ถ้าค้นหารหัสตรงตัวไม่พบ จะลอง UPC-A 12 หลัก ↔ EAN-13 ที่เติมศูนย์นำหน้าเฉพาะรหัส GTIN ที่ checksum ถูกต้อง ไม่แก้บาร์โค้ดที่จัดเก็บในชีต

การปรับปรุงนี้เป็น Frontend ไม่ต้องคัดลอก Code.gs ใหม่ ต้องทดสอบซ้ำบนมือถือและบาร์โค้ดชิ้นที่อ่านยากจริง ภาพเบลอ แสงสะท้อน หรือรหัสเสียหายอาจยังอ่านไม่ได้

## V1.2: เข้าสู่ระบบด้วย PIN 4 หลัก

Login ด้วย PIN อย่างเดียว ไม่มีช่องชื่อผู้ใช้ PIN แต่ละบัญชีต้องไม่ซ้ำ เก็บเป็น salted hash และคงสิทธิ์ Owner/Seller เดิม ผิดครบ 5 ครั้งภายใน 15 นาทีจะพัก Login ทั้งร้าน 15 นาที เจ้าของร้านตั้ง PIN ให้คนขายเดิมหรือสร้างบัญชีใหม่ได้จากเมนูเพิ่มเติม

**ร้านเดิม:** อัปเดต Code.gs ตั้ง Script Property `INITIAL_OWNER_PIN` เป็น PIN 4 หลักที่เลือก แล้ว Run `setOwnerPin()` ใน Apps Script editor และ Deploy เป็น New version ไม่รัน setup ซ้ำ ข้อมูลสินค้า/บิลเดิมไม่ถูกล้าง ไม่มี PIN เริ่มต้นให้เดาใช้ได้ทันที ดู [ขั้นตอนอัปเดต PIN](docs/VERCEL_DEPLOY.md)

PIN สำหรับ Login เป็นคนละค่ากับ `API_SHARED_SECRET` ซึ่งต้องยาวอย่างน้อย 32 ตัวและตรงกันใน Apps Script/Vercel การตรวจล่าสุดพบว่า Backend ร้านเชื่อมผ่านแล้ว โดยปฏิเสธคำขอที่ไม่มี Session ตามปกติ การตรวจนี้ยังไม่ได้ยืนยัน PIN ร้านจริง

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

ใช้ Node.js 24.x ตาม engines ที่กำหนดไว้สำหรับ Vercel:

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

`npm test` ตรวจ Backend 22 กรณี, Scanner lifecycle 10 กรณี และ Vercel proxy/gateway/build 12 กรณี ไม่เชื่อมฐานจริง

ทดสอบ UI บน Chrome ที่ติดตั้งในเครื่อง โดยใช้ dependency ในโฟลเดอร์ทดสอบชั่วคราว:

```powershell
npm install --prefix "$env:TEMP\smartshop-qa" playwright bwip-js --no-audit --no-fund
$env:QA_NODE_MODULES="$env:TEMP\smartshop-qa\node_modules"
npm run test:ui
```

UI test ใช้ static Build จริง + Vercel handler จริงบน local HTTP server พร้อม CSP/Permissions Policy ตาม vercel.json แยก fixture เฉพาะฝั่ง Google ออกจากข้อมูลร้านจริง ทดสอบไม่มี google.script.run, PIN-only Login ทั้ง Owner/Seller, ตั้ง PIN ให้คนขายเดิม, เช็กราคา/ขาย/Retry, อ่านภาพบาร์โค้ดจริงครบ 10 รูปแบบ และอ่านเฟรม MediaStream จำลองผ่านตัวอ่านจริงพร้อมหยุด track เมื่อปิด ภาพหน้าจออยู่ `%TEMP%\smartshop-qa-evidence`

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

ข้อจำกัดยังมี: ต้องออนไลน์, Apps Script มี quota/latency และไม่มี transaction แบบฐานข้อมูล, ยังไม่มีคืนสินค้า/ลบบิล/ตรวจเงินโอนกับธนาคาร API ตั้งขนาด request ไม่เกิน 256 KiB และ response ไม่เกิน 3.8 MB หากรายการสินค้าพร้อมรูปมีขนาดมากควรเปลี่ยนไปใช้ URL รูปภายนอกหรือเพิ่ม pagination ก่อนขยายร้าน

ยังคงใช้ html5-qrcode 2.3.8, Lucide 0.468.0 และ Noto Sans Thai ผ่าน HTTPS CDN ต้องเข้าถึงโดเมนเหล่านี้ได้ กล้องใช้ Native เมื่อรองรับครบ 7 รูปแบบ มิฉะนั้นใช้ html5-qrcode/ZXing เลือกภาพและกรอกเองเป็นทางเลือกเสมอ

## สถานะส่งมอบ

ส่งซอร์สขึ้น branch `main` ของ [Alphax13/POS-OS](https://github.com/Alphax13/POS-OS) และเว็บร้านเปิดที่ [thaipos-flax.vercel.app](https://thaipos-flax.vercel.app/) ได้แล้ว Build และ automated tests ผ่านในเครื่อง รวม UI 1440×1000/390×844 และตัวอ่านภาพจริง แต่ **ยังต้องอัปเดต Code.gs และ Script Properties ของ Apps Script ในบัญชีร้านเพื่อเปิดใช้ PIN** ยังไม่ได้ทดสอบ Login ด้วย PIN ร้านจริงหรือรับรองกล้อง Android/iPhone จริง

ไฟล์ HTML ทั้ง 5 ไฟล์ยังเป็นซอร์สที่ Build ของ Vercel ใช้งาน หากใช้หน้าจอ HtmlService เดิมด้วย ให้ใส่ Index, Styles, Scanner, App และ Transport ใน Apps Script

เอกสารอ้างอิง: [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [Vercel Environment Variables](https://vercel.com/docs/environment-variables), [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web), [Content Service และการ redirect](https://developers.google.com/apps-script/guides/content)
