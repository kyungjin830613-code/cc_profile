"""shorts.py make 래퍼 (쇼핑쇼츠 스킬 원본은 안 고침).
스킬의 ffmpeg 인코딩(libx264, CPU)을 실행 직전에 NVIDIA NVENC(GPU)로 바꿔 부른다 → make 시간 단축.
usage: python make_fast.py <작업폴더>   (스킬 전용 파이썬으로)
끄기: 환경변수 SS_NVENC=0 → 원래 libx264 그대로.
"""
import os
import runpy
import sys
from pathlib import Path

SKILL = Path("C:/Users/kyung/.claude/skills/shopping-shorts/scripts")
sys.path.insert(0, str(SKILL))


def to_nvenc(args):
    a = [str(x) for x in args]
    if "libx264" not in a:
        return args
    out, i = [], 0
    while i < len(a):
        x = a[i]
        if x == "libx264":
            out.append("h264_nvenc")
        elif x == "-preset" and i + 1 < len(a):
            out += ["-preset", "p5", "-tune", "hq"]
            i += 1
        elif x == "-crf" and i + 1 < len(a):
            out += ["-rc", "vbr", "-cq", str(int(float(a[i + 1])) + 4), "-b:v", "0"]  # crf14→cq18, crf16→cq20
            i += 1
        else:
            out.append(x)
        i += 1
    return out


if os.environ.get("SS_NVENC", "1") != "0":
    import ss_common
    import ss_render
    _run = ss_common.run

    def run(cmd, *a, **k):
        nv = to_nvenc(cmd)
        if nv is cmd:
            return _run(cmd, *a, **k)
        try:
            return _run(nv, *a, **k)
        except BaseException as e:  # NVENC 가 가끔 초기화 실패(12-30 시험: 다른 작업이 GPU 사용 중) → 그 명령만 원래 CPU 인코딩으로
            if isinstance(e, KeyboardInterrupt):
                raise
            print("  · NVENC 실패 → libx264 로 다시", flush=True)
            return _run(cmd, *a, **k)

    ss_render.run = run

sys.argv = [str(SKILL / "shorts.py"), "make", *sys.argv[1:]]
runpy.run_path(str(SKILL / "shorts.py"), run_name="__main__")
