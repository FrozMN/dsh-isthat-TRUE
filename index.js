/**
 * dsh-isthat-TRUE — Host half.
 *
 * Registers the bundled `isthat-true` fact-check skill. The visible composer
 * button and the prompt wrapper live in the Client half (`client.js`).
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const SKILL_URL = new URL('./skills/isthat-true/SKILL.md', import.meta.url)
const SKILL_PATH = fileURLToPath(SKILL_URL)
const PACKAGE_ROOT = fileURLToPath(new URL('.', import.meta.url))
const PROVIDER_NAME = 'isthat-true'
const RANK = 600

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

export const name = PROVIDER_NAME
export const inject = ['skills']

export function apply(ctx) {
  ctx.skills.registerProvider(() => ({ name: PROVIDER_NAME, list, get }))
}
