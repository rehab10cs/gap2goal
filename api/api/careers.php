<?php
// Careers and their required skills. Everyone logged in can read, only admins can change.
require_once __DIR__ . "/common.php";

$me   = require_login();
$data = input();
$act  = action($data) ?: "list";

// "HTML, CSS" -> list of unique skill names (validated)
function parse_skills(string $text): array {
    if (!valid_skill_list($text)) fail("Required skills must be a comma-separated list (letters and numbers only).");
    $skills = array_values(array_unique(array_filter(array_map('trim', explode(",", $text)))));
    foreach ($skills as $s) {
        if (!valid_skill($s)) fail("Invalid skill name: $s");
    }
    if (!$skills) fail("Please enter at least one required skill.");
    return $skills;
}

function replace_requirements(PDO $pdo, int $careerId, array $skills, string $level): void {
    $pdo->prepare("DELETE FROM career_skills WHERE career_id = ?")->execute([$careerId]);
    $ins = $pdo->prepare("INSERT INTO career_skills (career_id, skill_name, required_level) VALUES (?, ?, ?)");
    foreach ($skills as $s) $ins->execute([$careerId, $s, $level]);
}

if ($act === "list") {
    $careers = $pdo->query("SELECT id, slug, title, level FROM careers ORDER BY id")->fetchAll();
    $reqs = $pdo->query("SELECT career_id, skill_name AS skill, required_level AS level FROM career_skills ORDER BY id")->fetchAll();
    foreach ($careers as &$c) {
        $c["id"] = (int)$c["id"];
        $c["requirements"] = array_values(array_filter($reqs, fn($r) => (int)$r["career_id"] === $c["id"]));
    }
    respond(200, ["ok" => true, "careers" => $careers]);
}

require_admin();

if ($act === "add") {
    $title  = trim($data["title"] ?? "");
    $level  = level_of((string)($data["level"] ?? ""));
    if (!valid_title($title)) fail("Career name contains invalid characters.");
    if (!valid_level($level)) fail("Please choose a required level.");
    $skills = parse_skills(trim($data["skills"] ?? ""));
    $slug = slugify($title);
    $stmt = $pdo->prepare("SELECT id FROM careers WHERE slug = ? OR title = ?");
    $stmt->execute([$slug, $title]);
    if ($stmt->fetch()) fail("This career already exists.", 409);
    $pdo->prepare("INSERT INTO careers (slug, title, level) VALUES (?, ?, ?)")->execute([$slug, $title, $level]);
    replace_requirements($pdo, (int)$pdo->lastInsertId(), $skills, $level);
    respond(201, ["ok" => true, "message" => "Added new career: $title"]);
}

if ($act === "update") {
    $id = (int)($data["id"] ?? 0);
    $stmt = $pdo->prepare("SELECT level FROM careers WHERE id = ?");
    $stmt->execute([$id]);
    $career = $stmt->fetch();
    if (!$career) fail("Career not found.", 404);
    replace_requirements($pdo, $id, parse_skills(trim($data["skills"] ?? "")), $career["level"]);
    respond(200, ["ok" => true, "message" => "Career updated."]);
}

if ($act === "delete") {
    $pdo->prepare("DELETE FROM careers WHERE id = ?")->execute([(int)($data["id"] ?? 0)]);
    respond(200, ["ok" => true, "message" => "Career deleted."]);
}

fail("Unsupported action.");
