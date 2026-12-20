<?php
// Student data: profile, skills, target career and project progress
require_once __DIR__ . "/common.php";

$me   = require_login();
$data = input();
$act  = action($data);

function load_profile(PDO $pdo, int $id): array {
    $stmt = $pdo->prepare(
        "SELECT u.id, u.full_name, u.email, u.role, u.skills_improved, u.target_career_id,
                c.title AS target_career
         FROM users u LEFT JOIN careers c ON c.id = u.target_career_id WHERE u.id = ?");
    $stmt->execute([$id]);
    $user = $stmt->fetch();

    $stmt = $pdo->prepare("SELECT skill_name AS name, level FROM user_skills WHERE user_id = ? ORDER BY skill_name");
    $stmt->execute([$id]);
    return ["ok" => true, "user" => $user, "skills" => $stmt->fetchAll()];
}

function load_progress(PDO $pdo, int $id): array {
    $stmt = $pdo->prepare(
        "SELECT p.id, p.title, COALESCE(up.status, 'Not Started') AS status, COALESCE(up.completion, 0) AS completion
         FROM projects p LEFT JOIN user_projects up ON up.project_id = p.id AND up.user_id = ?
         ORDER BY p.id");
    $stmt->execute([$id]);
    return ["ok" => true, "projects" => $stmt->fetchAll()];
}

switch ($act) {
    case "profile":
        respond(200, load_profile($pdo, $me["id"]));

    case "update_profile":
        $name  = trim($data["full_name"] ?? "");
        $email = trim($data["email"] ?? "");
        if (!valid_name($name))   fail("Full name must be 2-100 letters (no numbers or symbols).");
        if (!valid_email($email)) fail("Please enter a valid email address.");
        $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ? AND id <> ?");
        $stmt->execute([$email, $me["id"]]);
        if ($stmt->fetch()) fail("This email is used by another account.", 409);
        $pdo->prepare("UPDATE users SET full_name = ?, email = ? WHERE id = ?")->execute([$name, $email, $me["id"]]);
        $_SESSION["full_name"] = $name;
        $_SESSION["email"] = $email;
        respond(200, ["ok" => true, "message" => "Profile updated successfully."]);

    case "save_skill": // add a new skill or change the level of an existing one
        $name  = trim($data["name"] ?? "");
        $level = level_of((string)($data["level"] ?? ""));
        if (!valid_skill($name))   fail("Skill name contains invalid characters.");
        if (!valid_level($level))  fail("Please choose a valid skill level.");
        $pdo->prepare("INSERT INTO user_skills (user_id, skill_name, level) VALUES (?, ?, ?)
                       ON DUPLICATE KEY UPDATE level = VALUES(level)")->execute([$me["id"], $name, $level]);
        if (!empty($data["improved"])) {
            $pdo->prepare("UPDATE users SET skills_improved = skills_improved + 1 WHERE id = ?")->execute([$me["id"]]);
        }
        respond(200, ["ok" => true, "message" => "Skill '$name' saved as $level."]);

    case "delete_skill":
        $name = trim($data["name"] ?? "");
        $pdo->prepare("DELETE FROM user_skills WHERE user_id = ? AND skill_name = ?")->execute([$me["id"], $name]);
        respond(200, ["ok" => true, "message" => "Removed skill: $name"]);

    case "set_career":
        $careerId = (int)($data["career_id"] ?? 0);
        $stmt = $pdo->prepare("SELECT id FROM careers WHERE id = ?");
        $stmt->execute([$careerId]);
        if (!$stmt->fetch()) fail("Career not found.", 404);
        $pdo->prepare("UPDATE users SET target_career_id = ? WHERE id = ?")->execute([$careerId, $me["id"]]);
        respond(200, ["ok" => true, "message" => "Target career saved."]);

    case "progress":
        $payload = load_progress($pdo, $me["id"]);
        $payload["skills_improved"] = (int)load_profile($pdo, $me["id"])["user"]["skills_improved"];
        respond(200, $payload);

    case "set_progress":
        $projectId = (int)($data["project_id"] ?? 0);
        $status    = (string)($data["status"] ?? "");
        if (!array_key_exists($status, STATUSES)) fail("Invalid project status.");
        $stmt = $pdo->prepare("SELECT id FROM projects WHERE id = ?");
        $stmt->execute([$projectId]);
        if (!$stmt->fetch()) fail("Project not found.", 404);
        $pdo->prepare("INSERT INTO user_projects (user_id, project_id, status, completion) VALUES (?, ?, ?, ?)
                       ON DUPLICATE KEY UPDATE status = VALUES(status), completion = VALUES(completion)")
            ->execute([$me["id"], $projectId, $status, STATUSES[$status]]);
        respond(200, ["ok" => true, "message" => "Project marked as $status.", "completion" => STATUSES[$status]]);

    default:
        fail("Unsupported action.");
}
