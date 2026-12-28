// A film of the screen, for what is over before `shot` has taken a picture: every picture the game draws while a scene plays, and
// sheets of them for a person to look at. Xvfb keeps the screen in a file (`display.js`), and a process of its own reads it, because
// this one waits for each key and click.

import fs from 'node:fs'
import path from 'node:path'
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { writePng } from './picture.js'

/** Pictures on a sheet, from left to right and from top to bottom, and how much smaller than the screen they are. */
const COLUMNS = 6
const ROWS = 9
const SMALLER = 4
/** The longest a film goes on: 4,000 pictures of 320 by 180 are 700 MB. */
const MOST = 3000
/** What is shown of the time around a mark, in milliseconds. */
const BEFORE = 250
const AFTER = 1600

/** Where the screen is in Xvfb's file, an XWD of 32 bits a pixel: { width, height, row, at }. */
export function screenIn (head) {
  const word = n => head.readUInt32BE(n * 4)
  if (word(1) !== 7 || word(11) !== 32) throw new Error(`not a screen of 32 bits a pixel: version ${word(1)}, ${word(11)} bits`)
  return { width: word(4), height: word(5), row: word(12), at: word(0) + word(19) * 12 }
}

/** The screen as a smaller picture: the mean of four pixels for each `by` by `by`. */
export function smaller (screen, { width, height, row, at }, by = SMALLER) {
  const [w, h] = [Math.floor(width / by), Math.floor(height / by)]
  const out = Buffer.alloc(w * h * 3)
  const half = by >> 1
  for (let y = 0, to = 0; y < h; y++) {
    for (let x = 0; x < w; x++, to += 3) {
      const a = at + y * by * row + x * by * 4
      const b = a + half * row
      // Blue comes first.
      for (let c = 0; c < 3; c++) out[to + c] = (screen[a + 2 - c] + screen[a + half * 4 + 2 - c] + screen[b + 2 - c] + screen[b + half * 4 + 2 - c]) >> 2
    }
  }
  return { width: w, height: h, at: out }
}

// Digits of 3 by 5 points: a number a row.
const SHAPES = {
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 1, 1], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], '-': [0, 0, 7, 0, 0], '+': [0, 2, 7, 2, 0]
}

/** Writes a number in a picture, white on black, with points of 3 by 3 pixels. */
function label (picture, text, left, top) {
  const dot = (x, y, v) => { if (x < picture.width && y < picture.height) picture.at.fill(v, (y * picture.width + x) * 3, (y * picture.width + x) * 3 + 3) }
  for (let y = 0; y < 21; y++) for (let x = 0; x < text.length * 12 + 3; x++) dot(left + x, top + y, 0)
  for (const [n, c] of [...text].entries()) {
    for (let y = 0; y < 15; y++) for (let x = 0; x < 9; x++) if (SHAPES[c]?.[Math.floor(y / 3)] >> (2 - Math.floor(x / 3)) & 1) dot(left + 3 + n * 12 + x, top + 3 + y, 255)
  }
}

/** Pictures side by side, each with its time. */
export function sheet (frames, zero, columns = COLUMNS) {
  const [w, h] = [frames[0].picture.width, frames[0].picture.height]
  const rows = Math.ceil(frames.length / columns)
  const whole = { width: columns * (w + 4), height: rows * (h + 4), at: Buffer.alloc(columns * (w + 4) * rows * (h + 4) * 3) }
  for (const [n, { picture, time }] of frames.entries()) {
    const [left, top] = [n % columns * (w + 4), Math.floor(n / columns) * (h + 4)]
    for (let y = 0; y < h; y++) picture.at.copy(whole.at, ((top + y) * whole.width + left) * 3, y * w * 3, (y + 1) * w * 3)
    const ms = Math.round(time - zero)
    label(whole, `${ms > 0 ? '+' : ''}${ms}`, left, top)
  }
  return writePng(whole)
}

/** Which pictures go on the sheets: { name, zero, frames } for the whole film and for the time around each mark. */
export function sheetsOf (frames, marks, most = COLUMNS * ROWS) {
  if (!frames.length) return []
  const evenly = (list) => list.length <= most ? list : Array.from({ length: most }, (_, n) => list[Math.floor(n * list.length / most)])
  const out = [{ name: 'all', zero: frames[0].time, frames: evenly(frames) }]
  for (const [n, mark] of marks.entries()) {
    const near = frames.filter(f => f.time >= mark - BEFORE && f.time <= mark + AFTER)
    if (near.length) out.push({ name: `mark ${n + 1}`, zero: mark, frames: near.slice(0, most) })
  }
  return out
}

/** For each mark the longest time around it without another picture, in milliseconds. Where nothing on the screen changes, that says nothing. */
export function standstills (times, marks) {
  return marks.map(mark => {
    const near = times.filter(time => time >= mark - BEFORE && time <= mark + AFTER)
    return Math.max(0, ...near.slice(1).map((time, n) => time - near[n]))
  })
}

/**
 * Films `display` until `cut` is called, which gives the names of the sheets, how many pictures there were, and how long the screen stood still around each mark. `mark` says that something
 * happens now: the pictures around it get a sheet of their own.
 */
export function startFilm (display, dir, name) {
  const child = fork(fileURLToPath(import.meta.url), [display.framebuffer, dir, name], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  let began
  const begun = new Promise(resolve => { began = resolve })
  const ended = new Promise((resolve, reject) => {
    child.on('message', (said) => said.files ? resolve(said) : began())
    child.once('error', reject)
    child.once('exit', code => reject(new Error(`the film ended with status ${code}`)))
  })
  ended.catch(() => {})
  return {
    /** The first picture is there. */
    begun,
    mark: (time = Date.now()) => { if (child.connected) child.send({ mark: time }) },
    async cut () {
      if (child.connected) child.send({ cut: true })
      const timer = setTimeout(() => child.kill('SIGKILL'), 60000)
      try { return await ended } finally { clearTimeout(timer) }
    }
  }
}

function record (file, dir, name) {
  const fd = fs.openSync(file, 'r')
  const head = Buffer.alloc(100)
  fs.readSync(fd, head, 0, 100, 0)
  const screen = screenIn(head)
  const size = screen.at + screen.row * screen.height
  let [now, before] = [Buffer.alloc(size), Buffer.alloc(size)]
  const frames = []
  const marks = []
  const look = () => {
    const time = Date.now()
    fs.readSync(fd, now, 0, size, 0)
    if (!now.equals(before)) {
      frames.push({ time, picture: smaller(now, screen) });
      [now, before] = [before, now]
    }
    if (frames.length >= MOST) clearInterval(timer)
  }
  look()
  process.send({ begun: true })
  const timer = setInterval(look, 12)
  process.on('disconnect', () => process.exit(1))
  process.on('message', ({ mark, cut }) => {
    if (mark) marks.push(mark)
    if (!cut) return
    clearInterval(timer)
    const files = []
    fs.mkdirSync(dir, { recursive: true })
    for (const s of sheetsOf(frames, marks)) {
      const label = `film-${name}-${s.name}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
      fs.writeFileSync(path.join(dir, `${label}.png`), sheet(s.frames, s.zero))
      files.push(`${label}.png`)
    }
    const ms = frames.length ? frames.at(-1).time - frames[0].time : 0
    process.send({ files, pictures: frames.length, ms, marks: marks.map(m => m - (frames[0]?.time ?? m)), still: standstills(frames.map(f => f.time), marks) }, () => process.exit(0))
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) record(...process.argv.slice(2))
