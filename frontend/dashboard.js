
const API_URL = "http://localhost:5000/api";
const SERVER_URL = "http://localhost:5000";
const TOKEN_KEY = "token";

let token = localStorage.getItem(TOKEN_KEY);
let currentUser = null;
let currentUserId = null;

let posts = [];
let storyGroups = [];
let activeStoryGroup = [];
let activeStoryIndex = 0;
let storyTimer = null;

const likedPosts = new Set();
const savedPosts = new Set();

const $ = (selector) => document.querySelector(selector);

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function fileURL(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return `${SERVER_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function formatDate(value) {
    if (!value) return "";
    return new Date(value).toLocaleString("fa-IR", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function getInitial(name = "م") {
    return escapeHTML(name.trim().charAt(0) || "م");
}

function avatarHTML(url, name, className = "user-avatar") {
    if (url) {
        return `<img class="${className}" src="${escapeHTML(fileURL(url))}" alt="${escapeHTML(name)}">`;
    }

    return `<div class="${className} avatar-fallback">${getInitial(name)}</div>`;
}

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

async function apiRequest(endpoint, options = {}) {
    const headers = {
        ...(options.headers || {})
    };

    const currentToken = getToken();

    if (currentToken) {
        headers.Authorization = `Bearer ${currentToken}`;
    }

    if (options.body && !(options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    let result = {};

    try {
        result = await response.json();
    } catch {
        result = {};
    }

    if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
        throw new Error("نشست شما منقضی شده است. دوباره وارد شوید.");
    }

    if (!response.ok || result.success === false) {
        throw new Error(result.message || "خطایی در ارتباط با سرور رخ داد.");
    }

    return result;
}

function showMessage(message, type = "error") {
    const messageElement = $("#dashboardMessage");

    if (messageElement) {
        messageElement.textContent = message;
        messageElement.className = `dashboard-message ${type}`;
        messageElement.hidden = false;

        setTimeout(() => {
            messageElement.hidden = true;
        }, 4000);

        return;
    }

    alert(message);
}

function setAvatar(element, user) {
    if (!element || !user) return;

    if (element.tagName === "IMG") {
        if (user.avatar_url) {
            element.src = fileURL(user.avatar_url);
            element.hidden = false;
        } else {
            element.removeAttribute("src");
            element.hidden = true;
        }

        return;
    }

    if (user.avatar_url) {
        element.innerHTML = `<img src="${escapeHTML(fileURL(user.avatar_url))}" alt="تصویر پروفایل">`;
    } else {
        element.textContent = getInitial(user.full_name);
    }
}

async function loadProfile() {
    const result = await apiRequest("/users/me");
    currentUser = result.data;
    currentUserId = Number(currentUser.id);

    setAvatar($("#sidebarAvatar"), currentUser);
    setAvatar($("#composerAvatar"), currentUser);
    setAvatar($("#storyOwnAvatar"), currentUser);

    const sidebarName = $("#sidebarName");

    if (sidebarName) {
        sidebarName.textContent = currentUser.full_name || "دانشجو";
    }
}


/* -------------------------
   UNREAD MESSAGE NOTIFICATIONS
------------------------- */

async function loadUnreadMessagesCount() {
    const badge = document.getElementById("unreadMessagesBadge");
    if (!badge) return;

    try {
        const result = await apiRequest("/messages");
        const conversations = result.data || [];

        const totalUnread = conversations.reduce((total, conversation) => {
            return total + Number(conversation.unread_count || 0);
        }, 0);

        if (totalUnread > 0) {
            badge.textContent = totalUnread > 99 ? "99+" : totalUnread;
            badge.hidden = false;
        } else {
            badge.textContent = "0";
            badge.hidden = true;
        }

    } catch (error) {
        console.error("دریافت تعداد پیام‌های خوانده‌نشده ناموفق بود:", error);
    }
}
/* -------------------------
   POSTS
------------------------- */

function normalizePost(post) {
    return {
        id: Number(post.id),
        userId: Number(post.user_id),
        author: post.full_name || "دانشجو",
        avatar: post.avatar_url || "",
        text: post.content || "",
        mediaUrl: post.media_url || "",
        mediaType: post.media_type || "",
        createdAt: post.created_at
    };
}

async function loadPosts() {
    const result = await apiRequest("/posts");
    posts = (result.data || []).map(normalizePost);
    renderPosts();
}

function renderPosts() {
    const feed = $("#feedList");
    if (!feed) return;

    if (!posts.length) {
        feed.innerHTML = `
            <div class="empty-feed" id="emptyFeed">
                <p>هنوز پستی منتشر نشده است.</p>
                <span>اولین پست را تو منتشر کن!</span>
            </div>
        `;
        return;
    }

    feed.innerHTML = posts.map((post) => {
        const isOwner = post.userId === currentUserId;
        const isLiked = likedPosts.has(post.id);
        const isSaved = savedPosts.has(post.id);

        let mediaHTML = "";

        if (post.mediaUrl && post.mediaType === "video") {
            mediaHTML = `
                <div class="post-media">
                    <video controls playsinline preload="metadata">
                        <source src="${escapeHTML(fileURL(post.mediaUrl))}">
                    </video>
                </div>
            `;
        } else if (post.mediaUrl) {
            mediaHTML = `
                <div class="post-media">
                    <img src="${escapeHTML(fileURL(post.mediaUrl))}" alt="تصویر پست">
                </div>
            `;
        }

        return `
            <article class="post-card" data-post-id="${post.id}">
                <div class="post-header">
                    <div class="post-author">
                        ${avatarHTML(post.avatar, post.author)}
                        <div>
                            <strong>${escapeHTML(post.author)}</strong>
                            <small>${escapeHTML(formatDate(post.createdAt))}</small>
                        </div>
                    </div>

                    ${isOwner ? `
                        <button class="post-delete"
                                type="button"
                                data-action="delete"
                                data-id="${post.id}">
                            حذف پست
                        </button>
                    ` : ""}
                </div>

                ${post.text ? `
                    <div class="post-content">${escapeHTML(post.text).replace(/\n/g, "<br>")}</div>
                ` : ""}

                ${mediaHTML}

                <div class="post-actions">
                    <button type="button"
                            data-action="like"
                            data-id="${post.id}"
                            class="${isLiked ? "active" : ""}">
                        ${isLiked ? "♥ پسندیدم" : "♡ پسندیدن"}
                    </button>

                    <button type="button"
                            data-action="save"
                            data-id="${post.id}"
                            class="${isSaved ? "active" : ""}">
                        ${isSaved ? "★ ذخیره شد" : "☆ ذخیره"}
                    </button>

                    <button type="button"
                            data-action="share"
                            data-id="${post.id}">
                        اشتراک‌گذاری
                    </button>



                    ${!isOwner ? `
    <button type="button"
            data-action="report"
            data-id="${post.id}">
        ⚑ گزارش پست
    </button>
` : ""}

                </div>
            </article>
        `;
    }).join("");
}

async function publishPost() {
    const textInput = $("#postText");
    const fileInput = $("#postImage");
    const button = $("#publishPost");

    const content = textInput?.value.trim() || "";
    const file = fileInput?.files?.[0];

    if (!content && !file) {
        showMessage("متن یا فایل پست را وارد کن.");
        return;
    }

    if (file && file.size > 50 * 1024 * 1024) {
        showMessage("حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.");
        return;
    }

    const formData = new FormData();
    formData.append("content", content);

    if (file) {
        formData.append("media", file);
    }

    if (button) button.disabled = true;

    try {
        await apiRequest("/posts", {
            method: "POST",
            body: formData
        });

        if (textInput) textInput.value = "";
        if (fileInput) fileInput.value = "";

        resetPostPreview();

        await loadPosts();
        showMessage("پست با موفقیت منتشر شد.", "success");
    } catch (error) {
        showMessage(error.message);
    } finally {
        if (button) button.disabled = false;
    }
}

async function deletePost(id) {
    if (!confirm("آیا از حذف این پست مطمئن هستی؟")) return;

    try {
        await apiRequest(`/posts/${id}`, {
            method: "DELETE"
        });

        await loadPosts();
        showMessage("پست حذف شد.", "success");
    } catch (error) {
        showMessage(error.message);
    }
}

async function handlePostAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const action = button.dataset.action;
    const id = Number(button.dataset.id);

    const post = posts.find((item) => item.id === id);
    if (!post) return;

    if (action === "delete") {
        await deletePost(id);
    }

    if (action === "like") {
        likedPosts.has(id) ? likedPosts.delete(id) : likedPosts.add(id);
        renderPosts();
    }

    if (action === "save") {
        savedPosts.has(id) ? savedPosts.delete(id) : savedPosts.add(id);
        renderPosts();
    }





    if (action === "report") {
    const reasons = {
        "1": "spam",
        "2": "abuse",
        "3": "inappropriate",
        "4": "false_information",
        "5": "other"
    };

    const choice = prompt(
        "دلیل گزارش را انتخاب کنید:\n" +
        "1. هرزنامه\n" +
        "2. توهین و آزار\n" +
        "3. محتوای نامناسب\n" +
        "4. اطلاعات نادرست\n" +
        "5. سایر موارد"
    );

    if (!choice || !reasons[choice.trim()]) {
        showMessage("گزارش لغو شد.");
        return;
    }

    const description = prompt("توضیحات تکمیلی (اختیاری):") || "";

    try {
        await apiRequest(`/reports/posts/${id}`, {
            method: "POST",
            body: JSON.stringify({
                reason: reasons[choice.trim()],
                description
            })
        });

        showMessage("گزارش شما با موفقیت ثبت شد.", "success");
    } catch (error) {
        showMessage(error.message || "ثبت گزارش انجام نشد.");
    }

    return;
}




    if (action === "share") {
        const shareData = {
            title: "محفل انصاری",
            text: post.text || "یک پست در محفل انصاری",
            url: window.location.href
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(
                    `${shareData.text}\n${shareData.url}`
                );
                showMessage("متن اشتراک‌گذاری کپی شد.", "success");
            }
        } catch (error) {
            if (error.name !== "AbortError") {
                showMessage("اشتراک‌گذاری انجام نشد.");
            }
        }
    }
}

/* -------------------------
   POST MEDIA PREVIEW
------------------------- */

function previewPostFile() {
    const file = $("#postImage")?.files?.[0];
    const image = $("#postPreviewImage");
    const video = $("#postPreviewVideo");
    const preview = $("#postPreview");

    if (!file) {
        resetPostPreview();
        return;
    }

    if (file.size > 50 * 1024 * 1024) {
        showMessage("حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.");
        $("#postImage").value = "";
        resetPostPreview();
        return;
    }

    const url = URL.createObjectURL(file);

    if (file.type.startsWith("video/")) {
        if (image) image.hidden = true;

        if (video) {
            video.src = url;
            video.hidden = false;
        }
    } else {
        if (video) {
            video.pause();
            video.removeAttribute("src");
            video.load();
            video.hidden = true;
        }

        if (image) {
            image.src = url;
            image.hidden = false;
        }
    }

    if (preview) preview.hidden = false;
}

function resetPostPreview() {
    const image = $("#postPreviewImage");
    const video = $("#postPreviewVideo");
    const preview = $("#postPreview");

    if (image) {
        image.removeAttribute("src");
        image.hidden = true;
    }

    if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
        video.hidden = true;
    }

    if (preview) preview.hidden = true;
}

/* -------------------------
   STORIES
------------------------- */

function normalizeStory(story) {
    return {
        id: Number(story.id),
        userId: Number(story.user_id),
        name: story.full_name || "دانشجو",
        avatar: story.avatar_url || "",
        text: story.content || "",
        mediaUrl: story.media_url || "",
        mediaType: story.media_type || "text",
        createdAt: story.created_at,
        expiresAt: story.expires_at,
        viewsCount: Number(story.views_count || 0),
        viewedByMe: Boolean(story.viewed_by_me)
    };
}

async function loadStories() {
    const result = await apiRequest("/stories");
    const stories = (result.data || []).map(normalizeStory);

    const groups = new Map();

    stories.forEach((story) => {
        if (!groups.has(story.userId)) {
            groups.set(story.userId, {
                userId: story.userId,
                name: story.name,
                avatar: story.avatar,
                stories: []
            });
        }

        groups.get(story.userId).stories.push(story);
    });

// مرتب‌سازی استوری‌های هر کاربر از قدیمی به جدید
groups.forEach((group) => {
    group.stories.sort((a, b) => {
        return new Date(a.createdAt) - new Date(b.createdAt);
    });
});


    storyGroups = Array.from(groups.values());

    renderStories();
}

function renderStories() {
    const list = $("#storiesList");
    if (!list) return;

    list.querySelectorAll(".dynamic-story").forEach((item) => item.remove());

    const ownButton = $("#createStoryBtn");

    storyGroups.forEach((group) => {
        const latestStory = group.stories[group.stories.length - 1];

        const button = document.createElement("button");
        button.type = "button";
        button.className = "story-item dynamic-story";
        button.dataset.userId = group.userId;

        const avatar = document.createElement("div");
        avatar.className = "story-avatar";

        if (group.avatar) {
            const img = document.createElement("img");
            img.src = fileURL(group.avatar);
            img.alt = group.name;
            avatar.appendChild(img);
        } else {
            avatar.textContent = getInitial(group.name);
        }

        if (group.stories.every((story) => story.viewedByMe)) {
            avatar.classList.add("story-viewed");
        }

        const name = document.createElement("span");
        name.textContent = group.userId === currentUserId
            ? "استوری من"
            : group.name;

        button.append(avatar, name);

        button.addEventListener("click", () => {
            openStoryGroup(group.userId);
        });

        if (ownButton && ownButton.parentElement === list) {
            ownButton.insertAdjacentElement("afterend", button);
        } else {
            list.appendChild(button);
        }
    });
}

function openStoryGroup(userId) {
    const group = storyGroups.find((item) => item.userId === Number(userId));
    if (!group) return;

    activeStoryGroup = group.stories;
    activeStoryIndex = 0;


    const modal = $("#storyModal");

if (modal) {
    modal.hidden = false;
    modal.classList.add("active");
}


    showCurrentStory();
}

function showCurrentStory() {
    clearTimeout(storyTimer);

    const story = activeStoryGroup[activeStoryIndex];
    if (!story) {
        closeStory();
        return;
    }

    const viewerName = $("#viewerName");
    const viewerAvatar = $("#viewerAvatar");
    const viewerText = $("#viewerText");
    const viewerImage = $("#viewerImage");
    const viewerVideo = $("#viewerVideo");
    const stats = $("#storyViewStats");
    const viewersList = $("#storyViewersList");

    if (viewerName) viewerName.textContent = story.name;

    if (viewerAvatar) {
        if (story.avatar) {
            viewerAvatar.src = fileURL(story.avatar);
            viewerAvatar.hidden = false;
        } else {
            viewerAvatar.removeAttribute("src");
            viewerAvatar.hidden = true;
        }
    }

    if (viewerText) {
        viewerText.textContent = story.text;
    }

    if (viewerImage) {
        viewerImage.hidden = true;
        viewerImage.removeAttribute("src");
    }

    if (viewerVideo) {
        viewerVideo.pause();
        viewerVideo.hidden = true;
        viewerVideo.removeAttribute("src");
        viewerVideo.load();
    }

    if (story.mediaUrl && story.mediaType === "video") {
        if (viewerVideo) {
            viewerVideo.src = fileURL(story.mediaUrl);
            viewerVideo.hidden = false;
            viewerVideo.play().catch(() => {});
            viewerVideo.onended = nextStory;
        }
    } else if (story.mediaUrl) {
        if (viewerImage) {
            viewerImage.src = fileURL(story.mediaUrl);
            viewerImage.hidden = false;
        }
    }

    const isOwner = Number(story.userId) === Number(currentUserId);

    console.log("Story ID:", story.id);
console.log("Story User ID:", story.userId);
console.log("Current User ID:", currentUserId);
console.log("Is Owner:", isOwner);
console.log("Story Stats Element:", stats);

    const deleteButton = $("#deleteStoryBtn");

if (deleteButton) {
    deleteButton.hidden = !isOwner;
}

if (stats) {
    stats.hidden = !isOwner;
    stats.style.display = isOwner ? "flex" : "none";
}

    if (viewersList) {
        viewersList.hidden = true;
        viewersList.innerHTML = "";
    }

    const count = $("#storyViewsCount");
    if (count) {
        count.textContent = Number(story.viewsCount).toLocaleString("fa-IR");
    }

    renderStoryBars();

    if (!isOwner) {
        markStoryViewed(story);
    }

    if (story.mediaType !== "video") {
        storyTimer = setTimeout(nextStory, 5000);
    }
}



function renderStoryBars() {
    const container = $("#storyBars");
    if (!container) return;

    container.innerHTML = activeStoryGroup.map((story, index) => {
        let state = "";

        if (index < activeStoryIndex) {
            state = "completed";
        } else if (index === activeStoryIndex) {
            state = "current";
        }

        return `
            <div class="story-progress">
                <span class="${state}"></span>
            </div>
        `;
    }).join("");

    const currentBar = container.children[activeStoryIndex]?.querySelector("span");

    if (currentBar && activeStoryGroup[activeStoryIndex]?.mediaType !== "video") {
        currentBar.style.animation = "storyProgress 5s linear forwards";
    }
}


async function markStoryViewed(story) {
    try {
        await apiRequest(`/stories/${story.id}/view`, {
            method: "POST"
        });

        story.viewedByMe = true;
    } catch (error) {
        console.error("ثبت بازدید استوری انجام نشد:", error.message);
    }
}

function nextStory() {
    clearTimeout(storyTimer);

    if (activeStoryIndex < activeStoryGroup.length - 1) {
        activeStoryIndex++;
        showCurrentStory();
    } else {
        closeStory();
    }
}

function previousStory() {
    clearTimeout(storyTimer);

    if (activeStoryIndex > 0) {
        activeStoryIndex--;
        showCurrentStory();
    }
}


function closeStory() {
    clearTimeout(storyTimer);

    const modal = $("#storyModal");

    if (modal) {
        modal.classList.remove("active");
        modal.hidden = true;
    }

    const video = $("#viewerVideo");

    if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
    }

    activeStoryGroup = [];
    activeStoryIndex = 0;

    loadStories().catch((error) => {
        console.error("بارگذاری استوری‌ها انجام نشد:", error.message);
    });
}


/* -------------------------
   STORY VIEWERS
------------------------- */



async function loadStoryViewers() {
    const story = activeStoryGroup[activeStoryIndex];

    if (!story || Number(story.userId) !== Number(currentUserId)) return;

    const list = document.getElementById("storyViewersList");
    const countElement = document.getElementById("storyViewsCount");

    if (!list) return;

    list.hidden = false;
    list.innerHTML = "<p>در حال دریافت بازدیدکنندگان...</p>";

    try {
        const result = await apiRequest(`/stories/${story.id}/viewers`);
        const viewers = Array.isArray(result.data) ? result.data : [];

        story.viewsCount = viewers.length;

        if (countElement) {
            countElement.textContent = viewers.length.toLocaleString("fa-IR");
        }

        list.innerHTML = viewers.length
            ? viewers.map((viewer) => `
                <div class="story-viewer-item">
                    ${avatarHTML(
                        viewer.avatar_url,
                        viewer.full_name || "دانشجو",
                        "story-viewer-avatar"
                    )}
                    <div class="story-viewer-info">
                        <strong>${escapeHTML(viewer.full_name || "دانشجو")}</strong>
                        <small>
                            مشاهده در ${escapeHTML(formatDate(viewer.viewed_at))}
                        </small>
                    </div>
                </div>
            `).join("")
            : "<p class='story-viewers-empty'>هنوز کسی این استوری را ندیده است.</p>";

    } catch (error) {
        list.innerHTML = "<p>دریافت فهرست بازدیدکنندگان ناموفق بود.</p>";
        showMessage(error.message);
    }
}


async function deleteCurrentStory() {
    const story = activeStoryGroup[activeStoryIndex];

    if (!story || story.userId !== currentUserId) {
        return;
    }

    if (!confirm("از حذف این استوری مطمئنی؟")) {
        return;
    }

    const button = $("#deleteStoryBtn");

    if (button) {
        button.disabled = true;
    }

    try {
        await apiRequest(`/stories/${story.id}`, {
            method: "DELETE"
        });

        showMessage("استوری با موفقیت حذف شد.", "success");

        const remainingStories = activeStoryGroup.filter(
            item => item.id !== story.id
        );

        activeStoryGroup = remainingStories;

        if (remainingStories.length > 0) {
            if (activeStoryIndex >= remainingStories.length) {
                activeStoryIndex = remainingStories.length - 1;
            }

            await loadStories();
            showCurrentStory();
        } else {
            closeStory();
        }

    } catch (error) {
        showMessage("خطا در حذف استوری: " + error.message);
    } finally {
        if (button) {
            button.disabled = false;
        }
    }
}


/* -------------------------
   CREATE STORY
------------------------- */

async function publishStory() {
    const textInput = $("#newStoryText");
    const fileInput = $("#storyImage");
    const button = $("#publishStory");

    const content = textInput?.value.trim() || "";
    const file = fileInput?.files?.[0];

    if (!content && !file) {
        showMessage("متن یا فایل استوری را وارد کن.");
        return;
    }

    if (file && file.size > 50 * 1024 * 1024) {
        showMessage("حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.");
        return;
    }

    const formData = new FormData();
    formData.append("content", content);

    if (file) {
        formData.append("media", file);
    }

    if (button) button.disabled = true;

    try {
        const response = await apiRequest("/stories", {
            method: "POST",
            body: formData
        });

        console.log("Story created:", response);

        if (textInput) textInput.value = "";
        if (fileInput) fileInput.value = "";

        resetStoryPreview();
        closeCreateStoryModal();

        showMessage("استوری ثبت شد.", "success");

        try {
            await loadStories();
        } catch (loadError) {
            console.error("Story reload error:", loadError);
            showMessage("استوری ثبت شد، اما بارگذاری فهرست استوری‌ها ناموفق بود.");
        }

    } catch (error) {
        console.error("Story publish error:", error);
        showMessage("خطا در ثبت استوری: " + error.message);
    } finally {
        if (button) button.disabled = false;
    }
}


function previewStoryFile() {
    const file = $("#storyImage")?.files?.[0];
    const image = $("#storyPreview");
    const video = $("#storyPreviewVideo");

    if (!file) {
        resetStoryPreview();
        return;
    }

    if (file.size > 50 * 1024 * 1024) {
        showMessage("حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.");
        $("#storyImage").value = "";
        resetStoryPreview();
        return;
    }

    const url = URL.createObjectURL(file);

    if (file.type.startsWith("video/")) {
        if (image) image.hidden = true;

        if (video) {
            video.src = url;
            video.hidden = false;
        }
    } else {
        if (video) {
            video.pause();
            video.removeAttribute("src");
            video.load();
            video.hidden = true;
        }

        if (image) {
            image.src = url;
            image.hidden = false;
        }
    }
}

function resetStoryPreview() {
    const image = $("#storyPreview");
    const video = $("#storyPreviewVideo");

    if (image) {
        image.removeAttribute("src");
        image.hidden = true;
    }

    if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
        video.hidden = true;
    }
}

function openCreateStoryModal() {
    const modal = $("#createStoryModal");

    if (modal) {
        modal.hidden = false;
        modal.classList.add("active");
    }
}



function closeCreateStoryModal() {
    const modal = $("#createStoryModal");

    if (modal) {
        modal.classList.remove("active");
        modal.hidden = true;
    }
}



/* -------------------------
   MENU AND LOGOUT
------------------------- */


function setupMenu() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const toggle = document.getElementById("menuToggle");

    if (!sidebar || !overlay || !toggle) {
        console.error("عناصر منوی موبایل پیدا نشدند.");
        return;
    }

    function openMenu() {
        sidebar.classList.add("open");
        overlay.classList.add("show");
        document.body.classList.add("menu-open");
        toggle.setAttribute("aria-expanded", "true");
    }

    function closeMenu() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
        document.body.classList.remove("menu-open");
        toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", () => {
        if (sidebar.classList.contains("open")) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    overlay.addEventListener("click", closeMenu);

    sidebar.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeMenu);
    });
}






async function logout() {
    try {
        await apiRequest("/auth/logout", {
            method: "POST"
        });
    } catch (error) {
        console.error("خروج از سرور انجام نشد:", error.message);
    } finally {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
    }
}

/* -------------------------
   EVENT LISTENERS
------------------------- */


function setupEvents() {
    $("#publishPost")?.addEventListener("click", publishPost);
    $("#postImage")?.addEventListener("change", previewPostFile);
    $("#removePostImage")?.addEventListener("click", () => {
        if ($("#postImage")) $("#postImage").value = "";
        resetPostPreview();
    });

    $("#feedList")?.addEventListener("click", handlePostAction);

    $("#createStoryBtn")?.addEventListener("click", openCreateStoryModal);
    $("#publishStory")?.addEventListener("click", publishStory);
    $("#storyImage")?.addEventListener("change", previewStoryFile);

    $("#closeCreateStory")?.addEventListener("click", closeCreateStoryModal);

    $("#closeStory")?.addEventListener("click", closeStory);
    $("#nextStory")?.addEventListener("click", nextStory);
    $("#prevStory")?.addEventListener("click", previousStory);


$("#deleteStoryBtn")?.addEventListener("click", deleteCurrentStory);

    $("#storyModal")?.addEventListener("click", (event) => {
        if (event.target.id === "storyModal") {
            closeStory();
        }
    });

    $("#showStoryViewers")?.addEventListener("click", loadStoryViewers);

    $("#logoutBtn")?.addEventListener("click", logout);

  


    $("#storyModal")?.addEventListener("click", (event) => {
        if (event.target.id === "storyModal") {
            closeStory();
            return;
        }

        if (
            event.target.closest("button") ||
            event.target.closest(".story-reply") ||
            event.target.closest("#storyViewStats")
        ) {
            return;
        }

        const view = event.target.closest(".story-body");

        if (!view) return;

        const rect = view.getBoundingClientRect();
        const clickPosition = event.clientX - rect.left;

        if (clickPosition > rect.width / 2) {
            nextStory();
        } else {
            previousStory();
        }
    });



    setupMenu();
}

/* -------------------------
   INITIALIZATION
------------------------- */

async function initializeDashboard() {
    token = getToken();

    if (
        !token ||
        token === "undefined" ||
        token.split(".").length !== 3 ||
        token.length < 100
    ) {
        localStorage.removeItem(TOKEN_KEY);
        window.location.replace("login.html");
        return;
    }

    setupEvents();

    try {
        await loadProfile();
       
    await Promise.all([
    loadPosts(),
    loadStories(),
    loadUnreadMessagesCount()
]);

    } catch (error) {
        showMessage(error.message);
        console.error("Dashboard initialization error:", error);
    }
}


// به‌روزرسانی خودکار تعداد پیام‌های خوانده‌نشده
setInterval(() => {
    if (getToken()) {
        loadUnreadMessagesCount();
    }
}, 15000);


document.addEventListener("DOMContentLoaded", initializeDashboard);




// ارسال ریپلای استوری به پیام خصوصی
const sendStoryReplyBtn = document.getElementById("sendStoryReply");
const storyReplyInput = document.getElementById("storyReply");

if (sendStoryReplyBtn && storyReplyInput) {
    sendStoryReplyBtn.addEventListener("click", async () => {
        const message = storyReplyInput.value.trim();
        const story = activeStoryGroup[activeStoryIndex];

        if (!message) {
            showMessage("لطفاً متن پیام را وارد کن.");
            return;
        }

        if (!story) {
            showMessage("استوری انتخاب‌شده پیدا نشد.");
            return;
        }

        if (story.userId === currentUserId) {
            showMessage("نمی‌توانی به استوری خودت ریپلای بدهی.");
            return;
        }

        sendStoryReplyBtn.disabled = true;

        try {
            await apiRequest(`/messages/story/${story.id}/reply`, {
                method: "POST",
                body: JSON.stringify({
                    content: message
                })
            });

            storyReplyInput.value = "";
            showMessage("ریپلای با موفقیت ارسال شد.", "success");

        } catch (error) {
            showMessage("ارسال ریپلای ناموفق بود: " + error.message);
        } finally {
            sendStoryReplyBtn.disabled = false;
        }
    });
}



// ===============================
// سیستم اعلان‌های محفل انصاری
// ===============================

async function loadNotifications() {
    const list = document.getElementById("notificationsList");
    if (!list) return;

    list.innerHTML = '<p class="notifications-loading">در حال دریافت اعلان‌ها...</p>';

    try {
        const response = await apiRequest("/notifications");

        if (!response.success) {
            throw new Error(response.message || "دریافت اعلان‌ها ناموفق بود.");
        }

        const notifications = response.data || [];

        if (notifications.length === 0) {
            list.innerHTML = '<p class="notifications-empty">هنوز اعلانی برای شما ثبت نشده است.</p>';
            return;
        }

        list.innerHTML = notifications.map(item => `
            <article class="notification-item ${item.is_read ? "" : "unread"}">
                <h3>${escapeNotificationText(item.title)}</h3>
                <p>${escapeNotificationText(item.message)}</p>
                <time>${new Date(item.created_at).toLocaleDateString("fa-IR")}</time>
                ${item.is_read ? "" : `
                    <button type="button"
                        class="mark-notification-read"
                        data-id="${Number(item.id)}">
                        خواندم
                    </button>
                `}
            </article>
        `).join("");

        list.querySelectorAll(".mark-notification-read").forEach(button => {
            button.addEventListener("click", async () => {
                try {
                    await apiRequest(`/notifications/${button.dataset.id}/read`, {
                        method: "PATCH"
                    });
                    await loadNotifications();
                    await loadUnreadNotificationsCount();
                } catch (error) {
                    alert(error.message || "ثبت وضعیت اعلان ناموفق بود.");
                }
            });
        });

    } catch (error) {
        console.error("خطا در دریافت اعلان‌ها:", error);
        list.innerHTML = '<p class="notifications-empty">دریافت اعلان‌ها ناموفق بود. صفحه را دوباره بارگذاری کنید.</p>';
    }
}

function escapeNotificationText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

async function loadUnreadNotificationsCount() {
    try {
        const response = await apiRequest("/notifications/unread-count");
        const count = Number(response.data?.count ?? 0);

        document.querySelectorAll(".notification-badge").forEach(badge => {
            badge.textContent = count > 99 ? "99+" : count;
            badge.hidden = count === 0;
        });
    } catch (error) {
        console.error("خطا در دریافت تعداد اعلان‌های خوانده‌نشده:", error);
    }
}

async function markAllNotificationsRead() {
    try {
        await apiRequest("/notifications/read-all", {
            method: "PATCH"
        });

        await loadNotifications();
        await loadUnreadNotificationsCount();
    } catch (error) {
        alert(error.message || "ثبت خواندن اعلان‌ها ناموفق بود.");
    }
}

function setupNotifications() {
    document.getElementById("markAllNotificationsRead")
        ?.addEventListener("click", markAllNotificationsRead);

    document.querySelectorAll('a[href="#notifications"]').forEach(link => {
        link.addEventListener("click", () => {
            loadNotifications();
        });
    });

    loadNotifications();
    loadUnreadNotificationsCount();
}

document.addEventListener("DOMContentLoaded", setupNotifications);