window.__ModuleLoader__.load({
  id: '@local/dsh-fastswitch',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const STORE = 'dsh-fastswitch.enabled'
    const DEFAULT_ENABLED = true
    const TARGET_MESSAGES = 20
    const listeners = new Set()
    const stats = { installed: false, rewritten: 0, untouched: 0 }
    let snapshot = { enabled: true, rewritten: 0, untouched: 0 }
    window.__dshFastswitch = stats

    function enabled() {
      try {
        return window.localStorage.getItem(STORE) === 'off' ? false : DEFAULT_ENABLED
      } catch {
        return DEFAULT_ENABLED
      }
    }
    function setEnabled(value) {
      try { window.localStorage.setItem(STORE, value ? 'on' : 'off') } catch {}
      publish()
    }
    function publish() {
      snapshot = { enabled: enabled(), rewritten: stats.rewritten, untouched: stats.untouched }
      for (const listener of listeners) listener()
    }

    const proto = window.WebSocket?.prototype
    const previous = proto?.send
    const existing = previous?.__dshFastswitchOriginal
    const original = existing ?? previous
    function wrapped(data) {
      if (enabled() && typeof data === 'string' && data.includes('session/follow')) {
        try {
          const message = JSON.parse(data)
          const request = message?.payload?.args?.request
          const turnWindow = request?.turnWindow
          const maxMessages = turnWindow?.maxMessages
          if (message?.type === 'open' && message?.endpoint === 'session/follow'
            && Number.isFinite(turnWindow?.minMessages)
            && turnWindow.minMessages > TARGET_MESSAGES
            && turnWindow.minMessages <= 50
            && (maxMessages == null || TARGET_MESSAGES <= maxMessages)) {
            turnWindow.minMessages = TARGET_MESSAGES
            stats.rewritten += 1
            publish()
            return original.call(this, JSON.stringify(message))
          }
        } catch {
          // Malformed or unexpected frames are passed through unchanged.
        }
      }
      stats.untouched += 1
      if (data?.includes?.('session/follow')) publish()
      return original.call(this, data)
    }
    wrapped.__dshFastswitchOriginal = original
    if (proto && typeof original === 'function' && previous !== wrapped) {
      proto.send = wrapped
      stats.installed = true
    }

    const copy = () => snapshot
    const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener) }
    function Setting({ t }) {
      const state = React.useSyncExternalStore(subscribe, copy, copy)
      return h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 0' } },
        h('div', { style: { minWidth: 0 } },
          h('div', { style: { color: 'var(--dsw-alias-label-primary)' } }, t('title')),
          h('small', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('help')),
          h('div', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: 11, marginTop: 4 } }, `${t('rewritten')}: ${state.rewritten}`)),
        h('button', {
          type: 'button', role: 'switch', 'aria-checked': state.enabled,
          'aria-label': t('title'), onClick: () => setEnabled(!state.enabled),
          style: { border: 0, borderRadius: 999, padding: '5px 12px', cursor: 'pointer', color: 'var(--dsw-alias-label-primary)', background: state.enabled ? 'var(--dsw-alias-state-business-primary)' : 'var(--dsw-alias-bg-layer-2)' },
        }, state.enabled ? t('on') : t('off')))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const dictionaries = {
          en: { title: 'Faster session switching', help: 'Lower the opening request minimum from 50 to 20 messages. The Host may still return more to satisfy the turn window; older history remains available with Load earlier.', rewritten: 'Opening requests rewritten', on: 'On', off: 'Off' },
          zh: { title: '加快会话切换', help: '首屏请求的消息下限从 50 降到 20；Host 仍可能为满足 turn 窗口返回更多消息。更早历史可点“加载更早”查看。', rewritten: '已尝试改写的首屏请求', on: '已开启', off: '已关闭' },
        }
        const disposers = Object.entries(dictionaries).map(([locale, dict]) => ctx.locale.register('dshFastswitch', locale, dict))
        const inspector = ctx.get('cordisInspect')
        const unregisterInspector = inspector?.register?.({
          manifest: {
            id: 'Fastswitch',
            description: 'Anonymous counters for first-screen follow request rewriting.',
            methods: [{ name: 'snapshot', description: 'Return setting and aggregate counters only; no session content or identifiers.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }],
          },
          async query(method) {
            if (method !== 'snapshot') throw new Error('Unsupported fastswitch query')
            return { ...snapshot, installed: stats.installed }
          },
        })
        const render = ({ view, t }) => view === 'page' ? h(Setting, { t }) : null
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({ name: 'plugins.bundle.config', key: '@local/dsh-fastswitch', locale: 'dshFastswitch' }, render))
        return () => {
          for (const dispose of disposers) dispose()
          if (typeof unregisterInspector === 'function') unregisterInspector()
          if (proto?.send === wrapped) proto.send = original
          stats.installed = false
          delete window.__dshFastswitch
        }
      },
    }
  },
})
