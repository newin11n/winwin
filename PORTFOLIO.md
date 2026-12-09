# Winwin — Portfolio case study

**Newin Matroeng** · Computer Engineering & AI, University of the Thai Chamber of Commerce (UTCC)
Built Oct–Dec 2026 with AI coding assistants (OpenAI Codex, Claude Code) · Source: <https://github.com/newin11n/winwin>

[ภาษาไทย](#ภาษาไทย) · [English](#english)

<p>
<img src="outputs/populated-app.jpg" alt="Customer app (Thai, mobile)" width="260">
<img src="outputs/admin-super.jpg" alt="Super-admin back office" width="520">
</p>

---

## ภาษาไทย

### สรุปใน 30 วินาที
Winwin เป็นเว็บแอปจองคิวและจองโต๊ะร้านอาหาร ใช้บนมือถือได้ 3 ภาษา (ไทย/อังกฤษ/จีน) มีระบบหลังบ้านสำหรับแอดมิน 2 ระดับ และ**คู่มือปฏิบัติงาน (SOP) 21 หัวข้อ** ที่ควบคุมเวอร์ชันและรอบทบทวน
จุดที่ผมให้ความสำคัญที่สุดคือ **ความถูกต้องและตรวจสอบย้อนหลังได้ของข้อมูลและเอกสาร**: ทุกการแก้ไขสำคัญมีประวัติ เอกสารที่ออกแล้วแก้ทับไม่ได้ ต้องออกฉบับใหม่พร้อมเหตุผล และเอกสารประกอบระบุตรงๆ ว่าอะไรใช้งานได้จริง อะไรยังไม่เปิด

### ทำไมเกี่ยวกับงาน Document Control

| หลักการ Document Control | สิ่งที่มีใน Winwin |
| --- | --- |
| ควบคุมเวอร์ชันและผู้อนุมัติ | SOP ระบุเลขฉบับ วันมีผล ผู้แก้ ผู้อนุมัติ และรอบทบทวน ([SOP ข้อ 17](docs/WINWIN-SOP.md)) |
| ห้ามแก้เอกสารที่ออกแล้ว ออก revision ใหม่พร้อมเหตุผล | ใบสรุปรายงานถูก "แช่แข็ง" เป็นสแนปช็อต ฐานข้อมูลบล็อกการแก้/ลบ การแก้ต้องออก revision ใหม่พร้อมเหตุผลอย่างน้อย 10 ตัวอักษร และมีค่า SHA-256 ระบุเนื้อหา |
| Audit trail | บันทึกการกระทำของเจ้าหน้าที่และผู้ใช้ (ไม่เก็บรหัสผ่าน/OTP) ประวัติการคัดแยกเคสพร้อมเหตุผล |
| อนุมัติก่อนเผยแพร่ | ร้านค้าต้องผ่าน super admin ก่อนแสดงต่อสาธารณะ แก้ข้อมูลหลักแล้วกลับไปรออนุมัติใหม่ |
| แบบฟอร์มมาตรฐานและเกณฑ์ตรวจรับ | SOP ข้อ 16 มีแบบรับ-ส่งเวร แบบผลข้อพิพาท แบบเหตุฉุกเฉิน แบบสำรอง/กู้คืน และรายการตรวจก่อนเปิดจริง |
| เก็บรักษาและกู้คืนเอกสาร | สำรองข้อมูลแบบเข้ารหัส กู้คืนลงโฟลเดอร์ใหม่เท่านั้น มีการซ้อมกู้คืนแบบอัตโนมัติ |
| ข้อมูลส่วนบุคคล (PDPA) | ผู้ใช้ลบบัญชีเองได้ ข้อมูลที่ผู้อื่นต้องใช้อ้างอิงคงไว้แบบไม่ระบุตัวตน มีหน้านโยบายความเป็นส่วนตัว |

### บทบาทของผม
- กำหนดความต้องการ ขอบเขต และลำดับความสำคัญของฟีเจอร์ แล้วสั่งงานผู้ช่วย AI เขียนโค้ด
- ตรวจรับผลงาน รันชุดทดสอบอัตโนมัติ (152 test) และตัดสินใจเรื่องขอบเขตที่ปลอดภัย เช่น ปิดระบบเงินและตลาดงานไว้จนกว่าจะมีการยืนยันตัวตนจริง
- จัดทำและทบทวนเอกสาร: README, SOP, คู่มือ deploy, นโยบายความเป็นส่วนตัว

**ใช้ AI อย่างไร (บอกตามจริง):** โค้ดส่วนใหญ่เขียนโดยผู้ช่วย AI ภายใต้คำสั่งและการตรวจของผม ผมไม่ได้อ้างว่าเขียนทุกบรรทัดเอง ทักษะที่โปรเจกต์นี้แสดงคือการกำหนดความต้องการ การตรวจสอบความถูกต้อง และการทำเอกสารให้ตรงกับระบบจริง

### สถานะตามจริง
ใช้งานได้: บัญชี + OTP ทางอีเมล, จองโต๊ะร้าน, แชท, ซัพพอร์ต, หลังบ้านแอดมิน, ลบบัญชี, ข้อมูลตัวอย่างสำหรับเดโม
ยังไม่เปิด: SMS, ตรวจบัตรประชาชน, ตรวจบัญชีธนาคาร (ต้องใช้บริการเสียเงิน) และไม่มีระบบรับ-จ่ายเงิน รายละเอียดอยู่ใน [README](README.md#free-tier-launch-december-2026)

---

## English

### 30-second summary
Winwin is a mobile-first queue and restaurant-reservation web app in Thai, English and Chinese, with a two-level admin back office and a **21-section operating SOP** under version and review control.
The focus is **accurate, traceable records and documents**: important changes are logged, issued statements cannot be overwritten (a new revision with a reason is required), and the documentation states plainly what works and what is not enabled.

### Relevance to Document Control

| Document Control principle | Where it appears in Winwin |
| --- | --- |
| Version and approval control | SOP lists revision number, effective date, editor, approver and review cycle ([SOP §17](docs/WINWIN-SOP.md)) |
| Issued documents are never edited; revise with a reason | Statements are frozen snapshots protected by database no-update/no-delete triggers; changes need a new revision with a ≥10-character reason; SHA-256 identifies content |
| Audit trail | Staff/user action log (no passwords or codes), case-triage history with reasons |
| Approval before publication | Venues are published only after super-admin review; core edits return them to review |
| Standard forms and acceptance criteria | SOP §16: shift handover, dispute outcome, incident, backup/restore forms and a go-live checklist |
| Retention and recovery | Encrypted backups, restore only into a new folder, automated restore drill |
| Personal data (Thai PDPA) | Self-service account deletion with anonymized records, privacy policy |

### My role
- Defined requirements, scope and priorities, and directed AI coding assistants to implement them
- Reviewed results, ran the automated test suite (152 tests) and made scope/safety calls, e.g. keeping payments and the job marketplace closed until real identity checks exist
- Wrote and reviewed the documentation: README, SOP, deployment guide, privacy policy

**How AI was used (honestly):** most code was written by AI assistants under my direction and review. I do not claim to have hand-written every line. What this project demonstrates is requirements definition, verification, and keeping documentation accurate to the real system.

### Honest status
Working: accounts + email OTP, venue reservations, chat, support, admin back office, account deletion, a populated demo.
Not enabled: SMS, ID and bank verification (paid services); no payment processing. Details in the [README](README.md#free-tier-launch-december-2026).

### Try it locally
```bash
git clone https://github.com/newin11n/winwin.git && cd winwin
npm ci && npm start
```
Open <http://127.0.0.1:3000/demo> (simulated data, nothing leaves your computer). Requires Node.js 24+.
