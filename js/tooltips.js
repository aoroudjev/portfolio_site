const tooltip = document.getElementById('link-tooltip');
const topBar = document.getElementById('top-bar');
let keyboardLink;

function showTooltip(event) {
    const link = event.target.closest('a[aria-description]');
    if (!link || event.pointerType === 'touch') return;
    if (event.type === 'focusin' && !link.matches(':focus-visible')) return;

    keyboardLink = event.type === 'focusin' ? link : null;
    tooltip.textContent = link.getAttribute('aria-description');
    positionTooltip(link, event.clientY);
}

function positionTooltip(link, pointerY) {
    // An inline link can wrap across two lines.
    const lines = Array.from(link.getClientRects());
    const box = lines.find(line => pointerY >= line.top && pointerY < line.bottom) || lines[0];
    const headerBottom = topBar.offsetHeight;
    if (!box || box.top >= window.innerHeight || (box.bottom <= headerBottom && !topBar.contains(link))) {
        tooltip.hidden = true;
        return;
    }

    tooltip.hidden = false;
    const { width, height } = tooltip.getBoundingClientRect();
    const gap = 10;

    if (link.closest('#left-bar')) {
        const top = box.top + (box.height - height) / 2;
        tooltip.dataset.arrow = 'left';
        tooltip.style.left = box.right + gap + 'px';
        tooltip.style.top = Math.max(0, Math.min(top, window.innerHeight - height)) + 'px';
        return;
    }

    // Keep the label on screen and the arrow aimed at the link.
    const center = box.left + box.width / 2;
    const left = Math.max(8, Math.min(center - width / 2, document.documentElement.clientWidth - width - 8));
    const above = box.top - height - gap;
    const below = above < headerBottom;
    // A first-row hint must not point at the second row.
    if (box.bottom < headerBottom) {
        delete tooltip.dataset.arrow;
    } else {
        tooltip.dataset.arrow = below ? 'top' : 'bottom';
    }
    tooltip.style.left = left + 'px';
    tooltip.style.top = (below ? Math.max(box.bottom, headerBottom) + gap : above) + 'px';
    tooltip.style.setProperty('--arrow-x', center - left + 'px');
}

function hideTooltip() {
    keyboardLink = null;
    if (!tooltip.hidden) tooltip.hidden = true;
}

// Delegate once so newly fetched sections work without rebinding listeners.
document.addEventListener('pointerover', showTooltip);
document.addEventListener('focusin', showTooltip);
document.addEventListener('pointerout', () => {
    if (!keyboardLink) hideTooltip();
});
document.addEventListener('pointerdown', hideTooltip);
document.addEventListener('focusout', hideTooltip);
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideTooltip();
});
window.addEventListener('scroll', () => {
    // Tab can focus a link before the browser scrolls it into view.
    if (keyboardLink) positionTooltip(keyboardLink);
    else hideTooltip();
}, true);
window.addEventListener('resize', hideTooltip);
window.addEventListener('hashchange', hideTooltip);
