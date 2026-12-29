# EduFlow AI — Phase28B B10 (Monthly Rollover Quotas for All Paid Plans)

## Muhim: B10 ning aynan shu yangilangan ZIP versiyasidan foydalaning

B10 ning oldingi `No_Monthly_Quotas` varianti noto‘g‘ri edi. Ushbu tuzatilgan versiyada oylik yangi o‘quvchi va guruh kvotalari **Hobby, Starter, Professional va Business** tariflarining barchasiga qaytarildi.

## 1. Kvota qoidalari

Har bir faol pullik obuna uchun:

- Oylik tarifda har bir yangi billing davri boshlanganda tarifda ko‘rsatilgan to‘liq kvota beriladi.
- Yillik tarifda ham xuddi shu miqdor **har oy** beriladi: yillik oldindan to‘lov 12 oylik davrni qoplaydi, oylik kvotani kamaytirmaydi.
- Ishlatilmagan student/group kvotasi keyingi oylarga yig‘iladi. Balans oylik sanada nolga tushirilmaydi.
- Billing davri obuna boshlangan sana-vaqtga bog‘langan. Qisqa oylarda kun oyning oxirgi kuniga moslanadi va keyingi oylarda boshlang‘ich kun saqlanadi.
- Kvota grantlari bir davr uchun faqat bir marta yoziladi. Backend worker kech ishlasa, o‘tib ketgan, lekin obuna ichida bo‘lgan davr grantlarini ketma-ket qo‘shadi.
- Yillik obuna uchun jami 12 ta oylik grant beriladi; 13-grant berilmaydi.
- Yangi o‘quvchi kvotasi tugasa, yangi o‘quvchi yaratish va lidni o‘quvchiga aylantirish vaqtincha bloklanadi. Mavjud o‘quvchini tahrirlash, ko‘rish yoki mavjud yozuvni boshqarish uchun kvota sarflanmaydi.
- Yangi guruh kvotasi guruh yaratishda sarflanadi. Guruhlar uchun faol guruh sig‘imi limiti ham alohida amal qiladi.
- Kvota tugashi mavjud ma’lumotlarni o‘chirmaydi. Yangi kvota kelganda yoki qoldiq yetarli bo‘lganda yaratish davom etadi.

### Oylik kvotalar

| Tarif | Yangi o‘quvchi / oy | Yangi guruh / oy |
|---|---:|---:|
| Hobby | 100 | 10 |
| Starter | 500 | 50 |
| Professional | 2 000 | 250 |
| Business | 50 000 | 10 000 |
| Free | 0 pullik kvota | 0 pullik kvota |

**Oylik va yillik obuna uchun yuqoridagi miqdorlar bir xil.** Masalan, Hobby yillik obunasida har oy 100 ta yangi o‘quvchi va 10 ta yangi guruh kvotasi beriladi. 12 oy davomida jami 1 200 student va 120 group krediti beriladi. Ishlatilmagan qoldiq keyingi oyga qo‘shiladi.

## 2. Faol resurs sig‘imi

Oylik creation quota bilan bir vaqtda faol turishi mumkin bo‘lgan sig‘im boshqa-boshqa tushunchalar:

| Tarif | Filiallar | Faol o‘quvchilar limiti | Xodimlar | Kurslar | Faol guruhlar limiti |
|---|---:|---:|---:|---:|---:|
| Free | 1 | 50 | 2 | 5 | 5 |
| Hobby | 1 | Oylik yig‘iluvchi kvota bilan boshqariladi | 2 | 5 | 10 |
| Starter | 1 | Oylik yig‘iluvchi kvota bilan boshqariladi | 5 | 20 | 50 |
| Professional | 5 | Oylik yig‘iluvchi kvota bilan boshqariladi | 20 | 100 | 250 |
| Business | 50 | Oylik yig‘iluvchi kvota bilan boshqariladi | 500 | 2 000 | 10 000 |

- Pullik tariflarda alohida concurrent active-student cap yo‘q. Yangi o‘quvchi yaratish faqat yig‘ilgan student kvota balansidan foydalanadi. Shu sabab oldingi oylardagi o‘quvchilar saqlanib qolgan holda, yangi oylarning kvotalari bilan keyingi o‘quvchilar ham qo‘shilishi mumkin.
- Free rejada 50 ta faol/pauzadagi, arxivlanmagan o‘quvchi sig‘imi saqlanadi.
- Xodimlar, kurslar va filiallar bir vaqtdagi faol sig‘im limitlari bilan boshqariladi; ular uchun oylik sarflanadigan kvota yo‘q.
- Guruhlar uchun oylik yangi-guruh kvotasi va faol guruhlar sig‘imi ikkalasi ham amal qiladi. Yangi guruh yaratish uchun kvota ham, faol sig‘im ham bo‘lishi kerak.
- Xodimlar limitiga OWNER kirmaydi. Faol ADMIN, MANAGER, TEACHER, ACCOUNTANT a’zolari sanaladi.
- Mavjud ma’lumotlar limitdan oshgan taqdirda ham o‘chirilmaydi; limit faqat keyingi yaratish/faollashtirishga ta’sir qiladi.

## 3. Narxlar

| Tarif | Oyiga | Yillik (20% chegirma) |
|---|---:|---:|
| Hobby | 79 200 so‘m | 760 320 so‘m |
| Starter | 239 200 so‘m | 2 296 320 so‘m |
| Professional | 399 200 so‘m | 3 832 320 so‘m |
| Business | 1 192 000 so‘m | 11 443 200 so‘m |

- Birinchi muvaffaqiyatli oylik xarid uchun 10% chegirma qoidasi saqlanadi.
- Yillik xarid uchun 20% chegirma qo‘llanadi.
- Yillik kvota har oy bir xil to‘liq miqdorda beriladi; yillik narx chegirmasi kvota sonini kamaytirmaydi.

## 4. Backup (majburiy)

Docker Desktop ishlayotganini tekshiring. PowerShell:

```powershell
New-Item -ItemType Directory -Force D:\EduFlow_Backups | Out-Null
docker exec eduflow-postgres pg_dump -U eduflow -d eduflow -F c -f /tmp/eduflow_phase28b_b10_monthly_quotas.dump
docker cp eduflow-postgres:/tmp/eduflow_phase28b_b10_monthly_quotas.dump D:\EduFlow_Backups\eduflow_phase28b_b10_monthly_quotas.dump
Get-Item D:\EduFlow_Backups\eduflow_phase28b_b10_monthly_quotas.dump
```

Backup fayli mavjudligini tekshiring. Backup xato bersa, keyingi bosqichga o‘tmang.

## 5. Fayllarni joylashtirish

1. Backend va frontend terminallarida `Ctrl + C` bosing. PostgreSQL Docker konteynerini to‘xtatmang.
2. ZIP ichidagi `EduFlow_AI_Phase28B_B10` papkasi tarkibini `D:\EduFlow_AI_Phase8_Finance` ichiga ko‘chiring.
3. Fayllarni almashtirish so‘ralsa, loyiha fayllarini almashtiring.
4. `backend\.env` faylini almashtirmang. `DATABASE_URL`, Telegram va boshqa maxfiy sozlamalar saqlansin.

## 6. Prisma migratsiyasi

Backend papkasida:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run db:deploy
npm run db:generate
```

Ushbu tuzatilgan B10 migratsiya tarixi uch qismdan iborat:

- `20261222010000_phase28b_b10_plan_quotas` — Hobby/Free plan enum va dastlabki kvota ustunlari/jadvalini qo‘shgan tarixiy migratsiya.
- `20261222020000_phase28b_b10_remove_monthly_creation_quotas` — avvalgi noto‘g‘ri B10 variantidagi kvota ustunlari/jadvalini olib tashlagan tarixiy migratsiya.
- `20261222030000_phase28b_b10_restore_monthly_quotas` — joriy tuzatilgan versiyada kvota balans ustunlari va grant ledgerini xavfsiz qayta tiklaydi (`IF NOT EXISTS`).

Agar oldingi `No_Monthly_Quotas` versiyasi o‘rnatilgan bo‘lsa, uchinchi migratsiya balans ustunlari/jadvalini qayta yaratadi. Faol obunaning `startsAt` sanasidan o‘tgan billing davrlari backend tomonidan idempotent tarzda hisoblanadi. Bu avvalgi kvota davrlarini tiklab hisoblash imkonini beradi.

Migratsiyalar ta’lim markazining Student, StudyGroup, Membership, Course, Branch, Organization, Payment yoki Subscription yozuvlarini o‘chirmaydi. `SubscriptionQuotaGrant` faqat kvota berilgan davrlar tarixini saqlaydi.

**`npm run db:push`, `npm run db:reset`, Docker volume o‘chirish yoki bazani qayta yaratish ishlatmang.** `db:deploy` yoki `db:generate` xato bersa, to‘liq xato matnini yuboring; boshqa migration/reset buyrug‘ini sinamang.

## 7. Backend testlari va build

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run test:payments:typecheck
npm run test:payments:quota
npm run test:payments:capacity
npm run test:payments
npm run test:platform-admin
npm run typecheck
npm run build
```

Kutiladigan natijalar:

- Quota service testlari: 9 ta PASS.
- Capacity testlari: 4 ta PASS.
- Umumiy payment/lifecycle/quota/capacity suite: 52 ta PASS.
- Platform Admin: 4 ta PASS.
- Backend typecheck va build: xatosiz.

## 8. Frontend build

Alohida PowerShell terminalida:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
```

Vite `__dirname`, JSON import attribute yoki katta bundle haqida ogohlantirish ko‘rsatishi mumkin. `✓ built` chiqsa, bu ogohlantirishlar build xatosi emas.

## 9. Ishga tushirish

Backend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run dev
```

Frontend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run dev
```

Frontend: `http://localhost:8443`
Backend: `http://localhost:4000`

## 10. Brauzerda tekshirish

1. Landing page → Tariflar: barcha to‘rt pullik tarif uchun faol sig‘imlar va oylik student/group kvotalari ko‘rsatilishini tekshiring.
2. OWNER → Obuna va tariflar: joriy student/group qoldig‘i, tarifning har oylik kvotasi va keyingi grant sanasini tekshiring.
3. Yillik Hobby obunasida oy boshidagi va keyingi oy yubileyidagi grantlar bir xil — 100 student va 10 group ekanini tekshiring.
4. Yillik Starter, Professional va Business ham o‘z jadvalidagi to‘liq oylik kvotani olishiga e’tibor bering.
5. Ishlatilmagan kvota keyingi oy balansiga qo‘shilishini tekshiring.
6. Paid student concurrent-cap yo‘qligini, lekin student creation quota mavjudligini tekshiring.
7. Guruh yaratishda monthly quota bilan birga faol group capacity ham tekshirilishini tekshiring.
8. Mavjud student/group/staff/course/branch va payment yozuvlari saqlanganini tekshiring.

Haqiqiy Click/Payme sozlamalari o‘zgarmaydi. Rasmiy sandbox bosqichi B5B uchun provider test ma’lumotlari va ommaviy HTTPS callback domeni hali kerak bo‘ladi.
