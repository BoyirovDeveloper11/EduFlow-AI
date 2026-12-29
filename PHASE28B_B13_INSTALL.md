# EduFlow AI — B13 o'rnatish qo'llanmasi

Loyiha papkasi: `D:\EduFlow_AI_Phase8_Finance`

## 1. O'rnatishdan oldingi zaxira

1. Backend va frontend dev serverlarini `Ctrl+C` bilan to'xtating. Docker Desktop va `eduflow-postgres` ishlashda davom etsin.
2. PostgreSQL'dan yangi to'liq backup oling:

```powershell
$BackupName = "eduflow_before_b13_audit_2026-12-26.dump"
New-Item -ItemType Directory -Path "D:\EduFlow_Backups" -Force | Out-Null
docker exec eduflow-postgres pg_dump -U eduflow -d eduflow -Fc -f "/tmp/$BackupName"
if ($LASTEXITCODE -ne 0) { throw "PostgreSQL backup yaratilmadi." }
docker cp "eduflow-postgres:/tmp/$BackupName" "D:\EduFlow_Backups\$BackupName"
if ($LASTEXITCODE -ne 0) { throw "Backup kompyuterga nusxalanmadi." }
docker exec eduflow-postgres pg_restore --list "/tmp/$BackupName" | Select-Object -First 15
Get-Item "D:\EduFlow_Backups\$BackupName" | Select-Object FullName, Length
```

3. Backup fayli noldan katta va `pg_restore --list` arxiv sarlavhasini ko'rsatishini tasdiqlang.
4. Joriy loyiha papkasining alohida nusxasini ham saqlash tavsiya etiladi.

## 2. ZIP'ni chiqarish va kodlarni nusxalash

1. ZIP'ni masalan `D:\EduFlow_B13_Extracted` papkasiga chiqaring.
2. Ichida `EduFlow_AI_Phase28B_B13_Audit_Logs` papkasi borligini tekshiring.
3. PowerShell:

```powershell
$Package = "D:\EduFlow_B13_Extracted\EduFlow_AI_Phase28B_B13_Audit_Logs"
$Project = "D:\EduFlow_AI_Phase8_Finance"

if (!(Test-Path "$Package\backend\prisma\migrations\20261226020000_phase28b_b13_audit_logs\migration.sql")) {
    throw "B13 migratsiya fayli topilmadi. Nusxalash to'xtatildi."
}
if (!(Test-Path "$Project\backend\.env")) {
    throw "Mavjud backend .env topilmadi. Nusxalash to'xtatildi."
}

robocopy "$Package" "$Project" /E /XD node_modules dist .git coverage .next .turbo /XF .env .env.local .env.production *.log /R:1 /W:1
if ($LASTEXITCODE -ge 8) { throw "Nusxalash xatosi. Robocopy natijasini tekshiring." }
```

`backend\.env`, `node_modules`, `dist`, PostgreSQL ma'lumotlari va backup fayllari almashtirilmaydi.

## 3. Migratsiyani tekshirish va qo'llash

Backend papkasida:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npx prisma migrate status
```

Kutiladigan holat: B10/B11 va mavjud B12 bazaviy migratsiyalari mos bo'ladi; faqat `20261226020000_phase28b_b13_audit_logs` pending ko'rinadi.

Agar oldingi migratsiya pending, failed yoki drift holatida ko'rinsa, `db:deploy` bajarmang; to'liq natijani yuboring.

Kutilgan status to'g'ri bo'lsa:

```powershell
npm run db:deploy
npm run db:generate
npx prisma migrate status
```

Kutiladigan yakuniy holat: `Database schema is up to date!`.

## 4. Backend testlari

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:audit
npm run test:saas
npm run typecheck
npm run build
```

`test:saas` ichida quyidagilar ishlaydi:
- payment/lifecycle: 52
- Platform Admin: 4
- Billing Manager: 3
- RBAC: 10
- Audit security: 9

Jami kutiladigan natija: **78 test, 0 fail**.

## 5. Frontend build va serverlar

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

Keyin odatdagi tartibda backend va frontend `npm run dev` bilan ishga tushiriladi. Backend: `http://localhost:4000`; frontend: `http://localhost:8443`.

## 6. Amaliy tekshiruv

1. OWNER hisobida `Faoliyat tarixi` ochilsin; turli modullar bo'yicha audit yozuvlari va filial filtri ko'rinsin.
2. Bir o'quvchi yoki guruhni tahrirlang; tegishli audit yozuvi paydo bo'lishini tekshiring.
3. ADMIN/MANAGER faqat o'z sessiyasidagi filial yozuvlarini ko'rishini tekshiring.
4. ACCOUNTANT faqat moliyaviy hodisalarni ko'rishini tekshiring.
5. BILLING_MANAGER faqat subscription/billing hodisalarini ko'rishini tekshiring.
6. TEACHER uchun `Faoliyat tarixi` menyusi ko'rinmasligi va `/api/audit-logs` 403 qaytarishini tekshiring.
7. Filtrlar, sahifalash va CSV eksportni sinang.
8. CSV eksportida `=`, `+`, `-`, `@` bilan boshlanuvchi qiymatlar formula sifatida bajarilmasligini tekshiring.

## 7. Xavfsizlik va o'zgarmaydigan qismlar

- Audit API har doim autentifikatsiyadagi `organizationId` bilan cheklanadi.
- ACCOUNTANT va BILLING_MANAGER uchun action/entity filtri server query darajasida qo'llanadi.
- Audit sahifasida yozuvlarni tahrirlash yoki o'chirish imkoniyati yo'q.
- Yangi migration eski AuditLog yozuvlarini o'chirmaydi; eski yozuvlarda yangi `branchId`, `actorRole`, `ipAddress`, `userAgent` ustunlari `NULL` bo'lib qoladi.
- Audit middleware request body qiymatlarini loglamaydi; faqat cheklangan maydon nomlarini saqlaydi. Maxfiy kalitga o'xshash metadata kalitlari API/CSV javobida olib tashlanadi.
- `.env` ga tegmang. Click/Payme merchant sozlamalarini kiritish talab qilinmaydi.
- `prisma db push`, `prisma migrate reset`, `db reset` yoki `docker compose down -v` ishlatmang.

Agar istalgan buyruq xato bersa, keyingi buyruqlarni bajarmang; maxfiy qiymatlarsiz to'liq xatoni yuboring.
