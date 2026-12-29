# EduFlow AI — Phase28B B13: Audit Logs & Activity Monitoring

## Maqsad
Tashkilot ichidagi muhim amallar va xavfsizlik hodisalarini kuzatish, filial/rol kontekstini biriktirish, hamda har bir rolga faqat o'z vakolatidagi audit yozuvlarini ko'rsatish.

## Backend
- Mavjud `AuditLog` modeli kengaytirildi; yangi parallel audit jadvali yaratilmadi.
- Audit yozuvlariga `branchId`, `actorRole`, `ipAddress`, `userAgent` qo'shildi.
- Filial bog'lanishi `ON DELETE SET NULL`; eski audit yozuvlari saqlanadi va yangi nullable ustunlar tarixiy yozuvlarni buzmaydi.
- `organizationId + branchId + createdAt` va `organizationId + action + createdAt` indekslari qo'shildi.
- `auditAccessScope()` orqali OWNER, ADMIN, MANAGER, ACCOUNTANT va BILLING_MANAGER uchun alohida ko'rish doirasi belgilandi. TEACHER audit sahifasiga ruxsat olmaydi.
- `GET /api/audit-logs` paginated list va qidiruv/amal/modul/filial/sana filtrlari bilan qo'shildi.
- `GET /api/audit-logs/export` CSV eksportini qo'shdi; eksport 5,000 yozuv bilan cheklangan.
- Har bir so'rov `req.auth.organizationId` bilan cheklanadi; foydalanuvchi yuborgan tashkilot ID'si ishlatilmaydi.
- ACCOUNTANT uchun moliyaviy hodisalar, BILLING_MANAGER uchun obuna/billing hodisalari DB query darajasida filtrlanadi.
- Login, logout, muvaffaqiyatsiz login va ruxsat rad etilishi auditlanadi (bog'langan tashkilot/xodim aniqlangan holatlarda).
- Avval audit yozilmagan tanlangan CRM, payment, calendar, integration, automation va AI-agent sozlamalaridagi muvaffaqiyatli o'zgarishlar markaziy middleware orqali yoziladi.
- Audit metadata maxfiy kalitlarga o'xshash maydonlardan tozalanadi va hajmi cheklanadi. Markaziy mutation yozuvi request body qiymatlarini saqlamaydi; faqat xavfsiz maydon nomlarini yozadi.
- CSV formula injection xavfsizligi qo'shildi.

## Frontend
- `Faoliyat tarixi` sahifasi qo'shildi.
- Qidiruv, amal turi, modul, sana va OWNER uchun filial filtrlari mavjud.
- Jadvalda sana/vaqt, amal, obyekt, xodim, filial, IP/user-agent va metadata tafsilotlari ko'rsatiladi.
- Sahifalash, yangilash va CSV eksport mavjud.
- Menyu va sahifa ruxsatlari rolga moslashtirildi.
- Inglizcha va ruscha tarjimalar qo'shildi.

## Rol bo'yicha ko'rish
- OWNER: o'z tashkilotining barcha audit yozuvlari.
- ADMIN va MANAGER: faqat sessiyadagi biriktirilgan filial yozuvlari.
- ACCOUNTANT: biriktirilgan filialdagi moliyaviy hodisalar.
- BILLING_MANAGER: faqat o'z tashkilotining subscription/billing hodisalari.
- TEACHER: audit sahifasiga ruxsat yo'q.
- PLATFORM_ADMIN: alohida global allowlist; tashkilot audit API'siga avtomatik qo'shilmaydi.

## Database
Yangi migration: `20261226020000_phase28b_b13_audit_logs`.
- `AuditLog` ga to'rtta nullable ustun qo'shadi.
- Ikkita qidiruv indeksi va `Branch` foreign key qo'shadi.
- Mavjud audit yozuvlari o'chirilmaydi yoki qayta yozilmaydi.
- Prisma schema/migration talab etiladi; `db push` ishlatilmaydi.

## Testlar va tekshiruv
- Yangi `tests/audit-security.test.ts`: 9 ta test.
- `npm run test:audit` qo'shildi.
- `npm run test:saas` tarkibiga audit testlari qo'shildi; kutiladigan jami: 78 test (52 payment/lifecycle + 4 platform admin + 3 billing manager + 10 RBAC + 9 audit).
- Paket tayyorlash muhitida 120 TS/TSX faylning sintaksis transpile tekshiruvi xatosiz o'tdi.
- Audit helper testlari mustaqil runtime tekshiruvda 9/9 o'tdi.
- To'liq Prisma migrate, backend typecheck/build, frontend build va real PostgreSQL/API ssenariylari foydalanuvchining Windows muhitida bajarilishi kerak.

## O'zgarmagan qismlar
- `.env`, maxfiy kalitlar va merchant credentiallar o'zgartirilmagan.
- Click/Payme callback yoki DEMO payment logikasi o'zgartirilmagan.
- Obuna, pricing va oylik quota logikasi o'zgartirilmagan.
- Instagram integratsiyasi qayta qo'shilmagan.
- Hech qanday mavjud biznes yozuvi o'chirilmagan.
