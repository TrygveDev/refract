// What a player notices of an entity's data, and what each entity can wear. The table of
// docs/ENTITIES.md is made with it (lib/entity-table.js); everything else there is measured.

/**
 * The synched fields a player can see, by what they show. A field that is in no list here and not in
 * `UNSEEN` stops the table, so that a new version's fields get a place.
 */
export const SEEN = {
  young: ['AgeableMob.baby', 'Zombie.baby', 'Piglin.baby', 'Zoglin.baby'],
  kind: [
    'Axolotl.variant', 'Bogged.sheared', 'Cat.variant', 'Chicken.variant', 'CopperGolem.weather_state', 'Cow.variant', 'Fox.type', 'Frog.variant',
    'Goat.has_left_horn', 'Goat.has_right_horn', 'Horse.type_variant', 'Llama.variant', 'Mannequin.profile', 'MushroomCow.type', 'Painting.painting_variant', 'Panda.hidden_gene',
    'Panda.main_gene', 'Parrot.variant', 'Phantom.size', 'Pig.variant', 'Rabbit.type', 'Salmon.type', 'Shulker.color', 'TropicalFish.type_variant',
    'Villager.villager_data', 'Wolf.variant', 'Zombie.special_type', 'ZombieNautilus.variant', 'ZombieVillager.villager_data'
  ],
  shows: [
    'AreaEffectCloud.particle', 'AreaEffectCloud.radius', 'Arrow.effect_color', 'Cushion.color', 'Display$BlockDisplay.block_state', 'Display$ItemDisplay.item_stack',
    'Display$TextDisplay.text', 'EyeOfEnder.item_stack', 'Fireball.item_stack', 'OminousItemSpawner.item', 'PrimedTnt.block_state', 'ThrowableItemProjectile.item_stack',
    'ThrownTrident.foil'
  ],
  does: [
    'AbstractBoat.bubble_time', 'Allay.dancing', 'Armadillo.armadillo_state', 'Axolotl.playing_dead', 'Bee.flags', 'Camel.dash', 'Camel.last_pose_change_tick',
    'Cat.is_lying', 'Cat.relax_state_one', 'CopperGolem.copper_golem_state', 'Creaking.is_active', 'Creaking.is_tearing_down', 'EndCrystal.beam_target', 'EnderDragon.phase',
    'Fox.flags', 'Frog.tongue_target', 'GlowSquid.dark_ticks_remaining', 'Mob.mob_flags', 'Panda.eat_counter', 'Panda.flags', 'Panda.sneeze_counter', 'Panda.unhappy_counter',
    'Piglin.is_charging_crossbow', 'Piglin.is_dancing', 'Pillager.is_charging_crossbow', 'PolarBear.standing', 'PrimedTnt.fuse', 'Pufferfish.puff_state',
    'Raider.is_celebrating', 'Shulker.attach_face', 'Shulker.peek', 'Sniffer.state', 'SpellcasterIllager.spell_casting', 'Strider.suffocating',
    'TamableAnimal.flags', 'Vex.flags', 'Warden.client_anger_level', 'Wolf.anger_end_time', 'Zombie.drowned_conversion', 'Zombie.frostbite_conversion'
  ]
}

/** Fields that change nothing a player sees, or only on a client that has them. */
export const UNSEEN = [
  /^AbstractArrow\.(in_ground|pierce_level)$/, /\.from_bucket$/, /\.age_locked$/, /\.sound_variant$/, /\.villager_data_finalized$/, /\.immune_to_zombification$/,
  /^AbstractBoat\.paddle_/, /^AbstractNautilus\.dash$/, /^AbstractVillager\.unhappy_counter$/, /^Allay\.can_duplicate$/, /^AreaEffectCloud\.waiting$/, /^Avatar\./,
  /^Bee\.anger_end_time$/, /^Creaking\.(can_move|home_pos)$/, /^Display\./, /^Dolphin\./, /^EndCrystal\.show_bottom$/, /^Enderman\.stared_at$/, /^Entity\./, /^ExperienceOrb\.value$/,
  /^FallingBlockEntity\.start_pos$/, /^FireworkRocketEntity\.(attached_to_target|shot_at_angle)$/, /^FishingHook\.biting$/, /^Fox\.trusted_id_/, /^Goat\.is_screaming_goat$/,
  /^HangingEntity\.direction$/, /^HappyGhast\./, /^Interaction\./, /^LivingEntity\./, /^Llama\.strength$/, /^Mannequin\.(description|immovable)$/, /^Ocelot\.trusting$/,
  /^Pig\.boost_time$/, /^Player\./, /^Skeleton\.stray_conversion$/, /^Sniffer\.drop_seed_at_tick$/, /^SnowGolem\.pumpkin$/, /^Strider\.boost_time$/, /^SulfurCube\.max_fuse$/,
  /^TamableAnimal\.owneruuid$/, /^ThrownTrident\.loyalty$/, /^Turtle\./, /^Display\$/
]

const list = text => text.split(' ')
const HUMANS = list('armor_stand bogged drowned frostbite giant husk mannequin parched piglin piglin_brute player skeleton stray wither_skeleton zombie zombie_villager zombified_piglin')
/** What a player can see on the entities of the newest version, by the slots of `entity_equipment`. */
export const WEARS = Object.fromEntries([
  ...HUMANS.map(t => [t, 'hand armor']),
  ...list('allay copper_golem fox illusioner panda pillager vindicator wandering_trader witch villager').map(t => [t, 'hand']),
  ...list('donkey mule pig strider camel camel_husk').map(t => [t, 'saddle']),
  ...list('horse nautilus skeleton_horse zombie_horse zombie_nautilus').map(t => [t, 'body saddle']),
  ...list('happy_ghast llama trader_llama wolf').map(t => [t, 'body'])
].map(([t, slots]) => [t, list(slots)]))

/** What the models of older clients draw, where that is less than what the packet can hold. */
const DRAWN = {
  ...WEARS,
  zombie_pigman: ['hand', 'armor'],
  skeleton_horse: [],
  zombie_horse: [],
  // An older horse has its saddle and armour in its data.
  horse: ['body', 'saddle']
}
export const draws = (type, slot, protocol) => {
  if (type === 'wolf') return protocol >= 766
  return (DRAWN[type] ?? []).includes(slot)
}

/** The slot of `entity_equipment` and an item of the newest version for it. */
export const SLOTS = { hand: 0, armor: 5, body: 6, saddle: 7 }
export const WORN = {
  hand: () => 'iron_sword',
  armor: () => 'iron_helmet',
  saddle: () => 'saddle',
  body: type => /llama/.test(type) ? 'red_carpet' : /nautilus/.test(type) ? 'iron_nautilus_armor' : type === 'wolf' ? 'wolf_armor' : type === 'happy_ghast' ? 'red_harness' : 'iron_horse_armor'
}
