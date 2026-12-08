/* ==========================================================================
   city-search.js
   SCHWEINFURT SMART STATION PRO V6
   Weltweite Stadtsuche mit Open-Meteo Geocoding
   ========================================================================== */

import {
    fetchJSON,
    getAPIErrorMessage
} from './api.js';

/* --------------------------------------------------------------------------
   Konfiguration
   -------------------------------------------------------------------------- */

const CONFIG = {
    endpoint: 'https://geocoding-api.open-meteo.com/v1/search',

    language: 'de',

    count: 10,

    debounceDelay: 450,

    cacheTTL: 24 * 60 * 60 * 1000,

    timeout: 12000
};

/* --------------------------------------------------------------------------
   Standardstandort
   -------------------------------------------------------------------------- */

const DEFAULT_CITY = {
    id: 2834498,
    name: 'Schweinfurt',
    country: 'Deutschland',
    countryCode: 'DE',
    admin1: 'Bayern',
    latitude: 50.0492,
    longitude: 10.2218,
    timezone: 'Europe/Berlin'
};

/* --------------------------------------------------------------------------
   Interner Zustand
   -------------------------------------------------------------------------- */

let selectedCity = { ...DEFAULT_CITY };

let searchResults = [];

let searchTimer = null;

let searchSequence = 0;

let initialized = false;

let searchStatus = 'idle';

let searchInput = null;

let inputListener = null;

let keyListener = null;

/* --------------------------------------------------------------------------
   Hilfsfunktionen
   -------------------------------------------------------------------------- */

function normalizeText(value) {
    if (typeof value !== 'string') {
        return '';
    }

    return value.trim().replace(/\s+/g, ' ');
}

function getCityCountry(result) {
    return result.country || '';
}

function normalizeCity(result) {
    return {
        id: result.id || null,

        name: normalizeText(result.name),

        country: getCityCountry(result),

        countryCode: result.country_code || '',

        admin1: normalizeText(result.admin1 || ''),

        admin2: normalizeText(result.admin2 || ''),

        latitude: Number(result.latitude),

        longitude: Number(result.longitude),

        timezone: result.timezone || 'auto',

        population: Number(result.population) || 0
    };
}

function isValidCity(city) {
    return Boolean(
        city &&
        city.name &&
        Number.isFinite(city.latitude) &&
        Number.isFinite(city.longitude) &&
        city.latitude >= -90 &&
        city.latitude <= 90 &&
        city.longitude >= -180 &&
        city.longitude <= 180
    );
}

/* --------------------------------------------------------------------------
   Such-URL erstellen
   -------------------------------------------------------------------------- */

function buildSearchURL(query) {
    const params = new URLSearchParams({
        name: query,
        count: String(CONFIG.count),
        language: CONFIG.language,
        format: 'json'
    });

    return `${CONFIG.endpoint}?${params.toString()}`;
}

/* --------------------------------------------------------------------------
   Städte suchen
   -------------------------------------------------------------------------- */

export async function searchCities(query) {
    const searchTerm = normalizeText(query);

    if (searchTerm.length < 2) {
        searchResults = [];

        searchStatus = 'idle';

        renderCityResults();

        return [];
    }

    const currentSequence = ++searchSequence;

    searchStatus = 'loading';

    setCitySearchStatus(
        'Suche Städte ...',
        'loading'
    );

    try {
        const result = await fetchJSON(
            buildSearchURL(searchTerm),
            {
                timeout: CONFIG.timeout,

                cacheKey: `city_search_${searchTerm.toLowerCase()}`,

                cacheTTL: CONFIG.cacheTTL,

                allowStale: true
            }
        );

        // Ältere Suchanfragen dürfen neuere Ergebnisse nicht überschreiben.
        if (currentSequence !== searchSequence) {
            return searchResults;
        }

        const response = result.data;

        if (!response || !Array.isArray(response.results)) {
            searchResults = [];

            searchStatus = 'empty';

            setCitySearchStatus(
                'Keine Städte gefunden.',
                'warning'
            );

            renderCityResults();

            return [];
        }

        searchResults = response.results
            .map(normalizeCity)
            .filter(isValidCity);

        searchStatus = searchResults.length
            ? 'success'
            : 'empty';

        if (searchResults.length > 0) {
            setCitySearchStatus(
                `${searchResults.length} Städte gefunden`,
                'success'
            );
        } else {
            setCitySearchStatus(
                'Keine passenden Städte gefunden.',
                'warning'
            );
        }

        renderCityResults();

        return searchResults;

    } catch (error) {
        if (currentSequence !== searchSequence) {
            return searchResults;
        }

        console.error('[City Search] Fehler:', error);

        searchStatus = 'error';

        setCitySearchStatus(
            getAPIErrorMessage(error),
            'error'
        );

        searchResults = [];

        renderCityResults();

        return [];
    }
}

/* --------------------------------------------------------------------------
   Suchstatus anzeigen
   -------------------------------------------------------------------------- */

function setCitySearchStatus(message, type = 'info') {
    const element = document.getElementById('citySearchStatus');

    if (!element) {
        return;
    }

    element.textContent = message;

    element.className = `city-search-status ${type}`;
}

/* --------------------------------------------------------------------------
   Ergebnisbeschreibung
   -------------------------------------------------------------------------- */

function getCityDescription(city) {
    return [
        city.admin1,
        city.country
    ]
        .filter(Boolean)
        .join(' · ');
}

/* --------------------------------------------------------------------------
   Ergebnisliste anzeigen
   -------------------------------------------------------------------------- */

export function renderCityResults() {
    const container = document.getElementById('citySearchResults');

    if (!container) {
        return false;
    }

    container.replaceChildren();

    searchResults.forEach((city, index) => {
        const button = document.createElement('button');

        button.type = 'button';

        button.className = 'city-result';

        button.dataset.focus = 'true';

        button.dataset.cityIndex = String(index);

        const name = document.createElement('span');

        name.className = 'city-result-name';

        name.textContent = city.name;

        const description = document.createElement('span');

        description.className = 'city-result-description';

        description.textContent = getCityDescription(city);

        button.append(name, description);

        button.addEventListener('click', () => {
            selectCity(index);
        });

        container.appendChild(button);
    });

    return true;
}

/* --------------------------------------------------------------------------
   Stadt auswählen
   -------------------------------------------------------------------------- */

export function selectCity(cityOrIndex) {
    let city;

    if (typeof cityOrIndex === 'number') {
        city = searchResults[cityOrIndex];
    } else {
        city = cityOrIndex;
    }

    if (!isValidCity(city)) {
        console.warn('[City Search] Ungültige Stadt.');

        return false;
    }

    selectedCity = {
        ...city
    };

    // Alte Suchergebnisse ungültig machen.
    searchSequence++;

    searchResults = [];

    searchStatus = 'selected';

    if (searchTimer !== null) {
        clearTimeout(searchTimer);

        searchTimer = null;
    }

    if (searchInput) {
        searchInput.value = '';
    }

    renderCityResults();

    setCitySearchStatus(
        `Standort ausgewählt: ${selectedCity.name}`,
        'success'
    );

    // Ereignis für weather.js und app.js
    window.dispatchEvent(
        new CustomEvent('smartstation:cityselected', {
            detail: {
                city: { ...selectedCity }
            }
        })
    );

    console.info(
        '[City Search] Neuer Standort:',
        selectedCity.name,
        selectedCity.latitude,
        selectedCity.longitude
    );

    return true;
}

/* --------------------------------------------------------------------------
   Ausgewählte Stadt abrufen
   -------------------------------------------------------------------------- */

export function getSelectedCity() {
    return {
        ...selectedCity
    };
}

/* --------------------------------------------------------------------------
   Standort programmatisch setzen
   -------------------------------------------------------------------------- */

export function setSelectedCity(city) {
    if (!isValidCity(city)) {
        return false;
    }

    selectedCity = {
        ...DEFAULT_CITY,
        ...city
    };

    window.dispatchEvent(
        new CustomEvent('smartstation:cityselected', {
            detail: {
                city: { ...selectedCity }
            }
        })
    );

    return true;
}

/* --------------------------------------------------------------------------
   Standardstandort wiederherstellen
   -------------------------------------------------------------------------- */

export function resetSelectedCity() {
    selectedCity = {
        ...DEFAULT_CITY
    };

    searchResults = [];

    searchSequence++;

    if (searchInput) {
        searchInput.value = '';
    }

    renderCityResults();

    setCitySearchStatus(
        'Standardstandort Schweinfurt ausgewählt.',
        'success'
    );

    window.dispatchEvent(
        new CustomEvent('smartstation:cityselected', {
            detail: {
                city: { ...selectedCity }
            }
        })
    );

    return true;
}

/* --------------------------------------------------------------------------
   Eingabe überwachen
   -------------------------------------------------------------------------- */

function handleSearchInput(event) {
    const query = normalizeText(event.target.value);

    if (searchTimer !== null) {
        clearTimeout(searchTimer);
    }

    // Frühere Suchanfragen sofort ungültig machen.
    searchSequence++;

    if (query.length < 2) {
        searchResults = [];

        searchStatus = 'idle';

        renderCityResults();

        setCitySearchStatus(
            'Mindestens 2 Zeichen eingeben.',
            'info'
        );

        return;
    }

    setCitySearchStatus(
        'Suche wird vorbereitet ...',
        'loading'
    );

    searchTimer = window.setTimeout(() => {
        searchCities(query);
    }, CONFIG.debounceDelay);
}

/* --------------------------------------------------------------------------
   Tastatur und Fire-TV-Fernbedienung
   -------------------------------------------------------------------------- */

function handleSearchKeydown(event) {
    if (event.key === 'Enter' || event.keyCode === 13) {
        const firstResult = searchResults[0];

        if (firstResult) {
            event.preventDefault();

            selectCity(0);
        }
    }

    if (event.key === 'Escape') {
        searchResults = [];

        searchSequence++;

        renderCityResults();

        setCitySearchStatus(
            'Suche geschlossen.',
            'info'
        );
    }
}

/* --------------------------------------------------------------------------
   Initialisierung
   -------------------------------------------------------------------------- */

export function initCitySearch() {
    if (initialized) {
        return true;
    }

    searchInput = document.getElementById('citySearchInput');

    const results = document.getElementById('citySearchResults');

    const status = document.getElementById('citySearchStatus');

    if (!searchInput || !results || !status) {
        console.error(
            '[City Search] Erforderliche HTML-Elemente fehlen.'
        );

        return false;
    }

    inputListener = handleSearchInput;

    keyListener = handleSearchKeydown;

    searchInput.addEventListener(
        'input',
        inputListener
    );

    searchInput.addEventListener(
        'keydown',
        keyListener
    );

    initialized = true;

    setCitySearchStatus(
        `Aktueller Standort: ${selectedCity.name}`,
        'info'
    );

    renderCityResults();

    console.info('[City Search] Modul initialisiert.');

    return true;
}

/* --------------------------------------------------------------------------
   Statusinformationen
   -------------------------------------------------------------------------- */

export function getCitySearchStatus() {
    return {
        status: searchStatus,

        selectedCity: getSelectedCity(),

        resultsCount: searchResults.length
    };
}

/* --------------------------------------------------------------------------
   Modul beenden
   -------------------------------------------------------------------------- */

export function destroyCitySearch() {
    if (searchTimer !== null) {
        clearTimeout(searchTimer);

        searchTimer = null;
    }

    if (searchInput && inputListener) {
        searchInput.removeEventListener(
            'input',
            inputListener
        );
    }

    if (searchInput && keyListener) {
        searchInput.removeEventListener(
            'keydown',
            keyListener
        );
    }

    searchInput = null;

    inputListener = null;

    keyListener = null;

    searchResults = [];

    searchSequence++;

    initialized = false;
}