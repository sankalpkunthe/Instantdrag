from flask import Flask, request, jsonify
from qwen_semantic import qwen_semantic_reasoning
from flask_cors import CORS #for cross platform integration of front-end and back-end

import os
import requests
import json

from models import User
from db import SessionLocal
from passlib.hash import bcrypt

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
    db = SessionLocal()
    data = request.json

    email = data.get("email").strip().lower()
    password = bcrypt.hash(data.get("password", "")[:72])

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        return jsonify({"error": "User already exists"}), 400

    user = User(email=email, password=password)
    db.add(user)
    db.commit()

    return jsonify({"message": "User registered successfully"})



@app.route("/login", methods=["POST"])
def login():
    db = SessionLocal()
    data = request.json

    email = data.get("email").strip().lower()
    password = data.get("password")[:72]

    user = db.query(User).filter(User.email == email).first()

    if not user:
        return jsonify({"error": "User not found"}), 404
    
    if not bcrypt.verify(password, user.password):
        return jsonify({"error": "Incorrect password"}), 401

    return jsonify({ "message": "Login successful", "user_id": user.id})

if __name__ == "__main__":
    app.run(debug=True)

    #every python file has builtin variable called __name__ set to __main__ when run, incase if the file is imported __name__ python sets to __filename__ of import