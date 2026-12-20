
document.addEventListener("DOMContentLoaded", function () {

    // ==========================
    // عناصر اصلی
    // ==========================

    const toast = document.getElementById("toast");
    const modal = document.getElementById("modal");
    const modalContent = document.getElementById("modalContent");
    const modalClose = document.getElementById("modalClose");

    let toastTimer;
    let selectedFood = null;
    let hasVoted = false;


    // ==========================
    // نمایش پیام
    // ==========================

    function showToast(message) {

        toast.textContent = message;
        toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(function () {

            toast.classList.remove("show");

        }, 2800);

    }


    // ==========================
    // مدیریت پنجره
    // ==========================

    function openModal(content) {

        modalContent.innerHTML = content;
        modal.classList.add("show");

    }

    function closeModal() {

        modal.classList.remove("show");

    }

    modalClose.addEventListener("click", closeModal);

    modal.addEventListener("click", function (event) {

        if (event.target === modal) {
            closeModal();
        }

    });

    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape") {
            closeModal();
        }

    });


    // ==========================
    // منوی موبایل
    // ==========================

    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const mobileMenu = document.getElementById("mobileMenu");

    mobileMenuBtn.addEventListener("click", function () {

        mobileMenu.classList.toggle("open");

        const icon = mobileMenuBtn.querySelector("i");

        if (mobileMenu.classList.contains("open")) {

            icon.classList.replace("fa-bars", "fa-xmark");

        } else {

            icon.classList.replace("fa-xmark", "fa-bars");

        }

    });


    // بستن منو پس از انتخاب گزینه

    mobileMenu.querySelectorAll("a").forEach(function (link) {

        link.addEventListener("click", function () {

            mobileMenu.classList.remove("open");

            const icon = mobileMenuBtn.querySelector("i");

            icon.classList.replace("fa-xmark", "fa-bars");

        });

    });


    // ==========================
    // تاریخ امروز
    // ==========================

    const todayDate = document.getElementById("todayDate");

    const today = new Intl.DateTimeFormat("fa-IR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());

    todayDate.textContent = today;


    // ==========================
    // مدیریت تکالیف
    // ==========================

    const taskList = document.getElementById("taskList");
    const progressBar = document.getElementById("progressBar");
    const progressPercent = document.getElementById("progressPercent");

    function updateProgress() {

        const tasks = taskList.querySelectorAll(".task-item");

        const completed = taskList.querySelectorAll(
            ".task-item input:checked"
        );

        const total = tasks.length;

        const done = completed.length;

        const percent = total === 0
            ? 0
            : Math.round((done / total) * 100);

        progressBar.style.width = percent + "%";

        progressPercent.textContent =
            new Intl.NumberFormat("fa-IR").format(percent) + "٪";

    }


    taskList.addEventListener("change", function (event) {

        if (event.target.matches("input[type='checkbox']")) {

            updateProgress();

            showToast("وضعیت تکلیف به‌روزرسانی شد.");

        }

    });


    // ==========================
    // افزودن تکلیف جدید
    // ==========================

    const addTaskBtn = document.getElementById("addTaskBtn");

    addTaskBtn.addEventListener("click", function () {

        openModal(`
            <h3>افزودن کار جدید</h3>

            <p>عنوان کاری که می‌خواهی انجام بدهی را وارد کن.</p>

            <input
                type="text"
                id="newTaskInput"
                placeholder="مثلاً مطالعه کتاب روان‌شناسی..."
                maxlength="100"
            >

            <button class="modal-action" id="saveTaskBtn">
                افزودن به برنامه
            </button>
        `);

        const input = document.getElementById("newTaskInput");

        input.focus();

        document.getElementById("saveTaskBtn").addEventListener(
            "click",
            function () {

                const value = input.value.trim();

                if (!value) {

                    showToast("لطفاً عنوان تکلیف را وارد کن.");

                    input.focus();

                    return;

                }

                const task = document.createElement("label");

                task.className = "task-item";

                const checkbox = document.createElement("input");

                checkbox.type = "checkbox";

                const checkmark = document.createElement("span");

                checkmark.className = "custom-check";

                const name = document.createElement("span");

                name.className = "task-name";

                name.textContent = value;

                const time = document.createElement("span");

                time.className = "task-time";

                time.textContent = "جدید";

                task.append(
                    checkbox,
                    checkmark,
                    name,
                    time
                );

                taskList.appendChild(task);

                updateProgress();

                closeModal();

                showToast("تکلیف جدید اضافه شد.");

            }
        );

    });


    // ==========================
    // معمای روز
    // ==========================

    const puzzleBtn = document.querySelector(".puzzle-btn");

    puzzleBtn.addEventListener("click", function () {

        openModal(`
            <h3>پاسخ معمای روز</h3>

            <p>
                چه چیزی هرچه بیشتر از آن برداری،
                بزرگ‌تر می‌شود؟
            </p>

            <div style="
                background:#eaf1ff;
                padding:20px;
                border-radius:12px;
                margin-top:20px;
                color:#174fc5;
                text-align:center;
                font-size:20px;
                font-weight:900;
            ">
                گودال!
            </div>

            <p style="margin-top:15px">
                هرچه بیشتر از گودال خاک برداری،
                گودال بزرگ‌تر می‌شود.
            </p>
        `);

    });


    // ==========================
    // نظرسنجی سلف
    // ==========================

    const foodOptions = document.querySelectorAll(".food-option");
    const voteBtn = document.getElementById("voteBtn");
    const voteResult = document.getElementById("voteResult");

    foodOptions.forEach(function (button) {

        button.addEventListener("click", function () {

            if (hasVoted) {

                showToast("شما قبلاً رأی خود را ثبت کرده‌اید.");

                return;

            }

            foodOptions.forEach(function (item) {

                item.classList.remove("selected");

            });

            button.classList.add("selected");

            selectedFood = button.dataset.food;

            voteBtn.disabled = false;

        });

    });


    voteBtn.addEventListener("click", function () {

        if (!selectedFood || hasVoted) {

            return;

        }

        hasVoted = true;

        voteResult.textContent =
            "رأی آزمایشی شما برای «" + selectedFood + "» ثبت شد.";

        foodOptions.forEach(function (button) {

            button.disabled = true;

        });

        voteBtn.disabled = true;

        voteBtn.textContent = "رأی ثبت شد";

        showToast("رأی شما ثبت شد.");

    });


    // ==========================
    // اعلان‌ها
    // ==========================

    const notificationBtn = document.querySelector(".notification-btn");

    notificationBtn.addEventListener("click", function () {

        openModal(`
            <h3>اعلان‌های محفل</h3>

            <p>در حال حاضر این اعلان‌ها به‌صورت نمونه نمایش داده می‌شوند.</p>

            <div style="
                padding:14px;
                background:#f4f7ff;
                border-radius:12px;
                margin-top:15px;
            ">
                <strong>به محفل انصاری خوش آمدی!</strong>
                <p>مسیر یادگیری و معلمی تو از اینجا آغاز می‌شود.</p>
            </div>

            <div style="
                padding:14px;
                background:#f4f7ff;
                border-radius:12px;
                margin-top:10px;
            ">
                <strong>معمای روز منتشر شد.</strong>
                <p>برای به چالش کشیدن ذهن خود آماده‌ای؟</p>
            </div>
        `);

    });


    // ==========================
    // منوی موبایل پایین
    // ==========================

    const mobileNavItems = document.querySelectorAll(".mobile-nav-item");

    mobileNavItems.forEach(function (item) {

        item.addEventListener("click", function () {

            mobileNavItems.forEach(function (nav) {

                nav.classList.remove("active");

            });

            item.classList.add("active");

        });

    });


    // ==========================
    // دکمه‌های ورود و ثبت‌نام
    // فعلاً نمایشی
    // ==========================

    document.querySelectorAll(
        'a[href="#login"], a[href="#register"]'
    ).forEach(function (link) {

        link.addEventListener("click", function (event) {

            event.preventDefault();

            const isRegister = link.getAttribute("href") === "#register";

            if (isRegister) {

                showToast("صفحه ثبت‌نام در مرحله بعد ساخته می‌شود.");

            } else {

                showToast("صفحه ورود در مرحله بعد ساخته می‌شود.");

            }

        });

    });


    // ==========================
    // راه‌اندازی اولیه
    // ==========================

    updateProgress();

});
