import { apiRequest } from './api';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface AttendanceGroupOption {
  id: string;
  name: string;
  isActive: boolean;
  course: { id: string; name: string };
  studentCount: number;
}

export interface AttendanceStudentItem {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  attendance: {
    id: string;
    status: AttendanceStatus;
    note: string | null;
  } | null;
}

export interface AttendanceSession {
  group: {
    id: string;
    name: string;
    isActive: boolean;
    teacherId: string | null;
    course: { id: string; name: string };
  };
  sessionDate: string;
  students: AttendanceStudentItem[];
}

export interface AttendancePeriodSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  sessions: number;
}

export interface AttendanceSummary {
  daily: AttendancePeriodSummary;
  weekly: AttendancePeriodSummary;
  monthly: AttendancePeriodSummary;
}

export async function fetchAttendanceGroups() {
  const response = await apiRequest<{ data: AttendanceGroupOption[] }>('/api/attendance/groups');
  return response.data;
}

export async function fetchAttendanceSession(groupId: string, date: string) {
  const params = new URLSearchParams({ groupId, date });
  const response = await apiRequest<{ data: AttendanceSession }>(`/api/attendance/session?${params.toString()}`);
  return response.data;
}

export async function fetchAttendanceSummary(groupId: string, date: string) {
  const params = new URLSearchParams({ groupId, date });
  const response = await apiRequest<{ data: AttendanceSummary }>(`/api/attendance/summary?${params.toString()}`);
  return response.data;
}

export async function saveAttendanceSession(input: {
  groupId: string;
  date: string;
  records: Array<{ studentId: string; status: AttendanceStatus; note?: string }>;
}) {
  const response = await apiRequest<{ data: { savedCount: number; sessionDate: string } }>('/api/attendance/session', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return response.data;
}
