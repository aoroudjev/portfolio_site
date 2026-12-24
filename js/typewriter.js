// Edit the phrases and timings here. All delays are in milliseconds.
const phrases = [
    'learner.',
    'programmer.',
    'creative thinker.',
    'bioinformatician.',
    'biochemist.',
    'hard worker.',
    'good friend.',
    'swimmer.',
    'team player.',
    'designer.',
    'data analyst.',
    '....'
].filter(Boolean);

const typeDelay = 100;
const eraseDelay = 50;
const pauseAfterWord = 1000;
const pauseAfterErase = 1000;

export function startTypewriter(target, signal) {
    if (!phrases.length || signal?.aborted) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        target.textContent = phrases[0];
        return;
    }

    let index = 0;
    let length = 0;
    let erasing = false;
    let timer;

    function tick() {
        const phrase = phrases[index];
        length += erasing ? -1 : 1;
        target.textContent = phrase.slice(0, length);

        let delay = erasing ? eraseDelay : typeDelay;
        const full = length === phrase.length;
        const empty = length === 0;
        if (full) {
            erasing = true;
            delay = pauseAfterWord;
        } else if (length === 0) {
            erasing = false;
            index = (index + 1) % phrases.length;
            delay = pauseAfterErase;
        }

        target.toggleAttribute('data-paused', full || empty);
        timer = setTimeout(tick, delay);
    }

    tick();
    signal?.addEventListener('abort', () => clearTimeout(timer), {once: true});
}
