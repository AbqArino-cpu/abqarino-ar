#!/usr/bin/env python3
"""
تحديث بيانات قناة عبقرينو (@abqarino_ar) على الموقع تلقائيًا.

بيقرأ فيد RSS المجاني بتاع يوتيوب (مفيش API Key خالص) وبياخد كمان
عدد المشتركين والمشاهدات وعدد الفيديوهات من صفحة القناة العامة،
وبيكتب النتيجة في data/channel.json، والموقع بيقرأ الملف ده.

بيشتغل من GitHub Actions كل ٥ دقايق من غير أي تدخل من حد.
"""

import json
import os
import re
import urllib.request
from datetime import datetime, timezone
from xml.etree import ElementTree as ET

CHANNEL_ID = "UCFeJPAQVJoe0-pqlqoxtgzw"
CHANNEL_HANDLE = "abqarino_ar"
FEED_URL = "https://www.youtube.com/feeds/videos.xml?channel_id=" + CHANNEL_ID
ABOUT_URL = "https://www.youtube.com/@" + CHANNEL_HANDLE + "/about?hl=en&gl=US"

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "channel.json")

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)
HEADERS = {"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"}

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read()


def parse_number(text):
    """'222,801 views' -> 222801 ; '1.2K' -> 1200 ; بيرجع None لو الرقم مش معروف."""
    if not text:
        return None
    cleaned = text.replace(",", "").replace("\u066c", "").replace("\u060c", "")
    match = re.search(r"(\d+(?:\.\d+)?)\s*([KMB])?", cleaned, re.I)
    if not match:
        return None
    value = float(match.group(1))
    suffix = (match.group(2) or "").upper()
    value *= {"": 1, "K": 1_000, "M": 1_000_000, "B": 1_000_000_000}[suffix]
    return int(round(value))


def parse_feed(raw):
    root = ET.fromstring(raw)
    videos = []
    for entry in root.findall("atom:entry", NS):
        video_id = entry.findtext("yt:videoId", default="", namespaces=NS)
        if not video_id:
            continue
        title = entry.findtext("atom:title", default="", namespaces=NS).strip()
        published = entry.findtext("atom:published", default="", namespaces=NS)
        views = None
        stats = entry.find("media:group/media:community/media:statistics", NS)
        if stats is not None:
            try:
                views = int(stats.get("views"))
            except (TypeError, ValueError):
                views = None
        videos.append(
            {"id": video_id, "title": title, "published": published, "views": views}
        )
    return videos


def parse_channel_stats(raw):
    """عدد المشتركين والمشاهدات والفيديوهات من صفحة القناة العامة."""
    html = raw.decode("utf-8", "replace")
    stats = {}

    patterns = {
        "subscribersText": r'"subscriberCountText":"([^"]+)"',
        "viewsText": r'"viewCountText":"([^"]+)"',
        "videosText": r'"videoCountText":"([^"]+)"',
        "joined": r'"joinedDateText":\{"content":"([^"]+)"',
        "title": r'<meta property="og:title" content="([^"]*)"',
    }
    for key, pattern in patterns.items():
        match = re.search(pattern, html)
        if match:
            stats[key] = match.group(1).strip()

    # لو الصفحة رجعت بلغة تانية، بنحاول بالشكل العربي
    if "subscribersText" not in stats:
        match = re.search(r'"content":"([\d.,\u0660-\u0669]+)\s*مشترك', html)
        if match:
            stats["subscribersText"] = match.group(1) + " subscribers"
    if "viewsText" not in stats:
        match = re.search(r'"content":"([\d.,\u0660-\u0669]+)\s*مشاهد', html)
        if match:
            stats["viewsText"] = match.group(1) + " views"

    return {
        "name": stats.get("title"),
        "subscribers": parse_number(stats.get("subscribersText")),
        "views": parse_number(stats.get("viewsText")),
        "videoCount": parse_number(stats.get("videosText")),
        "joined": stats.get("joined"),
    }


def load_existing():
    try:
        with open(DATA_PATH, encoding="utf-8") as handle:
            data = json.load(handle)
            if isinstance(data, dict) and isinstance(data.get("videos"), list):
                return data
    except (FileNotFoundError, json.JSONDecodeError):
        pass
    return {"channel": {}, "videos": []}


def merge(existing, fresh):
    """أحدث الفيديوهات في الأول، وأي فيديو قديم بيفضل في الأرشيف."""
    fresh_by_id = {video["id"]: video for video in fresh}
    merged = list(fresh)
    for video in existing.get("videos", []):
        if video.get("id") and video["id"] not in fresh_by_id:
            merged.append(video)
    cleaned = []
    for video in merged:
        if not video.get("id") or not video.get("title"):
            continue
        cleaned.append(
            {
                "id": video["id"],
                "title": video["title"],
                "published": video.get("published") or "",
                "views": video.get("views"),
            }
        )
    return cleaned


def main():
    existing = load_existing()
    fresh_videos = parse_feed(fetch(FEED_URL))

    try:
        fresh_stats = parse_channel_stats(fetch(ABOUT_URL))
    except Exception as error:  # الشبكة بتاعة يوتيوب ساعات بترفض، منكملش بالقديم
        print("تحذير: مقدرتش أقرأ إحصائيات القناة:", error)
        fresh_stats = {}

    old_channel = existing.get("channel", {})
    channel = {
        "id": CHANNEL_ID,
        "handle": "@" + CHANNEL_HANDLE,
        "url": "https://www.youtube.com/@" + CHANNEL_HANDLE,
        "name": fresh_stats.get("name") or old_channel.get("name") or "Abqarino | عبقرينو",
        "subscribers": fresh_stats.get("subscribers")
        if fresh_stats.get("subscribers") is not None
        else old_channel.get("subscribers"),
        "views": fresh_stats.get("views")
        if fresh_stats.get("views") is not None
        else old_channel.get("views"),
        "videoCount": fresh_stats.get("videoCount")
        if fresh_stats.get("videoCount") is not None
        else old_channel.get("videoCount"),
        "joined": fresh_stats.get("joined") or old_channel.get("joined"),
    }

    data = {
        "updated": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "channel": channel,
        "videos": merge(existing, fresh_videos),
    }

    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    # تحديث تاريخ آخر تعديل في السايت ماب عشان جوجل يعرف إن الموقع بيتحدث
    sitemap_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sitemap.xml")
    try:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        with open(sitemap_path, encoding="utf-8") as handle:
            sm = handle.read()
        sm = re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{today}</lastmod>", sm)
        if "<lastmod>" not in sm:
            sm = sm.replace("</loc>", f"</loc>\n    <lastmod>{today}</lastmod>", 1)
        with open(sitemap_path, "w", encoding="utf-8") as handle:
            handle.write(sm)
    except Exception as exc:  # ميفشلش التحديث لو حصلت مشكلة في السايت ماب
        print("تعذر تحديث السايت ماب:", exc)

    print(
        "تم التحديث:",
        len(data["videos"]),
        "فيديو |",
        channel["subscribers"],
        "مشترك |",
        channel["views"],
        "مشاهدة",
    )


if __name__ == "__main__":
    main()
