برای تحلیل بعدی نتایج شناسایی، شاید بخواهید خروجی اسکریپت‌هایتان را در فایلی جداگانه ذخیره کنید. اینجاست که تغییرمسیر ورودی و خروجی به کار می‌آید. تغییرمسیر ورودی یعنی استفاده از محتوای یک فایل یا خروجی برنامه‌ای دیگر به‌عنوان ورودی اسکریپت. تغییرمسیر خروجی یعنی هدایت خروجی برنامه به محل دیگری، مانند یک فایل یا برنامه‌ای دیگر. در ادامه چند عملگر تغییرمسیر مفید را می‌بینید:

PROGRAM > FILENAME خروجی برنامه را در فایلی به آن نام می‌نویسد. (ابتدا هر محتوایی را که فایل دارد پاک می‌کند. اگر فایل وجود نداشته باشد، آن را هم می‌سازد.)

PROGRAM >> FILENAME خروجی برنامه را بدون پاک‌کردن محتوای قبلی فایل، به انتهای آن می‌افزاید.

PROGRAM < FILENAME از فایل می‌خواند و محتوای آن را به‌عنوان ورودی برنامه به کار می‌گیرد.

PROGRAM1 | PROGRAM2 خروجی PROGRAM1 را به‌عنوان ورودی PROGRAM2 به کار می‌گیرد.

برای مثال، می‌توانیم نتایج پویش‌های Nmap و Dirsearch را در فایل‌های جداگانه بنویسیم:

~~~text

#!/bin/bash
echo "Creating directory $1_recon." 1
mkdir $1_recon 2
nmap $1 > $1_recon/nmap 3
echo "The results of nmap scan are stored in $1_recon/nmap."
/PATH/TO/dirsearch.py -u $1 -e php 4 --simple-report=$1_recon/dirsearch
echo "The results of dirsearch scan are stored in $1_recon/dirsearch."

~~~

فرمان echo پیامی را در پایانه چاپ می‌کند 1. سپس mkdir پوشه‌ای به نام DOMAIN_recon می‌سازد 2. نتایج nmap را در فایلی به نام nmap در پوشهٔ تازه‌ساخته‌شده ذخیره می‌کنیم 3. پرچم simple-report در Dirsearch گزارشی را در محل تعیین‌شده تولید می‌کند 4. نتایج Dirsearch را در فایلی به نام dirsearch در پوشهٔ جدید ذخیره می‌کنیم.

می‌توانید با تعریف متغیرهایی برای ارجاع به فایل‌ها، نام‌ها و مقدارها، مدیریت اسکریپتتان را آسان‌تر کنید. در bash می‌توان متغیرها را با نحو زیر مقداردهی کرد: VARIABLE_NAME=VARIABLE_VALUE. توجه کنید که اطراف علامت تساوی نباید فاصله باشد. نحو ارجاع به متغیرها $VARIABLE_NAME است. بیایید این موارد را در اسکریپت به کار ببریم:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
DOMAIN=$1
DIRECTORY=${DOMAIN}_recon 1
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY

~~~


<!-- source-page:110 -->

~~~text

nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php –simple-report=$DIRECTORY/dirsearch 2
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."

~~~

به‌جای $DOMAIN_recon از ${DOMAIN}_recon استفاده می‌کنیم 1، چون در غیر این صورت bash کل DOMAIN_recon را نام متغیر در نظر می‌گیرد. آکولادها به bash می‌گویند نام متغیر DOMAIN است و _recon متن ساده‌ای است که به آن می‌افزاییم. توجه کنید که مسیر Dirsearch را نیز در متغیری ذخیره کردیم تا بعداً به‌سادگی بتوان آن را تغییر داد 2.

با استفاده از تغییرمسیر، حالا می‌توانید اسکریپت‌های پوسته‌ای بنویسید که چندین ابزار را با یک فرمان اجرا کنند و خروجی‌هایشان را در فایل‌های جداگانه ذخیره کنند.

## افزودن تاریخ پویش به خروجی

فرض کنیم می‌خواهید تاریخ فعلی را به خروجی اسکریپت اضافه کنید یا به‌جای اجرای همیشگی Nmap و Dirsearch با هم، انتخاب کنید کدام پویش‌ها اجرا شوند. برای نوشتن ابزارهایی با قابلیت‌های بیشتر از این نوع باید با چند مفهوم پیشرفتهٔ اسکریپت‌نویسی پوسته آشنا شوید.

برای مثال، یکی از مفاهیم مفید جایگزینی فرمان است؛ یعنی کار با خروجی یک فرمان. استفاده از $() به Unix می‌گوید فرمان داخل پرانتزها را اجرا کند و خروجی آن را به مقدار یک متغیر اختصاص دهد. بیایید این نحو را تمرین کنیم:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
TODAY=$(date) 1
echo "This scan was created on $TODAY" 2
DOMAIN=$1
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
nmap $DOMAIN > $DIRECTORY/nmap
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."

~~~

در 1، خروجی فرمان date را به متغیر TODAY اختصاص می‌دهیم. فرمان date تاریخ و ساعت فعلی را نمایش می‌دهد. این قابلیت به ما اجازه می‌دهد پیامی را چاپ کنیم که روز انجام پویش را نشان می‌دهد 2.

## افزودن گزینه‌هایی برای انتخاب ابزارهای اجرایی

حالا برای اجرای گزینشی ابزارهای مشخص، باید از شرط‌ها استفاده کنید. نحو دستور if در bash به شکل زیر است. توجه کنید که عبارت شرطی با واژهٔ کلیدی fi پایان می‌یابد که وارونهٔ if است:

~~~text

if [ condition 1 ]
then
# Do if condition 1 is satisfied
elif [ condition 2 ]
then

~~~


<!-- source-page:111 -->

~~~text

# Do if condition 2 is satisfied, and condition 1 is not satisfied
else
# Do something else if neither condition is satisfied
fi

~~~

فرض کنیم می‌خواهیم کاربران بتوانند MODE پویش را به این شکل تعیین کنند:

~~~text

$ ./recon.sh scanmme.nmap.org MODE

~~~

می‌توانیم این قابلیت را به این شکل پیاده‌سازی کنیم:

~~~text

#!/bin/bash
PATH_TO_DIRSEARCH="/Users/vickieli/tools/dirsearch"
TODAY=$(date)
echo "This scan was created on $TODAY"
DIRECTORY=${DOMAIN}_recon
echo "Creating directory $DIRECTORY."
mkdir $DIRECTORY
if [ $2 == "nmap-only" ] 1
then
nmap $DOMAIN > $DIRECTORY/nmap 2
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
elif [ $2 == "dirsearch-only" ] 3
then
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php –simple-report=$DIRECTORY/dirsearch 4
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
else 5
nmap $DOMAIN > $DIRECTORY/nmap 6
echo "The results of nmap scan are stored in $DIRECTORY/nmap."
$PATH_TO_DIRSEARCH/dirsearch.py -u $DOMAIN -e php --simple-report=$DIRECTORY/dirsearch
echo "The results of dirsearch scan are stored in $DIRECTORY/dirsearch."
fi

~~~

اگر کاربر nmap-only را مشخص کند 1، فقط nmap را اجرا و نتایجش را در فایلی به نام nmap ذخیره می‌کنیم 2. اگر کاربر dirsearch-only را مشخص کند 3، فقط Dirsearch را اجرا می‌کنیم و نتیجه‌اش را ذخیره می‌کنیم 4. اگر کاربر هیچ‌کدام را مشخص نکند 5، هر دو پویش را اجرا می‌کنیم 6.

حالا می‌توانید با مشخص‌کردن یکی از این گزینه‌ها در فرمان، کاری کنید ابزارتان فقط فرمان Nmap یا Dirsearch را اجرا کند:

~~~text

$ ./recon.sh scanme.nmap.org nmap-only
$ ./recon.sh scanme.nmap.org dirsearch-only

~~~

## اجرای ابزارهای بیشتر

اگر بخواهید اطلاعاتی را از ابزار crt.sh نیز دریافت کنید، چه؟ برای مثال، بخواهید میان سه حالت زیر جابه‌جا شوید یا هر سه ابزار شناسایی را یک‌جا اجرا کنید:

~~~text

$ ./recon.sh scanme.nmap.org nmap-only
$ ./recon.sh scanme.nmap.org dirsearch-only
$ ./recon.sh scanme.nmap.org crt-only

~~~


<!-- source-page:112 -->

می‌توانیم دستورهای if-else را طوری بازنویسی کنیم که با سه گزینه کار کنند: ابتدا بررسی می‌کنیم آیا MODE برابر nmap-only است یا نه؛ سپس بررسی می‌کنیم آیا MODE برابر dirsearch-only است؛ و در پایان بررسی می‌کنیم آیا برابر crt-only است. اما این کار به دستورهای if-else زیادی نیاز دارد و کد را پیچیده می‌کند.

به‌جای آن از دستورهای case در bash استفاده کنیم. این دستورها اجازه می‌دهند چندین مقدار را با یک متغیر تطبیق دهید، بی‌آنکه فهرست بلندی از دستورهای if-else را بررسی کنید. نحو دستور case به این شکل است. توجه کنید که دستور با esac پایان می‌یابد که وارونهٔ case است:

~~~text

case $VARIABLE_NAME in
case1)
Do something
;;
case2)
Do something
;;
caseN)
Do something
;;
*)
Default case, this case is executed if no other case matches.
;;
esac

~~~

می‌توانیم با پیاده‌سازی این قابلیت از طریق دستورهای case به‌جای چندین دستور if-else، اسکریپتمان را بهتر کنیم.
