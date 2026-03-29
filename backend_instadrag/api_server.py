from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from contextlib import asynccontextmanager # <--- NEW IMPORT
import json

from ml_pipeline import load_models, process_image

# ------------------------------------------------
# NEW LIFESPAN SETUP (Replaces on_event)
# ------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Loading AI models into GPU memory. This might take a minute...")
    load_models()
    print("Models loaded successfully! Ready for requests.")
    yield # This tells FastAPI: "We are done loading, start the server now!"

# Pass the lifespan to the app creation
app = FastAPI(lifespan=lifespan)

# Allow the frontend to communicate with this backend without security blocks
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/edit-image")
async def edit_image_endpoint(
    image: UploadFile = File(...),
    coordinates: str = Form(...)
):
    try:
        # 1. Parse the JSON string from the frontend into a Python list
        raw_arrows = json.loads(coordinates)
        
        # 2. Extract the coordinates
        points = []
        for arrow in raw_arrows:
            sx = arrow["start"]["x"]
            sy = arrow["start"]["y"]
            tx = arrow["end"]["x"]
            ty = arrow["end"]["y"]
            points.append((sx, sy, tx, ty))
            
        print(f"Received {len(points)} drag vectors! Processing on GPU...")

        # 3. Read the image file sent from the frontend
        image_bytes = await image.read()

        # 4. Hand off to the ML Pipeline (Server freezes here for ~10 seconds)
        final_image_bytes = process_image(image_bytes, points)

        # 5. Send the new image straight back to the frontend!
        print("Done! Sending image back to client.")
        return Response(content=final_image_bytes, media_type="image/jpeg")

    except Exception as e:
        print(f"Server Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    print("API running at http://127.0.0.1:8000/edit-image")
    uvicorn.run(app, host="127.0.0.1", port=8000)