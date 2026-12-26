#!/usr/bin/env python3
"""
ربط حلقات الخريطة (data/episodes.json) بفيديوهاتها على يوتيوب.

المشكلة اللي بيحلها: الخريطة بترسم الدبوس من الحقل p (المكان)، وبس تبقى
الحلقة ليها الحقل y (كود الفيديو) الرابط بيشتغل. من غير y البوب أب بيقول «قريبًا».

الطريقة (من غير تخمين):
1. بيقرأ data/channel.json (الفيديوهات المنشورة على القناة).
2. بيستخرج رقم الحلقة من عنوان الفيديو، بس لو الرقم مكتوب جنب علامة واضحة:
   «حكايات مصرية ٢٣١» أو «الحلقة ٢٣١» أو «#231». أي رقم تاني في العنوان (سنين،
   أعداد، أرقام كيلومترات) بيتجاهل.
3. لو رقم الحلقة طلع من أكتر من فيديو: بيفضّل الفيديو الطويل على الشورت. لو
   فضل أكتر من واحد، بيسيب الصف فاضي ويسجله في التقرير (مش بيخمن).
4. بيكتب y في الصف بس. أي صف ليه y مختلف متسجل قبل كده مبيتغيرش، وبيتسجل كتعارض.
5. data/episode-links.json (اختياري) بيربط رقم الحلقة بكود الفيديو يدوي،
   للحلقات القديمة اللي عنوانها مفيهوش رقم. الربط اليدوي ليه الأولوية.
6. قبل ما يكتب y لأي فيديو، بيتأكد إن الفيديو منشور فعلاً (oEmbed): الفيديو
   المجدول أو الخاص بيرجع 401/403/404، فمش بيتربط والصف بيفضل «قريبًا» لحد
   ما ينشر. ولو الفيديو اللي في data/scheduled.json بقى منشور، بيتشال منه.

بيشتغل من GitHub Actions مع تحديث القناة كل ٥ دقايق.
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EPISODES_PATH = os.path.join(ROOT, "data", "episodes.json")
CHANNEL_PATH = os.path.join(ROOT, "data", "channel.json")
LINKS_PATH = os.path.join(ROOT, "data", "episode-links.json")
SCHEDULED_PATH = os.path.join(ROOT, "data", "scheduled.json")

CHANNEL_ID = "UCFeJPAQVJoe0-pqlqoxtgzw"
FEED_URL = "https://www.youtube.com/feeds/videos.xml?channel_id=" + CHANNEL_ID
OEMBED_URL = "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={}&format=json"
OEMBED_UA = "Mozilla/5.0 (compatible; abqarino-site/1.0; +https://abqarino-cpu.github.io/abqarino-ar/)"

MAX_EPISODE = 250
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")

# أرقام عربية وهندية -> أرقام لاتينية
DIGIT_MAP = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹",
    "01234567890123456789",
)

def norm_ar(text):
    """توحيد الحروف العربية عشان المطابقة متكسرش بسبب ة/ه أو ى/ي أو التشكيل."""
    text = str(text or "").translate(DIGIT_MAP)
    text = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", text)
    return (
        text.replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
        .replace("ؤ", "و")
        .replace("ئ", "ي")
    )


NUMBER_PATTERNS = [
    # «حكايات مصرية ٢٣١» / «حكايات مصرية | 231» / «حكايات مصريه 107»
    re.compile(r"حكايات\s+مصريه\s*[|:\-–—#]*\s*(\d{1,3})(?!\d)"),
    # «الحلقة ٢٣١»
    re.compile(r"الحلقه\s*[#:\-–—]*\s*(\d{1,3})(?!\d)"),
    # «#231»
    re.compile(r"(?<![\w#])#\s*(\d{1,3})(?!\d)"),
]

SHORT_MARKERS = ("#shorts", "#short", "شورت", " shorts")

SHORTS_URL = "https://www.youtube.com/shorts/{}"


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """مش بنمشي على التحويل: الفيديو الطويل بيحوّل من /shorts/ID لـ /watch?v=ID."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_short_url_cache = {}


def is_short_url(video_id):
    """True لو يوتيوب بيعرض الفيديو كشورت، False لو طويل، None لو مش قادر أتأكد.

    كتير من الشورتات عنوانها مفيهوش «#Shorts»، فالعنوان لوحده مش كفاية.
    """
    if video_id in _short_url_cache:
        return _short_url_cache[video_id]
    opener = urllib.request.build_opener(_NoRedirect)
    request = urllib.request.Request(
        SHORTS_URL.format(video_id),
        headers={"User-Agent": OEMBED_UA},
    )
    result = None
    try:
        with opener.open(request, timeout=8) as response:
            result = response.status == 200
    except urllib.error.HTTPError as error:
        if error.code in (301, 302, 303, 307, 308):
            result = False
        else:
            result = None
    except Exception:
        result = None
    _short_url_cache[video_id] = result
    return result


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        return default
    except json.JSONDecodeError as error:
        print("خطأ في قراءة", path, ":", error)
        return default


def is_short(title):
    low = str(title or "").lower()
    return any(marker in low for marker in SHORT_MARKERS)


def episode_numbers(title):
    """أرقام الحلقات المكتوبة صراحة في العنوان."""
    text = norm_ar(title)
    found = set()
    for pattern in NUMBER_PATTERNS:
        for match in pattern.finditer(text):
            number = int(match.group(1))
            if 1 <= number <= MAX_EPISODE:
                found.add(number)
    return found


def collect_shorts(videos):
    """كود الفيديو -> هل هو شورت."""
    shorts = {}
    for video in videos:
        video_id = str(video.get("id") or "").strip()
        if VIDEO_ID_RE.match(video_id):
            shorts[video_id] = is_short(video.get("title"))
    return shorts


def collect_candidates(videos):
    """رقم الحلقة -> [(كود الفيديو, العنوان)]."""
    by_number = {}
    seen = set()
    for video in videos:
        video_id = str(video.get("id") or "").strip()
        title = str(video.get("title") or "")
        if not VIDEO_ID_RE.match(video_id) or video_id in seen:
            continue
        seen.add(video_id)
        for number in episode_numbers(title):
            by_number.setdefault(number, []).append((video_id, title))
    return by_number


def pick_video(candidates):
    """(كود الفيديو أو None, سبب). الخريطة بتربط الفيديو الطويل بس، مش الشورت."""
    ids = {}
    for video_id, title in candidates:
        ids.setdefault(video_id, title)
    if not ids:
        return None, "مفيش مرشح"
    long_form = [(vid, title) for vid, title in ids.items() if not is_short(title)]
    if len(long_form) == 1:
        video_id = long_form[0][0]
        state = is_short_url(video_id)
        if state is True:
            return None, "شورت من غير علامة في العنوان"
        if state is None:
            return None, "مش قادر أتأكد إنه لونج"
        return video_id, "عنوان فيه رقم الحلقة"
    if len(long_form) > 1:
        long_form = [item for item in long_form if is_short_url(item[0]) is False]
        if len(long_form) == 1:
            return long_form[0][0], "عنوان فيه رقم الحلقة (بعد استبعاد الشورت)"
        return None, "أكتر من فيديو طويل بنفس الرقم"
    return None, "شورت بس ومفيش فيديو طويل"


_public_cache = {}
_feed_ids = None
_feed_loaded = False


def feed_public_ids():
    """أكواد الفيديوهات اللي في فيد القناة: الفيد بيطلع المنشور للعامة بس."""
    global _feed_ids, _feed_loaded
    if _feed_loaded:
        return _feed_ids
    _feed_loaded = True
    try:
        request = urllib.request.Request(FEED_URL, headers={"User-Agent": OEMBED_UA})
        with urllib.request.urlopen(request, timeout=10) as response:
            xml = response.read().decode("utf-8", "replace")
        _feed_ids = set(re.findall(r"<yt:videoId>([A-Za-z0-9_-]{11})</yt:videoId>", xml)) or None
    except Exception:
        _feed_ids = None
    return _feed_ids


def oembed_public(video_id):
    """True/False من oEmbed، وNone لو مش قادر أتأكد (شبكة أو رد غريب)."""
    request = urllib.request.Request(
        OEMBED_URL.format(video_id),
        headers={"User-Agent": OEMBED_UA, "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            return response.status == 200
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 404, 410):
            return False
        return None
    except Exception:
        return None


def is_public(video_id):
    """True لو الفيديو منشور للعامة، False لو مش متاح، None لو مش قادر أتأكد.

    الأول بنشوف فيد القناة (رخيص ومضمون)، ولو الفيديو مش في الفيد (مثلاً قديم
    وخرج من آخر ١٥) بنسأل oEmbed.
    """
    if video_id in _public_cache:
        return _public_cache[video_id]
    feed = feed_public_ids()
    if feed is not None and video_id in feed:
        result = True
    else:
        result = oembed_public(video_id)
    _public_cache[video_id] = result
    return result


def prune_scheduled():
    """بيشيل من data/scheduled.json أي فيديو بقى منشور فعلاً."""
    data = load_json(SCHEDULED_PATH)
    if not isinstance(data, dict) or not isinstance(data.get("ids"), list):
        return []
    keep, removed = [], []
    for video_id in data["ids"]:
        video_id = str(video_id or "").strip()
        if not VIDEO_ID_RE.match(video_id):
            continue
        if is_public(video_id) is True:
            removed.append(video_id)
        else:
            keep.append(video_id)
    if removed:
        data["ids"] = keep
        data["updated"] = datetime.now().astimezone().replace(microsecond=0).isoformat()
        with open(SCHEDULED_PATH, "w", encoding="utf-8") as handle:
            handle.write(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    return removed


def main():
    data = load_json(EPISODES_PATH)
    channel = load_json(CHANNEL_PATH, {})
    manual = load_json(LINKS_PATH, {}) or {}
    if not isinstance(data, dict) or not isinstance(data.get("episodes"), list):
        print("مش لاقي data/episodes.json بالشكل المتوقع")
        return 1

    episodes = data["episodes"]
    rows = {}
    for episode in episodes:
        number = episode.get("n")
        if isinstance(number, int):
            rows.setdefault(number, episode)

    videos = channel.get("videos") if isinstance(channel, dict) else None
    by_number = collect_candidates(videos or [])
    shorts = collect_shorts(videos or [])

    # الربط اليدوي (لو موجود)
    manual_links = manual.get("links") if isinstance(manual, dict) else None
    if not isinstance(manual_links, dict):
        manual_links = {}
    # أرقام مقفولة يدوي: حلقة عنوانها في قايمة الخريطة مش هو عنوان حلقتها على القناة،
    # أو اللونج بتاعها لسه مش منشور، فمينفعش تتربط بالرقم.
    locked = set()
    for value in (manual.get("locked") or []) if isinstance(manual, dict) else []:
        try:
            locked.add(int(str(value).translate(DIGIT_MAP)))
        except (TypeError, ValueError):
            print("رقم مقفول غير مفهوم، اتساب:", value)
    manual_clean = {}
    for key, value in manual_links.items():
        try:
            number = int(str(key).translate(DIGIT_MAP))
        except (TypeError, ValueError):
            print("رابط يدوي برقم غير مفهوم، اتساب:", key)
            continue
        video_id = str(value or "").strip()
        if not VIDEO_ID_RE.match(video_id):
            print("رابط يدوي بكود فيديو غلط للحلقة", number, "، اتساب")
            continue
        manual_clean[number] = video_id

    filled_manual = []
    filled_auto = []
    upgraded = []
    conflicts = []
    skipped = []
    blocked = []

    for number in sorted(rows):
        if number in locked:
            continue
        episode = rows[number]
        current = str(episode.get("y") or "").strip()
        chosen = None

        if number in manual_clean:
            chosen = manual_clean[number]
            source = "يدوي"
            auto_id, _ = pick_video(by_number.get(number, []))
            if auto_id and auto_id != chosen:
                print("ملاحظة: الحلقة", number, "مربوطة يدوي بكود مختلف عن اللي في عنوان الفيديو — اليدوي هو اللي اتطبّق")
        elif by_number.get(number):
            if len(by_number[number]) == 1 and current == by_number[number][0][0]:
                continue
            chosen, reason = pick_video(by_number[number])
            source = "تلقائي"
            if not chosen:
                skipped.append((number, reason))
                continue
        else:
            continue

        if current and current != chosen:
            # ترقية مسموحة: الصف مربوط بشورت، وطلع الفيديو الطويل لنفس الحلقة
            if shorts.get(current) and not shorts.get(chosen):
                state = is_public(chosen)
                if state is True:
                    episode["y"] = chosen
                    upgraded.append((number, current, chosen))
                else:
                    blocked.append((number, chosen, state))
                continue
            conflicts.append((number, current, chosen, source))
            continue
        if current == chosen:
            continue

        state = is_public(chosen)
        if state is not True:
            # فيديو مجدول أو مش متاح: مش بنربطه، والصف بيفضل «قريبًا» لحد ما ينشر
            blocked.append((number, chosen, state))
            continue

        episode["y"] = chosen
        (filled_manual if source == "يدوي" else filled_auto).append((number, chosen))

    # كتابة الملف بس لو في تغيير حقيقي
    changed = bool(filled_manual or filled_auto or upgraded)
    if changed:
        text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
        with open(EPISODES_PATH, "w", encoding="utf-8") as handle:
            handle.write(text)

    total_rows = len(rows)
    with_video = sum(1 for episode in rows.values() if episode.get("y"))
    with_place = sum(1 for episode in rows.values() if episode.get("p"))

    print("حلقات مربوطة جديدة (تلقائي):", len(filled_auto))
    for number, video_id in filled_auto:
        print("   ", number, "->", "https://www.youtube.com/watch?v=" + video_id)
    if filled_manual:
        print("حلقات مربوطة جديدة (يدوي):", len(filled_manual))
        for number, video_id in filled_manual:
            print("   ", number, "->", "https://www.youtube.com/watch?v=" + video_id)
    if upgraded:
        print("اترقّت من شورت لفيديو طويل:", len(upgraded))
        for number, old, new in upgraded:
            print("   ", number, "-", old, "->", new)
    if skipped:
        print("متربطتش (رقم مكرر أو مش واضح):", len(skipped))
        for number, reason in skipped:
            print("   ", number, "-", reason)
    if blocked:
        print("فيديوهات لسه مش منشورة (مش هتتربط، الصف بيفضل «قريبًا»):", len(blocked))
        for number, video_id, state in blocked:
            print("   ", number, "->", "https://www.youtube.com/watch?v=" + video_id,
                  "| مش متاح للعامة" if state is False else "| مش قادر أتأكد")
    if conflicts:
        print("تعارضات (الصف كان ليه كود تاني، متغيرش):", len(conflicts))
        for number, old, new, source in conflicts:
            print("   ", number, "- المحفوظ:", old, "| الجديد المقترح:", new, "(" + source + ")")

    released = prune_scheduled()
    if released:
        print("نزلت واتشالت من data/scheduled.json:", len(released), "|", ", ".join(released))

    print(
        "الإجمالي:",
        total_rows,
        "حلقة |",
        with_place,
        "ليها مكان على الخريطة |",
        with_video,
        "ليها فيديو مربوط",
    )
    if not changed:
        print("مفيش تغيير في data/episodes.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
