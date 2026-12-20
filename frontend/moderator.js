
const API_URL = "http://localhost:5000/api";
const TOKEN_KEY = "token";

// ارتباط با API
async function apiRequest(endpoint, options = {}) {
    const currentToken = localStorage.getItem(TOKEN_KEY);

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(currentToken
                ? { Authorization: `Bearer ${currentToken}` }
                : {}),
            ...options.headers
        }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || "خطا در ارتباط با سرور");
    }

    return result;
}


// بررسی دسترسی ناظر
async function checkModeratorAccess() {
    const currentToken = localStorage.getItem(TOKEN_KEY);

    if (!currentToken || currentToken === "undefined") {
        window.location.replace("login.html");
        return false;
    }

    try {
        const result = await apiRequest("/users/me");
        const user = result.data?.user || result.data || result.user;

        if (!user || !["moderator", "admin", "super_admin"].includes(user.role)) {
            alert("شما اجازه ورود به پنل نظارت را ندارید.");
            window.location.replace("dashboard.html");
            return false;
        }

        const name = document.getElementById("moderatorName");

        if (name) {
            name.textContent = user.full_name || "ناظر سایت";
        }

        return true;

    } catch (error) {
        console.error("Moderator access error:", error);
        alert("امکان بررسی دسترسی وجود ندارد. لطفاً دوباره وارد شوید.");

        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");

        return false;
    }
}


// تنظیم تاریخ
function setupModeratorDate() {
    const date = document.getElementById("moderatorDate");

    if (date) {
        date.textContent = new Date().toLocaleDateString("fa-IR", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });
    }
}


// جابه‌جایی بین بخش‌ها
function setupModeratorNavigation() {
    const navItems = document.querySelectorAll(".nav-item[data-section]");

    navItems.forEach(item => {
        item.addEventListener("click", event => {
            event.preventDefault();

            const sectionName = item.dataset.section;

            document.querySelectorAll(".moderator-section").forEach(section => {
                section.classList.toggle(
                    "active",
                    section.id === `section-${sectionName}`
                );
            });

            navItems.forEach(nav => {
                nav.classList.toggle("active", nav === item);
            });

            const pageTitle = document.getElementById("pageTitle");

            if (pageTitle) {
                pageTitle.textContent = item.textContent.trim();
            }

            document.getElementById("moderatorSidebar")
                ?.classList.remove("open");
        });
    });
}


// منوی موبایل
function setupModeratorMobileMenu() {
    const toggle = document.getElementById("moderatorMenuToggle");
    const sidebar = document.getElementById("moderatorSidebar");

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


// خروج از حساب
async function moderatorLogout() {
    try {
        await apiRequest("/auth/logout", {
            method: "POST"
        });
    } catch (error) {
        console.warn("Logout error:", error.message);
    } finally {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
    }
}


// دریافت گزارش‌های کاربران
async function loadModeratorReports() {
    const container = document.getElementById("moderatorReportsList");

    if (!container) return;

    container.textContent = "در حال دریافت گزارش‌ها...";

    try {
        const result = await apiRequest("/reports/posts");
        const reports = result.data || [];

        container.replaceChildren();

        if (!reports.length) {
            container.textContent = "هنوز گزارشی ثبت نشده است.";
        }

        reports.forEach(report => {
            const card = document.createElement("article");
            card.className = "moderator-report-card";

            const title = document.createElement("h3");
            title.textContent = `گزارش پست شماره ${report.post_id}`;

            const reporter = document.createElement("p");
            reporter.textContent =
                `گزارش‌دهنده: ${report.reporter_name || "نامشخص"}`;

            const owner = document.createElement("p");
            owner.textContent =
                `صاحب پست: ${report.post_owner_name || "کاربر نامشخص"}`;

            const reasons = {
                spam: "هرزنامه",
                abuse: "توهین و آزار",
                inappropriate: "محتوای نامناسب",
                false_information: "اطلاعات نادرست",
                other: "سایر موارد"
            };

            const reason = document.createElement("p");
            reason.textContent =
                `دلیل: ${reasons[report.reason] || report.reason}`;

            const description = document.createElement("p");
            description.textContent =
                `توضیحات: ${report.description || "بدون توضیحات"}`;

            const content = document.createElement("p");
            content.textContent =
                `متن پست: ${report.post_content || "بدون متن"}`;

            const statuses = {
                pending: "در انتظار بررسی",
                reviewed: "بررسی‌شده",
                dismissed: "ردشده"
            };

            const status = document.createElement("p");
            status.textContent =
                `وضعیت: ${statuses[report.status] || report.status}`;

            card.append(
                title,
                reporter,
                owner,
                reason,
                description,
                content,
                status
            );

            if (report.status === "pending") {
                const actions = document.createElement("div");
                actions.className = "moderator-report-actions";

                const reviewButton = document.createElement("button");
                reviewButton.type = "button";
                reviewButton.textContent = "تأیید بررسی";

                reviewButton.addEventListener("click", () => {
                    reviewModeratorReport(report.id, "reviewed");
                });

                const dismissButton = document.createElement("button");
                dismissButton.type = "button";
                dismissButton.textContent = "رد گزارش";

                dismissButton.addEventListener("click", () => {
                    reviewModeratorReport(report.id, "dismissed");
                });

                actions.append(reviewButton, dismissButton);
                card.appendChild(actions);
            }

            container.appendChild(card);
        });

        const pending = reports.filter(
            report => report.status === "pending"
        ).length;

        const reviewed = reports.filter(
            report => report.status !== "pending"
        ).length;

        const newReports = document.getElementById("newReports");
        const reviewedReports = document.getElementById("reviewedReports");

        if (newReports) newReports.textContent = pending;
        if (reviewedReports) reviewedReports.textContent = reviewed;

    } catch (error) {
        console.error("خطا در دریافت گزارش‌ها:", error);
        container.textContent =
            error.message || "دریافت گزارش‌ها با خطا مواجه شد.";
    }
}


// ثبت نتیجه بررسی گزارش
async function reviewModeratorReport(reportId, status) {
    const message = status === "reviewed"
        ? "آیا بررسی این گزارش را تأیید می‌کنید؟"
        : "آیا می‌خواهید این گزارش را رد کنید؟";

    if (!confirm(message)) return;

    try {
        await apiRequest(`/reports/posts/${reportId}/review`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });

        alert("نتیجه بررسی ثبت شد.");

        await loadModeratorReports();
        await loadModeratorHistory();

    } catch (error) {
        console.error("خطا در ثبت نتیجه:", error);
        alert(error.message || "ثبت نتیجه با خطا مواجه شد.");
    }
}


// دریافت سوابق فعالیت
async function loadModeratorHistory() {
    const container = document.getElementById("moderatorHistoryList");

    if (!container) return;

    container.textContent = "در حال دریافت سوابق فعالیت...";

    try {
        const result = await apiRequest("/reports/activity");
        const logs = result.data || [];

        container.replaceChildren();

        if (!logs.length) {
            container.textContent = "هنوز فعالیتی ثبت نشده است.";
            return;
        }

        const actionText = {
            report_reviewed: "تأیید بررسی گزارش",
            report_dismissed: "رد گزارش",
            post_hidden: "مخفی کردن پست",
            post_published: "انتشار دوباره پست"
        };

        logs.forEach(log => {
            const card = document.createElement("article");
            card.className = "moderator-history-card";

            const title = document.createElement("h3");
            title.textContent = actionText[log.action] || log.action;

            const moderator = document.createElement("p");
            moderator.textContent =
                `ناظر: ${log.moderator_name || "نامشخص"}`;

            const description = document.createElement("p");
            description.textContent = log.description || "";

            const time = document.createElement("small");
            time.textContent = new Date(log.created_at)
                .toLocaleString("fa-IR");

            card.append(title, moderator, description, time);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("خطا در دریافت سوابق:", error);
        container.textContent =
            error.message || "دریافت سوابق با خطا مواجه شد.";
    }
}


// دریافت پست‌ها برای بررسی
async function loadModeratorContent() {
    const container = document.getElementById("moderatorContentList");

    if (!container) return;

    container.textContent = "در حال دریافت پست‌ها...";

    try {
        const result = await apiRequest("/posts/moderation");
        const posts = result.data || [];

        container.replaceChildren();

        if (!posts.length) {
            container.textContent = "هنوز پستی برای بررسی وجود ندارد.";
            return;
        }

        posts.forEach(post => {
            const card = document.createElement("article");
            card.className = "moderator-content-card";

            const title = document.createElement("h3");
            title.textContent = `پست شماره ${post.id}`;

            const author = document.createElement("p");
            author.textContent =
                `نویسنده: ${post.author_name || "نامشخص"}`;

            const content = document.createElement("p");
            content.textContent =
                post.content || "این پست متن ندارد.";

            card.append(title, author, content);

            if (post.media_url) {
                const mediaUrl = new URL(
                    post.media_url,
                    "http://localhost:5000"
                ).href;

                if (post.media_type === "image") {
                    const image = document.createElement("img");
                    image.src = mediaUrl;
                    image.alt = "رسانه پست";
                    image.loading = "lazy";
                    image.className = "moderator-post-media";
                    card.appendChild(image);

                } else if (post.media_type === "video") {
                    const video = document.createElement("video");
                    video.src = mediaUrl;
                    video.controls = true;
                    video.preload = "metadata";
                    video.className = "moderator-post-media";
                    card.appendChild(video);
                }
            }

            const status = document.createElement("span");

            status.className = post.status === "hidden"
                ? "content-status hidden"
                : "content-status published";

            status.textContent = post.status === "hidden"
                ? "مخفی‌شده"
                : "منتشرشده";

            const actions = document.createElement("div");
            actions.className = "moderator-content-actions";

            const button = document.createElement("button");
            button.type = "button";

            if (post.status === "hidden") {
                button.textContent = "انتشار دوباره";
                button.addEventListener("click", () => {
                    changeModeratorPostStatus(post.id, "published", button);
                });
            } else {
                button.textContent = "مخفی کردن پست";
                button.addEventListener("click", () => {
                    changeModeratorPostStatus(post.id, "hidden", button);
                });
            }

            actions.appendChild(button);
            card.append(status, actions);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("خطا در دریافت پست‌ها:", error);
        container.textContent =
            error.message || "دریافت پست‌ها با خطا مواجه شد.";
    }
}


// مخفی کردن یا انتشار دوباره پست
async function changeModeratorPostStatus(postId, status, button) {
    let reason = "";

    if (status === "hidden") {
        reason = prompt("دلیل مخفی کردن این پست را بنویسید:");

        if (!reason || !reason.trim()) {
            alert("ثبت دلیل الزامی است.");
            return;
        }
    }

    const message = status === "hidden"
        ? "آیا از مخفی کردن این پست مطمئن هستید؟"
        : "آیا می‌خواهید این پست دوباره منتشر شود؟";

    if (!confirm(message)) return;

    if (button) {
        button.disabled = true;
        button.textContent = "در حال ثبت...";
    }

    try {
        await apiRequest(`/posts/${postId}/moderate`, {
            method: "PATCH",
            body: JSON.stringify({
                status,
                reason
            })
        });

        alert("وضعیت پست با موفقیت تغییر کرد.");

        await loadModeratorContent();
        await loadModeratorHistory();

    } catch (error) {
        console.error("خطا در تغییر وضعیت پست:", error);
        alert(error.message || "تغییر وضعیت پست انجام نشد.");

        if (button) {
            button.disabled = false;
            button.textContent = status === "hidden"
                ? "مخفی کردن پست"
                : "انتشار دوباره";
        }
    }
}


// راه‌اندازی پنل ناظر
async function initializeModerator() {
    setupModeratorDate();

    const allowed = await checkModeratorAccess();

    if (!allowed) return;

    setupModeratorNavigation();
    setupModeratorMobileMenu();

    document.getElementById("moderatorLogout")
        ?.addEventListener("click", moderatorLogout);

    await loadModeratorReports();
    await loadModeratorHistory();
    await loadModeratorContent();

    console.log("Mahfel Ansari Moderator initialized.");
}

document.addEventListener("DOMContentLoaded", initializeModerator);
