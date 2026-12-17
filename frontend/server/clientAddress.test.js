// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { UNKNOWN_CLIENT, clientKey } from './clientAddress.js'

const behind = (forwardedFor, remoteAddress = '10.0.0.2') =>
  clientKey({
    headers: forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
    socket: { remoteAddress },
  })

describe('clientKey', () => {
  it('takes the second hop from the right, never what the caller wrote on the left', () => {
    expect(behind('203.0.113.7, 10.0.0.1')).toBe('203.0.113.7')
    expect(behind('1.1.1.1, 203.0.113.7, 10.0.0.1')).toBe('203.0.113.7')
    expect(behind('junk, 2.2.2.2,203.0.113.7,10.0.0.1')).toBe('203.0.113.7')
  })

  it('takes the only hop, or the connection without the header', () => {
    expect(behind('203.0.113.7')).toBe('203.0.113.7')
    expect(behind(undefined, '203.0.113.8')).toBe('203.0.113.8')
    expect(behind(undefined, '::ffff:203.0.113.8')).toBe('203.0.113.8')
  })

  it('counts an IPv6 by its /64, however it is written', () => {
    const key = behind('2001:db8:1:2::1')
    expect(behind('2001:0db8:0001:0002:ffff:ffff:ffff:ffff')).toBe(key)
    expect(behind('[2001:DB8:1:2::9]:443')).toBe(key)
    expect(behind('[2001:db8:1:2::9]')).toBe(key)
    expect(behind('2001:db8:1:3::1')).not.toBe(key)
    expect(behind('2001:db8::')).toBe(behind('2001:db8::1'))
    expect(behind('fe80::1%eth0')).toBe(behind('fe80::2'))
  })

  it('reads a mapped IPv4 and an IPv4 with a port as that IPv4', () => {
    expect(behind('::ffff:192.0.2.1')).toBe('192.0.2.1')
    expect(behind('::ffff:c000:201')).toBe('192.0.2.1')
    expect(behind('192.0.2.1:54321')).toBe('192.0.2.1')
  })

  it('puts everything unreadable under one key', () => {
    for (const hop of ['', 'localhost', '999.1.1.1', '[::1', ':::', '[]', 'a:1', ', ']) {
      expect(behind(hop)).toBe(UNKNOWN_CLIENT)
    }
    expect(behind(undefined, undefined)).toBe('10.0.0.2')
    expect(clientKey({ headers: {}, socket: {} })).toBe(UNKNOWN_CLIENT)
  })
})
