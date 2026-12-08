/* ==========================================================================
   app.js
   SCHWEINFURT SMART STATION PRO V6
   Main Application Controller
   ========================================================================== */

import {
    initNavigation,
    focusScreen,
    destroyNavigation
} from './navigation.js';

import {
    initWeather,
    destroyWeather
} from './weather.js';

import {
    initCalendar,
    previousMonth,
    nextMonth,
    goToToday,
    destroyCalendar
} from './calendar.js';

import {
    initStocks,
    destroyStocks
} from './stocks.js';

import {
    initFuel,
    destroyFuel
} from './fuel.js';

import {
    initNews,
    destroyNews
} from './news.js';

import {
    initCitySearch,
    destroyCitySearch
} from './city-search.js';

import {
    initSettings,
    getSettings,
    destroySettings
} from './settings.js';


/* ==========================================================================
   1. CONFIGURATION
   ========================================================================== */

const APP_CONFIG = {
    name: 'SCHWEINFURT SMART STATION PRO',
    version: '6.0',
    defaultScreen: 'wetter',
    clockInterval: 1000
};


/* ==========================================================================
   2. SECTIONS
   ========================================================================== */

const SECTIONS = [
    {
        id: 'wetter',
        title: 'Wetter',
        subtitle: 'Aktuelles Wetter und Vorhersage',
        icon: '☀',
        description: 'Wetterdaten und Prognosen'
    },
    {
        id: 'kalender',
        title: 'Kalender',
        subtitle: 'Kalender und Feiertage',
        icon: '▦',
        description: 'Monatsübersicht und Feiertage'
    },
    {
        id: 'boerse',
        title: 'Börse',
        subtitle: 'Finanzmärkte und Kurse',
        icon: '↗',
        description: 'Internationale Marktinformationen'
    },
    {
        id: 'tankstellen',
        title: 'Tankstellen',
        subtitle: 'Kraftstoffpreise in der Umgebung',
        icon: '⛽',
        description: 'Diesel und Benzin'
    },
    {
        id: 'nachrichten',
        title: 'Nachrichten',
        subtitle: 'Deutschland und die Welt',
        icon: '▤',
        description: 'Aktuelle Nachrichten'
    },
    {
        id: 'einstellungen',
        title: 'Einstellungen',
        subtitle: 'Station konfigurieren',
        icon: '⚙',
        description: 'System und Anzeige'
    },
    {
        id: 'ueber',
        title: 'Über',
        subtitle: 'Systeminformationen',
        icon: 'ⓘ',
        description: 'Informationen zur Station'
    }
];


/* ==========================================================================
   3. STATE
   ========================================================================== */

let currentScreen = 'menu';

let navigationStack = [];

let clockTimer = null;

let applicationInitialized = false;

let applicationListeners = [];


/* ==========================================================================
   4. DOM HELPERS
   ========================================================================== */

function getElement(id) {
    return document.getElementById(id);
}


function getScreen(id) {
    return getElement(`screen-${id}`);
}


function addApplicationListener(target, eventName, handler) {
    target.addEventListener(eventName, handler);

    applicationListeners.push({
        target,
        eventName,
        handler
    });
}


/* ==========================================================================
   5. REQUIRED HTML ELEMENTS
   ========================================================================== */

const REQUIRED_ELEMENTS = [
    'app',
    'main',
    'header',
    'footer',
    'menuGrid',

    'screen-menu',
    'screen-wetter',
    'screen-kalender',
    'screen-boerse',
    'screen-tankstellen',
    'screen-nachrichten',
    'screen-einstellungen',
    'screen-ueber',

    'time',
    'date',

    'wxTemp',
    'wxCond',
    'wxFeels',
    'wxFacts',
    'wxHours',
    'wxDays',
    'wxStatus',
    'wxDot',

    'citySearchInput',
    'citySearchResults',
    'citySearchStatus',

    'calendarTitle',
    'calendarGrid',

    'stocksGrid',
    'stocksStatus',

    'fuelGrid',
    'fuelStatus',

    'newsGrid',
    'newsStatus',

    'settingsContent'
];


function checkRequiredElements() {
    const missing = REQUIRED_ELEMENTS.filter(
        id => !getElement(id)
    );

    if (missing.length > 0) {
        console.error(
            '[App] Fehlende HTML-Elemente:',
            missing
        );

        return false;
    }

    return true;
}


/* ==========================================================================
   6. MODULE INITIALIZATION
   ========================================================================== */

function initializeModule(name, callback) {
    try {
        const result = callback();

        if (result === false) {
            console.warn(
                `[App] Modul nicht vollständig initialisiert: ${name}`
            );

            return false;
        }

        console.info(
            `[App] Modul initialisiert: ${name}`
        );

        return true;

    } catch (error) {
        console.error(
            `[App] Fehler bei Modul ${name}:`,
            error
        );

        return false;
    }
}


/* ==========================================================================
   7. MAIN MENU
   ========================================================================== */

function initializeMenu() {
    const menuGrid = getElement('menuGrid');

    if (!menuGrid) {
        return false;
    }

    menuGrid.replaceChildren();

    const fragment = document.createDocumentFragment();

    SECTIONS.forEach(section => {
        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'menu-tile';
        button.dataset.go = section.id;
        button.dataset.focus = '';

        button.setAttribute(
            'aria-label',
            `${section.title}: ${section.subtitle}`
        );

        const icon = document.createElement('span');
        icon.className = 'menu-tile-icon';
        icon.textContent = section.icon;

        const title = document.createElement('span');
        title.className = 'menu-tile-title';
        title.textContent = section.title;

        const description = document.createElement('span');
        description.className = 'menu-tile-description';
        description.textContent = section.description;

        button.append(
            icon,
            title,
            description
        );

        fragment.appendChild(button);
    });

    menuGrid.appendChild(fragment);

    return true;
}


/* ==========================================================================
   8. CLOCK
   ========================================================================== */

function updateClock() {
    const now = new Date();

    const timeElement = getElement('time');
    const dateElement = getElement('date');

    if (timeElement) {
        timeElement.textContent = new Intl.DateTimeFormat(
            'de-DE',
            {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            }
        ).format(now);
    }

    if (dateElement) {
        dateElement.textContent = new Intl.DateTimeFormat(
            'de-DE',
            {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            }
        ).format(now);
    }
}


function initializeClock() {
    updateClock();

    if (clockTimer !== null) {
        clearInterval(clockTimer);
    }

    clockTimer = window.setInterval(
        updateClock,
        APP_CONFIG.clockInterval
    );
}


/* ==========================================================================
   9. LOCATION DISPLAY
   ========================================================================== */

function updateHeaderLocation(cityName) {
    const element = getElement('headerLocation');

    if (!element || !cityName) {
        return;
    }

    element.textContent = String(cityName).toUpperCase();
}


/* ==========================================================================
   10. SCREEN NAVIGATION
   ========================================================================== */

export function showScreen(id, push = true) {
    const nextScreen = getScreen(id);

    if (!nextScreen) {
        console.warn(
            `[App] Bildschirm nicht gefunden: ${id}`
        );

        return false;
    }

    if (id === currentScreen) {
        return true;
    }

    if (push && currentScreen !== 'menu') {
        navigationStack.push(currentScreen);
    }

    if (id === 'menu') {
        navigationStack = [];
    }

    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');

        screen.setAttribute(
            'aria-hidden',
            'true'
        );
    });

    nextScreen.classList.add('active');

    nextScreen.setAttribute(
        'aria-hidden',
        'false'
    );

    currentScreen = id;

    focusScreen(nextScreen);

    console.info(
        `[App] Bildschirm geöffnet: ${id}`
    );

    return true;
}


/* ==========================================================================
   11. BACK NAVIGATION
   ========================================================================== */

export function goBack() {
    if (currentScreen === 'menu') {
        return true;
    }

    const previous = navigationStack.pop();

    if (previous && getScreen(previous)) {
        return showScreen(previous, false);
    }

    return showScreen('menu', false);
}


/* ==========================================================================
   12. CLICK EVENTS
   ========================================================================== */

function initializeClickEvents() {
    addApplicationListener(
        document,
        'click',
        event => {
            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            const navigationButton = target.closest('[data-go]');

            if (navigationButton) {
                showScreen(
                    navigationButton.dataset.go
                );

                return;
            }

            const menuButton = target.closest(
                '[data-action="menu"]'
            );

            if (menuButton) {
                showScreen('menu', false);
            }
        }
    );
}


/* ==========================================================================
   13. CALENDAR CONTROLS
   ========================================================================== */

function initializeCalendarControls() {
    const previousButton = getElement('calendarPrevious');
    const nextButton = getElement('calendarNext');
    const todayButton = getElement('calendarToday');

    if (previousButton) {
        addApplicationListener(
            previousButton,
            'click',
            previousMonth
        );
    }

    if (nextButton) {
        addApplicationListener(
            nextButton,
            'click',
            nextMonth
        );
    }

    if (todayButton) {
        addApplicationListener(
            todayButton,
            'click',
            goToToday
        );
    }
}


/* ==========================================================================
   14. CITY EVENTS
   ========================================================================== */

function initializeCityEvents() {
    addApplicationListener(
        window,
        'smartstation:cityselected',
        event => {
            const city = event.detail?.city;

            if (!city) {
                return;
            }

            updateHeaderLocation(city.name);

            console.info(
                '[App] Stadt ausgewählt:',
                city.name
            );
        }
    );
}


/* ==========================================================================
   15. SETTINGS EVENTS
   ========================================================================== */

function initializeSettingsEvents() {
    addApplicationListener(
        window,
        'smartstation:settingschanged',
        event => {
            const detail = event.detail || {};

            console.info(
                '[App] Einstellungen geändert:',
                detail.key || 'Unbekannt'
            );
        }
    );
}


/* ==========================================================================
   16. MODULES
   ========================================================================== */

function initializeModules() {
    const modules = [
        ['Settings', initSettings],
        ['Weather', initWeather],
        ['Calendar', initCalendar],
        ['Stocks', initStocks],
        ['Fuel', initFuel],
        ['News', initNews],
        ['City Search', initCitySearch]
    ];

    const results = {};

    modules.forEach(([name, callback]) => {
        results[name] = initializeModule(
            name,
            callback
        );
    });

    return results;
}


/* ==========================================================================
   17. START SCREEN
   ========================================================================== */

function getStartScreen() {
    const settings = getSettings();

    const requestedScreen = settings.startScreen;

    const allowedScreens = [
        'menu',
        'wetter',
        'kalender',
        'boerse',
        'tankstellen',
        'nachrichten',
        'einstellungen',
        'ueber'
    ];

    if (allowedScreens.includes(requestedScreen)) {
        return requestedScreen;
    }

    return APP_CONFIG.defaultScreen;
}


/* ==========================================================================
   18. APPLICATION INFORMATION
   ========================================================================== */

function initializeApplicationInfo() {
    document.title =
        `${APP_CONFIG.name} V${APP_CONFIG.version}`;

    document.documentElement.lang = 'de';

    document.body.dataset.application = 'smart-station';
}


/* ==========================================================================
   19. REMOTE NAVIGATION
   ========================================================================== */

function initializeRemoteNavigation() {
    return initNavigation({
        getScreen: () => getScreen(currentScreen),
        onBack: goBack
    });
}


/* ==========================================================================
   20. STARTUP
   ========================================================================== */

export function initializeApplication() {
    if (applicationInitialized) {
        return true;
    }

    console.info(
        `[App] Starte ${APP_CONFIG.name} V${APP_CONFIG.version}`
    );

    if (!checkRequiredElements()) {
        console.error(
            '[App] Start abgebrochen: HTML-Struktur unvollständig.'
        );

        return false;
    }

    initializeApplicationInfo();

    initializeMenu();

    initializeClock();

    initializeCalendarControls();

    initializeClickEvents();

    initializeCityEvents();

    initializeSettingsEvents();

    initializeModules();

    initializeRemoteNavigation();

    const startScreen = getStartScreen();

    showScreen(startScreen, false);

    applicationInitialized = true;

    console.info(
        '[App] Anwendung wurde gestartet.'
    );

    return true;
}


/* ==========================================================================
   21. CLEANUP
   ========================================================================== */

export function destroyApplication() {
    if (clockTimer !== null) {
        clearInterval(clockTimer);
        clockTimer = null;
    }

    applicationListeners.forEach(item => {
        item.target.removeEventListener(
            item.eventName,
            item.handler
        );
    });

    applicationListeners = [];

    destroyNavigation();

    destroyWeather();

    destroyCalendar();

    destroyStocks();

    destroyFuel();

    destroyNews();

    destroyCitySearch();

    destroySettings();

    navigationStack = [];

    currentScreen = 'menu';

    applicationInitialized = false;

}


/* ==========================================================================
   22. APPLICATION READY
   ========================================================================== */

function startApplication() {
    initializeApplication();
}


if (document.readyState === 'loading') {
    document.addEventListener(
        'DOMContentLoaded',
        startApplication,
        { once: true }
    );
} else {
    startApplication();
}


/* ==========================================================================
   END OF app.js
   ========================================================================== */