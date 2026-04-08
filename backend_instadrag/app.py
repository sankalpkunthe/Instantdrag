from flask import Flask, request, jsonify
from flask_cors import CORS #for cross platform integration of front-end and back-end
from diffusers import StableDiffusionInstructPix2PixPipeline
import torch
from PIL import Image
import io


import os
import requests
import json

from models import User
from db import SessionLocal
from passlib.hash import bcrypt

app = Flask(__name__) #backend-server is created
CORS(app)

device = "cuda" if torch.cuda.is_available() else "cpu"

pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
    "timbrooks/instruct-pix2pix",
    torch_dtype=torch.float16
).to(device)

pipe.enable_attention_slicing()
pipe.enable_model_cpu_offload()


@app.route("/refine-text", methods=["POST"])
def refine_text():
    try:
        image_file = request.files["image"]
        prompt = request.form.get("prompt")

        image = Image.open(image_file).convert("RGB")

        
        image = image.resize((512, 512))

        result = pipe(
            prompt=prompt,
            image=image,
            num_inference_steps=20,
            image_guidance_scale=2.0
        ).images[0]

        img_io = io.BytesIO()
        result.save(img_io, format="JPEG")
        img_io.seek(0)

        return img_io.getvalue(), 200, {"Content-Type": "image/jpeg"}

    except Exception as e:
        return {"error": str(e)}, 500
    
    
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