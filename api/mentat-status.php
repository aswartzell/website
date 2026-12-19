<?php
/**
 * Plan status for Mentat (https://aswartzell.github.io/mentat/): lets an organizer cancel a plan,
 * and lets friends' invites see that it was cancelled.
 *
 * GET  /api/mentat-status.php?plan=<id>
 *   → { plan, status: "active" | "cancelled", at }       (status "active" for a plan never seen)
 * POST /api/mentat-status.php   body: { plan, key, status: "active" | "cancelled" }
 *   → { plan, status, at }
 *
 * Each plan has a secret key that only the organizer's browser holds. The first POST for a plan
 * (sent when the first invites go out) stores a hash of it; later changes must carry the same key.
 * Nothing else is stored: no names, numbers, titles or films. Files live outside public_html,
 * in mentat-cache/plans/ next to the showtimes cache.
 */

const ALLOWED_ORIGINS = [
    'https://aswartzell.github.io',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
];
const MAX_PLANS = 5000; // a ceiling on files, in case someone floods it

header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = in_array($origin, ALLOWED_ORIGINS, true);
if ($allowed) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
}
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }

function out($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}
function fail($code, $msg) { out($code, ['error' => $msg]); }

function plansDir() {
    $root = rtrim($_SERVER['DOCUMENT_ROOT'] ?? '', '/');
    $base = $root !== '' ? dirname($root) : dirname(__DIR__, 2);
    foreach ([$base . '/mentat-cache/plans', sys_get_temp_dir() . '/mentat-cache/plans'] as $dir) {
        if ((is_dir($dir) || @mkdir($dir, 0700, true)) && is_writable($dir)) return $dir;
    }
    fail(500, 'Plan status storage is not available.');
}
function validId($id) { return is_string($id) && preg_match('/^[a-z0-9]{4,24}$/', $id); }
function view($id, $rec) {
    return ['plan' => $id, 'status' => $rec['status'] ?? 'active', 'at' => $rec['at'] ?? null];
}

if ($method === 'GET') {
    $id = (string)($_GET['plan'] ?? '');
    if (!validId($id)) fail(400, 'Unknown plan.');
    $file = plansDir() . "/$id.json";
    $rec = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
    out(200, view($id, is_array($rec) ? $rec : []));
}

if ($method !== 'POST') fail(405, 'Only GET and POST are supported.');
if (!$allowed) fail(403, 'This endpoint only answers Mentat.');

$in = json_decode((string)file_get_contents('php://input', false, null, 0, 2000), true);
$id = $in['plan'] ?? '';
$key = $in['key'] ?? '';
$status = $in['status'] ?? '';
if (!validId($id)) fail(400, 'Unknown plan.');
if (!is_string($key) || strlen($key) < 16 || strlen($key) > 100) fail(400, 'Missing plan key.');
if (!in_array($status, ['active', 'cancelled'], true)) fail(400, 'Status must be active or cancelled.');

$dir = plansDir();
$file = "$dir/$id.json";
$fh = fopen($file, 'c+');
if (!$fh || !flock($fh, LOCK_EX)) fail(500, 'Plan status storage is busy. Try again.');
$rec = json_decode((string)stream_get_contents($fh), true);
$hash = hash('sha256', $key);

if (!is_array($rec) || empty($rec['hash'])) {
    if (count(glob("$dir/*.json")) > MAX_PLANS) { fclose($fh); @unlink($file); fail(507, 'Too many plans stored.'); }
    $rec = ['hash' => $hash, 'status' => 'active', 'at' => null];
} elseif (!hash_equals($rec['hash'], $hash)) {
    fclose($fh);
    fail(403, 'Only the organizer can change this plan.');
}

if ($status !== $rec['status']) {
    $rec['status'] = $status;
    $rec['at'] = gmdate('c');
}
ftruncate($fh, 0);
rewind($fh);
fwrite($fh, json_encode($rec));
fflush($fh);
flock($fh, LOCK_UN);
fclose($fh);
out(200, view($id, $rec));
