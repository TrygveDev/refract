// A bot of 26.4 or newer with an account: it logs in with the key exchange those versions have, and signs what it says, as the
// game does. The account is one of lib/real-client/account.js, which stands in for Mojang's service.
import { createCipheriv, createDecipheriv, createHmac, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomUUID, sign } from 'node:crypto'
import { ModernClient } from './modern-wire.js'

const i32 = n => { const b = Buffer.alloc(4); b.writeInt32BE(n); return b }
const i64 = n => { const b = Buffer.alloc(8); b.writeBigInt64BE(BigInt(n)); return b }
const uuidBytes = uuid => Buffer.from(uuid.replaceAll('-', ''), 'hex')
const PLUS = Buffer.from('+')

// Three longs the game mixes into the salt of the exchange.
const SALT = Buffer.concat([3195254534265565831n, 8302438179253405948n, 6794457759077931664n].map(i64))

/** Two starts of 16 bytes for the ciphers, for what comes and what goes: Java's `Random` with the hash of `seed`. */
function starts (seed) {
  let hash = 1
  for (const b of seed) hash = Math.imul(hash, 31) + (b << 24 >> 24) | 0
  const mask = (1n << 48n) - 1n
  let state = (BigInt.asUintN(64, BigInt(hash)) ^ 0x5DEECE66Dn) & mask
  const next = () => {
    const out = Buffer.alloc(16)
    for (let i = 0; i < 16; i += 4) {
      state = (state * 0x5DEECE66Dn + 0xBn) & mask
      out.writeUInt32LE(Number(BigInt.asUintN(32, state >> 16n)), i)
    }
    return out
  }
  return [next(), next()]
}

/** 25 bytes in the 32 letters 0 to 9 and A to V. */
const letters = bytes => [...bytes].map(b => b.toString(2).padStart(8, '0')).join('').match(/.{5}/g).map(five => parseInt(five, 2).toString(32).toUpperCase()).join('')

/** What the player's side of the exchange comes to, for the server's packet `key`. */
export function exchange (protocol, name, { salt, serverId, publicKey, shouldAuthenticate }) {
  const own = generateKeyPairSync('x25519')
  const mine = own.publicKey.export({ type: 'spki', format: 'der' })
  const shared = diffieHellman({ privateKey: own.privateKey, publicKey: createPublicKey({ key: publicKey, type: 'spki', format: 'der' }) })
  const derive = (what, length) => Buffer.from(hkdfSync('sha256', shared, Buffer.concat([i64(salt), SALT]), what, length))
  const both = `a=${serverId};b=${name}`
  const signature = createHmac('sha256', derive(`verify;${both}`, 32)).update(Buffer.concat([
    i32(protocol), PLUS, i64(salt), PLUS, Buffer.of(shouldAuthenticate ? 1 : 2), PLUS, Buffer.from(serverId), PLUS, publicKey, PLUS, Buffer.from(name), PLUS, mine
  ])).digest()
  const digest = createHmac('sha256', derive(`authenticate;${both}`, 32)).update(Buffer.concat([publicKey, PLUS, mine])).digest()
  const [comes, goes] = starts(signature)
  return {
    publicKey: mine,
    signature,
    /** What the session service is asked about. */
    digest: letters(digest.subarray(0, 25)),
    decipher: () => createDecipheriv('aes-128-cfb8', derive(`a_to_b;${both};protocol=${protocol}`, 16), comes),
    cipher: () => createCipheriv('aes-128-cfb8', derive(`b_to_a;${both};protocol=${protocol}`, 16), goes)
  }
}

/** `account` is `{ origin, name, id, uuid, token, keys }`: where the service is, the player, and their chat keys (lib/chat-keys.js). */
export class OnlineClient extends ModernClient {
  constructor (version, report, trace, observe, account) {
    super(version, report, trace, observe)
    this.account = account
    this.session = { uuid: randomUUID(), index: 0 }
  }

  write (bytes) { super.write(this.cipher ? this.cipher.update(bytes) : bytes) }
  read (bytes) { super.read(this.decipher ? this.decipher.update(bytes) : bytes) }

  receive (name, data) {
    if (this.state === 'login' && name === 'key') this.answer(data).catch(err => { this.failure ??= err; this.socket.destroy() })
    if (this.state === 'login' && name === 'apply_options') {
      this.send('options_applied')
      this.cipher = this.keys.cipher()
      this.decipher = this.keys.decipher()
    }
    super.receive(name, data)
    if (this.state === 'play' && name === 'login') {
      this.enforced = data.enforcesSecureChat
      const { keys } = this.account
      this.send('chat_session_update', { sessionUUID: this.session.uuid, expireTime: BigInt(keys.expiresOn.getTime()), publicKey: keys.public.export({ type: 'spki', format: 'der' }), signature: keys.signatureV2 })
    }
  }

  async answer (key) {
    const { origin, name, id, token } = this.account
    this.keys = exchange(this.version.protocol, name, key)
    const joined = await fetch(`${origin}/session/minecraft/join`, { method: 'POST', body: JSON.stringify({ accessToken: token, selectedProfile: id, serverId: this.keys.digest }) })
    if (joined.status !== 204) throw new Error(`the session service answered ${joined.status}`)
    this.send('encryption_begin', { publicKey: this.keys.publicKey, signature: this.keys.signature })
  }

  /** What goes with the words `text`: when they were said, and that it was this player. They say that they have seen nobody else's. */
  signed (text, timestamp, salt) {
    const words = Buffer.from(text)
    return sign('sha256', Buffer.concat([
      i32(1), uuidBytes(this.account.uuid), uuidBytes(this.session.uuid), i32(this.session.index++), i64(salt), i64(timestamp / 1000n), i32(words.length), words, i32(0)
    ]), this.account.keys.private)
  }

  /** Says it, or types the command it is. `words` is a command's argument that the game signs, by its name and with what is in it. */
  say (text, words) {
    const [timestamp, salt] = [BigInt(Date.now()), 1n]
    const seen = { acknowledged: Buffer.alloc(3), checksum: 1 }
    if (!text.startsWith('/')) return this.send('chat_message', { message: text, timestamp, salt, signature: this.signed(text, timestamp, salt), offset: 0, ...seen })
    this.send('chat_command_signed', {
      command: text.slice(1), timestamp, salt, messageCount: 0, ...seen,
      argumentSignatures: Object.entries(words).map(([argumentName, said]) => ({ argumentName, signature: this.signed(said, timestamp, salt) }))
    })
  }
}
