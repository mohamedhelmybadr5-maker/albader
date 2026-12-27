#!/bin/bash
# encode audio-src/*.mp3 -> audio-enc/NNN.ogg (Opus mono 32k CBR)
set -u
SRC=/workspace/badr/audio-src
OUT=/workspace/badr/audio-enc
mkdir -p "$OUT"
enc() {
  i="$1"
  n=$(printf "%03d" "$i")
  [ -s "$OUT/$n.ogg" ] && return 0
  ffmpeg -y -v error -i "$SRC/$n.mp3" -ac 1 -ar 48000 \
    -c:a libopus -b:a 32k -vbr off -compression_level 10 -application audio \
    -map_metadata -1 -metadata title="سورة $n" "$OUT/$n.ogg.part" && mv "$OUT/$n.ogg.part" "$OUT/$n.ogg"
}
export -f enc; export SRC OUT
seq 1 114 | xargs -P 6 -I{} bash -c 'enc {}'
echo done
