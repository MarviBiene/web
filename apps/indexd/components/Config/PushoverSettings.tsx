import { PanelMenuSection } from '@siafoundation/design-system'
import {
  useAdminPushover,
  useAdminPushoverTest,
  useAdminPushoverUpdate,
  type PushoverSettings as Settings,
} from '@siafoundation/indexd-react'
import { useState } from 'react'

export function PushoverSettings() {
  const { data, error, mutate } = useAdminPushover()
  return (
    <PanelMenuSection title="Pushover">
      {data ? (
        <PushFields settings={data} refresh={() => mutate()} />
      ) : (
        <p>{error ? 'Pushover settings unavailable.' : 'Loading Pushover…'}</p>
      )}
    </PanelMenuSection>
  )
}

const field = 'rounded border border-current/25 bg-transparent px-3 py-2'
const button = field + ' cursor-pointer disabled:opacity-50 hover:bg-current/5'

function PushFields({
  settings,
  refresh,
}: {
  settings: Settings
  refresh: () => Promise<unknown>
}) {
  const update = useAdminPushoverUpdate()
  const test = useAdminPushoverTest()
  const [enabled, setEnabled] = useState(settings.enabled)
  const [warnings, setWarnings] = useState(settings.warnings)
  const [threshold, setThreshold] = useState(String(settings.thresholdSc))
  const [token, setToken] = useState('')
  const [user, setUser] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const validKey = (key: string) =>
    (!key && settings.configured) || /^[a-zA-Z0-9]{30}$/.test(key)
  const valid =
    /^\d+$/.test(threshold) &&
    Number(threshold) <= 1e12 &&
    ((!enabled && !token && !user) || (validKey(token) && validKey(user)))

  async function submit(action: 'save' | 'test' | 'clear') {
    setBusy(true)
    setMessage('')
    try {
      if (action === 'test') {
        const result = await test.post({ payload: {} })
        if (result.error) throw new Error()
        setMessage('Test accepted by Pushover.')
        return
      }
      const clearKeys = action === 'clear'
      const result = await update.put({
        payload: {
          clearKeys,
          enabled: enabled && !clearKeys,
          thresholdSc: clearKeys ? settings.thresholdSc : Number(threshold),
          warnings: clearKeys ? settings.warnings : warnings,
          token: clearKeys ? '' : token,
          user: clearKeys ? '' : user,
        },
      })
      if (result.error) throw new Error()
      setUser('')
      setToken('')
      setConfirmClear(false)
      if (clearKeys) {
        setEnabled(false)
        setThreshold(String(settings.thresholdSc))
        setWarnings(settings.warnings)
      }
      await refresh()
      setMessage(clearKeys ? 'Keys removed. Pushover disabled.' : 'Pushover settings saved.')
    } catch {
      setMessage(
        action === 'test'
          ? 'Delivery failed. Check the saved keys and server connection.'
          : 'Could not save Pushover settings. Check the keys and data directory.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <fieldset disabled={busy} className="flex max-w-xl flex-col gap-4 text-sm">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Enable Pushover notifications
      </label>
      <p className="opacity-75">
        Sends errors and critical alerts to Pushover while indexd is running.
        Credentials are stored in the indexd data directory.
        {settings.configured && ' Leave key fields blank to keep saved credentials.'}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          Application token
          <input type="password" className={field} autoComplete="new-password"
            value={token} placeholder={settings.configured ? 'Saved' : '30 characters'}
            onChange={(e) => setToken(e.target.value.trim())} />
        </label>
        <label className="flex flex-col gap-1">
          User key
          <input type="password" className={field} autoComplete="new-password"
            value={user} placeholder={settings.configured ? 'Saved' : '30 characters'}
            onChange={(e) => setUser(e.target.value.trim())} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        Low wallet balance (SC)
        <input type="number" className={field} min={0} step={1} max={1e12}
          value={threshold} onChange={(e) => setThreshold(e.target.value)} />
      </label>
      <p className="opacity-75">
        Zero disables wallet alerts. Two consecutive synced checks confirm
        low spendable funds or recovery. The message includes the balance.
      </p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={warnings} onChange={(e) => setWarnings(e.target.checked)} />
        Include dashboard warnings
      </label>
      {!valid && <p>Enter a whole SC amount and valid 30-character keys.</p>}
      <div className="flex flex-wrap gap-2">
        <button className={button} type="button" disabled={!valid} onClick={() => submit('save')}>
          Save Pushover
        </button>
        <button className={button} type="button" disabled={!settings.configured || !!user || !!token}
          onClick={() => submit('test')}>Send test</button>
        {settings.configured && (
          <button type="button" className={button}
            onClick={() => confirmClear ? submit('clear') : setConfirmClear(true)}>
            {confirmClear ? 'Confirm removal' : 'Remove keys'}
          </button>
        )}
        {confirmClear && (
          <button className={button} type="button" onClick={() => setConfirmClear(false)}>Cancel</button>
        )}
      </div>
      <span role="status">{message}</span>
    </fieldset>
  )
}
