# CHANGELOG

## 1.2.3 — สแกนและผลค้นหาที่ชัดเจน — 2026-12-12

- ขอภาพความละเอียดสูง เปิด continuous autofocus ตาม capability และเพิ่ม optical zoom เฉพาะอุปกรณ์ที่รองรับ
- Native ที่ไม่พบรหัสต่อเนื่องสลับเป็นตัวอ่านสำรองอัตโนมัติ เพิ่มปุ่มลองตัวอ่านอื่น
- ส่งเสียง/แสดงรหัสก่อนค้นหาสินค้า แยกข้อผิดพลาดอ่านรหัสกับข้อผิดพลาด Backend และลองค้นหาซ้ำจากรหัสเดิมได้
- ขยายตัวอ่านที่ทดสอบผ่านเป็น 10 รูปแบบ และใช้พื้นที่อ่านภาพนอกจอ 1600×1200 แทน display:none ที่ทำให้ไลบรารีย่อภาพเหลือ 300 พิกเซล
- รองรับการค้นหา UPC-A/EAN-13 ที่เทียบเท่ากันเมื่อ checksum ถูกต้อง โดยค้นรหัสตรงตัวก่อนและไม่เปลี่ยนข้อมูลในชีต
- Automated tests 44 กรณี พร้อมทดสอบภาพ 10 รูปแบบและ video pixels จาก MediaStream จำลองผ่าน decoder จริง ยังต้องทดสอบกล้องจริงบนมือถือ

## 1.2.2 — ลายเซ็นคำขอภาษาไทย — 2026-12-12

- แก้ Vercel proxy ให้ส่ง payload JSON แบบ ASCII escaped ก่อนลงลายเซ็น เพื่อให้ชื่อสินค้าภาษาไทย/Unicode เข้ากันกับ default string HMAC ของ Apps Script โดยไม่เปลี่ยนข้อมูลที่ JSON.parse คืนให้ Backend
- ทดสอบกับ Apps Script จริงโดยใช้คำขอเพิ่มสินค้าที่ไม่มี Session: ภาษาไทยแบบเดิมถูกปฏิเสธลายเซ็น แต่แบบ escaped ผ่านไปถึง Authentication ไม่ได้สร้างหรือแก้สินค้า
- เพิ่ม regression test ภาษาไทย/emoji พร้อมข้อมูลรูปขนาด 44 KB และ charset ที่ไม่รองรับภาษาไทย ไม่ต้องเปลี่ยน Secret หรืออัปเดต Code.gs เพื่อรับ hotfix นี้

## การตั้งค่า Build

- ล็อก Node.js เป็น 24.x แทน >=22 เพื่อลดคำเตือน Vercel และป้องกันการเปลี่ยน major อัตโนมัติ
- ตรวจ Backend เว็บจริงผ่าน HMAC แล้ว คำขอที่ไม่มี Session ได้รับข้อผิดพลาด Authentication ตามที่ออกแบบไว้ โดยไม่ได้ทดสอบ PIN ร้านจริง

## 1.2.1 — ฟังก์ชันผู้ดูแลในเมนู Run — 2026-12-12

- เพิ่ม setOwnerPin และ migrateDatabase ที่ไม่มี underscore ปิดท้าย เพื่อเลือกจาก Apps Script editor ได้ โดยคง helper แบบ private ไว้
- ตรวจ active/effective Google identity ของตัวเรียก และไม่เปิดคำสั่งผู้ดูแลผ่าน Vercel/Apps Script JSON API
- แก้คู่มือที่แนะนำให้เลือก helper ลงท้าย underscore จากเมนู Run และเพิ่มการทดสอบตัวตนผู้รัน รวม automated tests 40 กรณี

## 1.2.0 — PIN 4 หลัก — 2026-12-12

- เปลี่ยน Login เป็น PIN 4 หลักอย่างเดียว ระบุตัวตนจาก salted hash ของ PIN และรักษา Role/ชื่อบัญชีเดิม
- ตรวจ PIN ซ้ำข้ามบัญชี รวมถึงเลขศูนย์นำหน้า บังคับรูปแบบ 4 หลักทั้ง Frontend/Backend
- เพิ่ม Migration คอลัมน์ Users.auth_type และ setOwnerPin_ สำหรับตั้ง PIN เจ้าของร้านผ่าน INITIAL_OWNER_PIN ใน Script Properties โดยไม่ log PIN และไม่ล้างข้อมูลร้าน
- เพิ่มคำสั่ง Owner ตั้ง PIN ให้คนขายเดิมและยกเลิก Session ของผู้ใช้ที่เปลี่ยน PIN
- จำกัด PIN ผิดรวมทั้งร้าน 5 ครั้งต่อช่วง 15 นาที ด้วย Script Properties/ScriptLock การ Login ถูกไม่รีเซ็ตจำนวนครั้งผิด
- แยกข้อความ Apps Script ไม่มี API_SHARED_SECRET ออกจากการปฏิเสธลายเซ็น และแจ้งชัดเมื่อ Backend ยังเป็น login API รุ่นเก่า
- ตรวจ URL Backend จริงพบ GATEWAY_NOT_CONFIGURED จึงเพิ่มขั้นตอนแก้ Script Properties โดยไม่เปิดเผยค่า Secret
- เพิ่ม Backend tests เป็น 21 กรณี รวมการ Login ด้วย PIN, uniqueness, legacy migration, revocation, bootstrap และ lockout รวม automated tests 39 กรณี พร้อม UI test ผ่าน HTTP

## จัดระเบียบไฟล์โปรเจกต์

- ลบ README.txt ที่ซ้ำกับ README.md และคู่มือ HtmlService รุ่นเก่าที่ไม่ใช้ในขั้นตอน Deploy ปัจจุบัน
- ลบสำเนา V1.0, ZIP ส่งมอบเก่า และโฟลเดอร์ dist ที่สร้างใหม่ได้จาก npm run build
- เก็บซอร์ส Vercel/Apps Script, tests, คู่มือ Deploy ปัจจุบัน และ .env.local ไว้

## 1.1.1 — Vercel Frontend + Apps Script API — 2026-12-12

- แยกหน้าเว็บเป็น static Build บน Vercel ด้วย Node.js โดยใช้ UI/Scanner เดิม ไม่ต้องย้ายฐาน Google Sheets
- เพิ่ม Transport สำหรับ same-origin `/api/rpc` บน Vercel และคง google.script.run สำหรับ HtmlService เดิม
- เพิ่ม Vercel Function และ Apps Script doPost ที่ตรวจ HMAC-SHA256, timestamp, nonce และ action allowlist ก่อนใช้ Session/Role เดิม
- เก็บ URL Backend และ API_SHARED_SECRET เฉพาะ server env ไม่ใส่ใน static assets ใช้ no-store และจำกัดขนาดคำขอ/คำตอบ
- เพิ่ม camera policy แบบ self, CSP และ anti-framing สำหรับหน้า Vercel เพื่อเปิดหน้า Scanner นอก iframe ของ Google
- เพิ่ม local dev server, Build scripts, vercel.json, .env.example, .gitignore และ lockfile โดยไม่มี production npm dependency เพิ่ม
- เพิ่ม proxy/gateway/build tests 10 กรณี และเปลี่ยน UI tests ให้ใช้ static Build + HTTP API handler จริง พร้อม security headers และ fixture เฉพาะฝั่ง Google
- ส่งซอร์สขึ้น main ของ repository Alphax13/POS-OS และเตรียมคู่มือสำหรับ URL Apps Script ที่ร้านระบุ ยังไม่ได้ Deploy Vercel หรือแก้ project Google จริง

### การย้ายใช้งาน

ต้องเพิ่ม API_SHARED_SECRET ใน Script Properties และ Vercel ให้ตรงกัน แล้วอัปเดต Apps Script Deployment เป็น New version ไม่ต้อง migration เพิ่มจาก schema V1.1 และไม่ต้องรัน setup ซ้ำ ผู้ใช้ต้อง Login ใหม่เมื่อเปลี่ยนจาก origin Apps Script ไป Vercel และจัดการบิลค้างบน origin เดิมก่อนย้าย

## 1.1.0 — 2026-12-12

- แก้การตรวจไม่มี BarcodeDetector แล้วสรุปว่ากล้องไม่รองรับ เพิ่ม Native format detection และ html5-qrcode fallback ทั้งวิดีโอและภาพ
- เพิ่มหน้าสแกนเต็มจอ กรอบ/เส้นเคลื่อนไหว กล้องหลัง สลับกล้อง ไฟฉายตาม capability เสียง/สั่นตามข้อจำกัดอุปกรณ์ และป้องกันอ่านรหัสเดิมค้างซ้ำ
- เพิ่ม Diagnostics สาเหตุ permission/policy/อุปกรณ์/HTTPS และ cleanup เมื่อปิดหรือพักหน้าสแกน
- แยกโหมดเช็กราคาและโหมดขาย มีรายละเอียดสินค้า รูปภาพ จำนวน ปลีก/แพ็ก และเพิ่มอัตโนมัติ
- เพิ่มรายงานรหัสไม่พบจาก Seller และเพิ่มสินค้าโดย Owner ได้จากหน้าผลลัพธ์
- ปรับ UI เป็น Emerald/ขาว ใช้ Noto Sans Thai, Lucide, Skeleton, Toast, Sidebar, Bottom navigation และ safe area
- เพิ่มหมวดหมู่ สินค้าขายบ่อย/ล่าสุดเฉพาะเครื่อง รายการสต๊อกน้อย รูปภาพ หน่วย แพ็ก และปิดการใช้งานสินค้า
- เพิ่ม PriceHistory, UnknownBarcodes และ Migration แบบเพิ่มต่อท้าย รักษาโครงสร้าง 7 คอลัมน์ Products และ 8 คอลัมน์ Sales เดิม
- เพิ่ม cache ตาม version ตรวจสิทธิ์ User จริง จำกัดข้อมูล Seller ป้องกัน URL รูปไม่ปลอดภัย และเก็บข้อความอย่างปลอดภัยใน DOM/Sheets
- เพิ่มสรุปก่อนขาย เก็บบิลค้างใน sessionStorage ใช้ ID เดิมเมื่อ Retry และ journal กู้คืนการเขียนสต๊อกแบบบางส่วน
- เพิ่มการยกเลิกบิลค้างด้วย tombstone เพื่อป้องกันคำขอที่ล่าช้า และตรวจ stale stock/version ก่อนบันทึกฟอร์มสินค้า
- เปลี่ยน setup ร้านใหม่ให้ตั้งรหัส owner ผ่าน Script Properties ไม่เขียนรหัสลง Log บัญชีเดิมไม่เปลี่ยนรหัส
- เพิ่มการทดสอบ Backend, scanner lifecycle และ UI รวมถึงอ่านภาพจริงครบ 7 รูปแบบ

### ขอบเขตการตรวจสอบ

ตรวจบน Node.js และ Chrome headless ในเครื่องพัฒนา ใช้ข้อมูลจำลองเฉพาะ test harness ไม่ได้รันกับ Google Sheets หรือ Deployment จริง ไม่มีการอ้างว่ากล้องจริงบน Android/iPhone ผ่านแล้ว ต้องตรวจรายการใน docs/TEST_CHECKLIST.md ก่อนเปิดใช้งานร้านจริง

## 1.0

ระบบพื้นฐาน: Products, Sales, Users, Sessions, ขายเงินสด/โอน, รายงานรายวัน, Owner/Seller และ Native BarcodeDetector เพียงตัวเดียว
