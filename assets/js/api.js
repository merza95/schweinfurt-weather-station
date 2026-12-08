/* ==========================================================================
   api.js
   SCHWEINFURT SMART STATION PRO V6
   Central API Manager - Improved Version
   ========================================================================== */

const DEFAULT_TIMEOUT = 15000;

const DEFAULT_CACHE_TTL = 5 * 60 * 1000;

const CACHE_PREFIX = 'SSSP_V6_CACHE_';

const CACHE_VERSION = 2;


/* ==========================================================================
   1. STORAGE SUPPORT
   ========================================================================== */

function storageAvailable() {
    try {
        const testKey = '__sssp_storage_test__';

        localStorage.setItem(testKey, '1');

        localStorage.removeItem(testKey);

        return true;

    } catch (error) {
        return false;
    }
}


/* ==========================================================================
   2. CACHE FUNCTIONS
   ========================================================================== */

function getCacheKey(key) {
    return CACHE_PREFIX + String(key);
}


function readCache(key) {
    if (!storageAvailable()) {
        return null;
    }

    try {
        const raw = localStorage.getItem(getCacheKey(key));

        if (!raw) {
            return null;
        }

        const cached = JSON.parse(raw);

        if (
            !cached ||
            cached.version !== CACHE_VERSION ||
            !Object.prototype.hasOwnProperty.call(cached, 'data') ||
            !Number.isFinite(cached.fetchedAt)
        ) {
            return null;
        }

        return cached;

    } catch (error) {
        console.warn(
            '[API] Cache konnte nicht gelesen werden:',
            error
        );

        return null;
    }
}


function writeCache(key, data) {
    if (!storageAvailable()) {
        return false;
    }

    try {
        const cached = {
            version: CACHE_VERSION,
            data,
            fetchedAt: Date.now()
        };

        localStorage.setItem(
            getCacheKey(key),
            JSON.stringify(cached)
        );

        return true;

    } catch (error) {
        console.warn(
            '[API] Cache konnte nicht gespeichert werden:',
            error
        );

        return false;
    }
}


export function getCachedData(key) {
    const cached = readCache(key);

    if (!cached) {
        return null;
    }

    return {
        data: cached.data,
        fetchedAt: cached.fetchedAt,
        age: Math.max(0, Date.now() - cached.fetchedAt)
    };
}


export function clearCache(key = null) {
    if (!storageAvailable()) {
        return false;
    }

    try {
        if (key !== null) {
            localStorage.removeItem(getCacheKey(key));

            return true;
        }

        const keys = [];

        for (let i = 0; i < localStorage.length; i++) {
            const storageKey = localStorage.key(i);

            if (
                storageKey &&
                storageKey.startsWith(CACHE_PREFIX)
            ) {
                keys.push(storageKey);
            }
        }

        keys.forEach(storageKey => {
            localStorage.removeItem(storageKey);
        });

        return true;

    } catch (error) {
        console.error(
            '[API] Cache konnte nicht gelöscht werden:',
            error
        );

        return false;
    }
}


/* ==========================================================================
   3. URL VALIDATION
   ========================================================================== */

function validateURL(url) {
    try {
        const parsed = new URL(url);

        if (parsed.protocol === 'https:') {
            return true;
        }

        if (
            parsed.protocol === 'http:' &&
            (
                parsed.hostname === 'localhost' ||
                parsed.hostname === '127.0.0.1'
            )
        ) {
            return true;
        }

        return false;

    } catch (error) {
        return false;
    }
}


/* ==========================================================================
   4. NETWORK STATUS
   ========================================================================== */

export function isOnline() {
    return typeof navigator === 'undefined' ||
        navigator.onLine !== false;
}


export function getConnectionStatus() {
    if (!isOnline()) {
        return {
            online: false,
            label: 'Keine Internetverbindung'
        };
    }

    return {
        online: true,
        label: 'Internetverbindung verfügbar'
    };
}


/* ==========================================================================
   5. TIMEOUT VALIDATION
   ========================================================================== */

function normalizeTimeout(timeout) {
    const value = Number(timeout);

    if (!Number.isFinite(value) || value <= 0) {
        return DEFAULT_TIMEOUT;
    }

    return Math.min(value, 120000);
}


/* ==========================================================================
   6. REQUEST WITH TIMEOUT
   ========================================================================== */

async function requestWithTimeout(
    url,
    {
        timeout = DEFAULT_TIMEOUT,
        headers = {}
    } = {}
) {
    if (!validateURL(url)) {
        throw new Error(
            'Ungültige oder nicht sichere URL.'
        );
    }

    if (!isOnline()) {
        throw new Error(
            'Keine Internetverbindung verfügbar.'
        );
    }

    const safeTimeout = normalizeTimeout(timeout);

    const controller =
        typeof AbortController !== 'undefined'
            ? new AbortController()
            : null;

    let timeoutId = null;

    const requestOptions = {
        method: 'GET',

        headers: {
            Accept: 'application/json',
            ...headers
        },

        cache: 'no-store'
    };

    if (controller) {
        requestOptions.signal = controller.signal;
    }

    const timeoutPromise = new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => {
            if (controller) {
                controller.abort();
            }

            reject(
                new Error(
                    'Zeitüberschreitung bei der Datenabfrage.'
                )
            );

        }, safeTimeout);
    });

    try {
        const requestPromise = fetch(
            url,
            requestOptions
        );

        const response = await Promise.race([
            requestPromise,
            timeoutPromise
        ]);

        if (!response.ok) {
            throw new Error(
                `HTTP-Fehler ${response.status}: ${response.statusText}`
            );
        }

        return response;

    } catch (error) {
        if (
            error?.name === 'AbortError'
        ) {
            throw new Error(
                'Datenabfrage wurde abgebrochen.'
            );
        }

        throw error;

    } finally {
        if (timeoutId !== null) {
            clearTimeout(timeoutId);
        }
    }
}


/* ==========================================================================
   7. JSON REQUEST
   ========================================================================== */

export async function fetchJSON(url, options = {}) {
    const {
        timeout = DEFAULT_TIMEOUT,
        cacheKey = null,
        cacheTTL = DEFAULT_CACHE_TTL,
        allowStale = true,
        force = false,
        headers = {}
    } = options;

    let cached = null;

    const safeCacheTTL =
        Number.isFinite(Number(cacheTTL)) &&
        Number(cacheTTL) >= 0
            ? Number(cacheTTL)
            : DEFAULT_CACHE_TTL;

    if (cacheKey !== null) {
        cached = readCache(cacheKey);

        const cacheAge = cached
            ? Date.now() - cached.fetchedAt
            : Infinity;

        if (
            cached &&
            cacheAge >= 0 &&
            cacheAge < safeCacheTTL &&
            force !== true
        ) {
            return {
                data: cached.data,
                source: 'cache',
                fetchedAt: cached.fetchedAt,
                stale: false
            };
        }
    }

    try {
        const response = await requestWithTimeout(
            url,
            {
                timeout,
                headers
            }
        );

        let data;

        try {
            data = await response.json();

        } catch (error) {
            throw new Error(
                'Die Serverantwort enthält kein gültiges JSON.'
            );
        }

        if (
            data === null ||
            typeof data !== 'object'
        ) {
            throw new Error(
                'Die Serverantwort enthält ungültige Daten.'
            );
        }

        if (cacheKey !== null) {
            writeCache(cacheKey, data);
        }

        return {
            data,
            source: 'network',
            fetchedAt: Date.now(),
            stale: false
        };

    } catch (error) {
        if (cached && allowStale) {
            console.warn(
                '[API] Netzwerkfehler. Cache-Daten werden verwendet:',
                error
            );

            return {
                data: cached.data,
                source: 'cache',
                fetchedAt: cached.fetchedAt,
                stale: true
            };
        }

        throw error;
    }
}


/* ==========================================================================
   8. TEXT REQUEST
   ========================================================================== */

export async function fetchText(url, options = {}) {
    const {
        timeout = DEFAULT_TIMEOUT,
        headers = {}
    } = options;

    const response = await requestWithTimeout(
        url,
        {
            timeout,

            headers: {
                Accept: 'text/plain, application/xml, text/xml, */*',
                ...headers
            }
        }
    );

    return await response.text();
}


/* ==========================================================================
   9. ERROR MESSAGES
   ========================================================================== */

export function getAPIErrorMessage(error) {
    if (!isOnline()) {
        return 'Keine Internetverbindung. Bitte Verbindung prüfen.';
    }

    if (!error) {
        return 'Unbekannter Fehler bei der Datenabfrage.';
    }

    const message = String(
        error.message || error
    );

    if (
        message.includes('Zeitüberschreitung') ||
        message.toLowerCase().includes('timeout')
    ) {
        return 'Der Server antwortet nicht rechtzeitig.';
    }

    if (
        message.includes('Failed to fetch') ||
        message.includes('NetworkError') ||
        message.includes('Load failed') ||
        message.includes('fetch')
    ) {
        return 'Verbindung zum Datenserver fehlgeschlagen.';
    }

    if (message.includes('HTTP-Fehler')) {
        return 'Der Datenserver hat einen Fehler zurückgegeben.';
    }

    return message;
}


/* ==========================================================================
   10. CACHE INFORMATION
   ========================================================================== */

export function getCacheInfo() {
    if (!storageAvailable()) {
        return {
            available: false,
            entries: 0
        };
    }

    let entries = 0;

    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);

        if (
            key &&
            key.startsWith(CACHE_PREFIX)
        ) {
            entries++;
        }
    }

    return {
        available: true,
        entries
    };
}


/* ==========================================================================
   11. MODULE INFORMATION
   ========================================================================== */

export function getAPIConfig() {
    return {
        timeout: DEFAULT_TIMEOUT,
        cacheTTL: DEFAULT_CACHE_TTL,
        cachePrefix: CACHE_PREFIX,
        cacheVersion: CACHE_VERSION
    };
}