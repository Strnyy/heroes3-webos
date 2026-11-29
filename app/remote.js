'use strict';
/* Magic Remote: the pointer is the mouse. Long OK (> 0.5 s) = right button
   (Heroes info popups), Back = Escape, colour keys = game hotkeys. */
(() => {
    const canvas = document.getElementById('canvas');
    const synthetic = new WeakSet();
    const colorKeys = {403: 'e', 404: 'h', 405: 'k', 406: 'c'}; // end turn, next hero, kingdom overview, spell book
    let press = null;
    let last = {x: 0, y: 0};

    function mouse(type, button, buttons) {
        const event = new MouseEvent(type, {bubbles: true, cancelable: true, button, buttons,
            clientX: last.x, clientY: last.y});
        synthetic.add(event);
        canvas.dispatchEvent(event);
    }

    function key(name, code) {
        for (const type of ['keydown', 'keyup']) {
            const event = new KeyboardEvent(type, {key: name, code, keyCode: name.length === 1 ? name.toUpperCase().charCodeAt(0) : 27,
                bubbles: true, cancelable: true});
            synthetic.add(event);
            canvas.dispatchEvent(event);
        }
    }

    window.addEventListener('mousemove', event => { last = {x: event.clientX, y: event.clientY}; }, true);

    // OK on the Magic Remote arrives as a left mouse button. Hold it back until
    // we know whether it is a short press (click) or a long one (right button).
    canvas.addEventListener('mousedown', event => {
        if (synthetic.has(event) || event.button !== 0) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        last = {x: event.clientX, y: event.clientY};
        const state = {right: false};
        state.timer = setTimeout(() => { state.right = true; mouse('mousedown', 2, 2); }, 500);
        press = state;
    }, true);
    window.addEventListener('mouseup', event => {
        if (synthetic.has(event) || event.button !== 0 || !press) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        const state = press;
        press = null;
        clearTimeout(state.timer);
        if (state.right) mouse('mouseup', 2, 0);
        else { mouse('mousedown', 0, 1); setTimeout(() => mouse('mouseup', 0, 0), 60); }
    }, true);

    window.addEventListener('keydown', event => {
        if (synthetic.has(event)) return;
        if (event.keyCode === 461) { // Back
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!event.repeat) key('Escape', 'Escape');
        } else if (colorKeys[event.keyCode]) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!event.repeat) key(colorKeys[event.keyCode], 'Key' + colorKeys[event.keyCode].toUpperCase());
        }
    }, true);
})();
