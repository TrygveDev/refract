// What the pack tells a game from 1.17 to 1.19.3 of how to draw, in its own words for a graphics card: a game takes the last step to a dot of the picture from a file (`.fsh`), and the one before it, for each corner of
// what it draws (`.vsh`), and a pack may have others in their place. Up to 1.16.5 there is no such file, and from 1.19.4 on there is no need, as displays show the newer blocks. The games' own files (`shaders/core` in the 1.17.1, 1.18.2,
// 1.19.2 and 1.19.3 jars) are the same in all of them, and what these do is the same but for what is said here.

/** The first protocol (1.17) whose pack may say how a dot is drawn. */
export const SHADERS = 755

/** How strong, of 255, the dots of a picture are that has no shade: what is worn is drawn as bright as in a block then. No picture of a block or an item has a dot like that. */
export const UNSHADED = 254

/** The same for a picture with the shade of its sides that lies beside the block itself, as a carpet near by does among those farther off (`closeUp` in coats.js). */
export const BESIDE = 253

/** What a corner says to a dot beside the light of a block, so that another pack's file isn't taken for ours. No corner in view is there. */
const OURS = -64

/** The least of a ghost that is drawn. A spectator sees 0.15 of what is invisible, and an armor stand in the pack has a ninth of its strength (`clearGhosts` in files.js). */
const LEAST = 0.02

/** The first protocol (1.18) with a game that may have its fog in another shape than a ball (1.18.2). The others with the same pack say nothing of it, which is a ball. */
const FOG_SHAPES = 757
const FOG = '  if (FogShape != 0) vertexDistance = max(length((ModelViewMat * vec4(Position.x, 0.0, Position.z, 1.0)).xyz), length((ModelViewMat * vec4(0.0, Position.y, 0.0, 1.0)).xyz));\n'

// These games draw a block as bright as halfway between its light and the one below, and what is worn as bright as its light (`minecraft_sample_lightmap` in light.glsl, and `texelFetch` here). By day that is 12 % more on 1.17.1
// and 5 % on 1.19.3 (measured), which shows beside the same block. So a corner says both, the light of a block in `normal`, which no file of the games' reads.
const lights = shapes => `#version 150
#moj_import <light.glsl>
in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV1;
in ivec2 UV2;
in vec3 Normal;
uniform sampler2D Sampler1;
uniform sampler2D Sampler2;
uniform mat4 ModelViewMat;
uniform mat4 ProjMat;
uniform vec3 Light0_Direction;
uniform vec3 Light1_Direction;
${shapes ? 'uniform int FogShape;\n' : ''}out float vertexDistance;
out vec4 vertexColor;
out vec4 lightMapColor;
out vec4 overlayColor;
out vec2 texCoord0;
out vec4 normal;
void main() {
  gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
  vertexDistance = length((ModelViewMat * vec4(Position, 1.0)).xyz);
${shapes ? FOG : ''}  vertexColor = minecraft_mix_light(Light0_Direction, Light1_Direction, Normal, Color);
  lightMapColor = texelFetch(Sampler2, UV2 / 16, 0);
  overlayColor = texelFetch(Sampler1, UV1, 0);
  texCoord0 = UV0;
  normal = vec4(minecraft_sample_lightmap(Sampler2, UV2).rgb, ${OURS}.0);
}
`

const drawn = (gone, shade, light = 'lightMapColor') => `#version 150
#moj_import <fog.glsl>
uniform sampler2D Sampler0;
uniform vec4 ColorModulator, FogColor;
uniform float FogStart, FogEnd;
in float vertexDistance;
in vec4 vertexColor, lightMapColor, overlayColor${light.includes('normal') ? ', normal' : ''};
in vec2 texCoord0;
out vec4 fragColor;
void main() {
  vec4 its = texture(Sampler0, texCoord0);
  if (${gone}) discard;
  float mark = its.a * 255.0;
  its *= ColorModulator * ${shade};
  its.rgb = mix(overlayColor.rgb, its.rgb, overlayColor.a);
  fragColor = linear_fog(its * ${light}, vertexDistance, FogStart, FogEnd, FogColor);
}
`

const is = mark => `abs(mark - ${mark}.0) < 0.5`
/** The files for a game of `protocol`, by their names in a pack: what wears a block or has holes, and what is seen through, such as a ghost. */
export const shaded = protocol => ({
  'assets/minecraft/shaders/core/rendertype_entity_cutout.vsh': lights(protocol >= FOG_SHAPES),
  'assets/minecraft/shaders/core/rendertype_entity_cutout.fsh': drawn('its.a < 0.1', `(${is(UNSHADED)} ? vec4(1.0) : vertexColor)`, `(normal.a < ${OURS / 2}.0 && (${is(UNSHADED)} || ${is(BESIDE)}) ? vec4(normal.rgb, 1.0) : lightMapColor)`),
  'assets/minecraft/shaders/core/rendertype_entity_translucent.fsh': drawn(`its.a < 0.1 || its.a * vertexColor.a < ${LEAST}`, 'vertexColor')
})

/**
 * Copper armor that is worn. A game up to 1.19.3 draws armor by its item, and copper armor is leather armor to it, dyed `COPPER` (engine/steps/s777_778/armor.calx). So the pictures of leather
 * armor have that of copper armor in them too, in a place that nothing worn has its dots from, and what is dyed so is drawn from there. For that a picture is `FINER` times as wide and
 * high, which looks the same. The straps are a picture of their own, which a game draws over the leather without knowing its dye. So they are in the first picture as well, and that one is
 * left out. Each picture has a dot in its corner that says it is one of these.
 *
 * Whoever draws with shaders of their own (Iris, OptiFine) sees dyed leather, as without the pack: these pictures are right by themselves. And a server's pack may have one of these files and not the
 * others. A game takes no pack at all if two shaders don't fit each other, so what one says to the other goes by the names the game has for it: `texCoord1` is below 0, and `normal` the light.
 */
export const COPPER = 0xff875f
export const FINER = 4
/** The dots in the corner of the leather and of the straps. */
export const MARKS = { leather: [82, 102, 114, 255], straps: [82, 102, 115, 255] }
/** Where the pictures of the copper, and of the left and the right half of the straps, are in that of the leather: [x, y, width, height, x, y], as `sheet` of files.js has it. */
export const WITHIN = { copper: [[0, 0, 64, 32, 96, 0]], straps: [[0, 0, 32, 32, 224, 64], [32, 0, 32, 32, 224, 96]] }

/**
 * What is thrown, goes 64 to a slot and is one fewer at the click is only a bottle o' enchanting up to 1.20.4, and a game draws a glint over that whatever picture it has (`ExperienceBottleItem.isFoil`, 1.17.1 to 1.20.4
 * jars). The glint is a second picture on top of the first, and is drawn only where it is exactly as far away. So an item whose picture is marked is drawn a hair nearer, and no glint fits it any more.
 *
 * A shader can see a mark only in the corners of what it draws, and nothing shows there. A game cuts the edge of an item where a dot has no strength at all, so those dots keep none and have a color that nobody sees.
 * Whoever draws with shaders of their own (Iris, OptiFine) sees the glint, as without the pack.
 */
export const MATTE = { alpha: 253, mark: [82, 102, 116] }
/** The first protocol (1.20.5) whose stacks say by themselves whether they glint. */
export const SAYS_GLINT = 766
const items = ['entity', 'item_entity'].map(what => `assets/minecraft/shaders/core/rendertype_${what}_translucent_cull.vsh`)

// The games' own say the same but for the mark. The position is worked out word for word as there, as the glint of everything else has to fit still.
const nearer = shapes => `#version 150
#moj_import <light.glsl>
in vec3 Position;
in vec4 Color;
in vec2 UV0;
in vec2 UV1;
in ivec2 UV2;
in vec3 Normal;
uniform sampler2D Sampler0;
uniform sampler2D Sampler2;
uniform mat4 ModelViewMat;
uniform mat4 ProjMat;
${shapes ? 'uniform mat3 IViewRotMat;\nuniform int FogShape;\n' : ''}uniform vec3 Light0_Direction;
uniform vec3 Light1_Direction;
out float vertexDistance;
out vec4 vertexColor;
out vec2 texCoord0;
out vec2 texCoord1;
out vec2 texCoord2;
out vec4 normal;
void main() {
  gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
  vec4 its = textureLod(Sampler0, UV0, 0.0) * 255.0;
  if (abs(its.a - ${MATTE.alpha}.0) < 0.5 || distance(its, vec4(${MATTE.mark.map(n => `${n}.0`).join(', ')}, 0.0)) < 0.5) gl_Position.z -= 0.000004 * gl_Position.w;
  vertexDistance = length((ModelViewMat * vec4(Position, 1.0)).xyz);
${shapes ? '  vec3 there = IViewRotMat * Position;\n  if (FogShape != 0) vertexDistance = max(length((ModelViewMat * vec4(there.x, 0.0, there.z, 1.0)).xyz), length((ModelViewMat * vec4(0.0, there.y, 0.0, 1.0)).xyz));\n' : ''}  vertexColor = minecraft_mix_light(Light0_Direction, Light1_Direction, Normal, Color) * texelFetch(Sampler2, UV2 / 16, 0);
  texCoord0 = UV0;
  texCoord1 = UV1;
  texCoord2 = vec2(UV2);
  normal = ProjMat * ModelViewMat * vec4(Normal, 0.0);
}
`

/** The files for that, for a game of `protocol`. */
export const matte = protocol => Object.fromEntries(items.map(path => [path, nearer(protocol >= FOG_SHAPES)]))

const dot = mark => `vec4(${mark.map(n => `${n}.0`).join(', ')}) / 255.0`
const armor = 'assets/minecraft/shaders/core/rendertype_armor_cutout_no_cull'
// `gl_Position` has to be worked out word for word as the games do it: the glint of what is enchanted is only drawn where it is exactly as far away.
const corners = shapes => `#version 150
#moj_import <light.glsl>
in vec3 Position;
in vec4 Color;
in vec2 UV0;
in ivec2 UV2;
in vec3 Normal;
uniform sampler2D Sampler2;
uniform mat4 ModelViewMat;
uniform mat4 ProjMat;
uniform vec3 Light0_Direction;
uniform vec3 Light1_Direction;
${shapes ? 'uniform int FogShape;\n' : ''}out float vertexDistance;
out vec4 vertexColor;
out vec2 texCoord0;
out vec2 texCoord1;
out vec4 normal;
void main() {
  gl_Position = ProjMat * ModelViewMat * vec4(Position, 1.0);
  vec4 there = ModelViewMat * vec4(Position, 1.0);
  vertexDistance = length(there.xyz);
${shapes ? FOG : ''}  vec4 lit = texelFetch(Sampler2, UV2 / 16, 0);
  vertexColor = minecraft_mix_light(Light0_Direction, Light1_Direction, Normal, Color) * lit;
  normal = minecraft_mix_light(Light0_Direction, Light1_Direction, Normal, vec4(1.0)) * lit;
  vec3 dye = abs(Color.rgb * 255.0 - vec3(${[16, 8, 0].map(by => `${(COPPER >> by) & 255}.0`).join(', ')}));
  texCoord0 = UV0;
  texCoord1 = vec2(-64.0, max(dye.r, max(dye.g, dye.b)) < 1.5 ? 1.0 : 0.0);
}
`

const [[,,,, x, y]] = WITHIN.copper
const [[,, half,, left, top], [,,,, right, below]] = WITHIN.straps
const dots = `#version 150
#moj_import <fog.glsl>
uniform sampler2D Sampler0;
uniform vec4 ColorModulator, FogColor;
uniform float FogStart, FogEnd;
in float vertexDistance;
in vec4 vertexColor, normal;
in vec2 texCoord0, texCoord1;
out vec4 fragColor;
void main() {
  vec4 its = texture(Sampler0, texCoord0);
  vec4 light = vertexColor;
  if (texCoord1.x < -1.0) {
    vec4 mark = texelFetch(Sampler0, ivec2(0), 0);
    if (distance(mark, ${dot(MARKS.straps)}) < 0.002) discard;
    if (distance(mark, ${dot(MARKS.leather)}) < 0.002) {
      bool copper = texCoord1.y > 0.5;
      ivec2 at = ivec2(texCoord0 * vec2(64.0, 32.0)) & ivec2(63, 31);
      vec4 other = texelFetch(Sampler0, at + (copper ? ivec2(${x}, ${y}) : at.x < ${half} ? ivec2(${left}, ${top}) : ivec2(${right - half}, ${below})), 0);
      if (copper || other.a > 0.1) {
        its = other;
        light = normal;
      }
    }
  }
  its *= light * ColorModulator;
  if (its.a < 0.1) discard;
  fragColor = linear_fog(its, vertexDistance, FogStart, FogEnd, FogColor);
}
`

/** The files for that, for a game of `protocol`. */
export const armored = protocol => ({ [`${armor}.vsh`]: corners(protocol >= FOG_SHAPES), [`${armor}.fsh`]: dots })
