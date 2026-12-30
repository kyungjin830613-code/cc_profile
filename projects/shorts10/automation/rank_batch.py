"""묶음 제작(12-30, 리야): 여러 작업 폴더(plan.json 있음)를 한 명령으로 make_fast → post_qc → 결과 폴더 복사.
plan.json 에 style 이 없으면 프리셋(base_plan)을 합친다.
usage: python rank_batch.py --preset presets/rank_top5.json --out "D:/riya/쇼츠새3칸/①랭킹TOP5" 작업폴더1 작업폴더2 ...
"""
import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent
VPY = Path.home() / ".shopping-shorts" / "venv" / "Scripts" / "python.exe"

ap = argparse.ArgumentParser()
ap.add_argument("--preset", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--cap", default="")
ap.add_argument("--cap-times", default="1.5,14,28")
ap.add_argument("works", nargs="+")
a = ap.parse_args()
sys.path.insert(0, str(ROOT))
import batch_make as bm  # noqa: E402  prefill_orig_cache 재사용
pre = json.loads(Path(a.preset).read_text(encoding="utf-8"))
env = dict(__import__("os").environ, PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
rep = []
for w in a.works:
    w = Path(w)
    t0 = time.time()
    plan = json.loads((w / "plan.json").read_text(encoding="utf-8"))
    for k, v in pre["base_plan"].items():
        plan.setdefault(k, v)
    (w / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    # 원본 소리 장면: 이미 받아쓴 글(.en.json)을 스킬 캐시에 넣어 make 안의 large-v3-turbo 모델 올리기를 건너뜀
    for sc in plan["scenes"]:
        if sc.get("mode") == "orig":
            ej = (w / sc["media"]).with_suffix(".en.json")
            words = [{"text": x["t"], "start": x["s"], "end": x["e"]} for x in json.loads(ej.read_text(encoding="utf-8"))] \
                if ej.exists() else [{"text": ".", "start": float(sc["start"]), "end": float(sc["end"])}]
            bm.prefill_orig_cache(w, sc, words)
    r = subprocess.run([str(VPY), str(ROOT / "make_fast.py"), str(w)], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", env=env)
    t1 = time.time()
    (w / "out").mkdir(exist_ok=True)
    (w / "out" / "make.log").write_text(r.stdout + r.stderr, encoding="utf-8")
    out = w / "out" / f"{plan['output']}.mp4"
    if not out.exists():
        rep.append({"work": str(w), "ok": False, "err": (r.stdout + r.stderr)[-400:]})
        continue
    srcs = sorted({str(w / s["media"]) for s in plan["scenes"]})
    cmd = [sys.executable, str(ROOT / "post_qc.py"), str(out), "--lufs", str(pre["post"]["lufs"]), "--dur",
           *map(str, pre["post"]["dur"]), "--srcs", ",".join(srcs)]
    if a.cap:
        cmd += ["--cap", a.cap, "--cap-times", a.cap_times]
    q = json.loads(subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8").stdout.strip().splitlines()[-1])
    t2 = time.time()
    Path(a.out).mkdir(parents=True, exist_ok=True)
    shutil.copy2(out, Path(a.out) / out.name)
    rec = {"work": str(w), "ok": q["pass"], "bad": q["bad"], "dur": q["dur"], "lufs": q["lufs"],
           "make_sec": round(t1 - t0, 1), "qc_sec": round(t2 - t1, 1)}
    rep.append(rec)
    print(json.dumps(rec, ensure_ascii=False), flush=True)
Path(a.out, f"batch_{time.strftime('%H%M%S')}.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1),
                                                                   encoding="utf-8")
