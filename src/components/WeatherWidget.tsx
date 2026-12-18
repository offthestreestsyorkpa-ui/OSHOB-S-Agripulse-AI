import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CloudRain,
  CloudSun,
  Sun,
  CloudLightning,
  CloudDrizzle,
  Droplets,
  Wind,
  Thermometer,
  Calendar,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Sprout,
  BarChart3,
  MapPin,
  Layers,
  Sparkles,
  Info,
  ChevronDown
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import { ClusterWeatherProfile, DailyForecast, FarmingClusterId } from '../types';
import { fetchClusterWeather, getComparativeRainfall } from '../services/weatherService';
import { NIGERIA_FARMING_CLUSTERS } from '../data/nigeriaClusters';
import { useCluster } from '../context/ClusterContext';

export function WeatherWidget() {
  const { selectedClusterId, setClusterId } = useCluster();
  
  // Local active tab: any cluster ID or 'comparison'
  const [activeTab, setActiveTab] = useState<string>(
    selectedClusterId === 'all_nigeria' ? 'south_west' : selectedClusterId
  );
  const [profile, setProfile] = useState<ClusterWeatherProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  // Comparison active series toggles
  const [compareZones, setCompareZones] = useState<{ [key: string]: boolean }>({
    northWest: true,
    northCentral: true,
    southWest: true,
    southSouth: false,
    southEast: false,
    northEast: false,
  });

  const comparativeData = getComparativeRainfall();

  // Synchronize when global cluster changes (unless in comparison mode)
  useEffect(() => {
    if (selectedClusterId !== 'all_nigeria' && activeTab !== 'comparison' && selectedClusterId !== activeTab) {
      setActiveTab(selectedClusterId);
    }
  }, [selectedClusterId]);

  const loadWeather = async (clusterId: string) => {
    setLoading(true);
    try {
      const data = await fetchClusterWeather(clusterId);
      setProfile(data);
      setLastRefreshed(new Date());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'comparison') {
      loadWeather(activeTab);
    }
  }, [activeTab]);

  const handleClusterSelect = (id: string) => {
    setActiveTab(id);
    if (id !== 'comparison') {
      setClusterId(id as FarmingClusterId);
    }
  };

  const renderWeatherIcon = (icon: DailyForecast['icon'], className = "w-5 h-5") => {
    switch (icon) {
      case 'sun':
        return <Sun className={`${className} text-amber-500`} />;
      case 'cloud':
        return <CloudSun className={`${className} text-sky-500`} />;
      case 'rain':
        return <CloudRain className={`${className} text-blue-600 dark:text-blue-400`} />;
      case 'thunder':
        return <CloudLightning className={`${className} text-indigo-600 dark:text-indigo-400`} />;
      case 'drizzle':
        return <CloudDrizzle className={`${className} text-teal-600 dark:text-teal-400`} />;
      default:
        return <CloudRain className={`${className} text-blue-500`} />;
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6 space-y-6 transition-colors">
      {/* Widget Header & Cluster Selector Tabs */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
              <CloudRain className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                Agro-Climatic Intelligence & Rainfall Forecast
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 font-medium">
                  NiMet Calibrated
                </span>
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Dynamic rainfall regimes, onset-cessation dates & agronomic schedules across all Nigerian farming clusters
              </p>
            </div>
          </div>
        </div>

        {/* Multi-Cluster Quick Selector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-transparent dark:border-slate-700/60 self-start xl:self-center">
          {NIGERIA_FARMING_CLUSTERS.map((c) => (
            <button
              key={c.id}
              onClick={() => handleClusterSelect(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === c.id
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{c.shortName}</span>
            </button>
          ))}
          <button
            onClick={() => setActiveTab('comparison')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeTab === 'comparison'
                ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>National Compare</span>
          </button>
        </div>
      </div>

      {/* Cluster Meta & Current Status Banner */}
      {activeTab !== 'comparison' && profile && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Current Temp & Sky */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50/70 to-teal-50/50 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-100/80 dark:border-emerald-800/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Current Air Temp</span>
              <Thermometer className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">{profile.current.temp}°C</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Feels like {profile.current.feelsLike}°C</span>
            </div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-2 truncate">
              {profile.current.condition}
            </p>
          </div>

          {/* Precipitation & Risk */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-blue-50/70 to-sky-50/50 dark:from-blue-950/40 dark:to-sky-950/20 border border-blue-100/80 dark:border-blue-800/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider">Today's Rainfall</span>
              <CloudRain className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">{profile.current.todayRainfallMm} mm</span>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/60 px-2 py-0.5 rounded-full">
                {profile.current.rainProbability}% Probability
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
              <span>Humidity: {profile.current.humidity}%</span>
              <span className="mx-1">•</span>
              <Wind className="w-3.5 h-3.5 text-slate-400" />
              <span>{profile.current.windSpeedKmH} km/h</span>
            </div>
          </div>

          {/* Topsoil Moisture */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/70 to-orange-50/50 dark:from-amber-950/40 dark:to-orange-950/20 border border-amber-100/80 dark:border-amber-800/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider">Soil Moisture Index</span>
              <Sprout className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">{profile.current.soilMoisturePercent}%</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                profile.current.soilMoisturePercent >= 65
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : profile.current.soilMoisturePercent >= 45
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                  : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
              }`}>
                {profile.current.soilMoisturePercent >= 65 ? 'Optimal Sowing' : profile.current.soilMoisturePercent >= 45 ? 'Moderate' : 'Low Moisture'}
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-3 overflow-hidden">
              <div
                className="bg-amber-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${profile.current.soilMoisturePercent}%` }}
              />
            </div>
          </div>

          {/* Agro-Ecological Regime */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/70 to-purple-50/50 dark:from-indigo-950/40 dark:to-purple-950/20 border border-indigo-100/80 dark:border-indigo-800/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">Rainfall Regime</span>
                <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">
                {profile.name}
              </p>
              <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
                {profile.rainfallRegime}
              </p>
            </div>
            <div className="mt-2 pt-2 border-t border-indigo-100 dark:border-indigo-800/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Annual: ~{profile.annualAverageMm}mm</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-medium">GPS: {profile.coordinates.lat.toFixed(2)}°N</span>
            </div>
          </div>
        </div>
      )}

      {/* Seasonal Alert Banner */}
      {activeTab !== 'comparison' && profile && (
        <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-sm">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              {profile.currentSeasonalAlert}
            </p>
            <p className="text-amber-800 dark:text-amber-300/90 text-xs mt-1">
              <strong>NiMet Agronomic Directive:</strong> {profile.plantingAdvice}
            </p>
          </div>
        </div>
      )}

      {/* 7-Day Micro-Forecast Carousel */}
      {activeTab !== 'comparison' && profile && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              7-Day Planting Window Forecast ({profile.state})
            </h3>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {profile.current.lastUpdated}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {profile.forecast.map((day, idx) => (
              <div
                key={day.date}
                className={`p-3 rounded-xl border text-center transition-all ${
                  idx === 0
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 shadow-xs'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  {day.day}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                  {day.date}
                </span>

                <div className="my-2 flex justify-center">
                  {renderWeatherIcon(day.icon, "w-6 h-6")}
                </div>

                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {day.tempMax}° / <span className="text-slate-400 font-normal">{day.tempMin}°</span>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-blue-600 dark:text-blue-400 flex items-center justify-center gap-1 font-medium">
                  <CloudRain className="w-3 h-3" />
                  <span>{day.rainfallMm}mm</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monthly Rainfall Pattern Chart (Recharts) */}
      <div className="pt-2">
        {activeTab !== 'comparison' && profile ? (
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  Annual Monthly Precipitation & Sowing Windows ({profile.name})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Green bars highlight optimum soil moisture windows for rainfed crops
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500"></span>
                  Planting Window
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-blue-500"></span>
                  Peak Precipitation
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-amber-400"></span>
                  August Break / Tapering
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={profile.monthlyRainfall} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit="mm"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderRadius: '0.75rem',
                      border: 'none',
                      color: '#f8fafc',
                      fontSize: '12px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)'
                    }}
                    formatter={(value: any) => [`${value} mm`, 'Rainfall']}
                    labelFormatter={(label, payload) => {
                      const item = payload[0]?.payload;
                      return `${label} - ${item?.label || ''} (${item?.isPlantingWindow ? 'Recommended Sowing Window' : 'Non-Sowing Period'})`;
                    }}
                  />
                  <ReferenceLine y={100} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Rainfed Threshold (100mm)', fill: '#10b981', fontSize: 10, position: 'insideTopRight' }} />
                  <Bar dataKey="rainfallMm" radius={[4, 4, 0, 0]}>
                    {profile.monthlyRainfall.map((entry, index) => {
                      let color = '#3b82f6'; // default blue
                      if (entry.isPlantingWindow) color = '#10b981'; // green planting
                      else if (entry.status === 'break') color = '#fbbf24'; // august break yellow
                      else if (entry.status === 'peak') color = '#2563eb'; // dark blue peak
                      else if (entry.status === 'dry') color = '#94a3b8'; // gray dry
                      return <Cell key={`cell-${index}`} fill={color} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          /* Multi-Zone National Comparative Analysis */
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  National Comparative Agro-Ecological Rainfall Matrix
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Side-by-side comparison across all Nigerian agro-ecological zones and cropping corridors
                </p>
              </div>

              {/* Zone Toggle Pills */}
              <div className="flex flex-wrap gap-1.5 text-xs">
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, northWest: !prev.northWest }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.northWest ? 'bg-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  North West
                </button>
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, northCentral: !prev.northCentral }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.northCentral ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  North Central
                </button>
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, southWest: !prev.southWest }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.southWest ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  South West
                </button>
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, southSouth: !prev.southSouth }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.southSouth ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  South South
                </button>
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, southEast: !prev.southEast }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.southEast ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  South East
                </button>
                <button
                  onClick={() => setCompareZones(prev => ({ ...prev, northEast: !prev.northEast }))}
                  className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                    compareZones.northEast ? 'bg-rose-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  North East
                </button>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparativeData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} unit="mm" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderRadius: '0.75rem',
                      border: 'none',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(value: any, name: any) => [`${value} mm`, name]}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ fontSize: 11, paddingBottom: 8 }} />
                  {compareZones.southWest && (
                    <Bar dataKey="southWest" name="South West (Bimodal)" fill="#059669" radius={[3, 3, 0, 0]} />
                  )}
                  {compareZones.northWest && (
                    <Bar dataKey="northWest" name="North West (Unimodal Peak)" fill="#d97706" radius={[3, 3, 0, 0]} />
                  )}
                  {compareZones.northCentral && (
                    <Bar dataKey="northCentral" name="North Central (Extended)" fill="#6366f1" radius={[3, 3, 0, 0]} />
                  )}
                  {compareZones.southSouth && (
                    <Bar dataKey="southSouth" name="South South (Delta Pluvial)" fill="#0284c7" radius={[3, 3, 0, 0]} />
                  )}
                  {compareZones.southEast && (
                    <Bar dataKey="southEast" name="South East (Heavy Bimodal)" fill="#9333ea" radius={[3, 3, 0, 0]} />
                  )}
                  {compareZones.northEast && (
                    <Bar dataKey="northEast" name="North East (Sahel/Montane)" fill="#f43f5e" radius={[3, 3, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Regional Comparative Insights Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
              <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/60 text-xs">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  Southern Bimodal Regimes (SW, SS, SE)
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Characterized by an August break and two distinct planting cycles. Enables continuous industrial cassava root development, cocoa pod flushes, and early-plus-late maize crops.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800/60 text-xs">
                <p className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  Northern Unimodal Discipline (NW, NE)
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Single intense rainfall window (June–September) with abrupt October cessation. Rainfed grain cereals require strict adherence to planting dates before shifting to dry season Fadama irrigation.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-800/60 text-xs">
                <p className="font-semibold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Sprout className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                  Middle Belt Transition (North Central)
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Spans 7 months of favorable precipitation (April–October) along the Niger-Benue confluence. Supplies Nigeria’s premier commercial yam mounds, sesame fields, and Jos potato terraces.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Actionable Planting Schedules by Crop */}
      {activeTab !== 'comparison' && profile && (
        <div className="pt-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sprout className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Agronomic Planting Schedule & Variety Recommendations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calibrated against NiMet seasonal onset/cessation dates for {profile.name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.schedules.map((item) => (
              <div
                key={item.crop}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-200 dark:hover:border-emerald-700/60 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{item.crop}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.variety}</p>
                  </div>
                  <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${
                    item.status === 'optimal'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                      : item.status === 'active'
                      ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                      : item.status === 'harvest'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                      : 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60'
                  }`}>
                    {item.statusLabel}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-200/60 dark:border-slate-700/60 my-2">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[10px] uppercase font-medium">Sowing Window</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{item.plantingWindow}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[10px] uppercase font-medium">Harvest Horizon</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">{item.harvestWindow}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-1.5 mt-2">
                  <Info className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{item.agronomicTip}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
