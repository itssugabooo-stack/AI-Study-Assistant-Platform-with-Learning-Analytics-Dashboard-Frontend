import { getStudyAttemptExport } from './api/studyPlanning'

export async function downloadStudyReport(report, { signal } = {}) {
  const blob = await getStudyAttemptExport({
    days: report.days, documentId: report.document_id, timezone: report.timezone, signal,
  })
  signal?.throwIfAborted()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `study-attempts-${report.start_date}-${report.end_date}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
