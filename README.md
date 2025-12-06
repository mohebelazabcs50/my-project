# Password Manager
#### Video Demo:  <URL HERE>
#### Description:

# Localhost Secure End-to-End Encrypted Password Manager

Single-user friendly password manager that keeps all secrets on your machine. Passwords are end-to-end encrypted in the browser with AES‑256‑GCM using a key derived from your master password via PBKDF2. The master password itself never leaves the browser—only a derived authentication secret is sent to the backend (and stored hashed with bcrypt). Authentication uses JWTs for stateless API calls.

## Project layout

```
D:/password
├── backend/
│   ├── app.py                 # Flask API with JWT + SQLite storage
│   ├── database.py            # SQLite helpers and schema bootstrap
│   └── requirements.txt
└── frontend/
    ├── css/styles.css
    ├── js/
    │   ├── crypto.js          # WebCrypto PBKDF2 + AES-GCM helpers
    │   ├── dashboard.js       # Fetch/decrypt/password CRUD logic
    │   ├── helpers.js         # Fetch helpers + storage + utilities
    │   ├── iconLibrary.js     # Built-in icon presets for entries
    │   ├── login.js
    │   └── signup.js
    ├── dashboard.html
    ├── login.html
    └── signup.html
```

## Prerequisites

- Python 3.11+
- Node/npm not required (vanilla JS served statically)
- Modern browser with WebCrypto + clipboard support (Edge, Chrome, Firefox, Safari)

## Backend setup

```powershell
cd D:\password\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

setx JWT_SECRET "super-long-random-secret"          # once
set JWT_SECRET=super-long-random-secret             # for current shell (PowerShell)
python app.py
```

Environment variables:

- `JWT_SECRET` – required for signing tokens (change default!).
- `JWT_EXPIRES_MINUTES` – token lifetime (default 120).
- `DATABASE_PATH` – optional custom path for the SQLite vault.

The API listens on `http://127.0.0.1:5000`. Tables are created automatically on first run (`backend/vault.db`).

## Frontend setup

Serve the static files from `frontend/`. Any static server works; simplest is Python's:

```powershell
cd D:\password\frontend
python -m http.server 8000
```

Then open `http://127.0.0.1:8000/signup.html` in your browser. (Direct `file://` access will hit CORS/ESM limitations.)

## How encryption works

1. **KDF salt** – generated client-side on sign-up and stored server-side (and locally). During login the client fetches it via `/auth/salt`.
2. **PBKDF2** – 250k iterations, SHA-256. Two outputs:
   - AES-256-GCM key for password encryption/decryption.
   - Authentication secret (PBKDF2 on `salt || "auth"`) sent to the backend, which stores a bcrypt hash of that secret.
3. **AES-256-GCM** – each password uses a random 96-bit IV; ciphertext + IV are sent to the backend.
4. **Master password privacy** – only derived data leaves the browser; plaintext never does.

## REST API summary

| Method | Path                    | Auth        | Body / Query                                                            | Notes                                                                 |
| ------ | ----------------------- | ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| POST   | `/register`             | none        | `{username, auth_secret, kdf_salt}`                                     | Stores bcrypt hash + salt for KDF.                                     |
| GET    | `/auth/salt?username=`  | none        | query param                                                             | Returns `{kdf_salt}` for KDF derivation.                               |
| POST   | `/login`                | none        | `{username, auth_secret}`                                               | Verifies bcrypt hash, returns `{token, kdf_salt}`.                     |
| POST   | `/add_password`         | Bearer JWT  | `{site, username, encrypted_password, iv}`                              | Persists encrypted blob.                                              |
| GET    | `/get_passwords`        | Bearer JWT  | –                                                                       | Returns list of stored entries.                                       |
| DELETE | `/passwords/:id`        | Bearer JWT  | –                                                                       | Removes an entry for that user.                                       |

## Using the app

1. Visit `/signup.html`, choose a username + master password (store it safely; no reset).
2. After creating an account, log in via `/login.html`. On success you're redirected to `/dashboard.html`.
3. Add passwords from the dashboard. Each entry is encrypted before it ever hits the backend.
4. Pick an icon from the built-in library, fetch the site’s favicon automatically, or upload your own ≤100KB PNG/JPG/WebP to visually identify the credential.
5. Use the generator button to create strong random passwords, then click “Copy password” to place the decrypted secret on your clipboard (stays in-memory only).

## Security considerations

- JWT secret **must** be changed before real use.
- Salt + ciphertext stored in SQLite are not sensitive without your master password.
- Do **not** serve this beyond localhost without adding HTTPS, rate limiting, CSRF protection, etc.
- Clipboard data remains available to other local apps—clear it if needed.
- There is no account recovery. Losing the master password means losing all entries.

## Troubleshooting

- If login fails immediately, ensure the backend is running and that the salt endpoint is reachable (`/auth/salt`).
- Browser console logs detailed errors (the UI shows short toasts).
- Delete `backend/vault.db` if you want a clean slate (this wipes all stored data).

TODO