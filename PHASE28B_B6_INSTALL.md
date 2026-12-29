EDUFLOW AI — PHASE28B B6 (SUBSCRIPTION LIFECYCLE HARDENING)
===========================================================

MAQSAD
------
B6 obuna muddati va buyurtma muddati tugashi bilan bog'liq server-side
holatlarni yagona servis orqali muvofiqlashtiradi, demo to'lovning expired
holati tranzaksiyada saqlanishini ta'minlaydi va billing period sanalaridagi
oy/yil oxiri chekka holatlarini tuzatadi.

NIMA O'ZGARDI
-------------
- `synchronizeOrganizationSubscriptionLifecycle` umumiy billing servisiga
  qo'shildi. U faqat ko'rsatilgan tashkilotning muddati tugagan ACTIVE yoki
  GRACE_PERIOD obunasini EXPIRED, muddati tugagan PENDING buyurtmalarini
  EXPIRED holatiga o'tkazadi.
- Obuna overview, yangi buyurtma yaratish, demo to'lovni yakunlash va demo
  buyurtmani bekor qilish oldidan lifecycle holatlari sinxronlashtiriladi.
- Demo buyurtma muddati tugagan bo'lsa, transaction ichida EXPIRED holat
  yoziladi va transaction commit qilinadi; undan keyingina API 410 javobini
  qaytaradi. Avvalgi usulda transaction ichidagi exception bu update'ni
  rollback qilishi mumkin edi.
- Oylik va yillik billing davri kunni target oy oxiriga clamp qiladi.
  Masalan, 2024-02-29 da boshlangan yillik obuna 2025-02-28 da tugaydi;
  2026-01-31 oylik davri 2026-02-28 da tugaydi.
- Demo va Click/Payme billing yakunlash bir xil `addSubscriptionBillingPeriod`
  funksiyasidan foydalanadi.

YANGI TESTLAR
-------------
`backend/tests/subscription-lifecycle.service.test.ts` ichida 6 ta test:
- Yanvar 31 -> fevral oxiri (oddiy yil).
- Yanvar 31 -> 29-fevral (kabisa yili).
- 29-fevraldagi yillik boshlanish -> keyingi yil 28-fevral.
- Yillik davrda oddiy sana va vaqtni saqlash.
- Lifecycle update query'lari faqat kerakli organization/status/deadline
  yozuvlariga qo'llanishini tekshirish.
- Noto'g'ri boshlanish sanasini rad etish.

O'RNATISH
---------
1. Loyiha papkasi va PostgreSQL bazasining backupini oling.
2. Backend va frontend serverlarini Ctrl+C bilan to'xtating.
3. ZIP ichidagi `EduFlow_AI_Phase28B_B6` papkasi tarkibini
   `D:\EduFlow_AI_Phase8_Finance` ichiga ko'chiring va source fayllarini
   almashtiring.
4. `backend/.env` faylini almashtirmang yoki o'chirmang.
5. `node_modules`, `dist`, `.git`, log va backup fayllarini ko'chirmang.

BACKEND TEKSHIRUVI
------------------
PowerShell:

  cd D:\EduFlow_AI_Phase8_Finance\backend
  npm run test:payments:typecheck
  npm run test:payments:lifecycle
  npm run test:payments
  npm run typecheck
  npm run build

KUTILADIGAN NATIJA
------------------
- B6 lifecycle testlari: 6 ta, 0 fail.
- Umumiy payment/lifecycle testlari: 35 ta, 0 fail.
- Test typecheck, backend typecheck va build: xatosiz.

FRONTEND
--------
Frontend kodiga B6 da o'zgartirish kiritilmadi. Istasangiz loyiha ildizida:

  cd D:\EduFlow_AI_Phase8_Finance
  npm run build

BAZA VA .ENV
------------
- Prisma schema o'zgarmadi.
- Migration, `db push`, `db reset` yoki `prisma generate` talab qilinmaydi.
- `.env` o'zgarmaydi; merchant ma'lumotlari talab qilinmaydi.
- Click/Payme sandbox yoki production so'rovi yuborilmaydi.
- B6 real to'lov emas; amaldagi API va billing servisining lifecycle
  xatti-harakatlarini mustahkamlaydi.

CHEGARALAR
----------
- Obuna uchun auto-renew hozir ham o'chirilgan (`autoRenew: false`); B6
  avtomatik pul yechish yoki yangilashni yoqmaydi.
- B5B rasmiy Click/Payme sandbox sinovi merchant credentials va ommaviy
  HTTPS callback domeni tayyor bo'lmaguncha alohida kutiladi.
- Mock provider faqat testlar ichida qoladi.

Muammo bo'lsa, maxfiy qiymatlarni olib tashlab terminal natijasini yuboring.
