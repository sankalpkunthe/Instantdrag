import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();

  const images = [
    "https://arxiv.org/html/2409.08857v2/x1.png",
    "https://joonghyuk.com/instantdrag-web/static/images/general_scene.png",
    "/login_img.png",
    "https://picsum.photos/1200/900?4",
  ];

  const [current, setCurrent] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");


  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try{
      const response = await fetch("http://127.0.0.1:5000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if(response.ok){
      localStorage.setItem("userEmail", email);
      navigate("/app");
    } else{
      setError(data.error);
    }

    } catch {
      setError("Server error");
    }
  };

    const handleRegister = async () => {
    setError("");
    setMessage("");

    try {
      const response = await fetch("http://127.0.0.1:5000/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage("Registered successfully. You can now login.");
      } else {
        setError(data.error);
      }

    } catch {
      setError("Server error");
    }
  };

  return (
    <div className="login-page">
    
      <div className="image-side">
        {images.map((img, index) => (
          <img
            key={index}
            src={img}
            className={`slide ${index === current ? "active" : ""}`}
          />
        ))}
      </div>
    
      
      <div className="form-side">
        <h2>Welcome to InstaDrag</h2>
        <div className="login-card">

          <form onSubmit={handleLogin} className="login-form">
            
            <div className="input-group">
              <label>Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <p style={{ color: "red" }}>{error}</p>}
            {message && <p style={{ color: "green" }}>{message}</p>}

            <button type="submit">Login</button>

            <button
              type="button"
              onClick={handleRegister}
              style={{ marginTop: "10px", background: "#16a34a" }}
            >
              Register
            </button>

          </form>

        </div>
      </div>
    </div>
  );
}