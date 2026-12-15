const encoder = new TextEncoder()
const formatList = new Intl.ListFormat('en', { type: 'conjunction' })

function hasAsciiSymbol(password) {
  return [...password].some((char) => {
    const code = char.charCodeAt(0)
    return (
      (code >= 33 && code <= 47) ||
      (code >= 58 && code <= 64) ||
      (code >= 91 && code <= 96) ||
      (code >= 123 && code <= 126)
    )
  })
}

export function passwordRequirements(password) {
  return [
    { id: 'length', met: [...password].length >= 8 },
    { id: 'upper', label: 'an uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'a lowercase letter', met: /[a-z]/.test(password) },
    { id: 'digit', label: 'a number', met: /[0-9]/.test(password) },
    { id: 'symbol', label: 'a symbol', met: hasAsciiSymbol(password) },
    { id: 'bytes', met: Boolean(password) && encoder.encode(password).length <= 72 },
  ]
}

export function getPasswordPolicy(password, blocklist) {
  const feedback = (hint, tone = 'neutral', allowed = false) => ({ allowed, tone, hint })
  if (!password) return feedback('Use at least 8 characters with uppercase, lowercase, a number, and a symbol.')

  const missing = passwordRequirements(password).filter(({ met }) => !met)
  if (missing.some(({ id }) => id === 'bytes')) {
    return feedback('Your password is too long.', 'error')
  }
  if (missing.length === 1 && missing[0].id === 'symbol') {
    return feedback('Add a symbol, such as ! or #.', 'error')
  }
  const missingCharacters = missing.filter(({ label }) => label).map(({ label }) => label)
  const missingLength = missing.some(({ id }) => id === 'length')
  if (missingLength || missingCharacters.length) {
    const lengthHint = missingLength ? 'Use at least 8 characters.' : ''
    const characterHint = missingCharacters.length ? `Add ${formatList.format(missingCharacters)}.` : ''
    return feedback([lengthHint, characterHint].filter(Boolean).join(' '), 'error')
  }
  if (blocklist.status === 'loading') return feedback('Checking password...')
  if (blocklist.status === 'unavailable') {
    return feedback('Common passwords are checked when you submit.', 'neutral', true)
  }
  if (isCommonPassword(password, blocklist.data)) {
    return feedback('Choose a less common password.', 'error')
  }
  return feedback('Password meets requirements.', 'success', true)
}

let blocklistPromise

export function loadPasswordBlocklist() {
  blocklistPromise ??= import('./passwordBlocklist.json').then(({ default: data }) => ({
    passwords: new Set(data.passwords),
    casefold: data.casefold,
  }))
  return blocklistPromise
}

export function isCommonPassword(password, { passwords, casefold }) {
  const folded = [...password].map((char) => casefold[char] ?? char).join('')
  return passwords.has(folded)
}
