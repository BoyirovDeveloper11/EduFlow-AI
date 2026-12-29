import { getActiveIntlLocale } from '../i18n';
export type AppRoute =
  | 'landing'
  | 'staff-login'
  | 'owner-login'
  | 'owner-register'
  | 'dashboard'
  | 'leads'
  | 'students'
  | 'groups'
  | 'catalog'
  | 'attendance'
  | 'payments'
  | 'expenses'
  | 'payroll'
  | 'ai-agent'
  | 'analytics'
  | 'funnel'
  | 'reports'
  | 'settings'
  | 'subscription'
  | 'audit-logs'
  | 'platform-admin'
  | 'branches'
  | 'calendar'
  | 'automations';

export type LeadStage = 'Yangi' | 'Aloqa' | 'Bepul dars' | 'To‘lov' | 'Guruh' | 'Yo‘qotilgan';

export interface LeadItem {
  id: string;
  name: string;
  phone: string;
  course: string;
  source: 'Instagram Reels' | 'Meta Ads' | 'Telegram Ads' | 'Google Search' | 'Organik DM' | 'Website' | 'Tavsiya' | 'Ofisga tashrif' | 'Qo‘lda kiritildi' | 'Boshqa';
  campaign: string;
  stage: LeadStage;
  manager: string;
  assigneeId?: string | null;
  createdAt: string;
  createdAtIso?: string;
  valueUzs: number;
  aiQualified: boolean;
  aiSummary: string;
  utmContent: string;
  trialDate?: string;
  timeline: {
    time: string;
    title: string;
    detail: string;
    actor: string;
  }[];
}

export const INITIAL_LEADS: LeadItem[] = [
  {
    id: 'LD-9482',
    name: 'Sardorbek Yo‘ldoshev',
    phone: '+998 90 345 18 92',
    course: 'IELTS Intensive 7.0+',
    source: 'Meta Ads',
    campaign: 'IELTS_Mart_Video_Creative_03',
    stage: 'To‘lov',
    manager: 'Madina Karimova',
    createdAt: 'Bugun, 14:22',
    valueUzs: 1450000,
    aiQualified: true,
    aiSummary: 'Hozirgi darajasi Intermediate (B1). Kechki guruh (18:30) ma’qul. Payme orqali birinchi oy uchun to‘lov qildi, CAPI Meta-ga yuborildi.',
    utmContent: 'video_teacher_band8_hook2',
    trialDate: '18-aprel, 18:30',
    timeline: [
      {
        time: '14:22',
        title: 'Instagram DM orqali murojaat tushdi',
        detail: 'Reklama ID: #2385910291 — "IELTS 7.5 3 oyda" kreatividan o‘tdi.',
        actor: 'Tizim',
      },
      {
        time: '14:22',
        title: 'AI Agent 8 soniyada javob berdi va saraladi',
        detail: 'Darajasini aniqladi, Chilonzor filiali manzili va bepul sinov darsi vaqtlarini taklif qildi.',
        actor: 'AI Agent',
      },
      {
        time: '15:10',
        title: 'Bepul darsga yozildi',
        detail: 'Payshanba 18:30 dagi Mr. Azizbek guruhiga avtomatik bron qilindi.',
        actor: 'AI Agent',
      },
      {
        time: '17:05',
        title: '1 450 000 so‘m to‘lov tasdiqlandi',
        detail: 'Meta Conversion API ga "Purchase" hodisasi yuborildi.',
        actor: 'Menejer',
      },
    ],
  },
  {
    id: 'LD-9481',
    name: 'Maftuna Abdullayeva',
    phone: '+998 93 512 44 07',
    course: 'General English (Beginner)',
    source: 'Instagram Reels',
    campaign: 'Reels_Speaking_Club_Uz',
    stage: 'Bepul dars',
    manager: 'Javohir Tursunov',
    createdAt: 'Bugun, 13:48',
    valueUzs: 1100000,
    aiQualified: true,
    aiSummary: 'Talaba, 19 yosh. Ertalabki 09:00 yoki 11:00 guruhni so‘radi. Ertaga bepul darsga kelishini tasdiqladi.',
    utmContent: 'reels_student_story_v1',
    trialDate: 'Ertaga, 11:00',
    timeline: [
      {
        time: '13:48',
        title: 'Instagram izohidan ("PLUS") DM ochildi',
        detail: 'AI Enrollment Agent darhol dastur narxi va jadvalni yubordi.',
        actor: 'AI Agent',
      },
      {
        time: '13:51',
        title: 'Telefon raqami olindi va sinov darsiga yozildi',
        detail: '+998 93 512 44 07 raqami CRM kartochkasiga biriktirildi.',
        actor: 'AI Agent',
      },
    ],
  },
  {
    id: 'LD-9480',
    name: 'Shohruhbek Nazarov',
    phone: '+998 99 801 73 19',
    course: 'Frontend Bootcamp (React + TS)',
    source: 'Telegram Ads',
    campaign: 'TG_IT_Karyera_Kanal_Post',
    stage: 'Guruh',
    manager: 'Madina Karimova',
    createdAt: 'Bugun, 12:15',
    valueUzs: 2200000,
    aiQualified: true,
    aiSummary: 'Noutbuki bor, oldin HTML/CSS o‘rgangan. 6 oylik bootcamp shartnomasini imzoladi va FE-24 guruhiga qo‘shildi.',
    utmContent: 'tg_texnoplov_post_apr',
    trialDate: 'O‘tdi (A’lo)',
    timeline: [
      {
        time: '12:15',
        title: 'Telegram bot orqali UTM belgi bilan kirdi',
        detail: 'Manba: @it_uzbekistan reklama posti (CPC: 4 200 so‘m).',
        actor: 'Tizim',
      },
      {
        time: '12:40',
        title: 'Menejer qo‘ng‘iroq qildi va shartnoma yubordi',
        detail: '2 200 000 so‘m Uzum Nasiya / Click orqali to‘landi.',
        actor: 'Menejer',
      },
    ],
  },
  {
    id: 'LD-9479',
    name: 'Dilnoza Rahimova',
    phone: '+998 97 720 65 11',
    course: 'Kids English (8–12 yosh)',
    source: 'Meta Ads',
    campaign: 'Kids_OtaOnalar_Toshkent_Carousel',
    stage: 'Yangi',
    manager: 'Nilufar Saidova',
    createdAt: 'Bugun, 11:39',
    valueUzs: 950000,
    aiQualified: true,
    aiSummary: 'Farzandi 10 yoshda, Yunusobod filialiga yaqin turadi. Shanba kungi ochiq darsga qiziqmoqda.',
    utmContent: 'carousel_yunusobod_branch',
    trialDate: '20-aprel, 14:00',
    timeline: [
      {
        time: '11:39',
        title: 'Lead Form + AI WhatsApp/Telegram xabari yuborildi',
        detail: 'Ota-ona bilan suhbat AI tomonidan boshlandi.',
        actor: 'AI Agent',
      },
    ],
  },
  {
    id: 'LD-9478',
    name: 'Ulug‘bek Mirzayev',
    phone: '+998 91 190 28 54',
    course: 'Python Backend & AI',
    source: 'Google Search',
    campaign: 'Search_IT_Kurslar_Toshkent',
    stage: 'Aloqa',
    manager: 'Javohir Tursunov',
    createdAt: 'Bugun, 10:05',
    valueUzs: 2400000,
    aiQualified: false,
    aiSummary: 'Saytdagi kalkulyator orqali ariza qoldirdi. Ishdan keyin soat 19:30 da qayta aloqaga chiqishni so‘radi.',
    utmContent: 'kw_dasturlash_kurslari_narxi',
    timeline: [
      {
        time: '10:05',
        title: 'Veb-saytdan lid kelib tushdi (Google GCLID saqlandi)',
        detail: 'Qidiruv so‘zi: "toshkentda python kurslari"',
        actor: 'Tizim',
      },
      {
        time: '10:09',
        title: 'Menejer bog‘landi — kechki eslatma qo‘yildi',
        detail: '19:30 uchun avtomatik vazifa belgilandi.',
        actor: 'Menejer',
      },
    ],
  },
  {
    id: 'LD-9477',
    name: 'Sevinch Qodirova',
    phone: '+998 94 633 09 88',
    course: 'Koreys tili TOPIK II',
    source: 'Instagram Reels',
    campaign: 'Korea_Grant_Reels_07',
    stage: 'Bepul dars',
    manager: 'Nilufar Saidova',
    createdAt: 'Kecha, 19:40',
    valueUzs: 1250000,
    aiQualified: true,
    aiSummary: 'Koreyada bakalavr grantiga topshirmoqchi. Hozir TOPIK 2 darajada, intensiv guruhga yozildi.',
    utmContent: 'reels_seoul_scholarship',
    trialDate: 'Bugun, 17:00',
    timeline: [
      {
        time: '19:40',
        title: 'AI Agent kechki vaqtda DM qabul qildi',
        detail: 'Ish vaqtidan tashqari 14 soniyada javob berib, raqamni oldi.',
        actor: 'AI Agent',
      },
    ],
  },
  {
    id: 'LD-9476',
    name: 'Bekzod Xolmatov',
    phone: '+998 90 988 12 30',
    course: 'SAT Math + English',
    source: 'Meta Ads',
    campaign: 'SAT_1500_CaseStudy_Ads',
    stage: 'To‘lov',
    manager: 'Madina Karimova',
    createdAt: 'Kecha, 16:12',
    valueUzs: 1900000,
    aiQualified: true,
    aiSummary: '11-sinf o‘quvchisi. IELTS 7.0 sertifikati bor, faqat SAT Math kuchaytirish kerak. 1-oy to‘lov qilindi.',
    utmContent: 'video_sat_1520_interview',
    trialDate: 'O‘tdi',
    timeline: [
      {
        time: '16:12',
        title: 'Meta Ads orqali murojaat + CAPI Lead event',
        detail: 'Kreativ ROAS ko‘rsatkichi: 7.4x',
        actor: 'Tizim',
      },
    ],
  },
  {
    id: 'LD-9475',
    name: 'Aziza To‘xtayeva',
    phone: '+998 93 117 85 41',
    course: 'SMM & Mobilografiya Pro',
    source: 'Organik DM',
    campaign: 'Bio_Link_Instagram',
    stage: 'Guruh',
    manager: 'Javohir Tursunov',
    createdAt: 'Kecha, 14:50',
    valueUzs: 1800000,
    aiQualified: true,
    aiSummary: 'Shaxsiy brend yuritish uchun o‘qimoqchi. Shanba-yakshanba guruhiga to‘liq to‘lov qildi.',
    utmContent: 'profile_bio_cta',
    trialDate: 'O‘tdi',
    timeline: [
      {
        time: '14:50',
        title: 'Instagram Direct-dan AI orqali ro‘yxatga olindi',
        detail: 'Savollarga AI javob berdi va sotuv bo‘limiga issiq holatda uzatdi.',
        actor: 'AI Agent',
      },
    ],
  },
];

export const CAMPAIGN_PERFORMANCE = [
  {
    name: 'IELTS_Mart_Video_Creative_03',
    channel: 'Meta Ads',
    spendUzs: 6400000,
    leads: 184,
    trials: 96,
    paidStudents: 41,
    revenueUzs: 59450000,
    roas: '9.3x',
  },
  {
    name: 'Frontend_Bootcamp_Karyera_TG',
    channel: 'Telegram Ads',
    spendUzs: 4800000,
    leads: 112,
    trials: 54,
    paidStudents: 22,
    revenueUzs: 48400000,
    roas: '10.1x',
  },
  {
    name: 'SAT_1500_CaseStudy_Ads',
    channel: 'Meta Ads',
    spendUzs: 3900000,
    leads: 93,
    trials: 51,
    paidStudents: 19,
    revenueUzs: 36100000,
    roas: '9.2x',
  },
  {
    name: 'Reels_Speaking_Club_Uz',
    channel: 'Instagram Reels',
    spendUzs: 2100000,
    leads: 146,
    trials: 68,
    paidStudents: 24,
    revenueUzs: 26400000,
    roas: '12.5x',
  },
  {
    name: 'Kids_OtaOnalar_Toshkent_Carousel',
    channel: 'Meta Ads',
    spendUzs: 3200000,
    leads: 88,
    trials: 37,
    paidStudents: 14,
    revenueUzs: 13300000,
    roas: '4.1x',
  },
];

export function formatUzs(amount: number): string {
  return new Intl.NumberFormat(getActiveIntlLocale()).format(amount).replace(/,/g, ' ') + ' so‘m';
}
