# คู่มือเปิด Winwin ใช้งานจริงแบบไม่เสียเงิน (Free-tier launch)

ปรับปรุง 9 ธันวาคม 2569 · ใช้กับโค้ดเวอร์ชันที่มี `npm run doctor`

คู่มือนี้ให้คุณ (เจ้าของระบบ) ทำเองทีละขั้น ไม่มีขั้นไหนที่ต้องจ่ายเงิน ทุกบัญชีและรหัสผ่านต้องสมัครและกรอกเอง ห้ามส่งรหัสลงแชตหรือ commit เข้า Git

## 0. เวอร์ชันฟรีเปิดอะไรได้บ้าง

| ส่วน | สถานะในเวอร์ชันฟรี |
| --- | --- |
| สมัคร/เข้าสู่ระบบด้วยอีเมล + รหัส OTP ทางอีเมล | **ใช้งานจริง** ผ่าน Gmail SMTP (หรือ Brevo/Resend) |
| เข้าสู่ระบบด้วย Google / Facebook | **ใช้งานจริงได้** เมื่อคุณสร้าง OAuth app เอง (ฟรี) |
| PIN, ล็อกแอป, กู้รหัสผ่านทางอีเมล | **ใช้งานจริง** |
| ร้านสมัคร → super admin อนุมัติ → ลูกค้าค้นหาและจองโต๊ะ, แชทในการจอง, รีวิว | **ใช้งานจริง** (`WINWIN_LIVE_VENUES=1`) ไม่มีการรับเงิน |
| แจ้งปัญหา/ซัพพอร์ต, บล็อก/รายงานผู้ใช้, หลังบ้านแอดมิน | **ใช้งานจริง** |
| ลบบัญชีด้วยตัวเอง, หน้า `/privacy` และ `/terms` | **ใช้งานจริง** (เนื้อหาเป็นฉบับร่าง ยังไม่ผ่านนักกฎหมาย) |
| ยืนยันเบอร์โทรด้วย SMS (Twilio) | **Setup pending** — เสียเงิน เวอร์ชันฟรีใช้ `WINWIN_PHONE_POLICY=deferred` |
| ThaID | **Setup pending** — ต้องได้รับอนุมัติจากกรมการปกครอง |
| ตรวจบัตร+เซลฟี (Stripe Identity), ตรวจบัญชีธนาคาร (Opn) | **Setup pending** — เสียเงิน/ต้องเป็นธุรกิจ |
| ตลาดงานรับจ้างต่อคิว (โพสต์งาน/เสนอราคา/จ้าง) | **ปิดใน production** เพราะคนรับงานต้องผ่าน 2 ข้อด้านบน |
| รับเงิน มัดจำ คืนเงิน จ่ายเงิน | **ยังไม่ได้สร้าง** ไม่มีโค้ดโอนเงินเลย |

ตรวจสถานะจริงของเครื่องคุณได้ตลอดด้วย `npm run doctor` (ไม่แสดงรหัสลับ)

## 1. เลือกที่วางเซิร์ฟเวอร์

Winwin ใช้ SQLite ซึ่งต้องมีดิสก์ถาวร โฮสต์ฟรียอดนิยม (Render free, Fly.io) ไม่มีดิสก์ถาวรแบบฟรีแล้วในปี 2026 จึงมี 2 ทางที่ฟรีจริง:

- **ทาง A (แนะนำเริ่มต้น): Mac ของคุณ + Tailscale Funnel** — ไม่ต้องใช้บัตร ได้ HTTPS และชื่อเว็บถาวร เช่น `https://my-mac.tail1234.ts.net` ข้อเสีย: เว็บเปิดได้เฉพาะตอน Mac เปิดและไม่หลับ
- **ทาง B: Oracle Cloud Always Free VM** — เปิดได้ 24 ชม. แต่ต้องใช้บัตรเพื่อยืนยันตัวตน (ไม่ถูกตัดเงินถ้าใช้แค่ Always Free) และเครื่อง ARM มักเต็ม/โควตาเปลี่ยนบ่อย ตรวจหน้า Always Free ของ Oracle ก่อนเสมอ

## 2. เตรียมอีเมลสำหรับส่ง OTP (Gmail ฟรี)

1. ใช้บัญชี Gmail แยกสำหรับระบบ (แนะนำ) แล้วเปิด **2-Step Verification** ที่ <https://myaccount.google.com/security>
2. ไปที่ <https://myaccount.google.com/apppasswords> สร้าง App Password ชื่อ `Winwin` จะได้รหัส 16 ตัว
3. เก็บรหัสนี้ไว้ใส่ใน `.env` เท่านั้น ข้อจำกัด: บัญชี Gmail ส่วนตัวส่งได้ราว 500 ฉบับ/วัน อีเมลอาจเข้า Spam ในช่วงแรก

ทางเลือก: Brevo (ฟรีมีโควตารายวัน ยืนยันอีเมลผู้ส่งในหน้า Senders) หรือ Resend (ฟรี แต่ต้องมีโดเมนของตัวเอง) ดูตัวอย่างค่าใน `.env.example`

## 3. ทาง A — Mac + Tailscale Funnel

### 3.1 ติดตั้งโปรแกรม (ครั้งเดียว)

1. ติดตั้ง Node.js 24 จาก <https://nodejs.org> แล้วตรวจ: `node -v` ต้องได้ v24 ขึ้นไป
2. ติดตั้ง Tailscale สำหรับ macOS จาก <https://tailscale.com/download> แล้วสมัคร/ล็อกอิน (แพ็กเกจ Personal ฟรี)
3. ในหน้า Tailscale admin → **DNS** เปิด **MagicDNS** และ **HTTPS Certificates**
4. ในหน้า **Access controls** อนุญาต Funnel ให้เครื่องนี้ (หน้าเว็บของ Tailscale จะมีปุ่มเพิ่ม `funnel` attribute ให้เมื่อสั่ง funnel ครั้งแรก)

### 3.2 ตั้งค่า Winwin

```bash
cd ~/Documents/ChatGPT/winwin
npm ci
cp .env.example .env
npm run secret
```

เปิด `.env` แล้วใส่ค่าในหมวด "Free-tier public launch" (เอา `#` ออก):

- `NODE_ENV=production`
- `WINWIN_ORIGIN=https://<ชื่อเครื่อง>.<tailnet>.ts.net` — ดูชื่อจริงได้จากคำสั่ง `tailscale status` หรือหน้า admin ห้ามมี `/` ท้าย
- `WINWIN_SECRET=` ค่าจาก `npm run secret` (**สำรองค่านี้ไว้ที่ปลอดภัย** หายแล้วถอดรหัสข้อมูลส่วนตัวไม่ได้)
- `WINWIN_TRUST_PROXY=1`
- `WINWIN_CONTACT_EMAIL=` อีเมลที่ผู้ใช้ติดต่อได้ และ `WINWIN_OPERATOR_NAME=` ชื่อคุณหรือชื่อกิจการ
- `WINWIN_PHONE_POLICY=deferred` และ `WINWIN_LIVE_VENUES=1`
- ค่า Gmail SMTP ชุด (a)

ตรวจค่าและทดสอบส่งอีเมล:

```bash
npm run doctor
```

```bash
npm run mail:test -- your.address@gmail.com
```

### 3.3 เปิดเซิร์ฟเวอร์และเปิดออกอินเทอร์เน็ต

เทอร์มินัลที่ 1:

```bash
npm start
```

เทอร์มินัลที่ 2 (เปิด HTTPS สาธารณะไปยังพอร์ต 3000):

```bash
tailscale funnel --bg 3000
```

เปิด `https://<ชื่อเครื่อง>.<tailnet>.ts.net` จากมือถือที่ปิด Wi-Fi เพื่อทดสอบว่าเข้าจากภายนอกได้ ปิด Funnel ได้ด้วย `tailscale funnel reset`

> Funnel ส่ง `X-Forwarded-Host`/`X-Forwarded-For` มาให้ และ Winwin จะเชื่อ header เหล่านี้เฉพาะเมื่อ `WINWIN_TRUST_PROXY=1` และคำขอมาจาก `127.0.0.1` ของเครื่องเดียวกันเท่านั้น
> ถ้าเปิดแล้วได้ `ORIGIN_DENIED` ให้ตรวจว่า `WINWIN_ORIGIN` ตรงกับชื่อ ts.net ทุกตัวอักษร

### 3.4 ไม่ให้ Mac หลับ

- System Settings → Battery/Energy → เปิด "Prevent automatic sleeping when the display is off" (ขณะเสียบไฟ)
- หรือรันคู่กับ `caffeinate -s npm start`

## 4. ทาง B — Oracle Cloud Always Free (สรุป)

1. สมัคร <https://www.oracle.com/cloud/free/> (ต้องใช้บัตรเพื่อยืนยันตัวตน) เลือก Home Region ใกล้ไทย เช่น Singapore
2. สร้าง VM แบบ **Always Free eligible** (Ampere A1 หรือ VM.Standard.E2.1.Micro) อิมเมจ Ubuntu เปิดพอร์ต 80 และ 443 ใน Security List และใน `ufw`/iptables ของเครื่อง
3. ขอชื่อโดเมนฟรีจาก <https://www.duckdns.org> ชี้ไปยัง Public IP ของ VM
4. บน VM ติดตั้ง Node.js 24 และ Caddy แล้ว clone โปรเจกต์, `npm ci`, ตั้ง `.env` เหมือนข้อ 3.2 แต่ `WINWIN_ORIGIN=https://<ชื่อ>.duckdns.org`
5. ใช้ไฟล์ตัวอย่าง `deploy/Caddyfile` (Caddy ออกใบรับรอง HTTPS ให้อัตโนมัติ) และ `deploy/winwin.service` (systemd ให้รันตลอดและรีสตาร์ตเอง)

```bash
sudo systemctl enable --now winwin caddy
```

## 5. สร้าง super admin คนแรก

1. เปิดเว็บ สมัครด้วยอีเมลของคุณ ยืนยัน OTP จากอีเมล แล้วเข้าสู่ระบบ
2. บนเครื่องเซิร์ฟเวอร์:

```bash
npm run admin:bootstrap -- your.address@gmail.com
```

3. เข้า `/admin` เพื่ออนุมัติร้านที่สมัครเข้ามา (เมนู Venues) คำสั่งนี้สร้าง super admin ได้ครั้งเดียว ทำผ่าน HTTP ไม่ได้

## 6. (ไม่บังคับ) เข้าสู่ระบบด้วย Google / Facebook — ฟรี

**Google:** <https://console.cloud.google.com> → สร้างโปรเจกต์ → OAuth consent screen (External, ใส่ลิงก์ `/privacy` และ `/terms`) → Credentials → OAuth client ID ชนิด Web application → Authorized redirect URI: `<WINWIN_ORIGIN>/api/auth/oauth/google/callback` → ใส่ `WINWIN_GOOGLE_CLIENT_ID` และ `WINWIN_GOOGLE_CLIENT_SECRET` ช่วงสถานะ Testing ใช้ได้เฉพาะ test users ที่คุณเพิ่ม

**Facebook:** <https://developers.facebook.com> → Create App (Consumer) → Facebook Login → Valid OAuth Redirect URI: `<WINWIN_ORIGIN>/api/auth/oauth/facebook/callback` → ใส่ Privacy Policy URL `<WINWIN_ORIGIN>/privacy` และ User data deletion = Data deletion instructions URL `<WINWIN_ORIGIN>/privacy#delete` → ใส่ App ID/Secret และเวอร์ชัน Graph API (เช่น `v21.0`) ใน `.env` แอปในโหมด Development ใช้ได้เฉพาะบัญชีที่มีบทบาทในแอป

รีสตาร์ต `npm start` แล้วรัน `npm run doctor` ต้องเห็น `LIVE`

## 7. สำรองข้อมูล (ฟรี)

```bash
export WINWIN_BACKUP_PASSWORD='<รหัสยาวอย่างน้อย 16 ตัว ไม่ใส่ในไฟล์>'
```

```bash
npm run backup -- backup .data ~/WinwinBackups/winwin-$(date +%Y%m%d).wwbackup
```

คัดลอกไฟล์ `.wwbackup` ไปเก็บนอกเครื่อง (เช่น Google Drive ส่วนตัว) อย่างน้อยสัปดาห์ละครั้ง และเก็บ `WINWIN_SECRET` แยกไว้ ระบบยังไม่มีการสำรองอัตโนมัติ

## 8. ข้อจำกัดที่ต้องรู้ก่อนเปิดจริง

- เซิร์ฟเวอร์ประมวลผล API พร้อมกันได้ 2 คำขอ (คำขอเกินได้ `SERVER_BUSY` ให้ลองใหม่) เหมาะกับกลุ่มทดลองขนาดเล็ก
- ถ้า SMTP ส่งไม่สำเร็จ ผู้ใช้จะยังเห็นข้อความ "ตรวจอีเมล" (ออกแบบไว้ไม่ให้เดาได้ว่าอีเมลไหนมีบัญชี) ให้ใช้ `npm run mail:test` ตรวจหลังเปลี่ยนค่า
- ไม่มีการยืนยันเบอร์โทรหรือบัตรประชาชน ผู้ใช้เห็นป้าย "รอเชื่อมต่อ SMS" แอปไม่แสดงว่ายืนยันแล้ว
- ร้านที่อนุมัติแปลว่าอนุญาตให้แสดง ไม่ใช่การยืนยันตัวตนทางกฎหมาย
- นโยบายความเป็นส่วนตัวและข้อกำหนดเป็นฉบับร่าง ควรให้ผู้รู้กฎหมาย PDPA ตรวจก่อนเปิดกว้าง
- แผนที่ใช้ภาพจาก OpenStreetMap สาธารณะ ซึ่งไม่รับประกันการใช้งานเชิงพาณิชย์ปริมาณสูง

## 9. เมื่อพร้อมจ่ายเงินในอนาคต

ใส่ค่า Twilio แล้วเปลี่ยน `WINWIN_PHONE_POLICY=required` → ใส่ Stripe Identity และ Opn เพื่อเปิดโหมดคนรับงาน → ระบบเงินต้องสร้างใหม่ทั้งหมด (รับเงิน, webhook ที่ตรวจลายเซ็น, กระทบยอด) ก่อนเปิดตลาดงานรับคิว รายละเอียดอยู่ใน README หัวข้อ "Current launch boundary"
