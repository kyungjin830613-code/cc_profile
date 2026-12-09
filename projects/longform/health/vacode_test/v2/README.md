# 부부 몸 성적표 — 인물 시트 v2 (기준 얼굴 A4), 2026-12-09

사장님 지시(12-09): "얼굴이 60대는 아닌것같아" / "그래 A4로 확정하고 인물 시트 다시 만들어줘"

- 도구: 바코드랩 mg-pipeline `tools/assets.py` (코드 수정 없음), 모델 openai/gpt-image-2
- 기준 그림: `ep01_walk_thumbs/raw_A4.png` → 프로젝트 `assets/ref_a4.png` (`"kind":"ref"`)
- 작업 폴더: `D:\롱폼\시험작\시니어건강_화풍\` (원본 PNG 1920x1088은 `assets/`에 있음)

| 파일 | 품질 | refs | 생성 시간 |
|---|---|---|---|
| t1_couple_sheet_v2.jpg | medium | ref_a4 | 46초 |
| t2_living_chair_v2.jpg | low | t1_couple_sheet_v2 | 33초 (t4와 동시) |
| t4_stairs_v2.jpg | low | t1_couple_sheet_v2 | 33초 (t2와 동시) |

다시 만든 횟수: 0 (첫 시도에 합격)

## 판정
- 60대 초반으로 보이는가: **예**. 남편은 관자놀이만 흰머리, 눈가 잔주름 정도. 아내는 갈색-회색 웨이브 단발. 이전 시트(70~80대)보다 확실히 젊음
- 3장 같은 사람인가: **예**. 둥근 안경, 남색 카디건+체크 셔츠, 분홍 카디건+꽃무늬 블라우스, 베이지 바지, 갈색 구두/흰 운동화가 3장 모두 일치. t4에서 남편 머리색이 조금 더 갈색 쪽
- 글자 없음: **예**. 휴대폰 화면은 빛만 있고, 액자·버스에도 글자 없음
- 동작: t2 아내 팔짱 끼고 의자 앞에서 반쯤 일어선 자세, 남편 소파에서 휴대폰 봄. t4 아내가 버스 계단을 올라가는 방향이 분명하고, 남편은 손잡이 잡고 첫 계단에서 멈칫
- 참고: 시트 배경은 흰색이 아니라 크림색 종이(화풍 지시 때문)

## 쓴 프롬프트
공통 style(assets.json): warm hand-drawn colored pencil and soft watercolor picture-book illustration on cream paper texture, gentle soft lighting, friendly educational style, fictional Korean characters, not anime, not photorealistic, no text, no letters, no numbers, no logos

**t1_couple_sheet_v2**
> character reference sheet of the same married couple as in the reference image, same faces as the reference, Korean couple in their early sixties, youthful healthy faces, only light smile lines, no deep wrinkles, NOT elderly. Left half: the couple standing side by side, full body, front view, friendly relaxed smiles. Right half: the same two people in full body side profile view. Plain white background. Husband: short dark-grey hair silver only at temples, round glasses, navy cardigan over checked shirt, beige trousers, brown shoes. Wife: short wavy brown-grey bob with a few silver streaks, pink cardigan over floral blouse, beige trousers, white sneakers. Warm colored-pencil and soft watercolor storybook style, cream paper texture; no text, no letters, no numbers

**t2_living_chair_v2**
> the same couple from the reference sheet (same faces, same hair, same clothes: husband in navy cardigan over checked shirt and round glasses, wife in pink cardigan over floral blouse), Korean couple in their early sixties, youthful healthy faces, not elderly. Korean apartment living room in front of a TV: the wife, arms crossed over her chest, is standing up from a wooden kitchen chair without using her hands, confident smile; the husband sits on the sofa looking down at a pedometer step-counter app on his smartphone, puzzled expression; light humorous mood; no text, no letters, no numbers, blank phone screen glow

**t4_stairs_v2**
> the same couple from the reference sheet (same faces, same hair, same clothes: husband in navy cardigan over checked shirt and round glasses, wife in pink cardigan over floral blouse), Korean couple in their early sixties, youthful healthy faces, not elderly. Side view of a city bus entrance door with its steps: the husband stands at the bottom gripping the handrail, hesitating with one foot on the first step, strained face; the wife is already going up, climbing the bus steps upward ahead of him into the bus, body facing up the stairs, carrying a shopping basket full of vegetables, cheerful; clear upward climbing direction; light humorous mood; no text, no letters, no numbers, no route signs
