<?php
/** Pure helpers for the single-model, draft-only publishing assistant. */

function roham_publisher_url_parts(string $url, bool $httpsOnly = false): array {
    $parts = parse_url($url);
    if (strlen($url) > 2048 || !$parts || !filter_var($url, FILTER_VALIDATE_URL) || !in_array(strtolower($parts['scheme'] ?? ''), $httpsOnly ? ['https'] : ['http', 'https'], true)
        || isset($parts['user']) || isset($parts['pass']) || preg_match('/[\x00-\x20\x7f\\\\]/', $url)) {
        throw new InvalidArgumentException('آدرس باید یک لینک عمومی معتبر باشد؛ اطلاعات ورود در لینک مجاز نیست.');
    }
    $parts['scheme'] = strtolower($parts['scheme']);
    $host = strtolower(trim($parts['host'], '[]'));
    if ($host === 'localhost' || !str_contains($host, '.') || preg_match('/\.(localhost|local|internal|test|invalid)$/i', $host)) {
        throw new InvalidArgumentException('آدرس‌های محلی و شبکه خصوصی مجاز نیستند.');
    }
    $port = $parts['port'] ?? (strtolower($parts['scheme']) === 'https' ? 443 : 80);
    if (!in_array($port, [80, 443], true)) throw new InvalidArgumentException('فقط درگاه‌های استاندارد وب مجازند.');
    if (filter_var($host, FILTER_VALIDATE_IP) && !roham_publisher_public_ip($host)) {
        throw new InvalidArgumentException('آدرس‌های شبکه خصوصی مجاز نیستند.');
    }
    return $parts;
}

function roham_publisher_public_ip(string $ip): bool {
    // Use public IPv4 and pin it in cURL; IPv6 literals/tunnels are deliberately unsupported.
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) return false;
    $number = ip2long($ip);
    foreach (['0.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4'] as $cidr) {
        [$base, $bits] = explode('/', $cidr);
        if (($number >> (32 - (int)$bits)) === (ip2long($base) >> (32 - (int)$bits))) return false;
    }
    return true;
}

function roham_publisher_redirect(string $base, string $location): string {
    if (preg_match('~^https?://~i', $location)) return $location;
    $p = parse_url($base);
    if (str_starts_with($location, '//')) return $p['scheme'] . ':' . $location;
    $origin = $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '');
    if (str_starts_with($location, '?')) return $origin . ($p['path'] ?? '/') . $location;
    $path = str_starts_with($location, '/') ? $location : preg_replace('~/[^/]*$~', '/', $p['path'] ?? '/') . $location;
    return $origin . $path;
}

/** Strip common credentials/signatures before sending source URLs to a model or saving references. */
function roham_publisher_safe_source_url(string $url): string {
    $parts = parse_url($url);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return $url;
    $base = strtolower($parts['scheme']) . '://' . $parts['host'];
    if (isset($parts['port'])) $base .= ':' . $parts['port'];
    $base .= $parts['path'] ?? '/';
    $safeQuery = [];
    foreach (explode('&', (string)($parts['query'] ?? '')) as $pair) {
        if ($pair === '') continue;
        $key = rawurldecode(str_replace('+', ' ', explode('=', $pair, 2)[0]));
        $normalizedKey = strtolower((string)preg_replace('/[^a-z0-9]/i', '', $key));
        $sensitive = in_array($normalizedKey, ['key', 'keyid', 'clientkey', 'privatekey', 'awsaccesskeyid', 'auth', 'authorization', 'authz'], true)
            || preg_match('/(?:apikey|accesskey|token|signature|secret|password|passwd|session|credential|jwt)/', $normalizedKey)
            || (str_starts_with($normalizedKey, 'oauth') && str_ends_with($normalizedKey, 'key'));
        if ($sensitive) continue;
        $safeQuery[] = $pair;
    }
    return $base . ($safeQuery ? '?' . implode('&', $safeQuery) : '');
}

/** DNS is checked and pinned on every hop. No proxy, insecure TLS or stream fallback. */
function roham_publisher_http(string $url, ?array $payload = null, array $headers = [], int $maxBytes = 2097152): array {
    if (!function_exists('curl_init')) throw new RuntimeException('افزونه cURL روی سرور فعال نیست.');
    for ($hop = 0; $hop <= 3; $hop++) {
        $parts = roham_publisher_url_parts($url, $payload !== null);
        $host = strtolower($parts['host']);
        $ips = filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) ? [$host] : (gethostbynamel($host) ?: []);
        if (!$ips) throw new RuntimeException('آدرس سرور قابل شناسایی نیست.');
        foreach ($ips as $ip) {
            if (!roham_publisher_public_ip($ip)) throw new InvalidArgumentException('مقصد لینک باید خارج از شبکه خصوصی باشد.');
        }
        $port = $parts['port'] ?? ($parts['scheme'] === 'https' ? 443 : 80);
        $body = ''; $location = ''; $tooLarge = false;
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_PROXY => '', CURLOPT_RESOLVE => ["{$host}:{$port}:{$ips[0]}"],
            CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4, CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => $payload !== null ? 180 : 20,
            CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_ENCODING => '', CURLOPT_USERAGENT => 'RohamEditorialAssistant/1.0',
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_WRITEFUNCTION => static function ($ch, string $chunk) use (&$body, &$tooLarge, $maxBytes): int {
                if (strlen($body) + strlen($chunk) > $maxBytes) { $tooLarge = true; return 0; }
                $body .= $chunk; return strlen($chunk);
            },
            CURLOPT_HEADERFUNCTION => static function ($ch, string $line) use (&$location): int {
                if (stripos($line, 'Location:') === 0) {
                    $candidate = trim(substr($line, 9));
                    $location = strlen($candidate) <= 4096 ? $candidate : '';
                }
                return strlen($line);
            },
        ]);
        if ($payload !== null) {
            curl_setopt($curl, CURLOPT_POST, true);
            curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        }
        $ok = curl_exec($curl);
        $status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
        $contentType = (string)curl_getinfo($curl, CURLINFO_CONTENT_TYPE);
        curl_close($curl);
        if ($tooLarge) throw new RuntimeException('پاسخ منبع بیش از حد بزرگ است؛ متن کوتاه‌تر را وارد کنید.');
        if ($ok === false) throw new RuntimeException('ارتباط امن با سرویس برقرار نشد یا زمان درخواست تمام شد.');
        if ($status >= 300 && $status < 400 && $location !== '' && $payload === null && $hop < 3) {
            $url = roham_publisher_redirect($url, $location); continue;
        }
        if ($status < 200 || $status >= 300) {
            if ($payload !== null) {
                $message = match ($status) {
                    400, 422 => 'سرویس مدل درخواست را نپذیرفت؛ شناسه مدل، تنظیمات مدل و سازگاری آدرس API را بررسی کنید.',
                    401, 403 => 'سرویس مدل کلید API را نپذیرفت یا این کلید دسترسی لازم را ندارد.',
                    404 => 'مدل یا مسیر API پیدا نشد؛ شناسه مدل و آدرس پایه را بررسی کنید.',
                    429 => 'سهمیه یا محدودیت درخواست سرویس مدل پر شده است؛ بعداً دوباره تلاش کنید.',
                    default => $status >= 500 ? 'سرویس مدل موقتاً در دسترس نیست؛ بعداً دوباره تلاش کنید.' : "سرویس مدل پاسخ موفق نداد (HTTP {$status}). تنظیمات را بررسی کنید.",
                };
            } else {
                $message = match ($status) {
                    401, 403 => 'سایت منبع دسترسی خودکار را نمی‌پذیرد؛ متن مقاله را به‌صورت Markdown وارد کنید.',
                    404 => 'صفحهٔ منبع پیدا نشد؛ لینک را بررسی کنید.',
                    429 => 'سایت منبع درخواست‌های پیاپی را محدود کرده است؛ بعداً دوباره تلاش کنید.',
                    default => "دریافت منبع موفق نبود (HTTP {$status}). لینک یا دسترسی سایت را بررسی کنید.",
                };
            }
            throw new RuntimeException($message);
        }
        return ['body' => $body, 'url' => $url, 'contentType' => $contentType];
    }
    throw new RuntimeException('تعداد تغییر مسیرهای منبع بیش از حد است.');
}

function roham_publisher_markdown_url(string $url): string {
    return str_replace([' ', '(', ')'], ['%20', '%28', '%29'], $url);
}

function roham_publisher_resolve_url(string $baseUrl, string $reference): string {
    $reference = trim(html_entity_decode($reference, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    if ($reference === '' || str_starts_with($reference, '#') || preg_match('~^(?:data|javascript|mailto|blob):~i', $reference)) return '';
    if (preg_match('~^https?://~i', $reference)) return roham_publisher_markdown_url($reference);
    if ($baseUrl === '') return '';
    $base = parse_url($baseUrl);
    if (!$base || empty($base['scheme']) || empty($base['host'])) return '';
    $origin = strtolower($base['scheme']) . '://' . $base['host'] . (isset($base['port']) ? ':' . $base['port'] : '');
    if (str_starts_with($reference, '//')) return roham_publisher_markdown_url(strtolower($base['scheme']) . ':' . $reference);
    if (str_starts_with($reference, '?')) return roham_publisher_markdown_url($origin . ($base['path'] ?? '/') . $reference);
    $path = str_starts_with($reference, '/') ? $reference : preg_replace('~/[^/]*$~', '/', $base['path'] ?? '/') . $reference;
    $fragmentAt = strpos($path, '#');
    $queryAt = strpos($path, '?');
    $suffixAt = min(array_filter([$fragmentAt, $queryAt], static fn($value) => $value !== false) ?: [strlen($path)]);
    $pathname = substr($path, 0, $suffixAt); $suffix = substr($path, $suffixAt);
    $segments = [];
    foreach (explode('/', $pathname) as $segment) {
        if ($segment === '..') array_pop($segments);
        elseif ($segment !== '.') $segments[] = $segment;
    }
    return roham_publisher_markdown_url($origin . implode('/', $segments) . $suffix);
}

function roham_publisher_srcset_url(string $srcset, string $baseUrl): string {
    $selected = ''; $selectedWidth = -1;
    if (!preg_match_all('~(https?://[^\s,]+|/[^\s,]+|\./[^\s,]+|\.\./[^\s,]+)(?:\s+(\d+(?:\.\d+)?)(w|x))?~i', $srcset, $matches, PREG_SET_ORDER)) return '';
    foreach ($matches as $candidate) {
        $width = isset($candidate[2]) ? (float)$candidate[2] * (strtolower($candidate[3] ?? '') === 'x' ? 1000 : 1) : 0;
        if ($width >= $selectedWidth) { $selected = $candidate[1]; $selectedWidth = $width; }
    }
    return $selected !== '' ? roham_publisher_resolve_url($baseUrl, $selected) : '';
}

/** Extract article content, metadata and its embedded images without calling an AI model. */
function roham_publisher_extract_document(string $html, string $baseUrl): array {
    if (!class_exists('DOMDocument')) throw new RuntimeException('افزونه DOM روی سرور فعال نیست؛ متن Markdown را وارد کنید.');
    $doc = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    libxml_clear_errors(); libxml_use_internal_errors($previous);
    $xpath = new DOMXPath($doc);
    $meta = static function (string $selector) use ($xpath): string {
        $node = $xpath->query($selector)->item(0);
        return $node instanceof DOMElement ? trim($node->getAttribute('content')) : '';
    };
    $contentClasses = 'translate(@class,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")';
    $contentQuery = '//*[contains(' . $contentClasses . ',"article-body") or contains(' . $contentClasses . ',"article-content") or contains(' . $contentClasses . ',"entry-content") or contains(' . $contentClasses . ',"post-content") or contains(' . $contentClasses . ',"post-body") or contains(' . $contentClasses . ',"blog-post-content")]';
    $root = $xpath->query('//*[@itemprop="articleBody"]')->item(0)
        ?? $xpath->query($contentQuery)->item(0)
        ?? $xpath->query('//article')->item(0)
        ?? $xpath->query('//main')->item(0)
        ?? $xpath->query('//*[@role="main"]')->item(0)
        ?? $doc->getElementsByTagName('body')->item(0);
    $h1 = $xpath->query('//h1')->item(0);
    $title = $meta('//meta[translate(@property,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="og:title"]')
        ?: $meta('//meta[translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="twitter:title"]')
        ?: ($h1 ? trim($h1->textContent) : '')
        ?: trim($doc->getElementsByTagName('title')->item(0)?->textContent ?? '');
    $description = $meta('//meta[translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="description"]')
        ?: $meta('//meta[translate(@property,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="og:description"]')
        ?: $meta('//meta[translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="twitter:description"]');

    $chromeQuery = '//script|//style|//nav|//footer|//aside|//form|//noscript|//svg|//iframe|//object|//embed|//canvas|//button|//input|//select|//textarea|//header[not(ancestor::article)]'
        . '|//*[contains(' . $contentClasses . ',"breadcrumb") or contains(' . $contentClasses . ',"social-share") or contains(' . $contentClasses . ',"share-buttons") or contains(' . $contentClasses . ',"share-links") or contains(' . $contentClasses . ',"post-author") or contains(' . $contentClasses . ',"author-bio") or contains(' . $contentClasses . ',"related-post") or contains(' . $contentClasses . ',"newsletter") or contains(' . $contentClasses . ',"subscribe") or contains(' . $contentClasses . ',"promo") or contains(' . $contentClasses . ',"call-to-action") or contains(' . $contentClasses . ',"cta")]';
    foreach ($xpath->query($chromeQuery) as $node) $node->parentNode?->removeChild($node);
    $root = $xpath->query('//*[@itemprop="articleBody"]')->item(0)
        ?? $xpath->query($contentQuery)->item(0)
        ?? $xpath->query('//article')->item(0)
        ?? $xpath->query('//main')->item(0)
        ?? $xpath->query('//*[@role="main"]')->item(0)
        ?? $doc->getElementsByTagName('body')->item(0);
    $images = [];
    if ($root) {
        foreach ((new DOMXPath($root->ownerDocument))->query('.//img', $root) as $img) {
            if (!$img instanceof DOMElement) continue;
            $src = '';
            $parent = $img->parentNode;
            if ($parent instanceof DOMElement && strtolower($parent->tagName) === 'picture') {
                foreach ($parent->getElementsByTagName('source') as $source) {
                    if ($source instanceof DOMElement && $source->hasAttribute('srcset')) {
                        $src = roham_publisher_srcset_url($source->getAttribute('srcset'), $baseUrl);
                        if ($src !== '') break;
                    }
                }
            }
            if ($src === '') $src = roham_publisher_srcset_url($img->getAttribute('srcset'), $baseUrl);
            foreach (['data-src', 'data-lazy-src', 'data-original', 'data-original-src', 'src'] as $attribute) {
                if ($src !== '') break;
                $src = roham_publisher_resolve_url($baseUrl, $img->getAttribute($attribute));
            }
            if ($src === '') $src = 'data:image/unavailable';
            $images[] = ['url' => $src, 'alt' => trim($img->getAttribute('alt'))];
        }
    }
    $imageByNode = new SplObjectStorage();
    if ($root) {
        $imgIndex = 0;
        foreach ((new DOMXPath($root->ownerDocument))->query('.//img', $root) as $img) {
            if (isset($images[$imgIndex])) $imageByNode[$img] = $images[$imgIndex++];
        }
    }
    $walk = static function ($node) use (&$walk, $imageByNode, $baseUrl): string {
        if ($node instanceof DOMText) return preg_replace('/\s+/u', ' ', $node->textContent) ?? $node->textContent;
        if (!$node instanceof DOMNode) return '';
        $tag = strtolower($node->nodeName);
        if ($tag === 'pre') {
            $code = $node->getElementsByTagName('code')->item(0);
            $language = '';
            if ($code instanceof DOMElement && preg_match('/(?:language-|lang-)([a-z0-9_+#.-]+)/i', $code->getAttribute('class'), $match)) $language = $match[1];
            return "\n\n```{$language}\n" . rtrim($node->textContent) . "\n```\n\n";
        }
        if ($tag === 'img') {
            if (!$imageByNode->contains($node)) return '';
            $image = $imageByNode[$node];
            $alt = str_replace(['[', ']'], ['\\[', '\\]'], $image['alt']);
            return '![' . $alt . '](' . $image['url'] . ')';
        }
        if ($tag === 'br') return "\n";
        if ($tag === 'hr') return "\n\n---\n\n";
        if ($tag === 'a') {
            $text = ''; foreach ($node->childNodes as $child) $text .= $walk($child);
            $text = trim($text);
            $href = roham_publisher_resolve_url($baseUrl, $node->getAttribute('href'));
            if ($text !== '' && $href !== '') return '[' . $text . '](' . $href . ')';
            return $text;
        }
        if ($tag === 'table') {
            $rows = [];
            foreach ($node->getElementsByTagName('tr') as $row) {
                $cells = []; $hasHeader = false;
                foreach ($row->childNodes as $cell) {
                    if (!$cell instanceof DOMElement || !in_array(strtolower($cell->tagName), ['td', 'th'], true)) continue;
                    $hasHeader = $hasHeader || strtolower($cell->tagName) === 'th';
                    $cellText = ''; foreach ($cell->childNodes as $child) $cellText .= $walk($child);
                    $normalizedCell = preg_replace('/\s+/u', ' ', trim($cellText)) ?? trim($cellText);
                    $cells[] = str_replace('|', '\\|', $normalizedCell);
                }
                if ($cells) $rows[] = ['cells' => $cells, 'header' => $hasHeader];
            }
            if (!$rows) return '';
            if (!$rows[0]['header']) return "\n\n" . implode("\n", array_map(static fn($row) => '- ' . implode(' · ', $row['cells']), $rows)) . "\n\n";
            $columns = max(array_map(static fn($row) => count($row['cells']), $rows)); $lines = [];
            foreach ($rows as $index => $row) {
                $lines[] = '| ' . implode(' | ', array_pad($row['cells'], $columns, '')) . ' |';
                if ($index === 0) $lines[] = '| ' . implode(' | ', array_fill(0, $columns, '---')) . ' |';
            }
            return "\n\n" . implode("\n", $lines) . "\n\n";
        }
        if ($tag === 'ul' || $tag === 'ol') {
            $items = []; $number = max(1, (int)($node instanceof DOMElement ? ($node->getAttribute('start') ?: 1) : 1));
            foreach ($node->childNodes as $child) {
                if (!$child instanceof DOMElement || strtolower($child->tagName) !== 'li') continue;
                $text = '';
                foreach ($child->childNodes as $grandchild) {
                    if ($grandchild instanceof DOMElement && in_array(strtolower($grandchild->tagName), ['ul', 'ol'], true)) {
                        $nested = trim($walk($grandchild));
                        if ($nested !== '') $text .= "\n" . preg_replace('/^/m', '  ', $nested);
                    } else $text .= $walk($grandchild);
                }
                $prefix = $tag === 'ol' ? ($number++ . '. ') : '- ';
                $items[] = $prefix . trim($text);
            }
            return $items ? "\n\n" . implode("\n", $items) . "\n\n" : '';
        }
        $text = ''; foreach ($node->childNodes as $child) $text .= $walk($child);
        if (preg_match('/^h([1-6])$/', $tag, $m)) return "\n\n" . str_repeat('#', (int)$m[1]) . ' ' . trim($text) . "\n\n";
        if ($tag === 'code') return '`' . trim($text) . '`';
        if ($tag === 'strong' || $tag === 'b') return '**' . trim($text) . '**';
        if ($tag === 'em' || $tag === 'i') return '*' . trim($text) . '*';
        if (in_array($tag, ['del', 's', 'strike'], true)) return '~~' . trim($text) . '~~';
        if ($tag === 'blockquote') return "\n\n" . preg_replace('/^/m', '> ', trim($text)) . "\n\n";
        if ($tag === 'li') return trim($text);
        return in_array($tag, ['p', 'div', 'section', 'tr'], true) ? "\n\n" . trim($text) . "\n\n" : $text;
    };
    $markdown = trim(preg_replace('/\n{3,}/', "\n\n", $root ? $walk($root) : '') ?? '');
    return ['title' => trim(preg_replace('/\s+/u', ' ', $title) ?? $title), 'description' => trim(preg_replace('/\s+/u', ' ', $description) ?? $description), 'markdown' => $markdown, 'images' => $images];
}

function roham_publisher_extract(string $html): string {
    return roham_publisher_extract_document($html, '')['markdown'];
}

/** Normalize common Markdown image destinations and collect unique downloadable assets. */
function roham_publisher_markdown_images(string $markdown, string $baseUrl = ''): array {
    $assets = []; $seen = [];
    $remember = static function (string $raw, string $alt) use (&$assets, &$seen, $baseUrl): array {
        $url = roham_publisher_resolve_url($baseUrl, $raw);
        $key = $url !== '' ? $url : $raw;
        if (!isset($seen[$key])) {
            $seen[$key] = count($assets);
            $assets[] = ['url' => $url, 'originalUrl' => $key, 'alt' => trim($alt), 'downloadable' => $url !== ''];
        }
        return [$url, $raw];
    };
    $pattern = '/!\[([^\]]*)\]\(\s*(<[^>]+>|(?:\\\\.|[^)\s])+)(?:\s+(?:"[^"]*"|\'[^\']*\'))?\s*\)/u';
    $rewritten = preg_replace_callback($pattern, static function (array $match) use ($remember): string {
        $raw = trim($match[2], "<> \t\n\r\0\x0B"); [$url, $fallback] = $remember($raw, $match[1]);
        return '![' . $match[1] . '](' . ($url !== '' ? $url : $fallback) . ')';
    }, $markdown) ?? $markdown;

    // Normalize reference-style images/links so models cannot accidentally break their destinations.
    $definitions = []; $usedDefinitions = [];
    if (preg_match_all('/^\s*\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/mu', $rewritten, $matches, PREG_SET_ORDER)) {
        foreach ($matches as $match) $definitions[mb_strtolower(trim($match[1]), 'UTF-8')] = trim($match[2] !== '' ? $match[2] : $match[3], '<>');
    }
    $rewritten = preg_replace_callback('/!\[([^\]]*)\]\[([^\]]*)\]/u', static function ($match) use ($definitions, $remember, &$usedDefinitions): string {
        $label = trim($match[2] !== '' ? $match[2] : $match[1]); $raw = $definitions[mb_strtolower($label, 'UTF-8')] ?? '';
        if ($raw === '') return $match[0];
        $usedDefinitions[mb_strtolower($label, 'UTF-8')] = true;
        [$url, $fallback] = $remember($raw, $match[1]);
        return '![' . $match[1] . '](' . ($url !== '' ? $url : $fallback) . ')';
    }, $rewritten) ?? $rewritten;
    $rewritten = preg_replace_callback('/!\[([^\]]+)\](?!\()/u', static function ($match) use ($definitions, $remember, &$usedDefinitions): string {
        $key = mb_strtolower(trim($match[1]), 'UTF-8'); $raw = $definitions[$key] ?? '';
        if ($raw === '') return $match[0];
        $usedDefinitions[$key] = true; [$url, $fallback] = $remember($raw, $match[1]);
        return '![' . $match[1] . '](' . ($url !== '' ? $url : $fallback) . ')';
    }, $rewritten) ?? $rewritten;
    $rewritten = preg_replace_callback('/(?<!!)\[([^\]]+)\]\[([^\]]*)\]/u', static function ($match) use ($definitions, &$usedDefinitions, $baseUrl): string {
        $label = trim($match[2] !== '' ? $match[2] : $match[1]); $key = mb_strtolower($label, 'UTF-8'); $raw = $definitions[$key] ?? '';
        if ($raw === '') return $match[0];
        $usedDefinitions[$key] = true; $url = roham_publisher_resolve_url($baseUrl, $raw);
        return '[' . $match[1] . '](' . ($url !== '' ? $url : $raw) . ')';
    }, $rewritten) ?? $rewritten;
    if ($usedDefinitions) {
        $rewritten = preg_replace_callback('/^\s*\[([^\]]+)\]:\s*(?:<[^>]+>|\S+).*$/mu', static function ($match) use ($usedDefinitions): string {
            return isset($usedDefinitions[mb_strtolower(trim($match[1]), 'UTF-8')]) ? '' : $match[0];
        }, $rewritten) ?? $rewritten;
    }

    $rewritten = preg_replace_callback('~<img\b([^>]*)/?>~i', static function ($match) use ($remember): string {
        $attributes = $match[1]; $alt = '';
        if (preg_match('/\balt\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))/i', $attributes, $altMatch)) $alt = $altMatch[1] !== '' ? $altMatch[1] : ($altMatch[2] !== '' ? $altMatch[2] : ($altMatch[3] ?? ''));
        if (preg_match('/\b(?:data-src|src)\s*=\s*(?:"([^"]+)"|\'([^\']+)\'|([^\s>]+))/i', $attributes, $srcMatch)) {
            $raw = $srcMatch[1] !== '' ? $srcMatch[1] : ($srcMatch[2] !== '' ? $srcMatch[2] : ($srcMatch[3] ?? ''));
            [$url, $fallback] = $remember($raw, $alt);
            return '![' . str_replace(['[', ']'], ['\\[', '\\]'], $alt) . '](' . ($url !== '' ? $url : $fallback) . ')';
        }
        return $match[0];
    }, $rewritten) ?? $rewritten;
    return ['markdown' => $rewritten, 'assets' => $assets];
}

/** Split only at Markdown block boundaries; fenced code blocks are kept intact and never sent to a model. */
function roham_publisher_split_markdown(string $markdown, int $maxChars = 40000): array {
    $lines = preg_split('/\R/u', trim($markdown)) ?: []; $blocks = []; $current = []; $insideFence = false; $fence = ''; $fenceLength = 0;
    foreach ($lines as $line) {
        if (!$insideFence && preg_match('/^\s*(`{3,}|~{3,})/', $line, $match)) {
            if ($current) $blocks[] = trim(implode("\n", $current));
            $current = [$line]; $insideFence = true; $fence = $match[1][0]; $fenceLength = strlen($match[1]);
            continue;
        }
        if ($insideFence) {
            $current[] = $line;
            $closingPattern = '/^\s*' . preg_quote($fence, '/') . '{' . $fenceLength . ',}\s*$/';
            if (preg_match($closingPattern, $line)) {
                $blocks[] = trim(implode("\n", $current)); $current = []; $insideFence = false; $fence = ''; $fenceLength = 0;
            }
            continue;
        }
        if (trim($line) === '') {
            if ($current) { $blocks[] = trim(implode("\n", $current)); $current = []; }
            continue;
        }
        $current[] = $line;
    }
    if ($current) $blocks[] = trim(implode("\n", $current));
    $parts = []; $buffer = '';
    foreach ($blocks as $block) {
        if ($block === '') continue;
        $isCode = (bool)preg_match('/^\s*(`{3,}|~{3,})/', $block);
        if ($isCode) {
            if ($buffer !== '') { $parts[] = ['text' => $buffer, 'translate' => true]; $buffer = ''; }
            $parts[] = ['text' => $block, 'translate' => false]; continue;
        }
        if (mb_strlen($block, 'UTF-8') > $maxChars) {
            if ($buffer !== '') { $parts[] = ['text' => $buffer, 'translate' => true]; $buffer = ''; }
            while (mb_strlen($block, 'UTF-8') > $maxChars) {
                $cut = mb_strcut($block, 0, $maxChars, 'UTF-8');
                $space = mb_strrpos($cut, ' ', 0, 'UTF-8');
                if ($space !== false && $space > (int)($maxChars * 0.6)) $cut = mb_substr($cut, 0, $space, 'UTF-8');
                $parts[] = ['text' => trim($cut), 'translate' => true];
                $block = trim(mb_substr($block, mb_strlen($cut, 'UTF-8'), null, 'UTF-8'));
            }
        }
        if ($buffer !== '' && mb_strlen($buffer . "\n\n" . $block, 'UTF-8') > $maxChars) { $parts[] = ['text' => $buffer, 'translate' => true]; $buffer = ''; }
        $buffer = $buffer === '' ? $block : $buffer . "\n\n" . $block;
    }
    if ($buffer !== '') $parts[] = ['text' => $buffer, 'translate' => true];
    if (!$parts) throw new InvalidArgumentException('متن منبع بعد از استخراج خالی است.');
    foreach ($parts as $index => &$part) $part['index'] = $index;
    unset($part);
    return $parts;
}

function roham_publisher_store_image(string $url): array {
    $response = roham_publisher_http($url, null, ['Accept: image/avif,image/webp,image/apng,image/svg+xml,image/*;q=0.8'], 5 * 1024 * 1024);
    $declared = strtolower(trim(explode(';', $response['contentType'])[0]));
    $bytes = $response['body']; $mime = ''; $extension = '';
    if ($declared === 'image/svg+xml' || str_starts_with(ltrim($bytes), '<?xml') || preg_match('/^\s*<svg\b/i', $bytes)) {
        if (!class_exists('DOMDocument')) throw new RuntimeException('برای ذخیره امن تصویر SVG، افزونه DOM روی سرور لازم است.');
        $svg = new DOMDocument(); $previous = libxml_use_internal_errors(true);
        $loaded = $svg->loadXML($bytes, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors(); libxml_use_internal_errors($previous);
        $root = $loaded ? $svg->documentElement : null;
        if (!$root || strtolower($root->localName) !== 'svg') throw new RuntimeException('فایل SVG منبع معتبر نیست.');
        $svgXPath = new DOMXPath($svg);
        foreach ($svgXPath->query('//*[local-name()="script" or local-name()="foreignObject" or local-name()="iframe" or local-name()="object" or local-name()="embed" or local-name()="style"]') as $node) $node->parentNode?->removeChild($node);
        foreach ($svgXPath->query('//*') as $element) {
            if (!$element instanceof DOMElement) continue;
            for ($i = $element->attributes->length - 1; $i >= 0; $i--) {
                $attribute = $element->attributes->item($i); if (!$attribute) continue;
                $name = strtolower($attribute->nodeName); $value = trim($attribute->nodeValue ?? '');
                if (str_starts_with($name, 'on') || $name === 'style' || (($name === 'href' || str_ends_with($name, ':href')) && $value !== '' && !str_starts_with($value, '#'))) $element->removeAttributeNode($attribute);
            }
        }
        $bytes = $svg->saveXML($root) ?: '';
        if ($bytes === '') throw new RuntimeException('پاک‌سازی امن SVG انجام نشد.');
        $mime = 'image/svg+xml'; $extension = 'svg';
    } else {
        $info = function_exists('getimagesizefromstring') ? @getimagesizefromstring($bytes) : false;
        $mime = is_array($info) ? strtolower((string)($info['mime'] ?? '')) : '';
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp', 'image/avif' => 'avif'];
        if (!isset($extensions[$mime])) throw new RuntimeException('محتوا تصویر معتبر و پشتیبانی‌شده نیست؛ فایل‌های اجرایی ذخیره نمی‌شوند.');
        $extension = $extensions[$mime];
    }
    $directory = dirname(__DIR__) . '/uploads/publisher';
    if (!is_dir($directory) && !@mkdir($directory, 0755, true) && !is_dir($directory)) throw new RuntimeException('ساخت پوشه رسانه روی سرور ممکن نشد.');
    $guard = $directory . '/.htaccess';
    if (!is_file($guard)) @file_put_contents($guard, "Options -Indexes\n<FilesMatch \"\\.(php[0-9]?|phtml|phar|cgi|pl|py|sh|html?)$\">\n  Require all denied\n</FilesMatch>\n<IfModule mod_headers.c>\n  Header set X-Content-Type-Options nosniff\n</IfModule>\n");
    $hash = hash('sha256', $bytes); $filename = $hash . '.' . $extension; $path = $directory . '/' . $filename;
    if (!is_file($path)) {
        $temporary = tempnam($directory, '.publisher-');
        if ($temporary === false || file_put_contents($temporary, $bytes, LOCK_EX) !== strlen($bytes)) { if ($temporary) @unlink($temporary); throw new RuntimeException('نوشتن فایل رسانه روی سرور انجام نشد.'); }
        @chmod($temporary, 0644);
        if (!@rename($temporary, $path)) { @unlink($temporary); if (!is_file($path)) throw new RuntimeException('ثبت فایل رسانه روی سرور انجام نشد.'); }
    }
    return ['localPath' => '/uploads/publisher/' . $filename, 'mimeType' => $mime, 'sizeBytes' => strlen($bytes), 'sha256' => $hash, 'finalUrl' => roham_publisher_safe_source_url($response['url'])];
}

function roham_publisher_metadata_context(string $markdown): string {
    // Keep metadata generation grounded in the article without sending the whole body again.
    $markdown = preg_replace('/```[\\s\\S]*?```|~~~[\\s\\S]*?~~~/u', "\n", $markdown) ?? $markdown;
    preg_match_all('/^\\s{0,3}#{1,6}\\s+(.+)$/mu', $markdown, $headingMatches);
    $headings = array_values(array_unique(array_map('trim', $headingMatches[1] ?? [])));
    $headingContext = mb_substr(implode("\n", $headings), 0, 1800, 'UTF-8');

    $plain = preg_replace('/!\\[([^\\]]*)\\]\\([^)]*\\)/u', '$1', $markdown) ?? $markdown;
    $plain = preg_replace('/\\[([^\\]]+)\\]\\([^)]*\\)/u', '$1', $plain) ?? $plain;
    $plain = preg_replace('/https?:\\/\\/\\S+/u', ' ', $plain) ?? $plain;
    $plain = preg_replace('/^\\s{0,3}#{1,6}\\s+/mu', '', $plain) ?? $plain;
    $plain = preg_replace('/^\\s*(?:[-*+]\\s+|\\d+[.)]\\s+|>\\s?)/mu', '', $plain) ?? $plain;
    $plain = trim(preg_replace('/[*_~`]/u', '', $plain) ?? $plain);
    $paragraphs = array_values(array_filter(array_map('trim', preg_split('/\\R{2,}/u', $plain) ?: []), static fn($p) => mb_strlen($p, 'UTF-8') >= 35));

    $samples = [];
    $count = count($paragraphs);
    $sampleCount = min(10, $count);
    for ($i = 0; $i < $sampleCount; $i++) {
        $index = $sampleCount === 1 ? 0 : (int)round($i * ($count - 1) / ($sampleCount - 1));
        if (isset($paragraphs[$index])) $samples[] = mb_substr($paragraphs[$index], 0, 520, 'UTF-8');
    }
    $paragraphContext = implode("\n\n", array_values(array_unique($samples)));
    return mb_substr(trim("سرفصل‌ها:\n" . $headingContext . "\n\nگزیده‌های متن:\n" . $paragraphContext), 0, 7200, 'UTF-8');
}

function roham_publisher_draft(array $output, string $type, string $categoryId, string $sourceUrl): array {
    $content = [];
    foreach (['title' => 220, 'subtitle' => 320, 'summary' => 800, 'bodyMarkdown' => 100000] as $field => $limit) {
        if ($field === 'subtitle' && (!isset($output[$field]) || !is_string($output[$field]) || trim($output[$field]) === '')) continue;
        if (!isset($output[$field]) || !is_string($output[$field]) || trim($output[$field]) === '') {
            throw new UnexpectedValueException('پاسخ مدل ناقص است؛ عنوان، خلاصه و متن Markdown باید موجود باشند.');
        }
        $value = trim($output[$field]);
        if (mb_strlen($value, 'UTF-8') > $limit) throw new UnexpectedValueException('پاسخ مدل از محدودیت طول محتوا عبور کرده است.');
        $content[$field] = $value;
    }
    $content['categoryId'] = $categoryId;
    // A fresh draft must never overwrite an existing article with the same generated headline.
    $content['slug'] = $type . '-' . bin2hex(random_bytes(8));
    $content['status'] = 'draft';
    $rawTags = is_array($output['tags'] ?? null) ? $output['tags'] : [];
    $tags = array_map('trim', array_filter($rawTags, static fn($tag) => is_string($tag)));
    $content['tags'] = array_slice(array_values(array_unique(array_filter($tags, static fn($tag) => is_string($tag) && $tag !== '' && mb_strlen($tag, 'UTF-8') <= 60))), 0, 8);
    $rawPoints = is_array($output['tldr'] ?? null) ? $output['tldr'] : [];
    $points = array_map('trim', array_filter($rawPoints, static fn($point) => is_string($point)));
    $content['tldr'] = array_slice(array_values(array_unique(array_filter($points, static fn($point) => $point !== '' && mb_strlen($point, 'UTF-8') <= 320))), 0, 6);
    if ($sourceUrl !== '') {
        $source = ['name' => (string)parse_url($sourceUrl, PHP_URL_HOST), 'url' => $sourceUrl];
        $content['references'] = [['title' => $source['name'], 'url' => $sourceUrl]];
        if ($type === 'news') $content['source'] = $source;
    }
    // Never accept model-generated IDs, publication flags, CVEs/IoCs as structured facts, or server fields.
    return ['action' => 'upsert_content', 'type' => $type, 'content' => $content];
}
