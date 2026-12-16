set -eu
"${PYTHON:-python}" ../../effects.py
echo "Mixing audio"
ffmpeg -loglevel error -y -i visual.mp4 -i voice.wav -i score.wav -i effects.wav -filter_complex "[2:a]volume=$2/100,afade=t=out:st=$(($3-1)):d=1[b];[1:a][b][3:a]amix=inputs=3:normalize=0,alimiter=limit=0.94[a]" -map 0:v -map '[a]' -c:v copy -c:a aac -t "$3" -movflags +faststart video.mp4
ffprobe -v error -show_streams -of json video.mp4 > probe.json
node -e 'let [v,a]=require("./probe.json").streams;if(v.codec_name!=="h264"||a.codec_name!=="aac"||Math.abs(+v.duration-process.argv[1])>.1)process.exit(1)' "$3"
