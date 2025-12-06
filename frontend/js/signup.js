import { API_BASE_URL, bufferToBase64, showToast, storage } from "./helpers.js";
import { deriveKeys, exportEncryptionKey, getRandomSalt } from "./crypto.js";

const form = document.getElementById("signup-form");
const toastContainer = document.getElementById("signup-toast");

form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showToast(toastContainer, "", "success");

    const formData = new FormData(form);
    const username = (formData.get("username") || "").toString().trim().toLowerCase();
    const masterPassword = formData.get("masterPassword")?.toString() ?? "";
    const confirmPassword = formData.get("confirmPassword")?.toString() ?? "";

    if (!username || !masterPassword) {
        showToast(toastContainer, "Username and password are required", "error");
        return;
    }

    if (masterPassword !== confirmPassword) {
        showToast(toastContainer, "Passwords do not match", "error");
        return;
    }

    if (!isPasswordValid(masterPassword)) {
        showToast(
            toastContainer,
            "Password must use only letters, numbers, !@#$%^&*()_+ and include at least one of each type",
            "error"
        );
        return;
    }

    try {
        const saltBytes = getRandomSalt();
        const { encryptionKey, authSecret } = await deriveKeys(masterPassword, saltBytes);
        const authSecretBase64 = bufferToBase64(authSecret);

        const response = await fetch(`${API_BASE_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username,
                auth_secret: authSecretBase64,
                kdf_salt: bufferToBase64(saltBytes)
            })
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload.error || "Registration failed");
        }

        // Cache username and salt locally for convenience (no secrets stored).
        storage.saveUsername(username);
        storage.saveKdfSalt(bufferToBase64(saltBytes));
        const exportedKey = await exportEncryptionKey(encryptionKey);
        storage.saveEncryptionKey(exportedKey);

        showToast(toastContainer, "Account created. Redirecting to login…");
        setTimeout(() => {
            window.location.href = "login.html";
        }, 1000);
    } catch (error) {
        console.error(error);
        showToast(toastContainer, error.message, "error");
    }
});

function isPasswordValid(password) {
    const allowedChars = /^[A-Za-z0-9!@#$%^&*()_+]+$/;
    const hasLetter = /[A-Za-z]/;
    const hasNumber = /\d/;
    const hasSpecial = /[!@#$%^&*()_+]/;
    return (
        allowedChars.test(password) &&
        hasLetter.test(password) &&
        hasNumber.test(password) &&
        hasSpecial.test(password)
    );
}

