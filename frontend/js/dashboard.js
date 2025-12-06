import { API_BASE_URL, showToast, storage } from "./helpers.js";
import {
    decryptSecret,
    encryptSecret,
    importEncryptionKey
} from "./crypto.js";
import { ICON_LIBRARY, getIconFromLibraryId, getIconUrlForDomain } from "./iconLibrary.js";

const addPasswordForm = document.getElementById("add-password-form");
const passwordListEl = document.getElementById("password-list");
const toastContainer = document.getElementById("dashboard-toast");
const logoutBtn = document.getElementById("logout-btn");
const generateBtn = document.getElementById("generate-password");
const iconLibraryEl = document.getElementById("icon-library");
const customIconInput = document.getElementById("custom-icon-input");
const customIconPreview = document.getElementById("custom-icon-preview");
const fetchIconBtn = document.getElementById("fetch-icon-btn");
const remoteIconPreview = document.getElementById("remote-icon-preview");
const openIconPickerBtn = document.getElementById("open-icon-picker");
const closeIconPickerBtn = document.getElementById("close-icon-picker");
const iconModal = document.getElementById("icon-modal");
const iconSearchInput = document.getElementById("icon-search");
const selectedIconPill = document.getElementById("selected-icon-pill");

let encryptionKey;
let selectedIconType = "remote";
let selectedIconValue = "";
let customIconDataUrl = null;
let remoteIconUrl = null;
let selectedLibraryId = ICON_LIBRARY[0]?.id ?? null;
fetchIconBtn?.addEventListener("click", async () => {
    const siteInput = addPasswordForm?.elements.namedItem("site");
    if (!(siteInput instanceof HTMLInputElement)) return;
    const siteValue = siteInput.value.trim();
    if (!siteValue) {
        showToast(toastContainer, "Enter the website/app first", "error");
        return;
    }
    try {
        const normalizedUrl = normalizeSiteUrl(siteValue);
        remoteIconUrl = `https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(
            normalizedUrl
        )}`;
        selectedIconType = "remote";
        selectedIconValue = remoteIconUrl;
        selectedLibraryId = null;
        customIconDataUrl = null;
        if (remoteIconPreview) {
            remoteIconPreview.hidden = false;
            remoteIconPreview.innerHTML = `<img src="${remoteIconUrl}" alt="Site icon" />`;
        }
        if (customIconPreview) {
            customIconPreview.hidden = true;
            customIconPreview.innerHTML = "";
        }
        if (customIconInput) customIconInput.value = "";
        highlightSelectedIcon("");
        showToast(toastContainer, "Fetched site icon", "success");
        updateSelectedIconPill(new URL(normalizedUrl).hostname, remoteIconUrl);
    } catch (error) {
        console.error(error);
        showToast(toastContainer, "Unable to fetch site icon. Ensure the URL is valid.", "error");
    }
});

function normalizeSiteUrl(siteValue) {
    try {
        const asUrl = new URL(siteValue.includes("://") ? siteValue : `https://${siteValue}`);
        return asUrl.origin;
    } catch {
        throw new Error("Invalid URL");
    }
}


function renderIconLibrary(filterText = "") {
    if (!iconLibraryEl) return;
    const query = filterText.trim().toLowerCase();
    iconLibraryEl.innerHTML = "";
    ICON_LIBRARY.filter((icon) =>
        query ? icon.label.toLowerCase().includes(query) : true
    ).forEach((icon) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "icon-option";
        option.dataset.id = icon.id;
        const iconUrl = getIconUrlForDomain(icon.domain);
        option.innerHTML = `<img src="${iconUrl}" alt="${icon.label} icon" />${icon.label}`;
        option.addEventListener("click", () => {
            selectedIconType = "remote";
            selectedIconValue = iconUrl;
            selectedLibraryId = icon.id;
            remoteIconUrl = iconUrl;
            customIconDataUrl = null;
            updateSelectedIconPill(icon.label, iconUrl);
            if (customIconPreview) {
                customIconPreview.hidden = true;
                customIconPreview.innerHTML = "";
            }
            if (customIconInput) {
                customIconInput.value = "";
            }
            if (remoteIconPreview) {
                remoteIconPreview.hidden = true;
                remoteIconPreview.innerHTML = "";
            }
            highlightSelectedIcon(icon.id);
            closeIconModal();
        });
        iconLibraryEl.appendChild(option);
    });
    highlightSelectedIcon(selectedLibraryId ?? "");
}

function highlightSelectedIcon(activeId) {
    if (!iconLibraryEl) return;
    iconLibraryEl.querySelectorAll(".icon-option").forEach((node) => {
        if (node.dataset.id === activeId) {
            node.classList.add("active");
        } else {
            node.classList.remove("active");
        }
    });
}

customIconInput?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
        return;
    }
    if (file.size > 100 * 1024) {
        showToast(toastContainer, "Icon must be smaller than 100KB", "error");
        event.target.value = "";
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        customIconDataUrl = reader.result;
        selectedIconType = "upload";
        selectedIconValue = "";
        selectedLibraryId = null;
        remoteIconUrl = null;
        if (customIconPreview) {
            customIconPreview.hidden = false;
            customIconPreview.innerHTML = `<img src="${customIconDataUrl}" alt="Custom icon preview" />`;
        }
        if (remoteIconPreview) {
            remoteIconPreview.hidden = true;
            remoteIconPreview.innerHTML = "";
        }
        updateSelectedIconPill("Custom icon", customIconDataUrl);
        highlightSelectedIcon("");
    };
    reader.readAsDataURL(file);
});

async function ensureAuth() {
    const token = storage.getToken();
    const exportedKey = storage.getEncryptionKey();
    if (!token || !exportedKey) {
        window.location.href = "login.html";
        return null;
    }
    encryptionKey = await importEncryptionKey(exportedKey);
    return token;
}

function getAuthHeaders() {
    const token = storage.getToken();
    if (!token) {
        throw new Error("Missing token");
    }
    return {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };
}

function renderPasswordCard(entry) {
    const card = document.createElement("div");
    card.className = "password-card";
    card.dataset.id = entry.id;
    const iconMarkup = (() => {
        if (entry.icon_type === "upload" && entry.icon_value) {
            return `<div class="entry-icon"><img src="${entry.icon_value}" alt="${entry.site} icon" /></div>`;
        }
        if (entry.icon_type === "remote" && entry.icon_value) {
            return `<div class="entry-icon"><img src="${entry.icon_value}" alt="${entry.site} icon" /></div>`;
        }
        if (entry.icon_type === "library" && entry.icon_value) {
            const libraryIcon = getIconFromLibraryId(entry.icon_value);
            const libraryUrl = libraryIcon
                ? getIconUrlForDomain(libraryIcon.domain)
                : null;
            if (libraryUrl) {
                return `<div class="entry-icon"><img src="${libraryUrl}" alt="${entry.site} icon" /></div>`;
            }
        }
        return `<div class="entry-icon"><span>🔐</span></div>`;
    })();

    card.innerHTML = `
        <div>
            ${iconMarkup}
            <div class="tag">${entry.site}</div>
            <h3>${entry.username}</h3>
            <p data-password>${entry.decrypted}</p>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
            <button data-copy>Copy password</button>
            <button data-delete class="secondary">Delete</button>
        </div>
    `;

    card.querySelector("[data-copy]")?.addEventListener("click", async () => {
        await navigator.clipboard.writeText(entry.decrypted);
        showToast(toastContainer, `Password copied for ${entry.site}`);
    });

    card.querySelector("[data-delete]")?.addEventListener("click", () =>
        deletePassword(entry.id)
    );

    return card;
}

async function fetchPasswords() {
    const token = await ensureAuth();
    if (!token) return;

    try {
        const response = await fetch(`${API_BASE_URL}/get_passwords`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!response.ok) {
            throw new Error("Failed to fetch passwords");
        }
        const payload = await response.json();
        passwordListEl.innerHTML = "";

        if (!payload.passwords.length) {
            passwordListEl.innerHTML = `<p class="muted">No passwords yet.</p>`;
            return;
        }

        for (const entry of payload.passwords) {
            const decrypted = await decryptSecret(
                encryptionKey,
                entry.encrypted_password,
                entry.iv
            );
            const node = renderPasswordCard({ ...entry, decrypted });
            passwordListEl.appendChild(node);
        }
    } catch (error) {
        console.error(error);
        showToast(toastContainer, error.message, "error");
        if (error.message.toLowerCase().includes("token")) {
            storage.clearSession();
            window.location.href = "login.html";
        }
    }
}

addPasswordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = await ensureAuth();
    if (!token) return;

    const formData = new FormData(addPasswordForm);
    const site = (formData.get("site") || "").toString().trim();
    const accountUsername = (formData.get("accountUsername") || "").toString().trim();
    const accountPassword = (formData.get("accountPassword") || "").toString();

    if (!site || !accountUsername || !accountPassword) {
        showToast(toastContainer, "All fields are required", "error");
        return;
    }

    try {
        const { ciphertext, iv } = await encryptSecret(encryptionKey, accountPassword);
        const response = await fetch(`${API_BASE_URL}/add_password`, {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({
                site,
                username: accountUsername,
                encrypted_password: ciphertext,
                iv,
                icon_type: selectedIconType,
                icon_value:
                    selectedIconType === "upload"
                        ? customIconDataUrl
                        : selectedIconType === "remote"
                        ? remoteIconUrl
                        : selectedIconValue
            })
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload.error || "Failed to store password");
        }

        addPasswordForm.reset();
        resetIconSelection();
        showToast(toastContainer, "Password stored securely");
        fetchPasswords();
    } catch (error) {
        console.error(error);
        showToast(toastContainer, error.message, "error");
    }
});

async function deletePassword(passwordId) {
    try {
        const response = await fetch(`${API_BASE_URL}/passwords/${passwordId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${storage.getToken()}`
            }
        });
        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload.error || "Unable to delete password");
        }
        showToast(toastContainer, "Entry deleted");
        fetchPasswords();
    } catch (error) {
        console.error(error);
        showToast(toastContainer, error.message, "error");
    }
}

logoutBtn?.addEventListener("click", () => {
    storage.clearSession();
    window.location.href = "login.html";
});

generateBtn?.addEventListener("click", () => {
    const passwordField = addPasswordForm?.elements.namedItem("accountPassword");
    if (!(passwordField instanceof HTMLInputElement)) return;
    passwordField.value = generateStrongPassword();
});

function generateStrongPassword(length = 20) {
    const charset =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}";
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    return Array.from(values, (value) => charset[value % charset.length]).join("");
}

function updateSelectedIconPill(label, iconUrl) {
    if (!selectedIconPill) return;
    selectedIconPill.innerHTML = iconUrl
        ? `<img src="${iconUrl}" alt="${label}" /><strong>${label}</strong>`
        : `<span>🔐</span><strong>${label}</strong>`;
}

function openIconModal() {
    iconModal?.removeAttribute("hidden");
}

function closeIconModal() {
    iconModal?.setAttribute("hidden", "");
}

function resetIconSelection() {
    selectedIconType = "remote";
    selectedLibraryId = ICON_LIBRARY[0]?.id ?? null;
    if (selectedLibraryId) {
        const libraryIcon = getIconFromLibraryId(selectedLibraryId);
        const iconUrl = libraryIcon ? getIconUrlForDomain(libraryIcon.domain) : null;
        remoteIconUrl = iconUrl;
        selectedIconValue = iconUrl ?? "";
        updateSelectedIconPill(libraryIcon?.label ?? "Icon", iconUrl);
    } else {
        selectedIconValue = "";
        remoteIconUrl = null;
        updateSelectedIconPill("Icon", null);
    }
    customIconDataUrl = null;
    if (customIconInput) customIconInput.value = "";
    if (customIconPreview) {
        customIconPreview.hidden = true;
        customIconPreview.innerHTML = "";
    }
    if (remoteIconPreview) {
        remoteIconPreview.hidden = true;
        remoteIconPreview.innerHTML = "";
    }
    highlightSelectedIcon(selectedLibraryId ?? "");
}

openIconPickerBtn?.addEventListener("click", () => {
    renderIconLibrary(iconSearchInput?.value ?? "");
    openIconModal();
});

closeIconPickerBtn?.addEventListener("click", () => closeIconModal());

iconModal?.addEventListener("click", (event) => {
    if (event.target === iconModal) {
        closeIconModal();
    }
});

iconSearchInput?.addEventListener("input", (event) => {
    renderIconLibrary(event.target.value);
});

resetIconSelection();
renderIconLibrary();
ensureAuth().then(fetchPasswords);

