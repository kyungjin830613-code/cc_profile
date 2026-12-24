#!/bin/bash
# 7편 새 썸네일 (kjb_fixed.py, 첫 30초 검사 포함)
T=D:/riya/cc_profile/projects/longform/koreabaragi/kjb_fixed.py
cd D:/riya/한국바라기업로드/썸네일교체_1224
mk() { v=$1; shift; py -3.12 -I $T $v/배경.png $v/new.jpg --first30 $v/첫30초.txt --font D:/롱폼생성기/fonts/BlackHanSans-Regular.ttf "$@"; }
mk BraQn7py3q8 --top '"승무원들은 다 알아요"' --l1 '호텔 밖도 못 나가던 미국 승무원' --l2 '캐리어 꽉 채워 간 이유'
mk QThdD-puCxQ --top '"10점 만점에 100점!"' --l1 '한여름 호주에서 온 친구들' --l2 '한국 겨울에 난리 난 상황'
mk X5LTFYuKnHI --top '"이 기능은 정말 금값!"' --l1 '아우토반 달려 본 독일 유튜버' --l2 '기아 전기차에 태세전환'
mk 0dj4zfzz4Vg --top '"억지로 샀는데 대만족?!"' --l1 '전기차 안 산다던 튀르키예 친구' --l2 '첫 장거리 뒤 태세전환'
mk nUsARokpoU4 --top '"유럽이 난리 난 한국 밴?!"' --l1 '장난감 같다던 유럽 리뷰어들' --l2 '직접 타 보고 태세전환'
mk BGc1rKUz3Iw --top '"마음을 움직인 건 작은 빵"' --l1 '영하 10도 서울 길거리' --l2 '외국인 마음 녹은 순간'
mk virsnNO3Vwc --top '"눈물이 날 뻔했다"' --l1 '서대문형무소 처음 본 영국 남자' --l2 '못 박힌 상자 앞에서 멈춘 이유'
