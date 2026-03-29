import { useState, useRef } from "react";
import "./App.css";
import StarBackground from "./StarBackground";
import { Boxes } from "./components/ui/background-boxes";
import { useNavigate } from "react-router-dom";

function App() {

  const navigate = useNavigate();
  const userEmail = localStorage.getItem("userEmail");
  const maskedEmail = userEmail
  ? userEmail.length > 10
    ? userEmail.slice(0, 10) + "******"
    : userEmail
  : "";


  if (!userEmail) {
    navigate("/");
  }
  const [arrows, setArrows] = useState([]);
  const [currentArrow, setCurrentArrow] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [resultImage, setResultImage] = useState(null);
  const [savedImages, setSavedImages] = useState([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [previewMode, setPreviewMode] = useState(false);



  const imageRef = useRef(null);
  const fileInputRef = useRef(null);


  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if(!file) return;
    const url = URL.createObjectURL(file);
    setUploadedImage(url);
    setPreviewMode(true);
    setArrows([]);
    setResultImage(null);

    e.target.value = null;
  }

  const getRelativeCoords = (e) => {
    const rect = imageRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

 const handleMouseDown = (e) => {
    setIsDragging(true);
    const start = getRelativeCoords(e);
    setCurrentArrow({ start, end: start });
  };


  const handleMouseMove = (e) => {
    if(!isDragging || !currentArrow) return;
    const end = getRelativeCoords(e);
    setCurrentArrow({ ...currentArrow, end });
  };


  const handleMouseUp = () => {
    setIsDragging(false);
    if(currentArrow) {
      setArrows(prev => [...prev, currentArrow]);
      setCurrentArrow(null);
    }
  };

    const resetArrows = () => {
      setArrows([]);
    };



  const sendDragToBackend = async () => {

  console.log("Apply refinement clicked");
  console.log("Arrows:", arrows);

  try {

    const img = imageRef.current;

    if (!img) {
      console.error("Image ref is null");
      return;
    }

    if (!img.complete) {
      console.log("Image not loaded yet");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");

    ctx.drawImage(img, 0, 0);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg")
    );

    if (!blob) {
      console.error("Blob conversion failed");
      return;
    }

    const formData = new FormData();

    formData.append("image", blob, "input.jpg");
    
    

    const rect = img.getBoundingClientRect();

    const scaleX = img.naturalWidth / rect.width;
    const scaleY = img.naturalHeight / rect.height;

    const scaledArrows = arrows.map(arrow => ({
      start: {
        x: arrow.start.x * scaleX,
        y: arrow.start.y * scaleY
      },
      end: {
        x: arrow.end.x * scaleX,
        y: arrow.end.y * scaleY
      }
    }));

    formData.append("coordinates", JSON.stringify(scaledArrows));


    console.log("Sending request to backend...");

    const response = await fetch("http://127.0.0.1:8000/edit-image", {
      method: "POST",
      body: formData
    });

    console.log("status:", response.status);
    console.log("content-type:", response.headers.get("content-type"));

    const imageBlob = await response.blob();
    console.log("blob type:", blob.type);
    const imageURL = URL.createObjectURL(imageBlob);

    setResultImage(imageURL);

  } catch (error) {
    console.error("Backend error:", error);
  }

};




  return (
    <>

    <input
      type="file"
      accept="image/*"
      ref={fileInputRef}
      style={{ display: "none" }}
      onChange={handleImageUpload}
    />

    <StarBackground />
    <Boxes />

    <div className="sidebar-wrapper">
      <div
        className="sidebar-toggle"
        onClick={() => setShowSidebar(true)}
      >
        ☰
        <span className="sidebar-tooltip">Saved Images</span>
      </div>

    {showSidebar && (
      <div
        className="sidebar-overlay"
          onClick={() => setShowSidebar(false)}
      />
    )}

    <div className={`sidebar ${showSidebar ? "open" : ""}`}>
      <div className="sidebar-header">
      <div className="user-email">{maskedEmail}</div>

      <button
        className="logout-btn"
        onClick={() => {
          localStorage.removeItem("userEmail");
          navigate("/");
        }}
      >
        Logout
      </button>
    </div>
      <h3>Saved Images</h3>

      {savedImages.length === 0 && <p>No images saved</p>}

      {savedImages.map((img, index) => (
      <div
        key={index}
        className="saved-item"
        onClick={() => setResultImage(img.src)}
      >
        {img.name}
      </div>
    ))}
  </div>

</div>

    <div className = "container">
      <h1>InstantDrag</h1>

      <div className="image-wrapper" >

        {!uploadedImage && (
        <div className="upload-box">
          <p>Upload an image</p>

          {/* <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
          /> */}
        </div>
        )}

        {uploadedImage && previewMode && (
          <div className="preview-box">
            <img src={uploadedImage} className="main-image" />

            <div className="preview-buttons">
              <button
                className="discard-btn"
                onClick={() => {
                  setUploadedImage(null);
                  setPreviewMode(false);
                  setArrows([]);
                  setResultImage(null);
                }}
              >Discard
              </button>

              <button
                className="apply-btn"
                onClick={() => {
                  setPreviewMode(false);
                }}
              > Continue
              </button>
            </div>
          </div>
        )}

        {uploadedImage && !previewMode && (
        <>
          <img
            ref={imageRef}
            src={uploadedImage}
            alt="Editable"
            className="main-image"
            draggable={false}
          />

        <div
          className="interaction-layer"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        />

          <svg className="arrow-layer">

            {arrows.map((arrow, index) => (
              <line 
                key={index}
                x1={arrow.start.x}
                y1={arrow.start.y}
                x2={arrow.end.x}
                y2={arrow.end.y}
                stroke="red"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
              />
            ))}

            {currentArrow && (
              <line
                x1={currentArrow.start.x}
                y1={currentArrow.start.y}
                x2={currentArrow.end.x}
                y2={currentArrow.end.y}
                stroke="red"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
              />
            )}

            <defs>
              <marker
                id="arrowhead"
                markerWidth="7"
                markerHeight="5"
                refX="7"
                refY="2.5"
                orient="auto"
              >
                <polygon points="0 0, 7 2.5, 0 5" fill="red" />
              </marker>
            </defs>
          </svg>
        </>
        )}
      </div>

      <div className="button-row">
        <button
          onClick={sendDragToBackend}
          disabled={arrows.length===0}
          className="apply-btn"
        >
          Apply Refinement
        </button>

        <button
          onClick={() => fileInputRef.current.click()}
          className="apply-btn"
        >
          Upload New Image
        </button>

        <button
          onClick={resetArrows}
          className="reset-btn"
        >
          Reset
        </button>
      </div>

      {resultImage && (
        <div className="result-card">
          <h2>Refined Result</h2>

          <img
            src={resultImage}
            alt="Refined"
            className="result-image"
          />

          <div className="result-buttons">
            <button
              className="save-btn"
              onClick={() => {
              const newImage = {
              name: `instantdrag${savedImages.length + 1}.jpg`,
              src: resultImage
            };

            setSavedImages(prev => [...prev, newImage]);
            setResultImage(null);
            }}
            >
            Save
          </button>

          <button
            className="discard-btn"
            onClick={() => setResultImage(null)}
          >
            Discard
          </button>
          </div>
        </div>
      )}
    </div>
  </>
  );
}

export default App;