# Kutuda: ham parçaları (tam aralık, yuvj420p) birleştirip sınırlı aralık bt709 H.264'e çevirir.   bash kodla.sh KART_SIRASI AD ILK_PARCA SON_PARCA
g=$1; ad=$2; mkdir -p kod
cat $(for k in $(seq $3 120 $4); do printf 'film/p%06d.h264 ' $k; done) > kod/$ad.ham.h264
ffmpeg -y -hide_banner -loglevel error -hwaccel cuda -hwaccel_device $g -r 60 -f h264 -i kod/$ad.ham.h264 -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p" -c:v h264_nvenc -gpu $g -preset p6 -tune hq -rc vbr -multipass qres -b:v 21M -maxrate 40M -bufsize 80M -profile:v high -bf 2 -spatial-aq 1 -temporal-aq 1 -g 120 -no-scenecut 1 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -f h264 kod/$ad.h264
