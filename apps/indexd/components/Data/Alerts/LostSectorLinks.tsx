import { ValueCopyable } from '@siafoundation/design-system'
import { useAdminContracts } from '@siafoundation/indexd-react'
import Link from 'next/link'
import { routes } from '../../../config/routes'

// An alert identifies hosts, not contract IDs. Resolve current contracts when
// the panel opens, including bad ones. Never guess which of several is affected.
export function LostSectorLinks({ hostKeys }: { hostKeys: string[] }) {
  const keys = Array.from(new Set(hostKeys))
  const batches = []
  for (let i = 0; i < keys.length; i += 20) {
    batches.push(<ContractLinks key={keys[i]} keys={keys.slice(i, i + 20)} />)
  }
  return <div className="flex flex-col gap-4">{batches}</div>
}

function ContractLinks({ keys }: { keys: string[] }) {
  const { data, error } = useAdminContracts({
    params: { hostkey: keys, revisable: true, limit: 100 },
  })
  return (
    <>
      {keys.map((key) => {
        const matches = data?.filter((c) => c.hostKey === key) ?? []
        const host = routes.hosts.index + '?hostsPanelId=' + encodeURIComponent(key)
        const contract = (id: string) =>
          routes.contracts.index + '?contractsPanelId=' + encodeURIComponent(id)
        const single = matches.length === 1 && data?.length !== 100
        return (
          <div className="flex min-w-0 flex-col gap-1" key={key}>
            <Link
              className="break-all font-mono text-sm underline underline-offset-2"
              href={single ? contract(matches[0].id) : host}
              prefetch={false}
            >
              {key}
            </Link>
            {matches.map((c) => (
              <Link
                key={c.id}
                href={contract(c.id)}
                className="text-sm underline"
                prefetch={false}
              >
                Open contract {c.id.slice(0, 12)}… ({c.state})
              </Link>
            ))}
            {!matches.length && (
              <span className="text-xs opacity-75">
                {error
                  ? 'Contract lookup failed. Open the host above.'
                  : data
                    ? 'No current contract found. Open the host above.'
                    : 'Looking up contracts…'}
              </span>
            )}
            {data?.length === 100 && (
              <span className="text-xs">Results limited to 100 contracts.</span>
            )}
            <ValueCopyable value={key} type="hostPublicKey" />
          </div>
        )
      })}
    </>
  )
}
