import { apiRequest } from './api';

export interface CatalogSubject {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  courseCount?: number;
}

export type CatalogCourseSubject = Pick<CatalogSubject, 'id' | 'name' | 'description' | 'isActive'>;

export interface CatalogCourse {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  price: string | number;
  currency: string;
  durationWeeks: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  subjects: CatalogCourseSubject[];
  groupCount: number;
  enrollmentCount: number;
}

export interface CourseInput {
  name: string;
  description?: string;
  price: number;
  durationWeeks?: number | null;
  subjectIds: string[];
}

export interface SubjectInput {
  name: string;
  description?: string;
}

export async function fetchCatalogCourses() {
  const response = await apiRequest<{ data: CatalogCourse[] }>('/api/catalog/courses');
  return response.data;
}

export async function fetchCatalogSubjects() {
  const response = await apiRequest<{ data: CatalogSubject[] }>('/api/catalog/subjects');
  return response.data;
}

export async function createCatalogCourse(input: CourseInput) {
  const response = await apiRequest<{ data: CatalogCourse }>('/api/catalog/courses', {
    method: 'POST', body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateCatalogCourse(courseId: string, input: Partial<CourseInput> & { isActive?: boolean }) {
  const response = await apiRequest<{ data: CatalogCourse }>(`/api/catalog/courses/${encodeURIComponent(courseId)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

export async function archiveCatalogCourse(courseId: string) {
  return apiRequest<{ data: { archived: boolean } }>(`/api/catalog/courses/${encodeURIComponent(courseId)}`, { method: 'DELETE' });
}

export async function createCatalogSubject(input: SubjectInput) {
  const response = await apiRequest<{ data: CatalogSubject }>('/api/catalog/subjects', {
    method: 'POST', body: JSON.stringify(input),
  });
  return response.data;
}

export async function updateCatalogSubject(subjectId: string, input: Partial<SubjectInput> & { isActive?: boolean }) {
  const response = await apiRequest<{ data: CatalogSubject }>(`/api/catalog/subjects/${encodeURIComponent(subjectId)}`, {
    method: 'PATCH', body: JSON.stringify(input),
  });
  return response.data;
}

export async function archiveCatalogSubject(subjectId: string) {
  return apiRequest<{ data: { archived: boolean } }>(`/api/catalog/subjects/${encodeURIComponent(subjectId)}`, { method: 'DELETE' });
}
