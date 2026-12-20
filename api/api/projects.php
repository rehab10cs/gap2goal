<?php
// Recommended projects and learning resources. Everyone logged in can read, only admins can change.
require_once __DIR__ . "/common.php";

$me   = require_login();
$data = input();
$act  = action($data) ?: "list";

if ($act === "list") {
    $rows = $pdo->query("SELECT id, title, description, related_skills AS skills, difficulty, resource_link AS link, image
                         FROM projects ORDER BY id")->fetchAll();
    $resources = $pdo->query("SELECT id, title, url FROM resources ORDER BY id")->fetchAll();
    respond(200, ["ok" => true, "projects" => $rows, "resources" => $resources]);
}

require_admin();

if ($act === "add") {
    $title  = trim($data["title"] ?? "");
    $skills = trim($data["skills"] ?? "");
    $diff   = level_of((string)($data["difficulty"] ?? ""));
    $link   = trim($data["link"] ?? "");
    if (!valid_title($title))        fail("Project title contains invalid characters.");
    if (!valid_skill_list($skills))  fail("Related skills must be a comma-separated list.");
    if (!valid_level($diff))         fail("Please choose a difficulty.");
    if (!valid_url($link))           fail("Learning resource link must start with http:// or https://");
    $stmt = $pdo->prepare("SELECT id FROM projects WHERE title = ?");
    $stmt->execute([$title]);
    if ($stmt->fetch()) fail("A project with this title already exists.", 409);
    $pdo->prepare("INSERT INTO projects (title, description, related_skills, difficulty, resource_link) VALUES (?, ?, ?, ?, ?)")
        ->execute([$title, "Recommended practical project covering $skills.", $skills, $diff, $link ?: null]);
    if ($link !== "") {
        $pdo->prepare("INSERT INTO resources (title, url) VALUES (?, ?)")->execute([$title . " Resource", $link]);
    }
    respond(201, ["ok" => true, "message" => "Added new project: $title"]);
}

if ($act === "update") {
    $skills = trim($data["skills"] ?? "");
    if (!valid_skill_list($skills)) fail("Related skills must be a comma-separated list.");
    $pdo->prepare("UPDATE projects SET related_skills = ? WHERE id = ?")->execute([$skills, (int)($data["id"] ?? 0)]);
    respond(200, ["ok" => true, "message" => "Project updated."]);
}

if ($act === "delete") {
    $pdo->prepare("DELETE FROM projects WHERE id = ?")->execute([(int)($data["id"] ?? 0)]);
    respond(200, ["ok" => true, "message" => "Project deleted."]);
}

fail("Unsupported action.");
