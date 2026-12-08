/* ==========================================================================
   holidays.js
   SCHWEINFURT SMART STATION PRO V6
   Deutsche gesetzliche Feiertage
   ========================================================================== */

export const GERMAN_STATES = {
    BW: 'Baden-Württemberg',
    BY: 'Bayern',
    BE: 'Berlin',
    BB: 'Brandenburg',
    HB: 'Bremen',
    HH: 'Hamburg',
    HE: 'Hessen',
    MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen',
    NW: 'Nordrhein-Westfalen',
    RP: 'Rheinland-Pfalz',
    SL: 'Saarland',
    SN: 'Sachsen',
    ST: 'Sachsen-Anhalt',
    SH: 'Schleswig-Holstein',
    TH: 'Thüringen'
};

const NATIONAL_HOLIDAYS = [
    { month: 1, day: 1, name: 'Neujahr' },
    { month: 5, day: 1, name: 'Tag der Arbeit' },
    { month: 10, day: 3, name: 'Tag der Deutschen Einheit' },
    { month: 12, day: 25, name: '1. Weihnachtstag' },
    { month: 12, day: 26, name: '2. Weihnachtstag' }
];

const REGIONAL_HOLIDAYS = {
    BW: [
        { month: 1, day: 6, name: 'Heilige Drei Könige' },
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 },
        { month: 11, day: 1, name: 'Allerheiligen' }
    ],

    BY: [
        { month: 1, day: 6, name: 'Heilige Drei Könige' },
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 },
        { month: 11, day: 1, name: 'Allerheiligen' }
    ],

    BE: [
        { month: 3, day: 8, name: 'Internationaler Frauentag' }
    ],

    BB: [
        { month: 10, day: 31, name: 'Reformationstag' },
        { month: 0, day: 0, name: 'Ostersonntag', easterOffset: 0 },
        { month: 0, day: 0, name: 'Pfingstsonntag', easterOffset: 49 }
    ],

    HB: [
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    HH: [
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    HE: [
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 }
    ],

    MV: [
        { month: 3, day: 8, name: 'Internationaler Frauentag' },
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    NI: [
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    NW: [
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 },
        { month: 11, day: 1, name: 'Allerheiligen' }
    ],

    RP: [
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 },
        { month: 11, day: 1, name: 'Allerheiligen' }
    ],

    SL: [
        { month: 6, day: 4, name: 'Fronleichnam', easterOffset: 60 },
        { month: 8, day: 15, name: 'Mariä Himmelfahrt' },
        { month: 11, day: 1, name: 'Allerheiligen' }
    ],

    SN: [
        { month: 10, day: 31, name: 'Reformationstag' },
        { month: 11, day: 0, name: 'Buß- und Bettag', easterOffset: null }
    ],

    ST: [
        { month: 1, day: 6, name: 'Heilige Drei Könige' },
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    SH: [
        { month: 10, day: 31, name: 'Reformationstag' }
    ],

    TH: [
        { month: 9, day: 20, name: 'Weltkindertag' },
        { month: 10, day: 31, name: 'Reformationstag' }
    ]
};

/* --------------------------------------------------------------------------
   Ostersonntag berechnen
   Gregorianischer Kalender
   -------------------------------------------------------------------------- */

export function calculateEaster(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);

    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;

    return new Date(Date.UTC(year, month - 1, day));
}

/* --------------------------------------------------------------------------
   Buß- und Bettag:
   Mittwoch vor dem 23. November
   -------------------------------------------------------------------------- */

function calculateRepentanceDay(year) {
    const date = new Date(Date.UTC(year, 10, 22));

    while (date.getUTCDay() !== 3) {
        date.setUTCDate(date.getUTCDate() - 1);
    }

    return date;
}

/* --------------------------------------------------------------------------
   Datumshilfen
   -------------------------------------------------------------------------- */

function addDays(date, days) {
    const result = new Date(date);

    result.setUTCDate(result.getUTCDate() + days);

    return result;
}

function formatISODate(date) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function createHoliday(date, name, state, regional) {
    return {
        date: formatISODate(date),
        name,
        localName: name,
        state: regional ? state : null,
        regional,
        type: regional ? 'regional' : 'national'
    };
}

function createFixedHoliday(year, month, day, name, state, regional) {
    const date = new Date(Date.UTC(year, month - 1, day));

    return createHoliday(date, name, state, regional);
}

/* --------------------------------------------------------------------------
   Feiertage eines Jahres
   -------------------------------------------------------------------------- */

export function getHolidaysForYear(year, state = 'BY') {
    const selectedState = GERMAN_STATES[state] ? state : 'BY';

    const holidays = [];

    // Bundesweite Feiertage
    NATIONAL_HOLIDAYS.forEach(item => {
        holidays.push(
            createFixedHoliday(
                year,
                item.month,
                item.day,
                item.name,
                selectedState,
                false
            )
        );
    });

    const easter = calculateEaster(year);

    // Karfreitag
    holidays.push(
        createHoliday(
            addDays(easter, -2),
            'Karfreitag',
            selectedState,
            false
        )
    );

    // Ostermontag
    holidays.push(
        createHoliday(
            addDays(easter, 1),
            'Ostermontag',
            selectedState,
            false
        )
    );

    // Christi Himmelfahrt
    holidays.push(
        createHoliday(
            addDays(easter, 39),
            'Christi Himmelfahrt',
            selectedState,
            false
        )
    );

    // Pfingstmontag
    holidays.push(
        createHoliday(
            addDays(easter, 50),
            'Pfingstmontag',
            selectedState,
            false
        )
    );

    // Regionale Feiertage
    const regionalList = REGIONAL_HOLIDAYS[selectedState] || [];

    regionalList.forEach(item => {
        let date;

        if (item.name === 'Buß- und Bettag') {
            date = calculateRepentanceDay(year);
        } else if (typeof item.easterOffset === 'number') {
            date = addDays(easter, item.easterOffset);
        } else {
            date = new Date(
                Date.UTC(year, item.month - 1, item.day)
            );
        }

        holidays.push(
            createHoliday(
                date,
                item.name,
                selectedState,
                true
            )
        );
    });

    // Doppelte Einträge entfernen und sortieren
    const unique = new Map();

    holidays.forEach(holiday => {
        unique.set(holiday.date, holiday);
    });

    return Array.from(unique.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
    );
}

/* --------------------------------------------------------------------------
   Feiertage eines Monats
   month = 1 bis 12
   -------------------------------------------------------------------------- */

export function getHolidaysForMonth(year, month, state = 'BY') {
    if (!Number.isInteger(month) || month < 1 || month > 12) {
        return [];
    }

    return getHolidaysForYear(year, state).filter(holiday => {
        const holidayMonth = Number(holiday.date.slice(5, 7));

        return holidayMonth === month;
    });
}

/* --------------------------------------------------------------------------
   Feiertag für ein bestimmtes Datum
   -------------------------------------------------------------------------- */

export function getHolidayForDate(date, state = 'BY') {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        return null;
    }

    const year = date.getFullYear();
    const key = [
        year,
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');

    return getHolidaysForYear(year, state).find(
        holiday => holiday.date === key
    ) || null;
}

export function isHoliday(date, state = 'BY') {
    return getHolidayForDate(date, state) !== null;
}

/* --------------------------------------------------------------------------
   Nächster Feiertag
   -------------------------------------------------------------------------- */

export function getNextHoliday(fromDate = new Date(), state = 'BY') {
    if (!(fromDate instanceof Date) || Number.isNaN(fromDate.getTime())) {
        return null;
    }

    const todayKey = formatISODate(
        new Date(Date.UTC(
            fromDate.getFullYear(),
            fromDate.getMonth(),
            fromDate.getDate()
        ))
    );

    const currentYear = fromDate.getFullYear();

    const holidays = [
        ...getHolidaysForYear(currentYear, state),
        ...getHolidaysForYear(currentYear + 1, state)
    ];

    return holidays.find(holiday => holiday.date >= todayKey) || null;
}

/* --------------------------------------------------------------------------
   Bundesland prüfen
   -------------------------------------------------------------------------- */

export function getHolidayState(state = 'BY') {
    return GERMAN_STATES[state] ? state : 'BY';
}