from flask import Flask, request, jsonify
from qwen_semantic import qwen_semantic_reasoning
from flask_cors import CORS #for cross platform integration of front-end and back-end

import os
import requests
import json

app = Flask(__name__) #backend-server is created
CORS(app)

USERS_FILE = "user.json"

def load_users():
   if not os.path.exists(USERS_FILE):
      return {}
   with open(USERS_FILE, "r") as f:
      return json.load(f)
   
def save_users(users):
   with open(USERS_FILE, "w") as f:
      json.dump(users, f)


@app.route("/register", methods=["POST"])
def register():
    data = request.json

    email = data.get("email", "").strip().lower()
    password = data.get("password", "").strip()

    users = load_users()

    if email in users:
        return jsonify({"error": "User already exists"}), 400

    users[email] = {
        "password": password,
        "images": []
    }

    save_users(users)

    return jsonify({"message": "User registered successfully"})



@app.route("/login", methods=["POST"])
def login():
    data = request.json

    email = data.get("email", "").strip().lower()
    password = data.get("password", "").strip()

    users = load_users()

    if email not in users:
        return jsonify({"error": "User not found"}), 404

    if users[email]["password"] != password:
        return jsonify({"error": "Incorrect password"}), 401

    return jsonify({ "message": "Login successful"})

if __name__ == "__main__":
    app.run(debug=True)

    #every python file has builtin variable called __name__ set to __main__ when run, incase if the file is imported __name__ python sets to __filename__ of import