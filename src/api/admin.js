import { apiGet, apiPatch, apiPost } from './client'

export const ADMIN_PAGE_SIZE = 20

export function createReport(report, options) {
  return apiPost('/reports', report, options)
}

export function getMyReports(options) {
  return apiGet('/reports/me', options)
}

export function getAdminStats(options) {
  return apiGet('/admin/stats', options)
}

export function getAdminStudents({ query = '', offset = 0, signal } = {}) {
  const params = new URLSearchParams({ limit: ADMIN_PAGE_SIZE, offset })
  if (query) params.set('q', query)
  return apiGet(`/admin/students?${params}`, { signal })
}

export function updateStudentStatus(id, isActive, options) {
  return apiPatch(`/admin/students/${id}/status`, { is_active: isActive }, options)
}

export function getAdminReports({ status = '', offset = 0, signal } = {}) {
  const params = new URLSearchParams({ limit: ADMIN_PAGE_SIZE, offset })
  if (status) params.set('status', status)
  return apiGet(`/admin/reports?${params}`, { signal })
}

export function decideReport(id, status, reason, options) {
  return apiPatch(`/admin/reports/${id}`, { status, reason }, options)
}
