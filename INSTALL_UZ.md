# EduFlow AI Chat History — Phase 2A

## Nimalar yangilandi?

1. AI suhbat sinovi paneli ekran balandligiga moslashtirildi. Desktop'da input panelning pastida doim ko‘rinadi; chat xabarlari ichki scroll bo‘ladi.
2. Chat sarlavhasiga **Tarix** tugmasi qo‘shildi.
3. Oxirgi 30 ta sinov suhbati ro‘yxati ochiladi. Tanlangan suhbat qayta yuklanadi.
4. **Yangi suhbat** avvalgi sinov suhbatlarini o‘chirmaydi.
5. Tarix endpointi faqat `DEMO` suhbatlarini qaytaradi. Telegram orqali kelgan mijoz suhbatlari bu ro‘yxatga qo‘shilmaydi.
6. Tarix ro‘yxatida xabar matni, telefon yoki ism qaytarilmaydi — faqat sana, filial va xabarlar soni.

## O‘rnatish

ZIP'ni oching. PowerShell'da:

```powershell
cd D:\Downloads\EduFlow_Premium_AI_Automation_Phase2A
Set-ExecutionPolicy -Scope Process Bypass
.\Install-AI-Chat-History.ps1 -ProjectRoot 'D:\EduFlow_AI_Phase8_Finance'
```

Installer tegishli fayllarning oldingi nusxasini `D:\EduFlow_Backups\AI_Chat_History_Phase2A_<timestamp>` ichiga saqlaydi.

## Muhim

Bu bosqichda Prisma schema yoki migration yo‘q. `db:deploy` va `db:generate` kerak emas. `.env`, AI budget logic, OpenAI call flow, Telegram polling, CRM consent va mavjud ma’lumotlar bazasi yozuvlariga tegilmaydi.

## Tekshiruv

Backend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance\backend
npm run typecheck
if ($LASTEXITCODE -ne 0) { throw 'Backend typecheck failed' }
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Backend build failed' }
npm run test:saas
if ($LASTEXITCODE -ne 0) { throw 'SaaS tests failed' }
```

Frontend:

```powershell
cd D:\EduFlow_AI_Phase8_Finance
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
```

## Brauzer QA

1. EduFlow'ni `Ctrl + F5` bilan yangilang.
2. AI Enrollment Agent sahifasini oching.
3. Chat input pastki panelda ko‘rinib turishini tekshiring.
4. Bir nechta sinov xabarini yuboring.
5. **Tarix** tugmasini oching va oldingi suhbatni tanlang.
6. **Yangi suhbat** bosilganda eski suhbat tarixda qolishini tekshiring.
7. Filialga biriktirilgan foydalanuvchi faqat o‘z branch scope'iga tegishli DEMO suhbatlarini ko‘rishini tekshiring.

## Cheklov

Bu Phase 2A faqat AI test chat workspace va sinov suhbatlari tarixini yaxshilaydi. Telegram umumiy guruh + xodimlarning shaxsiy chatlariga marshrutlash Phase 2B'da alohida backend feature sifatida bajariladi.
