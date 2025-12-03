import React, { useState, useEffect } from 'react';
import { Search, Loader2, Plane, MapPin } from 'lucide-react';
import SkyBackground from './components/SkyBackground';
import FlightCard from './components/FlightCard';
import { getFlightData } from './services/geminiService';
import { FlightData, TimeOfDay } from './types';

const App: React.FC = () => {
  const [flightNumber, setFlightNumber] = useState('');
  const [flightData, setFlightData] = useState<FlightData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingText, setLoadingText] = useState('Initializing...');
  const [error, setError] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(TimeOfDay.Morning);

  // Determine if we are in "Light Mode" (Morning) for text contrast
  const isLightMode = timeOfDay === TimeOfDay.Morning;

  // Dynamic Loading Messages
  useEffect(() => {
    if (!loading) return;
    const messages = [
      "Connecting to Satellite Network...",
      "Triangulating Flight Signal...",
      "Downloading Telemetry Data...",
      "Analyzing Atmospheric Conditions...",
      "Finalizing Visuals..."
    ];
    let i = 0;
    setLoadingText(messages[0]);
    const interval = setInterval(() => {
      i = (i + 1) % messages.length;
      setLoadingText(messages[i]);
    }, 1500);
    return () => clearInterval(interval);
  }, [loading]);

  // Determine Time of Day based on User's Local Time
  useEffect(() => {
    const updateTimeOfDay = () => {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) setTimeOfDay(TimeOfDay.Morning);
      else if (hour >= 12 && hour < 17) setTimeOfDay(TimeOfDay.Afternoon);
      else if (hour >= 17 && hour < 20) setTimeOfDay(TimeOfDay.Evening);
      else setTimeOfDay(TimeOfDay.Night);
    };

    updateTimeOfDay();
    const interval = setInterval(updateTimeOfDay, 60000);
    return () => clearInterval(interval);
  }, []);

  // Polling Logic for Real-Time Updates
  useEffect(() => {
    // Only poll if we have data and flight is active
    if (!flightData || flightData.status.toLowerCase().includes('landed') || loading) return;

    const pollInterval = setInterval(async () => {
      try {
        setRefreshing(true);
        // Pass current data as context for the update
        const updatedData = await getFlightData(flightData.flightNumber, flightData);
        setFlightData(updatedData);
      } catch (err) {
        console.warn("Failed to poll for updates", err);
      } finally {
        setRefreshing(false);
      }
    }, 8000); // Poll every 8 seconds

    return () => clearInterval(pollInterval);
  }, [flightData, loading]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flightNumber.trim()) return;

    setLoading(true);
    setError(null);
    setFlightData(null);

    try {
      const data = await getFlightData(flightNumber);
      setFlightData(data);
    } catch (err) {
      console.error(err);
      setError("Could not locate flight. Please verify the flight number.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SkyBackground timeOfDay={timeOfDay}>
      <div className="min-h-screen flex flex-col items-center p-4 md:p-8 relative z-20 overflow-x-hidden">
        
        {/* Header */}
        <header className="w-full max-w-5xl flex justify-between items-center py-6 mb-4 md:mb-10 animate-fade-in">
          <div className="flex items-center gap-3 cursor-default group">
            <div className={`relative p-2.5 backdrop-blur-md rounded-xl border overflow-hidden transition-colors duration-500
              ${isLightMode ? 'bg-white/40 border-white/50 text-slate-800' : 'bg-white/10 border-white/20 text-white'}
            `}>
              <div className={`absolute inset-0 translate-y-full group-hover:translate-y-0 transition-transform duration-300
                ${isLightMode ? 'bg-white/60' : 'bg-white/20'}
              `}></div>
              <Plane size={24} className="relative z-10 transform group-hover:-rotate-12 transition-transform duration-300" />
            </div>
            <div>
              <h1 className={`text-2xl font-bold tracking-tight drop-shadow-md leading-none transition-colors duration-500
                ${isLightMode ? 'text-slate-800' : 'text-white'}
              `}>
                SkyTrack
              </h1>
              <span className={`text-xs font-medium tracking-widest uppercase transition-colors duration-500
                ${isLightMode ? 'text-slate-600' : 'text-white/60'}
              `}>Live Tracker</span>
            </div>
          </div>
          
          {/* User Context Pill */}
          <div className={`hidden md:flex items-center gap-2 font-medium px-4 py-2 rounded-full border backdrop-blur-md shadow-lg transition-all duration-500
            ${isLightMode ? 'bg-white/50 border-white/40 text-slate-700' : 'bg-black/30 border-white/10 text-white/90'}
          `}>
            <MapPin size={14} className={isLightMode ? 'text-indigo-600' : 'text-blue-300'} />
            <span className="text-sm">Local Time: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <span className={`w-1 h-1 rounded-full mx-1 ${isLightMode ? 'bg-slate-400' : 'bg-white/40'}`}></span>
            <span className={`text-sm ${isLightMode ? 'text-indigo-700' : 'text-blue-200'}`}>{timeOfDay}</span>
          </div>
        </header>

        {/* Main Content */}
        <main className={`w-full max-w-2xl transition-all duration-700 ease-out ${flightData ? 'translate-y-0' : 'translate-y-[15vh]'}`}>
          
          {/* Hero Text (Only when no data) */}
          {!flightData && !loading && (
            <div className="text-center mb-10 animate-fade-in-up">
              <h2 className={`text-5xl md:text-7xl font-black bg-clip-text text-transparent mb-6 drop-shadow-xl tracking-tight pb-2 transition-colors duration-500
                ${isLightMode 
                  ? 'bg-gradient-to-b from-slate-800 via-slate-700 to-slate-500' 
                  : 'bg-gradient-to-b from-white via-white to-white/40'}
              `}>
                Where are they now?
              </h2>
              <p className={`text-xl max-w-md mx-auto font-light leading-relaxed transition-colors duration-500
                ${isLightMode ? 'text-slate-700' : 'text-blue-100/80'}
              `}>
                Experience real-time flight tracking with an immersive, environment-aware interface.
              </p>
            </div>
          )}

          {/* Search Bar */}
          <form onSubmit={handleTrack} className="relative group z-50 mb-8">
            {/* Glow Effect */}
            <div className={`absolute inset-0 blur-2xl rounded-full opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-700
               ${isLightMode ? 'bg-indigo-400/30' : 'bg-blue-500/30'}
            `} />
            
            <div className={`relative flex items-center backdrop-blur-xl border rounded-full p-2 shadow-[0_0_40px_rgba(0,0,0,0.1)] transition-all duration-300
              ${isLightMode 
                ? 'bg-white/60 border-white/60 focus-within:bg-white/80 focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-100' 
                : 'bg-white/10 border-white/30 focus-within:bg-white/20 focus-within:border-white/60 focus-within:ring-4 focus-within:ring-white/10'}
            `}>
              <div className={`pl-5 transition-colors duration-300 ${isLightMode ? 'text-slate-500' : 'text-white/70'}`}>
                <Search size={24} />
              </div>
              <input
                type="text"
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value.toUpperCase())}
                placeholder="Enter Flight No. (e.g. UA425)"
                className={`flex-1 bg-transparent border-none outline-none px-4 py-4 text-xl font-medium uppercase tracking-wide transition-colors duration-300
                   ${isLightMode ? 'text-slate-800 placeholder:text-slate-400' : 'text-white placeholder:text-blue-100/50'}
                `}
              />
              <button
                type="submit"
                disabled={loading}
                className={`px-8 py-4 rounded-full font-bold transition-all active:scale-95 flex items-center gap-2 shadow-lg min-w-[120px] justify-center
                  ${isLightMode 
                    ? 'bg-slate-800 text-white hover:bg-slate-700 disabled:bg-slate-800/80' 
                    : 'bg-white text-blue-950 hover:bg-blue-50 disabled:bg-white/80'}
                  disabled:cursor-not-allowed
                `}
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : 'Track'}
              </button>
            </div>
          </form>

          {/* Loading Indicator Text */}
          {loading && (
            <div className="text-center mt-8 animate-pulse">
               <p className={`font-mono text-sm tracking-widest uppercase ${isLightMode ? 'text-slate-600' : 'text-white/80'}`}>
                 {loadingText}
               </p>
            </div>
          )}
          
          {error && (
            <div className="mt-6 p-4 bg-red-500/20 backdrop-blur-xl border border-red-500/30 rounded-2xl text-white text-center animate-shake shadow-lg">
              {error}
            </div>
          )}
        </main>

        {/* Results Section - Full Width */}
        {flightData && !loading && (
          <div className="w-full flex justify-center pb-12">
            <FlightCard data={flightData} isUpdating={refreshing} isLightMode={isLightMode} />
          </div>
        )}

      </div>
      
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }
        .animate-fade-in {
          animation: fadeIn 1s ease-out forwards;
        }
        .animate-fade-in-up {
          animation: fadeInUp 1s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </SkyBackground>
  );
};

export default App;