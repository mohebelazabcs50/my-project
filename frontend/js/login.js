import {
    API_BASE_URL,
    base64ToBuffer,
    bufferToBase64,
    showToast,
    storage
} from "./helpers.js";
import { deriveKeys, exportEncryptionKey } from "./crypto.js";

const form = document.getElementById("login-form");
const toastContainer = document.getElementById("login-toast");

form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showToast(toastContainer, "", "success");

    const formData = new FormData(form);
    const username = (formData.get("username") || "").toString().trim().toLowerCase();
    const masterPassword = formData.get("masterPassword")?.toString() ?? "";

    if (!username || !masterPassword) {
        showToast(toastContainer, "Username and master password are required", "error");
        return;
    }

    try {
        const saltResponse = await fetch(
            `${API_BASE_URL}/auth/salt?username=${encodeURIComponent(username)}`
        );
        if (!saltResponse.ok) {
            const payload = await saltResponse.json().catch(() => ({}));
            throw new Error(payload.error || "Unable to fetch KDF salt");
        }
        const { kdf_salt: kdfSalt } = await saltResponse.json();
        const saltBytes = new Uint8Array(base64ToBuffer(kdfSalt));

        const { encryptionKey, authSecret } = await deriveKeys(masterPassword, saltBytes);
        const authSecretBase64 = bufferToBase64(authSecret);

        const loginResponse = await fetch(`${API_BASE_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username,
                auth_secret: authSecretBase64
            })
        });

        if (!loginResponse.ok) {
            const payload = await loginResponse.json().catch(() => ({}));
            throw new Error(payload.error || "Login failed");
        }

        const payload = await loginResponse.json();
        storage.saveToken(payload.token);
        storage.saveUsername(username);
        storage.saveKdfSalt(kdfSalt);
        const exportedKey = await exportEncryptionKey(encryptionKey);
        storage.saveEncryptionKey(exportedKey);

        showToast(toastContainer, "Vault unlocked. Redirecting…");
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 800);
    } catch (error) {
        console.error(error);
        storage.clearSession();
        showToast(toastContainer, error.message, "error");
    }
});

