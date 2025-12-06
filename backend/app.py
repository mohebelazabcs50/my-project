import datetime
import os
from functools import wraps

import bcrypt
import jwt
from flask import Flask, jsonify, request
from flask_cors import CORS

from database import get_connection, init_db

JWT_SECRET = os.environ.get("JWT_SECRET", "change-me-in-production")
JWT_EXP_MINUTES = int(os.environ.get("JWT_EXPIRES_MINUTES", "120"))


def create_app():
    app = Flask(__name__)
    CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=False)
    init_db()

    def generate_token(user_id, username):
        payload = {
            "sub": user_id,
            "username": username,
            "exp": datetime.datetime.utcnow()
            + datetime.timedelta(minutes=JWT_EXP_MINUTES),
        }
        return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

    def token_required(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            auth_header = request.headers.get("Authorization", "")
            parts = auth_header.split()
            if len(parts) != 2 or parts[0].lower() != "bearer":
                return jsonify({"error": "Authorization header missing"}), 401
            token = parts[1]
            try:
                payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Token expired"}), 401
            except jwt.InvalidTokenError:
                return jsonify({"error": "Invalid token"}), 401

            request.user_id = payload["sub"]
            request.username = payload["username"]
            return fn(*args, **kwargs)

        return wrapper

    @app.post("/register")
    def register():
        data = request.get_json(force=True, silent=True) or {}
        username = (data.get("username") or "").strip().lower()
        auth_secret = data.get("auth_secret")
        kdf_salt = data.get("kdf_salt")

        if not username or not auth_secret or not kdf_salt:
            return jsonify({"error": "username, auth_secret and kdf_salt are required"}), 400

        with get_connection() as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE username = ?", (username,)
            ).fetchone()
            if existing:
                return jsonify({"error": "Username already exists"}), 409

            master_hash = bcrypt.hashpw(
                auth_secret.encode("utf-8"), bcrypt.gensalt(12)
            ).decode("utf-8")

            conn.execute(
                "INSERT INTO users (username, master_password_hash, kdf_salt) VALUES (?, ?, ?)",
                (username, master_hash, kdf_salt),
            )
            conn.commit()

        return jsonify({"message": "Registration successful"}), 201

    @app.get("/auth/salt")
    def get_salt():
        username = (request.args.get("username") or "").strip().lower()
        if not username:
            return jsonify({"error": "username is required"}), 400

        with get_connection() as conn:
            row = conn.execute(
                "SELECT kdf_salt FROM users WHERE username = ?", (username,)
            ).fetchone()
            if not row:
                return jsonify({"error": "User not found"}), 404

        return jsonify({"kdf_salt": row["kdf_salt"]})

    @app.post("/login")
    def login():
        data = request.get_json(force=True, silent=True) or {}
        username = (data.get("username") or "").strip().lower()
        auth_secret = data.get("auth_secret")
        if not username or not auth_secret:
            return jsonify({"error": "username and auth_secret are required"}), 400

        with get_connection() as conn:
            row = conn.execute(
                "SELECT id, master_password_hash, kdf_salt FROM users WHERE username = ?",
                (username,),
            ).fetchone()
            if not row:
                return jsonify({"error": "Invalid credentials"}), 401

            if not bcrypt.checkpw(
                auth_secret.encode("utf-8"), row["master_password_hash"].encode("utf-8")
            ):
                return jsonify({"error": "Invalid credentials"}), 401

        token = generate_token(row["id"], username)
        return jsonify({"token": token, "kdf_salt": row["kdf_salt"]})

    @app.post("/add_password")
    @token_required
    def add_password():
        data = request.get_json(force=True, silent=True) or {}
        site = (data.get("site") or "").strip()
        site_username = (data.get("username") or "").strip()
        encrypted_password = data.get("encrypted_password")
        iv = data.get("iv")
        icon_type = (data.get("icon_type") or "library").strip().lower()
        icon_value = data.get("icon_value")

        if not site or not site_username or not encrypted_password or not iv:
            return (
                jsonify(
                    {"error": "site, username, encrypted_password and iv are required"}
                ),
                400,
            )

        if icon_type not in {"library", "upload", "remote"}:
            return jsonify({"error": "icon_type must be 'library', 'upload', or 'remote'"}), 400

        with get_connection() as conn:
            conn.execute(
                """
                INSERT INTO passwords (user_id, site, username, encrypted_password, iv, icon_type, icon_value)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    request.user_id,
                    site,
                    site_username,
                    encrypted_password,
                    iv,
                    icon_type,
                    icon_value,
                ),
            )
            conn.commit()

        return jsonify({"message": "Password stored"}), 201

    @app.get("/get_passwords")
    @token_required
    def get_passwords():
        with get_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, site, username, encrypted_password, iv, icon_type, icon_value, created_at
                FROM passwords
                WHERE user_id = ?
                ORDER BY created_at DESC
                """,
                (request.user_id,),
            ).fetchall()

        passwords = [dict(row) for row in rows]
        return jsonify({"passwords": passwords})

    @app.delete("/passwords/<int:password_id>")
    @token_required
    def delete_password(password_id):
        with get_connection() as conn:
            cur = conn.execute(
                "DELETE FROM passwords WHERE id = ? AND user_id = ?",
                (password_id, request.user_id),
            )
            conn.commit()

        if cur.rowcount == 0:
            return jsonify({"error": "Password not found"}), 404

        return jsonify({"message": "Password deleted"})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5000)))

