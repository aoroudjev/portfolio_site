const main = document.getElementById('main');
const sidebar = document.getElementById('left-bar');
const links = document.querySelectorAll('.navbar a');
const routes = new Map();

// Use the HTML filenames as routes and keep navigation in the current page.
for (const link of links) {
    const section = link.pathname.split('/').pop().replace(/\.html$/, '');
    routes.set(section, link.href);
    link.href = '#' + section;
}

const sections = [...routes.keys()];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let request;
let transition;
let enterAtEnd;

// Animate only the content, keeping both navigation bars interactive.
function slide(offset, entering) {
    transition = main.animate([
        { opacity: 0, transform: `translateY(${offset}px)` },
        { opacity: 1, transform: 'none' }
    ], {
        duration: entering ? 190 : 110,
        direction: entering ? 'normal' : 'reverse',
        easing: 'ease-out'
    });
}

async function fetchSection(url, signal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    // Resolve paths relative to the section before the browser starts loading images.
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    for (const image of template.content.querySelectorAll('img[src]')) {
        image.src = new URL(image.getAttribute('src'), response.url).href;
    }
    for (const link of template.content.querySelectorAll('a[href]')) {
        const href = new URL(link.getAttribute('href'), response.url).href;
        const section = sections.find(name => routes.get(name) === href);
        link.href = section ? '#' + section : href;
    }
    return template.content;
}

async function loadSection() {
    const hash = location.hash.slice(1);
    const section = routes.has(hash) ? hash : 'home';
    const fromBelow = section === enterAtEnd;
    enterAtEnd = null;
    request?.abort();
    transition?.cancel();
    request = new AbortController();
    const { signal } = request;

    for (const link of links) {
        if (link.hash === '#' + section) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    }

    main.setAttribute('aria-busy', 'true');

    try {
        const content = await fetchSection(routes.get(section), signal);
        if (signal.aborted) return;

        // Keep the current section visible until the next one is ready.
        const previous = main.firstElementChild?.id;
        const animate = previous && !reducedMotion.matches;
        const offset = sections.indexOf(section) < sections.indexOf(previous) ? -16 : 16;
        if (animate) {
            slide(-offset, false);
            await transition.finished;
            if (signal.aborted) return;
        }

        main.replaceChildren(content);
        window.scrollTo({ top: fromBelow ? document.scrollingElement.scrollHeight : 0, behavior: 'instant' });
        if (animate) slide(offset, true);

        if (section === 'home') {
            const { startTypewriter } = await import('./typewriter.js');
            if (!signal.aborted) startTypewriter(main.querySelector('#auto-type'), signal);
        }
    } catch (error) {
        if (signal.aborted) return;
        console.error('Could not load section', section, error);
        main.innerHTML = '<div class="container" role="alert">Could not load this section. <button>Retry</button></div>';
        main.querySelector('button').addEventListener('click', loadSection);
    } finally {
        if (!signal.aborted) main.removeAttribute('aria-busy');
    }
}

function atEdge(direction) {
    const { scrollTop, scrollHeight, clientHeight } = document.scrollingElement;
    return direction < 0 ? scrollTop <= 1 : scrollTop + clientHeight >= scrollHeight - 1;
}

function moveSection(direction) {
    if (main.hasAttribute('aria-busy')) return false;
    const current = sections.indexOf(main.firstElementChild?.id);
    const next = sections[current + direction];
    if (current < 0 || !next) return false;
    enterAtEnd = direction < 0 ? next : null;
    location.hash = next;
    return true;
}

function canScrollPage(event) {
    // Let a short window's scrollable sidebar and pinch zoom work normally.
    if (sidebar.contains(event.target) && sidebar.scrollHeight > sidebar.clientHeight) return false;
    return !window.visualViewport || window.visualViewport.scale <= 1;
}

// Let a scroll finish before accepting a new gesture at either edge.
const gesturePause = 350;
const wheelThreshold = 160;
const swipeThreshold = 100;
let lastScroll = -Infinity;
window.addEventListener('scroll', event => {
    lastScroll = event.timeStamp;
}, { passive: true });

let wheel;
window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    if (!canScrollPage(event)) return;
    if (!wheel || event.timeStamp - wheel.last > gesturePause) {
        wheel = {
            startedAtEdge: event.timeStamp - lastScroll > gesturePause && atEdge(event.deltaY),
            distance: 0,
            handled: false
        };
    }
    wheel.last = event.timeStamp;
    if (!wheel.startedAtEdge) return;
    if (wheel.handled) {
        event.preventDefault();
        return;
    }
    if (!atEdge(event.deltaY)) return;

    const unit = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? 16 : window.innerHeight;
    wheel.distance += event.deltaY * unit;
    if (Math.abs(wheel.distance) >= wheelThreshold && moveSection(Math.sign(wheel.distance))) {
        wheel.handled = true;
        event.preventDefault();
    }
}, { passive: false });

// A swipe that starts within a long section should only scroll that section.
let swipe;
window.addEventListener('touchstart', event => {
    swipe = null;
    if (event.touches.length !== 1 || !canScrollPage(event) || event.timeStamp - lastScroll <= gesturePause) return;
    const { clientX, clientY } = event.touches[0];
    swipe = { clientX, clientY, top: atEdge(-1), bottom: atEdge(1) };
}, { passive: true });

window.addEventListener('touchend', event => {
    if (!swipe) return;
    const { clientX, clientY } = event.changedTouches[0];
    const dy = swipe.clientY - clientY;
    const startedAtEdge = dy > 0 ? swipe.bottom : swipe.top;
    if (startedAtEdge && Math.abs(dy) >= swipeThreshold && Math.abs(dy) > Math.abs(swipe.clientX - clientX)) {
        moveSection(Math.sign(dy));
    }
    swipe = null;
}, { passive: true });

window.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = { PageDown: 1, PageUp: -1 }[event.key];
    if (direction && atEdge(direction) && canScrollPage(event) && moveSection(direction)) {
        event.preventDefault();
    }
});

window.addEventListener('hashchange', loadSection);
void loadSection();
