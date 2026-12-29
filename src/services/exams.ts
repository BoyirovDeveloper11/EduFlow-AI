import { apiRequest } from './api';

export type ExamStatus = 'DRAFT' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface ExamItem {
  id: string;
  organizationId: string;
  branchId: string | null;
  groupId: string;
  courseId: string;
  title: string;
  description: string | null;
  startsAt: string;
  durationMinutes: number;
  maxScore: number;
  passingScore: number;
  status: ExamStatus;
  createdAt: string;
  updatedAt: string;
  group: {
    id: string;
    name: string;
    teacher: { id: string; fullName: string } | null;
    course: { id: string; name: string };
  };
  branch: { id: string; name: string } | null;
  resultsCount: number;
  averageScore: number | null;
  passedCount: number;
  failedCount: number;
}

export interface ExamInput {
  groupId: string;
  title: string;
  description: string | null;
  startsAt: string;
  durationMinutes: number;
  maxScore: number;
  passingScore: number;
  status: ExamStatus;
}

export interface ExamRosterStudent {
  id: string;
  fullName: string;
  phone: string;
  result: null | {
    id: string;
    score: number;
    feedback: string | null;
    gradedAt: string;
    gradedBy: { id: string; fullName: string } | null;
  };
}

export interface ExamRoster {
  exam: {
    id: string;
    title: string;
    group: { id: string; name: string; course: { id: string; name: string } };
    startsAt: string;
    maxScore: number;
    passingScore: number;
    status: ExamStatus;
  };
  students: ExamRosterStudent[];
}

export async function fetchExams() {
  const response = await apiRequest<{ data: ExamItem[] }>('/api/exams');
  return response.data;
}

export async function createExam(input: ExamInput) {
  const response = await apiRequest<{ data: ExamItem }>('/api/exams', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateExam(examId: string, input: Partial<Omit<ExamInput, 'groupId'>>) {
  const response = await apiRequest<{ data: Partial<ExamItem> }>(`/api/exams/${encodeURIComponent(examId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return response.data;
}

export async function fetchExamRoster(examId: string) {
  const response = await apiRequest<{ data: ExamRoster }>(`/api/exams/${encodeURIComponent(examId)}/roster`);
  return response.data;
}

export async function saveExamResults(examId: string, records: Array<{ studentId: string; score: number; feedback: string | null }>) {
  const response = await apiRequest<{ data: { savedCount: number } }>(`/api/exams/${encodeURIComponent(examId)}/results`, {
    method: 'PATCH',
    body: JSON.stringify({ records }),
  });
  return response.data;
}
