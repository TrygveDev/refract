// What the pack tells a game from 1.17 to 1.19.3 of how to draw, in its own words for a graphics card: a game takes the last step to a dot of the picture from a file, and a pack may have
// another in its place. Up to 1.16.5 there is no such file, and from 1.19.4 on there is no need, as displays show the newer blocks. The games' own files (`shaders/core` in the 1.17.1, 1.18.2,
// 1.19.2 and 1.19.3 jars) are the same in all of them, and what these do is the same but for what is said here.

/** The first protocol (1.17) whose pack may say how a dot is drawn. */
export const SHADERS = 755

/** How strong, of 255, the dots of a picture are that has no shade: what is worn is drawn as bright as in a block then. No picture of a block or an item has a dot like that. */
export const UNSHADED = 254

/** The least of a ghost that is drawn. A spectator sees 0.15 of what is invisible, and an armor stand in the pack has a ninth of its strength (`clearGhosts` in files.js). */
const LEAST = 0.02

const drawn = (gone, shaded) => `#version 150
#moj_import <fog.glsl>
uniform sampler2D Sampler0;
uniform vec4 ColorModulator, FogColor;
uniform float FogStart, FogEnd;
in float vertexDistance;
in vec4 vertexColor, lightMapColor, overlayColor;
in vec2 texCoord0;
out vec4 fragColor;
void main() {
  vec4 its = texture(Sampler0, texCoord0);
  if (${gone}) discard;
  its *= ColorModulator * ${shaded};
  its.rgb = mix(overlayColor.rgb, its.rgb, overlayColor.a);
  fragColor = linear_fog(its * lightMapColor, vertexDistance, FogStart, FogEnd, FogColor);
}
`

/** The files, by their names in a pack: what wears a block or has holes, and what is seen through, such as a ghost. */
export const SHADED = {
  'assets/minecraft/shaders/core/rendertype_entity_cutout.fsh': drawn('its.a < 0.1', `(abs(its.a * 255.0 - ${UNSHADED}.0) < 0.5 ? vec4(1.0) : vertexColor)`),
  'assets/minecraft/shaders/core/rendertype_entity_translucent.fsh': drawn(`its.a < 0.1 || its.a * vertexColor.a < ${LEAST}`, 'vertexColor')
}
