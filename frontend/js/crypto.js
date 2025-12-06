import { base64ToBuffer, bufferToBase64, concatSalt } from "./helpers.js";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function getRandomSalt(length = 16) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
}

async function getKeyMaterial(masterPassword) {
    return crypto.subtle.importKey(
        "raw",
        textEncoder.encode(masterPassword),
        "PBKDF2",
        false,
        ["deriveBits", "deriveKey"]
    );
}

export async function deriveKeys(masterPassword, saltBytes) {
    const keyMaterial = await getKeyMaterial(masterPassword);

    const iterations = 250_000;

    const encryptionKey = await crypto.subtle.deriveKey(
        {
            name: "PBKDF2",
            salt: saltBytes,
            iterations,
            hash: "SHA-256"
        },
        keyMaterial,
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
    );

    const authSalt = concatSalt(saltBytes, "auth");
    const authBits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: authSalt,
            iterations,
            hash: "SHA-256"
        },
        keyMaterial,
        256
    );

    return {
        encryptionKey,
        authSecret: new Uint8Array(authBits)
    };
}

export async function exportEncryptionKey(key) {
    const raw = await crypto.subtle.exportKey("raw", key);
    return bufferToBase64(raw);
}

export async function importEncryptionKey(base64Key) {
    return crypto.subtle.importKey(
        "raw",
        base64ToBuffer(base64Key),
        { name: "AES-GCM" },
        false,
        ["encrypt", "decrypt"]
    );
}

export async function encryptSecret(key, plaintext) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        textEncoder.encode(plaintext)
    );
    return {
        ciphertext: bufferToBase64(ciphertext),
        iv: bufferToBase64(iv)
    };
}

export async function decryptSecret(key, ciphertextBase64, ivBase64) {
    const cipherBuffer = base64ToBuffer(ciphertextBase64);
    const iv = new Uint8Array(base64ToBuffer(ivBase64));
    const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        cipherBuffer
    );
    return textDecoder.decode(plaintext);
}

