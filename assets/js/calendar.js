/* ==========================================================================
   calendar.js
   SCHWEINFURT SMART STATION PRO V6
   German Calendar and Public Holidays
   ========================================================================== */

import {
    getHolidaysForMonth
} from './holidays.js';

import {
    getSettings
} from './settings.js';


/* ==========================================================================
   1. CONFIGURATION
   ========================================================================== */

const CONFIG = {
    locale: 'de-DE',
    firstDayOfWeek: 1,
    totalCalendarCells: 42
};


/* ==========================================================================
   2. STATE
   ========================================================================== */

let calendarDate = new Date();

let initialized = false;

let settingsHandler = null;


/* ==========================================================================
   3. DOM HELPERS
   ========================================================================== */

function getElement(id) {
    return document.getElementById(id);
}


function createElement(tag, className = '', text = '') {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== '') {
        element.textContent = String(text);
    }

    return element;
}


/* ==========================================================================
   4. DATE HELPERS
   ========================================================================== */

function padNumber(value) {
    return String(value).padStart(2, '0');
}


function getDateKey(year, month, day) {
    return (
        `${year}-` +
        `${padNumber(month + 1)}-` +
        `${padNumber(day)}`
    );
}


function getTodayKey() {
    const today = new Date();

    return getDateKey(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );
}


function getSelectedState() {
    const settings = getSettings();

    return settings?.federalState || 'BY';
}


/* ==========================================================================
   5. DATE FORMATTING
   ========================================================================== */

function formatMonth(date) {
    return new Intl.DateTimeFormat(
        CONFIG.locale,
        {
            month: 'long',
            year: 'numeric'
        }
    ).format(date);
}


function formatDate(date) {
    return new Intl.DateTimeFormat(
        CONFIG.locale,
        {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }
    ).format(date);
}


function formatWeekday(date) {
    return new Intl.DateTimeFormat(
        CONFIG.locale,
        {
            weekday: 'short'
        }
    ).format(date);
}


/* ==========================================================================
   6. HOLIDAY DATE NORMALIZATION
   ========================================================================== */

function getHolidayDateKey(holiday) {
    if (!holiday) {
        return null;
    }

    // Date object
    if (holiday.date instanceof Date) {
        if (Number.isNaN(holiday.date.getTime())) {
            return null;
        }

        return getDateKey(
            holiday.date.getFullYear(),
            holiday.date.getMonth(),
            holiday.date.getDate()
        );
    }

    // ISO date: YYYY-MM-DD
    if (typeof holiday.date === 'string') {
        const isoMatch = holiday.date.match(
            /^(\d{4})-(\d{2})-(\d{2})/
        );

        if (isoMatch) {
            return (
                `${isoMatch[1]}-` +
                `${isoMatch[2]}-` +
                `${isoMatch[3]}`
            );
        }

        // German date: DD.MM.YYYY
        const germanMatch = holiday.date.match(
            /^(\d{2})\.(\d{2})\.(\d{4})$/
        );

        if (germanMatch) {
            return (
                `${germanMatch[3]}-` +
                `${germanMatch[2]}-` +
                `${germanMatch[1]}`
            );
        }
    }

    // Separate year, month and day
    if (
        Number.isInteger(holiday.year) &&
        Number.isInteger(holiday.month) &&
        Number.isInteger(holiday.day) &&
        holiday.month >= 1 &&
        holiday.month <= 12 &&
        holiday.day >= 1 &&
        holiday.day <= 31
    ) {
        return getDateKey(
            holiday.year,
            holiday.month - 1,
            holiday.day
        );
    }

    return null;
}


/* ==========================================================================
   7. HOLIDAY NAME
   ========================================================================== */

function getHolidayName(holiday) {
    return (
        holiday?.name ||
        holiday?.localName ||
        holiday?.title ||
        holiday?.label ||
        'Feiertag'
    );
}


/* ==========================================================================
   8. LOAD HOLIDAYS
   ========================================================================== */

export function getHolidaysForCurrentMonth() {
    const year = calendarDate.getFullYear();

    const month = calendarDate.getMonth() + 1;

    const state = getSelectedState();

    try {
        const holidays = getHolidaysForMonth(
            year,
            month,
            state
        );

        return Array.isArray(holidays)
            ? holidays
            : [];

    } catch (error) {
        console.error(
            '[Calendar] Feiertage konnten nicht geladen werden:',
            error
        );

        return [];
    }
}


/* ==========================================================================
   9. CREATE HOLIDAY MAP
   ========================================================================== */

function createHolidayMap(holidays) {
    const map = new Map();

    holidays.forEach(holiday => {
        const key = getHolidayDateKey(holiday);

        if (!key) {
            return;
        }

        if (!map.has(key)) {
            map.set(key, []);
        }

        map.get(key).push(holiday);
    });

    return map;
}


/* ==========================================================================
   10. RENDER WEEKDAY HEADINGS
   ========================================================================== */

function renderWeekdays(container) {
    const referenceDate = new Date(2024, 0, 1);

    for (let index = 0; index < 7; index++) {
        const date = new Date(referenceDate);

        date.setDate(
            referenceDate.getDate() + index
        );

        const weekday = createElement(
            'div',
            'calendar-weekday',
            formatWeekday(date)
        );

        if (index >= 5) {
            weekday.classList.add('weekend');
        }

        container.appendChild(weekday);
    }
}


/* ==========================================================================
   11. RENDER CALENDAR DAYS
   ========================================================================== */

function renderCalendarDays(container, holidayMap) {
    const year = calendarDate.getFullYear();

    const month = calendarDate.getMonth();

    const firstDay = new Date(
        year,
        month,
        1
    );

    const startOffset = (
        firstDay.getDay() -
        CONFIG.firstDayOfWeek +
        7
    ) % 7;

    const startDate = new Date(
        year,
        month,
        1 - startOffset
    );

    const todayKey = getTodayKey();

    for (
        let index = 0;
        index < CONFIG.totalCalendarCells;
        index++
    ) {
        const date = new Date(startDate);

        date.setDate(
            startDate.getDate() + index
        );

        const dayYear = date.getFullYear();

        const dayMonth = date.getMonth();

        const dayNumber = date.getDate();

        const dateKey = getDateKey(
            dayYear,
            dayMonth,
            dayNumber
        );

        const isCurrentMonth = (
            dayYear === year &&
            dayMonth === month
        );

        const isWeekend = (
            date.getDay() === 0 ||
            date.getDay() === 6
        );

        const isToday = dateKey === todayKey;

        const holidays = holidayMap.get(dateKey) || [];

        const day = createElement(
            'div',
            'calendar-day',
            dayNumber
        );

        day.dataset.date = dateKey;

        if (!isCurrentMonth) {
            day.classList.add('outside-month');
        }

        if (isWeekend) {
            day.classList.add('weekend');
        }

        if (isToday) {
            day.classList.add('today');
        }

        if (holidays.length > 0) {
            day.classList.add('holiday');

            const holidayNames = holidays.map(
                getHolidayName
            );

            day.title = holidayNames.join(', ');

            const marker = createElement(
                'span',
                'calendar-holiday-marker'
            );

            day.appendChild(marker);
        }

        const holidayDescription = holidays.length > 0
            ? ', ' + holidays.map(getHolidayName).join(', ')
            : '';

        day.setAttribute(
            'aria-label',
            `${formatDate(date)}${holidayDescription}`
        );

        container.appendChild(day);
    }
}


/* ==========================================================================
   12. RENDER HOLIDAY LIST
   ========================================================================== */

function renderHolidayList(holidays) {
    const container = getElement('holidayList');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const sorted = [...holidays].sort((a, b) => {
        const dateA = getHolidayDateKey(a) || '';

        const dateB = getHolidayDateKey(b) || '';

        return dateA.localeCompare(dateB);
    });

    if (sorted.length === 0) {
        container.appendChild(
            createElement(
                'p',
                'holiday-empty',
                'Keine Feiertage in diesem Monat.'
            )
        );

        return;
    }

    sorted.forEach(holiday => {
        const item = createElement(
            'div',
            'holiday-item'
        );

        const key = getHolidayDateKey(holiday);

        let formattedDate = '--.--.----';

        if (key) {
            const parts = key.split('-').map(Number);

            const date = new Date(
                parts[0],
                parts[1] - 1,
                parts[2]
            );

            formattedDate = formatDate(date);
        }

        const dateElement = createElement(
            'div',
            'holiday-date',
            formattedDate
        );

        const nameElement = createElement(
            'div',
            'holiday-name',
            getHolidayName(holiday)
        );

        item.append(
            dateElement,
            nameElement
        );

        container.appendChild(item);
    });
}


/* ==========================================================================
   13. RENDER CALENDAR
   ========================================================================== */

export function renderCalendar() {
    const grid = getElement('calendarGrid');

    const title = getElement('calendarTitle');

    if (!grid || !title) {
        console.warn(
            '[Calendar] Kalender-HTML-Elemente fehlen.'
        );

        return false;
    }

    title.textContent = formatMonth(calendarDate);

    grid.replaceChildren();

    const holidays = getHolidaysForCurrentMonth();

    const holidayMap = createHolidayMap(holidays);

    renderWeekdays(grid);

    renderCalendarDays(
        grid,
        holidayMap
    );

    renderHolidayList(holidays);

    return true;
}


/* ==========================================================================
   14. MONTH NAVIGATION
   ========================================================================== */

export function previousMonth() {
    calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() - 1,
        1
    );

    return renderCalendar();
}


export function nextMonth() {
    calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() + 1,
        1
    );

    return renderCalendar();
}


export function goToToday() {
    calendarDate = new Date();

    return renderCalendar();
}


/* ==========================================================================
   15. CALENDAR INFORMATION
   ========================================================================== */

export function getCalendarDate() {
    return new Date(calendarDate);
}


export function getCalendarMonthInfo() {
    return {
        year: calendarDate.getFullYear(),

        month: calendarDate.getMonth() + 1,

        title: formatMonth(calendarDate),

        federalState: getSelectedState()
    };
}


/* ==========================================================================
   16. SETTINGS CHANGE
   ========================================================================== */

function handleSettingsChanged() {
    renderCalendar();
}


/* ==========================================================================
   17. INITIALIZATION
   ========================================================================== */

export function initCalendar() {
    if (initialized) {
        return true;
    }

    if (
        !getElement('calendarGrid') ||
        !getElement('calendarTitle')
    ) {
        console.error(
            '[Calendar] Kalender-Elemente nicht gefunden.'
        );

        return false;
    }

    settingsHandler = handleSettingsChanged;

    window.addEventListener(
        'smartstation:settingschanged',
        settingsHandler
    );

    initialized = true;

    renderCalendar();

    console.info(
        '[Calendar] Modul initialisiert.'
    );

    return true;
}


/* ==========================================================================
   18. CLEANUP
   ========================================================================== */

export function destroyCalendar() {
    if (settingsHandler) {
        window.removeEventListener(
            'smartstation:settingschanged',
            settingsHandler
        );
    }

    settingsHandler = null;

    initialized = false;
}


/* ==========================================================================
   END OF calendar.js
   SCHWEINFURT SMART STATION PRO V6
   ========================================================================== */