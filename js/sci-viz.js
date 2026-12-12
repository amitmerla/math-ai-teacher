// Science pictures: energy cards, flow diagrams (with slots for questions), station chains,
// generator, compass, wind turbine, nature scenes, energy label, station table.
// All animated with CSS (see "science" in css/app.css).

import { el } from './util.js';
import { E, FLOWS, STATIONS, linkWord } from './sci-data.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    n.append(...kids.flat().filter(Boolean));
    return n;
};

export function sciViz(v) {
    if (!v) return null;
    const make = { types, renew, flow: f => flowView(FLOWS[f.id]).root, chain, nature, compass, generator, turbine, stations, label }[v.type];
    return make ? el('div', { class: `viz sv-${v.type}` }, make(v)) : null;
}

/* ---------------------------------------------------------------- energy cards */

function types({ only }) {
    return el('div', { class: 'e-grid' }, Object.entries(E).map(([k, e], i) => el('div', {
        class: `e-card e-${k} ${only && !only.includes(k) ? 'dim' : ''}`, style: { '--k': i },
    }, el('span', { class: 'e-icon', text: e.icon }), el('b', { text: e.short }))));
}

function renew() {
    const col = (title, icon, items, cls) => el('div', { class: `rn-col ${cls}` },
        el('h4', {}, el('span', { text: icon }), ' ', title),
        el('div', { class: 'rn-items' }, items.map(([i, t], k) => el('div', { class: 'rn-item', style: { '--k': k } }, el('span', { text: i }), el('small', { text: t })))));
    return el('div', { class: 'rn' },
        col('מִתְחַדְּשִׁים', '♻️', [['☀️', 'שֶׁמֶשׁ'], ['🌬️', 'רוּחַ'], ['🌊', 'מַיִם זוֹרְמִים']], 'good'),
        col('מִתְכַּלִּים', '⏳', [['⚫', 'פֶּחָם'], ['🛢️', 'נֵפְט'], ['🔥', 'גָּז טִבְעִי']], 'bad'));
}

/* ---------------------------------------------------------------- flow diagram */

/**
 * A flow of energy, right to left. Options:
 *   blanks: node indexes shown as empty slots (waste nodes come after the main ones)
 *   at: the arrow to mark with "?" (link questions)
 * Returns { root, slots: [{ idx, el, fill(key), clear() }] }.
 */
export function flowView(f, { blanks = [], at = null } = {}) {
    const slots = [];
    const node = (t, where, idx, waste = false) => {
        const blank = blanks.includes(idx);
        const box = el('div', { class: `fl-node ${waste ? 'waste' : ''} ${blank ? 'blank' : `e-${t}`}`, style: { '--k': idx } },
            el('span', { class: 'fl-icon', text: blank ? '?' : E[t].icon }),
            el('b', { class: 'fl-name', text: blank ? '' : E[t].name }),
            where && el('small', { text: where }));
        if (blank) {
            const slot = {
                idx, el: box, key: null,
                fill(key) {
                    slot.key = key;
                    box.className = `fl-node blank filled ${waste ? 'waste' : ''} e-${key}`;
                    box.querySelector('.fl-icon').textContent = E[key].icon;
                    box.querySelector('.fl-name').textContent = E[key].name;
                },
                clear() {
                    slot.key = null;
                    box.className = `fl-node blank ${waste ? 'waste' : ''}`;
                    box.querySelector('.fl-icon').textContent = '?';
                    box.querySelector('.fl-name').textContent = '';
                },
            };
            slots.push(slot);
        }
        return box;
    };
    const parts = [];
    f.nodes.forEach(([t, w], i) => {
        if (i) {
            const l = f.links[i - 1];
            const q = at === i - 1;
            parts.push(el('div', { class: `fl-arrow ${q ? 'ask' : l}`, style: { '--k': i } }, el('small', { text: q ? '?' : linkWord(l) }), el('i', { text: '←' })));
        }
        parts.push(node(t, w, i));
    });
    if (f.waste) {
        parts.push(el('div', { class: 'fl-plus', text: '+' }));
        f.waste.forEach(([t, w], j) => parts.push(node(t, w || 'לֹא רְצוּיָה', f.nodes.length + j, true)));
    }
    return { root: el('div', { class: 'flow-d' }, el('div', { class: 'fl-title' }, el('span', { text: f.icon }), ' ', f.name), el('div', { class: 'fl-row' }, parts)), slots };
}

/* ---------------------------------------------------------------- station chains */

const CHAINS = {
    coal: { parts: [['🔥', 'דּוּד הַשְּׂרֵפָה', 'fire'], ['💨', 'קִיטוֹר'], ['⚙️', 'טוּרְבִּינָה', 'spin'], ['🧲', 'מְחוֹלֵל', 'spin'], ['⚡', 'חַשְׁמַל', 'zap']], side: [['💧', 'מְעַבֶּה: מְקָרֵר אֶת הַקִּיטוֹר בְּמֵי יָם'], ['🏭', 'אֲרוּבָּה: מַרְחִיקָה אֶת הֶעָשָׁן']] },
    hydro: { parts: [['🏞️', 'סֶכֶר'], ['💧', 'מַיִם נוֹפְלִים', 'drop'], ['⚙️', 'טוּרְבִּינָה', 'spin'], ['🧲', 'מְחוֹלֵל', 'spin'], ['⚡', 'חַשְׁמַל', 'zap']] },
    wind: { parts: [['🌬️', 'רוּחַ', 'blow'], ['🌀', 'לְהָבִים', 'spin'], ['🧲', 'מְחוֹלֵל', 'spin'], ['⚡', 'חַשְׁמַל', 'zap']] },
    solar: { parts: [['☀️', 'אוֹר הַשֶּׁמֶשׁ', 'sun'], ['🔲', 'תָּא סוֹלָארִי'], ['⚡', 'חַשְׁמַל', 'zap']], side: [['🚫', 'בְּלִי טוּרְבִּינָה וּבְלִי מְחוֹלֵל']] },
};

function chain({ id }) {
    const c = CHAINS[id];
    return el('div', { class: 'chain' },
        el('div', { class: 'ch-row' }, c.parts.flatMap(([icon, name, anim], i) => [
            i > 0 && el('div', { class: 'ch-pipe', style: { '--k': i } }, el('i'), el('i'), el('i')),
            el('div', { class: 'ch-part', style: { '--k': i } }, el('span', { class: `ch-icon ${anim ?? ''}`, text: icon }), el('small', { text: name })),
        ]).filter(Boolean)),
        c.side && el('div', { class: 'ch-side' }, c.side.map(([icon, text]) => el('span', {}, el('b', { text: icon }), ' ', text))));
}

/* ---------------------------------------------------------------- nature scenes */

function nature({ show }) {
    const scenes = {
        bolt: [['☁️', 'cloud'], ['⚡', 'bolt'], ['☁️', 'cloud b']],
        balloon: [['🎈', 'balloon'], ['💇', 'hair'], ['✨', 'spark']],
        eel: [['🐍', 'eel'], ['⚡', 'zap z1'], ['⚡', 'zap z2'], ['🐟', 'fish']],
        brain: [['🧠', 'brain'], ['⚡', 'pulse p1'], ['⚡', 'pulse p2'], ['🦵', 'leg']],
    };
    return el('div', { class: `scene sc-${show}` }, scenes[show].map(([t, c]) => el('span', { class: c, text: t })));
}

/* ---------------------------------------------------------------- compass experiment */

function compass() {
    return svg('svg', { viewBox: '0 0 320 170', class: 'cmp-svg', role: 'img' },
        svg('rect', { x: 20, y: 30, width: 280, height: 110, rx: 18, class: 'wire' }),
        svg('rect', { x: 130, y: 18, width: 60, height: 24, rx: 6, class: 'battery' }),
        svg('text', { x: 160, y: 35, 'text-anchor': 'middle', class: 'bat-t' }, document.createTextNode('+  −')),
        // Current flowing round the circuit.
        ...[0, 1, 2, 3].map(i => svg('circle', { r: 4, class: 'electron' },
            svg('animateMotion', { dur: '3s', repeatCount: 'indefinite', begin: `-${i * .75}s`, path: 'M38 30 H282 Q300 30 300 48 V122 Q300 140 282 140 H38 Q20 140 20 122 V48 Q20 30 38 30 Z' }))),
        svg('g', { transform: 'translate(160 92)' },
            svg('circle', { r: 34, class: 'cmp-face' }),
            svg('g', { class: 'needle' },
                svg('polygon', { points: '0,-28 6,0 -6,0', class: 'n-red' }),
                svg('polygon', { points: '0,28 6,0 -6,0', class: 'n-white' })),
            svg('circle', { r: 4, class: 'cmp-pin' })));
}

/* ---------------------------------------------------------------- generator */

function generator({ still }) {
    const loops = Array.from({ length: 7 }, (_, i) => svg('ellipse', { cx: 70 + i * 22, cy: 90, rx: 9, ry: 46, class: 'coil' }));
    return el('div', { class: `gen ${still ? 'still' : ''}` },
        svg('svg', { viewBox: '0 0 340 190', class: 'gen-svg', role: 'img' },
            ...loops,
            svg('g', { class: 'magnet', transform: 'translate(136 90)' },
                svg('g', { class: 'mag-spin' },
                    svg('rect', { x: -48, y: -11, width: 48, height: 22, rx: 4, class: 'mag-n' }),
                    svg('rect', { x: 0, y: -11, width: 48, height: 22, rx: 4, class: 'mag-s' }),
                    svg('text', { x: -24, y: 6, 'text-anchor': 'middle', class: 'mag-t' }, document.createTextNode('N')),
                    svg('text', { x: 24, y: 6, 'text-anchor': 'middle', class: 'mag-t' }, document.createTextNode('S')))),
            svg('path', { d: 'M70 44 L70 20 L290 20 L290 120', class: 'lead' }),
            svg('path', { d: 'M202 136 L202 170 L290 170 L290 160', class: 'lead' }),
            svg('g', { transform: 'translate(290 140)' },
                svg('circle', { r: 26, class: 'meter' }),
                svg('line', { x1: 0, y1: 8, x2: 0, y2: -18, class: 'm-needle' }),
                svg('text', { y: 20, 'text-anchor': 'middle', class: 'm-t' }, document.createTextNode('A')))),
        el('div', { class: 'gen-cap', text: still ? 'הַמַּגְנֵט לֹא זָז: אֵין זֶרֶם' : 'הַמַּגְנֵט מִסְתּוֹבֵב: יֵשׁ זֶרֶם! ⚡' }));
}

/* ---------------------------------------------------------------- wind turbine */

function turbine() {
    const blade = r => svg('path', { d: 'M0 0 C 8 -20, 6 -62, 0 -78 C -6 -62, -8 -20, 0 0 Z', class: 'blade', transform: `rotate(${r})` });
    return svg('svg', { viewBox: '0 0 340 230', class: 'tb-svg', role: 'img' },
        ...[0, 1, 2].map(i => svg('path', { d: `M10 ${60 + i * 34} q 30 -12 60 0 t 60 0`, class: 'wind-line', style: `--k:${i}` })),
        svg('polygon', { points: '166,86 174,86 180,220 160,220', class: 'tower' }),
        svg('rect', { x: 158, y: 74, width: 28, height: 16, rx: 6, class: 'nacelle' }),
        svg('g', { transform: 'translate(170 82)' }, svg('g', { class: 'rotor' }, blade(0), blade(120), blade(240)), svg('circle', { r: 7, class: 'hub' })),
        svg('path', { d: 'M178 210 L250 210 L250 190', class: 'cable' }),
        svg('path', { d: 'M236 196 L286 196 L286 170 L261 150 L236 170 Z', class: 'house' }),
        svg('circle', { cx: 261, cy: 180, r: 8, class: 'bulb' }));
}

/* ---------------------------------------------------------------- station comparison */

function stations() {
    const rows = ['coal', 'gas', 'hydro', 'wind', 'solar'].map((k, i) => {
        const s = STATIONS[k];
        return el('tr', { style: { '--k': i } },
            el('th', {}, el('span', { text: s.icon }), ' ', s.name),
            el('td', { text: s.drive }),
            el('td', { class: s.renew ? 'good' : 'bad', text: s.renew ? '♻️ מִתְחַדֵּשׁ' : '⏳ מִתְכַּלֶּה' }),
            el('td', { text: s.adv }),
            el('td', { text: s.dis }));
    });
    return el('div', { class: 'st-wrap' }, el('table', { class: 'st-table' },
        el('thead', {}, el('tr', {}, ['תַּחֲנָה', 'מָה מַפְעִיל אוֹתָהּ', 'מְקוֹר', 'יִתְרוֹן', 'חִיסָּרוֹן'].map(h => el('th', { text: h })))),
        el('tbody', {}, rows)));
}

/* ---------------------------------------------------------------- energy label */

function label({ mark }) {
    const L = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    return el('div', { class: 'elabel', dir: 'ltr' },
        el('div', { class: 'el-head' }, el('b', { text: 'ENERGY' }), el('span', { text: '⚡' })),
        L.map((l, i) => el('div', { class: `el-row ${mark === l ? 'mark' : ''}`, style: { '--k': i, '--w': `${38 + i * 9}%`, '--h': `${130 - i * 21}` } },
            el('div', { class: 'el-bar' }, el('b', { text: l })),
            mark === l && el('span', { class: 'el-arrow', text: l }))),
        el('div', { class: 'el-foot', dir: 'rtl' }, el('span', { text: '🟢 חֶסְכוֹנִי' }), el('span', { text: 'בַּזְבְּזָנִי 🔴' })));
}
