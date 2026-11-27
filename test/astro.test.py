import json, subprocess, datetime as dt, sys
from zoneinfo import ZoneInfo
from astral import LocationInfo
from astral.sun import sun
import ephem
cases = [("London",51.51,-0.13,"Europe/London"),("Tromsø",69.65,18.96,"Europe/Oslo"),("Athens",37.98,23.73,"Europe/Athens"),("Reykjavik",64.15,-21.94,"Atlantic/Reykjavik"),("Lisbon",38.72,-9.14,"Europe/Lisbon"),("Helsinki",60.17,24.94,"Europe/Helsinki")]
dates = [(2026,11,24),(2026,12,21),(2027,3,20),(2027,6,21),(2027,9,5)]
import pathlib
here=str(pathlib.Path(__file__).resolve().parent)
js = subprocess.run(["node",here+"/astro.dump.mjs",json.dumps([[c[1],c[2]] for c in cases]),json.dumps(dates)],capture_output=True,text=True)
if js.returncode: sys.exit(js.stderr)
out = json.loads(js.stdout)
worst = 0
for ci,c in enumerate(cases):
    for di,d in enumerate(dates):
        mine = out["sun"][ci][di]
        loc = LocationInfo(c[0],"",c[3],c[1],c[2])
        try:
            s = sun(loc.observer, date=dt.date(*d), tzinfo=ZoneInfo(c[3]))
        except ValueError as e:
            print(c[0], d, "astral: no rise/set;", "mine:", mine["kind"]); continue
        if mine["kind"] != "normal":
            print("MISMATCH kind", c[0], d, mine["kind"]); continue
        for k,a in (("rise","sunrise"),("set","sunset"),("noon","noon"),("dawn","dawn"),("dusk","dusk")):
            diff = abs(mine[k]/1000 - s[a].timestamp())
            worst = max(worst, diff)
            if diff > 120: print("DIFF", c[0], d, k, round(diff), "s")
print("worst sun difference vs astral: %.0f s" % worst)
# moon
for iso, e, nf, nn in out["moon"]:
    t = dt.datetime.fromisoformat(iso.replace("Z","+00:00"))
    m = ephem.Moon(t); 
    ef = ephem.next_full_moon(t).datetime().replace(tzinfo=dt.timezone.utc); en = ephem.next_new_moon(t).datetime().replace(tzinfo=dt.timezone.utc)
    print(iso[:16], "illum mine %.1f%% ephem %.1f%%" % (e*100, m.phase), "| full diff %.0f min, new diff %.0f min" % (abs(nf/1000-ef.timestamp())/60, abs(nn/1000-en.timestamp())/60))
