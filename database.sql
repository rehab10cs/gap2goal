-- Gap2Goal database (MySQL / MariaDB)
-- Import with:  mysql -u root < database.sql
CREATE DATABASE IF NOT EXISTS gap2goal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gap2goal;

DROP TABLE IF EXISTS user_projects;
DROP TABLE IF EXISTS user_skills;
DROP TABLE IF EXISTS career_skills;
DROP TABLE IF EXISTS resources;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS careers;

-- Careers offered by the platform (managed by the administrator)
CREATE TABLE careers (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    slug       VARCHAR(100) NOT NULL UNIQUE,
    title      VARCHAR(100) NOT NULL UNIQUE,
    level      ENUM('Beginner','Intermediate','Advanced') NOT NULL DEFAULT 'Intermediate',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Skills (and required level) each career needs
CREATE TABLE career_skills (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    career_id      INT NOT NULL,
    skill_name     VARCHAR(100) NOT NULL,
    required_level ENUM('Beginner','Intermediate','Advanced') NOT NULL,
    UNIQUE KEY uq_career_skill (career_id, skill_name),
    FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Students and administrators
CREATE TABLE users (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    full_name       VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role            ENUM('student','admin') NOT NULL DEFAULT 'student',
    target_career_id INT NULL,
    skills_improved INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (target_career_id) REFERENCES careers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Skills each student already has
CREATE TABLE user_skills (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    level      ENUM('Beginner','Intermediate','Advanced') NOT NULL,
    UNIQUE KEY uq_user_skill (user_id, skill_name),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Recommended projects (managed by the administrator)
CREATE TABLE projects (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(150) NOT NULL UNIQUE,
    description   TEXT NOT NULL,
    related_skills VARCHAR(255) NOT NULL,
    difficulty    ENUM('Beginner','Intermediate','Advanced') NOT NULL,
    resource_link VARCHAR(255) NULL,
    image         VARCHAR(100) NULL
) ENGINE=InnoDB;

-- Learning resources (documentation / platforms)
CREATE TABLE resources (
    id    INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    url   VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

-- Progress of each student on each project
CREATE TABLE user_projects (
    user_id    INT NOT NULL,
    project_id INT NOT NULL,
    status     ENUM('Not Started','In Progress','Completed') NOT NULL DEFAULT 'Not Started',
    completion TINYINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, project_id),
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Sample data ----------
INSERT INTO careers (slug, title, level) VALUES
 ('frontend-developer','Frontend Developer','Intermediate'),
 ('backend-developer','Backend Developer','Intermediate'),
 ('fullstack-developer','Full Stack Developer','Advanced'),
 ('data-analyst','Data Analyst','Intermediate'),
 ('ui-ux-designer','UI/UX Designer','Intermediate');

INSERT INTO career_skills (career_id, skill_name, required_level) VALUES
 (1,'HTML','Intermediate'),(1,'CSS','Advanced'),(1,'JavaScript','Intermediate'),(1,'Responsive Design','Intermediate'),
 (2,'Databases','Intermediate'),(2,'APIs','Intermediate'),(2,'Server Logic','Intermediate'),(2,'Problem Solving','Intermediate'),
 (3,'HTML','Intermediate'),(3,'CSS','Intermediate'),(3,'JavaScript','Advanced'),(3,'Databases','Intermediate'),(3,'APIs','Intermediate'),
 (4,'Excel','Intermediate'),(4,'SQL','Intermediate'),(4,'Data Visualization','Intermediate'),(4,'Problem Solving','Intermediate'),
 (5,'Wireframing','Intermediate'),(5,'Prototyping','Intermediate'),(5,'CSS','Intermediate'),(5,'Responsive Design','Intermediate');

INSERT INTO projects (title, description, related_skills, difficulty, image) VALUES
 ('Personal Portfolio Website','Build a personal portfolio using HTML and CSS to improve your web development skills.','HTML, CSS, Responsive Design','Beginner','portfolio.jpg'),
 ('Interactive To-Do List','Create an interactive task management application using HTML, CSS, and JavaScript.','JavaScript, DOM Manipulation','Intermediate',NULL),
 ('Responsive Landing Page','Design a responsive website that works on different screen sizes.','HTML, CSS, Responsive Design','Beginner',NULL);

INSERT INTO resources (title, url) VALUES
 ('HTML Documentation','https://developer.mozilla.org/en-US/docs/Web/HTML'),
 ('CSS Documentation','https://developer.mozilla.org/en-US/docs/Web/CSS'),
 ('JavaScript Documentation','https://developer.mozilla.org/en-US/docs/Web/JavaScript'),
 ('freeCodeCamp','https://www.freecodecamp.org/'),
 ('W3Schools','https://www.w3schools.com/'),
 ('Coursera','https://www.coursera.org/');

-- Demo accounts:  admin@gap2goal.com / Admin1234   and   student@example.com / Student123
INSERT INTO users (full_name, email, password_hash, role, target_career_id) VALUES
 ('Administrator','admin@gap2goal.com','$2y$10$8KYhgtOqnZ1FVmIFq7ns9.pNA7eafXVEsAsVwJDfY0lw.ApUFJLiy','admin',NULL),
 ('Student One','student@example.com','$2y$10$FI5jwlC.b/bQDvRlaKLQ5OBJydd4UWluvLpstOlNnuUArJRRqC57q','student',1);

INSERT INTO user_skills (user_id, skill_name, level) VALUES
 (2,'HTML','Intermediate'),(2,'CSS','Beginner'),(2,'Problem Solving','Intermediate');
