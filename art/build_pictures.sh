#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Rainbow Heroes: makes www/img (960 by 540) from the photographs and the 3D pictures.
#   art/build_pictures.sh <photo folder> <3D picture folder>
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
set -euo pipefail
P=$1; D=$2; O=$(dirname "$0")/../www/img; mkdir -p "$O"
one() { magick "$1" -auto-orient -resize 960x540^ -gravity "${3:-center}" -extent 960x540 -strip -interlace JPEG -quality 84 "$O/$2.jpg"; }
for x in rainbow0:rainbow:south rabbit3:rabbit:north horse3:pony swan0:swan reindeer0:deer dolphin_a:dolphin iguana1:dragon horse0:unicorn:north pheasant4:phoenix clover_b:shamrock storm:storm night:night flower_b:red poppy_a:orange sun0:yellow green_b:green green_a:blue castle_b:indigo castle_a:violet; do
  IFS=: read -r a b g <<< "$x"; one "$P/$a.jpg" "$b" "${g:-center}"
done
for x in heart pot leprechaun cupid gift egg fairy bear; do one "$D/$x.png" "$x"; done
# The babies.
for a in cottage lamb puppy kitten duckling babybunny; do one "$P/$a.jpg" "$a"; done
# The Adventure Club. The ship is cut out of a wide photo, and the badges on the robot are painted over.
for a in racecar ship dinosaur robot knight; do one "$P/$a.jpg" "$a"; done
# The foal becomes a baby unicorn, with a small horn.
magick "$P/foal.jpg" -auto-orient -resize 960x540^ -gravity center -extent 960x540 \( "$D/horn.png" -trim +repage -resize x118 -background none -rotate 3 \) -gravity northwest -geometry +687+12 -composite -strip -interlace JPEG -quality 84 "$O/babyunicorn.jpg"
# The horse becomes a unicorn: the 3D horn goes on its forehead.
magick "$P/horse0.jpg" -auto-orient -resize 960x540^ -gravity north -extent 960x540 "$D/horn.png" -gravity center -composite -strip -interlace JPEG -quality 84 "$O/unicorn.jpg"
