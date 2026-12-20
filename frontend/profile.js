
const API_URL = "http://localhost:5000/api";
const SERVER_URL = "http://localhost:5000";
const TOKEN_KEY = "token";

let currentUser = null;
let previewUrl = null;

document.addEventListener("DOMContentLoaded", () => {
    loadProfile();

    document.getElementById("editProfileBtn")
        .addEventListener("click", openEditForm);

    document.getElementById("cancelEditBtn")
        .addEventListener("click", closeEditForm);

    document.getElementById("editProfileForm")
        .addEventListener("submit", saveProfile);

    document.getElementById("changeAvatarBtn")
        .addEventListener("click", () => {
            document.getElementById("avatarInput").click();
        });

    document.getElementById("avatarInput")
        .addEventListener("change", handleAvatarSelection);
});

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

async function loadProfile() {
    const token = getToken();
    const message = document.getElementById("profileMessage");

    if (!token || token === "undefined" || token.split(".").length !== 3) {
        window.location.href = "login.html";
        return;
    }

    try {
        const response = await fetch(`${API_URL}/users/me`, {
            headers: {
                Authorization: `Bearer ${token}`
            },
            cache: "no-store"
        });

        const result = await response.json();

        if (response.status === 401) {
            localStorage.removeItem(TOKEN_KEY);
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "دریافت اطلاعات ناموفق بود.");
        }

        currentUser = result.data || result.user || result;
        showProfile(currentUser);

    } catch (error) {
        console.error(error);
        message.textContent = error.message || "خطا در دریافت اطلاعات";
    }
}

function showProfile(user) {
    document.getElementById("profileName").textContent =
        user.full_name || "نام کاربر";

    document.getElementById("fullName").textContent =
        user.full_name || "ثبت نشده";

    document.getElementById("phone").textContent =
        user.phone || "ثبت نشده";

    document.getElementById("university").textContent =
        user.university || "ثبت نشده";

    document.getElementById("campus").textContent =
        user.campus || "ثبت نشده";

    document.getElementById("major").textContent =
        user.major || "ثبت نشده";

    document.getElementById("entranceYear").textContent =
        user.entrance_year || "ثبت نشده";

    const avatar = document.getElementById("profileAvatar");
    const avatarImage = document.getElementById("profileAvatarImage");
    const avatarInitial = document.getElementById("avatarInitial");

    avatarInitial.textContent =
        user.full_name ? user.full_name.trim().charAt(0) : "م";

    if (!user.avatar_url) {
        avatarImage.onload = null;
        avatarImage.onerror = null;
        avatarImage.removeAttribute("src");
        avatar.classList.remove("has-image");
        return;
    }

    const imageUrl =
        `${SERVER_URL}${user.avatar_url}?t=${Date.now()}`;

    avatarImage.onload = () => {
        avatar.classList.add("has-image");
        console.log("Profile image loaded successfully");
    };

    avatarImage.onerror = () => {
        avatar.classList.remove("has-image");
        console.error("Profile image failed to load:", imageUrl);
    };

    avatarImage.src = imageUrl;
}

function openEditForm() {
    if (!currentUser) return;

    document.getElementById("editFullName").value =
        currentUser.full_name || "";

    document.getElementById("editUniversity").value =
        currentUser.university || "";

    document.getElementById("editCampus").value =
        currentUser.campus || "";

    document.getElementById("editMajor").value =
        currentUser.major || "";

    document.getElementById("editEntranceYear").value =
        currentUser.entrance_year || "";

    document.getElementById("editProfileSection").hidden = false;

    document.getElementById("editProfileSection").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

function closeEditForm() {
    document.getElementById("editProfileSection").hidden = true;
    document.getElementById("profileMessage").textContent = "";
}

async function saveProfile(event) {
    event.preventDefault();

    const token = getToken();
    const message = document.getElementById("profileMessage");
    const saveButton = document.getElementById("saveProfileBtn");

    const entranceYearValue =
        document.getElementById("editEntranceYear").value.trim();

    const updatedData = {
        full_name: document.getElementById("editFullName").value.trim(),
        university: document.getElementById("editUniversity").value.trim(),
        campus: document.getElementById("editCampus").value.trim(),
        major: document.getElementById("editMajor").value.trim()
    };

    if (entranceYearValue !== "") {
        updatedData.entrance_year = Number(entranceYearValue);
    }

    if (updatedData.full_name.length < 3) {
        message.textContent = "نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.";
        return;
    }

    if (
        entranceYearValue !== "" &&
        (!Number.isInteger(updatedData.entrance_year) ||
         updatedData.entrance_year < 1300 ||
         updatedData.entrance_year > 1500)
    ) {
        message.textContent = "سال ورود معتبر نیست.";
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "در حال ذخیره...";
    message.textContent = "";

    try {
        const response = await fetch(`${API_URL}/users/me`, {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(updatedData)
        });

        const result = await response.json();

        if (response.status === 401) {
            localStorage.removeItem(TOKEN_KEY);
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "ذخیره تغییرات انجام نشد.");
        }

        currentUser = {
            ...currentUser,
            ...(result.data || result.user || result)
        };

        showProfile(currentUser);
        closeEditForm();

        message.style.color = "#16834a";
        message.textContent = "اطلاعات پروفایل با موفقیت ذخیره شد.";

    } catch (error) {
        console.error(error);
        message.style.color = "#c0392b";
        message.textContent = error.message || "خطا در ذخیره اطلاعات";
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = "ذخیره تغییرات";
    }
}

function handleAvatarSelection(event) {
    const file = event.target.files[0];

    if (!file) return;

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("فقط تصاویر JPG، PNG و WEBP مجاز هستند.");
        event.target.value = "";
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        alert("حجم عکس نباید بیشتر از ۲ مگابایت باشد.");
        event.target.value = "";
        return;
    }

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }

    previewUrl = URL.createObjectURL(file);

    const avatar = document.getElementById("profileAvatar");
    const avatarImage = document.getElementById("profileAvatarImage");

    avatarImage.onload = () => {
        avatar.classList.add("has-image");
    };

    avatarImage.src = previewUrl;

    uploadAvatar(file);
}

async function uploadAvatar(file) {
    const token = getToken();
    const message = document.getElementById("profileMessage");
    const changeButton = document.getElementById("changeAvatarBtn");

    if (!token || token === "undefined") {
        window.location.href = "login.html";
        return;
    }

    const formData = new FormData();
    formData.append("avatar", file);

    changeButton.disabled = true;
    changeButton.textContent = "در حال ارسال عکس...";
    message.textContent = "";

    try {
        const response = await fetch(`${API_URL}/users/me/avatar`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`
            },
            body: formData
        });

        const result = await response.json();

        if (response.status === 401) {
            localStorage.removeItem(TOKEN_KEY);
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "ارسال عکس ناموفق بود.");
        }

        const avatarUrl = result.data?.avatar_url;

        if (!avatarUrl) {
            throw new Error("عکس ذخیره شد اما آدرس آن از سرور دریافت نشد.");
        }

        currentUser = {
            ...currentUser,
            avatar_url: avatarUrl
        };

        showProfile(currentUser);

        message.style.color = "#16834a";
        message.textContent = "عکس پروفایل با موفقیت تغییر کرد.";

    } catch (error) {
        console.error(error);
        message.style.color = "#c0392b";
        message.textContent = error.message || "خطا در ارسال عکس.";

        await loadProfile();

    } finally {
        changeButton.disabled = false;
        changeButton.textContent = "انتخاب عکس پروفایل";
        document.getElementById("avatarInput").value = "";
    }
}
