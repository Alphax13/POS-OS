# Test Checklist — V1.1

## Scanner 1.2.3 และ Unicode gateway 1.2.2

- [x] Backend 22 + Scanner 10 + proxy/gateway/build 12 = automated tests 44 กรณี
- [x] ภาษาไทย/emoji พร้อมภาพ 44 KB ลงลายเซ็นแบบ ASCII escaped และแปลงกลับเป็นข้อความเดิมครบ
- [x] URL จริง: คำขอเพิ่มสินค้าชื่อไทยแบบไม่รับรอง Session ผ่าน HMAC แล้วไปถูกปฏิเสธที่ Authentication ไม่ได้สร้างสินค้า
- [x] ขอ rear camera แบบ ideal 1920×1080, โฟกัสต่อเนื่อง/zoom เมื่อ capability รองรับ และปฏิเสธค่า zoom นอกช่วง
- [x] Native ไม่พบรหัสเกิน 6 วินาทีเปลี่ยนเป็น fallback และปิด stream เดิม
- [x] แสดงรหัส/เสียงก่อนรอ Backend ถ้า lookup ล้มเหลวยังเห็นรหัสและกดลองค้นหาอีกครั้งได้
- [x] ตัวอ่านภาพจริง 10 รูปแบบ: 7 เดิม + ITF/Data Matrix/PDF417 ตรวจผลตรงกับข้อความที่เข้ารหัส ไม่ใช่แค่พบข้อความใดก็ได้
- [x] MediaStream จำลอง: ตัวอ่านวิดีโอจริงอ่าน UPC-A และค้นหา EAN-13 ที่มีศูนย์นำหน้าได้ หยุด track เมื่อปิด ไม่มี mock decoder
- [ ] ทดสอบชิ้นสินค้าที่เคยอ่านไม่ติดบนมือถือจริง จดรุ่นเครื่อง/เบราว์เซอร์และรูปแบบรหัส
- [ ] ตรวจภาพจริงคมชัด โฟกัส/zoom/torch ตามที่รองรับ สแกนทั้งแนวนอน แนวตั้ง แสงน้อย และผิวสะท้อน พร้อมเทียบการเลือกภาพ

## V1.2 — PIN 4 หลักอย่างเดียว

- [x] Backend 22 + Scanner 7 + proxy/gateway/build 11 = automated tests 40 กรณี
- [x] Login ด้วย PIN ที่มีศูนย์นำหน้า ระบุบัญชีและ Role ถูกต้อง ไม่มี username/password argument ในคำขอ Login
- [x] ปฏิเสธ PIN ผิดรูปแบบ/ชนิดตัวเลขที่ทำศูนย์นำหน้าหาย และ PIN ที่ซ้ำกับบัญชีอื่น
- [x] เจ้าของร้านสร้าง PIN คนขายใหม่/ตั้ง PIN ให้บัญชีเดิมได้ คนขายเรียก API นี้ไม่ได้
- [x] Migration รักษา Users เดิมจนตั้ง PIN ไม่ใช้ hash รหัสผ่านเก่าเป็น PIN และไม่ล้างสินค้า/บิล
- [x] เปลี่ยน PIN ยกเลิก Session เดิมของบัญชีนั้น setOwnerPin ลบ INITIAL_OWNER_PIN หลังสำเร็จ
- [x] PIN ผิดครบ 5 ครั้งล็อก Login 15 นาที Login ถูกไม่รีเซ็ตตัวนับ Cache eviction ไม่ข้ามตัวนับ
- [x] UI HTTP บน Chrome: ไม่มีช่อง username/password, ช่อง PIN แบบ numeric/masked, ผิดแล้วล้างช่อง, เข้า Owner/Seller และ Owner ตั้ง PIN คนขายเดิมได้
- [x] แยกข้อความ Apps Script ไม่มี API_SHARED_SECRET ออกจาก signature ถูกปฏิเสธ และ Backend ยังเป็น login API รุ่นเก่า
- [ ] สำรองชีต อัปเดต Code.gs, ตั้ง API_SHARED_SECRET/INITIAL_OWNER_PIN และ Run setOwnerPin ในบัญชี Google ของร้าน
- [ ] Deploy Apps Script รุ่น PIN และรอ Vercel Git Deployment รุ่นเดียวกัน Login ด้วย PIN ร้านจริงทั้ง Owner/Seller
- [ ] ทดสอบ numeric keyboard บน Android/iPhone และการย้าย/กู้บิลค้างหลัง Session เดิมถูกยกเลิก

## Vercel Frontend + Apps Script API (เพิ่มใน 1.1.1)

- [x] `npm run build` สร้างเฉพาะ index.html และ browser assets ไม่มี Code.gs, env หรือ Secret
- [x] Proxy/gateway/build tests 10 กรณี: HMAC ตรงกัน, action allowlist, ขนาด/JSON/MIME, Origin, URL allowlist, secret ไม่ครบ, รูปแบบตอบผิด/หน้า Google Login, timeout ไม่ Retry เอง, ลายเซ็นถูกแก้/หมดอายุ/nonce ซ้ำ และการตรวจ Session ต่อหลัง gateway
- [x] UI tests เปลี่ยนเป็น static Build จริง + HTTP `/api/rpc` handler จริง ไม่มี google.script.run ใช้ fixture แยกเฉพาะฝั่ง Google ไม่อ่านหรือเขียนข้อมูลร้าน
- [x] ทดสอบ CSP/Permissions Policy ตาม vercel.json บน Chrome headless และอ่านภาพจริงครบ 7 รูปแบบ
- [x] URL Apps Script ที่ร้านให้ตอบ HTTP 200 เป็น HTML ไม่ได้ใช้รหัสร้านหรือทดสอบ API ที่ยังไม่ได้อัปเดต
- [x] Push repository Alphax13/POS-OS branch main และตรวจ ref บน GitHub ตรงกับ commit ในเครื่อง
- [ ] Vercel Deployment จริง Build ผ่าน
- [ ] ตั้ง API_SHARED_SECRET ใน Apps Script และ Vercel ให้ตรงกัน ไม่ส่ง Secret ลง browser/static output/log/GitHub
- [ ] Owner/Seller เดิม Login จาก Vercel ได้ ข้อมูล Products/Sales เดิมครบ และสิทธิ์ Seller ยังจำกัดเหมือนเดิม
- [ ] เปิด Vercel โดยตรง Diagnostics แสดง HTTPS: ใช่, iframe: ไม่ใช่ เปิดกล้องและอ่านสินค้าได้จริงบน Android/iPhone
- [ ] Network เรียกข้อมูลร้านผ่าน `/api/rpc` ไม่มี direct cross-origin fetch ไป Apps Script และไม่มี token/secret ใน URL
- [ ] ยืนยันราคา/stock/ขายพร้อมกัน/บิลค้าง/Retry/ยกเลิกกับชีตทดสอบจริงตามรายการด้านล่าง
- [ ] จัดการบิลค้างในแท็บ Apps Script เดิมให้จบก่อนย้าย origin และ Login ใหม่บน Vercel

ส่งซอร์สขึ้น GitHub แล้ว แต่ยังไม่มีการเข้าถึงบัญชี Vercel/Apps Script project ของร้านเพื่อ Deploy จึงยังไม่ทำเครื่องหมายผ่านในรายการของระบบจริง

## ผลที่ทดสอบได้ในเครื่องพัฒนา

วันที่ 2026-12-12 ใช้ Node.js v24 และ Chrome headless ผ่าน Playwright บน Windows ไม่มี Browser surface พร้อมใช้ใน session จึงใช้ Playwright ตรวจแทน ไม่ได้เข้าถึง Apps Script Deployment/Google Sheets จริง

- [x] JavaScript syntax ของ Code.gs, App.html, Scanner.html
- [x] Backend 15 กรณี: migration รักษาข้อมูล/รันซ้ำ, auth/หมดอายุ/เปลี่ยนสิทธิ์, จำกัด cost/profit, validation, cache/price history, ฟอร์ม stock เก่า, unknown dedup, price check ไม่มีผลต่อสต๊อก, ราคาเปลี่ยน/stock ไม่พอ, ปลีก+แพ็ก, Retry, กู้คืนการเขียนบางส่วน, cancellation tombstone, ปิดสินค้า, formula escaping, logout และรายงานเดิม
- [x] Scanner lifecycle 7 กรณี: ระงับรหัสค้าง, ปิดขณะรอ permission, stream/torch cleanup, policy denial, ข้อผิดพลาดชนิด string จากไลบรารี, Native รองรับ format ไม่ครบ และอ่านภาพได้ขณะคำขอ permission กล้องยังไม่ตอบ
- [x] UI 1440×1000 และ 390×844: Login Seller, ซ่อนคำสั่ง Owner, เช็กราคาไม่เพิ่มตะกร้า, XSS เป็นข้อความ, เพิ่มตะกร้า/เงินทอน, สรุปบิล, จำลองผลตอบกลับหายแล้ว Retry เลขบิลเดิม, หน้า scanner/manual input, ไม่มี horizontal overflow ที่ตรวจ และไม่มี uncaught JavaScript error
- [x] ใช้ html5-qrcode จริงอ่านภาพที่สร้างด้วย bwip-js: EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39 และ QR ทั้ง 7 แบบ ไม่ได้ mock ตัวอ่านภาพ
- [x] ตรวจภาพหน้าจอ desktop/mobile/scanner ด้วยตา แก้ file input ที่แสดงเพราะ CSS ทับ hidden แล้ว

RPC/Sheets/camera ใน automated tests เป็น fixture แยกเฉพาะ test process การทดสอบภาพใช้ตัวอ่านจริง ผลข้างต้นไม่ใช่ผลรับรอง getUserMedia ใน Google Apps Script iframe หรืออุปกรณ์มือถือจริง

## ก่อน Update ระบบจริง

- [ ] สำรอง Sheets และ Script version หยุดขายจากทุกเครื่อง
- [ ] Migration ครั้งแรกและครั้งที่สองผ่าน หัวตารางเพิ่มเฉพาะต่อท้าย จำนวนสินค้า/บิลเดิมไม่ลด บัญชีเดิม Login ได้
- [ ] บาร์โค้ด `0012345678905` และรหัสยาวไม่เปลี่ยนเป็นเลข/วิทยาศาสตร์ ตรวจค่าจริงในเซลล์ ไม่ใช่แค่หน้าตา
- [ ] ข้อความชื่อสินค้าเริ่ม `=`, `+`, `-`, `@` ไม่กลายเป็นสูตรใน Sheets และอ่านกลับได้ตามที่ตั้งใจ
- [ ] Seller RPC products/lookup ไม่มี cost/profit เรียก saveProduct/report/createSeller/unknownBarcodes โดยตรงต้องถูกปฏิเสธ
- [ ] Owner เพิ่ม/แก้/ปิดสินค้า รูปอัปโหลด/HTTPS หมวด หน่วย แพ็ก จุดเตือน และ PriceHistory ใช้งานได้
- [ ] คนขายแจ้งรหัสไม่พบ Owner เห็นและเพิ่มสินค้าได้ หลังเพิ่มรายการแจ้งเปลี่ยนเป็น resolved

## Android Chrome — ทำกับ Deployment `/exec` จริง

จดรุ่นเครื่อง / Android / Chrome version / Deployment version / เวลา และผลผ่านหรือสาเหตุ

- [ ] แสดงผล 320–430 px ไม่มีปุ่มล้น Sidebar เปลี่ยนเป็น Bottom navigation ปุ่มกดและแป้นพิมพ์ใช้ง่าย
- [ ] เปิดกล้องครั้งแรก เห็น permission prompt หรือข้อความสาเหตุจริง หากถูก policy ปิดกั้นให้จด Diagnostics และทดสอบทางเลือก
- [ ] กล้องหลังเป็นค่าเริ่มต้น ภาพสดปรากฏก่อนขึ้นข้อความเปิดกล้องแล้ว
- [ ] สลับกล้องหน้า/หลังได้ ไม่มี stream เก่าค้าง ไฟฉายแสดงพร้อมใช้งานเฉพาะเมื่อรองรับ เปิด/ปิดได้จริง
- [ ] อ่านสินค้าจริงครบ EAN-13/EAN-8/UPC-A/UPC-E/Code128/Code39/QR ในแสงปกติและแสงน้อย
- [ ] ค้างรหัสเดิมในภาพไม่เพิ่มซ้ำ นำออกแล้วกลับมาสแกนใหม่ได้ สแกนหลายรหัสต่อเนื่องได้
- [ ] เลือกภาพจาก Gallery และถ่ายภาพใหม่อ่านได้ ภาพไม่ชัด/รหัสไม่พบแจ้งข้อความไทยโดยไม่ค้าง
- [ ] Beep หลัง user gesture ได้ สั่นเมื่อเครื่อง/เบราว์เซอร์รองรับ (ไม่ถือว่าการไม่สั่นบนเครื่องที่ไม่รองรับเป็นข้อผิดพลาด)
- [ ] ปิด scanner/กดย้อน/เปลี่ยนหน้า/ล็อกจอ/สลับแอป กล้องหยุด เปิดใหม่ได้ และปิดขณะ permission ยังไม่ตอบไม่เหลือ stream
- [ ] ปฏิเสธ permission, กล้องถูกแอปอื่นใช้, CDN โหลดไม่ได้, policy ปิดกั้น มีข้อความตรงสาเหตุและยังกรอกเองได้

## iPhone Safari — ทำกับ Deployment `/exec` จริง

จดรุ่นเครื่อง / iOS / Safari version / Deployment version / เวลา และผลผ่านหรือสาเหตุ

- [ ] ทำรายการ Android ด้านบนซ้ำทั้งหมด จดข้อที่ไม่รองรับตามอุปกรณ์ เช่น torch/vibrate/Permissions API
- [ ] เมื่อไม่มี BarcodeDetector ใช้ html5-qrcode ได้ หาก camera policy ปิดกั้น การเลือกภาพและกรอกเองยังใช้งานได้
- [ ] วิดีโอ playsinline ไม่กระโดดเป็น video player เต็มจอ ภาพไม่ยืด/กลับด้านผิด
- [ ] Safe area รอยบากและ Home indicator ไม่บังปุ่มปิด/แถบนำทางหรือปุ่มด้านล่าง
- [ ] เปลี่ยน orientation, เปิด keyboard, กลับจากเลือกภาพ, กลับจาก background ใช้งานต่อได้โดยกดเปิดกล้องใหม่
- [ ] ปุ่มถ่ายภาพเปิดกล้องหรือเมนูภาพตามที่ Safari รองรับ ไม่อ้างว่า capture บังคับกล้องได้เสมอ

## ธุรกรรมและการใช้งานพร้อมกัน — ชีตทดสอบจริง

- [ ] เช็กราคาต่อเนื่องไม่มีบิลใหม่ใน Sales และ stock ไม่เปลี่ยน แม้เคยเปิด auto-add ในโหมดขาย
- [ ] Bluetooth scanner ที่ลงท้าย Enter ทำงานทั้งช่องค้นหาขาย ช่องเช็กราคา และกรอกใน scanner ศูนย์นำหน้าอยู่ครบ
- [ ] ขายปลีกและแพ็กสินค้าตัวเดียวกันรวมในบิลเดียว stock หักเป็นหน่วยย่อยถูกต้อง
- [ ] เปลี่ยนราคาจากเครื่อง Owner ก่อน Seller ยืนยัน บิลถูกปฏิเสธให้ตรวจราคาใหม่
- [ ] Owner เปิดฟอร์มเก่า แล้วอีกเครื่องขายสินค้าไป บันทึกฟอร์มต้องแจ้งข้อมูลเปลี่ยน ไม่ทับ stock ใหม่
- [ ] Seller สองเครื่องซื้อ stock ชิ้นสุดท้ายพร้อมกัน สำเร็จหนึ่งบิล อีกบิลแจ้งสต๊อกไม่พอ
- [ ] กดยืนยันซ้ำ/รีเฟรช/หลุดเครือข่ายหลังส่ง Retry เลขบิลเดิมได้เพียงหนึ่งบิลและหัก stock หนเดียว
- [ ] ยกเลิกบิลที่ไม่ชัดเจนหลังเชื่อมต่อกลับ: ถ้าบันทึกแล้วได้ใบเสร็จ ถ้ายังไม่บันทึกกลายเป็น cancelled คำขอเดิมไม่บันทึกภายหลัง
- [ ] จำลองความล้มเหลวระหว่างเขียนหลายรายการในสำเนาระบบเท่านั้น ตรวจ pending กู้คืนเป็น committed และไม่หักซ้ำ
- [ ] รายงานวันนี้รวมบิล V1.0 กับ committed V1.1 ถูกต้อง ไม่รวม cancelled/pending และกำไรคิดแพ็กตามต้นทุนต่อหน่วย
- [ ] Session หมดอายุ Login ใหม่บัญชีเดิมแล้วกู้บิลค้างในแท็บเดิมได้ ไม่มีรหัสผ่าน/token ใน UI diagnostics หรือ Log

**เกณฑ์รับงานกล้อง:** ห้ามระบุว่ากล้องผ่านบน Android/iPhone จนเห็นภาพสดและอ่านรหัสจริงใน Deployment นั้น ถ้า policy ไม่อนุญาต ให้ระบุผลว่า live camera ถูกปิดกั้น พร้อมบันทึกทางเลือกที่ทดสอบผ่าน ไม่เปลี่ยนผลเป็นผ่านกล้องเพียงเพราะอ่านภาพได้
