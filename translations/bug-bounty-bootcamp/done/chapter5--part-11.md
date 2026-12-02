~~~text

curl "https://crt.sh/?q=$DOMAIN&output=json" -o $DIRECTORY/crt
echo "The results of cert parsing is stored in $DIRECTORY/crt."
}
getopts "m:" OPTION
MODE=$OPTARG
for i in "${@:$OPTIND:$#}" 1
do
DOMAIN=$i
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
case $MODE in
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
echo "Generating recon report for $DOMAIN..."
TODAY=$(date)
echo "This scan was created on $TODAY" > $DIRECTORY/report
if [ -f $DIRECTORY/nmap ];then 2
echo "Results for Nmap:" >> $DIRECTORY/report
grep -E "^\s*\S+\s+\S+\s+\S+\s*$" $DIRECTORY/nmap >> $DIRECTORY/report
fi
if [ -f $DIRECTORY/dirsearch ];then 3
echo "Results for Dirsearch:" >> $DIRECTORY/report
cat $DIRECTORY/dirsearch >> $DIRECTORY/report
fi
if [ -f $DIRECTORY/crt ];then 4
echo "Results for crt.sh:" >> $DIRECTORY/report
jq -r ".[] | .name_value" $DIRECTORY/crt >> $DIRECTORY/report
fi
done 5

~~~

حلقهٔ for با واژهٔ for آغاز می‌شود 1 و با واژهٔ done پایان می‌یابد 5. توجه کنید که چند خط هم به بخش گزارش اضافه کرده‌ایم تا بررسی کنیم آیا لازم است هر نوع گزارش را تولید کنیم یا نه. بررسی می‌کنیم آیا فایل خروجی پویش Nmap، پویش Dirsearch یا پویش crt.sh وجود دارد تا تعیین کنیم برای آن نوع پویش باید گزارشی تولید کنیم یا نه 2، 3 و 4.


<!-- source-page:121 -->

براکت‌های دور یک شرط یعنی محتوای آن را به فرمان test می‌دهیم: عبارت [ -f $DIRECTORY/nmap ] معادل test -f $DIRECTORY/nmap است.

فرمان test یک شرط را ارزیابی می‌کند و یا true یا false برمی‌گرداند. پرچم -f بررسی می‌کند آیا فایلی وجود دارد یا نه. اما می‌توانید شرط‌های بیشتری را هم بررسی کنید! چند شرط مفید test را با هم مرور کنیم. پرچم‌های -eq و -ne به‌ترتیب برابری و نابرابری را بررسی می‌کنند. شرط زیر اگر $3 برابر با 1 باشد true برمی‌گرداند:

~~~text

if [ $3 -eq 1 ]

~~~

شرط زیر اگر $3 برابر با 1 نباشد true برمی‌گرداند:

~~~text

if [ $3 -ne 1 ]

~~~

پرچم‌های -gt، -ge، -lt و -le به‌ترتیب بزرگ‌تر بودن، بزرگ‌تر یا مساوی بودن، کوچک‌تر بودن و کوچک‌تر یا مساوی بودن را بررسی می‌کنند:

~~~text

if [ $3 -gt 1 ]
if [ $3 -ge 1 ]
if [ $3 -lt 1 ]
if [ $3 -le 1 ]

~~~

پرچم‌های -z و -n بررسی می‌کنند رشته خالی است یا نه. هر دو شرط زیر درست‌اند:

~~~text

if [ -z "" ]
if [ -n "abc" ]

~~~

پرچم‌های -d،‏ -f،‏ -r،‏ -w و -x وضعیت پوشه و فایل را بررسی می‌کنند. می‌توانید از آن‌ها برای بررسی وجود و مجوزهای یک فایل پیش از آنکه اسکریپت پوسته روی آن عملی انجام دهد استفاده کنید. برای مثال، این فرمان اگر /bin پوشه‌ای موجود باشد true برمی‌گرداند:

~~~text

if [ -d /bin]

~~~

این فرمان اگر /bin/bash فایلی موجود باشد true برمی‌گرداند:

~~~text

if [ -f /bin/bash ]

~~~

و این فرمان اگر /bin/bash فایلی خواندنی باشد true برمی‌گرداند:

~~~text

if [ -r /bin/bash ]

~~~

یا اگر فایلی نوشتنی باشد:

~~~text

if [ -w /bin/bash ]

~~~

یا اگر فایلی اجرایی باشد:

~~~text

if [ -x /bin/bash ]

~~~


<!-- source-page:122 -->

همچنین می‌توانید با عملگرهای && و || عبارت‌های شرطی را با هم ترکیب کنید. این فرمان اگر هر دو عبارت درست باشند true برمی‌گرداند:

~~~text

if [ $3 -gt 1 ] && [ $3 -lt 3 ]

~~~

و این فرمان اگر دست‌کم یکی از آن‌ها درست باشد true برمی‌گرداند:

~~~text

if [ $3 -gt 1 ] || [ $3 -lt 0 ]

~~~

با اجرای man test می‌توانید پرچم‌های مقایسهٔ بیشتری را در راهنمای فرمان test پیدا کنید. (اگر دربارهٔ فرمانی که استفاده می‌کنید مطمئن نیستید، همیشه می‌توانید در پایانه man و سپس نام فرمان را وارد کنید تا به فایل راهنمای آن دسترسی پیدا کنید.)

## نوشتن کتابخانهٔ تابع‌ها

با بزرگ‌ترشدن پایگاه کدتان، بهتر است نوشتن کتابخانه‌ای از تابع‌ها را برای استفادهٔ دوباره از کد در نظر بگیرید. می‌توانیم همهٔ تابع‌های پرکاربرد را در فایلی جداگانه به نام scan.lib ذخیره کنیم. به این ترتیب می‌توانیم در وظایف شناسایی آینده، هر زمان لازم بود آن‌ها را فراخوانی کنیم:

~~~text

#!/bin/bash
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

~~~

در فایلی دیگر می‌توانیم فایل کتابخانه را بارگذاری کنیم تا از همهٔ تابع‌ها و متغیرهایش استفاده کنیم. برای بارگذاری یک اسکریپت، فرمان source و سپس مسیر اسکریپت را وارد می‌کنیم:

~~~text

#!/bin/bash
source ./scan.lib
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
getopts "m:" OPTION
MODE=$OPTARG
for i in "${@:$OPTIND:$#}"
do
DOMAIN=$i
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY

~~~


<!-- source-page:123 -->

~~~text

case $MODE in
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
echo "Generating recon report for $DOMAIN..."
TODAY=$(date)
echo "This scan was created on $TODAY" > $DIRECTORY/report
if [ -f $DIRECTORY/nmap ];then
echo "Results for Nmap:" >> $DIRECTORY/report
grep -E "^\s*\S+\s+\S+\s+\S+\s*$" $DIRECTORY/nmap >> $DIRECTORY/report
fi
if [ -f $DIRECTORY/dirsearch ];then
echo "Results for Dirsearch:" >> $DIRECTORY/report
cat $DIRECTORY/dirsearch >> $DIRECTORY/report
fi
if [ -f $DIRECTORY/crt ];then
echo "Results for crt.sh:" >> $DIRECTORY/report
jq -r ".[] | .name_value" $DIRECTORY/crt >> $DIRECTORY/report
fi
done

~~~

استفاده از کتابخانه می‌تواند هنگام ساخت چند ابزار که قابلیت‌های یکسانی لازم دارند بسیار مفید باشد. برای مثال، شاید چند ابزار شبکه‌ای بسازید که همگی به تفکیک نام دامنه با DNS نیاز داشته باشند. در این صورت می‌توانید آن قابلیت را یک بار بنویسید و در همهٔ ابزارهایتان به کار ببرید.

## ساخت برنامه‌های تعاملی

اگر بخواهید برنامه‌ای تعاملی بسازید که هنگام اجرا از کاربر ورودی بگیرد، چه؟ فرض کنیم وقتی کاربر گزینهٔ خط فرمان -i را وارد می‌کند، می‌خواهید برنامه وارد حالت تعاملی شود تا بتوانید هنگام کار دامنه‌هایی را برای پویش مشخص کنید:

~~~text

./recon.sh -i -m nmap-only

~~~

برای این کار می‌توانید از read استفاده کنید. این فرمان ورودی کاربر را می‌خواند و رشتهٔ ورودی را در متغیری ذخیره می‌کند:

~~~text

echo "Please enter a domain!"
read $DOMAIN

~~~


<!-- source-page:124 -->

این فرمان‌ها از کاربر می‌خواهند دامنه‌ای وارد کند و سپس ورودی را در متغیری به نام $DOMAIN ذخیره می‌کنند.

برای اینکه بارها از کاربر ورودی بخواهیم، باید از حلقهٔ while استفاده کنیم؛ این حلقه درخواست ورود دامنه را تا زمانی چاپ می‌کند که کاربر از برنامه خارج شود. نحو حلقهٔ while چنین است. تا وقتی CONDITION درست باشد، حلقهٔ while کد میان do و done را بارها اجرا می‌کند:

~~~text

while CONDITION
do
DO SOMETHING
done

~~~

می‌توانیم از حلقهٔ while استفاده کنیم تا بارها از کاربر دامنه بخواهیم، تا وقتی که کاربر واژهٔ quit را وارد کند:

~~~text

while [ $INPUT != "quit" ];do
echo "Please enter a domain!"
read INPUT
if [ $INPUT != "quit" ];then
scan_domain $INPUT
report_domain $INPUT
fi
done

~~~

همچنین باید راهی فراهم کنیم تا کاربران واقعاً بتوانند گزینهٔ -i را اجرا کنند؛ فرمان getopts فعلی ما چنین کاری نمی‌کند. می‌توانیم برای تجزیهٔ گزینه‌ها، getopts را با حلقهٔ while بارها اجرا کنیم:

~~~text

while getopts "m:i" OPTION; do
case $OPTION in
m)
MODE=$OPTARG
;;
i)
INTERACTIVE=true
;;
esac
done

~~~
