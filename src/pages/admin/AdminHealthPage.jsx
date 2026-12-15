import { Activity, Cloud, Cpu, Database, Mail } from 'lucide-react'
import { getAdminHealth } from '../../api/admin'
import useResource from '../../useResource'
import ResourceState from '../../components/ResourceState'
import RouteLink from '../../components/RouteLink'
import { adminPaths } from '../../routes'

const providers = {
  api: ['FastAPI', Activity], database: ['PostgreSQL', Database],
  storage: ['Supabase Storage', Cloud], gemini: ['Gemini AI', Cpu], brevo: ['Brevo email', Mail],
}
const labels = { healthy: 'Healthy', degraded: 'Degraded', unavailable: 'Unavailable', unknown: 'Unknown' }
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function Services({ services, compact = false }) {
  return (
    <ul className={'adm-services' + (compact ? ' is-compact' : '')}>
      {services.map(service => {
        const [name, Icon] = providers[service.key]
        return (
          <li key={service.key}>
            <div className="adm-provider"><Icon aria-hidden="true" size={17} />{name}</div>
            {!compact && <div className="adm-evidence">
              {service.detail}
              {service.checked_at ? <time dateTime={service.checked_at}>Last checked {timestamp.format(new Date(service.checked_at))}</time>
                : <span>No recent measurement</span>}
            </div>}
            <span className="adm-state" data-status={service.status}>{labels[service.status]}</span>
          </li>
        )
      })}
    </ul>
  )
}

export default function AdminHealthPage({ compact = false }) {
  const health = useResource(getAdminHealth)
  return (
    <section>
      {compact ? <div className="adm-section-title"><h2>System health</h2>
        <RouteLink to={adminPaths.health}>View details</RouteLink></div>
        : <p className="sp-muted">Provider status reflects observed requests in the last 24 hours.</p>}
      <ResourceState resource={health} loading="Loading service status..." failure="We could not check service status." />
      {health.data && <Services services={health.data.services} compact={compact} />}
    </section>
  )
}
