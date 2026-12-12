> Historical V1.1 HtmlService documentation. For the current Vercel setup, see [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md).

# SMART SHOP POS V1.1 — Mobile Scanner Edition

ระบบขายหน้าร้านภาษาไทย ใช้ Google Apps Script + Google Sheets + HTML/CSS/JavaScript ต่อจาก V1.0 โดยเก็บข้อมูลและฟังก์ชันขายเงินสด/โอน รายงานเจ้าของร้าน และสร้างบัญชีคนขายเดิม

## เริ่มใช้งาน / อัปเดต

อ่าน [คู่มือ Deploy และ Update](DEPLOY.md) ก่อนนำขึ้นระบบเดิม **ไม่ต้องรัน setup ซ้ำ** ให้สำรองชีตและรัน `migrateDatabase_()` จาก Apps Script editor ก่อนอัปเดต Deployment

ไฟล์ที่ใช้ใน Apps Script:

| ไฟล์ | หน้าที่ |
|---|---|
| Code.gs | Authentication, สิทธิ์, Products API, Migration, บิล/สต๊อก, รายงาน |
| Index.html | โครงหน้าจอและฟอร์ม |
| Styles.html | CSS Emerald/ขาว, Noto Sans Thai, มือถือ/เดสก์ท็อป |
| App.html | การขาย/ค้นหา/จัดการสินค้า/Retry |
| Scanner.html | กล้อง Native + html5-qrcode, ภาพ, Diagnostics |

ไฟล์ `.bak` เป็นสำเนา V1.0 สำหรับอ้างอิง ไม่ต้องนำเข้า Apps Script

## การใช้งาน

- **เช็กราคา:** เมนูเช็กราคา → เปิดหน้าสแกน หรือยิง Bluetooth/พิมพ์รหัส → เห็นราคาขนาดใหญ่ โหมดนี้ไม่เพิ่มตะกร้าและไม่ตัดสต๊อก
- **ขาย:** กดสินค้าเพื่อเพิ่ม 1 หน่วย หรือเปิดสแกนเพื่อดูรายละเอียด กำหนดจำนวน/เลือกปลีกหรือแพ็ก แล้วเพิ่มตะกร้า เปิดเพิ่มอัตโนมัติได้ (ครั้งละ 1 หน่วยปลีก)
- **สแกนต่อเนื่อง:** ไม่ปิดหน้าสแกนหลังอ่านสินค้า รหัสเดิมที่ค้างในภาพจะถูกระงับจนหายไปอย่างน้อยประมาณ 1.6 วินาที การกรอกเองถือเป็นการยืนยันอ่านซ้ำ
- **ชำระ:** เลือกเงินสด/โอน ตรวจสรุปแล้วกดยืนยัน ตรวจเงินโอนที่เข้าจริงด้วยตนเอง หากผลบันทึกไม่ชัดเจน ให้ Retry บิลเดิม หรือยกเลิกบิลค้างผ่านระบบ ห้ามสร้างบิลใหม่เพื่อแทนทันที
- **เจ้าของร้าน:** เพิ่ม/แก้ไข/ปิดสินค้า อัปโหลดภาพย่อ หรือใช้ HTTPS URL กำหนดหน่วย หมวดหมู่ แพ็ก และจุดเตือนสต๊อก ดูรายการที่คนขายแจ้งว่าไม่พบ เมื่อเพิ่มบาร์โค้ดนั้นจะปิดรายการแจ้งที่ตรงกัน
- **ขายบ่อย/ล่าสุด:** อ้างอิงบิลสำเร็จบนเบราว์เซอร์และบัญชีนั้น ไม่ใช่สถิติรวมจากทุกเครื่อง

## สาเหตุปัญหากล้องเดิม และวิธีแก้

V1.0 ตรวจ `!('BarcodeDetector' in window) || !navigator.mediaDevices` แล้วหยุดก่อนเรียก `getUserMedia()` จึงตีความการไม่มีตัวอ่าน Native เป็นการไม่รองรับกล้อง และรายงานข้อผิดพลาดระหว่างอ่านแบบรวมสาเหตุ

V1.1 ตรวจ HTTPS, getUserMedia, Permissions Policy ที่เบราว์เซอร์เปิดเผย และสิทธิ์กล้องเท่าที่ตรวจได้ ใช้ Native เมื่อรองรับ EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, QR ครบ มิฉะนั้นใช้ html5-qrcode 2.3.8 (ตัวอ่าน ZXing ในไลบรารี) หาก Native อ่านวิดีโอล้มเหลวจะเปลี่ยนเป็นตัวสำรอง เปิดกล้องหลังเป็นค่าเริ่มต้น สลับหน้า/หลัง และแสดงไฟฉายเมื่อ track รายงานว่ารองรับ

**การมีตัวอ่านไม่ได้หมายความว่าเปิดกล้องได้:** Google Apps Script ใช้ iframe และสิทธิ์กล้องขึ้นกับ iframe ชั้นบน/Permissions Policy/เบราว์เซอร์/การอนุญาตของผู้ใช้ ฝั่งลูกไม่สามารถแก้ policy ของ Google ได้ ระบบจะแสดงว่าเปิดกล้องแล้วต่อเมื่อเปิด stream สำเร็จ และหยุด stream เมื่อปิดหน้าสแกน/เปลี่ยนหน้า/พักแอป

มีปุ่ม **เลือกภาพ**, **ถ่ายภาพ** (`capture=environment` เป็นคำแนะนำ เบราว์เซอร์อาจแสดงตัวเลือกไฟล์), และกรอกรหัส/Bluetooth เสมอ รูปที่เลือกเพื่ออ่านรหัสประมวลผลในเบราว์เซอร์ ไม่ส่งภาพไป Backend การอัปโหลดรูปสินค้าคนละส่วนจะย่อเป็น JPEG ไม่เกิน 45,000 ตัวอักษรแล้วเก็บใน Products

Diagnostics แสดง secure context, iframe, API, permission/policy (ถ้าตรวจได้), engine, สถานะกล้อง และ error จริง `NotAllowedError` อาจเกิดทั้งจากผู้ใช้ปฏิเสธและ policy ระบบจะไม่อ้างว่าทราบสาเหตุใดแน่นอนเมื่อแยกไม่ได้

เอกสารอ้างอิง: [Apps Script iframe restrictions](https://developers.google.com/apps-script/guides/html/restrictions), [Google แนะนำแยกไฟล์ HTML/CSS/JS](https://developers.google.com/apps-script/guides/html/best-practices), [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [html5-qrcode API](https://scanapp.org/html5-qrcode-docs/docs/apis/classes/Html5Qrcode)

### ทางเลือก Scanner บน HTTPS ภายนอก

พิจารณาแล้วแต่ยังไม่เพิ่ม external deployment เพราะไม่มีโฮสต์/โดเมนที่กำหนดและยังไม่ได้ยืนยันว่ากล้องใน Deployment จริงถูกปิดกั้น ให้ทดสอบ Diagnostics และภาพก่อน หากจำเป็นต้องแยกภายหลัง หน้า scanner ภายนอกควรอ่านรหัสอย่างเดียว ไม่รับ session token/ข้อมูลสินค้า เชื่อมหน้าต่างที่เปิดจาก user gesture ด้วย `postMessage` โดยตรวจ `event.origin`, `event.source`, nonce แบบใช้ครั้งเดียว, schema และอายุข้อความทั้งสองฝั่ง ใช้ `targetOrigin` ที่ระบุแน่นอน ไม่ใช้ `*` และไม่ส่ง token ผ่าน URL โค้ดชุดนี้ยังไม่มี external bridge ที่อ้างว่าใช้งานจริงแล้ว

## ฐานข้อมูลและความปลอดภัย

- Migration เพิ่มคอลัมน์ Products/Sales ต่อท้าย และเพิ่ม PriceHistory/UnknownBarcodes ไม่ล้างชีต รันซ้ำไม่เพิ่มหัวตาราง/ข้อมูลซ้ำ ตรวจหัวตารางเดิมก่อนเขียนแต่ละชีต
- บาร์โค้ดรับเป็น String และคอลัมน์เป็น Plain text ศูนย์นำหน้าที่สูญหายไปแล้วใน V1.0 **กู้คืนอัตโนมัติไม่ได้** ต้องตรวจต้นฉบับสินค้า/สำรองชีต
- Session อายุ 8 ชั่วโมง ตรวจ User/Role ที่ Backend ทุก API ที่มีข้อมูลร้าน เก็บ token ใน sessionStorage ไม่มีการ log รหัสผ่าน/token ผู้ขายไม่ได้รับ cost/profit
- ตรวจราคา/สต๊อกจริงที่ Backend ใช้ ScriptLock ทุกเส้นทางที่อ่าน/เขียนสต๊อก และตรวจข้อมูลเดิมก่อนเจ้าของร้านบันทึกฟอร์มที่เปิดค้าง
- บิลใช้ write-ahead journal ใน Sales (`pending` → `committed`) เก็บ stock เป้าหมาย กู้คืนบิลค้างภายใต้ล็อกก่อนอ่าน/เขียนสินค้า การส่งเลขบิลเดิมคืนใบเสร็จเดิม ตรวจ payload hash และผู้ขาย ไม่ตัดซ้ำ
- ยกเลิกคำขอที่ผลไม่ชัดเจนใช้สถานะ `cancelled` กันคำขอเดิมที่มาถึงช้า หากบิลบันทึกแล้วจะคืนใบเสร็จแทนการยกเลิก รายงานไม่รวม cancelled
- แสดงข้อมูลผ่าน textContent/DOM และจำกัด URL รูปภาพ ป้องกัน Formula Injection ก่อนเขียนข้อความจากผู้ใช้ลง Sheets
- ฟังก์ชันภายในลงท้าย `_` เรียกผ่าน `google.script.run` ไม่ได้ API ไม่เปิด endpoint สำหรับอ่านชีตแบบไม่ตรวจสิทธิ์

Google Sheets ไม่มี transaction แบบฐานข้อมูล การกู้คืนช่วยให้เขียนสต๊อก/บิลต่อได้หลังล้มเหลว แต่ต้องไม่แก้ Products/Sales โดยตรงระหว่างขาย และต้องไม่ให้โครงการ Apps Script อีกชุดเขียนฐานเดียวกันโดยไม่ใช้ล็อกเดียวกัน หากมีบิล pending ที่กู้คืนไม่ได้ ระบบจะหยุดการอ่าน/ขายเพื่อให้เจ้าของร้านตรวจสอบ สำรองข้อมูลสม่ำเสมอ ระบบนี้ต้องออนไลน์ ยังไม่มีคืนสินค้า/ลบบิล/รีเซ็ตรหัสผ่านผ่าน UI หรือการตรวจสอบเงินโอนกับธนาคาร

ใช้ CDN HTTPS แบบระบุเวอร์ชัน html5-qrcode 2.3.8, Lucide 0.468.0 และ Google Fonts ต้องเข้าถึงเครือข่ายเหล่านี้ได้ ตัวอ่านสำรองไม่ใช้ module import และโหลดใน HtmlService ตามรูปแบบ HTTPS script ปกติ ยังต้องทดสอบใน Apps Script iframe จริง

## การทดสอบ

```powershell
node tests/backend.test.cjs
node tests/scanner.test.cjs
```

ทดสอบ UI และตัวอ่านภาพจริงใน Chrome บนเครื่องพัฒนา (ติดตั้ง dependency เฉพาะที่โฟลเดอร์ทดสอบชั่วคราว):

```powershell
npm install --prefix "$env:TEMP\smartshop-qa" playwright bwip-js --no-audit --no-fund
$env:QA_NODE_MODULES="$env:TEMP\smartshop-qa\node_modules"
node tests/ui.test.cjs
```

UI runner เริ่ม local HTTP server เองและหยุดเมื่อจบ ใช้ RPC fixture เฉพาะใน test context ไม่มี Mock Data ในไฟล์ Production ไม่เชื่อมชีตจริง รูปบาร์โค้ดสร้างด้วย bwip-js และอ่านด้วย html5-qrcode จริง ภาพหน้าจอทดสอบอยู่ใน `%TEMP%\smartshop-qa-evidence`

ผลทดสอบและสิ่งที่ต้องตรวจบนมือถือจริง: [Test Checklist](TEST_CHECKLIST.md) และ [CHANGELOG](../CHANGELOG.md)
