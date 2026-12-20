#!/usr/bin/env python3
"""Listing images (2000x1500 PNG) -> ../listing_images/. Run after build.py."""
import json
import os
import subprocess

import pypdfium2 as pdfium

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "..", "dist")
OUT = os.path.join(HERE, "..", "listing_images")
TMP = os.path.join(HERE, ".tmp")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
FONT = "file://" + os.path.join(HERE, "fonts")

CAL = os.path.join(DIST, "2027_Korean_Calendar_A4.pdf")
PL = os.path.join(DIST, "2027_Korean_Digital_Planner_A4_Landscape.pdf")


def png(pdf, idx, scale=2.2):
    p = os.path.join(TMP, f"{os.path.basename(pdf)}_{idx}.png")
    pdfium.PdfDocument(pdf)[idx].render(scale=scale).to_pil().save(p)
    return "file://" + p


CSS = f"""
@font-face{{font-family:P;src:url('{FONT}/Pretendard-Regular.ttf');font-weight:400}}
@font-face{{font-family:P;src:url('{FONT}/Pretendard-Medium.ttf');font-weight:500}}
@font-face{{font-family:P;src:url('{FONT}/Pretendard-SemiBold.ttf');font-weight:600}}
@font-face{{font-family:P;src:url('{FONT}/Pretendard-Bold.ttf');font-weight:700}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:2000px;height:1500px;overflow:hidden;font-family:P;color:#1d2127;background:#efece6;position:relative}}
.pg{{position:absolute;background:#fff;box-shadow:0 30px 60px rgba(40,30,20,.18),0 4px 12px rgba(40,30,20,.10)}}
.pg img{{width:100%;height:100%;display:block}}
h1{{font-size:92px;font-weight:700;letter-spacing:-2px;line-height:1.02}}
h2{{font-size:40px;font-weight:500;color:#6b7280;margin-top:18px}}
.pill{{display:inline-block;background:#1d2127;color:#fff;border-radius:999px;padding:14px 30px;font-size:30px;font-weight:600;margin:0 12px 14px 0}}
.pill.r{{background:#d8433b}}.pill.g{{background:#4f8a68}}.pill.l{{background:#fff;color:#1d2127}}
.tag{{position:absolute;background:#fff;border-radius:18px;padding:18px 26px;font-size:30px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.12)}}
.tag small{{display:block;font-size:22px;color:#6b7280;font-weight:500;margin-top:4px}}
.tablet{{position:absolute;background:#22252a;border-radius:46px;padding:34px;box-shadow:0 40px 80px rgba(0,0,0,.25)}}
.tablet img{{display:block;border-radius:10px;width:100%;height:100%}}
"""


def page(body):
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body}</body></html>"


A4W, A4H = 210, 297


def a4(x, y, w, src, rot=0, z=1):
    h = w * A4H / A4W
    return (f"<div class='pg' style='left:{x}px;top:{y}px;width:{w}px;height:{h}px;"
            f"transform:rotate({rot}deg);z-index:{z}'><img src='{src}'></div>")


def main():
    cover, year, feb, sep, info = png(CAL, 0), png(CAL, 1), png(CAL, 3), png(CAL, 10), png(CAL, 14)
    pl_month, pl_week, pl_year = png(PL, 3, 2.0), png(PL, 40, 2.0), png(PL, 1, 2.0)
    pl_habit, pl_budget = png(PL, 68, 2.0), png(PL, 69, 2.0)
    imgs = {}
    imgs["01_cover"] = page(f"""
<div style='position:absolute;left:110px;top:150px;width:820px'>
<h1>2027 Korean<br>Calendar</h1><h2>한국 달력 · Printable PDF · A4 + US Letter</h2>
<div style='margin-top:60px'><span class='pill r'>Korean holidays 공휴일</span><span class='pill'>Lunar dates 음력</span>
<span class='pill g'>24 solar terms 24절기</span><span class='pill l'>Korean + English</span></div>
<div style='margin-top:40px;font-size:30px;color:#6b7280;line-height:1.6'>Substitute holidays included · 대체공휴일 반영<br>15 pages · instant download</div></div>
{a4(930, 230, 580, cover, -4, 1)}{a4(1320, 300, 580, feb, 5, 2)}""")
    imgs["02_month_detail"] = page(f"""
{a4(560, 70, 960, sep, 0, 1)}
<div class='tag' style='left:120px;top:640px'><span style='color:#d8433b'>추석 Chuseok</span><small>Holidays in red</small></div>
<div class='tag' style='left:150px;top:330px'>음 8.1 · Lunar date<small>Printed in every day cell</small></div>
<div class='tag' style='left:1560px;top:520px'><span style='color:#4f8a68'>백로 · 추분</span><small>24 solar terms</small></div>
<div class='tag' style='left:1560px;top:1080px'>Notes + month list<small>이달의 날 · 메모</small></div>
<div style='position:absolute;left:120px;top:110px;font-size:52px;font-weight:700;letter-spacing:-1px'>Every Korean<br>date, in one<br>clean grid</div>""")
    imgs["03_planner_weekly"] = page(f"""
<div style='position:absolute;left:110px;top:90px'><h1 style='font-size:76px'>Digital Planner 2027</h1>
<h2>GoodNotes · Notability · hyperlinked tabs · 탭 이동 플래너</h2></div>
<div class='tablet' style='left:230px;top:330px;width:1540px;height:1110px'><img src='{pl_week}'></div>""")
    imgs["04_year_holidays"] = page(f"""
<div style='position:absolute;left:110px;top:90px'><h1 style='font-size:76px'>Year at a glance + holiday list</h1>
<h2>2027 public holidays & substitute days · 24절기 with times</h2></div>
{a4(240, 330, 720, year, -2, 1)}{a4(1040, 330, 720, info, 2, 2)}""")
    imgs["05_whats_included"] = page(f"""
<div style='position:absolute;left:110px;top:80px'><h1 style='font-size:72px'>What's included</h1>
<h2>Calendar A4 + Letter (15p each) · Planner bundle (73p)</h2></div>
<div class='pg' style='left:110px;top:330px;width:860px;height:608px'><img src='{pl_year}'></div>
<div class='pg' style='left:1030px;top:330px;width:860px;height:608px'><img src='{pl_month}'></div>
<div class='pg' style='left:110px;top:980px;width:560px;height:396px'><img src='{pl_week}'></div>
<div class='pg' style='left:720px;top:980px;width:560px;height:396px'><img src='{pl_habit}'></div>
<div class='pg' style='left:1330px;top:980px;width:560px;height:396px'><img src='{pl_budget}'></div>""")
    jobs = []
    for k, h in imgs.items():
        p = os.path.join(TMP, f"mock_{k}.html")
        open(p, "w", encoding="utf-8").write(h)
        jobs.append({"type": "png", "html": p, "out": os.path.join(OUT, f"{k}.png"), "width": 2000, "height": 1500})
    jp = os.path.join(TMP, "mock_jobs.json")
    json.dump(jobs, open(jp, "w"))
    subprocess.run(["node", os.path.join(HERE, "render.cjs"), jp], check=True)


if __name__ == "__main__":
    main()
