// The stages in the order they run. Each starts from a clean world and inventory, so the order
// only decides what a reader sees first.
import dig from './dig.js'
import pickup from './pickup.js'
import drop from './drop.js'

export const STAGES = [dig, pickup, drop]
