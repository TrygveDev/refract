// The stages in the order they run. Each starts from a clean world and inventory, so the order
// only decides what a reader sees first.
import dig from './dig.js'
import refused from './refused.js'
import pickup from './pickup.js'
import drop from './drop.js'
import names from './names.js'
import place, { placingWhileMoving } from './place.js'
import fire from './fire.js'
import text from './text.js'
import newerTexts from './newer-texts.js'
import hotbarLine from './hotbar-line.js'
import newerPotions from './newer-potions.js'
import menuItems from './menu-items.js'
import commands from './commands.js'
import question from './question.js'
import kick from './kick.js'
import teleport from './teleport.js'
import teleportKinds from './teleport-kinds.js'
import substitute from './substitute.js'
import window from './window.js'
import use from './use.js'
import fight from './fight.js'
import blows from './blows.js'
import shield from './shield.js'
import besideASpear from './beside-a-spear.js'
import missiles from './missiles.js'
import swing from './swing.js'
import mobNames from './mob-names.js'
import mannequin from './mannequin.js'
import joinsByMobs from './joins-by-mobs.js'
import mobLooks from './mob-looks.js'
import floatingText from './floating-text.js'
import riders from './riders.js'
import displays from './displays.js'
import clickAreas from './click-areas.js'
import cushion from './cushion.js'
import fastClicks from './fast-clicks.js'
import steadyClicks from './steady-clicks.js'
import sneak from './sneak.js'
import effects from './effects.js'
import vitals from './vitals.js'
import worlds from './worlds.js'
import ownWorlds from './own-worlds.js'
import pluginWorlds from './plugin-worlds.js'
import modes from './modes.js'
import elytra from './elytra.js'
import bed from './bed.js'
import otherPlayer from './other-player.js'
import guesses from './guesses.js'
import crossing from './crossing.js'
import scoreboard from './scoreboard.js'
import sidebar from './sidebar.js'
import bossBar from './boss-bar.js'
import protectedArea from './protected.js'
import buckets from './buckets.js'
import stonecutter from './stonecutter.js'
import newBlocks from './new-blocks.js'
import blockLooks from './block-looks.js'
import blockDisplays from './block-displays.js'
import lightMarks from './light-marks.js'
import cages from './cages.js'
import wholeBlocks from './whole-blocks.js'
import buildOn from './build-on.js'
import tripwire from './tripwire.js'
import stand from './stand.js'
import steerThrough from './steer-through.js'
import walkThrough from './walk-through.js'
import softGround from './soft-ground.js'
import newerLights from './newer-lights.js'
import oneClick from './one-click.js'
import waterPlants from './water-plants.js'
import storage from './storage.js'
import crafting from './crafting.js'
import recipeBook from './recipe-book.js'
import furnaces from './furnaces.js'
import brewing from './brewing.js'
import anvil from './anvil.js'
import enchanting from './enchanting.js'
import beacon from './beacon.js'
import trading, { tradeAtDeath } from './trading.js'
import riding from './riding.js'
import mounts from './mounts.js'
import longRide from './long-ride.js'
import lateClick from './late-click.js'
import lentClicks from './lent-clicks.js'
import husbandry from './husbandry.js'
import byHand from './by-hand.js'
import writingSigns from './writing-signs.js'
import thereAndBack from './there-and-back.js'
import lectern from './lectern.js'
import workshop from './workshop.js'
import smithing from './smithing.js'
import closing, { pickupAtClose } from './closing.js'
import pockets from './pockets.js'
import wearing from './wearing.js'
import bundle from './bundle.js'
import shelves from './shelves.js'
import shelfSides from './shelf-sides.js'
import usedOnce from './used-once.js'
import stacks from './stacks.js'
import hidden from './hidden.js'
import lines from './lines.js'
import holding from './holding.js'
import bubbles from './bubbles.js'
import particles from './particles.js'
import falls from './falls.js'
import riptide from './riptide.js'
import signs from './signs.js'
import creative from './creative.js'
import pickBlock from './pick-block.js'
import otherHand from './other-hand.js'
import riderClicks from './rider-clicks.js'
import operator from './operator.js'
import border from './border.js'
import map from './map.js'
import explorerMap from './explorer-map.js'
import sounds from './sounds.js'
import ownSounds from './own-sounds.js'
import hoard from './hoard.js'

export const STAGES = [
  dig,
  newBlocks,
  blockLooks, blockDisplays, lightMarks, cages, wholeBlocks, buildOn, tripwire,
  stand,
  walkThrough, softGround, newerLights, steerThrough,
  oneClick, waterPlants,
  refused,
  pickup,
  drop,
  names,
  place, placingWhileMoving,
  fire,
  teleport, teleportKinds,
  text,
  newerTexts, hotbarLine, newerPotions, menuItems,
  kick,
  // Before `commands`, which types so many that the server ends the connection at the next one of a player who is no operator.
  question,
  commands,
  substitute,
  window,
  guesses,
  crossing,
  fastClicks, steadyClicks,
  use,
  sneak,
  effects,
  vitals,
  worlds, modes, elytra, bed, otherPlayer,
  ownWorlds, pluginWorlds,
  fight,
  blows,
  besideASpear, shield,
  missiles,
  swing,
  mobNames,
  mobLooks, joinsByMobs,
  mannequin, hidden, lines,
  floatingText,
  riders,
  displays,
  clickAreas, cushion,
  scoreboard,
  sidebar,
  bossBar,
  protectedArea,
  buckets,
  stonecutter,
  storage,
  hoard,
  crafting,
  recipeBook,
  furnaces,
  brewing,
  anvil,
  enchanting,
  beacon,
  trading, tradeAtDeath,
  riding,
  mounts,
  longRide,
  husbandry, byHand, writingSigns, signs,
  thereAndBack,
  lectern,
  workshop,
  smithing,
  closing, pickupAtClose,
  pockets,
  wearing,
  bundle,
  shelves, shelfSides,
  usedOnce,
  lateClick,
  lentClicks,
  stacks,
  holding,
  bubbles,
  particles,
  falls,
  riptide,
  creative, pickBlock,
  otherHand, riderClicks,
  operator,
  border,
  map,
  explorerMap,
  sounds, ownSounds
]
