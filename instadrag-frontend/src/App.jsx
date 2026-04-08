import { useState, useRef } from "react";
import "./App.css";
import StarBackground from "./StarBackground";
import { Boxes } from "./components/ui/background-boxes";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { FaTrash, FaUpload, FaPen, FaPlay, FaSpinner } from "react-icons/fa"; //for icon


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
  const [isLoading, setIsLoading] = useState(false);
  const [imgHeight, setImgHeight] = useState(null);
  const [imgSize, setImgSize] = useState({ width: 0, height: 0 });
  const [prompt, setPrompt] = useState("");
  const [refinedImage, setRefinedImage] = useState(null);
  const [isRefining, setIsRefining] = useState(false);


  const imageRef = useRef(null);
  const fileInputRef = useRef(null);


  const handleTextRefinement = async () => {
    setIsRefining(true);
    setRefinedImage(null);
    try {
      const res = await fetch(resultImage);
      const blob = await res.blob();

      const formData = new FormData();
      formData.append("image", blob, "refine.jpg");
      formData.append("prompt", prompt);

      const response = await fetch("http://127.0.0.1:5000/refine-text", {
        method: "POST",
        body: formData
      });

      const newBlob = await response.blob();
      const newURL = URL.createObjectURL(newBlob);
      setRefinedImage(newURL);
      setIsRefining(false);

    } catch (err) {
      console.error(err);
      setIsRefining(false);
    }
  };


  useEffect(() => {
    if (imageRef.current) {
      const rect = imageRef.current.getBoundingClientRect();
      setImgSize({
        width: rect.width,
        height: rect.height
      });
      setImgHeight(rect.height);
    }
  }, [refinedImage, resultImage]);


  useEffect(() => {
    const handleResize = () => {
      if (imageRef.current) {
        const rect = imageRef.current.getBoundingClientRect();
        setImgSize({
          width: rect.width,
          height: rect.height
        });
        setImgHeight(rect.height);
      }
    };

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);


  useEffect(() => {
    const fetchImages = async () => {
      try {
        const userId = localStorage.getItem("userId");
        if(!userId) return;

        const res = await fetch(`http://127.0.0.1:8000/get-images?user_id=${userId}`);
        const data = await res.json();

        const formatted = data.images.map((img, index) => ({
          id: img.id,
          name: `instadrag${index + 1}`,
          src: `http://127.0.0.1:8000/${img.path}`
        }));

        setSavedImages(formatted);
      
      } catch (err) {
        console.error("Failed to load images", err);
      }
    };

    fetchImages();
  }, []);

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
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    };
  };

 const handleMouseDown = (e) => {
    if (isLoading) return;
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
    setIsLoading(true);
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
    

    const scaledArrows = arrows.map(arrow => ({
      start: {
        x: arrow.start.x * 512,
        y: arrow.start.y * 512
      },
      end: {
        x: arrow.end.x * 512,
        y: arrow.end.y * 512
      }
    }));

    formData.append("coordinates", JSON.stringify(scaledArrows));
    const userId = localStorage.getItem("userId");

    formData.append("user_id", userId);

    console.log("Sending request to backend...");
    console.log("USER ID:", userId);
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
    setRefinedImage(null);
    setPrompt("");
    setIsLoading(false);

  } catch (error) {
    console.error("Backend error:", error);
    setIsLoading(false);
  }

}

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

        {savedImages.map((img) => (
          <div key={img.id} className="saved-item">
            <span onClick={() => window.open(img.src, "_blank")}>
              {img.name}
            </span>

            <button
              style={{ marginLeft: "10px", color: "red" }}
              onClick={async () => {
                try {
                  await fetch(
                    `http://127.0.0.1:8000/delete-image/${img.id}`,
                    { method: "DELETE" }
                  );

                  setSavedImages((prev) =>
                    prev.filter((i) => i.id !== img.id)
                  );
                } catch (err) {
                  console.error("Delete failed", err);
                }
              }}
            >
              <FaTrash />
            </button>
          </div>
        ))}
      </div>
    </div>

    <div className="container"
      style={{width: refinedImage ? "80vw" : "65vw"}}
    >
      <div className="main-layout">

        <div className="left-panel">
          <h1>InstantDrag</h1>

          <div className= {`image-wrapper ${uploadedImage && !previewMode ? "draw-mode": ""}`}>

            {!uploadedImage && (
              <div className="upload-box">
                <FaUpload />
                <p>Upload an image</p>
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
                  >
                    Discard
                  </button>

                  <button
                    className="save-btn"
                    onClick={() => setPreviewMode(false)}
                  >
                    Continue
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
                  onLoad={(e) => {
                    const rect = e.target.getBoundingClientRect();
                    setImgHeight(rect.height);
                    setImgSize({ width: rect.width, height: rect.height });
                  }}
                />

                <div
                  className="interaction-layer"
                  style= {{
                    cursor: isLoading ? "not-allowed" : "crosshair",
                  }}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                />

                <svg className="arrow-layer">
                  {arrows.map((arrow, index) => (
                    <line
                      key={index}
                      x1={arrow.start.x * imgSize.width}
                      y1={arrow.start.y * imgSize.height}
                      x2={arrow.end.x * imgSize.width}
                      y2={arrow.end.y * imgSize.height}
                      stroke="red"
                      strokeWidth="2"
                      markerEnd="url(#arrowhead)"
                    />
                  ))}

                  {currentArrow && (
                    <line
                      x1={currentArrow.start.x * imgSize.width}
                      y1={currentArrow.start.y * imgSize.height}
                      x2={currentArrow.end.x * imgSize.width}
                      y2={currentArrow.end.y * imgSize.height}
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
              disabled={arrows.length === 0}
              className="apply-btn"
            >
              Apply Refinement
            </button>

            <button
              onClick={() => fileInputRef.current.click()}
              className="apply-btn"
              disabled={isLoading}
            >
              Upload New Image
            </button>

            <button
              onClick={resetArrows}
              className="reset-btn"
              disabled={isLoading}
            >
              Reset
            </button>
          </div>
        </div>

        <div className={refinedImage ? "middle-panel": "right-panel"}>
          <h1>Refined Result</h1>

          <div className="result-box">

            {!uploadedImage && (
              <div className="status-box">
                <FaUpload />
                Upload image to get refined output
              </div>
            )}

            {uploadedImage && arrows.length === 0 && !isLoading && !resultImage && (
              <div className="status-box">
                <FaPen />
                Please give input arrows
              </div>              
            )}

            {uploadedImage && arrows.length > 0 && !isLoading && !resultImage && (
              <div className="status-box">
                <FaPlay />
                Please press "Apply Refinement" to proceed
              </div>
            )}

            {isLoading && (
              <div className="status-box">
                <FaSpinner className="spin" />
                Processing...
              </div>
            )}

            {resultImage && !isLoading && (
                
                  <img src={resultImage} className="result-image" />
            )}
            </div>

            {resultImage && !isLoading && (
              <div className="semantic-refinement">

                <textarea
                  placeholder="Describe further refinement (e.g. add sunset, improve lighting...)"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>
            )}
            
            {resultImage && !isLoading && (
                <div className="result-buttons">
                  <button
                  onClick={handleTextRefinement}
                  disabled={!prompt || isRefining}
                  className="text-btn"
                >
                  Refine with Text
                </button>

                <button
                  className="save-btn"
                  onClick={async () => {
                    try {
                      const userId = localStorage.getItem("userId");

                      const res = await fetch(resultImage);
                      const blob = await res.blob();

                      const formData = new FormData();
                      formData.append("image", blob, "result.jpg");
                      formData.append("user_id", userId);

                      await fetch("http://127.0.0.1:8000/save-image", {
                        method: "POST",
                        body: formData
                      });

                      const newImage = {
                        name: `instantdrag${savedImages.length + 1}.jpg`,
                        src: resultImage
                      };

                      setSavedImages(prev => [...prev, newImage]);

                    } catch (err) {
                      console.error("Save failed:", err);
                    }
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
            )}
          
        </div>

        {refinedImage && !isRefining && (
          <div className="right-panel">
            <h1>Text Refined</h1>

            <div className="result-box">
              <img src={refinedImage} className="result-image" />
            </div>

            <div className="result-buttons">
              <button
                className="save-btn"
                onClick={async () => {
                  try {
                    const userId = localStorage.getItem("userId");

                    const res = await fetch(refinedImage);
                    const blob = await res.blob();

                    const formData = new FormData();
                    formData.append("image", blob, "result.jpg");
                    formData.append("user_id", userId);

                    await fetch("http://127.0.0.1:8000/save-image", {
                      method: "POST",
                      body: formData
                    });

                    const newImage = {
                      name: `instantdrag${savedImages.length + 1}.jpg`,
                      src: refinedImage
                    };

                    setSavedImages(prev => [...prev, newImage]);

                  } catch (err) {
                    console.error("Save failed:", err);
                  }
                }}
              >
                Save
              </button>

              <button
                className="discard-btn"
                onClick={() => setRefinedImage(null)}
              >
                Discard
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  </>
);
}
export default App;