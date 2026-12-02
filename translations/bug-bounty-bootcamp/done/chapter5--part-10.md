برای درنظرگرفتن فاصله‌های اضافه‌ای که ممکن است در خروجی فرمان باشند، بیایید دو فاصلهٔ اختیاری دیگر نیز در دو سوی رشتهٔ جست‌وجو قرار دهیم:

~~~text

"^\s*\S+\s+\S+\s+\S+\s*$"

~~~

می‌توانید از قابلیت‌های پیشرفته‌تر regex برای تطبیق‌های پیچیده‌تر استفاده کنید؛ اما همین مجموعهٔ ساده از عملگرها برای کار ما مناسب است. برای راهنمای کامل نحو regex، برگهٔ تقلب RexEgg را بخوانید: https://www.rexegg.com/regex-quickstart.html.

## ساخت گزارش جامع

اگر بخواهید از هر سه فایل خروجی یک گزارش جامع بسازید، چه؟ باید فایل JSON دریافتی از crt.sh را تجزیه کنید. این کار را می‌توانید با jq انجام دهید؛ ابزار خط فرمانی که JSON را پردازش می‌کند. اگر فایل خروجی JSON مربوط به crt.sh را بررسی کنیم، می‌بینیم برای استخراج نام دامنه‌ها باید فیلد name_value هر گواهی را استخراج کنیم. این فرمان دقیقاً همین کار را انجام می‌دهد:

~~~text

$ jq -r ".[] | .name_value" $DOMAIN/crt

~~~


<!-- source-page:117 -->

پرچم -r به jq می‌گوید خروجی را مستقیماً در خروجی استاندارد بنویسد، نه اینکه آن را به شکل رشته‌های JSON قالب‌بندی کند. عبارت .[] روی آرایهٔ درون فایل JSON پیمایش می‌کند و .name_value فیلد name_value هر مورد را استخراج می‌کند. در نهایت، $DOMAIN/crt فایل ورودی فرمان jq است. برای آشنایی بیشتر با نحوهٔ کار jq، راهنمای آن را بخوانید: https://stedolan.github.io/jq/manual/.

برای ترکیب همهٔ فایل‌های خروجی در یک گزارش جامع، چنین اسکریپتی بنویسید:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
DOMAIN=$1
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
nmap_scan()
{
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
}
dirsearch_scan()
{
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
}
crt_scan()
{
curl "https://crt.sh/?q=$DOMAIN&output=json" -o $DIRECTORY/crt
echo "The results of cert parsing is stored in $DIRECTORY/crt."
}
case $2 in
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
dirsearch_scan
crt_scan
;;
esac
echo "Generating recon report from output files..."
TODAY=$(date)
echo "This scan was created on $TODAY" > $DIRECTORY/report 1
echo "Results for Nmap:" >> $DIRECTORY/report
grep -E "^\s*\S+\s+\S+\s+\S+\s*$" $DIRECTORY/nmap >> $DIRECTORY/report 2
echo "Results for Dirsearch:" >> $DIRECTORY/report
cat $DIRECTORY/dirsearch >> $DIRECTORY/report 3
echo "Results for crt.sh:" >> $DIRECTORY/report
jq -r ".[] | .name_value" $DIRECTORY/crt >> $DIRECTORY/report 4

~~~


<!-- source-page:118 -->

ابتدا فایل تازه‌ای به نام report می‌سازیم و تاریخ امروز را در آن می‌نویسیم 1 تا زمان تولید گزارش ثبت شود. سپس نتایج فرمان‌های nmap و dirsearch را به فایل گزارش می‌افزاییم 2. فرمان cat محتوای فایل را در خروجی استاندارد چاپ می‌کند؛ اما می‌توانیم از آن برای تغییرمسیر محتوای فایل به فایل دیگری هم استفاده کنیم 3. در نهایت، نام دامنه‌ها را از گزارش crt.sh استخراج می‌کنیم و به انتهای فایل گزارش می‌افزاییم 4.

## پویش چند دامنه

اگر بخواهیم هم‌زمان چند دامنه را پویش کنیم، چه؟ هنگام شناسایی یک هدف شاید کار را با چند نام دامنهٔ متعلق به سازمان آغاز کنیم. برای مثال، می‌دانیم Facebook مالک facebook.com و fbcdn.net است. اما اسکریپت فعلی ما فقط اجازه می‌دهد هر بار یک دامنه را پویش کنیم. باید ابزاری بنویسیم که چند دامنه را با یک فرمان پویش کند، مانند این:

~~~text

./recon.sh facebook.com fbcdn.net nmap-only

~~~

هنگام پویش چند دامنه به این شکل، لازم است راهی داشته باشیم تا مشخص کنیم کدام آرگومان‌ها حالت پویش را تعیین می‌کنند و کدام‌ها دامنه‌های هدف‌اند. همان‌طور که از ابزارهای معرفی‌شده دیدید، بیشتر ابزارها به کاربران اجازه می‌دهند رفتار ابزار را با گزینه‌ها یا پرچم‌های خط فرمان، مانند -u و --simple-report، تغییر دهند.

ابزار getopts گزینه‌های خط فرمان را با استفاده از پرچم‌های تک‌نویسه‌ای تجزیه می‌کند. نحو آن چنین است؛ OPTSTRING مشخص می‌کند getopts کدام حروف را به‌عنوان گزینه تشخیص دهد. برای مثال، اگر باید گزینه‌های -m و -i را تشخیص دهد، باید mi را مشخص کنید. اگر می‌خواهید یک گزینه مقدار آرگومان داشته باشد، پس از حرف آن باید دونقطه بگذارید، مانند m:i. آرگومان NAME نام متغیری را مشخص می‌کند که حرف گزینه در آن ذخیره می‌شود.

~~~text

getopts OPTSTRING NAME

~~~

برای پیاده‌سازی قابلیت پویش چند دامنه، می‌توانیم به کاربران اجازه دهیم با پرچم -m حالت پویش را مشخص کنند و فرض کنیم همهٔ آرگومان‌های دیگر دامنه‌اند. در اینجا به getopts می‌گوییم گزینه‌ای را تشخیص دهد که پرچمش -m است و این گزینه باید مقدار ورودی داشته باشد. ابزار getopts همچنین مقدار هر گزینه را خودکار در متغیر $OPTARG ذخیره می‌کند. می‌توانیم آن مقدار را در متغیری به نام MODE ذخیره کنیم:

~~~text

getopts "m:" OPTION
MODE=$OPTARG

~~~

حالا اگر اسکریپت پوسته را با پرچم -m اجرا کنید، اسکریپت می‌فهمد که حالت پویش را مشخص کرده‌اید! توجه کنید که getopts وقتی با آرگومانی روبه‌رو شود که با نویسهٔ - شروع نمی‌شود، تجزیهٔ آرگومان‌ها را متوقف می‌کند؛ بنابراین هنگام اجرای اسکریپت باید حالت پویش را پیش از آرگومان‌های دامنه قرار دهید:

~~~text

./recon.sh -m nmap-only facebook.com fbcdn.net

~~~


<!-- source-page:119 -->
در گام بعد به راهی نیاز داریم تا هر آرگومان دامنه را بخوانیم و پویش‌هایی را روی آن انجام دهیم. از حلقه‌ها استفاده کنیم! Bash دو نوع حلقه دارد: حلقهٔ for و حلقهٔ while. حلقهٔ for برای کار ما مناسب‌تر است، چون از قبل تعداد مقدارهایی را که در آن‌ها پیمایش می‌کنیم می‌دانیم. به‌طور کلی، وقتی فهرستی از مقدارها برای پیمایش دارید باید از حلقهٔ for استفاده کنید. وقتی مطمئن نیستید چند مقدار باید پیمایش شود، اما می‌خواهید شرط پایان اجرا را مشخص کنید، از حلقهٔ while استفاده کنید.

نحو حلقهٔ for در bash چنین است. برای هر مورد در LIST_OF_VALUES، bash کد میان do و done را یک بار اجرا می‌کند:

~~~text

for i in LIST_OF_VALUES
do
DO SOMETHING
done

~~~

حالا این قابلیت را با استفاده از حلقهٔ for پیاده‌سازی کنیم:

~~~text

1 for i in "${@:$OPTIND:$#}"
do
# Do the scans for $i
done

~~~

آرایه‌ای می‌سازیم 1 که شامل هر آرگومان خط فرمان به‌جز آرگومان‌هایی است که getopts قبلاً تجزیه کرده است. getopts نمایهٔ نخستین آرگومان پس از گزینه‌های تجزیه‌شده را در متغیری به نام $OPTIND ذخیره می‌کند. نویسه‌های $@ آرایهٔ حاوی همهٔ آرگومان‌های ورودی را نشان می‌دهند و $# تعداد آرگومان‌های خط فرمانی است که وارد شده‌اند. "${@:OPTIND:}" آرایه را برش می‌دهد تا آرگومان MODE، مانند nmap-only، حذف شود و مطمئن شویم فقط دامنه‌های ورودی را پیمایش می‌کنیم. برش آرایه راهی برای استخراج زیرمجموعه‌ای از موارد یک آرایه است. در bash می‌توانید آرایه‌ها را با این نحو برش دهید (توجه کنید که گذاشتن گیومه دور فرمان ضروری است):

~~~text

"${INPUT_ARRAY:START_INDEX:END_INDEX}"

~~~

متغیر $i نشان‌دهندهٔ مورد فعلی در آرایهٔ آرگومان‌هاست. سپس می‌توانیم حلقه را دور کد بگذاریم:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
nmap_scan()
{
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
}
dirsearch_scan()
{
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
}
crt_scan()
{

~~~


<!-- source-page:120 -->
