/**
 * How far above the server's Y a client's Y lies in the overworld, where the bot's console
 * stages run. A client of 1.16.5 (754) or older has a world of y 0 to 255, so step `s754_755`
 * shows it the lowest 256 blocks of a dimension with the lowest at its y 0. Calcite's overworld
 * starts at y -64, so such a client's Y is 64 above the server's. The squid backend is a vanilla
 * server of the client's own era and moves nothing.
 */
export function consoleLiftFor (backendKind, clientProtocol) {
  return backendKind === 'calcite' && clientProtocol <= 754 ? 64 : 0
}

/**
 * How many blocks higher the client's Y are after this `position`, when it is the one with which `s754_755` moves the window onto the
 * world: relative in all, and only up or down by whole sections. A teleport of the server's can move it too, and doesn't show it.
 */
export function windowMoves (clientProtocol, { x, y, z, yaw, pitch, flags }) {
  const whole = clientProtocol <= 754 && flags === 0x1F && !x && !z && !yaw && !pitch && y % 16 === 0
  return whole ? y : 0
}
