import React, { useRef, useState } from 'react';

export const SpotlightCard = ({ children, className = '', glowColor = 'rgba(230, 195, 106, 0.15)', onClick }) => {
  const cardRef = useRef(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border border-amber-500/20 bg-black/75 backdrop-blur-2xl transition-all duration-300 ${className}`}
      style={{
        boxShadow: isHovered 
          ? '0 10px 35px -10px rgba(212, 175, 55, 0.18), 0 0 20px 0 rgba(0, 0, 0, 0.8)' 
          : '0 8px 25px -5px rgba(0, 0, 0, 0.6)',
      }}
    >
      {/* Mouse Spotlight Layer */}
      {isHovered && (
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300"
          style={{
            background: `radial-gradient(400px circle at ${mousePos.x}px ${mousePos.y}px, ${glowColor}, transparent 70%)`,
          }}
        />
      )}

      {/* Card Content */}
      <div className="relative z-10 w-full h-full">
        {children}
      </div>
    </div>
  );
};
