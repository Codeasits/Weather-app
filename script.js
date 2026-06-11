/**
 * AeroWeather - Live Weather Application
 * 
 * Features:
 * - Geolocation permissions handling with default city fallback.
 * - Robust API engine: attempts OpenWeatherMap One Call API 3.0 first; on 401/404,
 *   transparently falls back to Current Weather API + 5-Day/3-Hour Forecast API.
 * - Dynamic background rendering based on current weather condition and day/night state.
 * - Dark / Light theme toggle.
 * - LocalStorage state persistence for favorite cities and configurations.
 * - Apple Weather-style temperature spectrum sliders in daily forecast views.
 * - Debounced search input with autocomplete geocoding dropdown.
 * - High-end vector SVG weather icons generated inline.
 * - 5-minute auto-refresh cycle.
 */

// ==========================================================================
// Constants & Configuration
// ==========================================================================
const API_KEY = '3593638f0a78213af6bf2de50ca45ccd';
const BASE_URL = 'https://api.openweathermap.org';
const DEFAULT_CITY = 'New York';
const DEFAULT_COORDS = { lat: 40.7128, lon: -74.0060 }; // New York Coordinates
const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds
const SEARCH_DEBOUNCE_MS = 400;

// ==========================================================================
// Application State
// ==========================================================================
const state = {
  coords: null,           // { lat: Number, lon: Number }
  cityName: '',           // Current resolved city name
  countryCode: '',        // Current country code (e.g., "US")
  weatherData: null,      // Cleaned unified weather data structure
  favorites: [],          // Array of objects { name: String, lat: Number, lon: Number }
  units: 'metric',        // 'metric' (°C, m/s) or 'imperial' (°F, mph)
  theme: 'dark',          // 'dark' or 'light'
  refreshTimer: null,     // Interval ID for auto-refresh
  searchDebounceTimer: null
};

// ==========================================================================
// SVG Weather Icons Library (Premium Clean Vector Graphics)
// ==========================================================================
const SVG_ICONS = {
  clearDay: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#sunGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="sunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fcd34d" />
          <stop offset="100%" stop-color="#f59e0b" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="5" fill="#fcd34d" fill-opacity="0.2"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    </svg>
  `,
  clearNight: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#moonGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="moonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e2e8f0" />
          <stop offset="100%" stop-color="#94a3b8" />
        </linearGradient>
      </defs>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="#cbd5e1" fill-opacity="0.2"></path>
    </svg>
  `,
  cloudyDay: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="sunGradCloud" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fcd34d" />
          <stop offset="100%" stop-color="#f59e0b" />
        </linearGradient>
        <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="100%" stop-color="#cbd5e1" />
        </linearGradient>
      </defs>
      <!-- Sun behind cloud -->
      <path d="M12 6a4 4 0 0 1 4 4c0 .34-.04.66-.12.98" stroke="url(#sunGradCloud)"></path>
      <line x1="12" y1="2" x2="12" y2="3" stroke="url(#sunGradCloud)"></line>
      <line x1="4.93" y1="4.93" x2="5.64" y2="5.64" stroke="url(#sunGradCloud)"></line>
      <line x1="19.07" y1="4.93" x2="18.36" y2="5.64" stroke="url(#sunGradCloud)"></line>
      <line x1="1" y1="12" x2="3" y2="12" stroke="url(#sunGradCloud)"></line>
      <line x1="21" y1="12" x2="23" y2="12" stroke="url(#sunGradCloud)"></line>
      <!-- Main Cloud -->
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" stroke="url(#cloudGrad)" fill="#e2e8f0" fill-opacity="0.2"></path>
    </svg>
  `,
  cloudyNight: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="moonGradCloud" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e2e8f0" />
          <stop offset="100%" stop-color="#94a3b8" />
        </linearGradient>
        <linearGradient id="cloudGradNight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#64748b" />
          <stop offset="100%" stop-color="#334155" />
        </linearGradient>
      </defs>
      <!-- Moon behind cloud -->
      <path d="M16 10a4 4 0 0 1 1-1" stroke="url(#moonGradCloud)"></path>
      <!-- Main Cloud -->
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" stroke="url(#cloudGradNight)" fill="#475569" fill-opacity="0.3"></path>
    </svg>
  `,
  clouds: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#cloudGradGray)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="cloudGradGray" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e2e8f0" />
          <stop offset="100%" stop-color="#64748b" />
        </linearGradient>
      </defs>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" fill="#cbd5e1" fill-opacity="0.2"></path>
    </svg>
  `,
  rain: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#rainCloudGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="rainCloudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#94a3b8" />
          <stop offset="100%" stop-color="#475569" />
        </linearGradient>
      </defs>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" fill="#475569" fill-opacity="0.2"></path>
      <line x1="8" y1="22" x2="6" y2="24" stroke="#38bdf8"></line>
      <line x1="12" y1="22" x2="10" y2="24" stroke="#38bdf8"></line>
      <line x1="16" y1="22" x2="14" y2="24" stroke="#38bdf8"></line>
    </svg>
  `,
  thunderstorm: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#thunderCloudGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="thunderCloudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#64748b" />
          <stop offset="100%" stop-color="#1e293b" />
        </linearGradient>
      </defs>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" fill="#0f172a" fill-opacity="0.3"></path>
      <polygon points="13 22 9 22 11 18 9 18 13 13 11 13 15 9" stroke="#fbbf24" fill="#fbbf24" transform="translate(1, 4) scale(0.75)"></polygon>
    </svg>
  `,
  snow: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="snowCloudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e2e8f0" />
          <stop offset="100%" stop-color="#94a3b8" />
        </linearGradient>
      </defs>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" stroke="url(#snowCloudGrad)" fill="#ffffff" fill-opacity="0.15"></path>
      <!-- Snowflake shape -->
      <line x1="12" y1="22" x2="12" y2="22.01" stroke-width="3"></line>
      <line x1="8" y1="22" x2="8.01" y2="22.01" stroke-width="3"></line>
      <line x1="16" y1="22" x2="16.01" y2="22.01" stroke-width="3"></line>
      <line x1="10" y1="20" x2="10.01" y2="20.01" stroke-width="3"></line>
      <line x1="14" y1="20" x2="14.01" y2="20.01" stroke-width="3"></line>
    </svg>
  `,
  mist: `
    <svg class="weather-icon-svg" viewBox="0 0 24 24" fill="none" stroke="url(#mistGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <linearGradient id="mistGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#94a3b8" />
          <stop offset="100%" stop-color="#cbd5e1" />
        </linearGradient>
      </defs>
      <line x1="4" y1="8" x2="20" y2="8"></line>
      <line x1="4" y1="12" x2="20" y2="12"></line>
      <line x1="6" y1="16" x2="18" y2="16"></line>
      <line x1="8" y1="20" x2="16" y2="20"></line>
    </svg>
  `
};

// ==========================================================================
// Initialization & Lifecycle
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  loadSavedPreferences();
  setupEventListeners();
  initAppTheme();
  
  // Try to locate user on start
  locateAndFetchWeather();
  
  // Start the 5-minute auto-refresh scheduler
  startAutoRefreshTimer();
});

// Load settings from LocalStorage
function loadSavedPreferences() {
  const savedUnits = localStorage.getItem('aero_units');
  if (savedUnits) {
    state.units = savedUnits;
    updateUnitsToggleUI();
  }

  const savedTheme = localStorage.getItem('aero_theme');
  if (savedTheme) {
    state.theme = savedTheme;
  }

  const savedFavorites = localStorage.getItem('aero_favorites');
  if (savedFavorites) {
    try {
      state.favorites = JSON.parse(savedFavorites);
    } catch (e) {
      state.favorites = [];
    }
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Theme Toggle Button
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  themeToggleBtn.addEventListener('click', toggleTheme);

  // Temperature Unit Toggles
  const unitMetric = document.getElementById('unitMetric');
  const unitImperial = document.getElementById('unitImperial');

  unitMetric.addEventListener('click', () => changeUnits('metric'));
  unitImperial.addEventListener('click', () => changeUnits('imperial'));

  // GPS Location Locator Button
  const gpsBtn = document.getElementById('gpsBtn');
  gpsBtn.addEventListener('click', locateAndFetchWeather);

  // Favorite Toggle Button
  const favoriteToggleBtn = document.getElementById('favoriteToggleBtn');
  favoriteToggleBtn.addEventListener('click', toggleCurrentFavorite);

  // Search Input Autocomplete & Form Submission
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const suggestionsDropdown = document.getElementById('suggestionsDropdown');

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSearchSubmit();
  });

  searchInput.addEventListener('input', () => {
    debounce(handleSearchAutocomplete, SEARCH_DEBOUNCE_MS)();
  });

  searchInput.addEventListener('focus', () => {
    showDropdown();
  });

  // Close suggestions if clicked outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      hideDropdown();
    }
  });

  // Close error modal
  const errorCloseBtn = document.getElementById('errorCloseBtn');
  errorCloseBtn.addEventListener('click', hideError);
}

// Initialize light/dark theme class on body
function initAppTheme() {
  const body = document.body;
  const themeIcon = document.getElementById('themeIcon');
  
  if (state.theme === 'light') {
    body.classList.remove('dark-mode');
    body.classList.add('light-mode');
    themeIcon.setAttribute('data-lucide', 'sun');
  } else {
    body.classList.remove('light-mode');
    body.classList.add('dark-mode');
    themeIcon.setAttribute('data-lucide', 'moon');
  }
  lucide.createIcons();
}

// Toggle light/dark mode
function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('aero_theme', state.theme);
  initAppTheme();
}

// Update the selected Units state
function changeUnits(unitType) {
  if (state.units === unitType) return;
  
  state.units = unitType;
  localStorage.setItem('aero_units', unitType);
  updateUnitsToggleUI();

  // If we already have coordinates, re-fetch the weather with new units
  if (state.coords) {
    fetchWeatherAndRender(state.coords.lat, state.coords.lon);
  }
}

// Toggle Metric/Imperial active classes
function updateUnitsToggleUI() {
  const unitMetric = document.getElementById('unitMetric');
  const unitImperial = document.getElementById('unitImperial');

  if (state.units === 'metric') {
    unitMetric.classList.add('active');
    unitImperial.classList.remove('active');
  } else {
    unitImperial.classList.add('active');
    unitMetric.classList.remove('active');
  }
}

// Debounce helper to prevent heavy API spam
function debounce(func, delay) {
  return function(...args) {
    clearTimeout(state.searchDebounceTimer);
    state.searchDebounceTimer = setTimeout(() => {
      func.apply(this, args);
    }, delay);
  };
}


// ==========================================================================
// Geolocation & GPS Controller
// ==========================================================================
function locateAndFetchWeather() {
  showLoading();
  hideError();

  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.", "Search for your city below instead.");
    loadDefaultLocation();
    return;
  }

  // Set a timeout of 6 seconds, if it takes longer, fall back to default
  const geoOptions = {
    enableHighAccuracy: true,
    timeout: 5000,
    maximumAge: 0
  };

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      state.coords = { lat, lon };

      try {
        // Reverse Geocode coordinates to get readable city names
        await reverseGeocode(lat, lon);
        await fetchWeatherAndRender(lat, lon);
      } catch (err) {
        console.error("Error fetching location data: ", err);
        showError("Failed to fetch coordinates detail.", "Falling back to default location.");
        loadDefaultLocation();
      }
    },
    (error) => {
      console.warn(`Geolocation error (${error.code}): ${error.message}`);
      // Show friendly message
      let details = "Location access denied. Please use the search bar.";
      if (error.code === error.TIMEOUT) {
        details = "Location request timed out. Using default city.";
      }
      showError("Could not determine your location.", details);
      loadDefaultLocation();
    },
    geoOptions
  );
}

// Load default location if GPS fails or is denied
async function loadDefaultLocation() {
  // Try loading the last searched location from localStorage, otherwise default city
  const lastCity = localStorage.getItem('aero_last_city');
  const lastCoordsJson = localStorage.getItem('aero_last_coords');
  
  if (lastCity && lastCoordsJson) {
    try {
      const coords = JSON.parse(lastCoordsJson);
      state.coords = coords;
      state.cityName = lastCity;
      state.countryCode = '';
      await fetchWeatherAndRender(coords.lat, coords.lon);
      return;
    } catch (e) {
      // JSON parse error, ignore
    }
  }

  // Load standard default (New York)
  state.coords = DEFAULT_COORDS;
  state.cityName = DEFAULT_CITY;
  state.countryCode = 'US';
  await fetchWeatherAndRender(DEFAULT_COORDS.lat, DEFAULT_COORDS.lon);
}

// Auto-Refresh cycle
function startAutoRefreshTimer() {
  if (state.refreshTimer) {
    clearInterval(state.refreshTimer);
  }
  state.refreshTimer = setInterval(() => {
    if (state.coords) {
      console.log(`Auto-refreshing weather for ${state.cityName}...`);
      
      // Trigger subtle spinning animation on refresh badge
      const refreshIcon = document.querySelector('.refresh-spinner');
      if (refreshIcon) refreshIcon.classList.add('animating');

      fetchWeatherAndRender(state.coords.lat, state.coords.lon, true);
    }
  }, AUTO_REFRESH_INTERVAL);
}


// ==========================================================================
// API Handlers (Fetch & Fallback Engine)
// ==========================================================================

// Reverse Geocoding: Coordinate -> City Name
async function reverseGeocode(lat, lon) {
  try {
    const response = await fetch(`${BASE_URL}/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`);
    if (!response.ok) throw new Error("Reverse geocode failed");
    
    const data = await response.json();
    if (data && data.length > 0) {
      state.cityName = data[0].name;
      state.countryCode = data[0].country || '';
    } else {
      state.cityName = `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
      state.countryCode = '';
    }
  } catch (err) {
    console.error("Reverse geocoding error:", err);
    state.cityName = `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    state.countryCode = '';
  }
}

// Forward Geocoding: City Name -> Coordinates
async function geocodeCity(query) {
  const response = await fetch(`${BASE_URL}/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`);
  if (!response.ok) throw new Error("Forward geocoding request failed");
  return await response.json();
}

// Fetch unified weather structure (One Call with automatic 5-day / 3-hour fallback)
async function fetchWeatherAndRender(lat, lon, isSilentRefresh = false) {
  if (!isSilentRefresh) showLoading();
  hideError();

  try {
    let finalWeatherData = null;
    let isFallbackActive = false;

    // Attempt 1: Try OpenWeatherMap One Call API (version 3.0 / 2.5)
    // Note: Standard keys typically return 401 Unauthorized for One Call.
    try {
      const oneCallUrl = `${BASE_URL}/data/3.0/onecall?lat=${lat}&lon=${lon}&exclude=minutely&units=${state.units}&appid=${API_KEY}`;
      const response = await fetch(oneCallUrl);
      
      if (response.ok) {
        const data = await response.json();
        // Shape One Call data into unified format
        finalWeatherData = {
          current: {
            temp: data.current.temp,
            feels_like: data.current.feels_like,
            humidity: data.current.humidity,
            pressure: data.current.pressure,
            visibility: data.current.visibility,
            wind_speed: data.current.wind_speed,
            wind_deg: data.current.wind_deg,
            wind_gust: data.current.wind_gust,
            sunrise: data.current.sunrise,
            sunset: data.current.sunset,
            weather: data.current.weather[0]
          },
          hourly: data.hourly.slice(0, 24).map(h => ({
            dt: h.dt,
            temp: h.temp,
            weather: h.weather[0],
            pop: h.pop || 0
          })),
          daily: data.daily.slice(0, 7).map(d => ({
            dt: d.dt,
            temp: { min: d.temp.min, max: d.temp.max },
            weather: d.weather[0],
            pop: d.pop || 0
          })),
          isFallback: false
        };
      } else {
        // Log error status code to trigger fallback flow
        console.warn(`One Call API returned HTTP ${response.status}. Triggering 5-Day fallback sequence...`);
        isFallbackActive = true;
      }
    } catch (err) {
      console.warn("One Call API attempt failed with exception, switching to fallback:", err);
      isFallbackActive = true;
    }

    // Attempt 2: Fallback to Current Weather API + 5-Day / 3-Hour Forecast API
    if (isFallbackActive || !finalWeatherData) {
      finalWeatherData = await fetchFallbackWeatherData(lat, lon);
    }

    state.weatherData = finalWeatherData;
    
    // Save last successfully resolved position in localStorage
    localStorage.setItem('aero_last_city', state.cityName);
    localStorage.setItem('aero_last_coords', JSON.stringify({ lat, lon }));

    // Render components
    renderWeatherDashboard();
    
  } catch (error) {
    console.error("Critical fetching failure:", error);
    showError("Could not retrieve weather data.", "Please check your API key or network connection.");
  } finally {
    hideLoading();
    // Disable spinning animation on refresh badge
    const refreshIcon = document.querySelector('.refresh-spinner');
    if (refreshIcon) refreshIcon.classList.remove('animating');
  }
}

// Fallback logic using standard OWM current weather + 5 day/3hr forecast APIs
async function fetchFallbackWeatherData(lat, lon) {
  const currentUrl = `${BASE_URL}/data/2.5/weather?lat=${lat}&lon=${lon}&units=${state.units}&appid=${API_KEY}`;
  const forecastUrl = `${BASE_URL}/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${state.units}&appid=${API_KEY}`;

  // Execute both fetches in parallel for efficiency
  const [currentRes, forecastRes] = await Promise.all([
    fetch(currentUrl),
    fetch(forecastUrl)
  ]);

  if (!currentRes.ok) throw new Error(`Current Weather API returned HTTP ${currentRes.status}`);
  if (!forecastRes.ok) throw new Error(`Forecast API returned HTTP ${forecastRes.status}`);

  const currentData = await currentRes.json();
  const forecastData = await forecastRes.json();

  // Create unified output matching One Call format
  const unifiedData = {
    current: {
      temp: currentData.main.temp,
      feels_like: currentData.main.feels_like,
      humidity: currentData.main.humidity,
      pressure: currentData.main.pressure,
      visibility: currentData.visibility,
      wind_speed: currentData.wind.speed,
      wind_deg: currentData.wind.deg,
      wind_gust: currentData.wind.gust || 0,
      sunrise: currentData.sys.sunrise,
      sunset: currentData.sys.sunset,
      weather: currentData.weather[0]
    },
    // The 5-day / 3-hour forecast has data points every 3 hours.
    // 8 points * 3 hours = 24 hours.
    hourly: forecastData.list.slice(0, 8).map(item => ({
      dt: item.dt,
      temp: item.main.temp,
      weather: item.weather[0],
      pop: item.pop || 0
    })),
    // Construct daily aggregations from the 5-day list (40 entries)
    daily: parseDailyFromForecastList(forecastData.list),
    isFallback: true
  };

  return unifiedData;
}

// Parse 40 items of 3-hour chunks into a structured 5-day forecast list
function parseDailyFromForecastList(list) {
  const daysMap = {};

  list.forEach(item => {
    // Convert dt to local date string (YYYY-MM-DD)
    const dateObj = new Date(item.dt * 1000);
    const dateStr = dateObj.toISOString().split('T')[0];

    if (!daysMap[dateStr]) {
      daysMap[dateStr] = {
        dt: item.dt,
        temps: [],
        weathers: {},
        pops: []
      };
    }

    daysMap[dateStr].temps.push(item.main.temp);
    daysMap[dateStr].pops.push(item.pop || 0);

    // Weather condition frequencies
    const weatherIcon = item.weather[0].icon;
    const weatherObj = item.weather[0];
    if (!daysMap[dateStr].weathers[weatherIcon]) {
      daysMap[dateStr].weathers[weatherIcon] = {
        count: 0,
        data: weatherObj
      };
    }
    daysMap[dateStr].weathers[weatherIcon].count++;
  });

  // Extract keys and build daily array
  const dailyArray = Object.keys(daysMap).map(dateStr => {
    const dayData = daysMap[dateStr];
    
    // Min & Max temperatures
    const minTemp = Math.min(...dayData.temps);
    const maxTemp = Math.max(...dayData.temps);

    // Maximum rain chance in the day
    const maxPop = Math.max(...dayData.pops);

    // Find the most frequent weather condition
    let representativeWeather = null;
    let maxCount = -1;
    for (const icon in dayData.weathers) {
      if (dayData.weathers[icon].count > maxCount) {
        maxCount = dayData.weathers[icon].count;
        representativeWeather = dayData.weathers[icon].data;
      }
    }

    return {
      dt: dayData.dt,
      temp: { min: minTemp, max: maxTemp },
      weather: representativeWeather,
      pop: maxPop
    };
  });

  // Return the first 5/6 days (since 5-day API usually spans 5 full or partial calendar days)
  return dailyArray.slice(0, 5);
}


// ==========================================================================
// Search & Autocomplete
// ==========================================================================
async function handleSearchAutocomplete() {
  const searchInput = document.getElementById('searchInput');
  const query = searchInput.value.trim();
  const suggestionsDropdown = document.getElementById('suggestionsDropdown');
  const suggestionsList = document.getElementById('suggestionsList');

  if (query.length < 2) {
    suggestionsList.innerHTML = `<li class="dropdown-empty">Type at least 2 characters to search...</li>`;
    renderFavoritesDropdown();
    return;
  }

  try {
    const locations = await geocodeCity(query);
    suggestionsList.innerHTML = '';

    if (locations.length === 0) {
      suggestionsList.innerHTML = `<li class="dropdown-empty">No results found for "${query}"</li>`;
      return;
    }

    locations.forEach(loc => {
      const stateStr = loc.state ? `, ${loc.state}` : '';
      const displayString = `${loc.name}${stateStr}, ${loc.country}`;
      const li = document.createElement('li');
      li.className = 'dropdown-item';
      li.innerHTML = `<i data-lucide="map-pin"></i> <span>${displayString}</span>`;
      
      li.addEventListener('click', () => {
        state.coords = { lat: loc.lat, lon: loc.lon };
        state.cityName = loc.name;
        state.countryCode = loc.country;
        
        searchInput.value = displayString;
        hideDropdown();
        
        fetchWeatherAndRender(loc.lat, loc.lon);
      });

      suggestionsList.appendChild(li);
    });

    lucide.createIcons();
    showDropdown();
  } catch (error) {
    console.error("Autocomplete geocoding failed:", error);
  }
}

// When form is submitted directly by hitting Enter
async function handleSearchSubmit() {
  const searchInput = document.getElementById('searchInput');
  const query = searchInput.value.trim();

  if (!query) return;

  hideDropdown();
  showLoading();

  try {
    const locations = await geocodeCity(query);
    if (locations.length > 0) {
      const bestMatch = locations[0];
      state.coords = { lat: bestMatch.lat, lon: bestMatch.lon };
      state.cityName = bestMatch.name;
      state.countryCode = bestMatch.country;

      const stateStr = bestMatch.state ? `, ${bestMatch.state}` : '';
      searchInput.value = `${bestMatch.name}${stateStr}, ${bestMatch.country}`;
      
      await fetchWeatherAndRender(bestMatch.lat, bestMatch.lon);
    } else {
      showError(`City "${query}" not found.`, "Please try another location name or check spelling.");
      hideLoading();
    }
  } catch (err) {
    console.error("Geocoding submit failed:", err);
    showError("Could not connect to map geocoder.", "Check connection and try again.");
    hideLoading();
  }
}

// Render the favorites list inside search dropdown
function renderFavoritesDropdown() {
  const favoritesDropdownSection = document.getElementById('favoritesDropdownSection');
  const favoritesList = document.getElementById('favoritesList');

  if (state.favorites.length === 0) {
    favoritesDropdownSection.style.display = 'none';
    return;
  }

  favoritesDropdownSection.style.display = 'block';
  favoritesList.innerHTML = '';

  state.favorites.forEach(fav => {
    const li = document.createElement('li');
    li.className = 'dropdown-item';
    li.innerHTML = `
      <i data-lucide="star" class="fav-item-star"></i>
      <span>${fav.name}</span>
    `;

    li.addEventListener('click', (e) => {
      // Prevent reloading if they click close to removing item, but here clicking loads weather
      state.coords = { lat: fav.lat, lon: fav.lon };
      state.cityName = fav.name.split(',')[0].trim();
      state.countryCode = '';
      
      document.getElementById('searchInput').value = fav.name;
      hideDropdown();
      
      fetchWeatherAndRender(fav.lat, fav.lon);
    });

    favoritesList.appendChild(li);
  });

  lucide.createIcons();
}

function showDropdown() {
  const dropdown = document.getElementById('suggestionsDropdown');
  dropdown.style.display = 'block';
  renderFavoritesDropdown();
}

function hideDropdown() {
  const dropdown = document.getElementById('suggestionsDropdown');
  dropdown.style.display = 'none';
}


// ==========================================================================
// Favorites System
// ==========================================================================
function toggleCurrentFavorite() {
  if (!state.coords || !state.cityName) return;

  const currentCityFull = state.countryCode ? `${state.cityName}, ${state.countryCode}` : state.cityName;
  const existsIndex = state.favorites.findIndex(
    fav => Math.abs(fav.lat - state.coords.lat) < 0.01 && Math.abs(fav.lon - state.coords.lon) < 0.01
  );

  const starBtn = document.getElementById('favoriteToggleBtn');

  if (existsIndex >= 0) {
    // Remove from favorites
    state.favorites.splice(existsIndex, 1);
    starBtn.classList.remove('favorited');
    console.log(`Removed ${currentCityFull} from favorites.`);
  } else {
    // Add to favorites
    state.favorites.push({
      name: currentCityFull,
      lat: state.coords.lat,
      lon: state.coords.lon
    });
    starBtn.classList.add('favorited');
    console.log(`Added ${currentCityFull} to favorites.`);
  }

  localStorage.setItem('aero_favorites', JSON.stringify(state.favorites));
  renderFavoritesDropdown();
}

// Checks if current loaded coordinates is a favorite
function updateFavoriteButtonState() {
  const starBtn = document.getElementById('favoriteToggleBtn');
  if (!state.coords) {
    starBtn.classList.remove('favorited');
    return;
  }

  const exists = state.favorites.some(
    fav => Math.abs(fav.lat - state.coords.lat) < 0.01 && Math.abs(fav.lon - state.coords.lon) < 0.01
  );

  if (exists) {
    starBtn.classList.add('favorited');
  } else {
    starBtn.classList.remove('favorited');
  }
}


// ==========================================================================
// UI Rendering Controllers
// ==========================================================================

// Main coordinator for rendering the dashboard
function renderWeatherDashboard() {
  if (!state.weatherData) return;

  updateFavoriteButtonState();
  updateDynamicBackground();
  
  renderCurrentCard();
  renderHourlyCard();
  renderHighlights();
  renderDailyCard();
}

// Render the top Current Weather card
function renderCurrentCard() {
  const current = state.weatherData.current;
  
  // Format city and country details
  const displayCity = state.countryCode ? `${state.cityName}, ${state.countryCode}` : state.cityName;
  document.getElementById('cityName').textContent = displayCity;

  // Format date
  const now = new Date();
  const dateOptions = { weekday: 'long', day: 'numeric', month: 'long' };
  document.getElementById('currentDate').textContent = now.toLocaleDateString('en-US', dateOptions);

  // Time details
  const timeOptions = { hour: '2-digit', minute: '2-digit' };
  document.getElementById('lastUpdatedTime').textContent = `Updated: ${now.toLocaleTimeString('en-US', timeOptions)}`;

  // Temperature
  const tempVal = Math.round(current.temp);
  document.getElementById('currentTemp').textContent = tempVal;
  document.getElementById('currentTempUnit').textContent = state.units === 'metric' ? '°C' : '°F';

  // Weather description
  document.getElementById('weatherDescription').textContent = current.weather.description;

  // Min and Max temperatures
  // One Call has forecast max/min in daily. Fallback might use forecast aggregates
  const todayForecast = state.weatherData.daily[0];
  if (todayForecast) {
    document.getElementById('tempMax').textContent = `${Math.round(todayForecast.temp.max)}°`;
    document.getElementById('tempMin').textContent = `${Math.round(todayForecast.temp.min)}°`;
  } else {
    document.getElementById('tempMax').textContent = `--`;
    document.getElementById('tempMin').textContent = `--`;
  }

  // Draw custom vector icon instead of old 50px PNGs
  const iconContainer = document.getElementById('weatherMainIcon');
  iconContainer.innerHTML = fetchCustomSVGIcon(current.weather.icon);
}

// Render horizontal hourly cards
function renderHourlyCard() {
  const container = document.getElementById('hourlyForecastContainer');
  container.innerHTML = '';

  const hourlyList = state.weatherData.hourly;

  hourlyList.forEach((hour, idx) => {
    const time = new Date(hour.dt * 1000);
    let timeStr = time.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
    
    // First slot is "Now"
    if (idx === 0) timeStr = 'Now';

    const tempVal = Math.round(hour.temp);
    const iconSvg = fetchCustomSVGIcon(hour.weather.icon);

    const card = document.createElement('div');
    card.className = 'hour-card';
    card.innerHTML = `
      <span class="hour-time">${timeStr}</span>
      <div class="hour-icon">${iconSvg}</div>
      <span class="hour-temp">${tempVal}°</span>
    `;

    container.appendChild(card);
  });
}

// Render details highlights
function renderHighlights() {
  const current = state.weatherData.current;
  const tempUnitSym = state.units === 'metric' ? '°C' : '°F';
  const speedUnit = state.units === 'metric' ? 'm/s' : 'mph';

  // 1. Feels Like
  document.getElementById('valFeelsLike').textContent = `${Math.round(current.feels_like)}${tempUnitSym}`;
  const feelsDiff = Math.abs(current.temp - current.feels_like);
  let feelsDesc = "Feels identical to the actual temperature.";
  if (current.feels_like < current.temp) {
    feelsDesc = feelsDiff > 3 ? "Feels noticeably cooler than temperature." : "Feels slightly cooler.";
  } else if (current.feels_like > current.temp) {
    feelsDesc = feelsDiff > 3 ? "Feels noticeably warmer than temperature." : "Feels slightly warmer.";
  }
  document.getElementById('descFeelsLike').textContent = feelsDesc;

  // 2. Humidity
  document.getElementById('valHumidity').textContent = `${current.humidity}%`;
  document.getElementById('barHumidity').style.width = `${current.humidity}%`;
  
  let humidityDesc = "Dry and comfortable air.";
  if (current.humidity > 70) {
    humidityDesc = "Humid, sticky air conditions.";
  } else if (current.humidity > 40) {
    humidityDesc = "Moderate humidity, pleasant levels.";
  }
  document.getElementById('descHumidity').textContent = humidityDesc;

  // 3. Wind
  const windSpeedVal = state.units === 'metric' ? (current.wind_speed).toFixed(1) : current.wind_speed.toFixed(1);
  document.getElementById('valWind').textContent = `${windSpeedVal} ${speedUnit}`;
  
  // Rotate compass direction arrow
  const windArrow = document.getElementById('windArrow');
  windArrow.style.transform = `rotate(${current.wind_deg}deg)`;
  document.getElementById('valWindDir').textContent = getCompassDirection(current.wind_deg);

  const gustVal = current.wind_gust ? `${Math.round(current.wind_gust)} ${speedUnit}` : 'None';
  document.getElementById('valWindGust').textContent = `Gusts: ${gustVal}`;

  // 4. Pressure
  document.getElementById('valPressure').textContent = `${current.pressure} hPa`;
  let pressureDesc = "Normal atmospheric pressure.";
  if (current.pressure > 1022) {
    pressureDesc = "High pressure. Clear, stable skies.";
  } else if (current.pressure < 1009) {
    pressureDesc = "Low pressure. Unsettled weather.";
  }
  document.getElementById('descPressure').textContent = pressureDesc;

  // 5. Visibility
  // Visibility in meters, convert to km or miles
  let visibilityVal = '';
  let visibilityDesc = '';
  if (state.units === 'metric') {
    const visKm = current.visibility / 1000;
    visibilityVal = `${visKm.toFixed(1)} km`;
    visibilityDesc = visKm > 9 ? "Excellent, perfectly clear visibility." : (visKm > 5 ? "Good visibility." : "Reduced visibility due to haze/precipitation.");
  } else {
    const visMiles = (current.visibility / 1000) * 0.621371;
    visibilityVal = `${visMiles.toFixed(1)} mi`;
    visibilityDesc = visMiles > 5.6 ? "Excellent, perfectly clear visibility." : (visMiles > 3.1 ? "Good visibility." : "Reduced visibility.");
  }
  document.getElementById('valVisibility').textContent = visibilityVal;
  document.getElementById('descVisibility').textContent = visibilityDesc;

  // 6. Sunrise & Sunset
  const sunriseTime = new Date(current.sunrise * 1000);
  const sunsetTime = new Date(current.sunset * 1000);
  const timeFormatOpt = { hour: '2-digit', minute: '2-digit', hour12: true };
  
  document.getElementById('valSunrise').textContent = sunriseTime.toLocaleTimeString('en-US', timeFormatOpt);
  document.getElementById('valSunset').textContent = sunsetTime.toLocaleTimeString('en-US', timeFormatOpt);

  const durationMs = sunsetTime - sunriseTime;
  const durationHrs = Math.floor(durationMs / (1000 * 60 * 60));
  const durationMins = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  document.getElementById('sunDaylightDuration').textContent = `Daylight hours: ${durationHrs}h ${durationMins}m`;
}

// Render vertical daily forecast list
function renderDailyCard() {
  const container = document.getElementById('dailyForecastContainer');
  const title = document.getElementById('forecastTitle');
  
  container.innerHTML = '';

  const dailyList = state.weatherData.daily;
  
  // Set title: One Call returns 7 days. Fallback yields 5 days.
  title.textContent = state.weatherData.isFallback ? '5-Day Forecast' : '7-Day Forecast';

  // To build Apple Weather-style relative temperature sliders,
  // we first need the absolute min/max temps of the whole forecast period.
  const allMins = dailyList.map(d => d.temp.min);
  const allMaxs = dailyList.map(d => d.temp.max);
  const absoluteMin = Math.min(...allMins);
  const absoluteMax = Math.max(...allMaxs);
  const absoluteRange = absoluteMax - absoluteMin;

  dailyList.forEach((day, idx) => {
    const date = new Date(day.dt * 1000);
    
    // Day Label
    let dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    if (idx === 0) dayName = 'Today';

    const popPercent = Math.round(day.pop * 100);
    const popBadge = popPercent > 20 
      ? `<span class="daily-pop"><i data-lucide="droplet" style="width:10px;height:10px;"></i>${popPercent}%</span>`
      : '';

    const iconSvg = fetchCustomSVGIcon(day.weather.icon);

    // Temperature bar slider offsets
    const minVal = Math.round(day.temp.min);
    const maxVal = Math.round(day.temp.max);

    // Percentage coordinates for slider block
    let leftOffsetPercent = 0;
    let widthPercent = 100;

    if (absoluteRange > 0) {
      leftOffsetPercent = ((day.temp.min - absoluteMin) / absoluteRange) * 100;
      widthPercent = ((day.temp.max - day.temp.min) / absoluteRange) * 100;
    }

    const row = document.createElement('div');
    row.className = 'daily-row';
    row.innerHTML = `
      <span class="daily-name">${dayName}</span>
      <div class="daily-icon">${iconSvg}</div>
      <div class="daily-pop-container">${popBadge}</div>
      <div class="daily-temp-bar-container">
        <span class="daily-temp-min">${minVal}°</span>
        <div class="temp-slider-bar">
          <div class="temp-slider-fill" style="left: ${leftOffsetPercent}%; width: ${widthPercent}%"></div>
        </div>
        <span class="daily-temp-max">${maxVal}°</span>
      </div>
    `;

    container.appendChild(row);
  });

  lucide.createIcons();
}

// Determine compass direction string from degrees
function getCompassDirection(deg) {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(deg / 22.5) % 16;
  return directions[index];
}

// Maps OpenWeatherMap codes to beautiful vector SVGs
function fetchCustomSVGIcon(iconCode) {
  // OWM weather codes list: https://openweathermap.org/weather-conditions
  switch (iconCode) {
    case '01d': return SVG_ICONS.clearDay;
    case '01n': return SVG_ICONS.clearNight;
    case '02d': return SVG_ICONS.cloudyDay;
    case '02n': return SVG_ICONS.cloudyNight;
    case '03d': case '03n': case '04d': case '04n': return SVG_ICONS.clouds;
    case '09d': case '09n': case '10d': case '10n': return SVG_ICONS.rain;
    case '11d': case '11n': return SVG_ICONS.thunderstorm;
    case '13d': case '13n': return SVG_ICONS.snow;
    case '50d': case '50n': return SVG_ICONS.mist;
    default: return SVG_ICONS.clouds;
  }
}

// Dynamically changes background class gradients based on weather code and day/night state
function updateDynamicBackground() {
  const body = document.body;
  const current = state.weatherData.current;
  const mainCond = current.weather.main.toLowerCase(); // e.g. "clear", "clouds", "rain", "drizzle", "thunderstorm", "snow", "mist"
  const icon = current.weather.icon;
  const isNight = icon.includes('n');

  // Strip existing weather-related classes
  body.className = body.className.replace(/\bweather-\S+/g, '');

  let bgClass = 'weather-clouds-day';

  if (mainCond === 'clear') {
    bgClass = isNight ? 'weather-clear-night' : 'weather-clear-day';
  } else if (mainCond === 'clouds') {
    bgClass = isNight ? 'weather-clouds-night' : 'weather-clouds-day';
  } else if (mainCond === 'rain' || mainCond === 'drizzle') {
    bgClass = 'weather-rain';
  } else if (mainCond === 'thunderstorm') {
    bgClass = 'weather-thunderstorm';
  } else if (mainCond === 'snow') {
    bgClass = 'weather-snow';
  } else if (['mist', 'smoke', 'haze', 'dust', 'fog', 'sand', 'ash', 'squall', 'tornado'].includes(mainCond)) {
    bgClass = 'weather-mist';
  }

  body.classList.add(bgClass);
}


// ==========================================================================
// Spinner Loaders & Modal Notifications
// ==========================================================================
function showLoading() {
  document.getElementById('loadingOverlay').classList.add('active');
}

function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('active');
}

function showError(title, message) {
  const container = document.getElementById('errorContainer');
  const desc = document.getElementById('errorMessage');
  const titleEl = container.querySelector('.error-title');

  titleEl.textContent = title;
  desc.textContent = message;
  container.classList.add('active');

  // Auto-hide error after 8 seconds
  setTimeout(() => {
    hideError();
  }, 8000);
}

function hideError() {
  document.getElementById('errorContainer').classList.remove('active');
}
