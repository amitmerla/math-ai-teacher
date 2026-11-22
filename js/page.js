// What every page shares: the header (stars, streak, AI chip, ניקוד and sound switches)
// and the AI gate. The pages work only with Chrome's built-in AI; without it nothing starts,
// and Mati explains that a stronger computer and an up-to-date Chrome are needed.

import { $, el, toast, pick, rnd } from './util.js';
import { store } from './store.js';
import { mati } from './avatar.js';
import { watchNiqqud, refreshNiqqud, niqqudOn } from './niqqud.js';
import { ai, aiBus, checkAI, downloadAI } from './ai.js';
import { hasVoice, stopSpeaking } from './speech.js';

/* ================================================================ header */

export function refreshStats(bump) {
    for (const [id, key] of [['#stat-stars', 'stars'], ['#stat-streak', 'streak']]) {
        const node = $(id);
        const b = $('b', node);
        if (b.textContent !== String(store.get(key))) {
            b.textContent = store.get(key);
            if (bump) { node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); }
        }
    }
}

function refreshSwitches() {
    $('#sw-niqqud').setAttribute('aria-pressed', String(niqqudOn()));
    $('#sw-sound').textContent = store.get('muted') ? '🔇' : '🔊';
    $('#sw-sound').classList.toggle('off', !!store.get('muted'));
}

$('#sw-niqqud').addEventListener('click', () => { store.set('niqqud', !niqqudOn()); refreshSwitches(); refreshNiqqud(); });
$('#sw-sound').addEventListener('click', () => {
    store.set('muted', !store.get('muted'));
    refreshSwitches();
    if (store.get('muted')) stopSpeaking();
    else if (!hasVoice()) toast('לֹא מָצָאתִי קוֹל בְּעִבְרִית בַּמַּחְשֵׁב הַזֶּה.', { icon: '🔇' });
    else mati.say('אֲנִי שׁוּב מְדַבֵּר!', { feel: 'wave' });
});

const AI_LABEL = {
    checking: 'בּוֹדֵק...', available: 'קוֹרֵא תְּמוּנוֹת', downloadable: 'הוֹרִידוּ אֶת הָעֵינַיִים',
    downloading: 'מוֹרִיד', unavailable: 'בְּלִי קְרִיאַת תְּמוּנוֹת',
};
function refreshAI() {
    const chip = $('#ai-chip');
    chip.dataset.status = ai.status;
    $('.chip-text', chip).textContent = ai.status === 'downloading' ? `${AI_LABEL.downloading} ${Math.round(ai.progress * 100)}%` : AI_LABEL[ai.status];
}
aiBus.addEventListener('change', refreshAI);
$('#ai-chip').addEventListener('click', () => {
    mati.say('הָעֵינַיִים שֶׁלִּי פְּעִילוֹת! הַעֲלוּ תְּמוּנָה שֶׁל הַפִּתְרוֹן, וַאֲנִי אֶקְרָא אוֹתָהּ.', { feel: 'happy' });
});

/* ---------------------------------------------------------------- the AI gate */

// The app works only with Chrome's built-in AI (it reads the photos). Without it, nothing starts:
// Mati explains that a stronger computer and an up-to-date Chrome are needed.
let started = false;
let onReady = () => {};

function gate({ title, text, list, feel, chestSign, actions = [], bar = false }) {
    $('#gate-title').textContent = title;
    $('#gate-text').textContent = text;
    $('#gate-list').hidden = !list;
    $('#gate-list').replaceChildren(...(list ?? []).map(([icon, t]) => el('li', {}, el('span', { text: icon }), el('p', { text: t }))));
    $('#gate-bar').hidden = !bar;
    $('#gate-actions').replaceChildren(...actions);
    $('#gate').dataset.feel = feel;
    mati.say(`${title} ${text}`, { feel, chestSign });
}

function gateUpdate() {
    if (started) return;
    if (ai.status === 'checking') {
        return gate({ title: 'רֶגַע, אֲנִי בּוֹדֵק...', text: 'בּוֹדֵק שֶׁהַמַּחְשֵׁב הַזֶּה יָכוֹל לְהַפְעִיל אֶת הַמּוֹחַ שֶׁלִּי.', feel: 'scan', chestSign: '⏳' });
    }
    if (ai.status === 'available') return open();
    if (ai.status === 'downloadable') {
        return gate({
            title: 'כִּמְעַט מוּכָנִים!', feel: 'wave', chestSign: '⬇️',
            text: 'צָרִיךְ לְהוֹרִיד פַּעַם אַחַת אֶת הַמּוֹחַ שֶׁלִּי לַמַּחְשֵׁב. זֶה לוֹקֵחַ כַּמָּה דַּקּוֹת.',
            actions: [el('button', { class: 'btn primary big', type: 'button', text: 'הוֹרִידוּ אֶת הַמּוֹחַ שֶׁל מַתִּי ⬇️', onclick: () => downloadAI() })],
        });
    }
    if (ai.status === 'downloading') {
        $('#gate-bar i').style.width = `${Math.round(ai.progress * 100)}%`;
        if ($('#gate').dataset.feel === 'think') return;
        return gate({ title: 'מוֹרִיד...', text: 'הַמּוֹחַ שֶׁלִּי יוֹרֵד לַמַּחְשֵׁב. אַל תִּסְגְּרוּ אֶת הַדַּף.', feel: 'think', chestSign: '⬇️', bar: true });
    }
    gate({
        title: 'אוֹי, הַמַּחְשֵׁב הַזֶּה לֹא מַתְאִים לִי', feel: 'oops', chestSign: '!',
        text: 'כְּדֵי שֶׁאוּכַל לִקְרוֹא אֶת הַפִּתְרוֹנוֹת שֶׁלָּכֶם, אֲנִי צָרִיךְ מַחְשֵׁב נַיָּד חָזָק יוֹתֵר, עִם דַּפְדְּפָן כְּרוֹם מְעוּדְכָּן לַגִּרְסָה הָאַחֲרוֹנָה. בַּקְּשׁוּ עֶזְרָה מֵהוֹרֶה.',
        list: [
            ['💻', 'מַחְשֵׁב חָזָק: לְפָחוֹת 16GB זִכָּרוֹן, אוֹ כַּרְטִיס מָסָךְ עִם יוֹתֵר מִ-4GB.'],
            ['🌐', 'דַּפְדְּפָן Google Chrome, מְעוּדְכָּן לַגִּרְסָה הָאַחֲרוֹנָה.'],
            ['💾', 'לְפָחוֹת 22GB מָקוֹם פָּנוּי בַּדִּיסְק.'],
        ],
        actions: [el('button', { class: 'btn ghost', type: 'button', text: '🔄 בִּדְקוּ שׁוּב', onclick: () => { ai.status = 'checking'; gateUpdate(); checkAI(); } })],
    });
}
aiBus.addEventListener('change', gateUpdate);

function open() {
    if (started) return;
    started = true;
    $('#gate').hidden = true;
    $('#top-side').hidden = false;
    onReady();
}

/** Math symbols drifting in the background. */
function floaters() {
    $('#floaters')?.append(...Array.from({ length: 22 }, (_, i) => el('span', {
        text: pick(['½', '×', '¾', '÷', '+', '=', '⅓', '⅖', '%', '7', '3']),
        style: { left: `${rnd(0, 100)}%`, '--d': `${rnd(18, 40)}s`, '--delay': `${-rnd(0, 40)}s`, '--s': `${rnd(18, 54)}px`, '--r': `${rnd(-40, 40)}deg`, '--o': (rnd(6, 16) / 100).toFixed(2), '--h': i * 37 % 360 },
    })));
}

/** Set up the header and the gate; `ready` runs once the built-in AI is available. */
export function startPage(ready) {
    onReady = ready;
    floaters();
    watchNiqqud();
    refreshSwitches();
    refreshStats();
    refreshAI();
    mati.moveTo($('#gate-mati'));
    gateUpdate();
    checkAI();
}
