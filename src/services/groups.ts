import { apiRequest } from './api';

export interface GroupScheduleSlot {
  day: number;
  startTime: string;
  endTime: string;
}

export interface GroupCourseOption {
  id: string;
  name: string;
  price: string | number;
  currency: string;
}

export interface GroupBranchOption {
  id: string;
  name: string;
}

export interface GroupTeacherOption {
  id: string;
  fullName: string;
  email: string;
}

export interface GroupEnrollmentItem {
  id: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  monthlyFee: string | number;
  student: {
    id: string;
    fullName: string;
    phone: string;
    status: string;
  };
}

export interface StudyGroupItem {
  id: string;
  organizationId: string;
  branchId: string | null;
  courseId: string;
  teacherId: string | null;
  name: string;
  capacity: number;
  startsOn: string | null;
  endsOn: string | null;
  schedule: GroupScheduleSlot[] | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  course: { id: string; name: string; price: string | number; currency: string };
  branch: GroupBranchOption | null;
  teacher: GroupTeacherOption | null;
  enrollments: GroupEnrollmentItem[];
  studentCount: number;
}

export interface GroupOptions {
  courses: GroupCourseOption[];
  branches: GroupBranchOption[];
  teachers: GroupTeacherOption[];
}

export interface AvailableGroupStudent {
  id: string;
  fullName: string;
  phone: string;
  hasCourseEnrollment: boolean;
}

export interface GroupInput {
  name: string;
  courseId: string;
  branchId: string | null;
  teacherId: string | null;
  capacity: number;
  startsOn: string | null;
  endsOn: string | null;
  schedule: GroupScheduleSlot[];
  coursePrice: number;
}

export async function fetchGroups() {
  const response = await apiRequest<{ data: StudyGroupItem[] }>('/api/groups');
  return response.data;
}

export async function fetchGroupOptions() {
  const response = await apiRequest<{ data: GroupOptions }>('/api/groups/options');
  return response.data;
}

export async function fetchAvailableGroupStudents(groupId: string) {
  const response = await apiRequest<{ data: AvailableGroupStudent[] }>(
    `/api/groups/available-students?groupId=${encodeURIComponent(groupId)}`,
  );
  return response.data;
}

export async function createGroup(input: GroupInput) {
  const response = await apiRequest<{ data: StudyGroupItem }>('/api/groups', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateGroup(groupId: string, input: Partial<GroupInput> & { isActive?: boolean }) {
  const response = await apiRequest<{ data: StudyGroupItem }>(`/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function addStudentToGroup(groupId: string, studentId: string) {
  const response = await apiRequest<{ data: GroupEnrollmentItem }>(`/api/groups/${encodeURIComponent(groupId)}/students`, {
    method: 'POST',
    body: JSON.stringify({ studentId }),
  });
  return response.data;
}

export async function removeStudentFromGroup(groupId: string, studentId: string) {
  const response = await apiRequest<{ data: { removed: boolean } }>(
    `/api/groups/${encodeURIComponent(groupId)}/students/${encodeURIComponent(studentId)}`,
    { method: 'DELETE' },
  );
  return response.data;
}

export async function archiveGroup(groupId: string) {
  return apiRequest<{ data: { archived: boolean; groupId: string } }>(`/api/groups/${encodeURIComponent(groupId)}`, { method: 'DELETE' });
}
