#!/usr/bin/env python3
"""تحديث أرقام المتابعين على المنصات (يوتيوب / تيك توك / إنستجرام).

القاعدة الأساسية: لو منصة ما رجّعتش رقم، بنسيب آخر رقم معروف زي ما هو
ومبنكتبش صفر أبدًا.
"""

import json
import os
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE_DIR, "data", "followers.json")

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)

PLATFORMS = [
    {
        "id": "youtube",
        "name": "يوتيوب",
        "handle": "@abqarino_ar",
        "url": "https://www.youtube.com/@abqarino_ar",
        "label": "مشترك",
        "auto": True,
    },
    {
        "id": "tiktok",
        "name": "تيك توك",
        "handle": "@abqarino_ar",
        "url": "https://www.tiktok.com/@abqarino_ar",
        "label": "متابع",
        "auto": True,
    },
    {
        "id": "facebook-profile",
        "name": "فيسبوك",
        "handle": "Abqa Rino",
        "url": "https://www.facebook.com/profile.php?id=61597409701535",
        "label": "متابع",
        "auto": False,
    },
    {
        "id": "facebook-page",
        "name": "فيسبوك",
        "handle": "حكايات مصرية - عبقرينو",
        "url": "https://www.facebook.com/profile.php?id=61597788980684",
        "label": "متابع",
        "auto": False,
    },
]


def fetch(url, headers=None, timeout=30):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept-Language": "en-US,en;q=0.9",
            "Accept": "text/html,application/xhtml+xml",
            **(headers or {}),
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read().decode("utf-8", "replace")


def parse_short_count(text):
    """يحوّل 1.2K أو 3.4M أو 1,234 لرقم."""
    raw = str(text).strip().replace(",", "").replace("\u00a0", "")
    match = re.match(r"^([\d.]+)\s*([KMkm]?)$", raw)
    if not match:
        return None
    value = float(match.group(1))
    unit = match.group(2).upper()
    if unit == "K":
        value *= 1000
    elif unit == "M":
        value *= 1000000
    return int(round(value))


def youtube_followers(handle):
    page = fetch("https://www.youtube.com/%s/about" % handle)
    match = re.search(r'"subscriberCountText":\{[^}]*?"simpleText":"([^"]+?) subscribers?"', page)
    if not match:
        match = re.search(r'"subscriberCountText":"([^"]+?) subscribers?"', page)
    if not match:
        return None
    return parse_short_count(match.group(1))


def tiktok_followers(handle):
    username = handle.lstrip("@")
    page = fetch("https://www.tiktok.com/@%s" % username)
    if '"uniqueId":"%s"' % username not in page:
        return None
    match = re.search(r'"followerCount":(\d+)', page)
    if not match:
        return None
    return int(match.group(1))


COLLECTORS = {
    "youtube": youtube_followers,
    "tiktok": tiktok_followers,
}


def load_previous():
    try:
        with open(DATA_PATH, encoding="utf-8") as handle:
            data = json.load(handle)
        return {item["id"]: item for item in data.get("platforms", []) if "id" in item}
    except (FileNotFoundError, ValueError):
        return {}


def main():
    previous = load_previous()
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    platforms = []

    for spec in PLATFORMS:
        old = previous.get(spec["id"], {})
        value = None
        collector = COLLECTORS.get(spec["id"])
        try:
            if collector is None:
                raise LookupError("manual")
            value = collector(spec["handle"])
        except LookupError:
            pass  # منصة يدوية: بنسيب آخر قراءة زي ما هي
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError) as exc:
            print("تعذر قراءة %s: %s" % (spec["id"], exc))
        except Exception as exc:  # أي خطأ تاني ميوقفش التحديث
            print("خطأ غير متوقع في %s: %s" % (spec["id"], exc))

        entry = dict(spec)
        if value is None:
            # نحافظ على آخر رقم معروف ومبنحطش صفر
            entry["followers"] = old.get("followers")
            entry["updated"] = old.get("updated")
            entry["stale"] = True
            print("%s: مفيش رقم جديد، هنستخدم آخر رقم (%s)" % (spec["id"], entry["followers"]))
        else:
            entry["followers"] = value
            entry["updated"] = now
            entry["stale"] = False
            print("%s: %s" % (spec["id"], value))
        platforms.append(entry)

    payload = {"updated": now, "last_check": now, "platforms": platforms}
    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


if __name__ == "__main__":
    main()
