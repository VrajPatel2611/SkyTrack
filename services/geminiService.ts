import { GoogleGenAI, Type } from "@google/genai";
import { FlightData } from "../types";

// Initialize Gemini AI
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getFlightData = async (flightNumber: string, previousData?: FlightData): Promise<FlightData> => {
  const model = "gemini-2.5-flash";
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  let prompt = "";

  if (previousData) {
    prompt = `The current time is ${now}. 
    Update the status for flight ${flightNumber} based on its previous state: ${JSON.stringify(previousData)}.
    
    Instructions:
    1. Advance the 'progress' percentage slightly based on elapsed time.
    2. Update 'distanceRemaining' accordingly.
    3. Introduce realistic small fluctuations to 'altitude' and 'speed' (e.g. minor turbulence or course corrections).
    4. Update 'departureTime' and 'arrivalTime' ONLY if there is a new delay.
    5. Ensure 'origin', 'destination', 'airline', 'flightNumber', and 'aircraft' details remain EXACTLY the same.
    6. If progress is near 100, change status to 'Landed'.
    7. Generate a NEW creative, immersive 1-sentence 'captainAnnouncement' describing the current view or status (e.g. "We are currently cruising over the Swiss Alps with clear views of the Matterhorn." or "Please fasten seatbelts as we navigate through some light chop over the Atlantic."). Make it feel like a story update.`;
  } else {
    prompt = `Provide realistic simulated status information for flight ${flightNumber} at the current time: ${now}. 
    If the flight exists historically or currently, try to use real schedules. 
    If it is a generic query, generate plausible realistic data for a major commercial flight.
    Calculate a realistic progress percentage (0-100) based on the simulated time.
    Ensure airport codes are 3 letters (IATA).
    Provide detailed aircraft specifications including specific model, registration, age, and engine type.
    Generate a creative, immersive 1-sentence 'captainAnnouncement' welcoming passengers or describing the flight launch.`;
  }

  const response = await ai.models.generateContent({
    model: model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          airline: { type: Type.STRING },
          flightNumber: { type: Type.STRING },
          origin: {
            type: Type.OBJECT,
            properties: {
              code: { type: Type.STRING },
              city: { type: Type.STRING },
              time: { type: Type.STRING, description: "Local time at origin e.g. 10:00 AM" },
              weather: { type: Type.STRING, description: "Short weather summary e.g. Sunny, 24°C" }
            },
            required: ["code", "city", "time"]
          },
          destination: {
             type: Type.OBJECT,
            properties: {
              code: { type: Type.STRING },
              city: { type: Type.STRING },
              time: { type: Type.STRING, description: "Local time at destination" },
              weather: { type: Type.STRING }
            },
            required: ["code", "city", "time"]
          },
          departureTime: { type: Type.STRING },
          arrivalTime: { type: Type.STRING },
          status: { type: Type.STRING },
          progress: { type: Type.INTEGER },
          altitude: { type: Type.STRING },
          speed: { type: Type.STRING },
          aircraftType: { type: Type.STRING },
          aircraft: {
            type: Type.OBJECT,
            properties: {
              model: { type: Type.STRING, description: "e.g. Boeing 787-9 Dreamliner" },
              registration: { type: Type.STRING, description: "e.g. N12345" },
              age: { type: Type.STRING, description: "e.g. 5 years" },
              engines: { type: Type.STRING, description: "e.g. 2x GEnx-1B" }
            },
            required: ["model", "registration"]
          },
          distanceRemaining: { type: Type.STRING },
          captainAnnouncement: { type: Type.STRING, description: "A creative 1-sentence narrative update from the captain." }
        },
        required: ["airline", "flightNumber", "origin", "destination", "status", "progress", "aircraft"]
      }
    }
  });

  const text = response.text;
  if (!text) {
    throw new Error("No data received from Gemini");
  }

  return JSON.parse(text) as FlightData;
};