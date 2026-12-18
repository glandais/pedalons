// Where a request comes from, reduced to what a rate limit counts by. Never log the key, never store
// it: an address is personal data.
//
// The same rule as the backend's ClientAddress.java, to keep in step with it: behind the host's proxy
// and Traefik, the client is the second hop from the right of X-Forwarded-For, or the only one. Never
// the first, which is what `req.ip` reads here (`trust proxy` is true): a caller writes whatever it
// likes on the left of the header.

import net from 'node:net'

/** One shared key for what cannot be read: a limit, rather than an open door. */
export const UNKNOWN_CLIENT = 'unknown'

/** The key the request's client is counted under: its IPv4, or its IPv6 /64. */
export function clientKey(req) {
  const forwardedFor = req.headers['x-forwarded-for']
  if (forwardedFor === undefined) return addressKey(req.socket.remoteAddress)
  const hops = forwardedFor.split(',')
  return addressKey(hops.at(-2) ?? hops[0])
}

/** No name is ever resolved: only a literal address is read. */
function addressKey(hop) {
  const address = withoutPort(String(hop ?? '').trim())
  if (net.isIPv4(address)) return address
  if (!net.isIPv6(address)) return UNKNOWN_CLIENT
  const groups = ipv6Groups(address)
  // An IPv4 mapped into an IPv6 (::ffff:192.0.2.1) is that IPv4.
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return groups
      .slice(6)
      .flatMap((group) => [group >> 8, group & 0xff])
      .join('.')
  }
  // A subscriber is given a whole /64: a limit by address would not stop them.
  return `${groups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(':')}::/64`
}

/** `192.0.2.1:54321`, `[2001:db8::1]:443` and `[2001:db8::1]` without their port and brackets. */
function withoutPort(hop) {
  const match = /^\[([^\]]*)\](?::\d+)?$/.exec(hop) ?? /^([^:]*):\d+$/.exec(hop)
  return match ? match[1] : hop
}

/** The eight 16-bit groups of a valid IPv6 address. */
function ipv6Groups(address) {
  // The URL parser writes every form (a dotted IPv4 tail included) as hexadecimal groups around `::`.
  const { hostname } = new URL(`http://[${address.split('%')[0]}]`)
  const [head, tail = []] = hostname
    .slice(1, -1)
    .split('::')
    .map((part) => (part ? part.split(':') : []))
  const missing = 8 - head.length - tail.length
  return [...head, ...Array(missing).fill('0'), ...tail].map((group) => Number.parseInt(group, 16))
}
