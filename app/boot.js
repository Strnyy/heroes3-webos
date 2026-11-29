'use strict';
/* Heroes III (homm3-engine) on LG webOS: single-threaded WebAssembly engine.
   Game files are read in blocks straight from the app package, never copied into memory. */

const byId = id => document.getElementById(id);
const canvas = byId('canvas');
const statusLine = byId('status');
const cover = byId('cover');
const startButton = byId('start');

const pageSize = 256 * 1024;
const maxPages = 48;
const pages = new Map();

function fail(message) {
    cover.hidden = false;
    statusLine.textContent = message;
    startButton.hidden = false;
    startButton.textContent = 'Restart';
    startButton.onclick = () => location.reload();
}

// Synchronous ranged XHR works on file:// and http. The engine reads files
// synchronously (fread), so block reads have to be synchronous too.
function readPage(url, size, offset) {
    const key = url + ':' + offset;
    let page = pages.get(key);
    if (page) {
        pages.delete(key);
        pages.set(key, page);
        return page;
    }
    const end = Math.min(size, offset + pageSize);
    const request = new XMLHttpRequest();
    request.open('GET', url, false);
    request.setRequestHeader('Range', 'bytes=' + offset + '-' + (end - 1));
    request.overrideMimeType('text/plain; charset=x-user-defined');
    request.send();
    const text = request.responseText;
    if (text.length !== end - offset) throw new Error('Read error ' + url + ' (' + request.status + ', ' + text.length + ' B)');
    page = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) page[i] = text.charCodeAt(i) & 255;
    pages.set(key, page);
    if (pages.size > maxPages) pages.delete(pages.keys().next().value);
    return page;
}

function mountLazy(FS, url, path, size) {
    const slash = path.lastIndexOf('/');
    FS.createDataFile(path.slice(0, slash), path.slice(slash + 1), [], true, true);
    const node = FS.lookupPath(path).node;
    node.usedBytes = size;
    node.stream_ops = {
        ...node.stream_ops,
        read(stream, buffer, at, length, position) {
            const wanted = Math.max(0, Math.min(length, size - position));
            let done = 0;
            while (done < wanted) {
                const offset = Math.floor(position / pageSize) * pageSize;
                const page = readPage(url, size, offset);
                const begin = position - offset;
                const count = Math.min(wanted - done, page.length - begin);
                buffer.set(page.subarray(begin, begin + count), at + done);
                done += count;
                position += count;
            }
            return done;
        },
        write() { throw new FS.ErrnoError(69); }, // EROFS: original game data is read-only
        mmap() { throw new FS.ErrnoError(43); }
    };
}

function readWhole(url) {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('GET', url);
        request.responseType = 'arraybuffer';
        request.onload = () => request.response ? resolve(request.response) : reject(new Error(url));
        request.onerror = () => reject(new Error('Cannot load ' + url));
        request.send();
    });
}

// Music: music.js requests /api/music; serve it from the package.
window.homm3Assets = {
    async fetch(url) {
        const query = new URL(url, 'http://local/');
        const name = query.searchParams.get('name') || '';
        const entry = query.pathname === '/api/music' ? gameFiles.music[name.toLowerCase()] : null;
        if (!entry) return new Response(null, {status: 404});
        return new Response(await readWhole(entry.url));
    }
};
window.homm3VideoNames = new Set();

let running = false;
window.Module = {
    canvas,
    locateFile: name => name,
    print: text => console.log('[engine]', text),
    printErr: text => console.warn('[engine]', text),
    onAbort: text => fail('Engine error: ' + text),
    onRuntimeInitialized() {
        statusLine.textContent = 'Ready';
        startButton.disabled = false;
        startButton.hidden = false;
        startButton.focus();
    }
};

async function prepareAndRun() {
    if (running) return;
    running = true;
    startButton.disabled = true;
    statusLine.textContent = 'Preparing files…';
    window.homm3Music?.unlock();
    const FS = Module.FS;
    FS.mkdir('/runtime');
    for (const dir of ['data', 'maps', 'games', 'random_maps']) FS.mkdir('/runtime/' + dir);
    try {
        const prefs = localStorage.getItem('homm3.preferences.v1');
        if (prefs && prefs.length <= 1048576) FS.writeFile('/runtime/preferences.dat', prefs);
    } catch {}
    for (const file of gameFiles.archives) mountLazy(FS, file.url, '/runtime/data/' + file.name.toLowerCase(), file.size);
    for (const file of gameFiles.maps) mountLazy(FS, file.url, '/runtime/maps/' + file.name, file.size);
    FS.mount(Module.IDBFS, {}, '/runtime/games');
    await new Promise((resolve, reject) => FS.syncfs(true, error => error ? reject(error) : resolve()));
    window.homm3Music?.configure(Object.values(gameFiles.music).map(entry => entry.name));
    cover.hidden = true;
    canvas.focus();
    Module.callMain(['/runtime']);
}

startButton.onclick = () => prepareAndRun().catch(error => fail(String(error.message || error)));

let saveQueue = Promise.resolve();
window.addEventListener('homm3-save', () => {
    saveQueue = saveQueue.catch(() => {}).then(() => new Promise((resolve, reject) =>
        Module.FS.syncfs(false, error => error ? reject(error) : resolve())));
    saveQueue.catch(error => console.error('Saving to IndexedDB failed', error));
});
window.addEventListener('homm3-engine-error', event => fail(String(event.detail)));
window.addEventListener('homm3-exit', () => fail('The game has exited.'));
canvas.addEventListener('contextmenu', event => event.preventDefault());
window.addEventListener('error', event => { if (event.message) console.error(event.message); });
