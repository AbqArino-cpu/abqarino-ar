# موقع قناة عبقرينو الجديدة (@abqarino_ar)

موقع ثابت (HTML + CSS + JS، بدون أي إطار عمل) لقناة يوتيوب **@abqarino_ar**
(`UCFeJPAQVJoe0-pqlqoxtgzw`)، عربي RTL، بيجيب فيديوهات القناة وأرقامها **لوحده**.

الموقع ده **منفصل تمامًا** عن موقع `abqarinowa` القديم — مفيش أي حاجة مشتركة معاه ولا بيلمسه.

## إيه اللي بيعمله

- **فيديوهات أوتوماتيك:** سكربت بيقرأ فيد RSS المجاني بتاع يوتيوب (من غير API Key) وبيحدّث `data/channel.json`.
- **عدادات حقيقية:** عدد المشتركين والمشاهدات وعدد الفيديوهات بتتقرأ من صفحة القناة كل ٥ دقايق.
- **أرشيف بيكبر لوحده:** أي فيديو يخرج من الفيد (آخر ١٥) بيفضل محفوظ في الأرشيف.
- **بحث وتصنيف:** تصفية بالموضوع (موبايلات، تطبيقات، أمان، ذكاء اصطناعي، برمجة، إنترنت، شراء) + ترتيب بالأحدث أو الأكثر مشاهدة.
- **PWA:** الموقع بيتثبت على الشاشة الرئيسية وبيشتغل من غير نت بعد أول زيارة.
- **مشاركة:** زرار مشاركة لكل فيديو (واتساب/نظام المشاركة في الموبايل).

## الملفات

```
index.html                 الصفحة الوحيدة
assets/style.css           التصميم (فاتح/غامق داكن بتوهج أزرق وبرتقالي)
assets/app.js              قراءة البيانات + العرض + الفلترة + PWA
assets/avatar.png          صورة القناة
data/channel.json          بيانات القناة (بيتولّد أوتوماتيك)
scripts/update_channel.py  سكربت التحديث
.github/workflows/update-channel.yml  التشغيل التلقائي كل ٥ دقايق
manifest.webmanifest, sw.js, icons…    ملفات التطبيق (PWA)
```

## طريقة النشر (GitHub Pages)

1. اعمل ريبو جديد فاضي على GitHub اسمه `abqarino-ar` (Public).
2. ارفع كل الملفات دي على الفرع `main`.
3. من Settings → Pages: اختار Source = **Deploy from a branch**، والفرع `main` والمجلد `/ (root)`.
4. من Settings → Actions → General: خلي **Workflow permissions** = Read and write permissions.
5. من تبويب Actions: شغّل وركفلو **تحديث بيانات القناة** مرة يدويًا (Run workflow) — بعدها بيكمل لوحده.
6. الموقع هيبقى على: `https://abqarino-cpu.github.io/abqarino-ar/`

بعد ما الدومين النهائي يتحدد، بيتغيّر في ٤ أماكن بس: `index.html` (canonical + og:image + JSON-LD)،
`sitemap.xml`، `robots.txt`.

## تشغيل محلي

```bash
python3 -m http.server 8000      # وبعدها افتح http://localhost:8000
python3 scripts/update_channel.py  # تحديث بيانات القناة يدويًا
```

## دومين مخصص (اختياري)

- تشتري دومين (مثال: `abqarino.com`) من Namecheap أو Porkbun (~١٠–١٢ دولار في السنة).
- في الريبو: Settings → Pages → Custom domain → تكتب الدومين.
- عند مزوّد الدومين: تضيف CNAME لـ `abqarino-cpu.github.io` (وللدومين الرئيسي 4 سجلات A لـ GitHub Pages).
- تفعّل **Enforce HTTPS** بعد ما شهادة SSL تتصدر (بتاخد من دقايق لحد ساعة).
