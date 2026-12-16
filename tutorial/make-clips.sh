#!/bin/bash
# Renders every clip whose voice/NN.wav exists, makes mp3s, joins, zips.
cd /workspace/biorama/tutorial
declare -A ART=([01]=6f457d [02]=8c7515 [03]=ed6d53 [04]=2412bd [05]=749aad [06]=6f457d [07]=2412bd [08]=749aad [09]=ed6d53 [10]=ed6d53 [11]=3077f1 [12]=3077f1 [13]=6f457d [14]=2412bd [15]=749aad [16]=8c7515 [17]=ed6d53)
for n in $(seq -w 1 17); do [ -f voice/$n.wav ] || { echo "missing voice $n"; continue; }
 ls clips/$n-*.mp4 >/dev/null 2>&1 || bash /tmp/clip.sh $n ${ART[$n]}
 [ -f voice/$n.mp3 ] || ffmpeg -v error -y -i voice/$n.wav -b:a 128k voice/$n.mp3; done
c=(clips/[0-9][0-9]-*.mp4); N=${#c[@]}
if [ $N = 17 ]; then
 in=""; f=""; prev="0:v"; pa="0:a"; for i in $(seq 1 16); do in="$in -i ${c[$i]}"; o=$(echo "$i*7.5" | bc); f="$f[$prev][$i:v]xfade=transition=fade:duration=0.5:offset=$o[v$i];[$pa][$i:a]acrossfade=d=0.5[a$i];"; prev=v$i; pa=a$i; done
 ffmpeg -v error -y -i ${c[0]} $in -filter_complex "${f%;}" -map [v16] -map [a16] -c:v libx264 -crf 20 -c:a aac -b:a 160k -movflags +faststart clips/all-17-joined.mp4
 rm -f biorama-tutorial-clips.zip; (cd clips && python3 -c "import zipfile,glob;z=zipfile.ZipFile('../biorama-tutorial-clips.zip','w');[z.write(f) for f in sorted(glob.glob('*.mp4'))]")
fi
echo "clips: $N"
