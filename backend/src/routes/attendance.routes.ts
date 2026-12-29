import { AttendanceStatus, EnrollmentStatus, OrgRole, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const attendanceRoles = requirePermission('attendance.access');
const statusSchema = z.nativeEnum(AttendanceStatus);

const sessionQuerySchema = z.object({
  groupId: z.string().cuid(),
  date: z.string().date(),
});

const saveSessionSchema = z.object({
  groupId: z.string().cuid(),
  date: z.string().date(),
  records: z.array(z.object({
    studentId: z.string().cuid(),
    status: statusSchema,
    note: z.string().trim().max(500).optional(),
  })).min(1).max(100),
}).superRefine((value, context) => {
  const studentIds = value.records.map((record) => record.studentId);
  if (new Set(studentIds).size !== studentIds.length) {
    context.addIssue({
      code: 'custom',
      path: ['records'],
      message: 'Bir o‘quvchi davomat ro‘yxatida bir martadan ortiq ko‘rsatilmasligi kerak.',
    });
  }
});

function dateAtUtcMidnight(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function nextUtcDay(value: Date) {
  const next = new Date(value);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

function startOfUtcWeek(value: Date) {
  const start = new Date(value);
  const day = start.getUTCDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  start.setUTCDate(start.getUTCDate() - daysSinceMonday);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function startOfUtcMonth(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function startOfNextUtcMonth(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 1));
}

async function findAccessibleGroup(groupId: string, organizationId: string, userId: string, role: OrgRole, branchId: string | null) {
  const group = await prisma.studyGroup.findFirst({
    where: {
      id: groupId,
      organizationId,
      ...(branchId ? { branchId } : {}),
        ...(role === OrgRole.TEACHER ? { teacherId: userId } : {}),
    },
    select: {
      id: true,
      name: true,
      isActive: true,
      teacherId: true,
      branchId: true,
      course: { select: { id: true, name: true } },
    },
  });

  if (!group) {
    throw new HttpError(404, 'Guruh topilmadi yoki sizga ushbu guruh uchun ruxsat berilmagan.', 'GROUP_NOT_FOUND');
  }

  return group;
}

async function summarizeRange(
  organizationId: string,
  groupId: string,
  start: Date,
  endExclusive: Date,
  branchId: string | null,
) {
  const where = {
    organizationId,
    groupId,
    ...(branchId ? { student: { branchId } } : {}),
    sessionDate: { gte: start, lt: endExclusive },
  };

  const [counts, sessionDays] = await Promise.all([
    prisma.attendance.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    }),
    prisma.attendance.findMany({
      where,
      select: { sessionDate: true },
      distinct: ['sessionDate'],
    }),
  ]);

  const result = {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    sessions: sessionDays.length,
  };

  for (const item of counts) {
    const count = item._count._all;
    result.total += count;
    if (item.status === AttendanceStatus.PRESENT) result.present = count;
    if (item.status === AttendanceStatus.ABSENT) result.absent = count;
    if (item.status === AttendanceStatus.LATE) result.late = count;
    if (item.status === AttendanceStatus.EXCUSED) result.excused = count;
  }

  return result;
}

// Groups the current user may take attendance for. Teachers only see their own groups.
router.get('/groups', attendanceRoles, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    const groups = await prisma.studyGroup.findMany({
      where: {
        organizationId,
        ...(req.auth!.branchId ? { branchId: req.auth!.branchId } : {}),
        ...(role === OrgRole.TEACHER ? { teacherId: userId } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      take: 300,
      select: {
        id: true,
        name: true,
        isActive: true,
        course: { select: { id: true, name: true } },
        _count: {
          select: {
            enrollments: { where: { organizationId, status: EnrollmentStatus.ACTIVE, ...(req.auth!.branchId ? { student: { branchId: req.auth!.branchId } } : {}) } },
          },
        },
      },
    });

    res.json({
      data: groups.map((group) => ({
        id: group.id,
        name: group.name,
        isActive: group.isActive,
        course: group.course,
        studentCount: group._count.enrollments,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Returns the roster and saved attendance for a specific group/date.
router.get('/session', attendanceRoles, async (req, res, next) => {
  try {
    const query = sessionQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const group = await findAccessibleGroup(
      query.groupId,
      organizationId,
      req.auth!.userId,
      req.auth!.role,
      req.auth!.branchId,
    );
    const sessionDate = dateAtUtcMidnight(query.date);
    const nextDay = nextUtcDay(sessionDate);

    const [enrollments, savedAttendance] = await Promise.all([
      prisma.enrollment.findMany({
        where: {
          organizationId,
          groupId: group.id,
          status: EnrollmentStatus.ACTIVE,
          ...(group.branchId ? { student: { branchId: group.branchId } } : {}),
          startedAt: { lt: nextDay },
          OR: [{ endedAt: null }, { endedAt: { gte: sessionDate } }],
        },
        orderBy: { student: { fullName: 'asc' } },
        select: {
          student: {
            select: { id: true, fullName: true, phone: true, status: true },
          },
        },
      }),
      prisma.attendance.findMany({
        where: { organizationId, groupId: group.id, sessionDate, ...(group.branchId ? { student: { branchId: group.branchId } } : {}) },
        include: {
          student: {
            select: { id: true, fullName: true, phone: true, status: true },
          },
        },
      }),
    ]);

    const students = new Map<string, {
      id: string;
      fullName: string;
      phone: string;
      status: string;
      attendance: { id: string; status: AttendanceStatus; note: string | null } | null;
    }>();

    for (const enrollment of enrollments) {
      students.set(enrollment.student.id, {
        ...enrollment.student,
        attendance: null,
      });
    }

    // Include historical attendance even when a student has since left the group.
    for (const record of savedAttendance) {
      students.set(record.student.id, {
        ...record.student,
        attendance: {
          id: record.id,
          status: record.status,
          note: record.note,
        },
      });
    }

    const roster = [...students.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, 'uz'));

    res.json({
      data: {
        group,
        sessionDate: query.date,
        students: roster,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Daily, weekly (Monday-Sunday), and monthly attendance summaries for the selected group.
router.get('/summary', attendanceRoles, async (req, res, next) => {
  try {
    const query = sessionQuerySchema.parse(req.query);
    const organizationId = req.auth!.organizationId;
    const group = await findAccessibleGroup(
      query.groupId,
      organizationId,
      req.auth!.userId,
      req.auth!.role,
      req.auth!.branchId,
    );

    const selectedDate = dateAtUtcMidnight(query.date);
    const dailyStart = selectedDate;
    const dailyEnd = nextUtcDay(selectedDate);
    const weeklyStart = startOfUtcWeek(selectedDate);
    const weeklyEnd = new Date(weeklyStart);
    weeklyEnd.setUTCDate(weeklyEnd.getUTCDate() + 7);
    const monthlyStart = startOfUtcMonth(selectedDate);
    const monthlyEnd = startOfNextUtcMonth(selectedDate);

    const [daily, weekly, monthly] = await Promise.all([
      summarizeRange(organizationId, group.id, dailyStart, dailyEnd, group.branchId),
      summarizeRange(organizationId, group.id, weeklyStart, weeklyEnd, group.branchId),
      summarizeRange(organizationId, group.id, monthlyStart, monthlyEnd, group.branchId),
    ]);

    res.json({ data: { daily, weekly, monthly } });
  } catch (error) {
    next(error);
  }
});

// Saves or edits the selected session. Only students enrolled in this group (or
// already recorded for this exact historical session) may be submitted.
router.put('/session', attendanceRoles, async (req, res, next) => {
  try {
    const body = saveSessionSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    const userId = req.auth!.userId;
    const group = await findAccessibleGroup(body.groupId, organizationId, userId, req.auth!.role, req.auth!.branchId);
    const sessionDate = dateAtUtcMidnight(body.date);
    const nextDay = nextUtcDay(sessionDate);

    const [enrolledStudents, existingRecords] = await Promise.all([
      prisma.enrollment.findMany({
        where: {
          organizationId,
          groupId: group.id,
          status: EnrollmentStatus.ACTIVE,
          ...(group.branchId ? { student: { branchId: group.branchId } } : {}),
          startedAt: { lt: nextDay },
          OR: [{ endedAt: null }, { endedAt: { gte: sessionDate } }],
        },
        select: { studentId: true },
      }),
      prisma.attendance.findMany({
        where: { organizationId, groupId: group.id, sessionDate, ...(group.branchId ? { student: { branchId: group.branchId } } : {}) },
        select: { studentId: true },
      }),
    ]);

    const allowedStudentIds = new Set([
      ...enrolledStudents.map((item) => item.studentId),
      ...existingRecords.map((item) => item.studentId),
    ]);
    const invalidStudent = body.records.find((record) => !allowedStudentIds.has(record.studentId));
    if (invalidStudent) {
      throw new HttpError(400, 'Ro‘yxatdagi o‘quvchilardan biri ushbu guruhga tegishli emas.', 'STUDENT_NOT_IN_GROUP');
    }

    const savedCount = await prisma.$transaction(async (tx) => {
      let count = 0;
      for (const record of body.records) {
        await tx.attendance.upsert({
          where: {
            organizationId_studentId_groupId_sessionDate: {
              organizationId,
              studentId: record.studentId,
              groupId: group.id,
              sessionDate,
            },
          },
          create: {
            organizationId,
            studentId: record.studentId,
            groupId: group.id,
            markedById: userId,
            sessionDate,
            status: record.status,
            note: record.note?.trim() || null,
          },
          update: {
            markedById: userId,
            status: record.status,
            note: record.note?.trim() || null,
          },
        });
        count += 1;
      }
      return count;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId,
        branchId: group.branchId ?? req.auth!.branchId,
        actorRole: req.auth!.role,
        action: 'ATTENDANCE_SESSION_SAVED',
        entityType: 'Attendance',
        entityId: group.id,
        metadata: {
          groupId: group.id,
          sessionDate: body.date,
          recordsCount: savedCount,
        },
      },
    });

    res.json({ data: { savedCount, sessionDate: body.date } });
  } catch (error) {
    next(error);
  }
});

export default router;
