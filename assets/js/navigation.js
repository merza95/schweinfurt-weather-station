/* ==========================================================================
   navigation.js
   SCHWEINFURT SMART STATION PRO V6

   SMART TV REMOTE NAVIGATION
   Amazon Fire TV Stick 4K
   Compatible with keyboard and remote control.

   Features:
   - Arrow navigation
   - OK / Enter selection
   - Back navigation
   - Focus memory
   - Spatial navigation
   - Search input protection
   - Smart focus management
   ========================================================================== */


/* ==========================================================================
   1. SELECTABLE ELEMENTS
   ========================================================================== */

const SELECTABLE = [
    'button:not(:disabled)',
    'a[href]',
    'input:not(:disabled)',
    'select:not(:disabled)',
    'textarea:not(:disabled)',
    '[data-focus]',
    '[tabindex]:not([tabindex="-1"])'
].join(',');


/* ==========================================================================
   2. STATE
   ========================================================================== */

let currentScreen = null;

let getScreenCallback = null;

let backCallback = null;

let initialized = false;

let lastFocused = new WeakMap();

let lastBackTime = 0;


/* ==========================================================================
   3. KEY DEFINITIONS
   ========================================================================== */

const DIRECTIONS = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right'
};


const KEY_CODES = {
    19: 'up',
    20: 'down',
    21: 'left',
    22: 'right'
};


const BACK_KEYS = [
    'Escape',
    'Backspace',
    'BrowserBack',
    'GoBack'
];


const BACK_CODES = [
    4,
    8,
    27,
    10009
];


const OK_KEYS = [
    'Enter',
    ' ',
    'Select',
    'NumpadEnter'
];


const OK_CODES = [
    13,
    23,
    66
];


/* ==========================================================================
   4. ACTIVE SCREEN
   ========================================================================== */

function getActiveScreen() {

    if (typeof getScreenCallback === 'function') {

        const screen = getScreenCallback();

        if (screen) {
            return screen;
        }
    }

    return document.querySelector('.screen.active');
}


/* ==========================================================================
   5. VISIBILITY CHECK
   ========================================================================== */

function isVisible(element) {

    if (
        !element ||
        !element.isConnected
    ) {
        return false;
    }

    if (
        element.closest(
            '[hidden], [inert], [aria-hidden="true"]'
        )
    ) {
        return false;
    }

    if (element.disabled) {
        return false;
    }

    const style = window.getComputedStyle(element);

    if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse'
    ) {
        return false;
    }

    const rect = element.getBoundingClientRect();

    return (
        rect.width > 0 &&
        rect.height > 0
    );
}


/* ==========================================================================
   6. GET FOCUSABLE ELEMENTS
   ========================================================================== */

function getFocusableElements(screen) {

    if (!screen) {
        return [];
    }

    return Array.from(
        screen.querySelectorAll(SELECTABLE)
    ).filter(element => {

        return (
            isVisible(element) &&
            element.tabIndex >= 0
        );

    });
}


/* ==========================================================================
   7. REMEMBER FOCUS
   ========================================================================== */

function rememberFocus(screen, element) {

    if (
        !screen ||
        !element
    ) {
        return;
    }

    lastFocused.set(
        screen,
        element
    );
}


/* ==========================================================================
   8. SAFE FOCUS
   ========================================================================== */

export function focusElement(element) {

    if (
        !element ||
        !isVisible(element)
    ) {
        return false;
    }

    try {

        element.focus({
            preventScroll: true
        });

    } catch (error) {

        try {

            element.focus();

        } catch (focusError) {

            console.warn(
                '[Navigation] Focus failed:',
                focusError
            );

            return false;
        }
    }

    return document.activeElement === element;
}


/* ==========================================================================
   9. FOCUS SCREEN
   ========================================================================== */

export function focusScreen(screen) {

    if (typeof screen === 'string') {

        screen = document.getElementById(screen);

    }

    if (!screen) {
        return false;
    }

    currentScreen = screen;

    const elements = getFocusableElements(screen);

    /*
       No selectable elements:
       Focus the screen itself.
    */

    if (!elements.length) {

        screen.setAttribute(
            'tabindex',
            '-1'
        );

        try {

            screen.focus({
                preventScroll: true
            });

        } catch (error) {

            screen.focus();

        }

        return true;
    }


    /*
       Restore previous focus.
    */

    const previous = lastFocused.get(screen);

    if (
        previous &&
        elements.includes(previous)
    ) {

        return focusElement(previous);
    }


    /*
       Preferred focus order:
       1. autofocus
       2. data-focus
       3. first available element
    */

    const preferred =

        elements.find(element =>
            element.hasAttribute('autofocus')
        ) ||

        elements.find(element =>
            element.hasAttribute('data-focus')
        ) ||

        elements[0];


    return focusElement(preferred);
}


/* ==========================================================================
   10. GET DIRECTION
   ========================================================================== */

function getDirection(event) {

    return (
        DIRECTIONS[event.key] ||
        KEY_CODES[event.keyCode] ||
        null
    );

}


/* ==========================================================================
   11. SPATIAL NAVIGATION
   ========================================================================== */

function navigate(direction) {

    const screen = getActiveScreen();

    if (!screen) {
        return false;
    }

    const elements = getFocusableElements(screen);

    if (!elements.length) {
        return false;
    }

    let current = document.activeElement;


    /*
       If current focus is outside the active screen,
       focus the screen first.
    */

    if (!elements.includes(current)) {

        focusScreen(screen);

        current = document.activeElement;

        if (!elements.includes(current)) {
            return false;
        }
    }


    const currentRect = current.getBoundingClientRect();

    const currentX =
        currentRect.left +
        currentRect.width / 2;

    const currentY =
        currentRect.top +
        currentRect.height / 2;


    let bestElement = null;

    let bestScore = Infinity;


    for (const candidate of elements) {

        if (candidate === current) {
            continue;
        }

        const rect = candidate.getBoundingClientRect();

        const x =
            rect.left +
            rect.width / 2;

        const y =
            rect.top +
            rect.height / 2;

        const dx = x - currentX;

        const dy = y - currentY;


        let primary;

        let secondary;


        switch (direction) {

            case 'up':

                if (dy >= -1) {
                    continue;
                }

                primary = Math.abs(dy);

                secondary = Math.abs(dx);

                break;


            case 'down':

                if (dy <= 1) {
                    continue;
                }

                primary = Math.abs(dy);

                secondary = Math.abs(dx);

                break;


            case 'left':

                if (dx >= -1) {
                    continue;
                }

                primary = Math.abs(dx);

                secondary = Math.abs(dy);

                break;


            case 'right':

                if (dx <= 1) {
                    continue;
                }

                primary = Math.abs(dx);

                secondary = Math.abs(dy);

                break;


            default:

                continue;

        }


        /*
           Spatial score:
           Primary distance has priority.
           Secondary distance helps choose
           the closest element in the same direction.
        */

        const score =
            primary + secondary * 2.2;


        if (score < bestScore) {

            bestScore = score;

            bestElement = candidate;

        }

    }


    if (bestElement) {

        rememberFocus(
            screen,
            current
        );

        focusElement(bestElement);

        return true;
    }

    return false;
}


/* ==========================================================================
   12. INPUT PROTECTION
   ========================================================================== */

function isTextInput(element) {

    if (!element) {
        return false;
    }

    const tag = element.tagName;

    return (

        tag === 'INPUT' ||

        tag === 'TEXTAREA' ||

        element.isContentEditable

    );
}


function inputOwnsArrow(event) {

    const element = document.activeElement;

    if (!isTextInput(element)) {
        return false;
    }

    /*
       Left and Right arrows must remain available
       for moving the text cursor.
    */

    if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.keyCode === 21 ||
        event.keyCode === 22
    ) {
        return true;
    }

    return false;
}


/* ==========================================================================
   13. OK BUTTON
   ========================================================================== */

function handleOK(event) {

    const element = document.activeElement;

    if (!element) {
        return;
    }

    /*
       Text fields must keep their native behavior.
    */

    if (isTextInput(element)) {
        return;
    }


    /*
       Native buttons and links already support Enter.
    */

    if (
        element.tagName === 'BUTTON' ||
        element.tagName === 'A'
    ) {
        return;
    }


    /*
       Custom selectable elements.
    */

    if (element.hasAttribute('data-focus')) {

        if (typeof element.click === 'function') {

            element.click();

            event.preventDefault();

        }
    }

}


/* ==========================================================================
   14. BACK BUTTON
   ========================================================================== */

function dispatchBack(event) {

    const activeElement = document.activeElement;


    /*
       Backspace must work normally inside text fields.
       This allows the user to delete search text.
    */

    if (
        event.key === 'Backspace' &&
        isTextInput(activeElement)
    ) {
        return;
    }


    /*
       Prevent repeated Back events.
    */

    const now = Date.now();

    if (now - lastBackTime < 350) {

        event.preventDefault();

        event.stopPropagation();

        return;
    }

    lastBackTime = now;


    event.preventDefault();

    event.stopPropagation();


    if (typeof backCallback === 'function') {

        backCallback();

    }

}


/* ==========================================================================
   15. KEYBOARD HANDLER
   ========================================================================== */

function onKeyDown(event) {

    const direction = getDirection(event);


    /*
       ARROW KEYS
    */

    if (direction) {

        if (inputOwnsArrow(event)) {
            return;
        }

        const moved = navigate(direction);

        /*
           Prevent page scrolling even when there is
           no selectable element in that direction.
        */

        event.preventDefault();

        if (moved) {

            event.stopPropagation();

        }

        return;
    }


    /*
       BACK BUTTON
    */

    if (

        BACK_KEYS.includes(event.key) ||

        BACK_CODES.includes(event.keyCode)

    ) {

        dispatchBack(event);

        return;
    }


    /*
       OK BUTTON
    */

    if (

        OK_KEYS.includes(event.key) ||

        OK_CODES.includes(event.keyCode)

    ) {

        /*
           Space should not activate random elements.
        */

        if (
            event.key === ' ' &&
            document.activeElement?.tagName !== 'BUTTON'
        ) {
            return;
        }

        handleOK(event);

    }

}


/* ==========================================================================
   16. FOCUS TRACKING
   ========================================================================== */

function onFocusIn(event) {

    const screen = getActiveScreen();

    if (!screen) {
        return;
    }

    if (!screen.contains(event.target)) {
        return;
    }

    rememberFocus(
        screen,
        event.target
    );

}


/* ==========================================================================
   17. CLICK SUPPORT
   ========================================================================== */

function onClick(event) {

    const screen = getActiveScreen();

    if (!screen) {
        return;
    }

    const target = event.target;

    if (!(target instanceof Element)) {
        return;
    }

    const element = target.closest(SELECTABLE);

    if (
        !element ||
        !screen.contains(element)
    ) {
        return;
    }

    focusElement(element);

}


/* ==========================================================================
   18. INITIALIZATION
   ========================================================================== */

export function initNavigation(options = {}) {

    /*
       Avoid duplicate event listeners.
    */

    if (initialized) {

        destroyNavigation();

    }


    getScreenCallback =

        typeof options.getScreen === 'function'

            ? options.getScreen

            : null;


    backCallback =

        typeof options.onBack === 'function'

            ? options.onBack

            : null;


    lastFocused = new WeakMap();

    lastBackTime = 0;

    initialized = true;


    document.addEventListener(
        'keydown',
        onKeyDown,
        true
    );


    document.addEventListener(
        'focusin',
        onFocusIn
    );


    document.addEventListener(
        'click',
        onClick,
        true
    );


    console.info(
        '[Navigation] Remote navigation initialized.'
    );

    return true;

}


/* ==========================================================================
   19. DESTROY
   ========================================================================== */

export function destroyNavigation() {

    if (!initialized) {
        return;
    }


    document.removeEventListener(
        'keydown',
        onKeyDown,
        true
    );


    document.removeEventListener(
        'focusin',
        onFocusIn
    );


    document.removeEventListener(
        'click',
        onClick,
        true
    );


    currentScreen = null;

    getScreenCallback = null;

    backCallback = null;

    lastFocused = new WeakMap();

    lastBackTime = 0;

    initialized = false;


    console.info(
        '[Navigation] Remote navigation destroyed.'
    );

}


/* ==========================================================================
   END OF navigation.js
   SCHWEINFURT SMART STATION PRO V6
   ========================================================================== */