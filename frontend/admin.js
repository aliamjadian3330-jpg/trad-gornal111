
"use strict";

/* =========================================
   محفل انصاری | پنل مدیریت
========================================= */

const API_URL = "http://localhost:5000/api";
const TOKEN_KEY = "token";

const token = localStorage.getItem(TOKEN_KEY);

const $ = (selector) => document.querySelector(selector);

function showAdminMessage(message, type = "error") {
    let box = $("#adminMessage");

    if (!box) {
        box = document.createElement("div");
        box.id = "adminMessage";
        box.className = "admin-message";
        $(".admin-main")?.prepend(box);
    }

    if (!box) return;

    box.textContent = message;
    box.className = `admin-message ${type}`;
    box.hidden = false;
}

async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            ...(options.body instanceof FormData
                ? {}
                : { "Content-Type": "application/json" }),
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const text = await response.text();
    let data = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error("پاسخ سرور قابل خواندن نیست.");
    }

    if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
        throw new Error("نشست شما منقضی شده است.");
    }

    if (!response.ok) {
        throw new Error(data.message || "خطا در ارتباط با سرور");
    }

    return data;
}

/* =========================================
   بررسی مدیر بودن کاربر
========================================= */

async function checkAdminAccess() {
    if (!token || token === "undefined") {
        window.location.replace("login.html");
        return false;
    }

    try {
        const result = await apiRequest("/users/me");
        const user = result.data?.user || result.data || result.user;

        if (!user || !["admin", "super_admin"].includes(user.role)) {
            alert("شما اجازه ورود به پنل مدیریت را ندارید.");
            window.location.replace("dashboard.html");
            return false;
        }

        const name = $("#adminName");
        if (name) name.textContent = user.full_name || "مدیر سایت";

        return true;
    } catch (error) {
        console.error("Admin access:", error);
        showAdminMessage(error.message);
        return false;
    }
}

/* =========================================
   آمار داشبورد
========================================= */

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = Number(value ?? 0).toLocaleString("fa-IR");
    }
}

async function loadDashboardStats() {
    try {
        const result = await apiRequest("/admin/dashboard/stats");
        const stats = result.data || {};

        setText("totalUsers", stats.total_users);
        setText("activeUsers", stats.active_users);
        setText("publishedContents", stats.published_contents);
        setText("totalContents", stats.total_contents);

        // آمار تکمیلی در صورت وجود محل نمایش
        setText("inactiveUsers", stats.inactive_users);
        setText("totalTasks", stats.total_tasks);
        setText("totalPolls", stats.total_polls);
        setText("totalVotes", stats.total_votes);

        const serverStatus = $("#serverStatus");
        const databaseStatus = $("#databaseStatus");

        if (serverStatus) serverStatus.textContent = "متصل";
        if (databaseStatus) databaseStatus.textContent = "متصل";

    } catch (error) {
        console.error("Dashboard stats:", error);

        if ($("#serverStatus")) {
            $("#serverStatus").textContent = "خطا";
        }

        if ($("#databaseStatus")) {
            $("#databaseStatus").textContent = "بررسی ناموفق";
        }

        showAdminMessage("دریافت آمار با خطا مواجه شد: " + error.message);
    }
}

/* =========================================
   تاریخ
========================================= */

function setupDate() {
    const date = $("#adminDate");

    if (date) {
        date.textContent = new Date().toLocaleDateString("fa-IR", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });
    }
}

/* =========================================
   جابه‌جایی بین بخش‌ها
========================================= */

function showSection(sectionName) {
    document.querySelectorAll(".admin-section").forEach(section => {
        section.classList.toggle(
            "active",
            section.id === `section-${sectionName}`
        );
    });

    document.querySelectorAll(".nav-item[data-section]").forEach(item => {
        item.classList.toggle(
            "active",
            item.dataset.section === sectionName
        );
    });

    const activeItem = document.querySelector(
        `.nav-item[data-section="${sectionName}"]`
    );

    const title = $("#pageTitle");

    if (title && activeItem) {
        title.textContent = activeItem.textContent.trim();
    }

    $("#adminSidebar")?.classList.remove("open");
}

function setupNavigation() {
    document.querySelectorAll(".nav-item[data-section]").forEach(item => {
        item.addEventListener("click", event => {
            event.preventDefault();
            showSection(item.dataset.section);
        });
    });

    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", () => {
            showSection(button.dataset.go);
        });
    });
}

/* =========================================
   منوی موبایل
========================================= */

function setupMobileMenu() {
    const toggle = $("#adminMenuToggle");
    const sidebar = $("#adminSidebar");

    if (!toggle || !sidebar) return;

    toggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

    document.addEventListener("click", event => {
        if (
            window.innerWidth <= 900 &&
            sidebar.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !toggle.contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }
    });
}

/* =========================================
   خروج مدیر
========================================= */

async function logoutAdmin() {
    try {
        await apiRequest("/auth/logout", {
            method: "POST"
        });
    } catch (error) {
        console.warn("Logout:", error.message);
    } finally {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
    }
}

function setupLogout() {
    $("#adminLogout")?.addEventListener("click", logoutAdmin);
}

/* =========================================
   شروع پنل
========================================= */

async function initializeAdmin() {
    setupDate();

    const allowed = await checkAdminAccess();
    if (!allowed) return;

    setupNavigation();
    setupMobileMenu();
    setupLogout();

    await loadDashboardStats();

    console.log("Mahfel Ansari Admin initialized.");
}

document.addEventListener("DOMContentLoaded", initializeAdmin);


// =====================================
// مدیریت ارسال اعلان‌ها
// =====================================

async function loadNotificationStudents() {
    const userGroup = document.getElementById("notificationUserGroup");
    const userSelect = document.getElementById("notificationUser");

    if (!userGroup || !userSelect) return;

    try {
        const result = await apiRequest("/admin/users");

        if (!result.success) {
            throw new Error(result.message || "دریافت فهرست دانشجویان ناموفق بود.");
        }

        const students = (result.data || []).filter(user =>
            user.role === "student" && user.is_active === true
        );

        userSelect.innerHTML = '<option value="">انتخاب دانشجو</option>';

        students.forEach(student => {
            const option = document.createElement("option");
            option.value = student.id;
            option.textContent = `${student.full_name} - ${student.phone}`;
            userSelect.appendChild(option);
        });

        if (students.length === 0) {
            userSelect.innerHTML = '<option value="">دانشجوی فعالی پیدا نشد</option>';
        }

    } catch (error) {
        console.error("Load students error:", error);
        userSelect.innerHTML = '<option value="">خطا در دریافت دانشجویان</option>';
    }
}

function setupAdminNotifications() {
    const form = document.getElementById("adminNotificationForm");
    if (!form) return;

    const targetSelect = document.getElementById("notificationTarget");
    const userGroup = document.getElementById("notificationUserGroup");
    const userSelect = document.getElementById("notificationUser");

    loadNotificationStudents();

    targetSelect.addEventListener("change", function () {
        const isIndividual = this.value === "user";
        userGroup.hidden = !isIndividual;
        userSelect.required = isIndividual;
    });

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const title = document.getElementById("notificationTitle").value.trim();
        const message = document.getElementById("notificationMessage").value.trim();
        const type = document.getElementById("notificationType").value;
        const targetType = targetSelect.value;
        const messageBox = document.getElementById("notificationFormMessage");
        const submitButton = form.querySelector('button[type="submit"]');

        if (!title || !message) {
            messageBox.textContent = "لطفاً عنوان و متن اطلاعیه را وارد کنید.";
            return;
        }

        if (targetType === "user" && !userSelect.value) {
            messageBox.textContent = "لطفاً یک دانشجو انتخاب کنید.";
            messageBox.style.color = "#dc3545";
            return;
        }

        const payload = {
            title,
            message,
            type,
            target_type: targetType
        };

        if (targetType === "user") {
            payload.target_user_id = Number(userSelect.value);
        }

        submitButton.disabled = true;
        submitButton.textContent = "در حال ارسال...";
        messageBox.textContent = "";

        try {
            const result = await apiRequest("/notifications", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            if (!result.success) {
                throw new Error(result.message || "ارسال اطلاعیه ناموفق بود.");
            }

            messageBox.textContent = targetType === "all"
                ? "اطلاعیه با موفقیت برای همه کاربران ارسال شد."
                : "اطلاعیه با موفقیت برای دانشجوی انتخاب‌شده ارسال شد.";

            messageBox.style.color = "#16834a";
            form.reset();
            userGroup.hidden = true;
            userSelect.required = false;

            if (typeof loadAdminNotificationHistory === "function") {
                loadAdminNotificationHistory();
            }

        } catch (error) {
            console.error("Notification error:", error);
            messageBox.textContent = error.message || "خطا در ارسال اطلاعیه.";
            messageBox.style.color = "#dc3545";
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "ارسال اطلاعیه";
        }
    });
}

document.addEventListener("DOMContentLoaded", setupAdminNotifications);



// =====================================
// تاریخچه اعلان‌های ارسال‌شده
// =====================================

async function loadAdminNotificationHistory() {
    const list = document.getElementById("adminNotificationsList");
    if (!list) return;

    list.innerHTML = '<p class="history-loading">در حال دریافت تاریخچه...</p>';

    try {
        const result = await apiRequest("/notifications/admin/history");

        if (!result.success) {
            throw new Error(result.message || "دریافت تاریخچه ناموفق بود.");
        }

        const notifications = result.data || [];

        if (notifications.length === 0) {
            list.innerHTML = '<p class="history-empty">هنوز اطلاعیه‌ای ارسال نشده است.</p>';
            return;
        }

        list.innerHTML = notifications.map(item => `
            <article class="admin-notification-item">
                <div class="admin-notification-top">
                    <h3>${escapeAdminNotificationText(item.title)}</h3>
                    <span>${new Date(item.created_at).toLocaleDateString("fa-IR")}</span>
                </div>

                <p>${escapeAdminNotificationText(item.message)}</p>

                <div class="admin-notification-meta">
                    <span>فرستنده: ${escapeAdminNotificationText(item.sender_name || "مدیریت")}</span>
                    <span>گیرندگان: ${Number(item.recipients_count || 0).toLocaleString("fa-IR")} نفر</span>
                </div>

                <div class="admin-notification-actions">
                    <button
                        type="button"
                        class="delete-notification-btn"
                        data-notification-id="${Number(item.id)}"
                    >
                        حذف اعلان
                    </button>
                </div>
            </article>
        `).join("");

    } catch (error) {
        console.error("خطا در دریافت تاریخچه اعلان‌ها:", error);
        list.innerHTML = '<p class="history-error">دریافت تاریخچه با خطا مواجه شد.</p>';
    }
}

function escapeAdminNotificationText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function setupAdminNotificationHistory() {
    const refreshButton = document.getElementById("refreshNotificationHistory");

    refreshButton?.addEventListener("click", loadAdminNotificationHistory);

    loadAdminNotificationHistory();
}

document.addEventListener("DOMContentLoaded", setupAdminNotificationHistory);



// ===============================
// مدیریت کاربران
// ===============================

let adminUsersList = [];

async function loadAdminUsers() {
    const tbody = document.getElementById("usersTableBody");
    const message = document.getElementById("usersMessage");

    if (!tbody) return;

    tbody.innerHTML = `
        <tr><td colspan="7">در حال دریافت کاربران...</td></tr>
    `;

    try {
        const result = await apiRequest("/admin/users");

        if (!result.success) {
            throw new Error(result.message || "دریافت کاربران ناموفق بود.");
        }

        adminUsersList = result.data || [];
        renderAdminUsers();

    } catch (error) {
        console.error("Load admin users error:", error);
        tbody.innerHTML = `
            <tr><td colspan="7">خطا در دریافت فهرست کاربران</td></tr>
        `;
        if (message) message.textContent = error.message;
    }
}

function renderAdminUsers() {
    const tbody = document.getElementById("usersTableBody");
    const emptyState = document.getElementById("usersEmptyState");

    if (!tbody) return;

    const search = document.getElementById("userSearch").value.trim().toLowerCase();
    const role = document.getElementById("userRoleFilter").value;
    const status = document.getElementById("userStatusFilter").value;

    const roleNames = {
        student: "دانشجو",
        moderator: "ناظر",
        admin: "مدیر",
        super_admin: "مدیر ارشد"
    };

    const filteredUsers = adminUsersList.filter(user => {
        const matchesSearch =
            (user.full_name || "").toLowerCase().includes(search) ||
            (user.phone || "").includes(search);

        const matchesRole = role === "all" || user.role === role;

        const matchesStatus =
            status === "all" ||
            (status === "active" && user.is_active) ||
            (status === "inactive" && !user.is_active);

        return matchesSearch && matchesRole && matchesStatus;
    });

    tbody.innerHTML = "";

    if (emptyState) {
        emptyState.hidden = filteredUsers.length !== 0;
    }

    filteredUsers.forEach(user => {
        const tr = document.createElement("tr");

        const values = [
            user.full_name || "-",
            user.phone || "-",
            user.university || "-",
            user.major || "-",
            roleNames[user.role] || user.role,
            user.is_active ? "فعال" : "غیرفعال"
        ];

        values.forEach(value => {
            const td = document.createElement("td");
            td.textContent = value;
            tr.appendChild(td);
        });


const actionCell = document.createElement("td");

const statusButton = document.createElement("button");
statusButton.type = "button";
statusButton.textContent = user.is_active ? "غیرفعال کردن" : "فعال کردن";
statusButton.className = user.is_active
    ? "user-status-btn deactivate"
    : "user-status-btn activate";

statusButton.addEventListener("click", () => {
    changeAdminUserStatus(user.id, !user.is_active);
});



actionCell.appendChild(statusButton);

const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "ویرایش";
editButton.className = "user-status-btn edit";

editButton.addEventListener("click", () => {
    openEditUserModal(user.id);
});


actionCell.appendChild(editButton);

// دکمه تغییر نقش
const roleButton = document.createElement("button");
roleButton.type = "button";
roleButton.textContent = "تغییر نقش";
roleButton.className = "user-status-btn edit";

roleButton.addEventListener("click", () => {
    openChangeUserRole(user.id);
});

actionCell.appendChild(roleButton);

// دکمه حذف دائمی عضو
const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.textContent = "حذف دائمی";
deleteButton.className = "user-delete-btn";

deleteButton.addEventListener("click", async () => {
    const confirmed = confirm(
        `آیا از حذف دائمی حساب «${user.full_name}» مطمئن هستید؟\n\n` +
        "پست‌ها، استوری‌ها، پیام‌ها، تکالیف و اطلاعات وابسته این کاربر نیز حذف خواهند شد.\n" +
        "این عملیات قابل بازگشت نیست."
    );

    if (!confirmed) return;

    try {
        const result = await apiRequest(`/admin/users/${user.id}`, {
            method: "DELETE"
        });

        if (!result.success) {
            throw new Error(result.message || "حذف کاربر ناموفق بود.");
        }

        alert("حساب کاربر با موفقیت حذف شد.");
        await loadAdminUsers();

    } catch (error) {
        console.error("Delete user error:", error);
        alert(error.message || "خطا در حذف کاربر.");
    }
});

actionCell.appendChild(deleteButton);

tr.appendChild(actionCell);


        tbody.appendChild(tr);
    });
}

function setupAdminUsers() {
    const search = document.getElementById("userSearch");
    const role = document.getElementById("userRoleFilter");
    const status = document.getElementById("userStatusFilter");
    const refresh = document.getElementById("refreshUsers");

    if (!search || !role || !status || !refresh) return;

    search.addEventListener("input", renderAdminUsers);
    role.addEventListener("change", renderAdminUsers);
    status.addEventListener("change", renderAdminUsers);
    refresh.addEventListener("click", loadAdminUsers);

    loadAdminUsers();
}



async function changeAdminUserStatus(userId, isActive) {
    const confirmed = confirm(
        isActive
            ? "آیا از فعال کردن حساب این کاربر مطمئن هستید؟"
            : "آیا از غیرفعال کردن حساب این کاربر مطمئن هستید؟"
    );

    if (!confirmed) return;

    try {
        const result = await apiRequest(`/admin/users/${userId}/status`, {
            method: "PATCH",
            body: JSON.stringify({
                is_active: isActive
            })
        });

        if (!result.success) {
            throw new Error(result.message || "تغییر وضعیت حساب ناموفق بود.");
        }

        alert(result.message);
        await loadAdminUsers();

    } catch (error) {
        console.error("Change user status error:", error);
        alert(error.message || "خطا در تغییر وضعیت حساب کاربر.");
    }
}



document.addEventListener("DOMContentLoaded", setupAdminUsers);




function openEditUserModal(userId) {
    const user = adminUsersList.find(item => String(item.id) === String(userId));
    if (!user) return;

    document.getElementById("editUserId").value = user.id;
    document.getElementById("editUserName").value = user.full_name || "";
    document.getElementById("editUserUniversity").value = user.university || "";
    document.getElementById("editUserCampus").value = user.campus || "";
    document.getElementById("editUserMajor").value = user.major || "";
    document.getElementById("editUserEntranceYear").value = user.entrance_year || "";

    document.getElementById("editUserMessage").textContent = "";
    document.getElementById("editUserModal").hidden = false;
}

function closeEditUserModal() {
    document.getElementById("editUserModal").hidden = true;
}

function setupEditUserForm() {
    const form = document.getElementById("editUserForm");
    const modal = document.getElementById("editUserModal");

    if (!form || !modal) return;

    document.getElementById("closeEditUserModal")
        .addEventListener("click", closeEditUserModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeEditUserModal();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const userId = document.getElementById("editUserId").value;
        const message = document.getElementById("editUserMessage");
        const button = document.getElementById("saveUserChanges");

        const entranceYearValue =
            document.getElementById("editUserEntranceYear").value.trim();

        const payload = {
            full_name: document.getElementById("editUserName").value.trim(),
            university: document.getElementById("editUserUniversity").value.trim(),
            campus: document.getElementById("editUserCampus").value.trim(),
            major: document.getElementById("editUserMajor").value.trim()
        };

        if (entranceYearValue) {
            payload.entrance_year = Number(entranceYearValue);
        }

        button.disabled = true;
        button.textContent = "در حال ذخیره...";

        try {
            const result = await apiRequest(`/admin/users/${userId}`, {
                method: "PATCH",
                body: JSON.stringify(payload)
            });

            if (!result.success) {
                throw new Error(result.message || "ویرایش اطلاعات ناموفق بود.");
            }

            message.style.color = "#16834a";
            message.textContent = "اطلاعات کاربر با موفقیت ویرایش شد.";

            await loadAdminUsers();

            setTimeout(closeEditUserModal, 700);

        } catch (error) {
            message.style.color = "#dc3545";
            message.textContent = error.message || "خطا در ذخیره اطلاعات.";
        } finally {
            button.disabled = false;
            button.textContent = "ذخیره تغییرات";
        }
    });
}

document.addEventListener("DOMContentLoaded", setupEditUserForm);



// ===============================
// تغییر نقش کاربران
// ===============================

function openChangeUserRole(userId) {
    const user = adminUsersList.find(
        item => String(item.id) === String(userId)
    );

    if (!user) return;

    document.getElementById("changeRoleUserId").value = user.id;
    document.getElementById("changeRoleUserName").value = user.full_name;
    document.getElementById("changeRoleSelect").value = user.role;

    document.getElementById("changeRoleMessage").textContent = "";
    document.getElementById("changeRoleModal").hidden = false;
}

function closeChangeRoleModal() {
    document.getElementById("changeRoleModal").hidden = true;
}

function setupChangeUserRole() {
    const form = document.getElementById("changeRoleForm");
    const modal = document.getElementById("changeRoleModal");

    if (!form || !modal) return;

    document.getElementById("closeChangeRoleModal")
        .addEventListener("click", closeChangeRoleModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeChangeRoleModal();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const userId = document.getElementById("changeRoleUserId").value;
        const role = document.getElementById("changeRoleSelect").value;
        const message = document.getElementById("changeRoleMessage");
        const button = document.getElementById("saveUserRole");

        button.disabled = true;
        button.textContent = "در حال ذخیره...";

        try {
            const result = await apiRequest(`/admin/users/${userId}/role`, {
                method: "PATCH",
                body: JSON.stringify({ role })
            });

            if (!result.success) {
                throw new Error(result.message || "تغییر نقش ناموفق بود.");
            }

            message.style.color = "#16834a";
            message.textContent = "نقش کاربر با موفقیت تغییر کرد.";

            await loadAdminUsers();

            setTimeout(closeChangeRoleModal, 700);

        } catch (error) {
            message.style.color = "#dc3545";
            message.textContent = error.message || "خطا در تغییر نقش کاربر.";
        } finally {
            button.disabled = false;
            button.textContent = "ذخیره نقش جدید";
        }
    });
}

document.addEventListener("DOMContentLoaded", setupChangeUserRole);


document.getElementById("adminNotificationsList")?.addEventListener("click", async function(event) {
    const button = event.target.closest(".delete-notification-btn");

    if (!button) return;

    const notificationId = button.dataset.notificationId;

    if (!confirm("آیا مطمئن هستید که می‌خواهید این اعلان را حذف کنید؟ این کار برای همه گیرندگان اعمال می‌شود.")) {
        return;
    }

    button.disabled = true;
    button.textContent = "در حال حذف...";

    try {
        const result = await apiRequest(`/notifications/admin/${notificationId}`, {
            method: "DELETE"
        });

        if (!result.success) {
            throw new Error(result.message || "حذف اعلان ناموفق بود.");
        }

        await loadAdminNotificationHistory();

        alert("اعلان با موفقیت حذف شد.");

    } catch (error) {
        console.error("Delete notification error:", error);
        alert(error.message || "خطا در حذف اعلان.");
        button.disabled = false;
        button.textContent = "حذف اعلان";
    }
});
