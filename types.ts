export interface AirportInfo {
  code: string;
  city: string;
  time: string;
  weather?: string;
}

export interface AircraftInfo {
  model: string;
  registration: string;
  age: string;
  engines: string;
}

export interface FlightData {
  airline: string;
  flightNumber: string;
  origin: AirportInfo;
  destination: AirportInfo;
  departureTime: string;
  arrivalTime: string;
  status: string; // 'On Time' | 'Delayed' | 'In Air' | 'Landed'
  progress: number; // 0 to 100
  altitude: string;
  speed: string;
  aircraftType: string;
  aircraft: AircraftInfo;
  distanceRemaining: string;
  captainAnnouncement?: string;
}

export enum TimeOfDay {
  Morning = 'Morning',
  Afternoon = 'Afternoon',
  Evening = 'Evening',
  Night = 'Night',
}