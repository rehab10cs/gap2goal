<?php
// Administrator only: platform numbers and student management
require_once __DIR__ . "/common.php";

require_admin();
$data = input();
$act  = action($data) ?: "overview";

if ($act === "overview") {
    $count = fn(string $sql) => (int)$pdo->query($sql)->fetchColumn();
    respond(200, ["ok" => true, "overview" => [
        "students"  => $count("SELECT COUNT(*) FROM users WHERE role = 'student'"),
        "careers"   => $count("SELECT COUNT(*) FROM careers"),
        "projects"  => $count("SELECT COUNT(*) FROM projects"),
        "resources" => $count("SELECT COUNT(*) FROM resources"),
    ]]);
}

if ($act === "students") {
    $students = $pdo->query(
        "SELECT u.id, u.full_name, u.email, c.title AS target_career
         FROM users u LEFT JOIN careers c ON c.id = u.target_career_id
         WHERE u.role = 'student' ORDER BY u.id")->fetchAll();
    $skills = $pdo->query("SELECT user_id, skill_name AS name, level FROM user_skills ORDER BY skill_name")->fetchAll();
    foreach ($students as &$s) {
        $s["id"] = (int)$s["id"];
        $s["skills"] = array_values(array_filter($skills, fn($k) => (int)$k["user_id"] === $s["id"]));
    }
    respond(200, ["ok" => true, "students" => $students]);
}

if ($act === "delete_student") {
    $stmt = $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'student'");
    $stmt->execute([(int)($data["id"] ?? 0)]);
    if ($stmt->rowCount() === 0) fail("Student not found.", 404);
    respond(200, ["ok" => true, "message" => "Student removed."]);
}

fail("Unsupported action.");
