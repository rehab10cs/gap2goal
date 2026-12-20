/* ==========================================================================
   Gap2Goal - behaviour file (all JavaScript lives here)
   Sections:
     1. Helpers (escape, toast, messages)
     2. Validation (regular expressions + friendly messages)
     3. API layer (AJAX with JSON -> PHP -> MySQL)
     4. Page controllers (one function per page)
     5. Start-up (page guard, logout, run the right controller)
   ========================================================================== */
(function () {
    "use strict";

    /* ----------------------------------------------------------------------
       1. HELPERS
       ---------------------------------------------------------------------- */
    const LEVEL_WEIGHT = { beginner: 1, intermediate: 2, advanced: 3 };
    const STATUS_ORDER = ["Not Started", "In Progress", "Completed"];

    // Makes text safe before it is put inside innerHTML (stops HTML injection)
    function esc(value) {
        const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
        return String(value === null || value === undefined ? "" : value)
            .replace(/[&<>"']/g, ch => map[ch]);
    }

    function capitalize(str) {
        if (!str) return "";
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    }

    function levelWeight(level) {
        return LEVEL_WEIGHT[String(level || "").toLowerCase()] || 0;
    }

    // Small popup message (bottom of the screen)
    function showToast(message, type) {
        let toast = document.getElementById("g2g-toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "g2g-toast";
            toast.setAttribute("role", "status");
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.className = "g2g-toast show " + (type || "success");
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove("show"), 3500);
    }

    // Message area on the login page (read by screen readers too)
    function setAuthMessage(text, type) {
        const box = document.getElementById("auth-message");
        if (!box) { showToast(text, type); return; }
        box.textContent = text;
        box.className = text ? type : "";
    }

    /* ----------------------------------------------------------------------
       2. VALIDATION (client side - the server checks everything again)
       Each function returns an error message, or "" when the value is fine.
       ---------------------------------------------------------------------- */
    const PATTERNS = {
        name: /^[\p{L}\s'-]{2,100}$/u,
        email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        password: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
        skill: /^[\p{L}\p{N}\s.+#\/&-]{1,100}$/u,
        title: /^[\p{L}\p{N}\s.,'&\/+#()-]{2,150}$/u,
        skillList: /^[\p{L}\p{N}\s.,+#\/&-]{2,255}$/u,
        url: /^https?:\/\/[^\s/$.?#].[^\s]*$/i
    };

    const validate = {
        name(v) {
            return PATTERNS.name.test(v) ? "" :
                "Full name must be 2-100 letters (no numbers or symbols).";
        },
        email(v) {
            return PATTERNS.email.test(v) ? "" : "Please enter a valid email address.";
        },
        password(v) {
            return PATTERNS.password.test(v) ? "" :
                "Password must be at least 8 characters and include letters and numbers.";
        },
        skill(v) {
            return PATTERNS.skill.test(v) ? "" : "Skill name contains invalid characters.";
        },
        title(v) {
            return PATTERNS.title.test(v) ? "" : "Title must be 2-150 characters (letters, numbers, basic symbols).";
        },
        skillList(v) {
            return PATTERNS.skillList.test(v) ? "" :
                "Enter skills separated by commas (letters and numbers only).";
        },
        url(v) {
            return v === "" || PATTERNS.url.test(v) ? "" :
                "Link must start with http:// or https://";
        },
        level(v) {
            return levelWeight(v) ? "" : "Please choose a level.";
        }
    };

    // Runs several checks and returns the first error message (or "")
    function firstError(checks) {
        for (const message of checks) {
            if (message) return message;
        }
        return "";
    }

    /* ----------------------------------------------------------------------
       3. API LAYER - every request/response is JSON (AJAX with fetch)
       ---------------------------------------------------------------------- */
    // action only        -> GET  api/<file>?action=...
    // action + payload   -> POST api/<file> with a JSON body
    async function api(file, action, payload) {
        const isRead = payload === undefined;
        const url = "api/" + file + "?action=" + encodeURIComponent(action);
        const options = isRead
            ? { credentials: "same-origin" }
            : {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.assign({ action: action }, payload))
            };

        try {
            const res = await fetch(isRead ? url : "api/" + file, options);
            const data = await res.json().catch(() => ({ ok: false, message: "Invalid response from the server." }));
            return { status: res.status, data: data };
        } catch (err) {
            return { status: 0, data: { ok: false, message: "Cannot reach the server. Make sure Apache/PHP and MySQL are running." } };
        }
    }

    // Shows the result message and tells the caller if it worked
    function report(result) {
        const ok = !!result.data.ok;
        showToast(result.data.message || (ok ? "Done." : "Something went wrong."), ok ? "success" : "error");
        return ok;
    }

    const auth = {
        register: (fullName, email, password) => api("auth.php", "register", { full_name: fullName, email: email, password: password }),
        login: (email, password, role) => api("auth.php", "login", { email: email, password: password, role: role }),
        logout: () => api("auth.php", "logout", {}),
        me: () => api("auth.php", "me")
    };

    /* ----------------------------------------------------------------------
       4. PAGE CONTROLLERS
       ---------------------------------------------------------------------- */

    // A. LOGIN & REGISTRATION (login.html)
    function initLoginPage() {
        const loginForm = document.getElementById("student-login-form");
        const registerForm = document.getElementById("student-register-form");
        const adminForm = document.getElementById("admin-login-form");

        async function handleLogin(form, emailId, passId, role, target) {
            const email = document.getElementById(emailId).value.trim();
            const password = document.getElementById(passId).value;

            const error = firstError([
                validate.email(email),
                password ? "" : "Please enter your password."
            ]);
            if (error) { setAuthMessage(error, "error"); return; }

            const result = await auth.login(email, password, role);
            if (result.data.ok) {
                window.location.href = target;
            } else {
                setAuthMessage(result.data.message || "Invalid email or password.", "error");
            }
        }

        if (loginForm) {
            loginForm.addEventListener("submit", e => {
                e.preventDefault();
                handleLogin(loginForm, "student-email", "student-password", "student", "dashboard.html");
            });
        }

        if (adminForm) {
            adminForm.addEventListener("submit", e => {
                e.preventDefault();
                handleLogin(adminForm, "admin-email", "admin-password", "admin", "admin.html");
            });
        }

        if (registerForm) {
            registerForm.addEventListener("submit", async e => {
                e.preventDefault();
                const fullName = document.getElementById("full-name").value.trim();
                const email = document.getElementById("register-email").value.trim();
                const password = document.getElementById("register-password").value;
                const confirm = document.getElementById("confirm-password").value;

                const error = firstError([
                    validate.name(fullName),
                    validate.email(email),
                    validate.password(password),
                    password === confirm ? "" : "Passwords do not match. Please check again."
                ]);
                if (error) { setAuthMessage(error, "error"); return; }

                const result = await auth.register(fullName, email, password);
                if (result.data.ok) {
                    window.location.href = "dashboard.html";
                } else {
                    setAuthMessage(result.data.message || "Unable to create the account.", "error");
                }
            });
        }
    }

    // B. STUDENT DASHBOARD (dashboard.html)
    async function initDashboardPage() {
        const welcome = document.getElementById("welcome");
        const profile = document.getElementById("profile");
        if (!welcome && !profile) return;

        const { data } = await api("student.php", "profile");
        if (!data.ok) return;
        const user = data.user;

        const h2 = welcome && welcome.querySelector("h2");
        if (h2) h2.textContent = "Welcome to Your Dashboard, " + user.full_name + "!";

        const dds = profile ? profile.querySelectorAll("dl dd") : [];
        if (dds.length >= 4) {
            dds[0].textContent = user.full_name;
            dds[1].textContent = user.email;
            dds[2].textContent = user.target_career || "Not Selected Yet";
            dds[3].textContent = capitalize(user.role);
        }
    }

    // C. SKILLS & CAREER (skills.html)
    async function initSkillsPage() {
        const profileSection = document.getElementById("profile-management");
        const skillsSection = document.getElementById("skills-management");
        const careerSection = document.getElementById("career-exploration");
        if (!profileSection && !skillsSection && !careerSection) return;

        // Skill sent from the progress page link (fallback when JS was off there)
        const params = new URLSearchParams(window.location.search);
        const urlSkill = (params.get("skill-name") || "").trim();
        const urlLevel = capitalize(params.get("new-level") || "");
        if (urlSkill && urlLevel) {
            const error = firstError([validate.skill(urlSkill), validate.level(urlLevel)]);
            if (error) {
                showToast(error, "error");
            } else {
                report(await api("student.php", "save_skill", { name: urlSkill, level: urlLevel, improved: true }));
            }
            window.history.replaceState({}, document.title, window.location.pathname);
        }

        const profileResult = await api("student.php", "profile");
        if (!profileResult.data.ok) return;
        const user = profileResult.data.user;
        let skills = profileResult.data.skills;

        // 1. Profile form
        if (profileSection) {
            const nameInput = document.getElementById("student-name");
            const emailInput = document.getElementById("student-email");
            const form = profileSection.querySelector("form");
            nameInput.value = user.full_name;
            emailInput.value = user.email;

            form.addEventListener("submit", async e => {
                e.preventDefault();
                const name = nameInput.value.trim();
                const email = emailInput.value.trim();
                const error = firstError([validate.name(name), validate.email(email)]);
                if (error) { showToast(error, "error"); return; }
                report(await api("student.php", "update_profile", { full_name: name, email: email }));
            });
        }

        // 2. Skills list + add form
        if (skillsSection) {
            const form = skillsSection.querySelector("form");
            const ul = skillsSection.querySelector("ul");

            function renderSkills() {
                ul.innerHTML = "";
                if (skills.length === 0) {
                    ul.innerHTML = "<li>No skills added yet. Use the form above to add your first skill!</li>";
                    return;
                }
                skills.forEach(sk => {
                    const li = document.createElement("li");
                    li.className = "skill-item";
                    li.innerHTML = "<span><strong>" + esc(sk.name) + "</strong> - <span class=\"badge info\">" +
                        esc(sk.level) + "</span></span>";

                    const removeBtn = document.createElement("button");
                    removeBtn.type = "button";
                    removeBtn.className = "btn-danger btn-tiny";
                    removeBtn.textContent = "Remove";
                    removeBtn.addEventListener("click", async () => {
                        if (report(await api("student.php", "delete_skill", { name: sk.name }))) {
                            skills = skills.filter(s => s.name !== sk.name);
                            renderSkills();
                        }
                    });
                    li.appendChild(removeBtn);
                    ul.appendChild(li);
                });
            }

            renderSkills();

            form.addEventListener("submit", async e => {
                e.preventDefault();
                const name = document.getElementById("skill-name").value.trim();
                const level = capitalize(document.getElementById("skill-level").value);
                const error = firstError([validate.skill(name), validate.level(level)]);
                if (error) { showToast(error, "error"); return; }

                if (report(await api("student.php", "save_skill", { name: name, level: level }))) {
                    const existing = skills.find(s => s.name.toLowerCase() === name.toLowerCase());
                    if (existing) existing.level = level; else skills.push({ name: name, level: level });
                    renderSkills();
                    form.reset();
                }
            });
        }

        // 3. Career selection (options come from the database)
        if (careerSection) {
            const select = document.getElementById("target-career");
            const form = careerSection.querySelector("form");
            const careers = (await api("careers.php", "list")).data.careers || [];

            select.innerHTML = "<option value=\"\">Choose a Career</option>" +
                careers.map(c => "<option value=\"" + esc(c.id) + "\">" + esc(c.title) + "</option>").join("");
            if (user.target_career_id) select.value = String(user.target_career_id);

            form.addEventListener("submit", async e => {
                e.preventDefault();
                if (!select.value) { showToast("Please choose a career.", "error"); return; }
                const result = await api("student.php", "set_career", { career_id: Number(select.value) });
                if (result.data.ok) {
                    window.location.href = "results.html?career=" + encodeURIComponent(select.value);
                } else {
                    report(result);
                }
            });
        }
    }

    // D. SKILL-GAP RESULTS (results.html)
    async function initResultsPage() {
        const careerSection = document.getElementById("selected-career");
        const comparison = document.getElementById("skills-comparison");
        const missing = document.getElementById("missing-skills");
        if (!careerSection && !comparison) return;

        const [profileRes, careersRes] = await Promise.all([
            api("student.php", "profile"),
            api("careers.php", "list")
        ]);
        if (!profileRes.data.ok) return;

        const careers = careersRes.data.careers || [];
        const skills = profileRes.data.skills;
        const params = new URLSearchParams(window.location.search);
        const wantedId = Number(params.get("career")) || Number(profileRes.data.user.target_career_id) || 0;
        const career = careers.find(c => c.id === wantedId);

        const tbody = comparison.querySelector("tbody");
        const missingList = missing.querySelector("ul");
        const title = careerSection.querySelector("p");

        if (!career) {
            title.textContent = "No career selected yet.";
            tbody.innerHTML = "<tr><td colspan=\"4\">Choose a target career on the Skills and Career page first.</td></tr>";
            missingList.innerHTML = "";
            return;
        }

        title.textContent = career.title;
        tbody.innerHTML = "";
        missingList.innerHTML = "";
        const gaps = [];

        career.requirements.forEach(req => {
            const mine = skills.find(s => s.name.toLowerCase() === req.skill.toLowerCase());
            const myLevel = mine ? mine.level : "Not Added";
            let badge;

            if (mine && levelWeight(mine.level) >= levelWeight(req.level)) {
                badge = "<span class=\"badge success\">Achieved</span>";
            } else if (mine) {
                badge = "<span class=\"badge danger\">Skill Gap</span>";
                gaps.push(req.level + " " + req.skill + " (Current: " + myLevel + ")");
            } else {
                badge = "<span class=\"badge warning\">Missing</span>";
                gaps.push(req.skill + " (" + req.level + ")");
            }

            const tr = document.createElement("tr");
            tr.innerHTML = "<td>" + esc(req.skill) + "</td><td>" + esc(myLevel) + "</td><td>" +
                esc(req.level) + "</td><td>" + badge + "</td>";
            tbody.appendChild(tr);
        });

        const items = gaps.length ? gaps : ["Congratulations! You meet all required skills for " + career.title + "!"];
        items.forEach(text => {
            const li = document.createElement("li");
            li.textContent = text;
            missingList.appendChild(li);
        });
    }

    // E. PROJECTS & RESOURCES (projects.html)
    async function initProjectsPage() {
        const section = document.getElementById("recommended-projects");
        if (!section) return;

        const [projectsRes, progressRes] = await Promise.all([
            api("projects.php", "list"),
            api("student.php", "progress")
        ]);
        const projects = projectsRes.data.projects || [];
        const statusById = {};
        (progressRes.data.projects || []).forEach(p => { statusById[p.id] = p.status; });

        section.querySelectorAll("article").forEach(a => a.remove());

        if (projects.length === 0) {
            section.insertAdjacentHTML("beforeend", "<p>No projects have been added yet.</p>");
            return;
        }

        projects.forEach(p => {
            const article = document.createElement("article");
            article.innerHTML =
                (p.image ? "<img src=\"" + esc(p.image) + "\" alt=\"" + esc(p.title) + "\" class=\"project-thumbnail\">" : "") +
                "<h3>" + esc(p.title) + "</h3>" +
                "<p>" + esc(p.description) + "</p>" +
                "<p><strong>Related Skills:</strong> " + esc(p.skills) + "</p>" +
                "<p><strong>Difficulty:</strong> " + esc(p.difficulty) + "</p>" +
                (p.link ? "<p><a href=\"" + esc(p.link) + "\" target=\"_blank\" rel=\"noopener noreferrer\">Learning resource</a></p>" : "") +
                "<a href=\"progress.html\" class=\"track-link\">Track This Project</a>";

            article.querySelector(".track-link").addEventListener("click", async e => {
                e.preventDefault();
                if (!statusById[p.id] || statusById[p.id] === "Not Started") {
                    await api("student.php", "set_progress", { project_id: p.id, status: "In Progress" });
                }
                window.location.href = "progress.html";
            });
            section.appendChild(article);
        });
    }

    // F. PROGRESS TRACKING (progress.html)
    async function initProgressPage() {
        const overview = document.getElementById("progress-overview");
        const tracking = document.getElementById("project-tracking");
        const updateSection = document.getElementById("update-skills");
        const statsSection = document.getElementById("progress-statistics");
        if (!overview && !tracking) return;

        let projects = [];
        let skillsImproved = 0;

        async function loadProgress() {
            const { data } = await api("student.php", "progress");
            if (!data.ok) return;
            projects = data.projects;
            skillsImproved = data.skills_improved;
            render();
        }

        function render() {
            const total = projects.length;
            const count = status => projects.filter(p => p.status === status).length;
            const completed = count("Completed");

            const dds = overview.querySelectorAll("dl dd");
            if (dds.length >= 4) {
                dds[0].textContent = total;
                dds[1].textContent = completed;
                dds[2].textContent = count("In Progress");
                dds[3].textContent = count("Not Started");
            }

            const tbody = tracking.querySelector("tbody");
            tbody.innerHTML = "";
            projects.forEach(p => {
                const badge = p.status === "Completed" ? "success" : p.status === "In Progress" ? "info" : "warning";
                const tr = document.createElement("tr");
                tr.innerHTML =
                    "<td><strong>" + esc(p.title) + "</strong></td>" +
                    "<td><span class=\"badge " + badge + "\">" + esc(p.status) + "</span>" +
                    "<button type=\"button\" class=\"btn-tiny status-toggle\">Change Status &#x21bb;</button></td>" +
                    "<td>" + esc(p.completion) + "%</td>";

                tr.querySelector(".status-toggle").addEventListener("click", async () => {
                    const next = STATUS_ORDER[(STATUS_ORDER.indexOf(p.status) + 1) % STATUS_ORDER.length];
                    if (report(await api("student.php", "set_progress", { project_id: p.id, status: next }))) {
                        loadProgress();
                    }
                });
                tbody.appendChild(tr);
            });

            const average = total ? Math.round(projects.reduce((sum, p) => sum + Number(p.completion), 0) / total) : 0;
            const ps = statsSection.querySelectorAll("p");
            if (ps.length >= 3) {
                ps[0].textContent = "Overall Project Completion: " + average + "%";
                ps[1].textContent = "Skills Improved: " + skillsImproved;
                ps[2].textContent = "Projects Completed: " + completed;
            }
            const fill = statsSection.querySelector(".progress-fill");
            if (fill) fill.style.width = average + "%";
        }

        await loadProgress();

        if (updateSection) {
            const form = updateSection.querySelector("form");
            form.addEventListener("submit", async e => {
                e.preventDefault();
                const name = document.getElementById("skill-name").value.trim();
                const level = capitalize(document.getElementById("new-level").value);
                const error = firstError([validate.skill(name), validate.level(level)]);
                if (error) { showToast(error, "error"); return; }

                if (report(await api("student.php", "save_skill", { name: name, level: level, improved: true }))) {
                    form.reset();
                    loadProgress();
                }
            });
        }
    }

    // G. ADMINISTRATOR DASHBOARD (admin.html)
    async function initAdminPage() {
        const overviewSec = document.getElementById("admin-overview");
        const studentsSec = document.getElementById("manage-students");
        const careersSec = document.getElementById("manage-careers");
        const projectsSec = document.getElementById("manage-projects");
        if (!overviewSec && !studentsSec) return;

        let students = [];
        let careers = [];
        let projects = [];

        async function refreshOverview() {
            const { data } = await api("admin.php", "overview");
            const dds = overviewSec.querySelectorAll("dl dd");
            if (data.ok && dds.length >= 4) {
                dds[0].textContent = data.overview.students;
                dds[1].textContent = data.overview.careers;
                dds[2].textContent = data.overview.projects;
                dds[3].textContent = data.overview.resources;
            }
        }

        // Builds one table row with Edit/Delete style buttons
        function actionCell(buttons) {
            return "<td>" + buttons.map(b =>
                "<button type=\"button\" class=\"" + b.cls + "\" data-id=\"" + esc(b.id) + "\">" + b.label + "</button>"
            ).join(" ") + "</td>";
        }

        // ---- Students ----
        async function loadStudents() {
            students = (await api("admin.php", "students")).data.students || [];
            const tbody = studentsSec.querySelector("tbody");
            tbody.innerHTML = students.length ? "" : "<tr><td colspan=\"4\">No students registered yet.</td></tr>";

            students.forEach(st => {
                const tr = document.createElement("tr");
                tr.innerHTML = "<td>" + esc(st.full_name) + "</td><td>" + esc(st.email) + "</td><td>" +
                    esc(st.target_career || "Not Selected Yet") + "</td>" +
                    actionCell([
                        { cls: "btn-view", id: st.id, label: "View" },
                        { cls: "btn-danger btn-remove", id: st.id, label: "Remove" }
                    ]);

                tr.querySelector(".btn-view").addEventListener("click", () => {
                    const list = st.skills.map(s => s.name + " (" + s.level + ")").join(", ") || "None listed";
                    alert("Student Details:\n----------------------------\nName: " + st.full_name +
                        "\nEmail: " + st.email + "\nTarget Career: " + (st.target_career || "Not Selected Yet") +
                        "\nSkills: " + list);
                });
                tr.querySelector(".btn-remove").addEventListener("click", async () => {
                    if (!confirm("Remove " + st.full_name + "?")) return;
                    if (report(await api("admin.php", "delete_student", { id: st.id }))) {
                        loadStudents();
                        refreshOverview();
                    }
                });
                tbody.appendChild(tr);
            });
        }

        // ---- Careers ----
        async function loadCareers() {
            careers = (await api("careers.php", "list")).data.careers || [];
            const tbody = careersSec.querySelector("tbody");
            tbody.innerHTML = careers.length ? "" : "<tr><td colspan=\"4\">No careers yet.</td></tr>";

            careers.forEach(c => {
                const skillsText = c.requirements.map(r => r.skill).join(", ");
                const tr = document.createElement("tr");
                tr.innerHTML = "<td>" + esc(c.title) + "</td><td>" + esc(skillsText) + "</td><td>" + esc(c.level) + "</td>" +
                    actionCell([
                        { cls: "btn-edit", id: c.id, label: "Edit" },
                        { cls: "btn-danger btn-delete", id: c.id, label: "Delete" }
                    ]);

                tr.querySelector(".btn-edit").addEventListener("click", async () => {
                    const updated = prompt("Edit Required Skills for " + c.title + " (comma-separated):", skillsText);
                    if (updated === null) return;
                    const error = validate.skillList(updated.trim());
                    if (error) { showToast(error, "error"); return; }
                    if (report(await api("careers.php", "update", { id: c.id, skills: updated.trim() }))) loadCareers();
                });
                tr.querySelector(".btn-delete").addEventListener("click", async () => {
                    if (!confirm("Delete career " + c.title + "?")) return;
                    if (report(await api("careers.php", "delete", { id: c.id }))) {
                        loadCareers();
                        refreshOverview();
                    }
                });
                tbody.appendChild(tr);
            });
        }

        // ---- Projects ----
        async function loadProjects() {
            const { data } = await api("projects.php", "list");
            projects = data.projects || [];
            const tbody = projectsSec.querySelector("tbody");
            tbody.innerHTML = projects.length ? "" : "<tr><td colspan=\"4\">No projects yet.</td></tr>";

            projects.forEach(p => {
                const tr = document.createElement("tr");
                tr.innerHTML = "<td>" + esc(p.title) + "</td><td>" + esc(p.skills) + "</td><td>" + esc(p.difficulty) + "</td>" +
                    actionCell([
                        { cls: "btn-edit", id: p.id, label: "Edit" },
                        { cls: "btn-danger btn-delete", id: p.id, label: "Delete" }
                    ]);

                tr.querySelector(".btn-edit").addEventListener("click", async () => {
                    const updated = prompt("Edit Related Skills for " + p.title + ":", p.skills);
                    if (updated === null) return;
                    const error = validate.skillList(updated.trim());
                    if (error) { showToast(error, "error"); return; }
                    if (report(await api("projects.php", "update", { id: p.id, skills: updated.trim() }))) loadProjects();
                });
                tr.querySelector(".btn-delete").addEventListener("click", async () => {
                    if (!confirm("Delete project " + p.title + "?")) return;
                    if (report(await api("projects.php", "delete", { id: p.id }))) {
                        loadProjects();
                        refreshOverview();
                    }
                });
                tbody.appendChild(tr);
            });
        }

        // ---- Add forms ----
        const careerForm = careersSec.querySelector("form");
        careerForm.addEventListener("submit", async e => {
            e.preventDefault();
            const title = document.getElementById("career-name").value.trim();
            const skills = document.getElementById("required-skills").value.trim();
            const level = capitalize(document.getElementById("required-level").value);
            const error = firstError([validate.title(title), validate.skillList(skills), validate.level(level)]);
            if (error) { showToast(error, "error"); return; }

            if (report(await api("careers.php", "add", { title: title, skills: skills, level: level }))) {
                careerForm.reset();
                loadCareers();
                refreshOverview();
            }
        });

        const projectForm = projectsSec.querySelector("form");
        projectForm.addEventListener("submit", async e => {
            e.preventDefault();
            const title = document.getElementById("project-title").value.trim();
            const skills = document.getElementById("project-skills").value.trim();
            const difficulty = capitalize(document.getElementById("project-difficulty").value);
            const link = document.getElementById("resource-link").value.trim();
            const error = firstError([
                validate.title(title), validate.skillList(skills),
                validate.level(difficulty), validate.url(link)
            ]);
            if (error) { showToast(error, "error"); return; }

            if (report(await api("projects.php", "add", { title: title, skills: skills, difficulty: difficulty, link: link }))) {
                projectForm.reset();
                loadProjects();
                refreshOverview();
            }
        });

        refreshOverview();
        loadStudents();
        loadCareers();
        loadProjects();
    }

    /* ----------------------------------------------------------------------
       5. START-UP: page guard, logout, run the controller of this page
       ---------------------------------------------------------------------- */
    const PROTECTED_PAGES = [
        "dashboard.html", "skills.html", "results.html",
        "projects.html", "progress.html", "admin.html"
    ];

    // Sends visitors who are not logged in (or not admins) away from private pages
    async function guardPage(page) {
        const info = await auth.me();
        const data = info.data;
        if (!data.authenticated || !data.user) {
            window.location.href = "login.html";
            return false;
        }
        if (page === "admin.html" && data.user.role !== "admin") {
            window.location.href = "dashboard.html";
            return false;
        }
        if (page !== "admin.html" && data.user.role === "admin") {
            window.location.href = "admin.html";
            return false;
        }
        return true;
    }

    document.addEventListener("DOMContentLoaded", async function () {
        const page = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();

        document.querySelectorAll("[data-logout]").forEach(link => {
            link.addEventListener("click", async e => {
                e.preventDefault();
                await auth.logout();
                window.location.href = "login.html";
            });
        });

        if (PROTECTED_PAGES.includes(page) && !(await guardPage(page))) return;

        initLoginPage();
        initDashboardPage();
        initSkillsPage();
        initResultsPage();
        initProjectsPage();
        initProgressPage();
        initAdminPage();
    });
})();
