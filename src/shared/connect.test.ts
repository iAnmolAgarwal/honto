import { expect, test } from 'vitest'
import { serverAt } from './connect'

test('a booth talks to the computer its page came from', () => {
  expect(serverAt('', { protocol: 'http:', host: '192.168.1.20:8787' })).toBe('ws://192.168.1.20:8787')
  expect(serverAt('', { protocol: 'https:', host: 'booth.example' })).toBe('wss://booth.example')
})

test('the public site talks to the server named when it was built', () => {
  expect(serverAt('wss://honto.example', { protocol: 'https:', host: 'pages.example' })).toBe('wss://honto.example')
})
