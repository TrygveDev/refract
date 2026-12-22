// What a player hears, by the game's own word. Its sound engine can say in the log which recording it plays for which
// sound. That is off as the game comes, and a scene with `sounds` or a step `hears` turns it on.
//
// A recording is the same one if it has the same name or the same bytes as one of those the newest game plays for that
// sound. The names are from Mojang's lists, which are read here and kept nowhere.

import fs from 'node:fs'
import path from 'node:path'
import { NEWEST, soundsOf } from '../sound-table.js'
import { gameVersionOf } from '../versions.js'
import { recording, soundFiles } from './mojang.js'

/** The game's own settings for its log (`log4j2.xml` in its jar), and with them the lines marked as the sound engine's. */
const LOG = `<?xml version="1.0" encoding="UTF-8"?>
<Configuration status="WARN">
  <Appenders>
    <Console name="SysOut" target="SYSTEM_OUT">
      <PatternLayout pattern="[%d{HH:mm:ss}] [%t/%level]: %msg%n" />
    </Console>
  </Appenders>
  <Loggers>
    <Root level="debug">
      <AppenderRef ref="SysOut">
        <filters>
          <MarkerFilter marker="SOUNDS" onMatch="ACCEPT" onMismatch="NEUTRAL" />
          <ThresholdFilter level="INFO" onMatch="ACCEPT" onMismatch="DENY" />
        </filters>
      </AppenderRef>
    </Root>
  </Loggers>
</Configuration>
`

/** Writes those settings into `dir` and returns the argument for Java that names them. */
export function logSounds (dir) {
  const file = path.join(dir, 'log-sounds.xml')
  fs.writeFileSync(file, LOG)
  return `-Dlog4j.configurationFile=${file}`
}

/** What a line of the log says was played: `{ event, file }`, or null. The file is without its folder and its ending, as sounds.json has it. */
export function playedIn (line) {
  const m = /: Playing sound (\S+) for event (\S+)/.exec(line)
  if (!m) return null
  return { event: m[2], file: m[1].replace(/^[a-z0-9_.-]+:/, '').replace(/^sounds\//, '').replace(/\.ogg$/, '') }
}

/**
 * Tells whether what the game played is what the newest one plays for a sound. `here` and `newest` are what
 * `soundFiles` gives: `{ files, sounds }`, the bytes' SHA-1 of each recording and the recordings of each sound.
 */
export function judgeOf (here, newest) {
  return (sound, played) => {
    if (!played) return 'nothing'
    const right = newest.sounds.get(sound) ?? []
    if (right.includes(played.file)) return 'right'
    const bytes = here.files.get(played.file)
    return bytes && right.some(f => newest.files.get(f) === bytes) ? 'right' : 'another'
  }
}

/** What was played after each `[CHAT] sound <n>` in the log: by n, a list. */
export function byMark (lines) {
  const heard = new Map()
  let at = null
  for (const line of lines) {
    const mark = /\[CHAT\] sound (\d+)$/.exec(line)?.[1]
    if (mark) { at = []; heard.set(Number(mark), at); continue }
    const played = playedIn(line)
    if (played) at?.push(played)
  }
  return heard
}

/** For the installed game and the newest one, from Mojang's lists. */
export async function judgeFor (version) {
  return judgeOf(await soundFiles(version), await soundFiles(gameVersionOf(NEWEST)))
}

const KINDS = ['right', 'another', 'nothing']

/** Whether a scene needs the game's word for what it plays. */
export const asksWhatIsHeard = (scene) => Boolean(scene.sounds) || (scene.steps ?? []).some(s => s.hears)

/** Waits until the game has played `sound` as the newest one does, in its log after line `from`. Returns the recording. */
export async function hears (t, sound, from, withinMs = 5000) {
  const played = () => t.client.lines.slice(from).map(playedIn).filter(Boolean)
  const right = () => played().find(p => t.judgeSound(sound, p) === 'right')
  const end = Date.now() + withinMs
  while (!right()) {
    if (Date.now() > end) throw new Error(`the game played ${played().map(p => `${p.file} for ${p.event}`).join(', ') || 'nothing'}`)
    await t.sleep(100)
  }
  return right().file
}

/** The sounds of a report in a few lines, for its summary. */
export function soundLines (rows) {
  const of = (kind) => rows.filter(r => r.heard === kind)
  return [
    `The game says it played ${of('right').length} of ${rows.length} sounds with the newest game's recording, ${of('another').length} with another and ${of('nothing').length} not at all.`,
    '', '```', ...rows.filter(r => r.heard !== 'right').slice(0, 40).map(r => `${r.sound}: ${r.file ?? 'nothing'}`), '```'
  ]
}

/** The first recording the newest game has for each of `names`, by the sound: `{ file, bytes }`. */
export async function recordingsOf (names) {
  const { files, sounds } = await soundFiles(gameVersionOf(NEWEST))
  return new Map(await Promise.all(names.map(async name => {
    const [file] = sounds.get(name) ?? []
    if (!file) throw new Error(`the newest game has no recording for ${name}`)
    return [name, { file, bytes: await recording(files.get(file)) }]
  })))
}

/** So many sounds are played before they are stopped again: a game has a limited number of voices. */
const AT_ONCE = 20

/**
 * Has the server play each of `wanted`, a list or `all` for every sound of the newest game, and writes down in the report
 * what the game says it played: `{ sound, as, file, heard }`, where `heard` is right, another or nothing.
 */
export async function playSounds (t, wanted) {
  const names = wanted === 'all' ? soundsOf(NEWEST) : wanted
  await t.check(`${names.length} sounds`, async (notes) => {
    await t.stand([0.5, 0, 0.5], [0.5, 1.6, 6])
    const from = t.client.lines.length
    for (let i = 0; i < names.length; i += AT_ONCE) {
      for (const [k, name] of names.slice(i, i + AT_ONCE).entries()) {
        t.command(`tellraw ${t.name} "sound ${i + k}"`)
        t.command(`playsound minecraft:${name} master ${t.name} ${t.at([0, 0, 0])}`)
      }
      t.command(`stopsound ${t.name}`)
      await t.sleep(250)
    }
    t.command(`tellraw ${t.name} "sound ${names.length}"`)
    await t.client.waitFor(new RegExp(`\\[CHAT\\] sound ${names.length}$`), 60000, from)
    const heard = byMark(t.client.lines.slice(from))
    const rows = names.map((sound, n) => {
      const [played] = heard.get(n) ?? []
      return { sound, as: played?.event ?? null, file: played?.file ?? null, heard: t.judgeSound(sound, played) }
    })
    t.sounds.push(...rows)
    for (const kind of KINDS) notes[kind] = rows.filter(r => r.heard === kind).length
    if (!notes.right && !notes.another) throw new Error('the game said of no sound that it played it')
  })
}
