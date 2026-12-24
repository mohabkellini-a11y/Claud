<?php
/**
 * Shared code for the two endpoints that a buyer's own software or AI assistant can call:
 * quote.php and proposal.php. They are described in /openapi.json.
 *
 * These endpoints have no same-origin check, because the caller is not a page on this site.
 * To keep them safe they only ever email EverSafe. They never email the address in the request,
 * so nobody can use them to send mail to other people. They have their own rate limits.
 */
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) { http_response_code(404); exit; }
require __DIR__ . '/lib.php';

const EVS_AGENT_BODY_MAX = 32768;

/** Checks method, limits and body. Returns the JSON object. */
function evs_agent_input(string $bucket): array {
    evs_require_post();
    evs_rate_limit($bucket, 20, 3600);
    evs_rate_limit($bucket . '-all', 200, 86400, 'all');
    if (stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) evs_fail(415, 'content_type', 'Send the request as application/json.');
    $raw = (string)file_get_contents('php://input', false, null, 0, EVS_AGENT_BODY_MAX + 1);
    if (strlen($raw) > EVS_AGENT_BODY_MAX) evs_fail(413, 'too_large', 'The request is too large.');
    $in = json_decode($raw, true);
    if (!is_array($in)) evs_fail(400, 'json', 'The body is not valid JSON.');
    return $in;
}

/** Name, company and email, with errors added to $errors. */
function evs_agent_contact(array $in, array &$errors): array {
    $c = ['name' => evs_line($in['name'] ?? '', 120), 'company' => evs_line($in['company'] ?? '', 160), 'email' => evs_line($in['email'] ?? '', 200)];
    if ($c['name'] === '') $errors['name'] = 'Give the name of the contact person.';
    if ($c['company'] === '') $errors['company'] = 'Give the company name.';
    if (!filter_var($c['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Give a valid email address.';
    if (($in['buyer_approved'] ?? null) !== true) $errors['buyer_approved'] = 'Must be true. The buyer must approve sending these details to EverSafe.';
    return $c;
}

function evs_agent_field_errors(array $errors): void {
    if ($errors) evs_json(['ok' => false, 'error' => 'fields', 'message' => 'Some fields are missing or not valid.', 'fields' => $errors], 400);
}
