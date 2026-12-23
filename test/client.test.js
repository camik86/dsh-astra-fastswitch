import test from 'node:test'
import assert from 'node:assert/strict'

let record
const sent = []
const originalSend = function (data) { sent.push(data); return data }
globalThis.window = {
  localStorage: { value: null, getItem() { return this.value }, setItem(_k, v) { this.value = v } },
  WebSocket: function WebSocket() {},
  __ModuleLoader__: { load(value) { record = value } },
}
window.WebSocket.prototype.send = originalSend
await import('../client.js')

function createMessage(type = 'open', endpoint = 'session/follow', minMessages = 50, maxMessages = 500) {
  return JSON.stringify({ type, endpoint, payload: { args: { request: { turnWindow: { minMessages, maxMessages } } } } })
}

test('rewrites only an eligible opening follow request to 20', () => {
  const plugin = record.factory(name => { if (name === 'react') return { createElement() {}, useSyncExternalStore() {} }; throw Error(name) })
  const ws = new window.WebSocket()
  ws.send(createMessage())
  const changed = JSON.parse(sent.pop())
  assert.equal(changed.payload.args.request.turnWindow.minMessages, 20)
  assert.equal(window.__dshFastswitch.rewritten, 1)
  plugin.apply({ locale: { register: () => () => {} }, get: () => undefined, slots: { inject(_name, fn) { fn() }, register: () => () => {} } })()
  assert.equal(window.WebSocket.prototype.send, originalSend)
})

test('passes load-earlier, unrelated, oversized, and disabled requests unchanged', () => {
  record.factory(name => { if (name === 'react') return { createElement() {}, useSyncExternalStore() {} }; throw Error(name) })
  const ws = new window.WebSocket()
  const cases = [createMessage('open', 'session/follow', 200), createMessage('open', 'session/follow', 50, 10), createMessage('update', 'session/follow'), createMessage('open', 'other')]
  for (const frame of cases) { ws.send(frame); assert.equal(sent.pop(), frame) }
  window.localStorage.value = 'off'
  const disabled = createMessage()
  ws.send(disabled)
  assert.equal(sent.pop(), disabled)
})
