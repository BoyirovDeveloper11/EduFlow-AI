import { apiRequest } from './api';

export interface ReportFilters {
  from: string;
  to: string;
  groupId?: string;
  courseId?: string;
  teacherId?: string;
}

export interface ReportGroupOption {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  teacherId: string | null;
  teacherName: string | null;
  isActive: boolean;
}

export interface ReportData {
  from: string;
  to: string;
  currency: string;
  cards: {
    activeStudents: number;
    newStudents: number;
    activeGroups: number;
    activeEnrollments: number;
    newLeads: number;
    convertedLeads: number;
    revenue: number;
    paymentCount: number;
    outstanding: number;
    cumulativeExpected: number;
    unpricedEnrollments: number;
  };
  attendance: {
    present: number;
    late: number;
    absent: number;
    excused: number;
    total: number;
    rate: number;
  };
  trend: Array<{
    date: string;
    revenue: number;
    paymentCount: number;
    attendanceCount: number;
    attendedCount: number;
  }>;
  groups: Array<{
    id: string;
    name: string;
    courseName: string;
    teacherName: string;
    isActive: boolean;
    activeStudents: number;
    revenue: number;
    outstanding: number;
    attendanceCount: number;
    attendanceRate: number;
  }>;
  filters: {
    groups: ReportGroupOption[];
    courses: Array<{ id: string; name: string }>;
    teachers: Array<{ id: string; fullName: string }>;
  };
}

export async function fetchReportOverview(filters: ReportFilters, signal?: AbortSignal) {
  const params = new URLSearchParams({ from: filters.from, to: filters.to });
  if (filters.groupId) params.set('groupId', filters.groupId);
  if (filters.courseId) params.set('courseId', filters.courseId);
  if (filters.teacherId) params.set('teacherId', filters.teacherId);
  const response = await apiRequest<{ data: ReportData }>(`/api/reports/overview?${params.toString()}`, { signal });
  return response.data;
}
