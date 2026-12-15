#!/usr/bin/env python3
"""تحديث رقم منصة يدوية (فيسبوك) بتاريخ القراءة، من غير ما يلمس باقي الصف.

أمثلة:
    python3 scripts/set_followers_manual.py facebook-profile 54
    python3 scripts/set_followers_manual.py facebook-page 3 "2026-12-16T09:10:00+02:00"

لو التاريخ مش مبعوت، بيستخدم وقت التشغيل بتوقيت القاهرة.
"""

import json
import os
import sys
from datetime import datetime, timedelta, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE_DIR, "data", "followers.json")
CAIRO = timezone(timedelta(hours=2))


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1

    platform_id = sys.argv[1]
    try:
        value = int(sys.argv[2])
    except ValueError:
        print("الرقم لازم يكون عدد صحيح")
        return 1
    if len(sys.argv) > 3:
        when = sys.argv[3]
    else:
        when = datetime.now(CAIRO).replace(microsecond=0).isoformat()

    with open(DATA_PATH, encoding="utf-8") as handle:
        data = json.load(handle)

    hit = False
    for platform in data.get("platforms", []):
        if platform.get("id") == platform_id:
            platform["followers"] = value
            platform["updated"] = when
            platform["stale"] = True
            hit = True
            print("%s = %s (آخر قراءة %s)" % (platform_id, value, when))

    if not hit:
        print("مفيش منصة بالاسم ده. المتاح: %s" % ", ".join(p.get("id", "?") for p in data.get("platforms", [])))
        return 1

    data["updated"] = when
    with open(DATA_PATH, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
