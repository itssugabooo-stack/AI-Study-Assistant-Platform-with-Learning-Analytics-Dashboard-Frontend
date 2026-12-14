import RouteLink from './RouteLink'
import ThemeToggle from './ThemeToggle'
import { workspacePaths } from '../routes'
import './WorkspaceUtilities.css'

/*
 * User Round and Log Out icons from Lucide, ISC License.
 * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as
 * part of Feather (MIT). Other copyright: Lucide Contributors 2022.
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */
const iconProps = {
  'aria-hidden': true, width: '16', height: '16', viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: '2', strokeLinecap: 'round', strokeLinejoin: 'round',
}

export default function WorkspaceUtilities({ accountActive, onOpenAccount, onLogout, theme, onToggleTheme }) {
  return (
    <div className="sp-workspace-utilities" role="group" aria-label="Account and preferences">
      <RouteLink className="sp-button sp-workspace-account" to={workspacePaths.account} onNavigate={onOpenAccount}
        aria-current={accountActive ? 'page' : undefined}>
        <svg {...iconProps}>
          <path d="M20 21a8 8 0 0 0-16 0" />
          <circle cx="12" cy="8" r="5" />
        </svg>
        <span>Account</span>
      </RouteLink>
      <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} labelled />
      <button className="sp-button sp-workspace-sign-out" type="button" aria-label="Sign out" title="Sign out" onClick={onLogout}>
        <svg {...iconProps}>
          <path d="m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        </svg>
        <span className="sp-workspace-sign-out-label">Sign out</span>
      </button>
    </div>
  )
}
