-- EduFlow AI baseline generated from the verified live schema on 2026-12-25.
-- This migration creates schema only; it contains no customer records.
-- Prisma internal _prisma_migrations table is intentionally excluded.

--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16
-- Dumped by pg_dump version 16.16

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: ActivityType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ActivityType" AS ENUM (
    'NOTE',
    'STAGE_CHANGED',
    'CALL',
    'MESSAGE',
    'TRIAL_BOOKED',
    'PAYMENT_RECORDED',
    'SYSTEM'
);


--
-- Name: AiAgentTone; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AiAgentTone" AS ENUM (
    'FRIENDLY',
    'EXPERT',
    'CONCISE'
);


--
-- Name: AiConversationChannel; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AiConversationChannel" AS ENUM (
    'DEMO',
    'TELEGRAM',
    'INSTAGRAM'
);


--
-- Name: AiConversationStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AiConversationStatus" AS ENUM (
    'OPEN',
    'QUALIFIED',
    'HANDOFF',
    'CLOSED'
);


--
-- Name: AiMessageRole; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AiMessageRole" AS ENUM (
    'USER',
    'ASSISTANT',
    'SYSTEM'
);


--
-- Name: AttendanceStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AttendanceStatus" AS ENUM (
    'PRESENT',
    'ABSENT',
    'LATE',
    'EXCUSED'
);


--
-- Name: AutomationRuleKey; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AutomationRuleKey" AS ENUM (
    'AUTO_ASSIGN_NEW_LEADS',
    'LEAD_FOLLOWUP_DIGEST',
    'PAYMENT_DEBT_DIGEST',
    'ATTENDANCE_ABSENCE_DIGEST'
);


--
-- Name: AutomationRunStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AutomationRunStatus" AS ENUM (
    'PROCESSING',
    'SUCCESS',
    'FAILED',
    'SKIPPED'
);


--
-- Name: CalendarSyncStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CalendarSyncStatus" AS ENUM (
    'NOT_CONNECTED',
    'PENDING',
    'SYNCED',
    'ERROR'
);


--
-- Name: EnrollmentDiscountType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."EnrollmentDiscountType" AS ENUM (
    'PERCENT',
    'AMOUNT'
);


--
-- Name: EnrollmentStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."EnrollmentStatus" AS ENUM (
    'ACTIVE',
    'PAUSED',
    'COMPLETED',
    'CANCELLED'
);


--
-- Name: ExamStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ExamStatus" AS ENUM (
    'DRAFT',
    'SCHEDULED',
    'COMPLETED',
    'CANCELLED'
);


--
-- Name: ExpenseCategory; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ExpenseCategory" AS ENUM (
    'RENT',
    'SALARIES',
    'MARKETING',
    'UTILITIES',
    'EQUIPMENT',
    'SUPPLIES',
    'TAXES',
    'TRANSPORT',
    'OTHER'
);


--
-- Name: ExpensePaymentMethod; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ExpensePaymentMethod" AS ENUM (
    'CASH',
    'CARD',
    'BANK_TRANSFER',
    'OTHER'
);


--
-- Name: HomeworkWorkStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."HomeworkWorkStatus" AS ENUM (
    'PENDING',
    'SUBMITTED',
    'REVIEWED'
);


--
-- Name: IntegrationProvider; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."IntegrationProvider" AS ENUM (
    'META',
    'INSTAGRAM',
    'TELEGRAM',
    'GOOGLE',
    'AMOCRM',
    'BITRIX24'
);


--
-- Name: IntegrationStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."IntegrationStatus" AS ENUM (
    'ACTIVE',
    'EXPIRED',
    'ERROR',
    'DISCONNECTED'
);


--
-- Name: LeadSource; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."LeadSource" AS ENUM (
    'META_ADS',
    'INSTAGRAM_ORGANIC',
    'TELEGRAM_ADS',
    'TELEGRAM_ORGANIC',
    'GOOGLE_SEARCH',
    'WEBSITE',
    'REFERRAL',
    'WALK_IN',
    'MANUAL',
    'OTHER'
);


--
-- Name: LeadStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."LeadStatus" AS ENUM (
    'NEW',
    'CONTACTED',
    'TRIAL_SCHEDULED',
    'TRIAL_ATTENDED',
    'WON',
    'LOST',
    'ENROLLED'
);


--
-- Name: OrgRole; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."OrgRole" AS ENUM (
    'OWNER',
    'ADMIN',
    'MANAGER',
    'TEACHER',
    'ACCOUNTANT'
);


--
-- Name: PaymentMethod; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PaymentMethod" AS ENUM (
    'CASH',
    'CARD',
    'BANK_TRANSFER',
    'PAYME',
    'CLICK',
    'UZUM',
    'OTHER'
);


--
-- Name: PaymentStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."PaymentStatus" AS ENUM (
    'PENDING',
    'PAID',
    'PARTIALLY_PAID',
    'REFUNDED',
    'FAILED'
);


--
-- Name: StudentStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."StudentStatus" AS ENUM (
    'ACTIVE',
    'PAUSED',
    'GRADUATED',
    'LEFT'
);


--
-- Name: SubscriptionBillingCycle; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionBillingCycle" AS ENUM (
    'MONTHLY',
    'YEARLY'
);


--
-- Name: SubscriptionOrderStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionOrderStatus" AS ENUM (
    'PENDING',
    'PAID',
    'FAILED',
    'CANCELLED',
    'EXPIRED'
);


--
-- Name: SubscriptionPaymentProvider; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionPaymentProvider" AS ENUM (
    'DEMO',
    'CLICK',
    'PAYME'
);


--
-- Name: SubscriptionPlan; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionPlan" AS ENUM (
    'STARTER',
    'PROFESSIONAL',
    'BUSINESS'
);


--
-- Name: SubscriptionStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SubscriptionStatus" AS ENUM (
    'ACTIVE',
    'EXPIRED',
    'CANCELLED',
    'GRACE_PERIOD'
);


--
-- Name: TeacherPayrollStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TeacherPayrollStatus" AS ENUM (
    'DRAFT',
    'APPROVED',
    'PAID'
);


--
-- Name: TeacherSalaryType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TeacherSalaryType" AS ENUM (
    'FIXED_MONTHLY',
    'HOURLY',
    'PER_LESSON',
    'PER_STUDENT',
    'REVENUE_PERCENT',
    'BASE_PLUS_PERCENT'
);


--
-- Name: TrialStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TrialStatus" AS ENUM (
    'SCHEDULED',
    'CONFIRMED',
    'ATTENDED',
    'NO_SHOW',
    'CANCELLED'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AiAgentSettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AiAgentSettings" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "isEnabled" boolean DEFAULT false NOT NULL,
    tone public."AiAgentTone" DEFAULT 'FRIENDLY'::public."AiAgentTone" NOT NULL,
    "autoCreateLead" boolean DEFAULT true NOT NULL,
    "askPhoneBeforePrice" boolean DEFAULT false NOT NULL,
    "handoffOnDiscountAsk" boolean DEFAULT true NOT NULL,
    "uzbekAndRussianAuto" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "faqText" character varying(5000)
);


--
-- Name: AiApiUsage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AiApiUsage" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    provider text DEFAULT 'OPENAI'::text NOT NULL,
    model text NOT NULL,
    "inputTokens" integer DEFAULT 0 NOT NULL,
    "outputTokens" integer DEFAULT 0 NOT NULL,
    "estimatedCostUsd" numeric(12,8) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: AiConversation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AiConversation" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "leadId" text,
    channel public."AiConversationChannel" DEFAULT 'DEMO'::public."AiConversationChannel" NOT NULL,
    "externalChatId" text,
    status public."AiConversationStatus" DEFAULT 'OPEN'::public."AiConversationStatus" NOT NULL,
    "visitorName" text,
    "visitorPhone" text,
    "courseId" text,
    language text DEFAULT 'uz'::text NOT NULL,
    "lastMessageAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "dataConsentAt" timestamp(3) without time zone,
    "dataConsentDeclinedAt" timestamp(3) without time zone
);


--
-- Name: AiMessage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AiMessage" (
    id text NOT NULL,
    "conversationId" text NOT NULL,
    role public."AiMessageRole" NOT NULL,
    content character varying(6000) NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Attendance" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "studentId" text NOT NULL,
    "groupId" text NOT NULL,
    "markedById" text,
    "sessionDate" date NOT NULL,
    status public."AttendanceStatus" DEFAULT 'PRESENT'::public."AttendanceStatus" NOT NULL,
    note text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AuditLog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AuditLog" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "userId" text,
    action text NOT NULL,
    "entityType" text NOT NULL,
    "entityId" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: AutomationRule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AutomationRule" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    key public."AutomationRuleKey" NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    "lastExecutedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AutomationRun; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AutomationRun" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "ruleId" text,
    "ruleKey" public."AutomationRuleKey" NOT NULL,
    "dedupeKey" text NOT NULL,
    status public."AutomationRunStatus" DEFAULT 'PROCESSING'::public."AutomationRunStatus" NOT NULL,
    channel text DEFAULT 'SYSTEM'::text NOT NULL,
    message character varying(2000) NOT NULL,
    "errorMessage" character varying(1000),
    details jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AutomationSettings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AutomationSettings" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "telegramChatId" character varying(64),
    "leadIdleHours" integer DEFAULT 24 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Branch; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Branch" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    address text,
    phone text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: CalendarEvent; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CalendarEvent" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "createdById" text,
    title text NOT NULL,
    description text,
    location text,
    "startsAt" timestamp(3) without time zone NOT NULL,
    "endsAt" timestamp(3) without time zone NOT NULL,
    "googleEventId" text,
    "syncStatus" public."CalendarSyncStatus" DEFAULT 'NOT_CONNECTED'::public."CalendarSyncStatus" NOT NULL,
    "syncedAt" timestamp(3) without time zone,
    "syncError" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Campaign; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Campaign" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    provider text DEFAULT 'META'::text NOT NULL,
    "externalId" text,
    name text NOT NULL,
    status text,
    spend numeric(14,2) DEFAULT 0 NOT NULL,
    impressions integer DEFAULT 0 NOT NULL,
    clicks integer DEFAULT 0 NOT NULL,
    "startsAt" timestamp(3) without time zone,
    "endsAt" timestamp(3) without time zone,
    "lastSyncedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Course; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Course" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    description text,
    price numeric(14,2) DEFAULT 0 NOT NULL,
    "durationWeeks" integer,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL,
    "branchId" text
);


--
-- Name: CourseSubject; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CourseSubject" (
    "courseId" text NOT NULL,
    "subjectId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Enrollment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Enrollment" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "studentId" text NOT NULL,
    "courseId" text NOT NULL,
    "groupId" text,
    status public."EnrollmentStatus" DEFAULT 'ACTIVE'::public."EnrollmentStatus" NOT NULL,
    "startedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "endedAt" timestamp(3) without time zone,
    "monthlyFee" numeric(14,2) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "billingStartedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "baseMonthlyFee" numeric(14,2),
    "discountAmount" numeric(14,2),
    "discountType" public."EnrollmentDiscountType",
    "discountValue" numeric(14,2),
    currency text DEFAULT 'UZS'::text NOT NULL
);


--
-- Name: Exam; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Exam" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "groupId" text NOT NULL,
    "courseId" text NOT NULL,
    "createdById" text,
    title text NOT NULL,
    description character varying(1000),
    "startsAt" timestamp(3) without time zone NOT NULL,
    "durationMinutes" integer DEFAULT 60 NOT NULL,
    "maxScore" numeric(8,2) NOT NULL,
    "passingScore" numeric(8,2) NOT NULL,
    status public."ExamStatus" DEFAULT 'SCHEDULED'::public."ExamStatus" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: ExamResult; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ExamResult" (
    id text NOT NULL,
    "examId" text NOT NULL,
    "studentId" text NOT NULL,
    score numeric(8,2) NOT NULL,
    feedback character varying(1000),
    "gradedById" text,
    "gradedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Expense; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Expense" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "createdById" text,
    category public."ExpenseCategory" NOT NULL,
    description character varying(180) NOT NULL,
    vendor character varying(120),
    amount numeric(14,2) NOT NULL,
    method public."ExpensePaymentMethod" DEFAULT 'CASH'::public."ExpensePaymentMethod" NOT NULL,
    "spentAt" timestamp(3) without time zone NOT NULL,
    note character varying(600),
    "recurringRuleId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "payrollId" text,
    currency text DEFAULT 'UZS'::text NOT NULL
);


--
-- Name: ExpenseRecurringRule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ExpenseRecurringRule" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "createdById" text,
    category public."ExpenseCategory" NOT NULL,
    description character varying(180) NOT NULL,
    vendor character varying(120),
    amount numeric(14,2) NOT NULL,
    method public."ExpensePaymentMethod" DEFAULT 'CASH'::public."ExpensePaymentMethod" NOT NULL,
    "dayOfMonth" integer NOT NULL,
    "nextOccurrenceAt" timestamp(3) without time zone NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL
);


--
-- Name: Homework; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Homework" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "groupId" text NOT NULL,
    "createdById" text,
    title character varying(140) NOT NULL,
    instructions character varying(3000),
    "dueAt" timestamp(3) without time zone,
    "maxScore" numeric(8,2) DEFAULT 100 NOT NULL,
    "attachmentUrl" character varying(1000),
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: HomeworkSubmission; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."HomeworkSubmission" (
    id text NOT NULL,
    "homeworkId" text NOT NULL,
    "studentId" text NOT NULL,
    status public."HomeworkWorkStatus" DEFAULT 'PENDING'::public."HomeworkWorkStatus" NOT NULL,
    score numeric(8,2),
    feedback character varying(1500),
    "submittedAt" timestamp(3) without time zone,
    "reviewedAt" timestamp(3) without time zone,
    "reviewedById" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: IntegrationConnection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."IntegrationConnection" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "connectedById" text,
    provider public."IntegrationProvider" NOT NULL,
    "externalAccountId" text,
    "encryptedAccessToken" text,
    "encryptedRefreshToken" text,
    "tokenExpiresAt" timestamp(3) without time zone,
    status public."IntegrationStatus" DEFAULT 'DISCONNECTED'::public."IntegrationStatus" NOT NULL,
    settings jsonb,
    "lastSyncedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Lead; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Lead" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "courseId" text,
    "assignedToId" text,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    source public."LeadSource" DEFAULT 'MANUAL'::public."LeadSource" NOT NULL,
    status public."LeadStatus" DEFAULT 'NEW'::public."LeadStatus" NOT NULL,
    "campaignName" text,
    "externalLeadId" text,
    "utmSource" text,
    "utmMedium" text,
    "utmCampaign" text,
    "utmContent" text,
    "utmTerm" text,
    "adId" text,
    "adSetId" text,
    "campaignId" text,
    "potentialValue" numeric(14,2),
    notes text,
    "convertedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: LeadActivity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."LeadActivity" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "leadId" text NOT NULL,
    "actorUserId" text,
    type public."ActivityType" DEFAULT 'NOTE'::public."ActivityType" NOT NULL,
    title text NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: LearningMaterial; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."LearningMaterial" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "courseId" text,
    "subjectId" text,
    "groupId" text,
    "createdById" text,
    title character varying(180) NOT NULL,
    description character varying(1500),
    "resourceUrl" character varying(1500) NOT NULL,
    "resourceType" character varying(30) DEFAULT 'LINK'::character varying NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Membership; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Membership" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "userId" text NOT NULL,
    role public."OrgRole" DEFAULT 'MANAGER'::public."OrgRole" NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "branchId" text
);


--
-- Name: Organization; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Organization" (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    timezone text DEFAULT 'Asia/Tashkent'::text NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Payment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Payment" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "studentId" text NOT NULL,
    "enrollmentId" text,
    "receivedById" text,
    amount numeric(14,2) NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL,
    status public."PaymentStatus" DEFAULT 'PENDING'::public."PaymentStatus" NOT NULL,
    method public."PaymentMethod" DEFAULT 'OTHER'::public."PaymentMethod" NOT NULL,
    "externalRef" text,
    note text,
    "paidAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: RefreshToken; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RefreshToken" (
    id text NOT NULL,
    "userId" text NOT NULL,
    "organizationId" text NOT NULL,
    "tokenHash" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: Student; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Student" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "sourceLeadId" text,
    "fullName" text NOT NULL,
    phone text NOT NULL,
    email text,
    "guardianName" text,
    "guardianPhone" text,
    status public."StudentStatus" DEFAULT 'ACTIVE'::public."StudentStatus" NOT NULL,
    "joinedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "archivedAt" timestamp(3) without time zone
);


--
-- Name: StudyGroup; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."StudyGroup" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "branchId" text,
    "courseId" text NOT NULL,
    "teacherId" text,
    name text NOT NULL,
    capacity integer DEFAULT 15 NOT NULL,
    "startsOn" timestamp(3) without time zone,
    "endsOn" timestamp(3) without time zone,
    schedule jsonb,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "archivedAt" timestamp(3) without time zone
);


--
-- Name: Subject; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Subject" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    name text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "branchId" text
);


--
-- Name: Subscription; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Subscription" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    plan public."SubscriptionPlan" NOT NULL,
    "billingCycle" public."SubscriptionBillingCycle" NOT NULL,
    status public."SubscriptionStatus" DEFAULT 'ACTIVE'::public."SubscriptionStatus" NOT NULL,
    "startsAt" timestamp(3) without time zone NOT NULL,
    "endsAt" timestamp(3) without time zone NOT NULL,
    "autoRenew" boolean DEFAULT false NOT NULL,
    "cancelledAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: SubscriptionOrder; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SubscriptionOrder" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "createdById" text,
    "subscriptionId" text,
    "orderNumber" text NOT NULL,
    plan public."SubscriptionPlan" NOT NULL,
    "billingCycle" public."SubscriptionBillingCycle" NOT NULL,
    provider public."SubscriptionPaymentProvider" NOT NULL,
    status public."SubscriptionOrderStatus" DEFAULT 'PENDING'::public."SubscriptionOrderStatus" NOT NULL,
    "regularAmount" numeric(14,0) NOT NULL,
    "discountPercent" integer DEFAULT 0 NOT NULL,
    "discountAmount" numeric(14,0) NOT NULL,
    "payableAmount" numeric(14,0) NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL,
    "providerTransactionId" text,
    "checkoutUrl" text,
    "paidAt" timestamp(3) without time zone,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "providerCancelReason" integer,
    "providerCancelledAt" bigint,
    "providerCreatedAt" bigint,
    "providerMerchantCreatedAt" bigint,
    "providerPerformedAt" bigint
);


--
-- Name: TeacherPayroll; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TeacherPayroll" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "teacherId" text,
    "teacherName" text NOT NULL,
    "branchId" text,
    "scopeKey" text DEFAULT 'ALL'::text NOT NULL,
    "periodStart" date NOT NULL,
    "periodEnd" date NOT NULL,
    "salaryType" public."TeacherSalaryType" NOT NULL,
    "rateSnapshot" numeric(14,2),
    "baseAmount" numeric(14,2) DEFAULT 0 NOT NULL,
    "calculatedAmount" numeric(14,2) DEFAULT 0 NOT NULL,
    bonus numeric(14,2) DEFAULT 0 NOT NULL,
    deduction numeric(14,2) DEFAULT 0 NOT NULL,
    "totalAmount" numeric(14,2) DEFAULT 0 NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL,
    status public."TeacherPayrollStatus" DEFAULT 'DRAFT'::public."TeacherPayrollStatus" NOT NULL,
    breakdown jsonb NOT NULL,
    note character varying(600),
    "approvedAt" timestamp(3) without time zone,
    "approvedById" text,
    "paidAt" timestamp(3) without time zone,
    "paidById" text,
    "paidMethod" public."ExpensePaymentMethod",
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: TeacherSalaryProfile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TeacherSalaryProfile" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "userId" text NOT NULL,
    "salaryType" public."TeacherSalaryType" NOT NULL,
    "monthlyAmount" numeric(14,2),
    rate numeric(14,2),
    "baseAmount" numeric(14,2),
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    currency text DEFAULT 'UZS'::text NOT NULL
);


--
-- Name: TrialLesson; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TrialLesson" (
    id text NOT NULL,
    "organizationId" text NOT NULL,
    "leadId" text,
    "studentId" text,
    "courseId" text NOT NULL,
    "branchId" text,
    "createdById" text,
    "startsAt" timestamp(3) without time zone NOT NULL,
    status public."TrialStatus" DEFAULT 'SCHEDULED'::public."TrialStatus" NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: User; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."User" (
    id text NOT NULL,
    "fullName" text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    locale text DEFAULT 'uz'::text NOT NULL
);


--
-- Name: WebhookEvent; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."WebhookEvent" (
    id text NOT NULL,
    "organizationId" text,
    provider text NOT NULL,
    "externalEventId" text,
    "eventType" text NOT NULL,
    payload jsonb NOT NULL,
    "processedAt" timestamp(3) without time zone,
    "failedAt" timestamp(3) without time zone,
    "errorMessage" text,
    "receivedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);




--
-- Name: AiAgentSettings AiAgentSettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiAgentSettings"
    ADD CONSTRAINT "AiAgentSettings_pkey" PRIMARY KEY (id);


--
-- Name: AiApiUsage AiApiUsage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiApiUsage"
    ADD CONSTRAINT "AiApiUsage_pkey" PRIMARY KEY (id);


--
-- Name: AiConversation AiConversation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiConversation"
    ADD CONSTRAINT "AiConversation_pkey" PRIMARY KEY (id);


--
-- Name: AiMessage AiMessage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiMessage"
    ADD CONSTRAINT "AiMessage_pkey" PRIMARY KEY (id);


--
-- Name: Attendance Attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Attendance"
    ADD CONSTRAINT "Attendance_pkey" PRIMARY KEY (id);


--
-- Name: AuditLog AuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_pkey" PRIMARY KEY (id);


--
-- Name: AutomationRule AutomationRule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationRule"
    ADD CONSTRAINT "AutomationRule_pkey" PRIMARY KEY (id);


--
-- Name: AutomationRun AutomationRun_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationRun"
    ADD CONSTRAINT "AutomationRun_pkey" PRIMARY KEY (id);


--
-- Name: AutomationSettings AutomationSettings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationSettings"
    ADD CONSTRAINT "AutomationSettings_pkey" PRIMARY KEY (id);


--
-- Name: Branch Branch_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Branch"
    ADD CONSTRAINT "Branch_pkey" PRIMARY KEY (id);


--
-- Name: CalendarEvent CalendarEvent_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CalendarEvent"
    ADD CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY (id);


--
-- Name: Campaign Campaign_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Campaign"
    ADD CONSTRAINT "Campaign_pkey" PRIMARY KEY (id);


--
-- Name: CourseSubject CourseSubject_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CourseSubject"
    ADD CONSTRAINT "CourseSubject_pkey" PRIMARY KEY ("courseId", "subjectId");


--
-- Name: Course Course_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Course"
    ADD CONSTRAINT "Course_pkey" PRIMARY KEY (id);


--
-- Name: Enrollment Enrollment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Enrollment"
    ADD CONSTRAINT "Enrollment_pkey" PRIMARY KEY (id);


--
-- Name: ExamResult ExamResult_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExamResult"
    ADD CONSTRAINT "ExamResult_pkey" PRIMARY KEY (id);


--
-- Name: Exam Exam_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_pkey" PRIMARY KEY (id);


--
-- Name: ExpenseRecurringRule ExpenseRecurringRule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExpenseRecurringRule"
    ADD CONSTRAINT "ExpenseRecurringRule_pkey" PRIMARY KEY (id);


--
-- Name: Expense Expense_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_pkey" PRIMARY KEY (id);


--
-- Name: HomeworkSubmission HomeworkSubmission_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."HomeworkSubmission"
    ADD CONSTRAINT "HomeworkSubmission_pkey" PRIMARY KEY (id);


--
-- Name: Homework Homework_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Homework"
    ADD CONSTRAINT "Homework_pkey" PRIMARY KEY (id);


--
-- Name: IntegrationConnection IntegrationConnection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntegrationConnection"
    ADD CONSTRAINT "IntegrationConnection_pkey" PRIMARY KEY (id);


--
-- Name: LeadActivity LeadActivity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadActivity"
    ADD CONSTRAINT "LeadActivity_pkey" PRIMARY KEY (id);


--
-- Name: Lead Lead_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_pkey" PRIMARY KEY (id);


--
-- Name: LearningMaterial LearningMaterial_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_pkey" PRIMARY KEY (id);


--
-- Name: Membership Membership_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Membership"
    ADD CONSTRAINT "Membership_pkey" PRIMARY KEY (id);


--
-- Name: Organization Organization_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Organization"
    ADD CONSTRAINT "Organization_pkey" PRIMARY KEY (id);


--
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- Name: RefreshToken RefreshToken_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RefreshToken"
    ADD CONSTRAINT "RefreshToken_pkey" PRIMARY KEY (id);


--
-- Name: Student Student_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Student"
    ADD CONSTRAINT "Student_pkey" PRIMARY KEY (id);


--
-- Name: StudyGroup StudyGroup_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StudyGroup"
    ADD CONSTRAINT "StudyGroup_pkey" PRIMARY KEY (id);


--
-- Name: Subject Subject_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subject"
    ADD CONSTRAINT "Subject_pkey" PRIMARY KEY (id);


--
-- Name: SubscriptionOrder SubscriptionOrder_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionOrder"
    ADD CONSTRAINT "SubscriptionOrder_pkey" PRIMARY KEY (id);


--
-- Name: Subscription Subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_pkey" PRIMARY KEY (id);


--
-- Name: TeacherPayroll TeacherPayroll_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_pkey" PRIMARY KEY (id);


--
-- Name: TeacherSalaryProfile TeacherSalaryProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherSalaryProfile"
    ADD CONSTRAINT "TeacherSalaryProfile_pkey" PRIMARY KEY (id);


--
-- Name: TrialLesson TrialLesson_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: WebhookEvent WebhookEvent_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."WebhookEvent"
    ADD CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY (id);




--
-- Name: AiAgentSettings_organizationId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AiAgentSettings_organizationId_key" ON public."AiAgentSettings" USING btree ("organizationId");


--
-- Name: AiApiUsage_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AiApiUsage_createdAt_idx" ON public."AiApiUsage" USING btree ("createdAt");


--
-- Name: AiApiUsage_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AiApiUsage_organizationId_createdAt_idx" ON public."AiApiUsage" USING btree ("organizationId", "createdAt");


--
-- Name: AiConversation_branchId_lastMessageAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AiConversation_branchId_lastMessageAt_idx" ON public."AiConversation" USING btree ("branchId", "lastMessageAt");


--
-- Name: AiConversation_organizationId_channel_externalChatId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AiConversation_organizationId_channel_externalChatId_key" ON public."AiConversation" USING btree ("organizationId", channel, "externalChatId");


--
-- Name: AiConversation_organizationId_status_lastMessageAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AiConversation_organizationId_status_lastMessageAt_idx" ON public."AiConversation" USING btree ("organizationId", status, "lastMessageAt");


--
-- Name: AiMessage_conversationId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AiMessage_conversationId_createdAt_idx" ON public."AiMessage" USING btree ("conversationId", "createdAt");


--
-- Name: Attendance_organizationId_sessionDate_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Attendance_organizationId_sessionDate_status_idx" ON public."Attendance" USING btree ("organizationId", "sessionDate", status);


--
-- Name: Attendance_organizationId_studentId_groupId_sessionDate_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Attendance_organizationId_studentId_groupId_sessionDate_key" ON public."Attendance" USING btree ("organizationId", "studentId", "groupId", "sessionDate");


--
-- Name: AuditLog_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AuditLog_organizationId_createdAt_idx" ON public."AuditLog" USING btree ("organizationId", "createdAt");


--
-- Name: AuditLog_organizationId_entityType_entityId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AuditLog_organizationId_entityType_entityId_idx" ON public."AuditLog" USING btree ("organizationId", "entityType", "entityId");


--
-- Name: AutomationRule_organizationId_enabled_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AutomationRule_organizationId_enabled_idx" ON public."AutomationRule" USING btree ("organizationId", enabled);


--
-- Name: AutomationRule_organizationId_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AutomationRule_organizationId_key_key" ON public."AutomationRule" USING btree ("organizationId", key);


--
-- Name: AutomationRun_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AutomationRun_organizationId_createdAt_idx" ON public."AutomationRun" USING btree ("organizationId", "createdAt");


--
-- Name: AutomationRun_organizationId_dedupeKey_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AutomationRun_organizationId_dedupeKey_key" ON public."AutomationRun" USING btree ("organizationId", "dedupeKey");


--
-- Name: AutomationRun_organizationId_ruleKey_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "AutomationRun_organizationId_ruleKey_status_idx" ON public."AutomationRun" USING btree ("organizationId", "ruleKey", status);


--
-- Name: AutomationSettings_organizationId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AutomationSettings_organizationId_key" ON public."AutomationSettings" USING btree ("organizationId");


--
-- Name: Branch_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Branch_organizationId_isActive_idx" ON public."Branch" USING btree ("organizationId", "isActive");


--
-- Name: Branch_organizationId_name_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Branch_organizationId_name_key" ON public."Branch" USING btree ("organizationId", name);


--
-- Name: CalendarEvent_branchId_startsAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CalendarEvent_branchId_startsAt_idx" ON public."CalendarEvent" USING btree ("branchId", "startsAt");


--
-- Name: CalendarEvent_organizationId_startsAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CalendarEvent_organizationId_startsAt_idx" ON public."CalendarEvent" USING btree ("organizationId", "startsAt");


--
-- Name: CalendarEvent_organizationId_syncStatus_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CalendarEvent_organizationId_syncStatus_idx" ON public."CalendarEvent" USING btree ("organizationId", "syncStatus");


--
-- Name: Campaign_organizationId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Campaign_organizationId_createdAt_idx" ON public."Campaign" USING btree ("organizationId", "createdAt");


--
-- Name: Campaign_organizationId_provider_externalId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Campaign_organizationId_provider_externalId_key" ON public."Campaign" USING btree ("organizationId", provider, "externalId");


--
-- Name: CourseSubject_subjectId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "CourseSubject_subjectId_idx" ON public."CourseSubject" USING btree ("subjectId");


--
-- Name: Course_organizationId_branchId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Course_organizationId_branchId_isActive_idx" ON public."Course" USING btree ("organizationId", "branchId", "isActive");


--
-- Name: Course_organizationId_branchId_name_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Course_organizationId_branchId_name_key" ON public."Course" USING btree ("organizationId", "branchId", name);


--
-- Name: Enrollment_organizationId_groupId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Enrollment_organizationId_groupId_idx" ON public."Enrollment" USING btree ("organizationId", "groupId");


--
-- Name: Enrollment_organizationId_studentId_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Enrollment_organizationId_studentId_status_idx" ON public."Enrollment" USING btree ("organizationId", "studentId", status);


--
-- Name: ExamResult_examId_studentId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "ExamResult_examId_studentId_key" ON public."ExamResult" USING btree ("examId", "studentId");


--
-- Name: ExamResult_studentId_gradedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ExamResult_studentId_gradedAt_idx" ON public."ExamResult" USING btree ("studentId", "gradedAt");


--
-- Name: Exam_branchId_startsAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Exam_branchId_startsAt_idx" ON public."Exam" USING btree ("branchId", "startsAt");


--
-- Name: Exam_organizationId_groupId_startsAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Exam_organizationId_groupId_startsAt_idx" ON public."Exam" USING btree ("organizationId", "groupId", "startsAt");


--
-- Name: Exam_organizationId_startsAt_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Exam_organizationId_startsAt_status_idx" ON public."Exam" USING btree ("organizationId", "startsAt", status);


--
-- Name: ExpenseRecurringRule_organizationId_branchId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ExpenseRecurringRule_organizationId_branchId_isActive_idx" ON public."ExpenseRecurringRule" USING btree ("organizationId", "branchId", "isActive");


--
-- Name: ExpenseRecurringRule_organizationId_isActive_nextOccurrence_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ExpenseRecurringRule_organizationId_isActive_nextOccurrence_idx" ON public."ExpenseRecurringRule" USING btree ("organizationId", "isActive", "nextOccurrenceAt");


--
-- Name: Expense_organizationId_branchId_spentAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_organizationId_branchId_spentAt_idx" ON public."Expense" USING btree ("organizationId", "branchId", "spentAt");


--
-- Name: Expense_organizationId_category_spentAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_organizationId_category_spentAt_idx" ON public."Expense" USING btree ("organizationId", category, "spentAt");


--
-- Name: Expense_organizationId_spentAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Expense_organizationId_spentAt_idx" ON public."Expense" USING btree ("organizationId", "spentAt");


--
-- Name: Expense_payrollId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Expense_payrollId_key" ON public."Expense" USING btree ("payrollId");


--
-- Name: Expense_recurringRuleId_spentAt_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Expense_recurringRuleId_spentAt_key" ON public."Expense" USING btree ("recurringRuleId", "spentAt");


--
-- Name: HomeworkSubmission_homeworkId_studentId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "HomeworkSubmission_homeworkId_studentId_key" ON public."HomeworkSubmission" USING btree ("homeworkId", "studentId");


--
-- Name: HomeworkSubmission_studentId_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "HomeworkSubmission_studentId_status_idx" ON public."HomeworkSubmission" USING btree ("studentId", status);


--
-- Name: Homework_organizationId_groupId_isActive_dueAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Homework_organizationId_groupId_isActive_dueAt_idx" ON public."Homework" USING btree ("organizationId", "groupId", "isActive", "dueAt");


--
-- Name: IntegrationConnection_organizationId_provider_externalAccou_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "IntegrationConnection_organizationId_provider_externalAccou_key" ON public."IntegrationConnection" USING btree ("organizationId", provider, "externalAccountId");


--
-- Name: IntegrationConnection_organizationId_provider_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IntegrationConnection_organizationId_provider_status_idx" ON public."IntegrationConnection" USING btree ("organizationId", provider, status);


--
-- Name: LeadActivity_organizationId_leadId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LeadActivity_organizationId_leadId_createdAt_idx" ON public."LeadActivity" USING btree ("organizationId", "leadId", "createdAt");


--
-- Name: Lead_externalLeadId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Lead_externalLeadId_idx" ON public."Lead" USING btree ("externalLeadId");


--
-- Name: Lead_organizationId_assignedToId_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Lead_organizationId_assignedToId_status_idx" ON public."Lead" USING btree ("organizationId", "assignedToId", status);


--
-- Name: Lead_organizationId_phone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Lead_organizationId_phone_idx" ON public."Lead" USING btree ("organizationId", phone);


--
-- Name: Lead_organizationId_source_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Lead_organizationId_source_createdAt_idx" ON public."Lead" USING btree ("organizationId", source, "createdAt");


--
-- Name: Lead_organizationId_status_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Lead_organizationId_status_createdAt_idx" ON public."Lead" USING btree ("organizationId", status, "createdAt");


--
-- Name: LearningMaterial_organizationId_courseId_subjectId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LearningMaterial_organizationId_courseId_subjectId_idx" ON public."LearningMaterial" USING btree ("organizationId", "courseId", "subjectId");


--
-- Name: LearningMaterial_organizationId_isActive_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LearningMaterial_organizationId_isActive_createdAt_idx" ON public."LearningMaterial" USING btree ("organizationId", "isActive", "createdAt");


--
-- Name: Membership_branchId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Membership_branchId_isActive_idx" ON public."Membership" USING btree ("branchId", "isActive");


--
-- Name: Membership_organizationId_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Membership_organizationId_role_idx" ON public."Membership" USING btree ("organizationId", role);


--
-- Name: Membership_organizationId_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Membership_organizationId_userId_key" ON public."Membership" USING btree ("organizationId", "userId");


--
-- Name: Membership_userId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Membership_userId_isActive_idx" ON public."Membership" USING btree ("userId", "isActive");


--
-- Name: Organization_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Organization_createdAt_idx" ON public."Organization" USING btree ("createdAt");


--
-- Name: Organization_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Organization_slug_key" ON public."Organization" USING btree (slug);


--
-- Name: Payment_organizationId_status_paidAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Payment_organizationId_status_paidAt_idx" ON public."Payment" USING btree ("organizationId", status, "paidAt");


--
-- Name: Payment_organizationId_studentId_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Payment_organizationId_studentId_createdAt_idx" ON public."Payment" USING btree ("organizationId", "studentId", "createdAt");


--
-- Name: RefreshToken_expiresAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "RefreshToken_expiresAt_idx" ON public."RefreshToken" USING btree ("expiresAt");


--
-- Name: RefreshToken_tokenHash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON public."RefreshToken" USING btree ("tokenHash");


--
-- Name: RefreshToken_userId_revokedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "RefreshToken_userId_revokedAt_idx" ON public."RefreshToken" USING btree ("userId", "revokedAt");


--
-- Name: Student_organizationId_phone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Student_organizationId_phone_idx" ON public."Student" USING btree ("organizationId", phone);


--
-- Name: Student_organizationId_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Student_organizationId_status_idx" ON public."Student" USING btree ("organizationId", status);


--
-- Name: Student_sourceLeadId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Student_sourceLeadId_key" ON public."Student" USING btree ("sourceLeadId");


--
-- Name: StudyGroup_organizationId_courseId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "StudyGroup_organizationId_courseId_idx" ON public."StudyGroup" USING btree ("organizationId", "courseId");


--
-- Name: StudyGroup_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "StudyGroup_organizationId_isActive_idx" ON public."StudyGroup" USING btree ("organizationId", "isActive");


--
-- Name: Subject_organizationId_branchId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Subject_organizationId_branchId_isActive_idx" ON public."Subject" USING btree ("organizationId", "branchId", "isActive");


--
-- Name: Subject_organizationId_branchId_name_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Subject_organizationId_branchId_name_key" ON public."Subject" USING btree ("organizationId", "branchId", name);


--
-- Name: SubscriptionOrder_expiresAt_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SubscriptionOrder_expiresAt_status_idx" ON public."SubscriptionOrder" USING btree ("expiresAt", status);


--
-- Name: SubscriptionOrder_orderNumber_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SubscriptionOrder_orderNumber_key" ON public."SubscriptionOrder" USING btree ("orderNumber");


--
-- Name: SubscriptionOrder_organizationId_billingCycle_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SubscriptionOrder_organizationId_billingCycle_status_idx" ON public."SubscriptionOrder" USING btree ("organizationId", "billingCycle", status);


--
-- Name: SubscriptionOrder_organizationId_status_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SubscriptionOrder_organizationId_status_createdAt_idx" ON public."SubscriptionOrder" USING btree ("organizationId", status, "createdAt");


--
-- Name: SubscriptionOrder_provider_providerCreatedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SubscriptionOrder_provider_providerCreatedAt_idx" ON public."SubscriptionOrder" USING btree (provider, "providerCreatedAt");


--
-- Name: SubscriptionOrder_provider_providerTransactionId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "SubscriptionOrder_provider_providerTransactionId_key" ON public."SubscriptionOrder" USING btree (provider, "providerTransactionId");


--
-- Name: SubscriptionOrder_provider_status_expiresAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SubscriptionOrder_provider_status_expiresAt_idx" ON public."SubscriptionOrder" USING btree (provider, status, "expiresAt");


--
-- Name: Subscription_organizationId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Subscription_organizationId_key" ON public."Subscription" USING btree ("organizationId");


--
-- Name: Subscription_status_endsAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Subscription_status_endsAt_idx" ON public."Subscription" USING btree (status, "endsAt");


--
-- Name: TeacherPayroll_organizationId_branchId_periodStart_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TeacherPayroll_organizationId_branchId_periodStart_idx" ON public."TeacherPayroll" USING btree ("organizationId", "branchId", "periodStart");


--
-- Name: TeacherPayroll_organizationId_periodStart_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TeacherPayroll_organizationId_periodStart_status_idx" ON public."TeacherPayroll" USING btree ("organizationId", "periodStart", status);


--
-- Name: TeacherPayroll_organizationId_teacherId_periodStart_scopeKe_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "TeacherPayroll_organizationId_teacherId_periodStart_scopeKe_key" ON public."TeacherPayroll" USING btree ("organizationId", "teacherId", "periodStart", "scopeKey");


--
-- Name: TeacherSalaryProfile_organizationId_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TeacherSalaryProfile_organizationId_isActive_idx" ON public."TeacherSalaryProfile" USING btree ("organizationId", "isActive");


--
-- Name: TeacherSalaryProfile_organizationId_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "TeacherSalaryProfile_organizationId_userId_key" ON public."TeacherSalaryProfile" USING btree ("organizationId", "userId");


--
-- Name: TrialLesson_organizationId_startsAt_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TrialLesson_organizationId_startsAt_status_idx" ON public."TrialLesson" USING btree ("organizationId", "startsAt", status);


--
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- Name: User_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "User_isActive_idx" ON public."User" USING btree ("isActive");


--
-- Name: WebhookEvent_processedAt_failedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "WebhookEvent_processedAt_failedAt_idx" ON public."WebhookEvent" USING btree ("processedAt", "failedAt");


--
-- Name: WebhookEvent_provider_externalEventId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "WebhookEvent_provider_externalEventId_key" ON public."WebhookEvent" USING btree (provider, "externalEventId");


--
-- Name: WebhookEvent_provider_receivedAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "WebhookEvent_provider_receivedAt_idx" ON public."WebhookEvent" USING btree (provider, "receivedAt");


--
-- Name: AiAgentSettings AiAgentSettings_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiAgentSettings"
    ADD CONSTRAINT "AiAgentSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AiApiUsage AiApiUsage_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiApiUsage"
    ADD CONSTRAINT "AiApiUsage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AiConversation AiConversation_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiConversation"
    ADD CONSTRAINT "AiConversation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AiConversation AiConversation_leadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiConversation"
    ADD CONSTRAINT "AiConversation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AiConversation AiConversation_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiConversation"
    ADD CONSTRAINT "AiConversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AiMessage AiMessage_conversationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AiMessage"
    ADD CONSTRAINT "AiMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES public."AiConversation"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Attendance Attendance_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Attendance"
    ADD CONSTRAINT "Attendance_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."StudyGroup"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Attendance Attendance_markedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Attendance"
    ADD CONSTRAINT "Attendance_markedById_fkey" FOREIGN KEY ("markedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Attendance Attendance_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Attendance"
    ADD CONSTRAINT "Attendance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Attendance Attendance_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Attendance"
    ADD CONSTRAINT "Attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AuditLog AuditLog_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AuditLog AuditLog_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AutomationRule AutomationRule_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationRule"
    ADD CONSTRAINT "AutomationRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AutomationRun AutomationRun_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationRun"
    ADD CONSTRAINT "AutomationRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AutomationRun AutomationRun_ruleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationRun"
    ADD CONSTRAINT "AutomationRun_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES public."AutomationRule"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AutomationSettings AutomationSettings_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AutomationSettings"
    ADD CONSTRAINT "AutomationSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Branch Branch_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Branch"
    ADD CONSTRAINT "Branch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CalendarEvent CalendarEvent_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CalendarEvent"
    ADD CONSTRAINT "CalendarEvent_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: CalendarEvent CalendarEvent_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CalendarEvent"
    ADD CONSTRAINT "CalendarEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: CalendarEvent CalendarEvent_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CalendarEvent"
    ADD CONSTRAINT "CalendarEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Campaign Campaign_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Campaign"
    ADD CONSTRAINT "Campaign_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CourseSubject CourseSubject_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CourseSubject"
    ADD CONSTRAINT "CourseSubject_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: CourseSubject CourseSubject_subjectId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CourseSubject"
    ADD CONSTRAINT "CourseSubject_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES public."Subject"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Course Course_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Course"
    ADD CONSTRAINT "Course_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Course Course_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Course"
    ADD CONSTRAINT "Course_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Enrollment Enrollment_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Enrollment"
    ADD CONSTRAINT "Enrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Enrollment Enrollment_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Enrollment"
    ADD CONSTRAINT "Enrollment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."StudyGroup"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Enrollment Enrollment_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Enrollment"
    ADD CONSTRAINT "Enrollment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Enrollment Enrollment_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Enrollment"
    ADD CONSTRAINT "Enrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ExamResult ExamResult_examId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExamResult"
    ADD CONSTRAINT "ExamResult_examId_fkey" FOREIGN KEY ("examId") REFERENCES public."Exam"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ExamResult ExamResult_gradedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExamResult"
    ADD CONSTRAINT "ExamResult_gradedById_fkey" FOREIGN KEY ("gradedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ExamResult ExamResult_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExamResult"
    ADD CONSTRAINT "ExamResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Exam Exam_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Exam Exam_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Exam Exam_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Exam Exam_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."StudyGroup"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Exam Exam_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Exam"
    ADD CONSTRAINT "Exam_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ExpenseRecurringRule ExpenseRecurringRule_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExpenseRecurringRule"
    ADD CONSTRAINT "ExpenseRecurringRule_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ExpenseRecurringRule ExpenseRecurringRule_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExpenseRecurringRule"
    ADD CONSTRAINT "ExpenseRecurringRule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ExpenseRecurringRule ExpenseRecurringRule_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ExpenseRecurringRule"
    ADD CONSTRAINT "ExpenseRecurringRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Expense Expense_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Expense Expense_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Expense Expense_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Expense Expense_payrollId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_payrollId_fkey" FOREIGN KEY ("payrollId") REFERENCES public."TeacherPayroll"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Expense Expense_recurringRuleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Expense"
    ADD CONSTRAINT "Expense_recurringRuleId_fkey" FOREIGN KEY ("recurringRuleId") REFERENCES public."ExpenseRecurringRule"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: HomeworkSubmission HomeworkSubmission_homeworkId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."HomeworkSubmission"
    ADD CONSTRAINT "HomeworkSubmission_homeworkId_fkey" FOREIGN KEY ("homeworkId") REFERENCES public."Homework"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: HomeworkSubmission HomeworkSubmission_reviewedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."HomeworkSubmission"
    ADD CONSTRAINT "HomeworkSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: HomeworkSubmission HomeworkSubmission_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."HomeworkSubmission"
    ADD CONSTRAINT "HomeworkSubmission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Homework Homework_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Homework"
    ADD CONSTRAINT "Homework_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Homework Homework_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Homework"
    ADD CONSTRAINT "Homework_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."StudyGroup"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Homework Homework_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Homework"
    ADD CONSTRAINT "Homework_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: IntegrationConnection IntegrationConnection_connectedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntegrationConnection"
    ADD CONSTRAINT "IntegrationConnection_connectedById_fkey" FOREIGN KEY ("connectedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: IntegrationConnection IntegrationConnection_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntegrationConnection"
    ADD CONSTRAINT "IntegrationConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: LeadActivity LeadActivity_actorUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadActivity"
    ADD CONSTRAINT "LeadActivity_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: LeadActivity LeadActivity_leadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadActivity"
    ADD CONSTRAINT "LeadActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: LeadActivity LeadActivity_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LeadActivity"
    ADD CONSTRAINT "LeadActivity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Lead Lead_assignedToId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Lead Lead_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Lead Lead_campaignId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES public."Campaign"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Lead Lead_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Lead Lead_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Lead"
    ADD CONSTRAINT "Lead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: LearningMaterial LearningMaterial_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: LearningMaterial LearningMaterial_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: LearningMaterial LearningMaterial_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."StudyGroup"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: LearningMaterial LearningMaterial_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: LearningMaterial LearningMaterial_subjectId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LearningMaterial"
    ADD CONSTRAINT "LearningMaterial_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES public."Subject"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Membership Membership_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Membership"
    ADD CONSTRAINT "Membership_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Membership Membership_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Membership"
    ADD CONSTRAINT "Membership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Membership Membership_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Membership"
    ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payment Payment_enrollmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES public."Enrollment"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Payment Payment_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Payment Payment_receivedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Payment Payment_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: RefreshToken RefreshToken_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RefreshToken"
    ADD CONSTRAINT "RefreshToken_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RefreshToken RefreshToken_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RefreshToken"
    ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Student Student_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Student"
    ADD CONSTRAINT "Student_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Student Student_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Student"
    ADD CONSTRAINT "Student_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Student Student_sourceLeadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Student"
    ADD CONSTRAINT "Student_sourceLeadId_fkey" FOREIGN KEY ("sourceLeadId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: StudyGroup StudyGroup_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StudyGroup"
    ADD CONSTRAINT "StudyGroup_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: StudyGroup StudyGroup_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StudyGroup"
    ADD CONSTRAINT "StudyGroup_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: StudyGroup StudyGroup_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StudyGroup"
    ADD CONSTRAINT "StudyGroup_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: StudyGroup StudyGroup_teacherId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."StudyGroup"
    ADD CONSTRAINT "StudyGroup_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Subject Subject_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subject"
    ADD CONSTRAINT "Subject_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Subject Subject_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subject"
    ADD CONSTRAINT "Subject_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SubscriptionOrder SubscriptionOrder_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionOrder"
    ADD CONSTRAINT "SubscriptionOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: SubscriptionOrder SubscriptionOrder_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionOrder"
    ADD CONSTRAINT "SubscriptionOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SubscriptionOrder SubscriptionOrder_subscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SubscriptionOrder"
    ADD CONSTRAINT "SubscriptionOrder_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."Subscription"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Subscription Subscription_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Subscription"
    ADD CONSTRAINT "Subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TeacherPayroll TeacherPayroll_approvedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TeacherPayroll TeacherPayroll_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TeacherPayroll TeacherPayroll_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TeacherPayroll TeacherPayroll_paidById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_paidById_fkey" FOREIGN KEY ("paidById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TeacherPayroll TeacherPayroll_teacherId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherPayroll"
    ADD CONSTRAINT "TeacherPayroll_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TeacherSalaryProfile TeacherSalaryProfile_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherSalaryProfile"
    ADD CONSTRAINT "TeacherSalaryProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TeacherSalaryProfile TeacherSalaryProfile_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TeacherSalaryProfile"
    ADD CONSTRAINT "TeacherSalaryProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TrialLesson TrialLesson_branchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES public."Branch"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TrialLesson TrialLesson_courseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES public."Course"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TrialLesson TrialLesson_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TrialLesson TrialLesson_leadId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES public."Lead"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: TrialLesson TrialLesson_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TrialLesson TrialLesson_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrialLesson"
    ADD CONSTRAINT "TrialLesson_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public."Student"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: WebhookEvent WebhookEvent_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."WebhookEvent"
    ADD CONSTRAINT "WebhookEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--
