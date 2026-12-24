<?php
/**
 * Instant quote for PE review, sign and seal. POST JSON. Described in /openapi.json.
 * The prices are a copy of CONFIG in /quote.js. If one changes, change both,
 * then run:  node tools/check-quote-api.js
 */
declare(strict_types=1);
require __DIR__ . '/agent.php';

const EVS_PRICES = [
    'min_fee' => 850, 'max_auto' => 2000, 'round_to' => 50, 'valid_days' => 7,
    'fa' => ['label' => 'Fire alarm', 'unit' => 'devices', 'tiers' => [[50, 850], [150, 1150], [300, 1550], [500, 2050], [1000, 2700]], 'over' => 2.12,
             'addons' => ['voice', 'intf'], 'occupancy' => ['std', 'hc', 'hr']],
    'sp' => ['label' => 'Sprinkler', 'unit' => 'heads', 'tiers' => [[100, 850], [300, 1300], [600, 1800], [1000, 2400]], 'over' => 1.49,
             'addons' => ['dry', 'pump', 'stand'], 'occupancy' => ['std', 'hc', 'hr', 'st']],
    'mult' => ['std' => [1.00, 'Standard occupancy'], 'hc' => [1.20, 'Healthcare'], 'hr' => [1.25, 'High-rise / ELSS'], 'st' => [1.30, 'Storage / ESFR / in-rack']],
    'addons' => ['voice' => [250, 'Voice evacuation / mass notification'], 'intf' => [200, 'Smoke control / elevator / HVAC interfaces'],
                 'dry' => [250, 'Dry or preaction system'], 'pump' => [450, 'Fire pump'], 'stand' => [350, 'Standpipe system']],
    'rush' => ['std' => [0, 'Standard: 5 business days'], 'r48' => [0.50, 'Rush: 48 hours'], 'r24' => [1.00, 'Rush: 24 hours']],
];

/** Same rounding as Math.round in the browser. */
function evs_round(float $n): int { return (int)floor($n + 0.5); }

function evs_price(string $service, int $count, string $occ, array $addons, string $speed): array {
    $p = EVS_PRICES; $s = $p[$service]; $base = null;
    foreach ($s['tiers'] as [$max, $fee]) if ($count <= $max) { $base = $fee; break; }
    if ($base === null) { [$max, $fee] = $s['tiers'][count($s['tiers']) - 1]; $base = $fee + ($count - $max) * $s['over']; }
    $lines = []; $sub = 0;
    $add = function (string $label, float $amount) use (&$lines, &$sub) { $a = evs_round($amount); $lines[] = ['label' => $label, 'amount' => $a]; $sub += $a; };
    $add($s['label'] . ' review, sign and seal: ' . number_format($count) . ' ' . $s['unit'], $base);
    [$m, $mLabel] = $p['mult'][$occ];
    if ($m !== 1.00) $add($mLabel, $base * ($m - 1));
    foreach ($addons as $k) $add($p['addons'][$k][1], $p['addons'][$k][0]);
    [$r, $rLabel] = $p['rush'][$speed];
    if ($r > 0) $add($rLabel, $sub * $r);
    $total = max($p['min_fee'], evs_round($sub / $p['round_to']) * $p['round_to']);
    if ($total !== $sub) $lines[] = ['label' => $sub < $p['min_fee'] ? 'Minimum fee adjustment' : 'Rounding', 'amount' => $total - $sub];
    return ['total' => $total, 'lines' => $lines];
}

$in = evs_agent_input('agent-quote');
$errors = [];
$service = is_string($in['service'] ?? null) ? $in['service'] : '';
$count = $in['count'] ?? null;
$occ = $in['occupancy'] ?? 'std'; $speed = $in['speed'] ?? 'std'; $addons = $in['addons'] ?? [];
if (!in_array($service, ['fa', 'sp'], true)) $errors['service'] = 'Use fa for fire alarm or sp for fire sprinkler.';
if (!is_int($count) || $count < 1 || $count > 1000000) $errors['count'] = 'Give the number of devices or sprinkler heads as a whole number, 1 or more.';
$known = EVS_PRICES[$service === 'sp' ? 'sp' : 'fa'];
if (!is_string($occ) || !in_array($occ, $known['occupancy'], true)) $errors['occupancy'] = 'Use one of: ' . implode(', ', $known['occupancy']) . '.';
if (!is_string($speed) || !isset(EVS_PRICES['rush'][$speed])) $errors['speed'] = 'Use std, r48 or r24.';
if (!is_array($addons) || array_filter($addons, fn($a) => !is_string($a) || !in_array($a, $known['addons'], true))) $errors['addons'] = 'Use only: ' . implode(', ', $known['addons']) . '.';
$c = evs_agent_contact($in, $errors);
$city = evs_line($in['project_city'] ?? '', 120);
if ($city === '') $errors['project_city'] = 'Give the Florida city of the project.';
evs_agent_field_errors($errors);

// Fixed order, no repeats: the price and the text do not depend on how the caller sorted the list.
$addons = array_values(array_filter($known['addons'], fn($a) => in_array($a, $addons, true)));
$site = evs_site_url();
$who = "Name: {$c['name']}\nCompany: {$c['company']}\nEmail: {$c['email']}\nProject city: $city, FL\n";
$scope = $known['label'] . ', ' . number_format($count) . ' ' . $known['unit'] . ', ' . EVS_PRICES['mult'][$occ][1] . ', ' . EVS_PRICES['rush'][$speed][1]
    . ($addons ? ', with ' . implode(', ', array_map(fn($a) => EVS_PRICES['addons'][$a][1], $addons)) : '');
$to = evs_config()['mail_to'];

if ($count > EVS_PRICES['max_auto']) {
    $sent = evs_send_mail($to, "Custom quote needed (agent API): {$c['company']}", "Sent by a buyer's software through the quote API.\nOver the instant quote limit.\n\nScope: $scope\n\n$who", $c['email']);
    evs_json(['ok' => true, 'type' => 'custom', 'total' => null, 'currency' => 'USD', 'details_received' => $sent,
        'message' => 'Projects over ' . number_format(EVS_PRICES['max_auto']) . ' ' . $known['unit'] . ' need a look at the drawings first. Email the drawings to info@eversafe-fire.com for a fixed price.',
        'next_step_url' => $site . '/pe-stamping-plan-review.html#contact']);
}

$q = evs_price($service, $count, $occ, $addons, $speed);
$tz = new DateTimeZone('America/New_York'); $now = new DateTimeImmutable('now', $tz);
$chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; $tail = '';
for ($i = 0; $i < 4; $i++) $tail .= $chars[random_int(0, 35)];
$id = 'EVS-Q' . $now->format('ymd') . '-' . $tail;
$valid = $now->modify('+' . EVS_PRICES['valid_days'] . ' days')->format('Y-m-d');
$list = implode("\n", array_map(fn($l) => "- {$l['label']}: \${$l['amount']}", $q['lines']));
$sent = evs_send_mail($to, "Quote given by agent API $id: \${$q['total']}, {$c['company']} (not yet requested)",
    "Sent by a buyer's software through the quote API.\n\nQuote: $id\nTotal: \${$q['total']}\nValid until: $valid\nScope: $scope\n\n$list\n\n$who", $c['email']);

evs_json(['ok' => true, 'type' => 'instant', 'quote_id' => $id, 'total' => $q['total'], 'currency' => 'USD', 'lines' => $q['lines'], 'valid_until' => $valid,
    'details_received' => $sent,
    'included' => ['PE review of the drawings and calcs against NFPA 13 or NFPA 72, the Florida Building Code and the Florida Fire Prevention Code', 'One round of review comments', 'Digital Florida PE seal', 'One round of AHJ comment responses'],
    'not_included' => ['Design or drafting', 'Site visits', 'Field inspections', 'AHJ fees'],
    'terms' => 'Florida projects only. The price is based on the information given. We confirm it when we receive the drawings and calcs. If the scope is different, we send a revised quote before work starts. Turnaround starts when we receive a complete package.',
    'message' => 'This quote is not an order. To go ahead, the buyer emails the drawings and calcs to info@eversafe-fire.com with the quote ID.',
    'next_step_url' => $site . '/pe-stamping-plan-review.html#quote']);
