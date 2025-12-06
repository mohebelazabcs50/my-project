export const API_BASE_URL = "http://127.0.0.1:5000";

const textEncoder = new TextEncoder();

export const storage = {
    saveToken(token) {
        localStorage.setItem("vaultToken", token);
    },
    getToken() {
        return localStorage.getItem("vaultToken");
    },
    saveUsername(username) {
        localStorage.setItem("vaultUsername", username);
    },
    getUsername() {
        return localStorage.getItem("vaultUsername");
    },
    saveKdfSalt(saltBase64) {
        localStorage.setItem("vaultKdfSalt", saltBase64);
    },
    getKdfSalt() {
        return localStorage.getItem("vaultKdfSalt");
    },
    saveEncryptionKey(base64Key) {
        sessionStorage.setItem("vaultEncryptionKey", base64Key);
    },
    getEncryptionKey() {
        return sessionStorage.getItem("vaultEncryptionKey");
    },
    clearSession() {
        localStorage.removeItem("vaultToken");
        localStorage.removeItem("vaultUsername");
        localStorage.removeItem("vaultKdfSalt");
        sessionStorage.removeItem("vaultEncryptionKey");
    }
};

export function showToast(container, message, variant = "success") {
    if (!container) {
        return;
    }
    container.className = `toast ${variant}`;
    container.textContent = message;
}

export function bufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary);
}

export function base64ToBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}

export function concatSalt(baseSalt, label) {
    const labelBytes = textEncoder.encode(label);
    const result = new Uint8Array(baseSalt.length + labelBytes.length);
    result.set(baseSalt);
    result.set(labelBytes, baseSalt.length);
    return result;
}

