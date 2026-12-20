/**
 * dsh-isthat-TRUE — Host half.
 *
 * Registers the bundled `isthat-true` fact-check skill and a same-origin
 * conversion route. The route converts image formats the browser cannot decode
 * (TIFF, SVG, AVIF, …) to PNG/WebP with the Sharp build already shipped with
 * DSH Desktop. No extra package or external program is required for those
 * formats.
 */
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import os from 'node:os'

const SKILL_URL = new URL('./skills/isthat-true/SKILL.md', import.meta.url)
const SKILL_PATH = fileURLToPath(SKILL_URL)
const PACKAGE_ROOT = fileURLToPath(new URL('.', import.meta.url))
const PROVIDER_NAME = 'isthat-true'
const RANK = 600

const CONVERT_PATH = '/isthat-true/convert'
const MAX_BODY_BYTES = 48 * 1024 * 1024
const MAX_INPUT_BYTES = 24 * 1024 * 1024
const MAX_OUTPUT_BYTES = 30 * 1024 * 1024
const MAX_SIDE = 4096
const MAX_INPUT_PIXELS = 268435456
const PNG_PREFER_LIMIT = 12 * 1024 * 1024

let sharpModule

/** Parse the small YAML frontmatter subset used by SKILL.md. */
export function parseFrontmatter(text) {
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  if (!src.startsWith('---')) return { fm: {}, body: text }
  const end = src.indexOf('\n---', 3)
  if (end === -1) return { fm: {}, body: text }
  const fm = {}
  for (const line of src.slice(3, end).split('\n')) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (match) fm[match[1]] = match[2].trim().replace(/^["']|["']$/g, '')
  }
  return { fm, body: src.slice(end + 4).trimStart() }
}

function invocationOf(fm) {
  return {
    modelInvocable: String(fm['disable-model-invocation'] ?? '').toLowerCase() !== 'true',
    userInvocable: String(fm['user-invocable'] ?? '').toLowerCase() !== 'false',
  }
}

async function list() {
  const { fm } = parseFrontmatter(await readFile(SKILL_URL, 'utf8'))
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fm.name ?? '')) {
    throw new Error(`isthat-true: SKILL.md has an invalid name: ${JSON.stringify(fm.name)}`)
  }
  if (!fm.description) throw new Error('isthat-true: SKILL.md is missing its description')

  return [{
    name: fm.name,
    description: fm.description,
    invocation: invocationOf(fm),
    provider: PROVIDER_NAME,
    source: 'bundled',
    resourceBase: { kind: 'directory', path: PACKAGE_ROOT },
    rank: RANK,
    path: SKILL_PATH,
    locator: SKILL_URL,
  }]
}

async function get(candidate) {
  const { fm, body } = parseFrontmatter(await readFile(SKILL_URL, 'utf8'))
  if (fm.name !== candidate.name) {
    throw new Error(`isthat-true: SKILL.md name changed to ${JSON.stringify(fm.name)}`)
  }
  return {
    name: candidate.name,
    description: fm.description || candidate.description,
    invocation: candidate.invocation,
    provider: PROVIDER_NAME,
    source: 'bundled',
    resourceBase: candidate.resourceBase,
    path: SKILL_PATH,
    content: body,
  }
}

function imageError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/**
 * Find the Sharp implementation that ships with DSH Desktop. The CLI build
 * may not include Sharp; a profile-installed copy is accepted as a fallback.
 */
function loadSharp() {
  if (sharpModule !== undefined) return sharpModule
  const require = createRequire(import.meta.url)
  const candidates = new Set()
  if (process.env.DSH_ISTHAT_TRUE_SHARP) candidates.add(process.env.DSH_ISTHAT_TRUE_SHARP)
  if (process.env.DSH_IMAGE_FORMATS_SHARP) candidates.add(process.env.DSH_IMAGE_FORMATS_SHARP)
  if (process.env.DSH_INSTALL_DIR) candidates.add(path.resolve(process.env.DSH_INSTALL_DIR, '../../sharp'))
  if (process.resourcesPath) {
    candidates.add(path.join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules', 'sharp'))
    candidates.add(path.join(process.resourcesPath, 'app.asar', 'node_modules', 'sharp'))
  }
  if (process.env.DSH_PROFILE_DIR) candidates.add(path.join(process.env.DSH_PROFILE_DIR, 'node_modules', 'sharp'))
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const profile = process.env.DSH_PROFILE || 'desktop'
  candidates.add(path.join(dshHome, 'profiles', profile, 'node_modules', 'sharp'))

  for (const candidate of candidates) {
    if (!candidate) continue
    try {
      if (
        candidate === process.env.DSH_ISTHAT_TRUE_SHARP
        || candidate === process.env.DSH_IMAGE_FORMATS_SHARP
        || existsSync(path.join(candidate, 'package.json'))
      ) {
        sharpModule = require(candidate)
        return sharpModule
      }
    } catch {
      // Try the next known location.
    }
  }
  try {
    sharpModule = require('sharp')
    return sharpModule
  } catch {
    throw imageError(
      'IMAGE_CONVERTER_UNAVAILABLE',
      'The DSH desktop Sharp image converter is unavailable. Use PNG, JPEG, WebP, or GIF instead.',
    )
  }
}

/**
 * Convert one image buffer to an attachment-safe PNG/WebP using the desktop
 * Sharp build. Keeps the first frame and caps the long edge at 4096px.
 * @param {Buffer | Uint8Array} input image bytes.
 * @returns {Promise<{data: Buffer, mediaType: string, width: number, height: number, from: string}>}
 */
export async function convertImageBuffer(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input)
  if (buffer.length === 0) throw imageError('INVALID_IMAGE', 'empty image data')
  if (buffer.length > MAX_INPUT_BYTES) throw imageError('IMAGE_TOO_LARGE', 'image is too large to convert')

  let sharp
  try {
    sharp = loadSharp()
  } catch (error) {
    if (error && error.code) throw error
    throw imageError('IMAGE_CONVERTER_UNAVAILABLE', 'The DSH desktop Sharp image converter is unavailable')
  }

  const inputOptions = {
    failOn: 'none',
    limitInputPixels: MAX_INPUT_PIXELS,
    density: 144,
  }
  let metadata
  try {
    metadata = await sharp(buffer, inputOptions).metadata()
  } catch (error) {
    throw imageError('UNSUPPORTED_IMAGE', `image could not be decoded: ${error instanceof Error ? error.message : String(error)}`)
  }
  const from = String(metadata.format || 'unknown')
  const resize = { width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true }

  try {
    let mediaType = 'image/png'
    let output = await sharp(buffer, inputOptions).rotate().resize(resize).png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true })

    if (output.data.length > PNG_PREFER_LIMIT) {
      const alternative = await sharp(buffer, inputOptions).rotate().resize(resize).webp({ quality: 90 }).toBuffer({ resolveWithObject: true })
      if (alternative.data.length < output.data.length) {
        output = alternative
        mediaType = 'image/webp'
      }
    }

    if (output.data.length > MAX_OUTPUT_BYTES) {
      const smaller = await sharp(buffer, inputOptions).rotate().resize({
        width: 2048,
        height: 2048,
        fit: 'inside',
        withoutEnlargement: true,
      }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true })
      if (smaller.data.length < output.data.length) {
        output = smaller
        mediaType = 'image/webp'
      }
    }

    if (output.data.length > MAX_OUTPUT_BYTES) {
      throw imageError('IMAGE_TOO_LARGE', 'converted image is still too large to attach')
    }

    return {
      data: output.data,
      mediaType,
      width: output.info.width,
      height: output.info.height,
      from,
      bytes: output.data.length,
    }
  } catch (error) {
    if (error && error.code) throw error
    throw imageError('IMAGE_CONVERT_FAILED', `image conversion failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function readBoundedText(req, maxBytes) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function handleConvert(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405
    res.setHeader('allow', 'POST')
    res.end()
    return
  }
  const contentType = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    sendJson(res, 415, { ok: false, error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'content-type must be application/json' } })
    return
  }

  let text
  try {
    text = await readBoundedText(req, MAX_BODY_BYTES)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: { code: 'INVALID_REQUEST', message: `request body unreadable: ${error instanceof Error ? error.message : String(error)}` } })
    return
  }
  if (text === null) {
    sendJson(res, 413, { ok: false, error: { code: 'IMAGE_TOO_LARGE', message: 'request body is too large' } })
    return
  }

  let body
  try {
    body = JSON.parse(text)
  } catch {
    sendJson(res, 400, { ok: false, error: { code: 'INVALID_REQUEST', message: 'request body must be valid JSON' } })
    return
  }
  if (!body || typeof body.data !== 'string' || body.data.length === 0) {
    sendJson(res, 400, { ok: false, error: { code: 'INVALID_REQUEST', message: 'body.data must be a non-empty base64 string' } })
    return
  }

  let input
  try {
    input = Buffer.from(body.data.replace(/\s/g, ''), 'base64')
  } catch {
    sendJson(res, 400, { ok: false, error: { code: 'INVALID_IMAGE', message: 'body.data is not valid base64' } })
    return
  }
  if (input.length === 0) {
    sendJson(res, 400, { ok: false, error: { code: 'INVALID_IMAGE', message: 'empty image data' } })
    return
  }
  if (input.length > MAX_INPUT_BYTES) {
    sendJson(res, 413, { ok: false, error: { code: 'IMAGE_TOO_LARGE', message: 'image is too large to convert' } })
    return
  }

  try {
    const result = await convertImageBuffer(input)
    sendJson(res, 200, {
      ok: true,
      data: result.data.toString('base64'),
      mediaType: result.mediaType,
      width: result.width,
      height: result.height,
      from: result.from,
      bytes: result.bytes,
    })
  } catch (error) {
    const code = error && error.code ? error.code : 'IMAGE_CONVERT_FAILED'
    const status = code === 'IMAGE_CONVERTER_UNAVAILABLE' ? 503 : code === 'IMAGE_TOO_LARGE' ? 413 : 422
    sendJson(res, status, {
      ok: false,
      error: { code, message: error instanceof Error ? error.message : String(error) },
    })
  }
}

export const name = PROVIDER_NAME
export const inject = ['skills', 'webServer']

export function apply(ctx) {
  ctx.skills.registerProvider(() => ({ name: PROVIDER_NAME, list, get }))
  if (ctx.webServer && typeof ctx.webServer.register === 'function' && typeof ctx.effect === 'function') {
    ctx.effect(
      () => ctx.webServer.register({
        kind: 'exact',
        path: CONVERT_PATH,
        auth: 'required',
        handler: handleConvert,
      }),
      `isthat-true: POST ${CONVERT_PATH}`,
    )
  }
}
