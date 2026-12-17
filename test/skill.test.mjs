import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, parseFrontmatter } from '../index.js'

test('bundled isthat-true skill is registered and readable', async () => {
  let provider
  apply({
    skills: {
      registerProvider(factory) {
        provider = factory({ signal: new AbortController().signal, invalidate() {} })
      },
    },
  })
  assert.ok(provider, 'provider registered')
  assert.equal(provider.name, 'isthat-true')

  const candidates = await provider.list()
  assert.equal(candidates.length, 1)
  assert.equal(candidates[0].name, 'isthat-true')
  assert.match(candidates[0].description, /事实核查/)

  const definition = await provider.get(candidates[0])
  assert.match(definition.content, /web_search/)
  assert.match(definition.content, /web_fetch/)
  assert.match(definition.content, /无法核实/)
})

test('frontmatter parser strips only the header', () => {
  const parsed = parseFrontmatter('---\nname: isthat-true\ndescription: hello\n---\n\nBody')
  assert.deepEqual(parsed.fm, { name: 'isthat-true', description: 'hello' })
  assert.equal(parsed.body, 'Body')
})
