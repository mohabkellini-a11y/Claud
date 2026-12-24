<?php
/** Proposal request from a buyer's own software. POST JSON. Described in /openapi.json. Same fields as the web form. */
declare(strict_types=1);
require __DIR__ . '/agent.php';

$in = evs_agent_input('agent-proposal');
$errors = [];
$c = evs_agent_contact($in, $errors);
$phone = evs_line($in['phone'] ?? '', 40);
$need = evs_line($in['need'] ?? '', 40);
$details = evs_text($in['project_details'] ?? '', 5000);
if (!in_array($need, ['Review and seal', 'Design', 'Code and analysis', 'Not sure'], true)) $errors['need'] = 'Use one of: Review and seal, Design, Code and analysis, Not sure.';
if ($details === '') $errors['project_details'] = 'Describe the project: occupancy type, scope, Florida location and timeline.';
evs_agent_field_errors($errors);

$body = "New proposal request, sent by a buyer's software through the API.\nThe sender says the buyer approved it. No confirmation email was sent to the client.\n\n"
    . "Name: {$c['name']}\nCompany: {$c['company']}\nEmail: {$c['email']}\nPhone: " . ($phone ?: 'not given') . "\nNeeds: $need\n\nProject details:\n$details\n";
if (!evs_send_mail(evs_config()['mail_to'], "New proposal request (agent API): $need, {$c['company']}", $body, $c['email'])) {
    evs_fail(502, 'mail', 'We could not send the request. Please call 386-837-4057 or email info@eversafe-fire.com.');
}
evs_json(['ok' => true, 'message' => 'Request received. We reply by email with a fixed-fee proposal, usually within one business day.']);
