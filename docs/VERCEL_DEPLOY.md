# Deploy Vercel + Google Apps Script

## 1. อัปเดต Backend เดิม

1. หยุดขายชั่วคราว สำรอง Google Sheets และ Apps Script version เดิม
2. เปิด Apps Script project ที่เป็นเจ้าของ URL `/exec` นี้:

   `https://script.google.com/macros/s/AKfycbwp4bttWy0Z_SmlmNQlYmz-7EmN0vpEQQ4XZOSe8d7EGZs5A19pxH-Dkt_bfJJiB1yMzQ/exec`

3. แทน **Code.gs** ด้วยไฟล์ใหม่ คง Script Property `DB` ที่ชี้ Google Sheets เดิมไว้ ห้ามสร้างฐานใหม่หรือรัน setup ซ้ำ
4. ถ้ายังเป็น schema V1.0 ให้ Run `migrateDatabase_()` จาก editor หากเป็น V1.1 แล้วไม่ต้อง migration เพิ่มสำหรับ Vercel (รันซ้ำได้)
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
| GATEWAY_CONFIGURATION / 502 | Secret ตรงกันอย่างน้อย 32 ตัว และ Apps Script Deploy เป็น New version แล้ว |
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

โค้ด Build, API, security headers, gateway, automated tests และไฟล์พร้อม Import ถูกส่งขึ้น GitHub branch main แล้ว URL Backend ตอบ HTTP 200 เป็นหน้าเว็บเดิมได้ แต่ยังไม่มีการใช้รหัสร้านทดสอบหรืออัปเดต project จริง **ยังไม่ได้ตั้งค่า Vercel / Deploy หรือใส่ Secret ในบัญชี Google ของร้าน** การทำขั้นตอนเหล่านี้จากผู้ช่วยต้องมีการเชื่อมบัญชีที่เกี่ยวข้องก่อน ไม่ต้องส่ง Secret หรือรหัสผ่านทางแชต
