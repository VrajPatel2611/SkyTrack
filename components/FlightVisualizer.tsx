
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Plane, Navigation, Plus, Minus, RotateCcw, Target, Crosshair, Scan, Play, Pause, FastForward, History, Rewind } from 'lucide-react';

interface FlightVisualizerProps {
  progress: number; // 0 to 100
  status: string;
  viewMode: 'window' | 'map';
  originCode: string;
  destCode: string;
  isCinematic?: boolean;
  isLightMode?: boolean;
}

const FlightVisualizer: React.FC<FlightVisualizerProps> = ({ 
  progress, 
  status, 
  viewMode,
  originCode,
  destCode,
  isCinematic = false,
  isLightMode = false
}) => {
  const isLanded = status.toLowerCase().includes('landed') || progress >= 100;
  const isDelayed = status.toLowerCase().includes('delayed');
  
  // --- WINDOW VIEW STATE ---
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });

  // --- MAP VIEW STATE ---
  const [transform, setTransform] = useState({ k: 1, x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  
  // --- TIMELAPSE PLAYBACK STATE ---
  const [isTimeLapseActive, setIsTimeLapseActive] = useState(false);
  const [playbackState, setPlaybackState] = useState({
    isPlaying: false,
    progress: 0,
    speed: 1
  });
  const playbackRef = useRef<number | null>(null); // RAF ID

  // Decide which progress to show: Live or Replay
  const displayedProgress = isTimeLapseActive ? playbackState.progress : progress;

  // Handle Playback Animation Loop
  useEffect(() => {
    if (isTimeLapseActive && playbackState.isPlaying) {
      let lastTime = performance.now();
      
      const animate = (time: number) => {
        const delta = (time - lastTime) / 1000; // seconds
        lastTime = time;
        
        setPlaybackState(prev => {
          // Base speed: 10 seconds to cross the map at 1x
          const increment = (100 / 10) * delta * prev.speed; 
          const nextProgress = prev.progress + increment;
          
          if (nextProgress >= 100) {
            return { ...prev, progress: 100, isPlaying: false };
          }
          return { ...prev, progress: nextProgress };
        });
        
        playbackRef.current = requestAnimationFrame(animate);
      };
      
      playbackRef.current = requestAnimationFrame(animate);
    } else {
      if (playbackRef.current) cancelAnimationFrame(playbackRef.current);
    }

    return () => {
      if (playbackRef.current) cancelAnimationFrame(playbackRef.current);
    };
  }, [isTimeLapseActive, playbackState.isPlaying, playbackState.speed]);

  // Toggle TimeLapse Mode
  const toggleTimeLapse = () => {
    if (isTimeLapseActive) {
      // Exit mode
      setIsTimeLapseActive(false);
      setPlaybackState(prev => ({ ...prev, isPlaying: false }));
    } else {
      // Enter mode (start from 0)
      setIsTimeLapseActive(true);
      setPlaybackState({ isPlaying: true, progress: 0, speed: 2 });
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setPlaybackState(prev => ({ ...prev, progress: val }));
  };

  const cycleSpeed = () => {
    const speeds = [1, 2, 5, 10];
    const idx = speeds.indexOf(playbackState.speed);
    const nextSpeed = speeds[(idx + 1) % speeds.length];
    setPlaybackState(prev => ({ ...prev, speed: nextSpeed }));
  };

  // Refs for gesture calculations (Map Pan/Zoom)
  const gesture = useRef({
    startX: 0,
    startY: 0,
    startKX: 0,
    startKY: 0,
    initialScale: 1,
    initialDist: 0
  });

  // Reset map on view change
  useEffect(() => {
    if (viewMode === 'map') {
      setTransform({ k: 1, x: 0, y: 0 });
      setIsTimeLapseActive(false);
    }
  }, [viewMode]);

  // Cinematic Auto-Rotation Effect (Window Mode)
  useEffect(() => {
    if (!isCinematic || viewMode === 'map') return;

    let startTime = Date.now();
    let animationFrameId: number;

    const animate = () => {
      const now = Date.now();
      const elapsed = (now - startTime) / 1000; // Seconds
      
      setRotation({
        x: Math.sin(elapsed * 0.5) * 15, // Pitch
        y: Math.cos(elapsed * 0.3) * 25  // Yaw
      });
      
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isCinematic, viewMode]);

  // Calculate Plane Position & Altitude Dynamics
  const { planePos, altitudeFactor } = useMemo(() => {
    const t = Math.max(0, Math.min(1, displayedProgress / 100));
    
    // Curve Control Points (Must match SVG path d="M 40,180 Q 300,-50 560,180")
    const p0 = { x: 40, y: 180 };
    const p1 = { x: 300, y: -50 };
    const p2 = { x: 560, y: 180 };

    // Quadratic Bezier Formula
    const x = Math.pow(1 - t, 2) * p0.x + 2 * (1 - t) * t * p1.x + Math.pow(t, 2) * p2.x;
    const y = Math.pow(1 - t, 2) * p0.y + 2 * (1 - t) * t * p1.y + Math.pow(t, 2) * p2.y;

    // Derivative for Angle
    const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);

    // Altitude Calculation (Parabolic Curve: 0 -> 1 -> 0)
    // y = -4x^2 + 4x where x is progress (0-1)
    // This creates a peak at 50% progress
    const alt = Math.max(0, -4 * t * t + 4 * t);

    return { 
      planePos: { x, y, angle }, 
      altitudeFactor: alt 
    };
  }, [displayedProgress]);

  // --- WINDOW VIEW HANDLERS ---
  const handleWindowMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current || viewMode === 'map' || isCinematic) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotX = (y - 0.5) * 30; 
    const rotY = (x - 0.5) * 30;
    setRotation({ x: rotX, y: rotY });
  };

  const handleWindowMouseLeave = () => {
    if (!isCinematic) {
      setRotation({ x: 0, y: 0 });
    }
  };

  // --- MAP VIEW HANDLERS (Zoom/Pan) ---
  const handleWheel = (e: React.WheelEvent) => {
    const scaleAmount = -e.deltaY * 0.002;
    const newScale = Math.min(Math.max(0.5, transform.k + scaleAmount), 6);
    
    setTransform(prev => ({
      k: newScale,
      x: prev.x * (prev.k / newScale),
      y: prev.y * (prev.k / newScale)
    }));
  };

  const startPan = (clientX: number, clientY: number) => {
    if ((event?.target as HTMLElement).closest('.map-controls')) return;

    setIsDragging(true);
    gesture.current.startX = clientX;
    gesture.current.startY = clientY;
    gesture.current.startKX = transform.x;
    gesture.current.startKY = transform.y;
  };

  const movePan = (clientX: number, clientY: number) => {
    if (!isDragging) return;
    const dx = clientX - gesture.current.startX;
    const dy = clientY - gesture.current.startY;
    
    setTransform(prev => ({
      ...prev,
      x: gesture.current.startKX + (dx / prev.k),
      y: gesture.current.startKY + (dy / prev.k)
    }));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.map-controls')) return;
    e.preventDefault();
    startPan(e.clientX, e.clientY);
  };

  const handleMouseMoveMap = (e: React.MouseEvent) => {
    e.preventDefault();
    movePan(e.clientX, e.clientY);
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('.map-controls')) return;
    if (e.touches.length === 1) {
      startPan(e.touches[0].clientX, e.touches[0].clientY);
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      gesture.current.initialDist = dist;
      gesture.current.initialScale = transform.k;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      movePan(e.touches[0].clientX, e.touches[0].clientY);
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scaleFactor = dist / gesture.current.initialDist;
      const newScale = Math.min(Math.max(1, gesture.current.initialScale * scaleFactor), 4);
      setTransform(prev => ({ ...prev, k: newScale }));
    }
  };

  const handleTouchEnd = () => setIsDragging(false);

  // Zoom Controls
  const updateZoom = (delta: number) => {
    const newScale = Math.min(Math.max(1, transform.k + delta), 4);
    setTransform(prev => ({
      k: newScale,
      x: prev.x * (prev.k / newScale),
      y: prev.y * (prev.k / newScale)
    }));
  };

  // RENDER MAP
  if (viewMode === 'map') {
    // Calculate shadow physics based on altitude
    const shadowBlur = 4 + (altitudeFactor * 12); // 4px to 16px
    const shadowOpacity = 0.6 - (altitudeFactor * 0.4); // 0.6 to 0.2
    const shadowScale = 1 - (altitudeFactor * 0.3); // 1x to 0.7x
    const shadowOffset = 5 + (altitudeFactor * 40); // 5px to 45px offset

    const mapBg = isLightMode ? 'bg-slate-50 border-slate-300' : 'bg-[#050b14] border-blue-500/30 shadow-[0_0_30px_rgba(0,0,0,0.5)_inset]';
    const hudTextColor = isLightMode ? 'text-slate-500' : 'text-blue-300/60';
    const controlButtonClass = isLightMode 
       ? 'bg-white/80 text-slate-700 border-slate-300 hover:bg-slate-100'
       : 'bg-blue-950/60 text-blue-200 border-blue-400/20 hover:bg-blue-800/40';

    return (
      <div 
        ref={mapRef}
        className={`relative w-full h-80 mt-6 rounded-2xl overflow-hidden border group touch-none select-none transition-colors duration-500 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} ${mapBg}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMoveMap}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* HUD: Technical Overlay Lines */}
        <div className={`absolute inset-0 pointer-events-none z-10 border-[0.5px] rounded-2xl ${isLightMode ? 'border-slate-400/20' : 'border-blue-500/10'}`}></div>
        <div className={`absolute top-0 left-0 w-16 h-16 border-l border-t rounded-tl-2xl pointer-events-none z-10 ${isLightMode ? 'border-slate-400/40' : 'border-blue-400/30'}`}></div>
        <div className={`absolute bottom-0 right-0 w-16 h-16 border-r border-b rounded-br-2xl pointer-events-none z-10 ${isLightMode ? 'border-slate-400/40' : 'border-blue-400/30'}`}></div>

        {/* HUD: Live Data Corners */}
        {!isTimeLapseActive && (
          <div className={`absolute bottom-4 left-4 z-20 flex items-center gap-2 text-[10px] font-mono pointer-events-none uppercase ${hudTextColor}`}>
            <Crosshair size={12} className="animate-spin-slow" />
            <span>ALT: {(altitudeFactor * 38000).toFixed(0)} FT</span>
            <span>LAT: {planePos.x.toFixed(1)}</span>
          </div>
        )}

        <div className={`absolute top-4 left-4 z-20 flex items-center gap-2 text-[10px] font-mono pointer-events-none uppercase ${hudTextColor}`}>
          <div className={`flex items-center gap-1 px-2 py-1 rounded border transition-colors duration-300 
            ${isTimeLapseActive 
              ? 'bg-yellow-900/20 border-yellow-500/20 text-yellow-600' 
              : (isLightMode ? 'bg-slate-200 border-slate-300 text-slate-600' : 'bg-blue-900/20 border-blue-500/20 text-blue-200')}`}>
            {isTimeLapseActive ? <History size={10} /> : <Scan size={10} className="animate-pulse" />}
            {isTimeLapseActive ? 'FLIGHT RECORDER' : 'SAT-LINK ACTIVE'}
          </div>
        </div>

        {/* Map Controls Overlay */}
        <div className="absolute top-4 right-4 z-20 flex flex-col gap-2 map-controls">
           <button onClick={() => updateZoom(0.5)} className={`p-2 backdrop-blur-md rounded-lg transition-colors border shadow-lg ${controlButtonClass}`}><Plus size={16}/></button>
           <button onClick={() => updateZoom(-0.5)} className={`p-2 backdrop-blur-md rounded-lg transition-colors border shadow-lg ${controlButtonClass}`}><Minus size={16}/></button>
           <button onClick={() => setTransform({ k: 1, x: 0, y: 0 })} className={`p-2 backdrop-blur-md rounded-lg transition-colors border shadow-lg ${controlButtonClass}`}><RotateCcw size={16}/></button>
           
           <div className="h-px w-full bg-current opacity-10 my-1"></div>
           
           <button 
            onClick={toggleTimeLapse} 
            className={`p-2 backdrop-blur-md rounded-lg transition-colors border shadow-lg ${isTimeLapseActive ? 'bg-yellow-500/20 text-yellow-600 border-yellow-400/40' : controlButtonClass}`}
            title="Toggle Time-Lapse Replay"
           >
             <History size={16}/>
           </button>
        </div>

        {/* Time-Lapse Player Overlay */}
        {isTimeLapseActive && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[90%] z-30 map-controls animate-fade-in-up">
            <div className={`backdrop-blur-xl border rounded-xl p-3 shadow-2xl flex flex-col gap-2
               ${isLightMode ? 'bg-white/90 border-slate-300' : 'bg-[#0a111c]/90 border-yellow-500/30'}
            `}>
              <div className="relative w-full h-4 flex items-center group">
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  step="0.1"
                  value={playbackState.progress} 
                  onChange={handleSliderChange}
                  className="w-full h-1 bg-current opacity-20 rounded-full appearance-none cursor-pointer focus:outline-none [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-yellow-500 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125"
                />
                <div 
                  className="absolute h-1 bg-gradient-to-r from-yellow-600 to-yellow-400 rounded-full pointer-events-none top-1.5" 
                  style={{ width: `${playbackState.progress}%` }} 
                />
              </div>
              <div className={`flex items-center justify-between ${isLightMode ? 'text-slate-700' : 'text-yellow-100/80'}`}>
                <div className="text-[10px] font-mono w-12">{(displayedProgress).toFixed(0)}%</div>
                <div className="flex items-center gap-4">
                   <button 
                      onClick={() => setPlaybackState(p => ({ ...p, isPlaying: !p.isPlaying }))}
                      className="p-2 rounded-full bg-yellow-500/20 hover:bg-yellow-500/40 text-yellow-600 border border-yellow-500/30 transition-all active:scale-95"
                   >
                      {playbackState.isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                   </button>
                   <button 
                     onClick={() => setPlaybackState(p => ({ ...p, progress: 0 }))}
                     className="p-2 rounded-full hover:bg-black/5 transition-all active:scale-95"
                   >
                     <Rewind size={16} />
                   </button>
                </div>
                <button 
                  onClick={cycleSpeed}
                  className="flex items-center gap-1 text-[10px] font-bold font-mono opacity-80 hover:opacity-100 px-2 py-1 rounded border border-current w-12 justify-center transition-colors"
                >
                  {playbackState.speed}x <FastForward size={10} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Animated Holographic Grid Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
           <div className={`w-[200%] h-[200%] absolute -top-1/2 -left-1/2 ${isLightMode ? 'bg-[radial-gradient(circle_800px_at_50%_50%,rgba(100,116,139,0.1),transparent)]' : 'bg-[radial-gradient(circle_800px_at_50%_50%,rgba(59,130,246,0.1),transparent)]'}`}></div>
        </div>
        
        {/* Transform Container */}
        <div 
           className="w-full h-full origin-center transition-transform duration-75 ease-out will-change-transform"
           style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.k})` }}
        >
          <svg className="absolute inset-0 w-full h-full p-8 pointer-events-none overflow-visible" viewBox="0 0 600 200" preserveAspectRatio="xMidYMid meet">
            <defs>
              <mask id="remainingPathMask">
                <path 
                  d="M 40,180 Q 300,-50 560,180" 
                  fill="none" 
                  stroke="white" 
                  strokeWidth="10" 
                  pathLength="100"
                  strokeDasharray={`0 ${displayedProgress} 100 0`}
                  strokeLinecap="butt"
                />
              </mask>
              <pattern id="holoGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke={isLightMode ? "rgba(100, 116, 139, 0.1)" : "rgba(59, 130, 246, 0.1)"} strokeWidth="0.5"/>
                <circle cx="40" cy="40" r="1" fill={isLightMode ? "rgba(100, 116, 139, 0.3)" : "rgba(59, 130, 246, 0.3)"} />
              </pattern>
              <linearGradient id="scannerGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                 <stop offset="0%" stopColor={isLightMode ? "rgba(99, 102, 241, 0)" : "rgba(59, 130, 246, 0)"} />
                 <stop offset="100%" stopColor={isLightMode ? "rgba(99, 102, 241, 0.2)" : "rgba(59, 130, 246, 0.2)"} />
              </linearGradient>
              {/* Dynamic Spotlight Gradient */}
              <radialGradient id="terrainSpotlight">
                <stop offset="0%" stopColor={isTimeLapseActive ? "rgba(250, 204, 21, 0.4)" : (isLightMode ? "rgba(99, 102, 241, 0.3)" : "rgba(59, 130, 246, 0.4)")} />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
            </defs>

            {/* Terrain Grid Layer */}
            <rect x="-1000" y="-1000" width="3000" height="3000" fill="url(#holoGrid)" />

            {/* Dynamic Terrain Shading/Spotlight under Plane */}
            <circle 
               cx={planePos.x} 
               cy={planePos.y} 
               r={30 + (altitudeFactor * 80)} // Spot gets larger with altitude
               fill="url(#terrainSpotlight)"
               style={{ transition: isTimeLapseActive ? 'none' : 'all 0.5s ease-out' }}
               opacity={0.5 - (altitudeFactor * 0.2)} // Dims slightly as it diffuses
            />

            {/* Ground Shadow Path (Dark, Offset) - Creates 3D separation */}
            <path 
              d="M 40,180 Q 300,-50 560,180" 
              fill="none" 
              stroke={isLightMode ? "rgba(0,0,0,0.1)" : "black"}
              strokeWidth="6" 
              strokeLinecap="round"
              filter="blur(4px)"
              opacity="0.4"
              transform="translate(10, 20)" 
            />

            {/* Background Track (Projected Path) */}
            <path 
              d="M 40,180 Q 300,-50 560,180" 
              fill="none" 
              stroke={isTimeLapseActive ? "rgba(234, 179, 8, 0.15)" : (isLightMode ? "rgba(100, 116, 139, 0.2)" : "rgba(59, 130, 246, 0.15)")}
              strokeWidth="4" 
              strokeLinecap="round"
            />

            <circle cx="40" cy="180" r="4" fill={isLightMode ? "#475569" : "#1e3a8a"} stroke={isTimeLapseActive ? "#eab308" : (isLightMode ? "#94a3b8" : "#3b82f6")} strokeWidth="2" />
            <circle cx="560" cy="180" r="4" fill={isLightMode ? "#475569" : "#1e3a8a"} stroke={isTimeLapseActive ? "#eab308" : (isLightMode ? "#94a3b8" : "#3b82f6")} strokeWidth="2" />

            {/* Predicted Path (Dashed) */}
            <path 
              d="M 40,180 Q 300,-50 560,180" 
              fill="none" 
              stroke={isTimeLapseActive ? "rgba(253, 224, 71, 0.5)" : (isLightMode ? "rgba(99, 102, 241, 0.5)" : "rgba(147, 197, 253, 0.5)")}
              strokeWidth="2" 
              strokeDasharray="4 8"
              strokeLinecap="round"
              pathLength="100" 
              vectorEffect="non-scaling-stroke"
              mask="url(#remainingPathMask)"
              className={isTimeLapseActive ? "" : "animate-dash-flow"}
            />
            
            {/* Traveled Path (Solid) - Floating 'Air' Path */}
            <path 
              d="M 40,180 Q 300,-50 560,180" 
              fill="none" 
              stroke={isTimeLapseActive ? '#eab308' : (isDelayed ? '#ef4444' : (isLightMode ? '#4f46e5' : '#3b82f6'))} 
              strokeWidth="3"
              strokeLinecap="round"
              pathLength="100"
              className={`vector-effect-non-scaling-stroke ${isTimeLapseActive ? 'drop-shadow-[0_0_8px_rgba(234,179,8,0.8)]' : (isLightMode ? 'drop-shadow-md' : 'drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]')}`}
              style={{
                strokeDasharray: 100,
                strokeDashoffset: 100 - displayedProgress, 
                transition: isTimeLapseActive ? 'none' : 'stroke-dashoffset 1s ease-out'
              }}
            />

            {/* --- THE GAME-LIKE PLANE GROUP --- */}
            <g 
              style={{ 
                transform: `translate(${planePos.x}px, ${planePos.y}px)`,
                transition: isTimeLapseActive ? 'none' : 'transform 1.5s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <g 
                style={{ 
                  transform: `rotate(${planePos.angle + 45}deg)`,
                  transition: isTimeLapseActive ? 'none' : 'transform 1.5s linear' 
                }}
              >
                <g style={{ transform: `scale(${1/transform.k})`, transition: 'transform 0.1s' }}>
                  
                  <g className={isTimeLapseActive ? "" : "animate-hover-game"}>
                    
                    {/* Scanner Cone */}
                    <path d="M 0 0 L -40 -20 L -20 -40 Z" fill="url(#scannerGradient)" className={isTimeLapseActive ? "opacity-50" : "animate-pulse-fast"} transform="rotate(-45)" />

                    {/* Plane Icon */}
                    <foreignObject x="-20" y="-20" width="40" height="40" style={{ overflow: 'visible' }}>
                       <div className={`w-10 h-10 ${isTimeLapseActive ? 'text-yellow-500 drop-shadow-[0_0_15px_rgba(253,224,71,0.8)]' : (isDelayed ? 'text-red-500' : (isLightMode ? 'text-indigo-600 drop-shadow-lg' : 'text-cyan-300 drop-shadow-[0_0_15px_rgba(6,182,212,0.8)]'))}`}>
                         <Plane size={40} fill={isLightMode ? "#fff" : "#000"} strokeWidth={1.5} />
                       </div>
                    </foreignObject>
                  </g>

                  {/* Physics-Based Shadow (Dynamic Blur, Scale, Offset) */}
                  <ellipse 
                    cx="0" cy="0" rx="12" ry="12" 
                    fill="black" 
                    className={isTimeLapseActive ? "" : "animate-shadow-game"}
                    style={{
                       opacity: shadowOpacity,
                       filter: `blur(${shadowBlur}px)`,
                       transform: `translate(${shadowOffset}px, ${shadowOffset}px) scale(${shadowScale})`,
                       transition: 'all 0.5s ease-out'
                    }}
                  />
                </g>
              </g>
            </g>

            {/* Destination Target */}
             <g style={{ transform: `translate(560px, 180px) scale(${1/transform.k})` }}>
               <foreignObject x="-15" y="-15" width="30" height="30" style={{ overflow: 'visible' }}>
                  <div className={`${isTimeLapseActive ? 'text-yellow-600' : (isLightMode ? 'text-indigo-500' : 'text-cyan-400')} relative z-10`}>
                    <Target size={30} />
                  </div>
               </foreignObject>
            </g>

          </svg>

          {/* Labels */}
          {!isTimeLapseActive && (
            <>
              <div className="absolute left-[6%] bottom-[25%] flex flex-col items-center pointer-events-none">
                <div className={`px-2 py-1 border rounded text-[10px] font-mono font-bold backdrop-blur-sm shadow-lg ${isLightMode ? 'bg-white/80 border-white text-slate-700' : 'bg-blue-950/80 border-blue-500/30 text-blue-200 shadow-[0_0_10px_rgba(59,130,246,0.4)]'}`}>
                  {originCode}
                </div>
                <div className={`w-0.5 h-4 ${isLightMode ? 'bg-slate-400/50' : 'bg-blue-500/30'}`}></div>
              </div>

              <div className="absolute right-[6%] bottom-[25%] flex flex-col items-center pointer-events-none">
                <div className={`px-2 py-1 border rounded text-[10px] font-mono font-bold backdrop-blur-sm shadow-lg ${isLightMode ? 'bg-white/80 border-white text-slate-700' : 'bg-blue-950/80 border-blue-500/30 text-blue-200 shadow-[0_0_10px_rgba(59,130,246,0.4)]'}`}>
                  {destCode}
                </div>
                <div className={`w-0.5 h-4 ${isLightMode ? 'bg-slate-400/50' : 'bg-blue-500/30'}`}></div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // WINDOW VIEW RENDER (Unchanged structure, kept for complete file replacement)
  return (
    <div 
      ref={containerRef}
      onMouseMove={handleWindowMouseMove}
      onMouseLeave={handleWindowMouseLeave}
      className={`relative w-full h-64 mt-6 rounded-2xl overflow-hidden border shadow-inner select-none group perspective-1000 ${isCinematic ? 'cursor-default' : 'cursor-crosshair'} ${isLightMode ? 'border-white/40 bg-slate-100/20' : 'border-white/20 bg-black/10'}`}
    >
      {/* Cinematic Mode Badge */}
      {isCinematic && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-black/40 backdrop-blur border border-white/10 px-3 py-1 rounded-full flex items-center gap-2 animate-pulse">
           <div className="w-1.5 h-1.5 bg-red-500 rounded-full"></div>
           <span className="text-[10px] font-bold text-white tracking-widest uppercase">Cinematic Cam</span>
        </div>
      )}

      {/* Dynamic Background */}
      {!isLanded && (
        <>
          <div className="absolute inset-0 w-[200%] h-full flex opacity-40 animate-cloud-scroll-fast">
            <div className="w-1/2 h-full bg-[url('https://www.transparenttextures.com/patterns/clouds.png')] bg-contain"></div>
            <div className="w-1/2 h-full bg-[url('https://www.transparenttextures.com/patterns/clouds.png')] bg-contain"></div>
          </div>
          <div className="absolute inset-0 w-[200%] h-full flex opacity-60 animate-cloud-scroll-slow mix-blend-overlay">
             <div className="absolute top-10 left-10 w-40 h-12 bg-white rounded-full blur-xl"></div>
             <div className="absolute bottom-20 left-1/2 w-60 h-16 bg-white rounded-full blur-xl"></div>
          </div>
        </>
      )}

      {/* Ground for Landing */}
      {isLanded && (
         <div className="absolute bottom-0 w-full h-1/3 bg-neutral-800 border-t border-white/10">
            <div className="absolute top-1/2 w-full h-2 border-t-2 border-dashed border-white/30"></div>
         </div>
      )}

      {/* The Airplane Container with 3D Transform */}
      <div 
        className="absolute inset-0 flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
        style={{
          transform: `perspective(1000px) rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) scale(1.1)`
        }}
      >
        <div className={`relative transition-all duration-1000 ${!isLanded ? 'animate-float' : 'translate-y-[40px]'}`}>
          
          {/* Contrails */}
          {!isLanded && (
            <>
              <div className="absolute top-[18px] right-12 w-32 h-1 bg-white/40 blur-md rounded-full animate-contrail origin-right"></div>
              <div className="absolute top-[46px] right-12 w-32 h-1 bg-white/40 blur-md rounded-full animate-contrail origin-right delay-75"></div>
            </>
          )}

          {/* Engine Glow */}
          {!isLanded && (
            <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-20 h-10 bg-blue-400/30 blur-xl rounded-full animate-pulse" />
          )}
          
          <Plane 
            size={80} 
            className={`text-white drop-shadow-2xl filter relative z-10
              ${isLanded ? 'rotate-0' : '-rotate-6'}
            `} 
            fill="currentColor" 
            strokeWidth={1}
          />
        </div>
      </div>

      {/* HUD Overlay */}
      <div className="absolute top-4 left-4 flex flex-col gap-1 pointer-events-none drop-shadow-md">
         <div className="flex items-center gap-2 text-[10px] font-mono text-white uppercase tracking-widest">
            <Navigation size={10} /> Pitch: {rotation.x.toFixed(1)}°
         </div>
         <div className="flex items-center gap-2 text-[10px] font-mono text-white uppercase tracking-widest">
            <Navigation size={10} className="rotate-90" /> Roll: {rotation.y.toFixed(1)}°
         </div>
      </div>

      {/* Speed Lines */}
      {!isLanded && (
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute top-[30%] left-full w-40 h-[1px] bg-white animate-wind delay-100"></div>
          <div className="absolute top-[70%] left-full w-56 h-[1px] bg-white animate-wind delay-500"></div>
        </div>
      )}

      {/* Progress Bar Overlay */}
      <div className="absolute bottom-4 left-4 right-4 pointer-events-none">
        <div className="flex justify-between text-xs text-white font-medium mb-1 uppercase tracking-wider drop-shadow-md">
          <span>{originCode}</span>
          <span>{destCode}</span>
        </div>
        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden backdrop-blur-sm border border-white/10 shadow-sm">
          <div 
            className={`h-full rounded-full shadow-[0_0_15px_rgba(255,255,255,1)] transition-all duration-1000 ease-out
              ${isDelayed ? 'bg-red-400' : isLanded ? 'bg-green-400' : 'bg-white'}
            `}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <style>{`
        @keyframes cloud-scroll-fast {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes cloud-scroll-slow {
          0% { transform: translateX(0); }
          100% { transform: translateX(-20%); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(-5px) rotate(-5deg); }
          50% { transform: translateY(5px) rotate(-3deg); }
        }
        @keyframes hover-game {
          0%, 100% { transform: translateY(-8px); }
          50% { transform: translateY(2px); }
        }
        @keyframes shadow-game {
          0%, 100% { transform: scale(0.9); }
          50% { transform: scale(1.0); }
        }
        @keyframes wind {
          0% { left: 120%; opacity: 0; }
          20% { opacity: 1; }
          100% { left: -20%; opacity: 0; }
        }
        @keyframes contrail {
          0% { transform: scaleX(0.8); opacity: 0.2; }
          50% { transform: scaleX(1.2); opacity: 0.6; }
          100% { transform: scaleX(0.8); opacity: 0.2; }
        }
        @keyframes dash-flow {
          to { stroke-dashoffset: -20; }
        }
        .animate-cloud-scroll-fast { animation: cloud-scroll-fast 8s linear infinite; }
        .animate-cloud-scroll-slow { animation: cloud-scroll-slow 18s linear infinite; }
        .animate-float { animation: float 4s ease-in-out infinite; }
        .animate-wind { animation: wind 1.2s linear infinite; }
        .animate-contrail { animation: contrail 2s ease-in-out infinite; }
        .animate-dash-flow { animation: dash-flow 1s linear infinite; }
        .animate-hover-game { animation: hover-game 3s ease-in-out infinite; }
        .animate-shadow-game { animation: shadow-game 3s ease-in-out infinite; }
        .animate-spin-slow { animation: spin 4s linear infinite; }
        .animate-pulse-fast { animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        .animate-fade-in-up { animation: fadeInUp 0.5s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default FlightVisualizer;
