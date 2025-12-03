import React, { useState, useEffect, useRef } from 'react';
import { FlightData } from '../types';
import FlightVisualizer from './FlightVisualizer';
import { Clock, Wind, Navigation, Plane as PlaneIcon, Map as MapIcon, Share2, MonitorPlay, Info, Radio, CloudSun, Camera, Volume2, VolumeX, MessageSquareQuote } from 'lucide-react';

interface FlightCardProps {
  data: FlightData;
  isUpdating?: boolean;
  isLightMode?: boolean;
}

const FlightCard: React.FC<FlightCardProps> = ({ data, isUpdating = false, isLightMode = false }) => {
  const [viewMode, setViewMode] = useState<'window' | 'map'>('window');
  const [isCopied, setIsCopied] = useState(false);
  const [isCinematic, setIsCinematic] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  
  // Audio Engine Ref
  const audioContextRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const handleShare = () => {
    const text = `Tracking flight ${data.airline} ${data.flightNumber} from ${data.origin.city} to ${data.destination.city}. Status: ${data.status}.`;
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Toggle Ambient Sound Engine
  useEffect(() => {
    if (soundEnabled) {
      try {
        // Initialize Audio Context
        if (!audioContextRef.current) {
          const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
          audioContextRef.current = new AudioContext();
        }
        
        const ctx = audioContextRef.current;
        
        // Create Pink/Brown Noise Buffer for Jet Engine Rumble
        const bufferSize = ctx.sampleRate * 2; // 2 seconds
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const audioData = buffer.getChannelData(0);
        
        // Simple White Noise generation
        for (let i = 0; i < bufferSize; i++) {
          audioData[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        // Create Filter to make it sound like a rumble (Lowpass)
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 120; // Deep rumble

        const gain = ctx.createGain();
        gain.gain.value = 0.05; // Start low volume

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        noise.start();
        
        noiseNodeRef.current = noise;
        gainNodeRef.current = gain;
      } catch (e) {
        console.error("Audio Init Failed", e);
        setSoundEnabled(false);
      }
    } else {
      // Stop Audio
      if (noiseNodeRef.current) {
        noiseNodeRef.current.stop();
        noiseNodeRef.current = null;
      }
    }

    return () => {
      if (noiseNodeRef.current) {
        noiseNodeRef.current.stop();
      }
    };
  }, [soundEnabled]);

  // Theme Classes
  const cardBg = isLightMode 
    ? 'bg-white/40 backdrop-blur-2xl border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.1)]' 
    : 'bg-white/5 backdrop-blur-2xl border-white/10 shadow-[0_8px_32px_0_rgba(0,0,0,0.37)]';

  const textColorPrimary = isLightMode ? 'text-slate-800' : 'text-white';
  const textColorSecondary = isLightMode ? 'text-slate-600' : 'text-white/60';
  const textColorMuted = isLightMode ? 'text-slate-500' : 'text-white/50';
  
  const iconBg = isLightMode ? 'bg-white/60 shadow-sm' : 'bg-white/10 shadow-inner';
  const iconColor = isLightMode ? 'text-slate-700' : 'text-white';

  const buttonClass = isLightMode 
    ? 'bg-white/50 hover:bg-white/70 border-white/40 text-slate-700'
    : 'bg-white/10 hover:bg-white/20 border-white/10 text-white/80';

  const telemetryCardBg = isLightMode
    ? 'bg-white/50 border-white/40 hover:bg-white/60 text-slate-800'
    : 'bg-black/20 border-white/5 hover:bg-black/30 text-white';
  
  const telemetryLabelColor = isLightMode ? 'text-slate-500' : 'text-white/40';
  const telemetryValueColor = isLightMode ? 'text-slate-900 group-hover:text-indigo-600' : 'text-white group-hover:text-blue-300';

  return (
    <div className="w-full max-w-4xl mx-auto mt-8 animate-fade-in-up">
      {/* Glass Card Container */}
      <div className={`relative rounded-[2rem] p-6 md:p-10 overflow-visible border transition-colors duration-500 ${cardBg}`}>
        
        {/* Live Indicator */}
        <div className={`absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 backdrop-blur-md border rounded-full px-3 py-1 flex items-center gap-2 shadow-xl z-30
          ${isLightMode ? 'bg-white/80 border-white/50' : 'bg-black/50 border-white/10'}
        `}>
           <div className={`w-2 h-2 rounded-full ${isUpdating ? 'bg-blue-500 animate-ping' : 'bg-green-500 animate-pulse'}`}></div>
           <span className={`text-[10px] font-bold uppercase tracking-widest ${isLightMode ? 'text-slate-700' : 'text-white/80'}`}>
             {isUpdating ? 'Updating...' : 'Live Feed'}
           </span>
        </div>

        {/* Top Actions Row */}
        <div className="absolute top-6 right-6 md:top-10 md:right-10 flex gap-2 z-20">
           {/* Ambient Sound Toggle */}
           <button 
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-full border transition-all hover:scale-105 active:scale-95 
                ${soundEnabled 
                  ? (isLightMode ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-700' : 'bg-blue-500/20 border-blue-400/50 text-blue-200') 
                  : buttonClass}
              `}
              title="Toggle Engine Sound"
           >
              {soundEnabled ? <Volume2 size={18} className="animate-pulse" /> : <VolumeX size={18} />}
           </button>

           {/* Cinematic Mode Toggle (Window View Only) */}
           {viewMode === 'window' && (
             <button 
                onClick={() => setIsCinematic(!isCinematic)}
                className={`p-2 rounded-full border transition-all hover:scale-105 active:scale-95 
                  ${isCinematic 
                    ? (isLightMode ? 'bg-purple-500/20 border-purple-400/50 text-purple-700' : 'bg-purple-500/20 border-purple-400/50 text-purple-200') 
                    : buttonClass}
                `}
                title="Toggle Cinematic Cam"
             >
                <Camera size={18} />
             </button>
           )}

           <button 
              onClick={() => {
                setViewMode(viewMode === 'window' ? 'map' : 'window');
                setIsCinematic(false); // Reset cinematic when switching
              }}
              className={`p-2 rounded-full border transition-all hover:scale-105 active:scale-95 ${buttonClass}`}
              title={viewMode === 'window' ? "Switch to Map View" : "Switch to Window View"}
           >
              {viewMode === 'window' ? <MapIcon size={18} /> : <MonitorPlay size={18} />}
           </button>
           <button 
              onClick={handleShare}
              className={`p-2 rounded-full border transition-all hover:scale-105 active:scale-95 ${buttonClass}`}
              title="Share Flight Status"
           >
              {isCopied ? <span className="text-xs font-bold px-1">Copied!</span> : <Share2 size={18} />}
           </button>
        </div>

        {/* Top Row: Flight Info & Status */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 relative z-10 pr-32">
          <div className="flex items-center gap-4">
             <div className={`p-3 rounded-2xl backdrop-blur-md ${iconBg}`}>
                <PlaneIcon className={`w-6 h-6 ${iconColor}`} />
             </div>
             <div>
                <h2 className={`text-3xl md:text-4xl font-bold tracking-tighter drop-shadow-sm ${textColorPrimary}`}>
                  {data.airline}
                </h2>
                <div className={`font-mono text-lg ${textColorSecondary}`}>{data.flightNumber}</div>
             </div>
          </div>
          
          <div className="mt-4 md:mt-0 flex items-center gap-3">
            <div className={`px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-widest shadow-lg backdrop-blur-md border
                ${data.status.toLowerCase().includes('delayed') ? 'bg-red-500/20 border-red-500/30 text-red-500' : 
                  data.status.toLowerCase().includes('landed') ? 'bg-green-500/20 border-green-500/30 text-green-600' : 
                  (isLightMode ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-700' : 'bg-blue-500/30 border-blue-500/40 text-blue-100')}
            `}>
                {data.status}
            </div>
          </div>
        </div>

        {/* Airport Codes - Large & Bold */}
        <div className="flex justify-between items-center relative z-10 px-2">
          <div className="text-center md:text-left">
            <div className={`text-5xl md:text-7xl font-black tracking-tight drop-shadow-lg ${textColorPrimary}`}>{data.origin.code}</div>
            <div className={`font-medium text-lg ${textColorSecondary}`}>{data.origin.city}</div>
            <div className={`flex items-center gap-2 text-sm mt-1 md:justify-start justify-center ${textColorMuted}`}>
              <Clock size={14} /> {data.origin.time}
            </div>
            {data.origin.weather && (
              <div className={`flex items-center gap-2 text-sm mt-1 md:justify-start justify-center ${textColorMuted}`}>
                <CloudSun size={14} /> {data.origin.weather}
              </div>
            )}
          </div>

          {/* Center Info (Duration/Arrow replacement visual) */}
          <div className="hidden md:flex flex-col items-center opacity-50">
             <div className={`text-sm font-mono mb-2 ${textColorSecondary}`}>{data.distanceRemaining} remaining</div>
             <div className={`w-32 h-px ${isLightMode ? 'bg-slate-400' : 'bg-gradient-to-r from-transparent via-white to-transparent'}`}></div>
          </div>

          <div className="text-center md:text-right">
            <div className={`text-5xl md:text-7xl font-black tracking-tight drop-shadow-lg ${textColorPrimary}`}>{data.destination.code}</div>
            <div className={`font-medium text-lg ${textColorSecondary}`}>{data.destination.city}</div>
             <div className={`flex items-center gap-2 text-sm mt-1 md:justify-end justify-center ${textColorMuted}`}>
              <Clock size={14} /> {data.destination.time}
            </div>
            {data.destination.weather && (
              <div className={`flex items-center gap-2 text-sm mt-1 md:justify-end justify-center ${textColorMuted}`}>
                <CloudSun size={14} /> {data.destination.weather}
              </div>
            )}
          </div>
        </div>

        {/* Captain's Log (AI Narrative) */}
        {data.captainAnnouncement && (
          <div className="relative z-10 my-6 mx-2">
            <div className={`flex gap-3 items-start p-4 border rounded-xl backdrop-blur-sm
               ${isLightMode ? 'bg-indigo-50/50 border-indigo-200' : 'bg-blue-900/20 border-blue-400/20'}
            `}>
              <div className={`p-2 rounded-full shrink-0 ${isLightMode ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-500/20 text-blue-200'}`}>
                <MessageSquareQuote size={16} />
              </div>
              <div>
                <div className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${isLightMode ? 'text-indigo-600/70' : 'text-blue-300/60'}`}>Captain's Log</div>
                <p className={`text-sm italic leading-relaxed ${isLightMode ? 'text-slate-700' : 'text-blue-100'}`}>"{data.captainAnnouncement}"</p>
              </div>
            </div>
          </div>
        )}

        {/* Immersive Visualizer */}
        <div className="relative z-10 my-8">
           <FlightVisualizer 
              progress={data.progress} 
              status={data.status} 
              viewMode={viewMode}
              originCode={data.origin.code}
              destCode={data.destination.code}
              isCinematic={isCinematic}
              isLightMode={isLightMode}
           />
        </div>

        {/* Telemetry Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
          <div className={`backdrop-blur-sm rounded-2xl p-4 border transition-colors group ${telemetryCardBg}`}>
             <div className={`text-xs uppercase font-bold tracking-wider mb-1 flex items-center gap-2 ${telemetryLabelColor}`}>
                <Navigation size={12} /> Altitude
             </div>
             <div className={`text-xl font-mono font-semibold transition-colors ${telemetryValueColor}`}>
               {data.altitude}
             </div>
          </div>
          
          <div className={`backdrop-blur-sm rounded-2xl p-4 border transition-colors group ${telemetryCardBg}`}>
             <div className={`text-xs uppercase font-bold tracking-wider mb-1 flex items-center gap-2 ${telemetryLabelColor}`}>
                <Wind size={12} /> Speed
             </div>
             <div className={`text-xl font-mono font-semibold transition-colors ${telemetryValueColor}`}>
                {data.speed}
             </div>
          </div>

          {/* Expandable Aircraft Info Tile */}
          <div className={`backdrop-blur-sm rounded-2xl p-4 border transition-colors group relative cursor-help ${telemetryCardBg}`}>
             <div className={`text-xs uppercase font-bold tracking-wider mb-1 flex items-center justify-between ${telemetryLabelColor}`}>
                <div className="flex items-center gap-2"><PlaneIcon size={12} /> Aircraft</div>
                <Info size={10} className="opacity-50" />
             </div>
             <div className={`text-xl font-mono font-semibold truncate ${telemetryValueColor}`} title={data.aircraft?.model || data.aircraftType}>
               {data.aircraft?.model || data.aircraftType}
             </div>
             
             {/* Expanded Details Popup */}
             <div className={`absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-56 backdrop-blur-xl border rounded-xl p-4 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all duration-200 z-50 shadow-[0_10px_30px_rgba(0,0,0,0.2)]
               ${isLightMode ? 'bg-white/95 border-slate-200' : 'bg-[#1a1a1a]/95 border-white/20'}
             `}>
                <div className={`text-[10px] font-bold uppercase tracking-widest mb-2 pb-2 border-b ${isLightMode ? 'text-slate-400 border-slate-200' : 'text-white/40 border-white/10'}`}>Specifications</div>
                {data.aircraft ? (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className={isLightMode ? 'text-slate-500' : 'text-white/50'}>Reg</span>
                      <span className={`font-mono ${isLightMode ? 'text-slate-800' : 'text-white'}`}>{data.aircraft.registration}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className={isLightMode ? 'text-slate-500' : 'text-white/50'}>Age</span>
                      <span className={`font-mono ${isLightMode ? 'text-slate-800' : 'text-white'}`}>{data.aircraft.age || 'N/A'}</span>
                    </div>
                     <div className="flex flex-col gap-1 text-xs mt-2">
                      <span className={isLightMode ? 'text-slate-500' : 'text-white/50'}>Engines</span>
                      <span className={`font-mono text-right leading-tight ${isLightMode ? 'text-slate-800' : 'text-white'}`}>{data.aircraft.engines}</span>
                    </div>
                  </div>
                ) : (
                  <div className={`text-xs italic ${isLightMode ? 'text-slate-500' : 'text-white/50'}`}>No details available</div>
                )}
                {/* Tooltip Arrow */}
                <div className={`absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-3 h-3 border-r border-b transform rotate-45
                   ${isLightMode ? 'bg-white border-slate-200' : 'bg-[#1a1a1a] border-white/20'}
                `}></div>
             </div>
          </div>

          <div className={`backdrop-blur-sm rounded-2xl p-4 border transition-colors group ${telemetryCardBg}`}>
             <div className={`text-xs uppercase font-bold tracking-wider mb-1 flex items-center gap-2 ${telemetryLabelColor}`}>
                <Clock size={12} /> Arrival
             </div>
             <div className={`text-xl font-mono font-semibold ${isLightMode ? 'text-slate-900' : 'text-white'}`}>{data.arrivalTime}</div>
          </div>
        </div>

        {/* Subtle Background Glows inside the card */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-400/10 rounded-full blur-[80px] -z-0 pointer-events-none mix-blend-screen" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-400/10 rounded-full blur-[80px] -z-0 pointer-events-none mix-blend-screen" />
      </div>
      
      <style>{`
        .animate-fade-in-up {
          animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(40px); scale: 0.95; }
          to { opacity: 1; transform: translateY(0); scale: 1; }
        }
      `}</style>
    </div>
  );
};

export default FlightCard;