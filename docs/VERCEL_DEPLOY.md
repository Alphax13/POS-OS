# Deploy Vercel + Google Apps Script

## อัปเดตเป็น PIN 4 หลัก (V1.2)

หน้า Login ใช้ PIN 4 หลักอย่างเดียว ไม่ต้องกรอกชื่อผู้ใช้ PIN ของแต่ละบัญชีต้องไม่ซ้ำกัน สิทธิ์ Owner/Seller และชื่อผู้ขายในบิลยังใช้บัญชีเดิม

1. ปิดบิลค้างและสำรองชีต เปิด Apps Script project เดิมแล้วแทน Code.gs ด้วยรุ่นล่าสุดจาก GitHub
2. Project Settings → **Script Properties** ตั้ง `API_SHARED_SECRET` ให้ตรงกับ Vercel และยาวอย่างน้อย 32 ตัว อย่าใช้ PIN แทนค่านี้
3. เพิ่ม Script Property `INITIAL_OWNER_PIN` ใส่ PIN เจ้าของร้านที่คุณเลือกเป็นตัวเลข 4 หลัก เก็บเป็นข้อความ ศูนย์นำหน้าใช้ได้ ไม่ต้องส่ง PIN ในแชต
4. Save แล้ว Run **`setOwnerPin()`** จาก Apps Script editor ฟังก์ชันนี้เพิ่ม `Users.auth_type` โดยเก็บข้อมูลเดิม ตั้ง hash ของ PIN ให้บัญชี owner ยกเลิก Session เดิมของ owner และลบ INITIAL_OWNER_PIN หลังสำเร็จ ไม่มี PIN ใน Log สำหรับร้านเดิม **ห้าม Run setup() ซ้ำ**

   เลือก **setOwnerPin ที่ไม่มี `_` ปิดท้าย** ในเมนู Run หากไม่เห็นให้ใส่ Code.gs ล่าสุด กด Ctrl+S แล้วรีเฟรช editor ฟังก์ชันชื่อ setOwnerPin_ เป็น helper ภายในที่ถูกซ่อนจากเมนู ไม่ต้องเปลี่ยนชื่อหรือลบ helper นี้ ตัวเรียกที่เห็นในเมนูจะตรวจตัวตนบัญชี Google ก่อนทำงาน และไม่อยู่ในรายการคำสั่ง API ของ Vercel
5. Deploy → Manage deployments → Edit → **New version** → Deploy เพื่อให้ `/exec` ใช้ login API แบบ PIN-only
6. เปิด [หน้าเว็บร้าน](https://thaipos-flax.vercel.app/) รอ Vercel Deploy commit ล่าสุดเสร็จ แล้ว Login ด้วย PIN อย่างเดียว
7. Owner → เพิ่มเติม → บัญชีคนขายและ PIN → เลือก **ตั้ง PIN ให้คนขายเดิม** หรือ **สร้างบัญชีคนขายใหม่** กรอกชื่อบัญชีเพื่อจัดการบัญชี พร้อม PIN และยืนยัน PIN คนขายไม่ต้องกรอกชื่อบัญชีตอน Login

PIN ถูกเก็บเป็น salted hash ไม่มี PIN เริ่มต้นที่ใช้ได้กับทุกร้าน รหัสผ่านเก่าจะไม่ใช้ Login ในรุ่นนี้ แต่ hash เก่าของแต่ละบัญชียังคงอยู่จนตั้ง PIN ให้บัญชีนั้น ตั้ง PIN คนขายใหม่จะยกเลิก Session เดิมของคนนั้น

ระบบนับ PIN ที่ผิดรวมทั้งร้านในช่วง 15 นาที เมื่อผิดครบ 5 ครั้งจะพัก Login 15 นาที Session ที่ Login แล้วไม่ถูกตัด การ Login ถูกด้วยบัญชีอื่นไม่รีเซ็ตจำนวนครั้งผิด และ CacheService eviction ไม่ล้างตัวนับ ถ้าจำ PIN เจ้าของร้านไม่ได้ ให้ตั้ง INITIAL_OWNER_PIN ใหม่แล้ว Run setOwnerPin จาก editor ของร้านเท่านั้น

ร้านใหม่ที่ยังไม่มี DB: ตั้ง INITIAL_OWNER_PIN แล้ว Run setup() ครั้งเดียวแทนการใช้ INITIAL_OWNER_PASSWORD

## แก้ข้อผิดพลาด Backend ของร้าน

หาก Login/อ่านข้อมูลได้ แต่เพิ่มสินค้าชื่อภาษาไทยแล้วได้รับข้อความปฏิเสธลายเซ็น ให้ใช้ Vercel source รุ่น 1.2.2 ขึ้นไป ซึ่งส่ง payload JSON แบบ ASCII escaped ก่อนลงลายเซ็น โดย Backend ยังได้ข้อความภาษาไทยเดิม ไม่จำเป็นต้องเปลี่ยน Secret หรือคัดลอก Code.gs ใหม่สำหรับ hotfix นี้ คำขอทดสอบจริงแบบไม่รับรอง Session ยืนยันว่า payload แบบใหม่ผ่านการตรวจลายเซ็นได้

หากได้รับ `GATEWAY_NOT_CONFIGURED` หรือ `GAS_SECRET_NOT_CONFIGURED`: Script Properties ของ Apps Script project ที่ Deploy ยังไม่มี `API_SHARED_SECRET` หรือค่าสั้นกว่า 32 ตัว ไม่ใช่ PIN/รหัสผ่านของผู้ใช้ผิด การตรวจล่าสุดของร้านเชื่อม Backend ผ่านแล้ว และคำขอที่ไม่มี Session ถูกปฏิเสธตามปกติ

ตั้ง `API_SHARED_SECRET` ใน **Project Settings → Script Properties** (ไม่ใช่ User Properties) ให้ตรงกับ Vercel ค่าอยู่หลัง `API_SHARED_SECRET=` ใน .env.local บนเครื่องนี้ หรือเลือกค่าใหม่อย่างน้อย 32 ตัวแล้วตั้งทั้งสองฝั่ง คัดลอกเฉพาะค่า ไม่ใส่ชื่อคีย์ เครื่องหมายคำพูด หรือช่องว่างปิดท้าย

การแก้ Script Property อย่างเดียวมีผลตอน Backend อ่านครั้งถัดไป ไม่จำเป็นต้องสร้าง Apps Script version ใหม่หากไม่ได้แก้โค้ด แต่การอัปเดตเป็น PIN ต้อง Deploy Code.gs รุ่นใหม่ตามขั้นตอนด้านบน หากเปลี่ยน Environment Variable ฝั่ง Vercel ให้เลือก Production แล้ว Redeploy จึงจะมีผลกับเว็บที่ Deploy อยู่

## 1. อัปเดต Backend เดิม

1. หยุดขายชั่วคราว สำรอง Google Sheets และ Apps Script version เดิม
2. เปิด Apps Script project ที่เป็นเจ้าของ URL `/exec` นี้:

   `https://script.google.com/macros/s/AKfycbwp4bttWy0Z_SmlmNQlYmz-7EmN0vpEQQ4XZOSe8d7EGZs5A19pxH-Dkt_bfJJiB1yMzQ/exec`

3. แทน **Code.gs** ด้วยไฟล์ใหม่ คง Script Property `DB` ที่ชี้ Google Sheets เดิมไว้ ห้ามสร้างฐานใหม่หรือรัน setup ซ้ำ
4. Run `migrateDatabase()` จาก editor เพื่อเพิ่มคอลัมน์ที่ขาด รวม Users.auth_type สำหรับ PIN รันซ้ำได้โดยไม่ล้างข้อมูล หรือใช้ setOwnerPin ตามขั้นตอน V1.2 ด้านบนซึ่งรัน Migration ให้อยู่แล้ว
5. Project Settings → Script Properties เพิ่ม `API_SHARED_SECRET` ตั้งเป็นค่าสุ่มอย่างน้อย 32 ตัว ใช้ค่าเดียวกับ Vercel ไม่ใช้รหัส owner
6. ในชุดงานนี้ `.env.local` บนเครื่องมี URL และ Secret ที่สร้างไว้โดยไม่แสดงค่าใน Log ให้เปิดไฟล์นั้นด้วย editor แล้วคัดลอกค่าของ API_SHARED_SECRET ไปตั้ง ไม่อัปโหลดไฟล์นี้ขึ้น GitHub ถ้าใช้ ZIP ที่ไม่มีไฟล์ส่วนตัว ให้สร้าง Secret ใหม่ เช่นใช้ password manager แล้วตั้งทั้งสองฝั่งให้ตรงกัน
7. Save → Deploy → Manage deployments → เลือก Web App เดิม → Edit → New version → Deploy
8. Execute as: **Me** และ Who has access: **Anyone** เพื่อให้ Vercel server เรียกได้โดยไม่ต้อง Login Google คำสั่งข้อมูลร้านยังต้องผ่าน HMAC และ Session ถ้านโยบาย Workspace ไม่อนุญาต Anyone จะต้องใช้รูปแบบ Google authentication เพิ่มเติม โค้ดชุดนี้ยังไม่รองรับรูปแบบนั้น
9. ใช้ URL `/exec` เดิม ไม่ใช้ `/dev` หรือ URL googleusercontent ที่เกิดจาก redirect

Vercel ต้องการเฉพาะ Code.gs ฝั่ง Backend ไม่ต้องย้ายหน้าเว็บเข้า Apps Script หากยังต้องการเปิดหน้า HtmlService เดิม ให้ใส่ Index, Styles, Scanner, App และ **Transport** ใน editor ด้วย

## 2. นำโค้ดเข้า GitHub

Repository ของร้าน: `https://github.com/Alphax13/POS-OS.git` ส่งซอร์สขึ้น branch `main` แล้ว สามารถเริ่มที่ขั้นตอน Import เข้า Vercel ได้ คำสั่งด้านล่างเก็บไว้สำหรับการติดตั้งจาก ZIP ในที่อื่นเท่านั้น

อัปโหลดไฟล์ซอร์สจากชุด Vercel ให้โครงสร้าง root มี package.json, vercel.json, api/, scripts/ และไฟล์ HTML ทั้ง 5 ไฟล์ ไฟล์ .gitignore ตั้งให้ไม่ส่ง .env.local, .vercel, dist, node_modules, ZIP และ .bak

หากใช้ Git CLI และยังไม่มี Git repository ในโฟลเดอร์นี้:

```powershell
git init -b main
git remote add origin https://github.com/Alphax13/POS-OS.git
git add .
git status --short
# ตรวจว่าไม่มี .env.local หรือ Secret ก่อน commit
git commit -m "Add Vercel frontend with signed Apps Script backend"
git push -u origin main
```

ถ้ามี repository/remote อยู่แล้ว ให้ใช้ของเดิม ไม่ init หรือเพิ่ม origin ซ้ำ คำสั่ง push ต้อง Login บัญชีที่มีสิทธิ์เขียน repo นี้ ไม่มีการเตรียม token ในซอร์ส

## 3. Import เข้า Vercel

1. เปิด Vercel → Add New → Project → Import Git Repository → `Alphax13/POS-OS`
2. Framework Preset: **Other**
3. Root Directory: root ของ repo
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Install Command: ค่าเริ่มต้น `npm install` (ไม่มี runtime npm dependency เพิ่ม)

package.json ล็อก Node.js เป็น `24.x` เพื่อไม่ให้อัปเกรดข้าม major อัตโนมัติ หาก Project Settings มี Node.js Version ให้เลือก 24.x เช่นกัน คำเตือน npm เรื่อง `cache-dir` ไม่ได้มาจากไฟล์ .npmrc ใน repository นี้ ให้ตรวจ Environment Variables/การตั้งค่า Build ของ Vercel ว่ามี `npm_config_cache_dir` หรือ `NPM_CONFIG_CACHE_DIR` ที่เพิ่มไว้เองหรือไม่ ถ้ามีให้ใช้ชื่อ config ที่ npm รองรับคือ `npm_config_cache` แทน คำเตือนนี้แยกจากการเชื่อมต่อ Apps Script

vercel.json กำหนด API region เป็น Singapore (`sin1`) ไว้สำหรับผู้ใช้ในไทย ส่วน static assets กระจายผ่าน CDN ตามปกติ ความเร็วรวมยังต้องวัดกับ Apps Script จริง ดู [Vercel Regions](https://vercel.com/docs/regions)

7. เพิ่ม Environment Variables สำหรับ Production และ Preview ที่ต้องการใช้:

| ชื่อ | ค่า |
|---|---|
| GAS_WEB_APP_URL | URL `/exec` เดิมด้านบน |
| API_SHARED_SECRET | Secret เดียวกับ Apps Script Script Properties |
| APP_ORIGIN | เว้นว่างเพื่อยอมรับ origin ของ Deployment ปัจจุบัน หรือกำหนด `https://your-domain.example` แบบไม่มี `/` ปิดท้าย |

**ห้าม** ใส่ Secret เป็นชื่อ `VITE_*`, `NEXT_PUBLIC_*`, ใน vercel.json หรือใน HTML การตั้ง env ตอนรัน API ไม่ได้คัดลอกค่าเข้า static Build

8. Deploy แล้วเปิด URL `https://ชื่อโปรเจกต์.vercel.app` เข้าระบบด้วยบัญชี Owner/Seller เดิม ข้อมูลยังอยู่ใน Google Sheets เดิม
9. หากแก้ Environment Variables ให้ Redeploy เพื่อให้ Deployment ใหม่ใช้ค่าใหม่ หากมี Custom Domain และตั้ง APP_ORIGIN ให้ใช้โดเมนที่ตรงกัน หากต้องการ Preview หลายโดเมนให้เว้น APP_ORIGIN ว่าง หรือแยกค่าเฉพาะ Environment

เมื่อ Import แล้ว การ push สู่ branch ที่ Vercel ตั้งเป็น Production branch จะเริ่ม Deployment ตาม Git Integration ของบัญชีนั้น

## 4. ทดสอบก่อนเปิดขาย

- Login Owner/Seller และตรวจสินค้าเดิม ราคาทุนต้องไม่ปรากฏใน response ของ Seller
- เมนูเพิ่มเติม → ตรวจสอบการสแกน บนหน้า Vercel ต้องเห็น HTTPS: ใช่, iframe: ไม่ใช่ (เมื่อเปิดหน้าโดยตรง)
- อนุญาตกล้อง ทดสอบภาพสดจริง อ่านสินค้า สลับกล้อง ไฟฉายถ้ารองรับ และเลือกภาพ/ถ่ายภาพ/กรอกเอง
- ทดสอบบิลเล็กเงินสด/โอน ตรวจ Sales และ stock ลอง Retry เลขบิลเดิมในสำเนาระบบตาม Checklist
- ตรวจ Network ของ Browser: ข้อมูลร้านเรียก `/api/rpc` ไม่มี Secret, token ใน URL หรือการเรียก URL Apps Script ตรงจาก Browser

หน้าเว็บบน Vercel เปิดนอก iframe ช่วยตัดข้อจำกัด iframe ชั้นบนของ Google ออก แต่ไม่ทำให้ camera permission, อุปกรณ์, browser compatibility และข้อจำกัดการถ่ายภาพหายไป ต้องตรวจ Android/iPhone จริง

## การวิเคราะห์ปัญหา

| ข้อความ / อาการ | ตรวจอะไร |
|---|---|
| NOT_CONFIGURED / 503 | ตั้ง env ทั้งสองตัวบน Vercel และ Redeploy |
| GAS_SECRET_NOT_CONFIGURED / 502 | เพิ่ม Script Property API_SHARED_SECRET ใน Apps Script project ที่ Deploy ให้ตรงกับ Vercel อย่างน้อย 32 ตัว |
| GATEWAY_SIGNATURE_REJECTED / 502 | Secret ทั้งสองฝั่งต้องตรงกัน และ URL ต้องชี้ Apps Script Deployment ที่ถูกต้อง |
| BACKEND_UPDATE_REQUIRED / 502 | อัปเดต Code.gs และ Deploy New version เพื่อใช้ login(pin) แบบ 1 พารามิเตอร์ |
| UPSTREAM_FORMAT / 502 | Apps Script ตอบหน้า HTML/Login แทน JSON ตรวจ doPost, URL /exec, Execute as Me, Anyone |
| Backend ตอบช้า / 504 | Proxy รอสูงสุด 50 วินาที ไม่ส่งคำขอขายซ้ำเอง ให้ยืนยันบิลเดิมซ้ำหลังเชื่อมต่อกลับ |
| ไม่มีสิทธิ์/Session หมดอายุ | Login ใหม่ด้วยบัญชีเดิมในแท็บเดิม แล้วจัดการบิลค้าง |
| ORIGIN_DENIED / 403 | APP_ORIGIN ต้องตรงกับ origin ของเว็บที่เปิด ไม่มี slash ปิดท้าย |
| CSP หรือ CDN blocked | ดู browser console และการเข้าถึง CDN ที่ระบุใน vercel.json ห้ามใส่ Secret ใน log |
| RESPONSE_TOO_LARGE | ลดภาพใน catalog ใช้ URL รูปภายนอก หรือเพิ่ม pagination ก่อนใช้ข้อมูลจำนวนมาก |

## ข้อควรทราบในการย้ายโดเมน

Session, บิลค้าง และประวัติขายบ่อย/ล่าสุดใน browser ผูกกับ origin เดิม ย้ายจาก Apps Script มา Vercel ต้อง Login ใหม่ บัญชี/สินค้า/ประวัติขายใน Sheets ไม่เปลี่ยน ต้องปิดบิลที่ยังไม่ทราบผลในแท็บเดิมก่อนย้าย ไม่คัดลอก session token ผ่าน URL

อย่าให้หลาย Apps Script project เขียนชีตเดียวกัน ใช้ project เดิมเพื่อรักษา ScriptLock และ journal ไม่แก้ Products/Sales ด้วยมือขณะขาย สำรองข้อมูลก่อนเปลี่ยน Deployment เสมอ

## ขอบเขตที่ทำแล้ว

ซอร์สอยู่บน GitHub branch main และเว็บ Vercel ของร้านออนไลน์แล้ว การตรวจ Backend ล่าสุดผ่านลายเซ็นคำขอและได้ข้อผิดพลาด Session ตามปกติสำหรับคำขอที่ไม่มี Session โดยไม่ได้ใช้ PIN ร้านหรือเขียนข้อมูลสินค้า/ขาย เจ้าของร้านเป็นผู้ตั้งค่า Apps Script เอง ผู้ช่วยยังไม่ได้ตรวจการ Login ด้วย PIN จริง ต้องรัน setOwnerPin ให้สำเร็จและทดสอบตาม Checklist
