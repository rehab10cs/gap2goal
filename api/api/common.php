<?php
// Shared helpers for all API endpoints (session, JSON, validation, access control)
session_start();
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . "/../db.php";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const STATUSES = ["Not Started" => 0, "In Progress" => 50, "Completed" => 100];

function respond(int $code, array $payload): void {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

function fail(string $message, int $code = 400): void {
    respond($code, ["ok" => false, "message" => $message]);
}

// Reads the JSON body (falls back to normal form fields)
function input(): array {
    $data = json_decode(file_get_contents("php://input"), true);
    return is_array($data) ? $data : $_POST;
}

function action(array $data): string {
    return (string)($data["action"] ?? $_GET["action"] ?? "");
}

function require_login(): array {
    if (empty($_SESSION["user_id"])) {
        fail("Please log in first.", 401);
    }
    return ["id" => (int)$_SESSION["user_id"], "role" => $_SESSION["role"] ?? "student"];
}

function require_admin(): array {
    $user = require_login();
    if ($user["role"] !== "admin") {
        fail("Administrator access only.", 403);
    }
    return $user;
}

// ---------- Server-side validation (regular expressions) ----------
function valid_name(string $v): bool   { return (bool)preg_match('/^[\p{L}\s\'-]{2,100}$/u', $v); }
function valid_email(string $v): bool  { return filter_var($v, FILTER_VALIDATE_EMAIL) && preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $v); }
function valid_skill(string $v): bool  { return (bool)preg_match('/^[\p{L}\p{N}\s.+#\/&-]{1,100}$/u', $v); }
function valid_title(string $v): bool  { return (bool)preg_match('/^[\p{L}\p{N}\s.,\'&\/+#()-]{2,150}$/u', $v); }
function valid_skill_list(string $v): bool { return (bool)preg_match('/^[\p{L}\p{N}\s.,+#\/&-]{2,255}$/u', $v); }
function valid_level(string $v): bool  { return in_array($v, LEVELS, true); }
function valid_url(string $v): bool    { return $v === "" || (bool)preg_match('#^https?://[^\s/$.?\#].[^\s]*$#i', $v); }

function slugify(string $text): string {
    return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($text)), '-');
}

// Converts "beginner" / "BEGINNER" to "Beginner"
function level_of(string $v): string { return ucfirst(strtolower(trim($v))); }
