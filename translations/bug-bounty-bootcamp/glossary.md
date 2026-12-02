# واژه‌نامهٔ ترجمهٔ Bug Bounty Bootcamp

## شیوه‌نامه

- همهٔ جمله‌ها، مثال‌ها، هشدارها، قیدها، توضیح‌های تکرارشده، و بخش‌های فرعی باید کامل ترجمه شوند؛ چیزی حذف یا خلاصه نشود.
- نثر فارسی روان و حرفه‌ای باشد. ساختار استدلال نویسنده حفظ شود، اما ترتیب واژه‌های انگلیسی به فارسی تحمیل نشود.
- در نخستین کاربرد هر اصطلاح مهم در هر فصل، معادل جاافتادهٔ فارسی همراه با اصطلاح انگلیسی یا سرواژه بیاید؛ پس از آن از معادل فارسی یکسان استفاده شود، مگر آنکه خود اصطلاح انگلیسی برای وضوح فنی لازم باشد.
- نام ابزارها، محصولات، شرکت‌ها، استانداردها، پروتکل‌ها، نشانی‌ها، شناسهٔ CVE، فرمان‌ها، کد، شناسه‌های برنامه‌نویسی و متن داخل code span/code fence عیناً حفظ شوند.
- مخفف‌های رایج امنیت وب (XSS، CSRF، SSRF، IDOR، SQLi، RCE، XXE، SSO، API، HTTP، DNS، TLS، DOM) ترجمه یا بومی‌نویسی نشوند.
- عنوان‌ها، فهرست‌ها، شمارهٔ مثال‌ها، ارجاع فصل‌ها، کپشن شکل‌ها، نشانگرهای صفحه و ساختار Markdown به‌طور کامل حفظ شوند.
- محتوای code fence که واقعاً کد، فرمان یا خروجی ابزار است عیناً حفظ شود؛ اگر متنِ حقوقی یا اطلاعات کتاب‌شناختی فقط به‌دلیل صفحه‌آرایی داخل code fence افتاده، متن آن ترجمه شود و شناسه‌ها و نشانی‌ها بدون تغییر بمانند.

## معادل‌های ثابت

| English | معادل ثابت |
| --- | --- |
| bug bounty | باگ‌بانتی |
| bug bounty program | برنامهٔ باگ‌بانتی |
| bug bounty hunter | شکارچی باگ‌بانتی؛ در بافت حرفه‌ای: پژوهشگر امنیتی |
| vulnerability | آسیب‌پذیری |
| exploit (noun) | اکسپلویت |
| exploit (verb) | بهره‌برداری از آسیب‌پذیری |
| attack surface | سطح حمله |
| reconnaissance | شناسایی |
| target | هدف |
| asset | داراییِ مشمول برنامه |
| scope | محدودهٔ مجاز آزمون |
| in scope / out of scope | در محدوده / خارج از محدوده |
| finding | یافته |
| vulnerability report | گزارش آسیب‌پذیری |
| triage | ارزیابی اولیه (triage) |
| triaged | ارزیابی‌شده (triaged) |
| informative report | گزارش اطلاع‌رسانی (informative) |
| duplicate report | گزارش تکراری (duplicate) |
| report state | وضعیت گزارش |
| severity | شدت |
| mitigation | کاهش خطر / کاهش اثر |
| remediation | رفع آسیب‌پذیری |
| vulnerability disclosure program (VDP) | برنامهٔ افشای آسیب‌پذیری (VDP) |
| vulnerability scanner | اسکنر آسیب‌پذیری |
| low-hanging fruit | باگ آسان‌یاب |
| bug slump | دورهٔ رکود در شکار باگ |
| proof of concept (PoC) | اثبات مفهوم (PoC) |
| payload | بار داده (payload) |
| endpoint | نقطهٔ پایانی (endpoint) |
| request / response | درخواست / پاسخ |
| authentication | احراز هویت |
| authorization | مجوزدهی |
| access control | کنترل دسترسی |
| account takeover | تصاحب حساب |
| information disclosure | افشای اطلاعات |
| session | نشست |
| cookie | کوکی |
| token | توکن |
| client-side / server-side | سمت‌کاربر / سمت‌سرور |
| source code | کد منبع |
| injection | تزریق |
| race condition | وضعیت رقابتی (race condition) |
| open redirect | تغییرمسیر باز (open redirect) |
| clickjacking | کلیک‌ربایی (clickjacking) |
| insecure deserialization | بازسریال‌زدایی ناامن (insecure deserialization) |
| template injection | تزریق در قالب (template injection) |
| broken access control | کنترل دسترسی شکسته (broken access control) |
| information disclosure | افشای اطلاعات (information disclosure) |
| fuzzing | فازینگ |
| fuzzer | فازر |
| false positive | مثبت کاذب |
| false negative | منفی کاذب |
| rate limit | محدودیت نرخ درخواست |
| privilege escalation | ارتقای سطح دسترسی |
| cross-site scripting (XSS) | اسکریپت‌نویسی میان‌سایتی (XSS) |
| cross-site request forgery (CSRF) | جعل درخواست میان‌سایتی (CSRF) |
| server-side request forgery (SSRF) | جعل درخواست سمت‌سرور (SSRF) |
| insecure direct object reference (IDOR) | ارجاع مستقیم ناامن به شیء (IDOR) |
| SQL injection (SQLi) | تزریق SQL (SQLi) |
| remote code execution (RCE) | اجرای کد از راه دور (RCE) |
| XML external entity (XXE) | موجودیت خارجی XML (XXE) |
| same-origin policy | سیاست هم‌مبدأ |
| single sign-on (SSO) | ورود یکپارچه (SSO) |
