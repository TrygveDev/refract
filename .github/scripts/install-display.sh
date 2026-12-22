#!/usr/bin/env bash
# Installs what shows Mojang's client on a runner: a hidden display, a window manager, a hand for the mouse and the
# keyboard, and OpenGL on the processor. It takes 13 to 40 seconds and has taken 180, so it runs beside other things:
#
#   install-display.sh <file>
#
# writes its exit status in <file> once it is done, and what apt said in <file>.log. real-client.js --tools <file> waits.
set -uo pipefail

file="${1:?usage: install-display.sh <file>}"
(
  set -e
  sudo apt-get update -q
  sudo apt-get install -yq --no-install-recommends xvfb openbox xdotool x11-utils x11-xserver-utils imagemagick unzip \
    libgl1 libgl1-mesa-dri libglx-mesa0 libegl1 libegl-mesa0 libgles2 mesa-utils mesa-vulkan-drivers libvulkan1 \
    libxxf86vm1 libxrandr2 libxcursor1 libxinerama1 libxi6 libxtst6 libxext6 libxrender1 libxkbcommon0 libxss1 libasound2t64 libopenal1
) > "$file.log" 2>&1 < /dev/null
status=$?
# Whole or not at all: somebody is waiting for it.
echo "$status" > "$file.new" && mv "$file.new" "$file"
exit "$status"
