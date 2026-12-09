import { useEffect, useState } from 'react'
import { getPasswordPolicy, loadPasswordBlocklist } from './passwordPolicy'

export default function usePasswordPolicy(password, enabled = true) {
  const [blocklist, setBlocklist] = useState({ status: 'loading' })

  useEffect(() => {
    if (!enabled) return
    let active = true
    loadPasswordBlocklist().then(
      (data) => {
        if (active) setBlocklist({ status: 'ready', data })
      },
      () => {
        if (active) setBlocklist({ status: 'unavailable' })
      },
    )
    return () => { active = false }
  }, [enabled])

  return getPasswordPolicy(password, blocklist)
}
