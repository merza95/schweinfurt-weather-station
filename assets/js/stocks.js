/* ==========================================================================
   stocks.js
   SCHWEINFURT SMART STATION PRO V6
   Real Market Data - Yahoo Finance Chart API
   ========================================================================== */

import {
    fetchJSON,
    getAPIErrorMessage
} from './api.js';


/* ==========================================================================
   1. CONFIGURATION
   ========================================================================== */

const CONFIG = {

    apiURL: 'https://query1.finance.yahoo.com/v8/finance/chart/',

    refreshInterval: 5 * 60 * 1000,

    cacheTTL: 5 * 60 * 1000,

    timeout: 15000,

    markets: [

        {
            symbol: '^GDAXI',
            name: 'DAX',
            category: 'Deutschland',
            currency: 'EUR'
        },

        {
            symbol: '^DJI',
            name: 'Dow Jones',
            category: 'USA',
            currency: 'USD'
        },

        {
            symbol: '^GSPC',
            name: 'S&P 500',
            category: 'USA',
            currency: 'USD'
        },

        {
            symbol: '^IXIC',
            name: 'NASDAQ',
            category: 'USA',
            currency: 'USD'
        },

        {
            symbol: 'GC=F',
            name: 'Gold',
            category: 'Rohstoffe',
            currency: 'USD'
        },

        {
            symbol: 'EURUSD=X',
            name: 'EUR / USD',
            category: 'Devisen',
            currency: 'USD'
        }

    ]

};


/* ==========================================================================
   2. STATE
   ========================================================================== */

let stocksData = [];

let initialized = false;

let loading = false;

let refreshTimer = null;

let visibilityHandler = null;

let lastUpdate = null;

let currentStatus = 'idle';


/* ==========================================================================
   3. ELEMENT HELPERS
   ========================================================================== */

function getElement(id) {

    return document.getElementById(id);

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
   4. NUMBER FORMATTING
   ========================================================================== */

function formatPrice(value, currency) {

    if (!Number.isFinite(value)) {
        return '--';
    }

    try {

        return new Intl.NumberFormat('de-DE', {

            style: 'currency',

            currency,

            minimumFractionDigits: 2,

            maximumFractionDigits: 2

        }).format(value);

    } catch (error) {

        return `${value.toFixed(2)} ${currency}`;

    }

}


function formatChange(value) {

    if (!Number.isFinite(value)) {
        return '--';
    }

    const sign = value > 0 ? '+' : '';

    return `${sign}${value.toFixed(2)} %`;

}


/* ==========================================================================
   5. STATUS
   ========================================================================== */

function setStatus(message, status = 'info') {

    currentStatus = status;

    const element = getElement('stocksStatus');

    if (!element) {
        return;
    }

    element.textContent = message;

    element.dataset.status = status;

}


/* ==========================================================================
   6. BUILD API URL
   ========================================================================== */

function buildMarketURL(symbol) {

    const encodedSymbol = encodeURIComponent(symbol);

    const params = new URLSearchParams({

        range: '1d',

        interval: '5m',

        includePrePost: 'false',

        events: 'div,splits'

    });

    return (
        CONFIG.apiURL +
        encodedSymbol +
        '?' +
        params.toString()
    );

}


/* ==========================================================================
   7. EXTRACT MARKET DATA
   ========================================================================== */

function extractMarketData(symbol, response) {

    const result = response?.chart?.result?.[0];

    if (!result) {

        const message = response?.chart?.error?.description;

        throw new Error(
            message || 'Keine Marktdaten verfügbar.'
        );

    }

    const meta = result.meta || {};

    const quote = result.indicators?.quote?.[0];

    const closes = quote?.close || [];

    const validCloses = closes.filter(value =>
        Number.isFinite(value)
    );

    const currentPrice = Number.isFinite(meta.regularMarketPrice)
        ? meta.regularMarketPrice
        : validCloses.at(-1);

    const previousClose = Number.isFinite(meta.chartPreviousClose)
        ? meta.chartPreviousClose
        : Number.isFinite(meta.previousClose)
            ? meta.previousClose
            : null;

    if (!Number.isFinite(currentPrice)) {

        throw new Error('Aktueller Kurs nicht verfügbar.');

    }

    let change = null;

    if (
        Number.isFinite(previousClose) &&
        previousClose !== 0
    ) {

        change = (
            (currentPrice - previousClose) /
            previousClose
        ) * 100;

    }

    return {

        symbol,

        price: currentPrice,

        previousClose,

        change,

        currency: meta.currency || 'USD',

        marketState: meta.marketState || 'UNKNOWN',

        exchange: meta.exchangeName || '',

        timestamp: meta.regularMarketTime || null,

        updatedAt: Date.now(),

        available: true

    };

}


/* ==========================================================================
   8. LOAD ONE MARKET
   ========================================================================== */

async function loadOneMarket(market, force = false) {

    const url = buildMarketURL(market.symbol);

    const response = await fetchJSON(url, {

        timeout: CONFIG.timeout,

        cacheKey: `stocks_${market.symbol}`,

        cacheTTL: CONFIG.cacheTTL,

        force,

        allowStale: true

    });

    const data = extractMarketData(
        market.symbol,
        response.data
    );

    return {

        ...market,

        ...data,

        dataSource: response.source || 'network',

        stale: response.stale === true

    };

}


/* ==========================================================================
   9. LOAD ALL MARKETS
   ========================================================================== */

export async function loadStocks(options = {}) {

    if (loading) {
        return false;
    }

    const force = options.force === true;

    loading = true;

    setStatus(
        'Börsendaten werden geladen ...',
        'loading'
    );

    try {

        const results = await Promise.allSettled(

            CONFIG.markets.map(market =>
                loadOneMarket(market, force)
            )

        );

        const successful = [];

        let failedCount = 0;

        results.forEach((result, index) => {

            if (result.status === 'fulfilled') {

                successful.push(result.value);

            } else {

                failedCount++;

                console.warn(
                    `[Stocks] ${CONFIG.markets[index].symbol}:`,
                    result.reason
                );

            }

        });

        stocksData = successful;

        lastUpdate = Date.now();

        renderStocks();

        if (successful.length === 0) {

            setStatus(
                'Keine Börsendaten verfügbar. Bitte später erneut versuchen.',
                'error'
            );

            return false;

        }

        if (failedCount > 0) {

            setStatus(
                `${successful.length} von ${CONFIG.markets.length} Märkten geladen. Einige Daten sind nicht verfügbar.`,
                'warning'
            );

        } else {

            setStatus(
                `Alle ${successful.length} Märkte geladen · ${new Intl.DateTimeFormat('de-DE', {
                    hour: '2-digit',
                    minute: '2-digit'
                }).format(new Date())}`,
                'success'
            );

        }

        return true;

    } catch (error) {

        console.error(
            '[Stocks] Ladefehler:',
            error
        );

        setStatus(
            getAPIErrorMessage(error),
            'error'
        );

        return false;

    } finally {

        loading = false;

    }

}


/* ==========================================================================
   10. RENDER ONE MARKET CARD
   ========================================================================== */

function createMarketCard(market) {

    const card = createElement(
        'article',
        'stock-card'
    );

    const header = createElement(
        'div',
        'stock-card-header'
    );

    const title = createElement(
        'div',
        'stock-card-title',
        market.name
    );

    const category = createElement(
        'div',
        'stock-category',
        market.category
    );

    header.append(
        title,
        category
    );

    const price = createElement(
        'div',
        'stock-price',
        formatPrice(
            market.price,
            market.currency
        )
    );

    const change = createElement(
        'div',
        'stock-change',
        formatChange(market.change)
    );

    if (Number.isFinite(market.change)) {

        if (market.change > 0) {

            change.classList.add('positive');

        } else if (market.change < 0) {

            change.classList.add('negative');

        }

    }

    const footer = createElement(
        'div',
        'stock-card-footer',
        market.exchange || market.symbol
    );

    card.append(
        header,
        price,
        change,
        footer
    );

    return card;

}


/* ==========================================================================
   11. RENDER ALL MARKETS
   ========================================================================== */

export function renderStocks() {

    const container = getElement('stocksGrid');

    if (!container) {
        return false;
    }

    container.replaceChildren();

    if (stocksData.length === 0) {

        const empty = createElement(
            'div',
            'stocks-empty',
            'Zurzeit sind keine Marktdaten verfügbar.'
        );

        container.appendChild(empty);

        return false;

    }

    stocksData.forEach(market => {

        const card = createMarketCard(market);

        container.appendChild(card);

    });

    return true;

}


/* ==========================================================================
   12. PUBLIC DATA FUNCTIONS
   ========================================================================== */

export function getStocksData() {

    return stocksData.map(item => ({
        ...item
    }));

}


export function getStockBySymbol(symbol) {

    return stocksData.find(
        item => item.symbol === symbol
    ) || null;

}


export function getStocksStatus() {

    return {

        status: currentStatus,

        loading,

        lastUpdate,

        count: stocksData.length

    };

}


/* ==========================================================================
   13. REFRESH
   ========================================================================== */

export async function refreshStocks() {

    return loadStocks({
        force: true
    });

}


/* ==========================================================================
   14. AUTOMATIC REFRESH
   ========================================================================== */

function startRefreshTimer() {

    stopRefreshTimer();

    refreshTimer = window.setInterval(() => {

        if (document.visibilityState === 'visible') {

            loadStocks();

        }

    }, CONFIG.refreshInterval);

}


function stopRefreshTimer() {

    if (refreshTimer !== null) {

        window.clearInterval(refreshTimer);

        refreshTimer = null;

    }

}


/* ==========================================================================
   15. VISIBILITY
   ========================================================================== */

function handleVisibilityChange() {

    if (document.visibilityState === 'visible') {

        loadStocks();

    }

}


/* ==========================================================================
   16. INITIALIZATION
   ========================================================================== */

export function initStocks() {

    if (initialized) {
        return true;
    }

    if (
        !getElement('stocksGrid') ||
        !getElement('stocksStatus')
    ) {

        console.error(
            '[Stocks] HTML-Elemente nicht gefunden.'
        );

        return false;

    }

    visibilityHandler = handleVisibilityChange;

    document.addEventListener(
        'visibilitychange',
        visibilityHandler
    );

    initialized = true;

    loadStocks();

    startRefreshTimer();

    console.info(
        '[Stocks] Modul initialisiert.'
    );

    return true;

}


/* ==========================================================================
   17. CLEANUP
   ========================================================================== */

export function destroyStocks() {

    stopRefreshTimer();

    if (visibilityHandler) {

        document.removeEventListener(
            'visibilitychange',
            visibilityHandler
        );

    }

    visibilityHandler = null;

    initialized = false;

}