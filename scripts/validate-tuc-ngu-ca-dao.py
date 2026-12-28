#!/usr/bin/env python3
"""Strict validator for topics/tuc-ngu-ca-dao-data.json + YouTube ID checker.
Usage: validate-tuc-ngu-ca-dao.py [--check-youtube] [path]
"""
import json, re, sys, time, urllib.error, urllib.parse, urllib.request

path = next((a for a in sys.argv[1:] if not a.startswith("-")),
            "topics/tuc-ngu-ca-dao-data.json")
check_yt = "--check-youtube" in sys.argv
data = json.load(open(path, encoding="utf-8"))
entries = data["entries"] if isinstance(data, dict) else data
errors = []
if not isinstance(entries, list) or not entries:
    errors.append("entries must be a non-empty array")
    entries = entries if isinstance(entries, list) else []
seen = set()
for i, e in enumerate(entries):
    for f in ("id", "type", "region", "themes", "title", "lyrics"):
        if f not in e or e[f] in ("", None, []):
            errors.append(f"entry {i} ({e.get('id','?')}): required field '{f}' empty/missing")
    if e.get("type") == "dan_ca" and not e.get("melody"):
        errors.append(f"{e.get('id')}: dan_ca requires melody")
    if e.get("id") in seen:
        errors.append(f"duplicate id: {e.get('id')}")
    seen.add(e.get("id"))
    if e.get("type") not in ("tuc_ngu", "ca_dao", "dan_ca"):
        errors.append(f"{e.get('id')}: invalid type {e.get('type')!r}")
    if e.get("region") not in ("Bắc", "Trung", "Nam", "toàn quốc"):
        errors.append(f"{e.get('id')}: invalid region {e.get('region')!r}")
    if not isinstance(e.get("themes"), list) or not e["themes"]:
        errors.append(f"{e.get('id')}: themes must be a non-empty array")
    yt = e.get("youtube_id")
    if yt is not None and not re.fullmatch(r"[A-Za-z0-9_-]{11}", yt or ""):
        errors.append(f"{e.get('id')}: malformed youtube_id {yt!r}")
    if check_yt and yt and re.fullmatch(r"[A-Za-z0-9_-]{11}", yt):
        watch = "https://www.youtube.com/watch?v=" + urllib.parse.quote(yt, safe="")
        url = "https://www.youtube.com/oembed?url=" + urllib.parse.quote(watch, safe="") + "&format=json"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        for attempt in range(3):  # network errors: retry, never crash the run
            try:
                with urllib.request.urlopen(req, timeout=15) as r:
                    if r.status != 200:
                        errors.append(f"{e.get('id')} ({e.get('title')!r}): youtube {yt} oEmbed HTTP {r.status}")
                    else:
                        print(f"  OK {e.get('id')}: {json.load(r).get('title','')}")
                break
            except urllib.error.HTTPError as ex:  # 401/403/404 = deleted/private
                errors.append(f"{e.get('id')} ({e.get('title')!r}): youtube {yt} oEmbed HTTP {ex.code}")
                break
            except Exception as ex:  # URLError/timeout/reset: transient
                if attempt == 2:
                    errors.append(f"{e.get('id')} ({e.get('title')!r}): youtube {yt} oEmbed network error after 3 tries: {ex}")
                else:
                    time.sleep(2 * (attempt + 1))
if errors:
    print("INVALID:\n" + "\n".join(errors)); sys.exit(1)
print(f"VALID: {len(entries)} entries, {sum(1 for e in entries if e.get('youtube_id'))} YouTube embeds")
