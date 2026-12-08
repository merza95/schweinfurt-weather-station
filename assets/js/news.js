/* ==========================================================================
   news.js
   SCHWEINFURT SMART STATION PRO V6
   Deutsche Nachrichten
   ========================================================================== */

import {
    fetchJSON,
    getAPIErrorMessage
} from './api.js';

/* --------------------------------------------------------------------------
   Konfiguration
   -------------------------------------------------------------------------- */

const CONFIG = {
    rssUrl: 'https://www.tagesschau.de/xml/rss2',

    converterUrl: 'https://api.rss2json.com/v1/api.json',

    refreshInterval: 15 * 60 * 1000,

    cacheTTL: 10 * 60 * 1000,

    timeout: 15000,

    maxArticles: 20
};

/* --------------------------------------------------------------------------
   Interner Zustand
   -------------------------------------------------------------------------- */

let newsItems = [];
let newsTimer = null;
let loading = false;
let initialized = false;
let lastUpdated = null;
let newsStatus = 'idle';

/* --------------------------------------------------------------------------
   HTML-Sicherheit
   -------------------------------------------------------------------------- */

function cleanText(value) {
    if (typeof value !== 'string') {
        return '';
    }

    const temporary = document.createElement('div');

    temporary.innerHTML = value;

    return (temporary.textContent || '')
        .replace(/\s+/g, ' ')
        .trim();
}

/* --------------------------------------------------------------------------
   Datum formatieren
   -------------------------------------------------------------------------- */

function formatNewsDate(value) {
    if (!value) {
        return 'Datum unbekannt';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Datum unbekannt';
    }

    return new Intl.DateTimeFormat('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

/* --------------------------------------------------------------------------
   URL validieren
   -------------------------------------------------------------------------- */

function validateArticleURL(value) {
    if (!value) {
        return null;
    }

    try {
        const url = new URL(value);

        if (url.protocol !== 'https:') {
            return null;
        }

        return url.href;

    } catch {
        return null;
    }
}

/* --------------------------------------------------------------------------
   RSS URL erstellen
   -------------------------------------------------------------------------- */

function buildNewsURL() {
    const params = new URLSearchParams({
        rss_url: CONFIG.rssUrl
    });

    return `${CONFIG.converterUrl}?${params.toString()}`;
}

/* --------------------------------------------------------------------------
   Artikel normalisieren
   -------------------------------------------------------------------------- */

function normalizeArticle(article, index) {
    if (!article || typeof article !== 'object') {
        return null;
    }

    const title = cleanText(article.title);

    const description = cleanText(
        article.description ||
        article.content ||
        article.contentSnippet ||
        ''
    );

    const link = validateArticleURL(
        article.link ||
        article.guid ||
        ''
    );

    if (!title || !link) {
        return null;
    }

    const image = validateArticleURL(
        article.thumbnail ||
        article.enclosure?.link ||
        ''
    );

    return {
        id: String(article.guid || link || index),

        title,

        description: description.slice(0, 350),

        link,

        image,

        author: cleanText(article.author || 'Tagesschau'),

        category: cleanText(
            Array.isArray(article.categories)
                ? article.categories.join(', ')
                : ''
        ),

        publishedAt: article.pubDate || null
    };
}

/* --------------------------------------------------------------------------
   Nachrichten abrufen
   -------------------------------------------------------------------------- */

export async function loadNews() {
    if (loading) {
        return newsItems;
    }

    loading = true;

    newsStatus = 'loading';

    setNewsStatus(
        'Lade aktuelle Nachrichten ...',
        'loading'
    );

    try {
        const result = await fetchJSON(buildNewsURL(), {
            timeout: CONFIG.timeout,

            cacheKey: 'news_tagesschau_rss',

            cacheTTL: CONFIG.cacheTTL,

            allowStale: true
        });

        const response = result.data;

        if (
            !response ||
            response.status !== 'ok' ||
            !Array.isArray(response.items)
        ) {
            throw new Error(
                'Der Nachrichten-Dienst hat keine gültigen Daten geliefert.'
            );
        }

        newsItems = response.items
            .map(normalizeArticle)
            .filter(Boolean)
            .slice(0, CONFIG.maxArticles);

        lastUpdated = new Date();

        newsStatus = result.stale
            ? 'stale'
            : 'success';

        renderNews();

        if (result.stale) {
            setNewsStatus(
                'Zwischengespeicherte Nachrichten werden angezeigt.',
                'warning'
            );
        } else {
            setNewsStatus(
                `${newsItems.length} Nachrichten · Aktualisiert ${formatNewsDate(lastUpdated)}`,
                'success'
            );
        }

        return newsItems;

    } catch (error) {
        console.error('[News] Fehler beim Laden:', error);

        newsStatus = 'error';

        setNewsStatus(
            getAPIErrorMessage(error),
            'error'
        );

        renderNews();

        return newsItems;

    } finally {
        loading = false;
    }
}

/* --------------------------------------------------------------------------
   Status anzeigen
   -------------------------------------------------------------------------- */

function setNewsStatus(message, type = 'info') {
    const element = document.getElementById('newsStatus');

    if (!element) {
        return;
    }

    element.textContent = message;

    element.className = `news-status ${type}`;
}

/* --------------------------------------------------------------------------
   Nachrichtenkarte erstellen
   -------------------------------------------------------------------------- */

function createNewsCard(article, index) {
    const card = document.createElement('article');

    card.className = 'news-card';

    card.dataset.index = String(index);

    const header = document.createElement('div');

    header.className = 'news-card-header';

    const category = document.createElement('span');

    category.className = 'news-category';

    category.textContent = article.category || 'Nachrichten';

    const number = document.createElement('span');

    number.className = 'news-number';

    number.textContent = String(index + 1).padStart(2, '0');

    header.append(category, number);

    const title = document.createElement('h3');

    title.className = 'news-title';

    title.textContent = article.title;

    const description = document.createElement('p');

    description.className = 'news-description';

    description.textContent = article.description ||
        'Weitere Informationen zur aktuellen Nachricht.';

    const footer = document.createElement('div');

    footer.className = 'news-card-footer';

    const date = document.createElement('span');

    date.className = 'news-date';

    date.textContent = formatNewsDate(article.publishedAt);

    const link = document.createElement('a');

    link.className = 'news-link';

    link.href = article.link;

    link.target = '_blank';

    link.rel = 'noopener noreferrer';

    link.textContent = 'Artikel öffnen ↗';

    link.setAttribute('aria-label', `Artikel öffnen: ${article.title}`);

    footer.append(date, link);

    card.append(
        header,
        title,
        description,
        footer
    );

    return card;
}

/* --------------------------------------------------------------------------
   Nachrichten rendern
   -------------------------------------------------------------------------- */

export function renderNews() {
    const container = document.getElementById('newsGrid');

    if (!container) {
        console.warn('[News] newsGrid nicht gefunden.');

        return false;
    }

    container.replaceChildren();

    if (newsItems.length === 0) {
        const empty = document.createElement('div');

        empty.className = 'news-empty';

        empty.textContent =
            'Zurzeit sind keine Nachrichten verfügbar.';

        container.appendChild(empty);

        return false;
    }

    newsItems.forEach((article, index) => {
        container.appendChild(
            createNewsCard(article, index)
        );
    });

    return true;
}

/* --------------------------------------------------------------------------
   Öffentliche Datenfunktionen
   -------------------------------------------------------------------------- */

export function getNewsItems() {
    return [...newsItems];
}

export function getLatestNews(count = 5) {
    const amount = Math.max(
        0,
        Math.min(Number(count) || 5, CONFIG.maxArticles)
    );

    return newsItems.slice(0, amount);
}

export function getNewsConfig() {
    return {
        rssUrl: CONFIG.rssUrl,
        refreshInterval: CONFIG.refreshInterval,
        maxArticles: CONFIG.maxArticles
    };
}

export function getNewsStatus() {
    return {
        status: newsStatus,
        loading,
        lastUpdated,
        articleCount: newsItems.length
    };
}

/* --------------------------------------------------------------------------
   Manuelle Aktualisierung
   -------------------------------------------------------------------------- */

export async function refreshNews() {
    return loadNews();
}

/* --------------------------------------------------------------------------
   Automatische Aktualisierung
   -------------------------------------------------------------------------- */

function startNewsRefresh() {
    stopNewsRefresh();

    newsTimer = window.setInterval(() => {
        if (document.hidden) {
            return;
        }

        loadNews();

    }, CONFIG.refreshInterval);
}

function stopNewsRefresh() {
    if (newsTimer !== null) {
        window.clearInterval(newsTimer);

        newsTimer = null;
    }
}

/* --------------------------------------------------------------------------
   Sichtbarkeit
   -------------------------------------------------------------------------- */

function handleVisibilityChange() {
    if (document.hidden) {
        stopNewsRefresh();

    } else if (initialized) {
        loadNews();

        startNewsRefresh();
    }
}

/* --------------------------------------------------------------------------
   Initialisierung
   -------------------------------------------------------------------------- */

export function initNews() {
    if (initialized) {
        return true;
    }

    const container = document.getElementById('newsGrid');

    const status = document.getElementById('newsStatus');

    if (!container || !status) {
        console.error(
            '[News] Erforderliche HTML-Elemente fehlen.'
        );

        return false;
    }

    initialized = true;

    loadNews();

    startNewsRefresh();

    document.addEventListener(
        'visibilitychange',
        handleVisibilityChange
    );

    console.info('[News] Modul initialisiert.');

    return true;
}

/* --------------------------------------------------------------------------
   Modul beenden
   -------------------------------------------------------------------------- */

export function destroyNews() {
    stopNewsRefresh();

    document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
    );

    initialized = false;
}