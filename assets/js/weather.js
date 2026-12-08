/* ==========================================================================
   weather.js
   SCHWEINFURT SMART STATION PRO V6
   Weather data by Open-Meteo
   ========================================================================== */

import {
    fetchJSON,
    getAPIErrorMessage
} from './api.js';

import {
    getSelectedCity
} from './city-search.js';

import {
    getSettings
} from './settings.js';


/* ==========================================================================
   1. CONFIGURATION
   ========================================================================== */

const CONFIG = {
    apiURL: 'https://api.open-meteo.com/v1/forecast',

    cacheTTL: 10 * 60 * 1000,

    timeout: 15000,

    refreshInterval: 15 * 60 * 1000,

    hourlyCount: 6,

    dailyCount: 7
};


/* ==========================================================================
   2. STATE
   ========================================================================== */

let weatherData = null;

let initialized = false;

let loading = false;

let requestSequence = 0;

let refreshTimer = null;

let cityHandler = null;

let settingsHandler = null;

let lastUpdate = null;

let currentStatus = 'idle';


/* ==========================================================================
   3. ELEMENT HELPERS
   ========================================================================== */

function getElement(id) {
    return document.getElementById(id);
}


function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}


function createElement(tag, className, text = '') {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== '') {
        element.textContent = text;
    }

    return element;
}


/* ==========================================================================
   4. WEATHER TRANSLATIONS
   ========================================================================== */

const WEATHER_CODES = {
    0: 'Klarer Himmel',
    1: 'Überwiegend klar',
    2: 'Teilweise bewölkt',
    3: 'Bedeckt',

    45: 'Neblig',
    48: 'Nebel mit Reifbildung',

    51: 'Leichter Nieselregen',
    53: 'Mäßiger Nieselregen',
    55: 'Starker Nieselregen',

    56: 'Gefrierender Nieselregen',
    57: 'Starker gefrierender Nieselregen',

    61: 'Leichter Regen',
    63: 'Mäßiger Regen',
    65: 'Starker Regen',

    66: 'Gefrierender Regen',
    67: 'Starker gefrierender Regen',

    71: 'Leichter Schneefall',
    73: 'Mäßiger Schneefall',
    75: 'Starker Schneefall',

    77: 'Schneegriesel',

    80: 'Regenschauer',
    81: 'Mäßige Regenschauer',
    82: 'Starke Regenschauer',

    85: 'Schneeschauer',
    86: 'Starke Schneeschauer',

    95: 'Gewitter',
    96: 'Gewitter mit leichtem Hagel',
    99: 'Gewitter mit starkem Hagel'
};


function getWeatherDescription(code) {
    return WEATHER_CODES[code] || 'Unbekannt';
}


function getWeatherIcon(code, isDay = true) {

    if (code === 0) {
        return isDay ? '☀️' : '🌙';
    }

    if (code === 1) {
        return isDay ? '🌤️' : '🌙';
    }

    if (code === 2) {
        return '⛅';
    }

    if (code === 3) {
        return '☁️';
    }

    if ([45, 48].includes(code)) {
        return '🌫️';
    }

    if (
        [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]
            .includes(code)
    ) {
        return '🌧️';
    }

    if ([71, 73, 75, 77, 85, 86].includes(code)) {
        return '❄️';
    }

    if ([95, 96, 99].includes(code)) {
        return '⛈️';
    }

    return '🌡️';
}


/* ==========================================================================
   5. UNIT CONVERSION
   ========================================================================== */

function convertTemperature(value) {

    if (!Number.isFinite(value)) {
        return null;
    }

    const settings = getSettings();

    if (settings.temperatureUnit === 'fahrenheit') {
        return (value * 9 / 5) + 32;
    }

    return value;
}


function formatTemperature(value) {

    const converted = convertTemperature(value);

    if (converted === null) {
        return '--';
    }

    const unit = getSettings().temperatureUnit === 'fahrenheit'
        ? '°F'
        : '°C';

    return `${Math.round(converted)}${unit}`;
}


function convertWindSpeed(value) {

    if (!Number.isFinite(value)) {
        return null;
    }

    const settings = getSettings();

    if (settings.windSpeedUnit === 'ms') {
        return value / 3.6;
    }

    return value;
}


function formatWindSpeed(value) {

    const converted = convertWindSpeed(value);

    if (converted === null) {
        return '--';
    }

    const unit = getSettings().windSpeedUnit === 'ms'
        ? 'm/s'
        : 'km/h';

    return `${converted.toFixed(1)} ${unit}`;
}


/* ==========================================================================
   6. DATE FORMATTING
   ========================================================================== */

function formatTime(value) {

    if (!value) {
        return '--:--';
    }

    const match = String(value).match(/T(\d{2}:\d{2})/);

    return match ? match[1] : '--:--';
}


function formatWeekday(value) {

    if (!value) {
        return '--';
    }

    const parts = value.split('-').map(Number);

    if (
        parts.length !== 3 ||
        parts.some(Number.isNaN)
    ) {
        return '--';
    }

    const date = new Date(
        parts[0],
        parts[1] - 1,
        parts[2]
    );

    return new Intl.DateTimeFormat('de-DE', {
        weekday: 'short'
    }).format(date);
}


function formatDate(value) {

    if (!value) {
        return '--';
    }

    const parts = value.split('-').map(Number);

    if (
        parts.length !== 3 ||
        parts.some(Number.isNaN)
    ) {
        return '--';
    }

    const date = new Date(
        parts[0],
        parts[1] - 1,
        parts[2]
    );

    return new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit'
    }).format(date);
}


/* ==========================================================================
   7. CITY AND API URL
   ========================================================================== */

function getWeatherLocation() {

    const city = getSelectedCity();

    if (
        city &&
        Number.isFinite(Number(city.latitude)) &&
        Number.isFinite(Number(city.longitude))
    ) {
        return {
            name: city.name || 'Unbekannte Stadt',

            latitude: Number(city.latitude),

            longitude: Number(city.longitude),

            timezone: city.timezone || 'auto'
        };
    }

    return {
        name: 'Schweinfurt',

        latitude: 50.0492,

        longitude: 10.2218,

        timezone: 'Europe/Berlin'
    };
}


function buildWeatherURL(location) {

    const params = new URLSearchParams({

        latitude: String(location.latitude),

        longitude: String(location.longitude),

        current: [
            'temperature_2m',
            'relative_humidity_2m',
            'apparent_temperature',
            'is_day',
            'precipitation',
            'weather_code',
            'surface_pressure',
            'wind_speed_10m',
            'wind_direction_10m'
        ].join(','),

        hourly: [
            'temperature_2m',
            'precipitation_probability',
            'weather_code'
        ].join(','),

        daily: [
            'weather_code',
            'temperature_2m_max',
            'temperature_2m_min',
            'sunrise',
            'sunset',
            'uv_index_max'
        ].join(','),

        timezone: location.timezone || 'auto',

        forecast_days: '7',

        temperature_unit: 'celsius',

        wind_speed_unit: 'kmh'

    });

    return `${CONFIG.apiURL}?${params.toString()}`;
}


/* ==========================================================================
   8. VALIDATE API DATA
   ========================================================================== */

function validateWeatherData(data) {

    if (!data || !data.current) {
        throw new Error(
            'Wetterdaten sind unvollständig.'
        );
    }

    if (
        !Number.isFinite(data.current.temperature_2m)
    ) {
        throw new Error(
            'Temperaturdaten sind nicht verfügbar.'
        );
    }

    if (
        !data.hourly ||
        !Array.isArray(data.hourly.time)
    ) {
        throw new Error(
            'Stundenvorhersage ist nicht verfügbar.'
        );
    }

    if (
        !data.daily ||
        !Array.isArray(data.daily.time)
    ) {
        throw new Error(
            'Tagesvorhersage ist nicht verfügbar.'
        );
    }

    return true;
}


/* ==========================================================================
   9. STATUS
   ========================================================================== */

function setWeatherStatus(message, status = 'info') {

    currentStatus = status;

    const element = getElement('wxStatus');

    if (!element) {
        return;
    }

    element.textContent = message;

    element.dataset.status = status;
}


/* ==========================================================================
   10. RENDER CURRENT WEATHER
   ========================================================================== */

function renderCurrentWeather(data) {

    const current = data.current;

    const temperature = current.temperature_2m;

    const code = current.weather_code;

    const isDay = current.is_day === 1;

    setText(
        'wxTemp',
        formatTemperature(temperature)
    );

    setText(
        'wxCond',
        getWeatherDescription(code)
    );

    /*
       HTML already contains the label "Gefühlt:".
       Therefore only the temperature is inserted here.
    */

    setText(
        'wxFeels',
        formatTemperature(current.apparent_temperature)
    );

    const dot = getElement('wxDot');

    if (dot) {

        dot.textContent = getWeatherIcon(code, isDay);

        dot.setAttribute(
            'aria-label',
            getWeatherDescription(code)
        );
    }

    const facts = getElement('wxFacts');

    if (facts) {

        facts.replaceChildren();

        const items = [

            [
                'Luftfeuchtigkeit',
                `${current.relative_humidity_2m ?? '--'} %`
            ],

            [
                'Wind',
                formatWindSpeed(current.wind_speed_10m)
            ],

            [
                'Niederschlag',
                `${current.precipitation ?? '--'} mm`
            ],

            [
                'Luftdruck',
                Number.isFinite(current.surface_pressure)
                    ? `${Math.round(current.surface_pressure)} hPa`
                    : '--'
            ],

            [
                'Windrichtung',
                Number.isFinite(current.wind_direction_10m)
                    ? `${current.wind_direction_10m}°`
                    : '--'
            ]

        ];

        items.forEach(([label, value]) => {

            const item = createElement(
                'div',
                'weather-fact'
            );

            item.append(

                createElement(
                    'span',
                    'weather-fact-label',
                    label
                ),

                createElement(
                    'strong',
                    'weather-fact-value',
                    value
                )

            );

            facts.appendChild(item);
        });
    }
}


/* ==========================================================================
   11. RENDER HOURLY FORECAST
   ========================================================================== */

function renderHourlyForecast(data) {

    const container = getElement('wxHours');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const hourly = data.hourly;

    const currentTime = data.current.time;

    /*
       Open-Meteo returns current.time and hourly.time
       in the same local timezone.

       We compare the time strings directly.
       No UTC conversion is necessary.
    */

    let startIndex = hourly.time.findIndex(
        time => time >= currentTime
    );

    if (startIndex < 0) {
        startIndex = 0;
    }

    const endIndex = Math.min(
        startIndex + CONFIG.hourlyCount,
        hourly.time.length
    );

    for (let i = startIndex; i < endIndex; i++) {

        const card = createElement(
            'div',
            'weather-hour'
        );

        const time = createElement(
            'div',
            'weather-hour-time',
            formatTime(hourly.time[i])
        );

        const code = hourly.weather_code?.[i] ?? 0;

        const icon = createElement(
            'div',
            'weather-hour-icon',
            getWeatherIcon(code, true)
        );

        const temperature = createElement(
            'div',
            'weather-hour-temp',
            formatTemperature(hourly.temperature_2m?.[i])
        );

        const rain = createElement(
            'div',
            'weather-hour-rain',
            `${hourly.precipitation_probability?.[i] ?? 0}%`
        );

        card.append(
            time,
            icon,
            temperature,
            rain
        );

        container.appendChild(card);
    }
}


/* ==========================================================================
   12. RENDER DAILY FORECAST
   ========================================================================== */

function renderDailyForecast(data) {

    const container = getElement('wxDays');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const daily = data.daily;

    const count = Math.min(
        CONFIG.dailyCount,
        daily.time.length
    );

    for (let i = 0; i < count; i++) {

        const card = createElement(
            'div',
            'weather-day'
        );

        const date = createElement(
            'div',
            'weather-day-date',
            i === 0
                ? 'Heute'
                : formatWeekday(daily.time[i])
        );

        const icon = createElement(
            'div',
            'weather-day-icon',
            getWeatherIcon(daily.weather_code?.[i] ?? 0)
        );

        const description = createElement(
            'div',
            'weather-day-condition',
            getWeatherDescription(daily.weather_code?.[i] ?? 0)
        );

        const temperatures = createElement(
            'div',
            'weather-day-temperatures'
        );

        const max = createElement(
            'strong',
            'weather-day-max',
            formatTemperature(daily.temperature_2m_max?.[i])
        );

        const min = createElement(
            'span',
            'weather-day-min',
            formatTemperature(daily.temperature_2m_min?.[i])
        );

        temperatures.append(
            max,
            min
        );

        card.append(
            date,
            icon,
            description,
            temperatures
        );

        container.appendChild(card);
    }
}


/* ==========================================================================
   13. SUNRISE, SUNSET AND UV
   ========================================================================== */

function renderSunTimes(data) {

    const daily = data.daily;

    if (
        !daily.time ||
        daily.time.length === 0
    ) {
        return;
    }

    setText(
        'wxSunrise',
        formatTime(daily.sunrise?.[0])
    );

    setText(
        'wxSunset',
        formatTime(daily.sunset?.[0])
    );

    const uv = daily.uv_index_max?.[0];

    setText(
        'wxUV',
        Number.isFinite(uv)
            ? uv.toFixed(1)
            : '--'
    );
}


/* ==========================================================================
   14. RENDER ALL WEATHER
   ========================================================================== */

function renderWeather(data) {

    renderCurrentWeather(data);

    renderHourlyForecast(data);

    renderDailyForecast(data);

    renderSunTimes(data);
}


/* ==========================================================================
   15. LOAD WEATHER
   ========================================================================== */

export async function loadWeather(options = {}) {

    const force = options.force === true;

    const sequence = ++requestSequence;

    const location = getWeatherLocation();

    loading = true;

    setWeatherStatus(
        `Wetterdaten für ${location.name} werden geladen ...`,
        'loading'
    );

    try {

        const url = buildWeatherURL(location);

        const response = await fetchJSON(url, {

            timeout: CONFIG.timeout,

            cacheKey:
                `weather_${location.latitude}_${location.longitude}`,

            cacheTTL: CONFIG.cacheTTL,

            force,

            allowStale: true

        });

        /*
           Ignore outdated requests.
           This prevents old city data from replacing
           the weather of a newly selected city.
        */

        if (sequence !== requestSequence) {
            return false;
        }

        validateWeatherData(response.data);

        weatherData = response.data;

        lastUpdate = Date.now();

        renderWeather(weatherData);

        setWeatherStatus(

            response.stale
                ? `Offline-Daten für ${location.name}`
                : `Aktualisiert · ${location.name}`,

            response.stale
                ? 'warning'
                : 'success'

        );

        return true;

    } catch (error) {

        if (sequence !== requestSequence) {
            return false;
        }

        console.error(
            '[Weather] Ladefehler:',
            error
        );

        setWeatherStatus(
            getAPIErrorMessage(error),
            'error'
        );

        return false;

    } finally {

        if (sequence === requestSequence) {
            loading = false;
        }
    }
}


/* ==========================================================================
   16. CITY CHANGE
   ========================================================================== */

function handleCitySelected() {

    loadWeather({
        force: true
    });
}


export function setWeatherLocation() {

    return loadWeather({
        force: true
    });
}


/* ==========================================================================
   17. SETTINGS CHANGE
   ========================================================================== */

function handleSettingsChanged(event) {

    const key = event?.detail?.key;

    const relevantSettings = [

        'temperatureUnit',

        'windSpeedUnit',

        'autoRefresh',

        'refreshInterval'

    ];

    if (
        !key ||
        relevantSettings.includes(key)
    ) {

        if (weatherData) {
            renderWeather(weatherData);
        }

        configureRefreshTimer();
    }
}


/* ==========================================================================
   18. AUTOMATIC REFRESH
   ========================================================================== */

function stopRefreshTimer() {

    if (refreshTimer !== null) {

        window.clearInterval(refreshTimer);

        refreshTimer = null;
    }
}


function configureRefreshTimer() {

    stopRefreshTimer();

    const settings = getSettings();

    if (settings.autoRefresh === false) {
        return;
    }

    const minutes = Number(
        settings.refreshInterval
    );

    const interval =
        Number.isFinite(minutes) && minutes > 0
            ? minutes * 60 * 1000
            : CONFIG.refreshInterval;

    refreshTimer = window.setInterval(() => {

        if (
            document.visibilityState === 'visible'
        ) {
            loadWeather();
        }

    }, interval);
}


/* ==========================================================================
   19. PUBLIC FUNCTIONS
   ========================================================================== */

export function getWeatherData() {
    return weatherData;
}


export function getWeatherStatus() {

    return {

        status: currentStatus,

        loading,

        lastUpdate,

        location: getWeatherLocation()

    };
}


export function refreshWeather() {

    return loadWeather({
        force: true
    });
}


/* ==========================================================================
   20. INITIALIZATION
   ========================================================================== */

export function initWeather() {

    if (initialized) {
        return true;
    }

    cityHandler = handleCitySelected;

    settingsHandler = handleSettingsChanged;

    /*
       Events are registered on document.
       This matches the application's event dispatch system.
    */

    document.addEventListener(
        'smartstation:cityselected',
        cityHandler
    );

    document.addEventListener(
        'smartstation:settingschanged',
        settingsHandler
    );

    initialized = true;

    configureRefreshTimer();

    loadWeather();

    console.info(
        '[Weather] Modul initialisiert.'
    );

    return true;
}


/* ==========================================================================
   21. CLEANUP
   ========================================================================== */

export function destroyWeather() {

    requestSequence++;

    stopRefreshTimer();

    if (cityHandler) {

        document.removeEventListener(
            'smartstation:cityselected',
            cityHandler
        );
    }

    if (settingsHandler) {

        document.removeEventListener(
            'smartstation:settingschanged',
            settingsHandler
        );
    }

    cityHandler = null;

    settingsHandler = null;

    initialized = false;

    loading = false;
}


/* ==========================================================================
   END OF weather.js
   SCHWEINFURT SMART STATION PRO V6
   ========================================================================== */