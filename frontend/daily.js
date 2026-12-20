
document.addEventListener("DOMContentLoaded", function () {

    // ==============================
    // تنظیمات اولیه
    // ==============================

    const API_BASE = "http://localhost:5000/api";

    // ==============================
    // نمایش تاریخ روز
    // ==============================

    const todayDate = document.getElementById("todayDate");

    if (todayDate) {
        todayDate.textContent = new Intl.DateTimeFormat("fa-IR", {
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long"
        }).format(new Date());
    }

    // ==============================
    // منوی موبایل
    // ==============================

    const menuBtn = document.getElementById("menuBtn");
    const mobileMenu = document.getElementById("mobileMenu");

    if (menuBtn && mobileMenu) {
        const menuIcon = menuBtn.querySelector("i");

        function openMobileMenu() {
            mobileMenu.hidden = false;
            mobileMenu.classList.add("open");

            if (menuIcon) {
                menuIcon.classList.remove("fa-bars");
                menuIcon.classList.add("fa-xmark");
            }

            menuBtn.setAttribute("aria-expanded", "true");
        }

        function closeMobileMenu() {
            mobileMenu.classList.remove("open");
            mobileMenu.hidden = true;

            if (menuIcon) {
                menuIcon.classList.remove("fa-xmark");
                menuIcon.classList.add("fa-bars");
            }

            menuBtn.setAttribute("aria-expanded", "false");
        }

        menuBtn.addEventListener("click", function () {
            if (mobileMenu.hidden) {
                openMobileMenu();
            } else {
                closeMobileMenu();
            }
        });

        mobileMenu.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", closeMobileMenu);
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeMobileMenu();
            }
        });
    }

    // ==============================
    // نمایش پاسخ معما
    // ==============================

    const showAnswerBtn = document.getElementById("showAnswerBtn");
    const answerBox = document.getElementById("answerBox");

    if (showAnswerBtn && answerBox) {
        showAnswerBtn.addEventListener("click", function () {
            const isOpen = answerBox.hidden;

            answerBox.hidden = !isOpen;
            answerBox.classList.toggle("show", isOpen);

            showAnswerBtn.setAttribute("aria-expanded", String(isOpen));

            showAnswerBtn.innerHTML = isOpen
                ? 'مخفی کردن پاسخ <i class="fa-solid fa-eye-slash"></i>'
                : 'مشاهده پاسخ <i class="fa-solid fa-arrow-left"></i>';
        });
    }

    // ==============================
    // پنل‌های مطالب ثابت
    // ==============================

    const readButtons = document.querySelectorAll("[data-modal]");
    const contentPanels = document.querySelectorAll(".content-panel");

    readButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            const targetId = button.getAttribute("data-modal");
            const targetPanel = document.getElementById(targetId);

            if (!targetPanel) return;

            const isOpen = !targetPanel.hidden;

            contentPanels.forEach(function (panel) {
                panel.classList.remove("show");
                panel.hidden = true;
            });

            if (!isOpen) {
                targetPanel.hidden = false;
                targetPanel.classList.add("show");

                targetPanel.scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            }
        });
    });

    // ==============================
    // دریافت مطالب روزانه از بک‌اند
    // ==============================

    async function loadDailyContent() {
        const contentList = document.getElementById("dailyContentList");

        if (!contentList) return;

        try {
            contentList.innerHTML = `
                <div class="content-loading">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>در حال دریافت مطالب روزانه...</p>
                </div>
            `;

            const response = await fetch(`${API_BASE}/content`);

            if (!response.ok) {
                throw new Error("دریافت مطالب با خطا مواجه شد.");
            }

            const result = await response.json();

            // مرتب‌سازی از جدیدترین به قدیمی‌ترین
            const contents = (result.data || []).sort((a, b) => {
                return new Date(b.published_at || 0) -
                    new Date(a.published_at || 0);
            });

            // نام فارسی دسته‌بندی‌ها
            const categoryNames = {
                education: "آموزشی",
                motivation: "انگیزشی",
                psychology: "روان‌شناسی",
                experience: "تجربه معلمی",
                knowledge: "دانستنی‌ها",
                puzzle: "معما و سرگرمی"
            };

            // آیکون دسته‌بندی‌ها
            const categoryIcons = {
                education: "fa-chalkboard-user",
                motivation: "fa-heart",
                psychology: "fa-brain",
                experience: "fa-user-tie",
                knowledge: "fa-lightbulb",
                puzzle: "fa-puzzle-piece"
            };

            // ==============================
            // نمایش کارت‌های مطالب
            // ==============================

            function renderDailyContents(items) {

                if (items.length === 0) {
                    contentList.innerHTML = `
                        <div class="content-loading">
                            <i class="fa-regular fa-folder-open"></i>
                            <p>در این دسته هنوز مطلبی منتشر نشده است.</p>

                            <button type="button"
                                    class="read-btn"
                                    id="showAllContents">
                                نمایش همه مطالب
                            </button>
                        </div>
                    `;

                    document.getElementById("showAllContents")
                        ?.addEventListener("click", function () {
                            renderDailyContents(contents);
                        });

                    return;
                }

                contentList.innerHTML = items.map(item => {

                    const category = item.category || "knowledge";

                    const categoryName =
                        categoryNames[category] || "مطالب روزانه";

                    const categoryIcon =
                        categoryIcons[category] || "fa-book-open";

                    const imageHTML = item.image_url
                        ? `
                            <img
                                src="${escapeHTML(
                                    item.image_url.startsWith("http")
                                        ? item.image_url
                                        : `http://localhost:5000${item.image_url}`
                                )}"
                                alt="${escapeHTML(item.title)}"
                                loading="lazy"
                                onerror="
                                    this.style.display='none';
                                    this.nextElementSibling.style.display='block';
                                "
                            >

                            <i class="fa-solid ${categoryIcon} image-fallback"
                               style="display:none"></i>
                        `
                        : `
                            <i class="fa-solid ${categoryIcon}"></i>
                        `;

                    const preview = String(item.content || "");

                    return `
                        <article class="daily-card">

                            <div class="card-cover">

                                ${imageHTML}

                                <span class="card-tag">
                                    ${escapeHTML(categoryName)}
                                </span>

                            </div>

                            <div class="card-body">

                                <div class="card-meta">

                                    <span>
                                        <i class="fa-regular fa-calendar"></i>
                                        ${formatDailyDate(item.published_at)}
                                    </span>

                                    <span>مطالب روزانه</span>

                                </div>

                                <h3>
                                    ${escapeHTML(item.title)}
                                </h3>

                                <p class="content-preview">
                                    ${escapeHTML(
                                        preview.length > 150
                                            ? preview.slice(0, 150) + "..."
                                            : preview
                                    )}
                                </p>

                                <button
                                    class="read-btn view-content-btn"
                                    type="button"
                                    data-content-id="${escapeHTML(item.id)}">

                                    مطالعه کامل مطلب

                                    <i class="fa-solid fa-arrow-left"></i>

                                </button>

                            </div>

                        </article>
                    `;
                }).join("");
            }

            // ==============================
            // فیلتر دسته‌بندی‌ها
            // ==============================

            const categoryLinks =
                document.querySelectorAll(".category-item");

            categoryLinks.forEach(function (link) {

                link.addEventListener("click", function (event) {

                    const href = this.getAttribute("href") || "";

                    const targetId = href.replace("#", "");

                    const categoryMap = {
                        education: "education",
                        "daily-puzzle": "puzzle",
                        motivation: "motivation",
                        psychology: "psychology",
                        experience: "experience",
                        knowledge: "knowledge"
                    };

                    const selectedCategory = categoryMap[targetId];

                    if (!selectedCategory) return;

                    event.preventDefault();

                    const filteredContents = contents.filter(item => {
                        return item.category === selectedCategory;
                    });

                    renderDailyContents(filteredContents);

                    document.getElementById("today-content")
                        ?.scrollIntoView({
                            behavior: "smooth",
                            block: "start"
                        });

                });

            });

            // ==============================
            // نمایش همه مطالب در ابتدا
            // ==============================

            renderDailyContents(contents);

            // ==============================
            // مطالعه کامل مطلب در پنجره
            // ==============================

            contentList.addEventListener("click", function (event) {

                const button = event.target.closest(".view-content-btn");

                if (!button) return;

                const contentId = button.dataset.contentId;

                const selectedContent = contents.find(item => {
                    return String(item.id) === String(contentId);
                });

                if (!selectedContent) return;

                // حذف پنجره قبلی در صورت وجود
                const oldModal =
                    document.getElementById("dailyContentModal");

                if (oldModal) {
                    oldModal.remove();
                }

                const categoryName =
                    categoryNames[selectedContent.category] ||
                    "مطالب روزانه";

                const modal = document.createElement("div");

                modal.id = "dailyContentModal";
                modal.className = "daily-modal";

                modal.innerHTML = `
                    <div class="daily-modal-content"
                         role="dialog"
                         aria-modal="true"
                         aria-labelledby="dailyModalTitle">

                        <button
                            type="button"
                            class="daily-modal-close"
                            aria-label="بستن">

                            <i class="fa-solid fa-xmark"></i>

                        </button>

                        <span class="section-label">
                            ${escapeHTML(categoryName)}
                        </span>

                        <h2 id="dailyModalTitle">
                            ${escapeHTML(selectedContent.title)}
                        </h2>

                        <p>
                            ${escapeHTML(selectedContent.content)}
                        </p>

                        <div class="card-meta">
                            <span>
                                <i class="fa-regular fa-calendar"></i>
                                ${formatDailyDate(selectedContent.published_at)}
                            </span>
                        </div>

                    </div>
                `;

                document.body.appendChild(modal);

                const closeButton =
                    modal.querySelector(".daily-modal-close");

                closeButton.focus();

                function closeModal() {
                    modal.remove();

                    document.removeEventListener(
                        "keydown",
                        handleEscape
                    );

                    button.focus();
                }

                function handleEscape(event) {
                    if (event.key === "Escape") {
                        closeModal();
                    }
                }

                closeButton.addEventListener("click", closeModal);

                modal.addEventListener("click", function (event) {
                    if (event.target === modal) {
                        closeModal();
                    }
                });

                document.addEventListener("keydown", handleEscape);

            });

        } catch (error) {

            console.error("خطا در دریافت مطالب:", error);

            contentList.innerHTML = `
                <div class="content-loading">

                    <i class="fa-solid fa-triangle-exclamation"></i>

                    <p>
                        دریافت مطالب با مشکل مواجه شد.
                        لطفاً دوباره تلاش کن.
                    </p>

                    <button
                        type="button"
                        id="retryDailyContent"
                        class="read-btn">

                        تلاش دوباره

                    </button>

                </div>
            `;

            document.getElementById("retryDailyContent")
                ?.addEventListener("click", loadDailyContent);

        }
    }

    // ==============================
    // جلوگیری از تزریق HTML
    // ==============================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[char];
        });
    }

    // ==============================
    // تبدیل تاریخ به شمسی
    // ==============================

    function formatDailyDate(date) {

        if (!date) {
            return "تاریخ نامشخص";
        }

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "تاریخ نامشخص";
        }

        return new Intl.DateTimeFormat("fa-IR", {
            year: "numeric",
            month: "long",
            day: "numeric"
        }).format(parsedDate);
    }

    // ==============================
    // اجرای دریافت مطالب
    // ==============================

    loadDailyContent();

});
