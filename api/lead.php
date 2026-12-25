<?php
/**
 * Copy of a quote, emailed to EverSafe when the price shows (or when a custom quote is needed).
 * POST: kind, quote_id, total, valid_until, name, company, email, project_city, details, website (honeypot).
 * It emails EverSafe only, never the visitor.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';
evs_require_post();
evs_require_same_origin();
evs_rate_limit('lead', 30, 3600);
if (evs_line($_POST['website'] ?? '') !== '') evs_json(['ok' => true]);
$v = [];
foreach (['quote_id' => 40, 'total' => 30, 'valid_until' => 60, 'name' => 120, 'company' => 160, 'email' => 200, 'project_city' => 120] as $k => $max) $v[$k] = evs_line($_POST[$k] ?? '', $max);
$details = evs_text($_POST['details'] ?? '', 4000);
$custom = ($_POST['kind'] ?? '') === 'custom';
if ($v['name'] === '' || $v['company'] === '' || !filter_var($v['email'], FILTER_VALIDATE_EMAIL)) evs_fail(400, 'fields');
$subject = $custom ? "Custom quote needed: {$v['company']}" : "Quote viewed {$v['quote_id']}: {$v['total']}, {$v['company']} (not yet requested)";
$body = ($custom ? "A visitor entered a count over the instant quote limit. The site asked them to send drawings.\n\n" : "A visitor saw this price. They did not request the job yet.\n\n")
    . ($v['quote_id'] !== '' ? "Quote: {$v['quote_id']}\nTotal: {$v['total']}\nValid until: {$v['valid_until']}\n" : '')
    . "Name: {$v['name']}\nCompany: {$v['company']}\nEmail: {$v['email']}\nProject city: {$v['project_city']}\n\n$details\n";
if (!evs_send_mail(evs_config()['mail_to'], $subject, $body, $v['email'])) evs_fail(502, 'mail');
evs_json(['ok' => true]);
