
"use strict";

/* =========================================
   محفل انصاری | احراز هویت
   اتصال به بک‌اند واقعی
========================================= */

const API_URL = "http://localhost:5000/api";
const TOKEN_KEY = "token";

/* =========================================
   ابزارهای عمومی
========================================= */

function showMessage(message, type = "error") {
    const messageBox = document.getElementById("authMessage");

    if (!messageBox) return;

    messageBox.textContent = message;
    messageBox.className = `auth-message ${type}`;
}

function normalizeDigits(value) {
    return String(value)
        .replace(/[۰-۹]/g, digit =>
            String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
        )
        .replace(/[٠-٩]/g, digit =>
            String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
        )
        .replace(/[\s-]/g, "");
}

function validatePhone(phone) {
    return /^09\d{9}$/.test(phone);
}

async function parseResponse(response) {
    const text = await response.text();

    if (!text) return {};

    try {
        return JSON.parse(text);
    } catch {
        throw new Error("پاسخ سرور قابل خواندن نیست.");
    }
}

function getErrorMessage(data, fallback) {
    if (typeof data.message === "string" && data.message) {
        return data.message;
    }

    if (Array.isArray(data.errors) && data.errors.length) {
        return data.errors
            .map(error => error.message || error)
            .join("، ");
    }

    return fallback;
}

function setButtonLoading(button, loading, normalText) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading
        ? "لطفاً صبر کنید..."
        : normalText;
}

/* =========================================
   نمایش و مخفی کردن رمز عبور
========================================= */

document.querySelectorAll(".toggle-password").forEach(button => {
    button.addEventListener("click", () => {
        const input = button.parentElement.querySelector("input");

        if (!input) return;

        const showPassword = input.type === "password";

        input.type = showPassword ? "text" : "password";

        button.innerHTML = showPassword
            ? '<i class="fa-solid fa-eye-slash"></i>'
            : '<i class="fa-solid fa-eye"></i>';

        button.setAttribute(
            "aria-label",
            showPassword
                ? "مخفی کردن رمز عبور"
                : "نمایش رمز عبور"
        );
    });
});

/* =========================================
   یکسان‌سازی شماره موبایل
========================================= */

document.querySelectorAll(
    'input[name="phone"], #phone'
).forEach(input => {
    input.addEventListener("input", () => {
        const normalized = normalizeDigits(input.value);
        input.value = normalized.slice(0, 11);
    });
});

/* =========================================
   ورود
========================================= */

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const phoneInput = document.getElementById("phone");
        const passwordInput = document.getElementById("password");

        const phone = normalizeDigits(phoneInput?.value || "");
        const password = passwordInput?.value || "";

        if (!validatePhone(phone)) {
            showMessage("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.");
            phoneInput?.focus();
            return;
        }

        if (!password) {
            showMessage("لطفاً رمز عبور را وارد کنید.");
            passwordInput?.focus();
            return;
        }

        const submitButton = loginForm.querySelector(
            'button[type="submit"]'
        );

        setButtonLoading(submitButton, true, "ورود به حساب");
        showMessage("");

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    phone,
                    password
                })
            });

            const data = await parseResponse(response);

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(
                        data,
                        "شماره موبایل یا رمز عبور صحیح نیست."
                    )
                );
            }

            // استخراج توکن از ساختار واقعی پاسخ بک‌اند
            const token =
                data.data?.token ||
                data.token ||
                data.accessToken;

            // بررسی اولیه ساختار JWT
            if (
                typeof token !== "string" ||
                token.split(".").length !== 3 ||
                token.length < 100
            ) {
                console.error("Login response:", data);
                throw new Error(
                    "توکن معتبر در پاسخ سرور پیدا نشد."
                );
            }

            // فقط یک بار و با کلید صحیح ذخیره می‌شود
            localStorage.setItem(TOKEN_KEY, token);

            showMessage(
                "ورود موفقیت‌آمیز بود. در حال انتقال...",
                "success"
            );

            window.location.replace("dashboard.html");

        } catch (error) {
            console.error("Login error:", error);

            showMessage(
                error.message || "ارتباط با سرور برقرار نشد."
            );

            setButtonLoading(
                submitButton,
                false,
                "ورود به حساب"
            );
        }
    });
}

/* =========================================
   ثبت‌نام
========================================= */

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const fullName = document
            .getElementById("fullName")
            ?.value.trim();

        const phoneInput = document.getElementById("phone");
        const phone = normalizeDigits(phoneInput?.value || "");

        const university = document
            .getElementById("university")
            ?.value.trim();

        const campus = document
            .getElementById("campus")
            ?.value.trim();

        const major = document
            .getElementById("major")
            ?.value.trim();

        const entranceYearInput =
            document.getElementById("entranceYear");

        const entranceYearValue = normalizeDigits(
            entranceYearInput?.value || ""
        );

        const password = document
            .getElementById("password")
            ?.value || "";

        const confirmPassword = document
            .getElementById("confirmPassword")
            ?.value || "";

        const acceptTerms =
            document.getElementById("acceptTerms");

        if (!fullName || !university || !campus || !major) {
            showMessage(
                "لطفاً تمام اطلاعات ضروری را تکمیل کنید."
            );
            return;
        }

        if (!validatePhone(phone)) {
            showMessage(
                "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود."
            );
            phoneInput?.focus();
            return;
        }

        if (password.length < 8) {
            showMessage(
                "رمز عبور باید حداقل ۸ کاراکتر باشد."
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage(
                "رمز عبور و تکرار آن یکسان نیستند."
            );
            return;
        }

        if (!acceptTerms?.checked) {
            showMessage(
                "برای ثبت‌نام باید قوانین را بپذیرید."
            );
            return;
        }

        const requestBody = {
            full_name: fullName,
            phone,
            password,
            university,
            campus,
            major
        };

        if (entranceYearValue) {
            const entranceYear = Number(entranceYearValue);

            if (
                !Number.isInteger(entranceYear) ||
                entranceYear < 1300 ||
                entranceYear > 1500
            ) {
                showMessage("سال ورود معتبر نیست.");
                entranceYearInput?.focus();
                return;
            }

            requestBody.entrance_year = entranceYear;
        }

        const submitButton = registerForm.querySelector(
            'button[type="submit"]'
        );

        setButtonLoading(submitButton, true, "ثبت‌نام");
        showMessage("");

        try {
            const response = await fetch(
                `${API_URL}/auth/register`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(requestBody)
                }
            );

            const data = await parseResponse(response);

            if (!response.ok) {
                throw new Error(
                    getErrorMessage(data, "ثبت‌نام انجام نشد.")
                );
            }

            showMessage(
                "ثبت‌نام با موفقیت انجام شد. اکنون وارد حساب خود شوید.",
                "success"
            );

            registerForm.reset();

            setTimeout(() => {
                window.location.replace("login.html");
            }, 1500);

        } catch (error) {
            console.error("Register error:", error);

            showMessage(
                error.message || "ارتباط با سرور برقرار نشد."
            );

            setButtonLoading(
                submitButton,
                false,
                "ثبت‌نام"
            );
        }
    });
}

console.log("Mahfel Ansari Authentication initialized.");
