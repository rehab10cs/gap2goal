<?php
session_start();
header("Content-Type: application/json; charset=utf-8");
require_once __DIR__ . "/../db.php";

$raw = file_get_contents("php://input");
$data = json_decode($raw, true);
if (!is_array($data)) {
    $data = $_POST;
}

$action = $data["action"] ?? $_GET["action"] ?? "";

function respond(int $code, array $payload): void {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

if ($action === "register") {
    $fullName = trim($data["full_name"] ?? "");
    $email    = trim($data["email"] ?? "");
    $password = (string)($data["password"] ?? "");

    if (!preg_match('/^[\p{L}\s\'-]{2,100}$/u', $fullName)) {
        respond(400, ["ok" => false, "message" => "Invalid full name."]);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $email)) {
        respond(400, ["ok" => false, "message" => "Invalid email address."]);
    }
    if (!preg_match('/^(?=.*[A-Za-z])(?=.*\d).{8,}$/', $password)) {
        respond(400, ["ok" => false, "message" => "Password must be at least 8 characters with letters and numbers."]);
    }

    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        respond(409, ["ok" => false, "message" => "Email is already registered."]);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'student')");
    $stmt->execute([$fullName, $email, $hash]);

    session_regenerate_id(true);
    $userId = (int)$pdo->lastInsertId();
    $_SESSION["user_id"] = $userId;
    $_SESSION["full_name"] = $fullName;
    $_SESSION["email"] = $email;
    $_SESSION["role"] = "student";

    respond(201, [
        "ok" => true,
        "message" => "Account created.",
        "user" => ["id" => $userId, "full_name" => $fullName, "email" => $email, "role" => "student"]
    ]);
}

if ($action === "login") {
    $email    = trim($data["email"] ?? "");
    $password = (string)($data["password"] ?? "");

    if ($email === "" || $password === "") {
        respond(400, ["ok" => false, "message" => "Email and password are required."]);
    }

    $stmt = $pdo->prepare("SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user["password_hash"])) {
        respond(401, ["ok" => false, "message" => "Invalid email or password."]);
    }

    // The login form says which side it is for (student or admin)
    $wanted = ($data["role"] ?? "student") === "admin" ? "admin" : "student";
    if ($user["role"] !== $wanted) {
        respond(403, ["ok" => false, "message" => $wanted === "admin"
            ? "This account is not an administrator account."
            : "Administrators must use the Administrator Login form."]);
    }

    session_regenerate_id(true);
    $_SESSION["user_id"] = (int)$user["id"];
    $_SESSION["full_name"] = $user["full_name"];
    $_SESSION["email"] = $user["email"];
    $_SESSION["role"] = $user["role"];

    respond(200, [
        "ok" => true,
        "message" => "Logged in.",
        "user" => [
            "id" => (int)$user["id"],
            "full_name" => $user["full_name"],
            "email" => $user["email"],
            "role" => $user["role"]
        ]
    ]);
}

if ($action === "logout") {
    $_SESSION = [];
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(session_name(), "", time() - 42000, $params["path"], $params["domain"], $params["secure"], $params["httponly"]);
    }
    session_destroy();
    respond(200, ["ok" => true, "message" => "Logged out."]);
}

if ($action === "me") {
    if (empty($_SESSION["user_id"])) {
        respond(401, ["ok" => false, "authenticated" => false]);
    }
    respond(200, [
        "ok" => true,
        "authenticated" => true,
        "user" => [
            "id" => (int)$_SESSION["user_id"],
            "full_name" => $_SESSION["full_name"] ?? "",
            "email" => $_SESSION["email"] ?? "",
            "role" => $_SESSION["role"] ?? "student"
        ]
    ]);
}

respond(400, ["ok" => false, "message" => "Unsupported action."]);