EDUFLOW AI — PHASE28B B7
SUBSCRIPTION AUTOMATION & RENEWAL MANAGEMENT
============================================

MAQSAD
------
B7 backendda obuna va kutilayotgan buyurtmalar muddatini avtomatik nazorat
qiladi, OWNER sahifasida muddati tugayotgan obuna haqida ogohlantiradi,
obuna muddati tugaganda Starter limitlarini qo'llashni mustahkamlaydi va
oldingi tarifni qayta tanlash hamda to'lov tarixini ko'rishni yaxshilaydi.

O'RNATISH
---------
1. Mavjud loyiha papkasi va PostgreSQL bazasining backupini oling.
2. Backend va frontend serverlarini Ctrl+C bilan to'xtating.
3. ZIP ichidagi `EduFlow_AI_Phase28B_B7` papkasi tarkibini
   `D:\EduFlow_AI_Phase8_Finance` ichiga ko'chiring va mavjud source fayllarini
   almashtiring.
4. `backend\.env` faylini almashtirmang yoki o'chirmang.
5. `node_modules`, `dist`, `.git`, log va backup fayllarini almashtirmang.

BACKEND TEKSHIRUVI
------------------
PowerShell:

  cd D:\EduFlow_AI_Phase8_Finance\backend
  npm run test:payments:typecheck
  npm run test:payments:automation
  npm run test:payments
  npm run typecheck
  npm run build

KUTILADIGAN NATIJA
------------------
- B7 lifecycle automation testlari: 4 ta, 0 fail.
- Umumiy payment/lifecycle testlari: 39 ta, 0 fail.
- Test typecheck, backend typecheck va build: xatosiz.

FRONTEND
--------
Loyiha ildizida:

  cd D:\EduFlow_AI_Phase8_Finance
  npm run build

YANGI XATTI-HARAKATLAR
---------------------
- Backend ishga tushganda lifecycle sweep bir marta ishlaydi, so'ng har
  60 soniyada tekshiradi.
- Muddati o'tgan ACTIVE/GRACE_PERIOD obunalar EXPIRED holatiga, muddati
  o'tgan PENDING buyurtmalar EXPIRED holatiga o'tkaziladi.
- PostgreSQL advisory lock bir nechta API nusxasida takroriy global sweepni
  cheklaydi.
- Obuna muddati tugashiga 7 kun yoki undan kam qolsa OWNER sahifasida
  eslatma ko'rsatiladi; 24 soat ichida rangliroq ogohlantirish ko'rsatiladi.
- Muddati tugagach Starter limitlari qo'llanadi. Mavjud ma'lumotlar
  o'chirilmaydi. Limitdan oshgan eski yozuvlar saqlanadi, ammo B2A qoidalari
  bo'yicha yangi yaratish/qayta faollashtirish cheklanadi.
- Oxirgi muvaffaqiyatli to'langan tarif va davrni bir tugma bilan qayta
  tanlash mumkin. Tugma o'zi buyurtma yaratmaydi va to'lov qilmaydi.
- To'lovlar tarixi eng so'nggi 50 ta buyurtmani ko'rsatadi; jami ko'rsatkichlar
  ham faqat shu 50 ta buyurtma doirasida hisoblanadi.

MUHIM CHEGARALAR
----------------
- Eslatmalar faqat OWNER obuna sahifasidagi in-app bildirishnomalardir.
  Email, SMS, Telegram push yoki boshqa tashqi xabar yuborilmaydi.
- Auto-renew va avtomatik kartadan pul yechish o'chiq qoladi.
- Click/Payme merchant ma'lumotlari va `.env` o'zgartirilmaydi.
- Prisma schema o'zgarmagan: `db push`, `db reset`, migration yoki
  `prisma generate` talab qilinmaydi.
- Haqiqiy to'lov yoki provider serveriga so'rov yuborilmaydi.

Muammo bo'lsa, maxfiy kalitlar va shaxsiy ma'lumotlarni olib tashlab,
terminaldagi to'liq xato matnini yuboring.
