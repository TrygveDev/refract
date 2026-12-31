// The threads build.js works in: as many versions at once as there are processors and memory for.
import { Worker } from 'node:worker_threads'
import { alone, atOnce } from './room.js'

// The gigabytes all versions take together however many lanes make them, and what each lane takes beside that. With two lanes the most was 7.1, with
// three 8.5 and with four 10.1 (31 December 2026, all versions on GitHub's machines). Where nobody works, the 4 that room.js leaves are those of the first.
const [ALL, EACH] = [4, 1.5]

export class Lanes {
  /** For `count` versions. `data` gives what lane.js is told at its start, and is only asked when a lane is. */
  constructor (count, data) {
    const most = alone() ? atOnce(2, { most: count }) : atOnce(EACH, { most: count, held: ALL })
    Object.assign(this, { most, data, all: [], waiting: [], done: 0, has: new Map() })
  }

  /** What lane.js answers for `entry` of clients.js, with the finished pack `zip` or without. */
  ask (entry, zip) {
    return new Promise((resolve, reject) => {
      this.waiting.push({ entry, zip, resolve, reject })
      this.next()
    })
  }

  next () {
    // The lane that made a version reads its pack back.
    for (const work of [...this.waiting]) {
      const own = this.has.get(work.entry)
      const lane = own ? !own.work && own : this.all.find(l => !l.work) ?? this.open()
      if (!lane) continue
      this.waiting.splice(this.waiting.indexOf(work), 1)
      lane.work = work
      if (!own) { this.has.set(work.entry, lane); this.done++ }
      lane.postMessage({ entry: work.entry, zip: work.zip })
    }
  }

  open () {
    if (this.all.length >= this.most) return
    this.known ??= this.data()
    const lane = new Worker(new URL('./lane.js', import.meta.url), { workerData: this.known, resourceLimits: { maxOldGenerationSizeMb: 4096 } })
    lane.on('message', ({ said, error }) => {
      const { resolve, reject } = lane.work
      lane.work = null
      if (error) reject(error)
      else resolve(said)
      this.next()
    })
    lane.on('error', error => lane.work?.reject(error))
    this.all.push(lane)
    return lane
  }

  /** Lets each lane come to its end by itself. */
  close () { for (const lane of this.all) lane.postMessage('done') }
}
