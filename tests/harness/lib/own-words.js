// Refract's own English, for a check that waits for it. A copy of a text in a check goes wrong when somebody writes the text anew.
import fs from 'node:fs'
import path from 'node:path'
import { repoRoot } from './paths.js'

let texts
/** What a client that doesn't know `key` is shown. Only for a text without arguments. */
export function ownWords (key) {
  texts ??= new Map([...fs.readFileSync(path.join(repoRoot(), 'engine/words/texts.calx'), 'utf8').matchAll(/^ {4}\("([^"]+)", "((?:[^"\\]|\\.)*)"\),\r?$/gm)]
    .map(([, name, text]) => [name, text.replace(/\\(.)/g, '$1')]))
  const text = texts.get(key)
  if (text === undefined) throw new Error(`engine/words/texts.calx has no text for ${key}`)
  if (/%/.test(text)) throw new Error(`the text for ${key} has arguments: ${text}`)
  return text
}
