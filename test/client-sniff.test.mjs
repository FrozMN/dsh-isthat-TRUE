import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function loadClient() {
  let entry
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(value) {
          entry = value
        },
      },
    },
    TextDecoder,
    console,
  }
  vm.runInNewContext(fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8'), sandbox)
  const fakeReact = { createElement: () => null }
  return entry.factory((name) => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected module ${name}`)
  })
}

test('client sniffs image formats by magic bytes', () => {
  const plugin = loadClient()
  const sniff = plugin.__testing.sniffImageFormat
  const ascii = (text) => Uint8Array.from(Buffer.from(text, 'ascii'))

  assert.equal(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png')
  assert.equal(sniff(new Uint8Array([0xff, 0xd8, 0xff])), 'jpeg')
  assert.equal(sniff(ascii('GIF89a')), 'gif')
  assert.equal(sniff(Uint8Array.from([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')])), 'webp')
  assert.equal(sniff(ascii('BM')), 'bmp')
  assert.equal(sniff(new Uint8Array([0x49, 0x49, 0x2a, 0x00])), 'tiff')
  assert.equal(sniff(new Uint8Array([0x00, 0x00, 0x01, 0x00])), 'ico')
  assert.equal(sniff(ascii('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'svg')
  assert.equal(sniff(Uint8Array.from([...ascii('\0\0\0\x18'), ...ascii('ftypavif'), 0, 0, 0, 0])), 'avif')
  assert.equal(sniff(Uint8Array.from([...ascii('\0\0\0\x18'), ...ascii('ftypheic'), 0, 0, 0, 0])), 'heic')
  assert.equal(sniff(ascii('not an image')), 'unknown')
})

test('headerless DIB is wrapped as a BMP for browser decoding', () => {
  const plugin = loadClient()
  const dib = Buffer.alloc(40 + 16)
  dib.writeUInt32LE(40, 0)
  dib.writeInt32LE(2, 4)
  dib.writeInt32LE(2, 8)
  dib.writeUInt16LE(1, 12)
  dib.writeUInt16LE(24, 14)
  dib.writeUInt32LE(16, 20)
  const bmp = plugin.__testing.dibToBmp(new Uint8Array(dib))
  assert.ok(bmp)
  assert.equal(bmp[0], 0x42)
  assert.equal(bmp[1], 0x4d)
  assert.equal(bmp.length, 14 + dib.length)
  assert.equal(bmp[10] | (bmp[11] << 8) | (bmp[12] << 16) | (bmp[13] << 24), 54)
})
