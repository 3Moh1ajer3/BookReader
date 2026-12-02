~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
TODAY=$(date)
echo "This scan was created on $TODAY"
DOMAIN=$1
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
case $2 in
nmap-only)
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
;;
dirsearch-only)
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
;;
crt-only)
curl "https://crt.sh/?q=$DOMAIN&output=json" -o $DIRECTORY/crt 1
echo "The results of cert parsing is stored in $DIRECTORY/crt."
;;
*)
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."

~~~


<!-- source-page:113 -->

~~~text

curl "https://crt.sh/?q=$DOMAIN&output=json" -o $DIRECTORY/crt
echo "The results of cert parsing is stored in $DIRECTORY/crt."
;;
esac

~~~

فرمان curl یک صفحه را دریافت می‌کند 1. در اینجا از آن برای دریافت داده از crt.sh استفاده می‌کنیم. گزینهٔ -o در curl به شما امکان می‌دهد فایل خروجی را مشخص کنید. اما توجه کنید که کد ما تکرار زیادی دارد! بخش‌هایی از کد که هر نوع پویش را اجرا می‌کنند، دوبار تکرار شده‌اند. بیایید با استفاده از تابع‌ها این تکرار را کاهش دهیم. نحو تابع bash به این شکل است:

~~~text

FUNCTION_NAME()
{
DO_SOMETHING
}

~~~

پس از تعریف تابع، می‌توانید آن را مانند هر فرمان پوستهٔ دیگری درون اسکریپت فراخوانی کنید. بیایید تابع‌ها را به اسکریپت اضافه کنیم:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
TODAY=$(date)
echo "This scan was created on $TODAY"
DOMAIN=$1
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
nmap_scan() 1
{
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
}
dirsearch_scan() 2
{
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
}
crt_scan() 3
{
curl "https://crt.sh/?q=$DOMAIN&output=json" -o $DIRECTORY/crt
echo "The results of cert parsing is stored in $DIRECTORY/crt."
}
case $2 in 4
nmap-only)
nmap_scan
;;
dirsearch-only)
dirsearch_scan
;;
crt-only)
crt_scan
;;
*)
nmap_scan

~~~


<!-- source-page:114 -->

~~~text

dirsearch_scan
crt_scan
;;
esac

~~~

می‌بینید که کدمان را ساده‌تر کرده‌ایم. سه تابع nmap_scan 1، dirsearch_scan 2 و crt_scan 3 ساختیم. فرمان‌های پویش و echo را در این تابع‌ها گذاشتیم تا بتوانیم آن‌ها را بارها فراخوانی کنیم، بی‌آنکه هر بار همان کد را دوباره بنویسیم 4. شاید این ساده‌سازی در اینجا چندان چشمگیر به نظر نرسد، اما استفادهٔ دوباره از کد با تابع‌ها هنگام نوشتن برنامه‌های پیچیده‌تر، دردسر زیادی را از شما دور می‌کند.

به خاطر داشته باشید که همهٔ متغیرهای bash سراسری‌اند، جز پارامترهای ورودی مانند $1،‏ $2 و $3. یعنی پس از تعریف متغیرهایی مانند $DOMAIN،‏ $DIRECTORY و $PATH_TO_DIRSEARCH، در سراسر اسکریپت در دسترس‌اند؛ حتی اگر درون تابع‌ها تعریف شده باشند. در مقابل، مقدار پارامترهایی مانند $1،‏ $2 و $3 فقط به مقدارهایی اشاره می‌کند که تابع با آن‌ها فراخوانی شده است؛ بنابراین نمی‌توانید از آرگومان‌های ورودی اسکریپت درون تابع به این شکل استفاده کنید:

~~~text

nmap_scan()
{
nmap $1 > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
}
nmap_scan

~~~

در اینجا $1 داخل تابع به نخستین آرگومانی اشاره می‌کند که nmap_scan با آن فراخوانی شده است، نه آرگومانی که به اسکریپت recon.sh داده شده است. چون nmap_scan با هیچ آرگومانی فراخوانی نشده، $1 خالی است.

## تجزیهٔ نتایج

حالا ابزاری داریم که سه نوع پویش انجام می‌دهد و نتایج را در فایل‌ها ذخیره می‌کند. اما پس از پویش‌ها همچنان باید فایل‌های خروجی پیچیده را دستی بخوانیم و معنایشان را بفهمیم. آیا راهی هست که این فرایند را هم سریع‌تر کنیم؟

فرض کنیم می‌خواهید اطلاعات مشخصی را در فایل‌های خروجی جست‌وجو کنید. برای این کار می‌توانید از چاپ عبارت منظم سراسری (grep) استفاده کنید. این ابزار خط فرمان برای جست‌وجو در متن، فایل‌ها و خروجی فرمان‌ها به کار می‌رود. فرمان سادهٔ grep چنین است:

~~~text

grep password file.txt

~~~

این فرمان به grep می‌گوید رشتهٔ password را در فایل file.txt جست‌وجو کند و سپس خط‌های مطابق را در خروجی استاندارد چاپ کند. برای مثال، می‌توانیم فایل خروجی Nmap را سریع جست‌وجو کنیم تا ببینیم درگاه 80 هدف باز است یا نه:

~~~text

$ grep 80 TARGET_DIRECTORY/nmap
80/tcp open http

~~~

همچنین می‌توانید با استفاده از عبارت‌های منظم در رشتهٔ جست‌وجو، آن را منعطف‌تر کنید. عبارت منظم یا regex رشتهٔ ویژه‌ای است


<!-- source-page:115 -->

که الگوی جست‌وجو را توصیف می‌کند. این عبارت کمک می‌کند فقط بخش‌های مشخصی از خروجی را نمایش دهید. برای مثال، شاید متوجه شده باشید خروجی فرمان Nmap چنین شکلی دارد:

~~~text

Starting Nmap 7.60 ( https://nmap.org )
Nmap scan report for scanme.nmap.org (45.33.32.156)
Host is up (0.065s latency).
Other addresses for scanme.nmap.org (not scanned): 2600:3c01::f03c:91ff:fe18:bb2f
Not shown: 992 closed ports
PORT STATE SERVICE
22/tcp open ssh
25/tcp filtered smtp
80/tcp open http
135/tcp filtered msrpc
139/tcp filtered netbios-ssn
445/tcp filtered microsoft-ds
9929/tcp open nping-echo
31337/tcp open Elite
Nmap done: 1 IP address (1 host up) scanned in 2.43 seconds

~~~

شاید بخواهید پیام‌های نامربوط را از فایل حذف کنید تا چیزی شبیه این باقی بماند:

~~~text

PORT STATE SERVICE
22/tcp open ssh
25/tcp filtered smtp
80/tcp open http
135/tcp filtered msrpc
139/tcp filtered netbios-ssn
445/tcp filtered microsoft-ds
9929/tcp open nping-echo
31337/tcp open Elite

~~~

از این فرمان برای فیلترکردن پیام‌های ابتدا و انتهای خروجی Nmap و نگه‌داشتن بخش اصلی گزارش استفاده کنید:

~~~text

grep -E "^\S+\s+\S+\s+\S+$" DIRECTORY/nmap > DIRECTORY/nmap_cleaned

~~~

پرچم -E به grep می‌گوید از عبارت منظم استفاده می‌کنید. عبارت منظم از دو بخش تشکیل می‌شود: ثابت‌ها و عملگرها. ثابت‌ها مجموعه‌هایی از رشته‌ها هستند و عملگرها نمادهایی‌اند که عملیاتی را روی آن رشته‌ها مشخص می‌کنند. این دو جزء در کنار هم عبارت منظم را به ابزاری قدرتمند برای تطبیق الگو تبدیل می‌کنند. در ادامه مروری سریع بر عملگرهای regex برای نمایش نویسه‌ها آمده است:

\d با هر رقمی مطابقت می‌کند.
\w با هر نویسه‌ای مطابقت می‌کند.
\s با هر نویسهٔ فاصله‌گذاری مطابقت می‌کند و \S با هر نویسهٔ غیر فاصله‌گذاری.
. با هر نویسهٔ منفردی مطابقت می‌کند.
\ یک نویسهٔ ویژه را از معنای ویژه‌اش خارج می‌کند.
^ با ابتدای رشته یا خط مطابقت می‌کند.
$ با انتهای رشته یا خط مطابقت می‌کند.


<!-- source-page:116 -->

چند عملگر نیز تعداد نویسه‌های مورد تطبیق را مشخص می‌کنند:

* با صفر بار یا بیشتر تکرار نویسهٔ پیش از خود مطابقت می‌کند.
+ با یک بار یا بیشتر تکرار نویسهٔ پیش از خود مطابقت می‌کند.
{3} با سه بار تکرار نویسهٔ پیش از خود مطابقت می‌کند.
{1, 3} با یک تا سه بار تکرار نویسهٔ پیش از خود مطابقت می‌کند.
{1, } با یک بار یا بیشتر تکرار نویسهٔ پیش از خود مطابقت می‌کند.
[abc] با یکی از نویسه‌های درون کروشه مطابقت می‌کند.
[a-z] با یکی از نویسه‌های بازهٔ a تا z مطابقت می‌کند.
(a|b|c) با a یا b یا c مطابقت می‌کند.

بیایید دوباره به عبارت منظممان نگاه کنیم. یادتان هست که \s با هر نویسهٔ فاصله‌گذاری و \S با هر نویسهٔ غیر فاصله‌گذاری مطابقت می‌کند؟ این یعنی \s+ با هر تعداد یک یا چند نویسهٔ فاصله‌گذاری و \S+ با هر تعداد یک یا چند نویسهٔ غیر فاصله‌گذاری مطابقت می‌کند. این الگوی regex مشخص می‌کند باید خط‌هایی را استخراج کنیم که سه رشته دارند و این رشته‌ها با دو فاصله از هم جدا شده‌اند:

~~~text

"^\S+\s+\S+\s+\S+$"

~~~

خروجی فیلترشده چنین خواهد بود:

~~~text

PORT STATE SERVICE
22/tcp open ssh
25/tcp filtered smtp
80/tcp open http
135/tcp filtered msrpc
139/tcp filtered netbios-ssn
445/tcp filtered microsoft-ds
9929/tcp open nping-echo
31337/tcp open Elite

~~~
