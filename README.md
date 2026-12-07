# สิทธิในชีวิตจริง

ถ้าเดือดร้อนจากการทำงานของหน่วยงานรัฐ สงสัยว่าถูกเลือกปฏิบัติ หรือเจอปัญหาเรื่องค่าแรงและการซื้อของ เริ่มจากเลือกเรื่องที่เจอ แล้วเปิดเว็บไซต์ของหน่วยงานที่รับผิดชอบได้โดยตรง หน้ารวมนี้อ่านได้บนมือถือโดยไม่ต้องสมัครบัญชีหรือเล่าเรื่องส่วนตัว [เปิดเว็บไซต์](https://law.nonarkara.org/)

ท้ายหน้ามีแบบฝึกสั้น ๆ ให้ลองหาต้นฉบับ เมื่อเพื่อนส่งภาพประกาศที่ตัดชื่อหน่วยงานและวันที่ออกไป

## สำหรับคนที่มาช่วยตรวจ

The public directory and the lesson reader have separate release paths. The directory in `site/` works without JavaScript. The standalone reader supports Thai scenarios, choices, changed facts, help and text editions. Its bundled practice content is fictional. Substantive Thai lessons enter the public reader after their sources, content and illustrations have been reviewed.

With Node.js 22 or later, run these commands from the repository root.

```sh
npm ci
npm test
node deploy/export.mjs
npm start
```

See the [engine guide](docs/ENGINE.md) for the local address, private content adapter and withdrawal drill. The [Astra implementation plan](docs/PUBLIC-REPO-PLAN.md) defines what a fresh clone should prove. The [release guide](docs/RELEASE.md) covers the live host, editorial boundary, observation schedule and rollback.

To report a broken link, include the public page and the name of the agency. GitHub issues are public. Please keep personal details, case documents, ID numbers, financial records and screenshots containing names out of reports.

The [release verification record](docs/VERIFICATION.md) links to hosted test runs, records which agency requests needed a second check, and includes a reproducible phone and keyboard walkthrough.
