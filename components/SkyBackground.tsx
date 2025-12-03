import React, { useEffect, useState, useRef } from 'react';
import { TimeOfDay } from '../types';

interface SkyBackgroundProps {
  timeOfDay: TimeOfDay;
  children: React.ReactNode;
}

const SkyBackground: React.FC<SkyBackgroundProps> = ({ timeOfDay, children }) => {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [stars, setStars] = useState<{ top: string; left: string; opacity: number; size: number }[]>([]);
  const [clouds, setClouds] = useState<{ top: string; left: string; scale: number; opacity: number; speed: number }[]>([]);

  // Handle Mouse Move & Device Orientation for Parallax
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({
        x: (e.clientX / window.innerWidth) - 0.5,
        y: (e.clientY / window.innerHeight) - 0.5,
      });
    };

    const handleOrientation = (e: DeviceOrientationEvent) => {
      // Support for mobile gyroscope parallax
      if (e.gamma !== null && e.beta !== null) {
        // Gamma: Left/Right tilt (-90 to 90) - clamp to reasonable viewing angles
        // Beta: Front/Back tilt (-180 to 180) - bias for holding phone at angle
        const x = Math.min(Math.max(e.gamma, -45), 45) / 90; 
        const y = Math.min(Math.max(e.beta - 45, -45), 45) / 90; 
        setMousePos({ x, y });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('deviceorientation', handleOrientation);
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, []);

  // Generate Stars based on TimeOfDay
  useEffect(() => {
    let starCount = 0;
    if (timeOfDay === TimeOfDay.Night) starCount = 200;
    else if (timeOfDay === TimeOfDay.Evening) starCount = 60;

    const newStars = Array.from({ length: starCount }).map(() => ({
      top: `${Math.random() * 100}%`,
      left: `${Math.random() * 100}%`,
      opacity: Math.random() * 0.8 + 0.2,
      size: Math.random() * 2 + 1,
    }));
    setStars(newStars);
  }, [timeOfDay]);

  // Generate Background Clouds based on TimeOfDay
  useEffect(() => {
    let cloudCount = 8;
    let baseSpeed = 30;

    switch (timeOfDay) {
      case TimeOfDay.Morning:
        cloudCount = 12;
        baseSpeed = 25; // Breezy
        break;
      case TimeOfDay.Afternoon:
        cloudCount = 15;
        baseSpeed = 20; // Active
        break;
      case TimeOfDay.Evening:
        cloudCount = 6;
        baseSpeed = 45; // Slowing down
        break;
      case TimeOfDay.Night:
        cloudCount = 5;
        baseSpeed = 60; // Very slow drift
        break;
    }

    const newClouds = Array.from({ length: cloudCount }).map((_, i) => ({
      top: `${Math.random() * 80}%`,
      left: `${Math.random() * 100}%`,
      scale: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.3 + 0.1,
      speed: Math.random() * 20 + baseSpeed,
    }));
    setClouds(newClouds);
  }, [timeOfDay]);

  const getGradient = () => {
    switch (timeOfDay) {
      case TimeOfDay.Morning:
        return 'bg-gradient-to-b from-[#FF9A9E] via-[#FECFEF] to-[#E0C3FC]'; // Soft Sunrise
      case TimeOfDay.Afternoon:
        return 'bg-gradient-to-b from-[#4FACFE] via-[#00F2FE] to-[#4FACFE]'; // Bright Blue Sky
      case TimeOfDay.Evening:
        return 'bg-gradient-to-b from-[#434343] via-[#682568] to-[#FF6B6B]'; // Sunset/Dusk
      case TimeOfDay.Night:
        return 'bg-gradient-to-b from-[#0f2027] via-[#203a43] to-[#2c5364]'; // Deep Night
      default:
        return 'bg-gray-900';
    }
  };

  const sunMoonPosition = {
    Morning: 'bottom-20 right-[10%]',
    Afternoon: 'top-10 right-[20%]',
    Evening: 'bottom-10 left-[20%]',
    Night: 'top-10 right-[10%]',
  };

  return (
    <div className={`relative w-full min-h-screen overflow-hidden transition-colors duration-2000 ease-in-out ${getGradient()}`}>
      
      {/* Parallax Container */}
      <div 
        className="absolute inset-0 transition-transform duration-100 ease-out will-change-transform"
        style={{ transform: `translate(${mousePos.x * -20}px, ${mousePos.y * -20}px)` }}
      >
        {/* Stars (Only rendered if array has items) */}
        {stars.length > 0 && (
          <div className="absolute inset-0 pointer-events-none">
            {stars.map((star, i) => (
              <div
                key={i}
                className="absolute bg-white rounded-full animate-pulse"
                style={{
                  top: star.top,
                  left: star.left,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  opacity: star.opacity,
                }}
              />
            ))}
          </div>
        )}

        {/* Sun / Moon */}
        <div 
          className={`absolute transition-all duration-1000 rounded-full blur-md
            ${sunMoonPosition[timeOfDay]}
            ${timeOfDay === TimeOfDay.Night ? 'w-24 h-24 bg-slate-100 shadow-[0_0_50px_10px_rgba(255,255,255,0.4)]' : 'w-32 h-32 bg-[#FFD700] shadow-[0_0_80px_20px_rgba(255,215,0,0.6)]'}
          `}
          style={{
             transform: `translate(${mousePos.x * -10}px, ${mousePos.y * -10}px)`
          }}
        />
      </div>

      {/* Floating Ambient Clouds */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {clouds.map((cloud, i) => (
           <div
              key={i}
              className="absolute bg-white rounded-full blur-[40px] opacity-30"
              style={{
                top: cloud.top,
                left: cloud.left,
                width: '300px',
                height: '100px',
                transform: `scale(${cloud.scale}) translate(${mousePos.x * -40}px, ${mousePos.y * -20}px)`,
                animation: `drift ${cloud.speed}s linear infinite`
              }}
           />
        ))}
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes drift {
          from { transform: translateX(-100%) scale(1); }
          to { transform: translateX(100vw) scale(1); }
        }
      `}</style>

      {/* Content */}
      <div className="relative z-10 w-full h-full overflow-y-auto">
        {children}
      </div>
    </div>
  );
};

export default SkyBackground;