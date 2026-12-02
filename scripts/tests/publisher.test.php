<?php
require_once __DIR__ . '/../../public/api/publisher-service.php';

$checks = 0;
function check(bool $condition, string $message): void {
    global $checks;
    if (!$condition) throw new RuntimeException($message);
    $checks++;
}
foreach (['http://localhost/a', 'http://127.0.0.1/a', 'http://169.254.169.254/latest', 'http://10.0.0.1/', 'http://100.64.0.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'file:///etc/passwd', 'https://user:secret@example.com', 'https://example.com:8443/'] as $url) {
    $blocked = false;
    try { roham_publisher_url_parts($url); } catch (InvalidArgumentException $e) { $blocked = true; }
    check($blocked, "Unsafe URL accepted: {$url}");
}
check(roham_publisher_public_ip('8.8.8.8'), 'Public IP rejected');
check(!roham_publisher_public_ip('192.168.2.1'), 'Private IP accepted');
check(!roham_publisher_public_ip('100.127.255.254'), 'CGNAT accepted');
check(!roham_publisher_public_ip('224.0.0.1'), 'Multicast accepted');
check(!roham_publisher_public_ip('198.18.0.1'), 'Benchmark network accepted');
check(roham_publisher_url_parts('https://example.com/article')['host'] === 'example.com', 'Public URL rejected');
check(roham_publisher_redirect('https://example.com/path/page', '/article') === 'https://example.com/article', 'Root redirect failed');
check(roham_publisher_redirect('https://example.com/path/page', '?id=2') === 'https://example.com/path/page?id=2', 'Query redirect failed');
$redirect = roham_publisher_redirect('https://example.com', '//127.0.0.1/private');
$blocked = false;
try { roham_publisher_url_parts($redirect); } catch (InvalidArgumentException $e) { $blocked = true; }
check($blocked, 'Redirect bypassed URL validation');
$markdown = "## بررسی\n\n```c\nif (a < 2) return 1;\n```";
$draft = roham_publisher_draft(['title' => 'تحلیل', 'summary' => 'خلاصه', 'bodyMarkdown' => $markdown, 'tags' => ['CVE', ['bad']], 'id' => 'fake', 'views' => 9000, 'status' => 'published', 'iocs' => [['value' => 'invented']]], 'news', 'security-alerts', 'https://example.com/article');
check($draft['action'] === 'upsert_content' && $draft['type'] === 'news', 'Wrong storage contract');
check($draft['content']['status'] === 'draft', 'Model can publish');
check(!isset($draft['content']['id'], $draft['content']['views'], $draft['content']['iocs']), 'Model controls server fields');
check($draft['content']['bodyMarkdown'] === $markdown, 'Markdown or code corrupted');
check($draft['content']['source']['url'] === 'https://example.com/article', 'Source provenance lost');
check($draft['content']['tags'] === ['CVE'], 'Invalid tags not filtered');
$another = roham_publisher_draft(['title' => 'تحلیل', 'summary' => 'خلاصه', 'bodyMarkdown' => $markdown], 'news', 'security-alerts', '');
check($another['content']['slug'] !== $draft['content']['slug'], 'Repeated headline can overwrite another article');
$empty = false;
try { roham_publisher_draft(['title' => 'Title', 'summary' => 'Summary', 'sections' => []], 'blog', 'writeups-research', ''); } catch (UnexpectedValueException $e) { $empty = true; }
check($empty, 'Legacy nested or incomplete AI output accepted');
check(roham_publisher_draft(['title' => 'Title', 'summary' => 'Summary', 'bodyMarkdown' => 'Body', 'tags' => 'wrong'], 'blog', 'writeups-research', '')['content']['tags'] === [], 'Malformed tags crash');
$text = roham_publisher_extract('<html><body><header>Remove navigation</header><article><h2>Research</h2><p>Technical &amp; accurate</p><pre><code>if (a &lt; 2) return 1;</code></pre><script>bad()</script></article><footer>Remove footer</footer></body></html>');
check(str_contains($text, '## Research') && str_contains($text, 'Technical & accurate'), 'Article extraction failed');
check(str_contains($text, "```\nif (a < 2) return 1;\n```"), 'Code extraction corrupted operators');
check(!str_contains($text, 'bad()') && !str_contains($text, 'Remove'), 'Page chrome or script leaked into source');
echo "Publisher helper checks passed: {$checks}\n";
