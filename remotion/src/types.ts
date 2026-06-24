export interface DayForecast {
  date: string;   // "YYYYMMDD"
  dow: string;    // "월"..."일"
  icon: string;   // "☀️" | "⛅" | "☁️" | "🌧" | "❄️"
  status: string; // "맑음" etc.
  tmax: number;
  tmin: number;
  type: WeatherType;
}

export type WeatherType = "clear" | "partly" | "cloudy" | "rain" | "snow";

export interface WeatherModel {
  title: string;
  source: string;
  days: DayForecast[];
  range: { min: number; max: number };
}

export interface WeatherCardProps {
  days: Omit<DayForecast, "type">[];
  source?: string;
  title?: string;
}
