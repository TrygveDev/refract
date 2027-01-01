// What a server process takes: its memory and processor time, and what its own `/profile plugins` says of Refract.
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'

const MB = 1048576
const done = child => new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve) })
const said = async (...args) => (await promisify(execFile)('sudo', args, { encoding: 'utf8', maxBuffer: 256 * MB })).stdout

// On Linux Calcite runs the server as a process of the one that was started, so with those.
export const family = id => [id, ...fs.readFileSync(`/proc/${id}/task/${id}/children`, 'utf8').split(' ').filter(Boolean).flatMap(family)]

/**
 * Looks a thousand times a second at what a process is doing, for `seconds`, with Linux's `perf`. Leaves `perf.txt` in `dir`: the
 * share of each function, thread by thread. Then it looks for half of that at who called whom on the server's thread, for
 * `perf-callers.txt`, by the frame pointers. The plugin's library keeps them, and Calcite's own program doesn't, so there only the function itself is seen.
 * The players are in this process, so nothing here may hold it up: they would stand still while their server is looked at.
 * `perf-lines.txt` has the dearest functions of the plugin's library, one instruction a line, with where in them the time went. Gives the lines of the largest shares.
 */
export async function sampleProcess (pid, seconds, dir) {
  const data = path.join(dir, 'perf.data')
  const look = (...how) => done(spawn('sudo', ['perf', 'record', '-q', '-e', 'cpu-clock', '-F', '997', ...how], { stdio: ['ignore', 'ignore', 'inherit'] }))
  await look('-p', family(pid).join(','), '-o', data, '--', 'sleep', String(seconds))
  const report = by => said('perf', 'report', '-i', data, '--stdio', '--no-children', '-s', by, '--percent-limit', '0.03')
  const [parts, functions] = [await report('comm,dso'), await report('comm,dso,symbol')]
  fs.writeFileSync(path.join(dir, 'perf.txt'), `${parts}\n${functions}`)
  const dearest = []
  for (const name of pluginsOwn(functions).slice(0, 6)) {
    dearest.push(await said('perf', 'annotate', '-i', data, '--stdio', '--stdio-color', 'never', '--no-source', '-s', name).catch(e => `${name}: ${e.message}`))
  }
  fs.writeFileSync(path.join(dir, 'perf-lines.txt'), dearest.join('\n\n'))
  await said('rm', '-f', data)
  const named = (id, task) => { try { return fs.readFileSync(`/proc/${id}/task/${task}/comm`, 'utf8').trim() } catch { return '' } }
  const server = family(pid).flatMap(id => fs.readdirSync(`/proc/${id}/task`).filter(task => named(id, task) === 'Server thread'))[0]
  if (server) {
    await look('--call-graph', 'fp', '-t', server, '-o', data, '--', 'sleep', String(Math.ceil(seconds / 2)))
    const script = spawn('sudo', ['perf', 'script', '-i', data, '--no-inline', '-F', 'ip,sym,dso'], { stdio: ['ignore', 'pipe', 'ignore'] })
    fs.writeFileSync(path.join(dir, 'perf-callers.txt'), await callersIn(readline.createInterface({ input: script.stdout })))
    await said('rm', '-f', data)
  }
  const rows = (text, n) => text.split('\n').filter(l => /^\s+[\d.]+%/.test(l)).slice(0, n).map(l => l.trimEnd())
  return [...rows(parts, 12), '', ...rows(functions, 70)]
}

/** The functions of the plugin's library on the server's thread, dearest first, from what `perf report -s comm,dso,symbol` writes. */
export const pluginsOwn = text => [...text.matchAll(/^\s+[\d.]+%\s+Server thread\s+linux-x64\.so\s+\[\.\] (\S+)/gm)].map(([, name]) => name)

/**
 * From the lines `perf script -F ip,sym,dso` writes, a stack for each time it looked: the share of the time in which each function was running or
 * waited for one it had called, and who had libc, the system or what Calx puts in every program copy, clear, allocate, give back or read a
 * clock, by the three functions that led there.
 */
export async function callersIn (lines, top = 700) {
  const [within, asked] = [new Map(), new Map()]
  const more = (map, key) => map.set(key, (map.get(key) ?? 0) + 1)
  let samples = 0
  const count = sample => {
    const frames = [...sample.matchAll(/^\s*[0-9a-f]+ (.+?) \((.+?)\)$/gm)].map(([, name, file]) => ({ name: name.replace(/\+0x[0-9a-f]+$/, ''), libc: /\/libc[.-]/.test(file), system: /\/(libc|ld-linux[^/]*)[.-]|^\[/.test(file) || /^(cx_(alloc|free|realloc|copy|drop)|ph_)/.test(name) }))
    if (!frames.length) return
    samples++
    for (const name of new Set(frames.map(f => f.libc ? `libc ${f.name}` : f.name))) more(within, name)
    const caller = frames.findIndex(f => !f.system)
    if (caller > 0) more(asked, `${frames[caller - 1].name} for ${frames.slice(caller, caller + 4).map(f => f.name).join(' < ')}`)
  }
  let sample = ''
  for await (const line of lines) {
    if (line) sample += `${line}\n`
    else { count(sample); sample = '' }
  }
  count(sample)
  const listed = map => [...map].sort((a, b) => b[1] - a[1]).slice(0, top).map(([name, n]) => `${(100 * n / samples).toFixed(2).padStart(6)} %  ${name}`).join('\n')
  return `${samples} looks at the server's thread\n\nRunning, or waiting for what it called:\n${listed(within)}\n\nIn libc, the system or what Calx puts in:\n${listed(asked)}\n`
}

/**
 * What each kind of thread of a process has had since it started, on Linux: `{ name: [ran, waited] }` in milliseconds. A thread waits
 * when it has work and every processor is taken, here also by the players' own processes.
 */
export function threadTimes (pid) {
  const times = {}
  for (const id of family(pid)) {
    for (const task of fs.readdirSync(`/proc/${id}/task`)) {
      try {
        const name = fs.readFileSync(`/proc/${id}/task/${task}/comm`, 'utf8').trim()
        const [ran, waited] = fs.readFileSync(`/proc/${id}/task/${task}/schedstat`, 'utf8').split(' ').map(ns => Number(ns) / 1e6)
        const sum = times[name] ??= [0, 0]
        sum[0] += ran
        sum[1] += waited
      } catch {} // It ended meanwhile.
    }
  }
  return times
}

/** Reads a process every `every` seconds: `{ at, private, resident, cpu }`, in MiB and seconds of processor time, and on Linux `threads`. */
export function watchProcess (pid, every, got) {
  if (process.platform === 'win32') {
    // Calcite runs the server as a process of the one that was started here too, so with those.
    const script = `while ($true) { $ids = @(${pid}); for ($i = 0; $i -lt $ids.Count; $i++) { $ids += @((Get-CimInstance Win32_Process -Filter "ParentProcessId=$($ids[$i])").ProcessId | Where-Object { $_ }) }; $a = 0; $b = 0; $c = 0; foreach ($p in (Get-Process -Id $ids -ErrorAction SilentlyContinue)) { $a += $p.PrivateMemorySize64; $b += $p.WorkingSet64; $c += $p.TotalProcessorTime.TotalSeconds }; if ($a -eq 0) { exit }; [Console]::Out.WriteLine("$a $b $($c.ToString([Globalization.CultureInfo]::InvariantCulture))"); Start-Sleep -Seconds ${every} }`
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
    let rest = ''
    child.stdout.on('data', d => {
      const lines = (rest + d).split(/\r?\n/)
      rest = lines.pop()
      for (const l of lines) { const [a, b, c] = l.split(' ').map(Number); if (c >= 0) got({ at: Date.now(), private: a / MB, resident: b / MB, cpu: c }) }
    })
    return () => child.kill()
  }
  const field = (text, name) => Number(new RegExp(`${name}:\\s+(\\d+)`).exec(text)?.[1] ?? 0) / 1024
  const read = () => {
    const sum = { at: Date.now(), private: 0, resident: 0, cpu: 0 }
    try {
      for (const id of family(pid)) {
        const status = fs.readFileSync(`/proc/${id}/status`, 'utf8')
        const stat = fs.readFileSync(`/proc/${id}/stat`, 'utf8').split(') ')[1].split(' ')
        sum.private += field(status, 'RssAnon') + field(status, 'VmSwap')
        sum.resident += field(status, 'VmRSS')
        sum.cpu += (Number(stat[11]) + Number(stat[12])) / 100
      }
      sum.threads = threadTimes(pid)
      got(sum)
    } catch {}
  }
  const timer = setInterval(read, every * 1000)
  return () => clearInterval(timer)
}

/** The whole machine's load since the last call, from 0 to 1. */
export function machineLoad () {
  let before = os.cpus()
  return () => {
    const now = os.cpus()
    let busy = 0
    let all = 0
    now.forEach((c, i) => {
      const was = before[i].times
      const total = Object.keys(c.times).reduce((n, k) => n + c.times[k] - was[k], 0)
      all += total
      busy += total - (c.times.idle - was.idle)
    })
    before = now
    return all ? busy / all : 0
  }
}

/** The ticks of `/profile start` to `stop`, from the report Calcite leaves in the server's folder. */
export async function profiled (dir, keep) {
  const folder = path.join(dir, 'debug', 'profiling')
  for (const by = Date.now() + 20000; Date.now() < by; await sleep(250)) {
    const file = fs.existsSync(folder) && fs.readdirSync(folder).find(f => f.endsWith('.calcite-profile.json'))
    if (!file) continue
    try {
      const { summary, ticks, tick_count: count } = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'))
      if (keep) for (const f of fs.readdirSync(folder).filter(f => /\.calcite-profile\.(json|txt)$/.test(f))) fs.copyFileSync(path.join(folder, f), path.join(keep, `calcite-profile${path.extname(f)}`))
      return { summary, count, ticks: ticks.map(t => [t.ns, t.plugin_ns]) }
    } catch {}
  }
  return null
}
