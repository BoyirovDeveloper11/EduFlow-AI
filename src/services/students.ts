import { apiRequest } from './api';

export type StudentStatus = 'ACTIVE' | 'PAUSED' | 'GRADUATED' | 'LEFT';

export interface StudentEnrollment {
  id: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  monthlyFee: string | number;
  currency: string;
  baseMonthlyFee?: string | number | null;
  discountType?: 'PERCENT' | 'AMOUNT' | null;
  discountValue?: string | number | null;
  discountAmount?: string | number | null;
  course: { id: string; name: string; currency: string };
  group: { id: string; name: string } | null;
}

export interface StudentItem {
  id: string;
  organizationId: string;
  branchId: string | null;
  sourceLeadId: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  status: StudentStatus;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
  branch: { id: string; name: string } | null;
  enrollments: StudentEnrollment[];
  paymentCount: number;
}

export interface CreateStudentInput {
  fullName: string;
  phone: string;
  email?: string;
  guardianName?: string;
  guardianPhone?: string;
  courseId?: string;
  discountType?: 'PERCENT' | 'AMOUNT';
  discountValue?: number;
}

export interface UpdateStudentInput extends Partial<CreateStudentInput> {
  status?: StudentStatus;
}

export async function fetchStudents() {
  const response = await apiRequest<{ data: StudentItem[]; meta: { total: number; totalPages: number } }>(
    '/api/students?page=1&limit=100',
  );
  return response.data;
}

export async function createStudent(input: CreateStudentInput) {
  const response = await apiRequest<{ data: StudentItem }>('/api/students', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateStudent(studentId: string, input: UpdateStudentInput) {
  const response = await apiRequest<{ data: StudentItem }>(`/api/students/${encodeURIComponent(studentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function convertLeadToStudent(leadId: string) {
  const response = await apiRequest<{
    data: { student: StudentItem; enrollment: StudentEnrollment | null };
  }>(`/api/students/from-lead/${encodeURIComponent(leadId)}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return response.data;
}

export async function archiveStudent(studentId: string) {
  return apiRequest<{ data: { archived: boolean; studentId: string } }>(`/api/students/${encodeURIComponent(studentId)}`, { method: 'DELETE' });
}
