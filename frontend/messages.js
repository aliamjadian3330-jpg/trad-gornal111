
const API_BASE = "http://localhost:5000/api";

const token = localStorage.getItem("token");

let currentUser = null;
let currentChatUser = null;

let conversations = [];
let friends = [];
let outgoingRequests = [];
let incomingRequests = [];

let searchTimer = null;
let searchSequence = 0;
let lastSearchResults = [];

const conversationList = document.getElementById("conversationList");
const friendsList = document.getElementById("friendsList");
const conversationCount = document.getElementById("conversationCount");
const contactSearch = document.getElementById("contactSearch");

const userSearch = document.getElementById("userSearch");
const userSearchResults = document.getElementById("userSearchResults");

const chatEmpty = document.getElementById("chatEmpty");
const chatContent = document.getElementById("chatContent");
const chatAvatar = document.getElementById("chatAvatar");
const chatName = document.getElementById("chatName");
const messageList = document.getElementById("messageList");

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendMessageBtn = document.getElementById("sendMessageBtn");


// ==============================
// ابزارهای عمومی
// ==============================

function authHeaders() {
    return {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };
}

async function apiRequest(path, options = {}) {

    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...authHeaders(),
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "login.html";
        throw new Error("نشست شما منقضی شده است.");
    }

    if (!response.ok || data.success === false) {
        throw new Error(data.message || "خطا در ارتباط با سرور");
    }

    return data;
}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[char]));
}


function getAvatar(url, name = "م") {

    if (url) {
        return url.startsWith("http")
            ? url
            : `http://localhost:5000${url}`;
    }

    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=e5edf6&color=173b63`;
}


function formatTime(date) {

    return new Date(date).toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit"
    });
}


// ==============================
// دریافت اطلاعات کاربر
// ==============================

async function loadCurrentUser() {

    const result = await apiRequest("/users/me");

    currentUser = result.data;
}


// ==============================
// دریافت گفت‌وگوها
// ==============================

async function loadConversations() {

    const result = await apiRequest("/messages");

    conversations = result.data || [];

    renderConversations();
}


function renderConversations() {

    conversationCount.textContent =
        conversations.length.toLocaleString("fa-IR");

    if (!conversations.length) {

        conversationList.innerHTML = `
            <div class="empty-list">
                هنوز گفت‌وگویی نداری.
            </div>
        `;

        return;
    }

    conversationList.innerHTML = conversations.map(user => `

        <button
            class="conversation-item ${
                Number(currentChatUser?.id) === Number(user.user_id)
                    ? "active"
                    : ""
            }"
            data-user-id="${Number(user.user_id)}"
            type="button"
        >

            <img
                class="user-avatar"
                src="${escapeHTML(getAvatar(user.avatar_url, user.full_name))}"
                alt=""
            >

            <div class="user-info">

                <strong>${escapeHTML(user.full_name)}</strong>

                <p>${escapeHTML(user.last_message || "")}</p>

            </div>

            ${
                Number(user.unread_count) > 0
                    ? `
                        <span class="unread-badge">
                            ${Number(user.unread_count).toLocaleString("fa-IR")}
                        </span>
                    `
                    : ""
            }

        </button>

    `).join("");

    conversationList
        .querySelectorAll("[data-user-id]")
        .forEach(button => {

            button.addEventListener("click", () => {
                openConversation(button.dataset.userId);
            });

        });
}


// ==============================
// دریافت دوستان
// ==============================

async function loadFriends() {

    const result = await apiRequest("/friends");

    friends = result.data || [];

    renderFriends();
}


function renderFriends() {

    if (!friends.length) {

        friendsList.innerHTML = `
            <div class="empty-list">
                هنوز دوستی نداری.
            </div>
        `;

        return;
    }

    friendsList.innerHTML = friends.map(friend => `

        <button
            class="friend-item"
            type="button"
            data-friend-id="${Number(friend.id)}"
        >

            <img
                class="user-avatar"
                src="${escapeHTML(getAvatar(friend.avatar_url, friend.full_name))}"
                alt=""
            >

            <div class="user-info">

                <strong>${escapeHTML(friend.full_name)}</strong>

                <p>${escapeHTML(friend.university || "")}</p>

            </div>

        </button>

    `).join("");

    friendsList
        .querySelectorAll("[data-friend-id]")
        .forEach(button => {

            button.addEventListener("click", () => {

                const friend = friends.find(item =>
                    Number(item.id) === Number(button.dataset.friendId)
                );

                if (friend) {
                    openConversation(friend.id, friend);
                }

            });

        });
}


// ==============================
// دریافت درخواست‌های دوستی
// ==============================


async function loadFriendRequests() {

    const [outgoing, incoming] = await Promise.all([
        apiRequest("/friends/requests/outgoing"),
        apiRequest("/friends/requests/incoming")
    ]);

    outgoingRequests = outgoing.data || [];
    incomingRequests = incoming.data || [];

    renderIncomingRequests();
}


function renderIncomingRequests() {

    const count = document.getElementById("incomingRequestsCount");
    const list = document.getElementById("incomingRequestsList");

    count.textContent = incomingRequests.length.toLocaleString("fa-IR");

    if (!incomingRequests.length) {
        list.innerHTML = `
            <p class="search-hint">
                درخواست دوستی جدیدی نداری.
            </p>
        `;
        return;
    }

    list.innerHTML = incomingRequests.map(request => `
        <div class="friend-request-item">

            <div class="friend-request-user">

                <img
                    src="${escapeHTML(getAvatar(request.avatar_url, request.full_name))}"
                    alt=""
                >

                <div>
                    <strong>${escapeHTML(request.full_name)}</strong>
                    <p class="search-hint">درخواست دوستی فرستاده است.</p>
                </div>

            </div>

            <div class="friend-request-actions">

                <button
                    class="accept-request-btn"
                    type="button"
                    data-request-id="${Number(request.id)}"
                    data-status="accepted"
                >
                    قبول درخواست
                </button>

                <button
                    class="reject-request-btn"
                    type="button"
                    data-request-id="${Number(request.id)}"
                    data-status="rejected"
                >
                    رد درخواست
                </button>

            </div>

        </div>
    `).join("");

    list.querySelectorAll("[data-request-id]").forEach(button => {

        button.addEventListener("click", () => {
            respondToFriendRequest(
                button.dataset.requestId,
                button.dataset.status,
                button
            );
        });

    });
}


async function respondToFriendRequest(requestId, status, button) {

    const buttons = document.querySelectorAll(
        `[data-request-id="${requestId}"]`
    );

    buttons.forEach(item => item.disabled = true);

    try {

        await apiRequest(`/friends/requests/${requestId}`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });

        await Promise.all([
            loadFriendRequests(),
            loadFriends()
        ]);

        renderUserSearchResults();

    } catch (error) {

        buttons.forEach(item => item.disabled = false);

        alert(error.message);

    }

}


// ==============================
// جست‌وجوی کاربران
// ==============================

userSearch.addEventListener("input", () => {

    clearTimeout(searchTimer);

    const query = userSearch.value.trim();

    if (query.length < 2) {

        searchSequence++;

        lastSearchResults = [];

        userSearchResults.innerHTML = `
            <p class="search-hint">
                برای جست‌وجو حداقل دو حرف وارد کن.
            </p>
        `;

        return;
    }

    userSearchResults.innerHTML = `
        <p class="search-hint">
            در حال جست‌وجوی دانشجویان...
        </p>
    `;

    searchTimer = setTimeout(() => {
        searchUsers(query);
    }, 450);

});


async function searchUsers(query) {

    const sequence = ++searchSequence;

    try {

        const result = await apiRequest(
            `/users/search?q=${encodeURIComponent(query)}`
        );

        if (sequence !== searchSequence) return;

        lastSearchResults = result.data || [];

        renderUserSearchResults();

    } catch (error) {

        if (sequence !== searchSequence) return;

        userSearchResults.innerHTML = `
            <p class="search-empty">
                ${escapeHTML(error.message)}
            </p>
        `;

    }

}


// ==============================
// نمایش نتایج جست‌وجو
// ==============================

function renderUserSearchResults() {

    if (!lastSearchResults.length) {

        userSearchResults.innerHTML = `
            <p class="search-empty">
                دانشجویی با این نام پیدا نشد.
            </p>
        `;

        return;
    }

    userSearchResults.innerHTML = lastSearchResults.map(user => {

        const id = Number(user.id);

        const isFriend = friends.some(friend =>
            Number(friend.id) === id
        );

        const requestSent = outgoingRequests.some(request =>
            Number(request.receiver_id) === id &&
            request.status === "pending"
        );

        const requestReceived = incomingRequests.some(request =>
            Number(request.sender_id) === id &&
            request.status === "pending"
        );

        let buttonHTML = "";

        if (isFriend) {

            buttonHTML = `
                <button
                    class="add-friend-btn"
                    type="button"
                    data-open-chat="${id}"
                >
                    پیام
                </button>
            `;

        } else if (requestSent) {

            buttonHTML = `
                <button
                    class="add-friend-btn"
                    type="button"
                    disabled
                >
                    درخواست ارسال شد
                </button>
            `;

        } else if (requestReceived) {

            buttonHTML = `
                <button
                    class="add-friend-btn"
                    type="button"
                    disabled
                >
                    درخواست دریافتی
                </button>
            `;

        } else {

            buttonHTML = `
                <button
                    class="add-friend-btn"
                    type="button"
                    data-add-friend="${id}"
                >
                    افزودن دوست
                </button>
            `;

        }

        return `

            <div class="search-result-item">

                <img
                    class="user-avatar"
                    src="${escapeHTML(getAvatar(user.avatar_url, user.full_name))}"
                    alt=""
                >

                <div class="search-result-info">

                    <strong>${escapeHTML(user.full_name)}</strong>

                    <span>
                        ${escapeHTML(user.university || "دانشجو")}
                    </span>

                </div>

                ${buttonHTML}

            </div>

        `;

    }).join("");


    // دکمه ارسال درخواست دوستی

    userSearchResults
        .querySelectorAll("[data-add-friend]")
        .forEach(button => {

            button.addEventListener("click", () => {

                sendFriendRequest(button.dataset.addFriend, button);

            });

        });


    // دکمه پیام به دوستان

    userSearchResults
        .querySelectorAll("[data-open-chat]")
        .forEach(button => {

            button.addEventListener("click", () => {

                const friend = friends.find(item =>
                    Number(item.id) === Number(button.dataset.openChat)
                );

                if (friend) {
                    openConversation(friend.id, friend);
                }

            });

        });

}


// ==============================
// ارسال درخواست دوستی
// ==============================

async function sendFriendRequest(receiverId, button) {

    button.disabled = true;
    button.textContent = "در حال ارسال...";

    try {

        const result = await apiRequest("/friends/requests", {

            method: "POST",

            body: JSON.stringify({
                receiver_id: Number(receiverId)
            })

        });

        if (result.data) {
            outgoingRequests.push(result.data);
        }

        renderUserSearchResults();

        alert("درخواست دوستی با موفقیت ارسال شد.");

    } catch (error) {

        button.disabled = false;
        button.textContent = "افزودن دوست";

        alert(error.message);

    }

}


// ==============================
// باز کردن گفت‌وگو
// ==============================

async function openConversation(userId, friendData = null) {

    try {

        const id = Number(userId);

        currentChatUser =
            conversations.find(item =>
                Number(item.user_id) === id
            ) ||
            friendData ||
            friends.find(item =>
                Number(item.id) === id
            );

        if (!currentChatUser) {
            throw new Error("اطلاعات کاربر پیدا نشد.");
        }

        currentChatUser.id = id;

        // نمایش چت
        chatEmpty.hidden = true;
        chatContent.hidden = false;

        // باز کردن حالت چت در موبایل
        document.getElementById("messenger")
            .classList.add("chat-open");

        chatName.textContent = currentChatUser.full_name;

        chatAvatar.src = getAvatar(
            currentChatUser.avatar_url,
            currentChatUser.full_name
        );

        messageList.innerHTML = `
            <div class="loading">
                در حال دریافت پیام‌ها...
            </div>
        `;

        renderConversations();

        const result = await apiRequest(`/messages/${id}`);

        renderMessages(result.data || []);

        await apiRequest(`/messages/${id}/read`, {
            method: "PATCH"
        });

        await loadConversations();

    } catch (error) {

        alert(error.message);

    }

}

// ==============================
// نمایش پیام‌ها
// ==============================


function renderMessages(messages) {

    if (!messages.length) {
        messageList.innerHTML = `
            <div class="empty-list">
                هنوز پیامی در این گفت‌وگو وجود ندارد.
                <br>
                اولین پیام را تو بفرست!
            </div>
        `;
        return;
    }

    messageList.innerHTML = messages.map(message => {

        const mine =
            Number(message.sender_id) === Number(currentUser.id);

        const isRead =
            message.is_read === true ||
            message.is_read === "true" ||
            message.is_read === "t" ||
            Number(message.is_read) === 1;

        return `
            <div class="message ${mine ? "mine" : "theirs"}">

                ${
                    message.message_type === "story_reply"
                        ? `
                            <span class="story-reply-label">
                                پاسخ به استوری
                            </span>
                        `
                        : ""
                }

                <div class="message-content">
                    ${escapeHTML(message.content)}
                </div>

                <div class="message-meta">

                    <span class="message-time">
                        ${formatTime(message.created_at)}
                    </span>

                    ${
                        mine
                            ? `
                                <span class="message-status ${
                                    isRead ? "read" : "sent"
                                }">
                                    ${isRead ? "✓✓" : "✓"}
                                    <small>
                                        ${isRead ? "خوانده شد" : "ارسال شد"}
                                    </small>
                                </span>
                            `
                            : ""
                    }

                </div>

            </div>
        `;

    }).join("");

    messageList.scrollTop = messageList.scrollHeight;
}


// ==============================
// ارسال پیام
// ==============================

messageForm.addEventListener("submit", async event => {

    event.preventDefault();

    const content = messageInput.value.trim();

    if (!content || !currentChatUser) return;

    sendMessageBtn.disabled = true;

    try {

        await apiRequest(`/messages/${currentChatUser.id}`, {

            method: "POST",

            body: JSON.stringify({ content })

        });

        messageInput.value = "";

        const result = await apiRequest(
            `/messages/${currentChatUser.id}`
        );

        renderMessages(result.data || []);

        await loadConversations();

    } catch (error) {

        alert(error.message);

    } finally {

        sendMessageBtn.disabled = false;
        messageInput.focus();

    }

});


// ==============================
// جست‌وجوی گفت‌وگوهای قبلی
// ==============================

contactSearch.addEventListener("input", () => {

    const query = contactSearch.value
        .trim()
        .toLocaleLowerCase();

    document
        .querySelectorAll(".conversation-item")
        .forEach(item => {

            const name =
                item.querySelector(".user-info strong")?.textContent || "";

            item.style.display =
                name.toLocaleLowerCase().includes(query)
                    ? "flex"
                    : "none";

        });

});


// ==============================
// شروع پیام‌رسان
// ==============================

async function initMessenger() {

    if (
        !token ||
        token === "undefined" ||
        token.split(".").length !== 3
    ) {

        window.location.href = "login.html";
        return;

    }

    try {

        await loadCurrentUser();

        await Promise.all([

            loadConversations(),

            loadFriends(),

            loadFriendRequests()

        ]);

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "بارگذاری پیام‌رسان با خطا مواجه شد."
        );

    }

}



const backToContactsBtn = document.getElementById("backToContacts");

if (backToContactsBtn) {

    backToContactsBtn.addEventListener("click", () => {

        document.getElementById("messenger")
            .classList.remove("chat-open");

        chatContent.hidden = true;
        chatEmpty.hidden = false;

    });

}

initMessenger();
