/* ==========================================================================
   fuel.js
   SCHWEINFURT SMART STATION PRO V6
   Kraftstoffpreise und Tankstellen
   ========================================================================== */

import {
    fetchJSON,
    getAPIErrorMessage
} from './api.js';

/* --------------------------------------------------------------------------
   Konfiguration
   -------------------------------------------------------------------------- */

const CONFIG = {
    endpoint: 'https://creativecommons.tankerkoenig.de/json/list.php',

    // Schweinfurt
    latitude: 50.0492,
    longitude: 10.2218,

    radius: 10,
    fuelType: 'all',
    sort: 'price',

    refreshInterval: 10 * 60 * 1000,
    cacheTTL: 5 * 60 * 1000,
    timeout: 15000,

    // Hier später den persönlichen Tankerkönig-API-Schlüssel eintragen.
    apiKey: ''
};

/* --------------------------------------------------------------------------
   Interner Zustand
   -------------------------------------------------------------------------- */

let fuelStations = [];
let fuelTimer = null;
let loading = false;
let initialized = false;
let lastUpdated = null;

/* --------------------------------------------------------------------------
   Formatierung
   -------------------------------------------------------------------------- */

function formatPrice(value) {
    if (!Number.isFinite(value)) {
        return '--';
    }

    return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 3,
        maximumFractionDigits: 3
    }).format(value);
}

function formatDistance(distance) {
    if (!Number.isFinite(distance)) {
        return '--';
    }

    return `${distance.toFixed(1).replace('.', ',')} km`;
}

function formatTime(date) {
    if (!(date instanceof Date)) {
        return '--:--';
    }

    return new Intl.DateTimeFormat('de-DE', {
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

/* --------------------------------------------------------------------------
   API URL erstellen
   -------------------------------------------------------------------------- */

function buildFuelURL() {
    const params = new URLSearchParams({
        lat: String(CONFIG.latitude),
        lng: String(CONFIG.longitude),
        rad: String(CONFIG.radius),
        sort: CONFIG.sort,
        type: CONFIG.fuelType,
        apikey: CONFIG.apiKey
    });

    return `${CONFIG.endpoint}?${params.toString()}`;
}

/* --------------------------------------------------------------------------
   Tankstellen-Daten normalisieren
   -------------------------------------------------------------------------- */

function normalizeStation(station) {
    if (!station || typeof station !== 'object') {
        return null;
    }

    const diesel = Number.isFinite(station.diesel)
        ? station.diesel
        : null;

    const e5 = Number.isFinite(station.e5)
        ? station.e5
        : null;

    const e10 = Number.isFinite(station.e10)
        ? station.e10
        : null;

    return {
        id: String(station.id || ''),
        name: String(station.name || 'Tankstelle'),
        brand: String(station.brand || 'Unbekannt'),
        street: String(station.street || ''),
        houseNumber: String(station.houseNumber || ''),
        place: String(station.place || ''),
        postcode: String(station.postcode || ''),

        latitude: Number(station.lat),
        longitude: Number(station.lng),

        distance: Number.isFinite(station.dist)
            ? station.dist
            : null,

        diesel,
        e5,
        e10,

        isOpen: station.isOpen === true,

        prices: {
            diesel,
            e5,
            e10
        }
    };
}

/* --------------------------------------------------------------------------
   Tankstellen laden
   -------------------------------------------------------------------------- */

export async function loadFuel() {
    if (loading) {
        return fuelStations;
    }

    if (!CONFIG.apiKey.trim()) {
        fuelStations = [];

        renderFuelStations();

        setFuelStatus(
            'API-Schlüssel erforderlich. Tankerkönig API konfigurieren.',
            'warning'
        );

        return [];
    }

    loading = true;

    setFuelStatus('Suche Tankstellen und Preise ...', 'loading');

    try {
        const result = await fetchJSON(buildFuelURL(), {
            timeout: CONFIG.timeout,
            cacheKey: 'fuel_schweinfurt_v1',
            cacheTTL: CONFIG.cacheTTL,
            allowStale: true
        });

        const response = result.data;

        if (
            !response ||
            response.ok !== true ||
            !Array.isArray(response.stations)
        ) {
            throw new Error(
                response?.message ||
                'Ungültige Antwort vom Tankerkönig-Dienst.'
            );
        }

        fuelStations = response.stations
            .map(normalizeStation)
            .filter(Boolean)
            .filter(station => station.id);

        sortStations();

        lastUpdated = new Date();

        renderFuelStations();

        const suffix = result.stale
            ? ' · Zwischengespeicherte Daten'
            : '';

        setFuelStatus(
            `${fuelStations.length} Tankstellen gefunden · ${formatTime(lastUpdated)}${suffix}`,
            result.stale ? 'warning' : 'success'
        );

        return fuelStations;

    } catch (error) {
        console.error('[Fuel] Fehler beim Laden:', error);

        setFuelStatus(
            getAPIErrorMessage(error),
            'error'
        );

        renderFuelStations();

        return fuelStations;

    } finally {
        loading = false;
    }
}

/* --------------------------------------------------------------------------
   Tankstellen sortieren
   -------------------------------------------------------------------------- */

function sortStations() {
    fuelStations.sort((a, b) => {
        const priceA = getComparablePrice(a);
        const priceB = getComparablePrice(b);

        if (priceA === null && priceB === null) return 0;
        if (priceA === null) return 1;
        if (priceB === null) return -1;

        return priceA - priceB;
    });
}

function getComparablePrice(station) {
    const values = [
        station.diesel,
        station.e5,
        station.e10
    ].filter(value => Number.isFinite(value) && value > 0);

    return values.length ? Math.min(...values) : null;
}

/* --------------------------------------------------------------------------
   Status anzeigen
   -------------------------------------------------------------------------- */

function setFuelStatus(message, type = 'info') {
    const status = document.getElementById('fuelStatus');

    if (!status) return;

    status.textContent = message;
    status.className = `fuel-status ${type}`;
}

/* --------------------------------------------------------------------------
   Preisfeld erstellen
   -------------------------------------------------------------------------- */

function createPriceElement(label, value) {
    const wrapper = document.createElement('div');

    wrapper.className = 'fuel-price';

    const title = document.createElement('span');
    title.className = 'fuel-price-label';
    title.textContent = label;

    const price = document.createElement('strong');
    price.className = 'fuel-price-value';

    price.textContent =
        Number.isFinite(value) && value > 0
            ? formatPrice(value)
            : '--';

    wrapper.append(title, price);

    return wrapper;
}

/* --------------------------------------------------------------------------
   Tankstellenkarte erstellen
   -------------------------------------------------------------------------- */

function createFuelCard(station, index) {
    const card = document.createElement('article');

    card.className = 'fuel-card';

    if (index === 0) {
        card.classList.add('cheapest');
    }

    const header = document.createElement('div');
    header.className = 'fuel-card-header';

    const information = document.createElement('div');
    information.className = 'fuel-station-information';

    const name = document.createElement('h3');
    name.textContent = station.brand !== 'Unbekannt'
        ? station.brand
        : station.name;

    const address = document.createElement('p');

    address.textContent = [
        station.street,
        station.houseNumber,
        station.postcode,
        station.place
    ].filter(Boolean).join(' ');

    information.append(name, address);

    const distance = document.createElement('span');
    distance.className = 'fuel-distance';
    distance.textContent = formatDistance(station.distance);

    header.append(information, distance);

    const prices = document.createElement('div');
    prices.className = 'fuel-prices';

    prices.append(
        createPriceElement('Diesel', station.diesel),
        createPriceElement('Super E5', station.e5),
        createPriceElement('Super E10', station.e10)
    );

    const footer = document.createElement('div');
    footer.className = 'fuel-card-footer';

    const openStatus = document.createElement('span');

    openStatus.className = station.isOpen
        ? 'station-open'
        : 'station-closed';

    openStatus.textContent = station.isOpen
        ? 'Geöffnet'
        : 'Geschlossen';

    const ranking = document.createElement('span');

    ranking.textContent = index === 0
        ? 'Günstigste gefundene Tankstelle'
        : '';

    footer.append(openStatus, ranking);

    card.append(header, prices, footer);

    return card;
}

/* --------------------------------------------------------------------------
   Tankstellen anzeigen
   -------------------------------------------------------------------------- */

export function renderFuelStations() {
    const container = document.getElementById('fuelGrid');

    if (!container) {
        console.warn('[Fuel] fuelGrid nicht gefunden.');
        return false;
    }

    container.replaceChildren();

    if (fuelStations.length === 0) {
        const empty = document.createElement('div');

        empty.className = 'fuel-empty';
        empty.textContent =
            'Keine Tankstellendaten verfügbar.';

        container.appendChild(empty);

        return false;
    }

    fuelStations.forEach((station, index) => {
        container.appendChild(
            createFuelCard(station, index)
        );
    });

    return true;
}

/* --------------------------------------------------------------------------
   Öffentliche Datenfunktionen
   -------------------------------------------------------------------------- */

export function getFuelStations() {
    return [...fuelStations];
}

export function getCheapestFuel(type = 'diesel') {
    const validTypes = ['diesel', 'e5', 'e10'];

    if (!validTypes.includes(type)) {
        return null;
    }

    const available = fuelStations
        .filter(station =>
            Number.isFinite(station[type]) &&
            station[type] > 0
        )
        .sort((a, b) => a[type] - b[type]);

    return available.length ? available[0] : null;
}

export function getFuelConfig() {
    return {
        latitude: CONFIG.latitude,
        longitude: CONFIG.longitude,
        radius: CONFIG.radius,
        fuelType: CONFIG.fuelType,
        lastUpdated
    };
}

/* --------------------------------------------------------------------------
   Suchradius ändern
   -------------------------------------------------------------------------- */

export function setFuelRadius(radius) {
    const value = Number(radius);

    if (!Number.isFinite(value)) {
        return false;
    }

    if (value < 1 || value > 25) {
        return false;
    }

    CONFIG.radius = value;

    loadFuel();

    return true;
}

/* --------------------------------------------------------------------------
   Standort ändern
   -------------------------------------------------------------------------- */

export function setFuelLocation(latitude, longitude) {
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
    ) {
        return false;
    }

    CONFIG.latitude = lat;
    CONFIG.longitude = lng;

    loadFuel();

    return true;
}

/* --------------------------------------------------------------------------
   Automatische Aktualisierung
   -------------------------------------------------------------------------- */

function startFuelRefresh() {
    stopFuelRefresh();

    fuelTimer = window.setInterval(() => {
        if (document.hidden) return;

        loadFuel();
    }, CONFIG.refreshInterval);
}

function stopFuelRefresh() {
    if (fuelTimer !== null) {
        window.clearInterval(fuelTimer);
        fuelTimer = null;
    }
}

/* --------------------------------------------------------------------------
   Sichtbarkeit
   -------------------------------------------------------------------------- */

function handleVisibilityChange() {
    if (document.hidden) {
        stopFuelRefresh();
    } else if (initialized) {
        loadFuel();
        startFuelRefresh();
    }
}

/* --------------------------------------------------------------------------
   Initialisierung
   -------------------------------------------------------------------------- */

export function initFuel() {
    if (initialized) {
        return true;
    }

    const container = document.getElementById('fuelGrid');
    const status = document.getElementById('fuelStatus');

    if (!container || !status) {
        console.error('[Fuel] HTML-Elemente fehlen.');
        return false;
    }

    initialized = true;

    loadFuel();

    startFuelRefresh();

    document.addEventListener(
        'visibilitychange',
        handleVisibilityChange
    );

    console.info('[Fuel] Modul initialisiert.');

    return true;
}

/* --------------------------------------------------------------------------
   Aktualisierung manuell
   -------------------------------------------------------------------------- */

export async function refreshFuel() {
    return loadFuel();
}

/* --------------------------------------------------------------------------
   Modul beenden
   -------------------------------------------------------------------------- */

export function destroyFuel() {
    stopFuelRefresh();

    document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
    );

    initialized = false;
}