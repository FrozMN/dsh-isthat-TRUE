import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../index.js'

test('registers the authenticated image-conversion route', () => {
  const routes = []
  let provider
  apply({
    skills: {
      registerProvider(factory) {
        provider = factory({ signal: new AbortController().signal, invalidate() {} })
      },
    },
    webServer: {
      register(definition) {
        routes.push(definition)
        return () => {}
      },
    },
    effect(fn) {
      return fn()
    },
  })

  assert.ok(provider, 'skill provider registered')
  assert.equal(routes.length, 1)
  assert.equal(routes[0].kind, 'exact')
  assert.equal(routes[0].path, '/isthat-true/convert')
  assert.equal(routes[0].auth, 'required')
  assert.equal(typeof routes[0].handler, 'function')
})
