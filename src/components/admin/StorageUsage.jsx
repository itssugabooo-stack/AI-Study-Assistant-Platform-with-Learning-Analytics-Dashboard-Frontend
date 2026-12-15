import { Timeline } from './AdminCharts'
import { decimal } from './metrics'

function bytes(value) {
  if (value == null) return 'Unknown'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const power = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(value, 1)) / 10))
  return decimal.format(value / 1024 ** power) + ' ' + units[power]
}

export function StorageUsage({ report }) {
  const complete = report.measured_count === report.file_count
  const percent = complete ? report.utilization_percent : null
  const threshold = percent >= 90 ? 'Critical' : percent >= 80 ? 'Warning' : null
  const history = report.history
  return (
    <div className="adm-storage">
      <p className="sp-muted">{report.measured_count} of {report.file_count} registered PDFs measured</p>
      <dl className="adm-facts">
        <div>
          <dt>{complete ? 'Space used' : 'Measured files only'}</dt>
          <dd>{complete ? bytes(report.used_bytes) : report.measured_count ? bytes(report.measured_bytes) : 'Unknown'}</dd>
        </div>
        <div><dt>Average file size</dt><dd>{complete && report.file_count ? bytes(report.average_bytes) : 'N/A'}</dd></div>
        <div><dt>PDF quota</dt><dd>{bytes(report.quota_bytes)}</dd></div>
        {percent != null && <div><dt>Available</dt><dd>{bytes(Math.max(0, report.quota_bytes - report.used_bytes))}</dd></div>}
      </dl>
      {!complete && <p className="adm-caption">Total usage is unavailable until all file sizes are known.</p>}
      {percent != null && <div className="adm-quota" data-level={threshold}>
        <div><b>{decimal.format(percent)}% used</b>{threshold && <strong>{threshold}</strong>}</div>
        <progress max="100" value={Math.min(percent, 100)} aria-label="PDF storage utilization" />
      </div>}
      {report.measured_at && <p className="adm-caption">Measured {new Date(report.measured_at).toLocaleString()}</p>}
      {history.length > 1
        ? <Timeline days={history} label="storage snapshots" field="used_bytes" kind="line" format={bytes}
            total={history.at(-1).used_bytes} allowZero />
        : <p className="adm-caption">{history.length ? 'One storage snapshot recorded.' : 'No complete storage snapshots yet.'}</p>}
      {history.length > 1 && <small className="adm-caption">Recorded snapshots only, by UTC date</small>}
    </div>
  )
}
