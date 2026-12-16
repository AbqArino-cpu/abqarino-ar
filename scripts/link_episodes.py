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

بيشتغل من GitHub Actions مع تحديث القناة كل ٥ دقايق.
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EPISODES_PATH = os.path.join(ROOT, "data", "episodes.json")
CHANNEL_PATH = os.path.join(ROOT, "data", "channel.json")
LINKS_PATH = os.path.join(ROOT, "data", "episode-links.json")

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
    """(كود الفيديو أو None, سبب)."""
    ids = {}
    for video_id, title in candidates:
        ids.setdefault(video_id, title)
    if not ids:
        return None, "مفيش مرشح"
    long_form = [(vid, title) for vid, title in ids.items() if not is_short(title)]
    if len(long_form) == 1:
        return long_form[0][0], "عنوان فيه رقم الحلقة"
    if len(long_form) > 1:
        return None, "أكتر من فيديو طويل بنفس الرقم"
    if len(ids) == 1:
        return next(iter(ids)), "عنوان فيه رقم الحلقة (شورت)"
    return None, "أكتر من شورت بنفس الرقم"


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

    for number in sorted(rows):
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
                episode["y"] = chosen
                upgraded.append((number, current, chosen))
                continue
            conflicts.append((number, current, chosen, source))
            continue
        if current == chosen:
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
    if conflicts:
        print("تعارضات (الصف كان ليه كود تاني، متغيرش):", len(conflicts))
        for number, old, new, source in conflicts:
            print("   ", number, "- المحفوظ:", old, "| الجديد المقترح:", new, "(" + source + ")")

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
