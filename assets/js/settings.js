/* ==========================================================================
   settings.js
   SCHWEINFURT SMART STATION PRO V6
   Einstellungen und lokale Speicherung
   Sprache: Deutsch
   ========================================================================== */

const STORAGE_KEY = 'SSSP_V6_SETTINGS';

const DEFAULT_SETTINGS = {
    language: 'de',

    temperatureUnit: 'celsius',

    windSpeedUnit: 'kmh',

    autoRefresh: true,

    refreshInterval: 15,

    visualEffects: true,

    federalState: 'BY',

    startScreen: 'wetter'
};

/* --------------------------------------------------------------------------
   Verfügbare Optionen
   -------------------------------------------------------------------------- */

const OPTIONS = {
    language: [
        { value: 'de', label: 'Deutsch' }
    ],

    temperatureUnit: [
        { value: 'celsius', label: 'Celsius (°C)' },
        { value: 'fahrenheit', label: 'Fahrenheit (°F)' }
    ],

    windSpeedUnit: [
        { value: 'kmh', label: 'Kilometer pro Stunde (km/h)' },
        { value: 'ms', label: 'Meter pro Sekunde (m/s)' }
    ],

    refreshInterval: [
        { value: 5, label: '5 Minuten' },
        { value: 10, label: '10 Minuten' },
        { value: 15, label: '15 Minuten' },
        { value: 30, label: '30 Minuten' },
        { value: 60, label: '60 Minuten' }
    ],

    federalState: [
        { value: 'BW', label: 'Baden-Württemberg' },
        { value: 'BY', label: 'Bayern' },
        { value: 'BE', label: 'Berlin' },
        { value: 'BB', label: 'Brandenburg' },
        { value: 'HB', label: 'Bremen' },
        { value: 'HH', label: 'Hamburg' },
        { value: 'HE', label: 'Hessen' },
        { value: 'MV', label: 'Mecklenburg-Vorpommern' },
        { value: 'NI', label: 'Niedersachsen' },
        { value: 'NW', label: 'Nordrhein-Westfalen' },
        { value: 'RP', label: 'Rheinland-Pfalz' },
        { value: 'SL', label: 'Saarland' },
        { value: 'SN', label: 'Sachsen' },
        { value: 'ST', label: 'Sachsen-Anhalt' },
        { value: 'SH', label: 'Schleswig-Holstein' },
        { value: 'TH', label: 'Thüringen' }
    ],

    startScreen: [
        { value: 'wetter', label: 'Wetter' },
        { value: 'menu', label: 'Hauptmenü' }
    ]
};

/* --------------------------------------------------------------------------
   Interner Zustand
   -------------------------------------------------------------------------- */

let settings = { ...DEFAULT_SETTINGS };

let initialized = false;

let settingsContainer = null;

let changeListener = null;

/* --------------------------------------------------------------------------
   Einstellungen überprüfen
   -------------------------------------------------------------------------- */

function validateSettings(input) {
    const result = {
        ...DEFAULT_SETTINGS
    };

    if (!input || typeof input !== 'object') {
        return result;
    }

    if (
        OPTIONS.temperatureUnit.some(
            item => item.value === input.temperatureUnit
        )
    ) {
        result.temperatureUnit = input.temperatureUnit;
    }

    if (
        OPTIONS.windSpeedUnit.some(
            item => item.value === input.windSpeedUnit
        )
    ) {
        result.windSpeedUnit = input.windSpeedUnit;
    }

    if (
        OPTIONS.federalState.some(
            item => item.value === input.federalState
        )
    ) {
        result.federalState = input.federalState;
    }

    if (
        OPTIONS.startScreen.some(
            item => item.value === input.startScreen
        )
    ) {
        result.startScreen = input.startScreen;
    }

    if (
        OPTIONS.language.some(
            item => item.value === input.language
        )
    ) {
        result.language = input.language;
    }

    if (typeof input.autoRefresh === 'boolean') {
        result.autoRefresh = input.autoRefresh;
    }

    if (typeof input.visualEffects === 'boolean') {
        result.visualEffects = input.visualEffects;
    }

    const interval = Number(input.refreshInterval);

    if (
        OPTIONS.refreshInterval.some(
            item => Number(item.value) === interval
        )
    ) {
        result.refreshInterval = interval;
    }

    return result;
}

/* --------------------------------------------------------------------------
   Einstellungen aus LocalStorage laden
   -------------------------------------------------------------------------- */

function loadStoredSettings() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        if (!stored) {
            return { ...DEFAULT_SETTINGS };
        }

        const parsed = JSON.parse(stored);

        return validateSettings(parsed);

    } catch (error) {
        console.warn(
            '[Settings] Gespeicherte Einstellungen konnten nicht geladen werden:',
            error
        );

        return { ...DEFAULT_SETTINGS };
    }
}

/* --------------------------------------------------------------------------
   Einstellungen speichern
   -------------------------------------------------------------------------- */

function saveSettings() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(settings)
        );

        return true;

    } catch (error) {
        console.error(
            '[Settings] Speichern fehlgeschlagen:',
            error
        );

        return false;
    }
}

/* --------------------------------------------------------------------------
   Öffentliche Datenfunktionen
   -------------------------------------------------------------------------- */

export function getSettings() {
    return { ...settings };
}

export function getSetting(key) {
    if (!Object.prototype.hasOwnProperty.call(settings, key)) {
        return undefined;
    }

    return settings[key];
}

export function getSettingOptions(key) {
    return OPTIONS[key]
        ? OPTIONS[key].map(item => ({ ...item }))
        : [];
}

/* --------------------------------------------------------------------------
   Änderung bekanntgeben
   -------------------------------------------------------------------------- */

function notifySettingsChanged(key, value) {
    window.dispatchEvent(
        new CustomEvent('smartstation:settingschanged', {
            detail: {
                key: key || null,
                value: value,
                settings: getSettings()
            }
        })
    );
}

/* --------------------------------------------------------------------------
   Einstellung ändern
   -------------------------------------------------------------------------- */

export function updateSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) {
        console.warn('[Settings] Unbekannte Einstellung:', key);

        return false;
    }

    const updated = validateSettings({
        ...settings,
        [key]: value
    });

    if (updated[key] === settings[key]) {
        return true;
    }

    settings = updated;

    saveSettings();

    applySettingsToInterface();

    renderSettings();

    notifySettingsChanged(key, settings[key]);

    console.info(
        `[Settings] ${key} wurde geändert:`,
        settings[key]
    );

    return true;
}

/* --------------------------------------------------------------------------
   Alle Einstellungen zurücksetzen
   -------------------------------------------------------------------------- */

export function resetSettings() {
    settings = { ...DEFAULT_SETTINGS };

    saveSettings();

    applySettingsToInterface();

    renderSettings();

    notifySettingsChanged('reset', getSettings());

    console.info('[Settings] Standardeinstellungen wiederhergestellt.');

    return true;
}

/* --------------------------------------------------------------------------
   Oberfläche anpassen
   -------------------------------------------------------------------------- */

export function applySettingsToInterface() {
    const body = document.body;

    if (!body) {
        return;
    }

    body.classList.toggle(
        'no-fx',
        !settings.visualEffects
    );

    document.documentElement.lang = settings.language;

    document.documentElement.dataset.temperatureUnit =
        settings.temperatureUnit;

    document.documentElement.dataset.windSpeedUnit =
        settings.windSpeedUnit;

    document.documentElement.dataset.federalState =
        settings.federalState;
}

/* --------------------------------------------------------------------------
   Überschriften erstellen
   -------------------------------------------------------------------------- */

function createSection(title, description) {
    const section = document.createElement('section');

    section.className = 'settings-section';

    const heading = document.createElement('div');

    heading.className = 'settings-section-heading';

    const titleElement = document.createElement('h3');

    titleElement.textContent = title;

    const descriptionElement = document.createElement('p');

    descriptionElement.textContent = description;

    heading.append(
        titleElement,
        descriptionElement
    );

    section.appendChild(heading);

    return section;
}

/* --------------------------------------------------------------------------
   Einstellungstext erstellen
   -------------------------------------------------------------------------- */

function createSettingLabel(title, description) {
    const wrapper = document.createElement('div');

    wrapper.className = 'setting-label';

    const heading = document.createElement('strong');

    heading.textContent = title;

    const text = document.createElement('span');

    text.textContent = description;

    wrapper.append(heading, text);

    return wrapper;
}

/* --------------------------------------------------------------------------
   Auswahlfeld erstellen
   -------------------------------------------------------------------------- */

function createSelectSetting(
    key,
    title,
    description,
    options
) {
    const row = document.createElement('div');

    row.className = 'setting-row';

    const label = createSettingLabel(
        title,
        description
    );

    const select = document.createElement('select');

    select.className = 'setting-control';

    select.dataset.setting = key;

    select.dataset.focus = 'true';

    select.setAttribute(
        'aria-label',
        title
    );

    options.forEach(option => {
        const element = document.createElement('option');

        element.value = String(option.value);

        element.textContent = option.label;

        if (String(settings[key]) === String(option.value)) {
            element.selected = true;
        }

        select.appendChild(element);
    });

    row.append(label, select);

    return row;
}

/* --------------------------------------------------------------------------
   Schalter erstellen
   -------------------------------------------------------------------------- */

function createSwitchSetting(
    key,
    title,
    description
) {
    const row = document.createElement('div');

    row.className = 'setting-row';

    const label = createSettingLabel(
        title,
        description
    );

    const wrapper = document.createElement('label');

    wrapper.className = 'setting-switch';

    const input = document.createElement('input');

    input.type = 'checkbox';

    input.checked = Boolean(settings[key]);

    input.dataset.setting = key;

    input.dataset.focus = 'true';

    input.setAttribute(
        'aria-label',
        title
    );

    const slider = document.createElement('span');

    slider.className = 'setting-slider';

    wrapper.append(input, slider);

    row.append(label, wrapper);

    return row;
}

/* --------------------------------------------------------------------------
   Schaltfläche erstellen
   -------------------------------------------------------------------------- */

function createButton(text, action, className = '') {
    const button = document.createElement('button');

    button.type = 'button';

    button.className = `settings-button ${className}`.trim();

    button.textContent = text;

    button.dataset.settingsAction = action;

    button.dataset.focus = 'true';

    return button;
}

/* --------------------------------------------------------------------------
   Einstellungsseite zeichnen
   -------------------------------------------------------------------------- */

export function renderSettings() {
    const container = document.getElementById('settingsContent');

    if (!container) {
        console.warn('[Settings] settingsContent nicht gefunden.');

        return false;
    }

    // Aktuelles Element merken, damit der Fokus nach dem Rendern
    // möglichst an derselben Stelle bleibt.
    const activeElement = document.activeElement;

    const previousSetting = activeElement?.dataset?.setting;

    const previousAction = activeElement?.dataset?.settingsAction;

    container.replaceChildren();

    /* Allgemeine Einstellungen */

    const general = createSection(
        'Allgemein',
        'Sprache und Verhalten der Wetterstation'
    );

    general.append(
        createSelectSetting(
            'language',
            'Sprache',
            'Sprache der Benutzeroberfläche',
            OPTIONS.language
        ),

        createSelectSetting(
            'startScreen',
            'Startbildschirm',
            'Bildschirm beim Start der Anwendung',
            OPTIONS.startScreen
        )
    );

    /* Wetter-Einstellungen */

    const weather = createSection(
        'Wetter',
        'Einheiten und Aktualisierung'
    );

    weather.append(
        createSelectSetting(
            'temperatureUnit',
            'Temperatureinheit',
            'Temperaturanzeige auswählen',
            OPTIONS.temperatureUnit
        ),

        createSelectSetting(
            'windSpeedUnit',
            'Windgeschwindigkeit',
            'Einheit der Windgeschwindigkeit',
            OPTIONS.windSpeedUnit
        ),

        createSwitchSetting(
            'autoRefresh',
            'Automatische Aktualisierung',
            'Daten automatisch aktualisieren'
        ),

        createSelectSetting(
            'refreshInterval',
            'Aktualisierungsintervall',
            'Zeit zwischen automatischen Aktualisierungen',
            OPTIONS.refreshInterval
        ),

        createSelectSetting(
            'federalState',
            'Bundesland',
            'Bundesland für gesetzliche Feiertage',
            OPTIONS.federalState
        )
    );

    /* Darstellung */

    const display = createSection(
        'Darstellung',
        'Grafische Effekte und Animationen'
    );

    display.append(
        createSwitchSetting(
            'visualEffects',
            'Visuelle Effekte',
            'Animationen und Übergangseffekte aktivieren'
        )
    );

    /* Zurücksetzen */

    const resetSection = createSection(
        'System',
        'Einstellungen verwalten'
    );

    const resetDescription = document.createElement('p');

    resetDescription.className = 'settings-reset-description';

    resetDescription.textContent =
        'Alle Einstellungen auf die ursprünglichen Werte zurücksetzen.';

    resetSection.append(
        resetDescription,
        createButton(
            'Standardeinstellungen wiederherstellen',
            'reset',
            'settings-reset-button'
        )
    );

    container.append(
        general,
        weather,
        display,
        resetSection
    );

    // Fokus wiederherstellen, sofern das Element noch existiert.
    if (previousSetting) {
        const replacement = container.querySelector(
            `[data-setting="${previousSetting}"]`
        );

        replacement?.focus();
    } else if (previousAction) {
        const replacement = container.querySelector(
            `[data-settings-action="${previousAction}"]`
        );

        replacement?.focus();
    }

    return true;
}

/* --------------------------------------------------------------------------
   Änderungen innerhalb der Einstellungsseite
   -------------------------------------------------------------------------- */

function handleSettingsChange(event) {
    const target = event.target;

    if (!target || !target.dataset.setting) {
        return;
    }

    const key = target.dataset.setting;

    let value;

    if (target.type === 'checkbox') {
        value = target.checked;

    } else if (key === 'refreshInterval') {
        value = Number(target.value);

    } else {
        value = target.value;
    }

    updateSetting(key, value);
}

/* --------------------------------------------------------------------------
   Aktionen innerhalb der Einstellungsseite
   -------------------------------------------------------------------------- */

function handleSettingsClick(event) {
    const button = event.target.closest(
        '[data-settings-action]'
    );

    if (!button) {
        return;
    }

    const action = button.dataset.settingsAction;

    if (action === 'reset') {
        resetSettings();
    }
}

/* --------------------------------------------------------------------------
   Initialisierung
   -------------------------------------------------------------------------- */

export function initSettings() {
    if (initialized) {
        return true;
    }

    settings = loadStoredSettings();

    settingsContainer = document.getElementById('settingsContent');

    if (!settingsContainer) {
        console.error(
            '[Settings] HTML-Element settingsContent fehlt.'
        );

        return false;
    }

    changeListener = handleSettingsChange;

    settingsContainer.addEventListener(
        'change',
        changeListener
    );

    settingsContainer.addEventListener(
        'click',
        handleSettingsClick
    );

    initialized = true;

    applySettingsToInterface();

    renderSettings();

    console.info('[Settings] Modul initialisiert.');

    return true;
}

/* --------------------------------------------------------------------------
   Modul beenden
   -------------------------------------------------------------------------- */

export function destroySettings() {
    if (settingsContainer && changeListener) {
        settingsContainer.removeEventListener(
            'change',
            changeListener
        );
    }

    if (settingsContainer) {
        settingsContainer.removeEventListener(
            'click',
            handleSettingsClick
        );
    }

    settingsContainer = null;

    changeListener = null;

    initialized = false;
}