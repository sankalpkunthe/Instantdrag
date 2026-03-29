import { useMemo } from "react";
import "./App.css";

export default function StarBackground() {
  const fallingStars = useMemo(
    () =>
      Array.from({ length: 10 }).map(() => ({
        left: `${Math.random() * 100}%`,
        duration: `${5 + Math.random() * 2}s`,
        delay: "0s"
      })),
    []
  );

  const shootingStars = useMemo(
    () =>
      Array.from({ length: 5 }).map(() => ({
        top: "0",
        left: `${Math.random() * 40}%`,
        duration: `${6 + Math.random() * 2}s`,
        delay: "0s"
      })),
    []
  );

  return (
    <div className="stars">
      {fallingStars.map((s, i) => (
        <div
          key={i}
          className="fall-star"
          style={{
            left: s.left,
            animationDuration: s.duration,
            animationDelay: s.delay
          }}
        />
      ))}

      {shootingStars.map((s, i) => (
        <div
          key={`shoot-${i}`}
          className="shoot-star"
          style={{
            top: s.top,
            left: s.left,
            animationDuration: s.duration,
            animationDelay: s.delay
          }}
        />
      ))}
    </div>
  );
}
