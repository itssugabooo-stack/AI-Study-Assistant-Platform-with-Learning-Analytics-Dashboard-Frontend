import { apiGet, apiPatch } from './client'

export const ADMIN_PAGE_SIZE = 20
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function getAdminStats({ signal, timezone = localZone, days } = {}) {
  const params = new URLSearchParams({ timezone })
  if (days) params.set('days', days)
  return apiGet(`/admin/stats?${params}`, { signal })
}

export function getAdminHealth({ signal } = {}) {
  return apiGet('/admin/health', { signal })
}

export function getAdminStorage({ signal, days = 30 } = {}) {
  return apiGet(`/admin/storage?${new URLSearchParams({ days })}`, { signal })
}

function pageParams(offset, query) {
  const params = new URLSearchParams({ limit: ADMIN_PAGE_SIZE, offset })
  if (query) params.set('q', query)
  return params
}

export function getAdminStudents({ query, status, sort, order, offset = 0, signal } = {}) {
  const params = pageParams(offset, query)
  if (status) params.set('status', status)
  if (sort) params.set('sort', sort)
  if (order) params.set('order', order)
  return apiGet(`/admin/students?${params}`, { signal })
}

export function updateStudentStatus(id, isActive, options) {
  return apiPatch(`/admin/students/${id}/status`, { is_active: isActive }, options)
}

export function getAdminActions({
  query, action, fromDate, toDate, timezone = localZone, offset = 0, signal,
} = {}) {
  const params = pageParams(offset, query)
  if (action) params.set('action', action)
  if (fromDate) params.set('from_date', fromDate)
  if (toDate) params.set('to_date', toDate)
  params.set('timezone', timezone)
  return apiGet(`/admin/actions?${params}`, { signal })
}
