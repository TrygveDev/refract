// The entities a server tells no player of. Nobody sees one on any version, so nobody lacks it where the game has none by that name (`how-much.js`).

// Its class, and what that throws where others make the packet that shows them (`Marker.getAddEntityPacket`, 26.4.1 jar).
const KEEPS_QUIET = { marker: ['net/minecraft/world/entity/Marker.class', 'getAddEntityPacket', 'Markers should never be sent'] }

/** Their names in the newest game's `jar`. One that is sent from some version on is no longer here, and counts as missing by itself. */
export const untold = jar => Object.entries(KEEPS_QUIET).filter(([, [file, ...words]]) => { const code = jar.readPath(file); return words.every(w => code.includes(w)) }).map(([name]) => name)
