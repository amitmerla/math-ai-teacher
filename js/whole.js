// Guided problem: "finding the whole amount from a part of it" (מציאת הכמות על-פי חלק ממנה),
// from the pupil's workbook (נושא 9, question 4: the library stock-take).
//
// Mati leads step by step, but the pupil does the arithmetic: every step is a question.
// Each book type gets less help than the one before. Then a test: the same kind of problem
// with new numbers, no help, checked per answer.

import { $, el, confetti, confettiAt, pick, rnd } from './util.js';
import { store } from './store.js';
import { rich, mathHTML } from './math.js';
import { mati } from './avatar.js';
import { startPage, refreshStats } from './page.js';
import { gcd } from './frac.js';
import { shuffle } from './gen.js';

/* ================================================================ the workbook problem */

const BOOKS = {
    intro: 'בְּסִפְרִיַּית בֵּית הַסֵּפֶר סָפְרוּ אֶת כָּל הַסְּפָרִים. הִתְבָּרֵר שֶׁחֵלֶק מֵהֶם מוּשְׁאָלִים עַכְשָׁיו לַתַּלְמִידִים:',
    question: 'כַּמָּה סְפָרִים יֵשׁ בַּסִּפְרִיָּה בְּסַךְ הַכֹּל?',
    unit: 'סְפָרִים',
    items: [
        { icon: '🚀', name: 'סִפְרֵי מַדָּע בִּדְיוֹנִי', all: 'סִפְרֵי הַמַּדָּע הַבִּדְיוֹנִי', got: 20, n: 1, d: 5 },
        { icon: '🐉', name: 'סִפְרֵי אַגָּדוֹת', all: 'סִפְרֵי הָאַגָּדוֹת', got: 29, n: 1, d: 4 },
        { icon: '🕵️', name: 'סִפְרֵי מֶתַח', all: 'סִפְרֵי הַמֶּתַח', got: 36, n: 3, d: 4 },
        { icon: '🎨', name: 'סְפָרִים מְצוּיָּרִים', all: 'הַסְּפָרִים הַמְּצוּיָּרִים', got: 28, n: 4, d: 7 },
    ],
};
const partOf = it => it.got / it.n;
const wholeOf = it => it.got / it.n * it.d;
const itemText = (it, theme) => `${it.got} ${it.name}, ${it.fem ? 'שֶׁהֵן' : 'שֶׁהֵם'} {{${it.n}/${it.d}}} מִכָּל ${it.all}${theme.where ?? ''}.`;

/* ================================================================ small pieces */

const solved = {};          // question id → true, so going back shows finished steps as finished
let at = 0;
let reached = 0;

function problemCard(theme, { compact = false } = {}) {
    return el('div', { class: `problem ${compact ? 'compact' : ''}` },
        el('p', { class: 'problem-intro', html: rich(theme.intro) }),
        el('ul', {}, theme.items.map((it, k) => el('li', { style: { '--k': k } }, el('span', { class: 'p-icon', text: it.icon }), el('p', { html: rich(itemText(it, theme)) })))),
        el('p', { class: 'problem-q', html: rich(theme.question) }));
}

const problemSpeech = theme => [theme.intro, ...theme.items.map(it => itemText(it, theme)), theme.question].join(' ');

/** A bar cut into d equal parts; the first n are the part we know about. */
function tape(it, unit) {
    const segs = Array.from({ length: it.d }, (_, i) => el('div', { class: `seg ${i < it.n ? 'have' : ''}`, style: { '--k': i } }, el('span', { class: 'seg-v' })));
    const allV = el('b', { text: '?' });
    const all = el('div', { class: 'tape-all', style: { gridColumn: `1 / span ${it.d}` } }, el('span', { html: rich('בְּסַךְ הַכֹּל: ') }), allV);
    const root = el('div', { class: 'tape', style: { '--d': it.d } },
        el('div', { class: 'tape-brace', style: { gridColumn: `1 / span ${it.n}` } },
            el('span', { html: rich(`${it.got} ${unit} = {{${it.n}/${it.d}}}`) })),
        segs, all);
    return {
        root,
        part(v, everywhere = false) {
            segs.forEach((s, i) => {
                if (i >= it.n && !everywhere) return;
                if (s.classList.contains('known')) return;
                $('.seg-v', s).textContent = v;
                s.style.setProperty('--k', i);
                s.classList.add('known');
            });
        },
        whole(v) { allV.textContent = v; all.classList.add('known'); },
    };
}

const onlyDigits = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };

/**
 * One question with a number answer. Wrong answers get the matching trap text, then hints
 * that get more and more direct; after 3 misses the calculation is shown and the pupil types it.
 */
function ask({ id, q, answer, unit, traps = {}, hints = [], reveal, onRight }) {
    const input = el('input', { class: 'g-in', inputmode: 'numeric', autocomplete: 'off', dir: 'ltr', 'aria-label': 'תשובה', oninput: onlyDigits });
    const msg = el('div', { class: 'g-msg', hidden: true });
    let tries = 0;
    const hintBtn = hints.length ? el('button', { class: 'btn ghost', type: 'button', text: '💡 רֶמֶז', onclick: help }) : null;
    const form = el('form', { class: 'g-ask', onsubmit: e => { e.preventDefault(); check(); } },
        el('p', { class: 'g-q', html: rich(q) }),
        el('div', { class: 'g-row' }, input, unit && el('span', { class: 'unit', text: unit }),
            el('button', { class: 'btn primary', type: 'submit', text: 'בְּדִיקָה ✓' }), hintBtn),
        msg);

    const show = (text, cls) => { msg.hidden = false; msg.className = `g-msg ${cls}`; msg.innerHTML = rich(text); };
    function help() {
        tries += 1;
        const text = tries >= 3 && reveal ? `הִנֵּה הַחִישּׁוּב: ${reveal} עַכְשָׁיו כִּתְבוּ אֶת הַתְּשׁוּבָה.` : hints[Math.min(tries - 1, hints.length - 1)] ?? 'לֹא בְּדִיּוּק. נַסּוּ שׁוּב.';
        show(text, 'hint');
        mati.say(text, { feel: 'think', chestSign: '💡' });
    }
    function right(fresh) {
        input.value = answer;
        input.disabled = true;
        form.classList.add('right');
        form.querySelectorAll('button').forEach(b => b.remove());
        msg.hidden = true;
        solved[id] = true;
        onRight?.(fresh);
    }
    function check() {
        if (input.value === '') return mati.say('כִּתְבוּ מִסְפָּר בַּתֵּיבָה.', { feel: 'think' });
        const v = Number(input.value);
        if (v === answer) return right(true);
        form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
        if (traps[v]) {
            tries += 1;
            show(traps[v], 'bad');
            return mati.say(traps[v], { feel: 'oops', chestSign: '?' });
        }
        help();
    }
    if (solved[id]) queueMicrotask(() => right(false));
    else setTimeout(() => input.focus({ preventScroll: true }), 500);
    return form;
}

const say = (text, feel = 'point', chestSign, bubble) => mati.say(text, { feel, chestSign, bubble });
const line = (text, cls = '') => el('p', { class: `g-text ${cls}`, html: rich(text) });
const nextBtn = (label = 'מַמְשִׁיכִים ←') => el('button', { class: 'btn primary big g-next', type: 'button', text: label, onclick: () => go(at + 1) });
const reveal = (box, ...nodes) => { box.append(...nodes.filter(Boolean)); nodes.at(-1)?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); };

/* ================================================================ the stages */

function stRead(box) {
    box.append(
        el('h3', { class: 'g-title', text: '📖 קוֹרְאִים אֶת הַבְּעָיָה' }),
        problemCard(BOOKS),
        nextBtn('קָרָאתִי! מַתְחִילִים ←'));
    say(`הִנֵּה בְּעָיָה מֵהַחוֹבֶרֶת. נִפְתּוֹר אוֹתָהּ יַחַד, צַעַד אַחֲרֵי צַעַד. אֲנִי אֶעֱזוֹר, אֲבָל אֶת הַחִישּׁוּבִים תַּעֲשׂוּ אַתֶּם! ${problemSpeech(BOOKS)}`, 'wave', '📖', 'הִנֵּה בְּעָיָה מֵהַחוֹבֶרֶת. נִפְתּוֹר אוֹתָהּ יַחַד, צַעַד אַחֲרֵי צַעַד. אֶת הַחִישּׁוּבִים תַּעֲשׂוּ אַתֶּם!');
}

function stGoal(box) {
    const options = [
        { he: 'כַּמָּה סְפָרִים יֵשׁ בַּסִּפְרִיָּה בְּסַךְ הַכֹּל', ok: true },
        { he: 'כַּמָּה סְפָרִים מוּשְׁאָלִים לַתַּלְמִידִים', why: 'אֶת זֶה כְּבָר יוֹדְעִים מֵהַבְּעָיָה. שׁוֹאֲלִים עַל כָּל הַסְּפָרִים, גַּם עַל אֵלֶּה שֶׁנִּשְׁאֲרוּ עַל הַמַּדָּפִים.' },
        { he: 'כַּמָּה סִפְרֵי מֶתַח יֵשׁ בַּסִּפְרִיָּה', why: 'זֶה רַק חֵלֶק מֵהַתְּשׁוּבָה. שׁוֹאֲלִים עַל כָּל הַסְּפָרִים, מִכָּל הַסּוּגִים.' },
    ];
    const plan = () => el('div', { class: 'plan' },
        el('h4', { text: '🗺️ הַתָּכְנִית שֶׁלָּנוּ' }),
        el('ol', {}, [
            ...BOOKS.items.map((it, k) => el('li', { style: { '--k': k } }, el('span', { text: it.icon }), el('p', { html: rich(`כַּמָּה ${it.name} יֵשׁ בְּסַךְ הַכֹּל?`) }), el('b', { text: '?' }))),
            el('li', { class: 'sum', style: { '--k': 4 } }, el('span', { text: '➕' }), el('p', { text: 'מְחַבְּרִים אֶת הַכֹּל' }), el('b', { text: '?' })),
        ]));
    const done = fresh => {
        reveal(box, plan(), nextBtn());
        if (fresh) say('בְּדִיּוּק! אֲבָל אֲנַחְנוּ יוֹדְעִים רַק כַּמָּה סְפָרִים מוּשְׁאָלִים. אָז לְכָל סוּג נִמְצָא כַּמָּה יֵשׁ מִמֶּנּוּ בְּסַךְ הַכֹּל, וּבַסּוֹף נְחַבֵּר.', 'happy', '🗺️');
    };
    const choices = el('div', { class: 'choices' }, shuffle(options).map(o => el('button', {
        class: 'choice-btn', type: 'button', text: o.he,
        onclick: e => {
            if (solved.goal) return;
            if (o.ok) { e.currentTarget.classList.add('right'); solved.goal = true; return done(true); }
            e.currentTarget.classList.add('wrong');
            say(o.why, 'oops', '?');
        },
    })));
    box.append(el('h3', { class: 'g-title', text: '🎯 מָה מְחַפְּשִׂים?' }), problemCard(BOOKS, { compact: true }), line('לִפְנֵי שֶׁמְּחַשְּׁבִים, חָשׁוּב לְהָבִין: מָה הַשְּׁאֵלָה מְבַקֶּשֶׁת שֶׁנִּמְצָא?'), choices);
    if (solved.goal) { choices.querySelectorAll('button').forEach(b => { if (b.textContent === options[0].he) b.classList.add('right'); }); done(false); }
    else say('לִפְנֵי שֶׁמְּחַשְּׁבִים, חָשׁוּב לְהָבִין: מָה הַשְּׁאֵלָה מְבַקֶּשֶׁת שֶׁנִּמְצָא?', 'think', '🎯');
}

/** The finished line under a book type. */
function result(it) {
    const calc = it.n === 1 ? `{{${it.got} x ${it.d} = ${wholeOf(it)}}}` : `{{${it.got} : ${it.n} = ${partOf(it)}}} וְ-{{${partOf(it)} x ${it.d} = ${wholeOf(it)}}}`;
    return el('div', { class: 'g-result' }, el('span', { text: it.icon }), el('p', { html: rich(`${calc}. בַּסִּפְרִיָּה יֵשׁ ${wholeOf(it)} ${it.name}.`) }));
}

// Book 1: fully guided. What does the denominator say? Then the whole.
function stScifi(box) {
    const it = BOOKS.items[0];
    const t = tape(it, 'סְפָרִים');
    box.append(el('h3', { class: 'g-title', text: `${it.icon} ${it.name}` }),
        line(`נַתְחִיל בְּ${it.name}. ${itemText(it, BOOKS)}`));
    const q2 = () => ask({
        id: 'scifi-whole', unit: 'סְפָרִים', answer: 100,
        q: 'אִם בְּחֵלֶק אֶחָד יֵשׁ 20 סְפָרִים, כַּמָּה סְפָרִים יֵשׁ בְּכָל 5 הַחֲלָקִים?',
        traps: {
            4: 'חִילַּקְתֶּם, אֲבָל הַכֹּל גָּדוֹל מֵהַחֵלֶק! 20 הֵם רַק חֵלֶק אֶחָד, אָז בְּסַךְ הַכֹּל יֵשׁ יוֹתֵר מִ-20.',
            25: 'חִיבַּרְתֶּם אֶת 20 וְ-5. אֲבָל יֵשׁ 5 חֲלָקִים, וּבְכָל אֶחָד מֵהֶם 20 סְפָרִים.',
        },
        hints: ['בְּכָל חֵלֶק יֵשׁ 20 סְפָרִים. כַּמָּה זֶה 5 פְּעָמִים 20?', 'כִּתְבוּ תַּרְגִּיל כֶּפֶל: {{20 x 5}}'],
        reveal: '{{20 x 5 = 100}}.',
        onRight: fresh => {
            t.part(20, true); t.whole(100);
            reveal(box, result(it), nextBtn());
            if (fresh) say('נָכוֹן! 5 חֲלָקִים, וּבְכָל אֶחָד 20 סְפָרִים. {{20 x 5 = 100}}.', 'happy', '✓');
        },
    });
    box.append(ask({
        id: 'scifi-parts', answer: 5, unit: 'חֲלָקִים',
        q: 'הַמְּכַנֶּה שֶׁל {{1/5}} אוֹמֵר לָנוּ מַשֶּׁהוּ חָשׁוּב. לְכַמָּה חֲלָקִים שָׁוִים מְחַלְּקִים אֶת כָּל סִפְרֵי הַמַּדָּע הַבִּדְיוֹנִי?',
        traps: {
            1: 'הַמּוֹנֶה, הַ-1 לְמַעְלָה, אוֹמֵר כַּמָּה חֲלָקִים יֵשׁ לָנוּ. הַמְּכַנֶּה לְמַטָּה אוֹמֵר לְכַמָּה חֲלָקִים חִילְּקוּ.',
            20: '20 זֶה מִסְפַּר הַסְּפָרִים. הַשְּׁאֵלָה הִיא עַל מִסְפַּר הַחֲלָקִים.',
        },
        hints: ['הִסְתַּכְּלוּ עַל {{1/5}}: הַמִּסְפָּר לְמַטָּה, הַמְּכַנֶּה, אוֹמֵר לְכַמָּה חֲלָקִים שָׁוִים מְחַלְּקִים.'],
        reveal: 'הַמְּכַנֶּה הוּא 5.',
        onRight: fresh => {
            reveal(box, line('וְהַ-1 לְמַעְלָה אוֹמֵר: 20 הַסְּפָרִים הֵם חֵלֶק אֶחָד מִתּוֹךְ 5 חֲלָקִים שָׁוִים. הִנֵּה צִיּוּר:'), t.root, q2());
            if (fresh) say('נָכוֹן! 5 חֲלָקִים שָׁוִים. וְהַ-1 לְמַעְלָה אוֹמֵר שֶׁ-20 הַסְּפָרִים הֵם חֵלֶק אֶחָד מֵהֶם. הִסְתַּכְּלוּ עַל הַצִּיּוּר.', 'happy', '5');
        },
    }));
    if (!solved['scifi-parts']) say(`נַתְחִיל בְּ${it.name}. ${itemText(it, BOOKS)} לְכַמָּה חֲלָקִים שָׁוִים מְחַלְּקִים אוֹתָם?`, 'point', '🚀');
}

// Book 2: same idea, less help.
function stLegends(box) {
    const it = BOOKS.items[1];
    const t = tape(it, 'סְפָרִים');
    box.append(el('h3', { class: 'g-title', text: `${it.icon} ${it.name}` }),
        line(`עַכְשָׁיו ${it.name}, וְהַפַּעַם קְצָת יוֹתֵר לְבַד. ${itemText(it, BOOKS)}`), t.root,
        ask({
            id: 'legends-whole', unit: 'סְפָרִים', answer: 116,
            q: 'כַּמָּה סִפְרֵי אַגָּדוֹת יֵשׁ בַּסִּפְרִיָּה בְּסַךְ הַכֹּל?',
            traps: {
                33: 'חִיבַּרְתֶּם אֶת 29 וְ-4. אֲבָל 29 הֵם חֵלֶק אֶחָד, וְיֵשׁ 4 חֲלָקִים כָּאֵלֶּה.',
                25: 'חִיסַּרְתֶּם. 29 הֵם חֵלֶק אֶחָד, וְיֵשׁ 4 חֲלָקִים כָּאֵלֶּה.',
                7: 'חִילַּקְתֶּם, אֲבָל הַכֹּל צָרִיךְ לִהְיוֹת גָּדוֹל מִ-29.',
            },
            hints: ['לְכַמָּה חֲלָקִים חִילְּקוּ? וְכַמָּה סְפָרִים יֵשׁ בְּכָל חֵלֶק?', 'בְּדִיּוּק כְּמוֹ קוֹדֶם: {{29 x 4}}'],
            reveal: '{{29 x 4 = 116}}.',
            onRight: fresh => {
                t.part(29, true); t.whole(116);
                reveal(box, result(it), nextBtn());
                if (fresh) say('מְעוּלֶּה, וּלְבַד! {{29 x 4 = 116}}.', 'happy', '✓');
            },
        }));
    if (!solved['legends-whole']) say(`עַכְשָׁיו ${it.name}, וְהַפַּעַם קְצָת יוֹתֵר לְבַד. ${itemText(it, BOOKS)} הִסְתַּכְּלוּ עַל הַצִּיּוּר וְחַשְּׁבוּ.`, 'point', '🐉');
}

// Books 3 and 4: the known amount is several parts. First one part, then all the parts.
function stMany(box, idx, guided) {
    const it = BOOKS.items[idx];
    const t = tape(it, 'סְפָרִים');
    const [g, n, d, p, w] = [it.got, it.n, it.d, partOf(it), wholeOf(it)];
    const key = `many${idx}`;
    const intro = guided
        ? `וְעַכְשָׁיו מַשֶּׁהוּ חָדָשׁ! ${itemText(it, BOOKS)} הַפַּעַם הֵם לֹא חֵלֶק אֶחָד, אֶלָּא ${n} חֲלָקִים מִתּוֹךְ ${d}.`
        : `אֶת הָאַחֲרוֹן פּוֹתְרִים לְבַד, כְּמוֹ גְּדוֹלִים! ${itemText(it, BOOKS)}`;
    box.append(el('h3', { class: 'g-title', text: `${it.icon} ${it.name}` }), line(intro), t.root);
    const q2 = () => ask({
        id: `${key}-whole`, unit: 'סְפָרִים', answer: w,
        q: `וְכַמָּה ${it.name} יֵשׁ בְּכָל ${d} הַחֲלָקִים?`,
        traps: {
            [g * d]: `כְּפַלְתֶּם אֶת ${g} בְּ-${d}, אֲבָל ${g} הֵם ${n} חֲלָקִים, לֹא חֵלֶק אֶחָד. כּוֹפְלִים אֶת הַחֵלֶק הָאֶחָד: ${p}.`,
            [p + d]: `חִיבַּרְתֶּם. יֵשׁ ${d} חֲלָקִים, וּבְכָל אֶחָד ${p} סְפָרִים.`,
            [g + p]: `הוֹסַפְתֶּם רַק חֵלֶק אֶחָד. כַּמָּה חֲלָקִים חֲסֵרִים בַּצִּיּוּר?`,
        },
        hints: guided ? [`בְּכָל חֵלֶק ${p} סְפָרִים, וְיֵשׁ ${d} חֲלָקִים.`, `{{${p} x ${d}}}`] : [`יֵשׁ ${d} חֲלָקִים. כַּמָּה סְפָרִים בְּכָל אֶחָד?`, `{{${p} x ${d}}}`],
        reveal: `{{${p} x ${d} = ${w}}}.`,
        onRight: fresh => {
            t.part(p, true); t.whole(w);
            reveal(box, result(it), nextBtn());
            if (fresh) say(guided ? `נָכוֹן! {{${p} x ${d} = ${w}}}. קוֹדֶם מָצָאנוּ חֵלֶק אֶחָד, וְאָז אֶת הַכֹּל.` : `אַלּוּפִים! פְּתַרְתֶּם לְבַד: {{${g} : ${n} = ${p}}}, וְ-{{${p} x ${d} = ${w}}}.`, 'happy', '✓');
        },
    });
    box.append(ask({
        id: `${key}-part`, unit: 'סְפָרִים', answer: p,
        q: guided ? `בְּ-${n} חֲלָקִים יֵשׁ ${g} סְפָרִים. כַּמָּה סְפָרִים יֵשׁ בְּחֵלֶק אֶחָד?` : 'כַּמָּה סְפָרִים יֵשׁ בְּחֵלֶק אֶחָד?',
        traps: {
            ...(g % d === 0 ? { [g / d]: `חִילַּקְתֶּם בְּ-${d}, אֲבָל ${g} הַסְּפָרִים מְמַלְּאִים רַק ${n} חֲלָקִים. מְחַלְּקִים בְּ-${n}.` } : {}),
            [g * n]: 'כְּפַלְתֶּם. אֲבָל חֵלֶק אֶחָד קָטָן מִכַּמָּה חֲלָקִים, אָז מְחַלְּקִים.',
            [g * d]: 'כְּפַלְתֶּם. קוֹדֶם מוֹצְאִים כַּמָּה בְּחֵלֶק אֶחָד, וְזֶה מִסְפָּר קָטָן יוֹתֵר.',
            [g - n]: `חִיסַּרְתֶּם. ${g} סְפָרִים מִתְחַלְּקִים שָׁוֶה בְּשָׁוֶה לְ-${n} חֲלָקִים.`,
        },
        hints: guided
            ? [`${g} סְפָרִים מִתְחַלְּקִים שָׁוֶה בְּשָׁוֶה בֵּין ${n} חֲלָקִים. אֵיזוֹ פְּעוּלָּה זוֹ?`, `{{${g} : ${n}}}`]
            : [`כְּמוֹ בְּסִפְרֵי הַמֶּתַח: ${g} סְפָרִים מְמַלְּאִים כַּמָּה חֲלָקִים?`, `{{${g} : ${n}}}`],
        reveal: `{{${g} : ${n} = ${p}}}.`,
        onRight: fresh => {
            t.part(p);
            reveal(box, line(`בְּכָל חֵלֶק ${p} סְפָרִים. רָאִיתֶם? הַצִּיּוּר הִתְמַלֵּא.`), q2());
            if (fresh) say(`נָכוֹן! {{${g} : ${n} = ${p}}}. בְּכָל חֵלֶק ${p} סְפָרִים.`, 'happy', String(p));
        },
    }));
    if (!solved[`${key}-part`]) say(guided ? `${intro} בּוֹאוּ נִמְצָא קוֹדֶם כַּמָּה סְפָרִים יֵשׁ בְּחֵלֶק אֶחָד.` : intro, 'point', it.icon);
}

function stTotal(box) {
    const rows = BOOKS.items.map((it, k) => el('tr', { style: { '--k': k } },
        el('th', {}, el('span', { text: it.icon }), ' ', it.name),
        el('td', { html: mathHTML(`${it.got}`) }),
        el('td', { html: mathHTML(`${it.n}/${it.d}`) }),
        el('td', { class: 'hot', html: mathHTML(`${wholeOf(it)}`) })));
    box.append(
        el('h3', { class: 'g-title', text: '➕ מְחַבְּרִים' }),
        el('table', { class: 'sum-table' },
            el('thead', {}, el('tr', {}, ['סוּג', 'מוּשְׁאָלִים', 'חֵלֶק', 'בְּסַךְ הַכֹּל'].map(h => el('th', { text: h })))),
            el('tbody', {}, rows)),
        ask({
            id: 'total', unit: 'סְפָרִים', answer: 313,
            q: 'עַכְשָׁיו נִשְׁאַר רַק לְחַבֵּר. כַּמָּה סְפָרִים יֵשׁ בַּסִּפְרִיָּה בְּסַךְ הַכֹּל?',
            traps: { 113: 'חִיבַּרְתֶּם אֶת הַסְּפָרִים הַמּוּשְׁאָלִים. צָרִיךְ לְחַבֵּר אֶת מָה שֶׁמְּצָאתֶם: אֶת הָעַמּוּדָה "בְּסַךְ הַכֹּל".' },
            hints: ['חַבְּרוּ אֶת הַמִּסְפָּרִים בָּעַמּוּדָה "בְּסַךְ הַכֹּל".', '{{100 + 116 + 48 + 49}}'],
            reveal: '{{100 + 116 + 48 + 49 = 313}}.',
            onRight: fresh => {
                const card = el('div', { class: 'final' }, el('span', { text: '🏆' }), el('p', { html: rich('תְּשׁוּבָה: בַּסִּפְרִיָּה יֵשׁ 313 סְפָרִים.') }));
                reveal(box, card, nextBtn('מָה לָמַדְנוּ? ←'));
                if (fresh) { confettiAt(card, 160); say('פְּתַרְתֶּם אֶת כָּל הַבְּעָיָה! בַּסִּפְרִיָּה יֵשׁ 313 סְפָרִים. כָּל הַכָּבוֹד!', 'happy', '🏆'); }
            },
        }));
    if (!solved.total) say('מָצָאנוּ אֶת כָּל הַסּוּגִים! עַכְשָׁיו נִשְׁאַר רַק לְחַבֵּר.', 'point', '➕');
}

function stRule(box) {
    const flow = el('div', { class: 'flow', dir: 'rtl' },
        el('div', { class: 'f-box', style: { '--k': 0 } }, el('small', { text: 'הַחֵלֶק שֶׁיּוֹדְעִים' }), el('b', { text: '36' })),
        el('div', { class: 'f-op', style: { '--k': 1 } }, el('span', { html: mathHTML(': 3') }), el('small', { text: 'לְחַלֵּק בַּמּוֹנֶה' })),
        el('div', { class: 'f-box', style: { '--k': 2 } }, el('small', { text: 'חֵלֶק אֶחָד' }), el('b', { text: '12' })),
        el('div', { class: 'f-op', style: { '--k': 3 } }, el('span', { html: mathHTML('x 4') }), el('small', { text: 'כָּפוּל הַמְּכַנֶּה' })),
        el('div', { class: 'f-box hot', style: { '--k': 4 } }, el('small', { text: 'הַכֹּל' }), el('b', { text: '48' })));
    const steps = [
        ['1', 'מְחַלְּקִים בַּמּוֹנֶה, וּמוֹצְאִים כַּמָּה יֵשׁ בְּחֵלֶק אֶחָד.', '36 : 3 = 12'],
        ['2', 'כּוֹפְלִים בַּמְּכַנֶּה, וּמוֹצְאִים כַּמָּה יֵשׁ בְּכָל הַחֲלָקִים.', '12 x 4 = 48'],
        ['💡', 'כְּשֶׁהַמּוֹנֶה הוּא 1, הַמִּסְפָּר כְּבָר הוּא חֵלֶק אֶחָד. כּוֹפְלִים יָשָׁר בַּמְּכַנֶּה.', '20 x 5 = 100'],
        ['✓', 'בּוֹדְקִים: {{3/4}} שֶׁל 48 צָרִיךְ לָצֵאת 36.', '3/4 x 48 = 36'],
    ];
    box.append(
        el('h3', { class: 'g-title', text: '💡 הַכְּלָל' }),
        line('כְּשֶׁיּוֹדְעִים כַּמָּה הֵם חֵלֶק, וּמְחַפְּשִׂים אֶת הַכֹּל:'),
        flow,
        el('ol', { class: 'rule-list' }, steps.map(([b, he, m], k) => el('li', { style: { '--k': k } }, el('b', { text: b }), el('p', { html: rich(he) }), el('div', { class: 'way-math', html: mathHTML(m) })))),
        nextBtn('לַמִּבְחָן! 🎯'));
    say('זֶה הַכְּלָל: מְחַלְּקִים בַּמּוֹנֶה, וּמוֹצְאִים כַּמָּה בְּחֵלֶק אֶחָד. אַחַר כָּךְ כּוֹפְלִים בַּמְּכַנֶּה, וּמוֹצְאִים אֶת הַכֹּל. וּבַסּוֹף בּוֹדְקִים. עַכְשָׁיו בּוֹאוּ נִרְאֶה שֶׁהֲבַנְתֶּם, בְּמִבְחָן קָצָר עִם מִסְפָּרִים חֲדָשִׁים!', 'point', '💡');
}

/* ================================================================ the test */

const THEMES = [
    {
        intro: 'בְּסִפְרִיָּה הָעִירוֹנִית סָפְרוּ אֶת כָּל הַסְּפָרִים. הִתְבָּרֵר שֶׁחֵלֶק מֵהֶם מוּשְׁאָלִים עַכְשָׁיו:',
        question: 'כַּמָּה סְפָרִים יֵשׁ בַּסִּפְרִיָּה בְּסַךְ הַכֹּל?', unit: 'סְפָרִים',
        pool: [
            { icon: '🚀', name: 'סִפְרֵי מַדָּע בִּדְיוֹנִי', all: 'סִפְרֵי הַמַּדָּע הַבִּדְיוֹנִי' },
            { icon: '🐉', name: 'סִפְרֵי אַגָּדוֹת', all: 'סִפְרֵי הָאַגָּדוֹת' },
            { icon: '🕵️', name: 'סִפְרֵי מֶתַח', all: 'סִפְרֵי הַמֶּתַח' },
            { icon: '🎨', name: 'סְפָרִים מְצוּיָּרִים', all: 'הַסְּפָרִים הַמְּצוּיָּרִים' },
            { icon: '🎵', name: 'סִפְרֵי שִׁירָה', all: 'סִפְרֵי הַשִּׁירָה' },
            { icon: '🍳', name: 'סִפְרֵי בִּישּׁוּל', all: 'סִפְרֵי הַבִּישּׁוּל' },
            { icon: '🏛️', name: 'סִפְרֵי הִיסְטוֹרְיָה', all: 'סִפְרֵי הַהִיסְטוֹרְיָה' },
            { icon: '⚽', name: 'סִפְרֵי סְפּוֹרְט', all: 'סִפְרֵי הַסְּפּוֹרְט' },
            { icon: '🦁', name: 'סִפְרֵי טֶבַע', all: 'סִפְרֵי הַטֶּבַע' },
        ],
    },
    {
        intro: 'בַּחֲנוּת הַצַּעֲצוּעִים נִמְכְּרוּ הַיּוֹם:',
        question: 'כַּמָּה צַעֲצוּעִים הָיוּ בַּחֲנוּת בַּבּוֹקֶר, לִפְנֵי הַמְּכִירוֹת?', unit: 'צַעֲצוּעִים', where: ' שֶׁהָיוּ בַּחֲנוּת',
        pool: [
            { icon: '🧸', name: 'דּוּבּוֹנִים', all: 'הַדּוּבּוֹנִים' },
            { icon: '⚽', name: 'כַּדּוּרִים', all: 'הַכַּדּוּרִים' },
            { icon: '🚗', name: 'מְכוֹנִיּוֹת צַעֲצוּעַ', all: 'מְכוֹנִיּוֹת הַצַּעֲצוּעַ', fem: true },
            { icon: '🧩', name: 'פָּאזְלִים', all: 'הַפָּאזְלִים' },
            { icon: '🎲', name: 'מִשְׂחֲקֵי קוּפְסָה', all: 'מִשְׂחֲקֵי הַקּוּפְסָה' },
            { icon: '🪁', name: 'עֲפִיפוֹנִים', all: 'הָעֲפִיפוֹנִים' },
            { icon: '🪀', name: 'יוֹיוֹ', all: 'הַיּוֹיוֹ' },
        ],
    },
];

function fraction(unitFrac) {
    for (;;) {
        const d = rnd(unitFrac ? 2 : 3, unitFrac ? 8 : 9);
        const n = unitFrac ? 1 : rnd(2, d - 1);
        if (gcd(n, d) === 1) return [n, d];
    }
}

function makeTest() {
    const theme = pick(THEMES);
    const kinds = shuffle(theme.pool).slice(0, 4);
    const items = kinds.map((k, i) => {
        const [n, d] = fraction(i < 2);
        const u = rnd(4, 25);
        return { ...k, n, d, got: n * u };
    });
    return { ...theme, items };
}

let test = null;

function stTest(box) {
    test ??= { problem: makeTest(), checks: 0, revealed: false, done: false, firstTry: null };
    const P = test.problem;
    const answers = [...P.items.map(wholeOf), P.items.reduce((s, it) => s + wholeOf(it), 0)];
    const inputs = answers.map(() => el('input', { class: 'g-in', inputmode: 'numeric', autocomplete: 'off', dir: 'ltr', 'aria-label': 'תשובה', oninput: onlyDigits }));
    const notes = answers.map(() => el('div', { class: 'g-msg', hidden: true }));
    const rows = P.items.map((it, k) => el('div', { class: 't-row', style: { '--k': k } },
        el('div', { class: 't-label' }, el('span', { text: it.icon }), el('p', { html: rich(`כַּמָּה ${it.name} ${P.where ? 'הָיוּ' : 'יֵשׁ'} בְּסַךְ הַכֹּל?`) })),
        el('div', { class: 'g-row' }, inputs[k]),
        notes[k]));
    rows.push(el('div', { class: 't-row total', style: { '--k': 4 } },
        el('div', { class: 't-label' }, el('span', { text: '➕' }), el('p', { html: rich(P.question) })),
        el('div', { class: 'g-row' }, inputs[4], el('span', { class: 'unit', text: P.unit })),
        notes[4]));

    const banner = el('div', { class: 'test-result', hidden: true });
    const checkBtn = el('button', { class: 'btn primary big', type: 'button', text: 'בִּדְקוּ אֶת הַמִּבְחָן ✓', onclick: check });
    const showBtn = el('button', { class: 'btn ghost', type: 'button', text: '👀 הַרְאוּ לִי אֶת הַפִּתְרוֹן', hidden: true, onclick: showAll });
    const newBtn = el('button', { class: 'btn primary big', type: 'button', text: 'מִבְחָן חָדָשׁ 🎲', hidden: true, onclick: () => { test = null; go(at); } });

    box.append(
        el('h3', { class: 'g-title', text: '🏆 מִבְחָן: עַכְשָׁיו לְבַד!' }),
        line('בְּעָיָה חֲדָשָׁה מֵאוֹתוֹ סוּג, עִם מִסְפָּרִים אֲחֵרִים. פִּתְרוּ בַּמַּחְבֶּרֶת, וְכִתְבוּ כָּאן אֶת הַתְּשׁוּבוֹת.'),
        problemCard(P),
        el('div', { class: 'test-grid' }, rows),
        el('div', { class: 'test-actions' }, checkBtn, showBtn, newBtn),
        banner);
    say(`מִבְחָן! בְּעָיָה חֲדָשָׁה, אוֹתוֹ רַעְיוֹן. הַפַּעַם אֲנִי לֹא עוֹזֵר, עַד שֶׁתִּבְדְּקוּ. ${problemSpeech(P)}`, 'wave', '🏆', 'מִבְחָן! בְּעָיָה חֲדָשָׁה, אוֹתוֹ רַעְיוֹן. הַפַּעַם פּוֹתְרִים לְבַד.');
    setTimeout(() => inputs[0].focus({ preventScroll: true }), 600);

    const why = (k, v) => {
        if (k === 4) {
            const typed = inputs.slice(0, 4).map(i => Number(i.value));
            if (v === P.items.reduce((s, it) => s + it.got, 0)) return `חִיבַּרְתֶּם אֶת הַמִּסְפָּרִים שֶׁבַּבְּעָיָה. צָרִיךְ לְחַבֵּר אֶת הַתְּשׁוּבוֹת שֶׁמְּצָאתֶם לְמַעְלָה.`;
            if (v === typed.reduce((a, b) => a + b, 0) && typed.some((t, i) => t !== answers[i])) return 'הַחִיבּוּר שֶׁלָּכֶם נָכוֹן, אֲבָל אַחַת הַתְּשׁוּבוֹת לְמַעְלָה שְׁגוּיָה. תַּקְּנוּ אוֹתָהּ, וְחַבְּרוּ שׁוּב.';
            return `חַבְּרוּ אֶת אַרְבַּע הַתְּשׁוּבוֹת: {{${answers.slice(0, 4).join(' + ')}}}.`;
        }
        const it = P.items[k];
        const [g, n, d, p] = [it.got, it.n, it.d, partOf(it)];
        if (n > 1 && v === g * d) return `כְּפַלְתֶּם אֶת ${g} בְּ-${d}, אֲבָל ${g} הֵם ${n} חֲלָקִים. קוֹדֶם מְחַלְּקִים בְּ-${n}.`;
        if (n > 1 && v === p) return `מְצָאתֶם כַּמָּה בְּחֵלֶק אֶחָד: ${p}. עַכְשָׁיו כּוֹפְלִים בְּ-${d}.`;
        if (v === g) return `${g} זֶה רַק הַחֵלֶק. הַכֹּל גָּדוֹל יוֹתֵר.`;
        if (v < g) return 'הַתְּשׁוּבָה קְטַנָּה מֵהַחֵלֶק, אֲבָל הַכֹּל תָּמִיד גָּדוֹל מֵהַחֵלֶק! בִּדְקוּ אִם חִילַּקְתֶּם בִּמְקוֹם לִכְפּוֹל.';
        return test.checks >= 2 ? solutionText(it) : n === 1 ? `${g} הֵם חֵלֶק אֶחָד מִתּוֹךְ ${d}. כַּמָּה בְּכָל הַחֲלָקִים?` : `מְחַלְּקִים בַּמּוֹנֶה וְכוֹפְלִים בַּמְּכַנֶּה.`;
    };

    function check() {
        if (inputs.some(i => !i.disabled && i.value === '')) return say('מַלְּאוּ אֶת כָּל הַתֵּיבוֹת, וְאָז בִּדְקוּ.', 'think', '✏️');
        test.checks += 1;
        let wrong = 0;
        inputs.forEach((inp, k) => {
            if (inp.disabled) return;
            const v = Number(inp.value);
            const row = rows[k];
            row.classList.remove('right', 'wrong');
            void row.offsetWidth;
            if (v === answers[k]) {
                row.classList.add('right'); inp.disabled = true; notes[k].hidden = true;
            } else {
                wrong += 1; row.classList.add('wrong');
                notes[k].hidden = false; notes[k].className = 'g-msg bad'; notes[k].innerHTML = rich(why(k, v));
            }
        });
        if (test.firstTry === null) test.firstTry = 5 - wrong;
        if (!wrong) return finish();
        showBtn.hidden = test.checks < 2;
        say(wrong === 1 ? 'כִּמְעַט הַכֹּל נָכוֹן! תַּקְּנוּ אֶת מָה שֶׁמְּסוּמָּן, וּבִדְקוּ שׁוּב.' : `יֵשׁ ${wrong} תְּשׁוּבוֹת לְתַקֵּן. קִרְאוּ אֶת הַהֶעָרוֹת, תַּקְּנוּ וּבִדְקוּ שׁוּב.`, 'oops', '?');
    }

    function showAll() {
        test.revealed = true;
        inputs.forEach((inp, k) => {
            if (inp.disabled) return;
            inp.value = answers[k]; inp.disabled = true;
            rows[k].classList.remove('wrong'); rows[k].classList.add('shown');
            notes[k].hidden = false; notes[k].className = 'g-msg hint';
            notes[k].innerHTML = rich(k === 4 ? `{{${answers.slice(0, 4).join(' + ')} = ${answers[4]}}}` : solutionText(P.items[k]));
        });
        finish();
    }

    function finish() {
        test.done = true;
        checkBtn.hidden = true; showBtn.hidden = true; newBtn.hidden = false;
        const stars = test.revealed ? 0 : test.checks === 1 ? 3 : test.firstTry >= 3 ? 2 : 1;
        store.record('findwhole', !test.revealed && test.checks === 1, stars);
        refreshStats(true);
        banner.hidden = false;
        banner.replaceChildren(
            el('div', { class: 'verdict-stars' }, [1, 2, 3].map(s => el('i', { class: s <= stars ? 'on' : '', style: { '--k': s }, text: '★' }))),
            el('h3', { text: stars === 3 ? 'מוּשְׁלָם! הֲבַנְתֶּם אֶת זֶה!' : stars ? 'סִיַּמְתֶּם אֶת הַמִּבְחָן!' : 'עַכְשָׁיו רָאִיתֶם אֵיךְ פּוֹתְרִים.' }),
            el('p', { html: rich(stars === 3 ? 'כָּל הַתְּשׁוּבוֹת נְכוֹנוֹת בַּפַּעַם הָרִאשׁוֹנָה.' : stars ? `בַּבְּדִיקָה הָרִאשׁוֹנָה ${test.firstTry} מִתּוֹךְ 5 הָיוּ נְכוֹנוֹת. נַסּוּ עוֹד מִבְחָן כְּדֵי לְהִתְאַמֵּן!` : 'נַסּוּ עַכְשָׁיו מִבְחָן חָדָשׁ לְבַד.') }));
        banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (stars === 3) { confetti(); say('מוּשְׁלָם! כָּל הַתְּשׁוּבוֹת נְכוֹנוֹת בַּפַּעַם הָרִאשׁוֹנָה. הֲבַנְתֶּם אֵיךְ מוֹצְאִים אֶת הַכַּמּוּת לְפִי חֵלֶק מִמֶּנָּה!', 'happy', '🏆'); }
        else if (stars) { confettiAt(banner, 70); say('סִיַּמְתֶּם! עוֹד מִבְחָן אֶחָד, וְזֶה יִהְיֶה מוּשְׁלָם.', 'happy', '★'); }
        else say('הִנֵּה הַפִּתְרוֹן. קִרְאוּ אוֹתוֹ, וְנַסּוּ מִבְחָן חָדָשׁ לְבַד.', 'point', '👀');
    }
}

const solutionText = it => (it.n === 1
    ? `${it.got} הֵם חֵלֶק אֶחָד מִתּוֹךְ ${it.d}: {{${it.got} x ${it.d} = ${wholeOf(it)}}}.`
    : `{{${it.got} : ${it.n} = ${partOf(it)}}} (חֵלֶק אֶחָד), וְ-{{${partOf(it)} x ${it.d} = ${wholeOf(it)}}} (הַכֹּל).`);

/* ================================================================ the road */

const STAGES = [
    { icon: '📖', name: 'קוֹרְאִים', render: stRead },
    { icon: '🎯', name: 'מָה מְחַפְּשִׂים', render: stGoal },
    { icon: '🚀', name: 'מַדָּע בִּדְיוֹנִי', render: stScifi },
    { icon: '🐉', name: 'אַגָּדוֹת', render: stLegends },
    { icon: '🕵️', name: 'מֶתַח', render: box => stMany(box, 2, true) },
    { icon: '🎨', name: 'מְצוּיָּרִים', render: box => stMany(box, 3, false) },
    { icon: '➕', name: 'סִכּוּם', render: stTotal },
    { icon: '💡', name: 'הַכְּלָל', render: stRule },
    { icon: '🏆', name: 'מִבְחָן', render: stTest },
];

function drawRoad() {
    $('#road').replaceChildren(...STAGES.map((s, k) => el('button', {
        class: `road-chip ${k === at ? 'on' : k <= reached ? 'done' : ''}`, type: 'button',
        disabled: k > reached, style: { '--k': k }, onclick: () => go(k),
    }, el('span', { text: s.icon }), el('small', { text: s.name }))));
}

function go(k) {
    at = Math.max(0, Math.min(STAGES.length - 1, k));
    reached = Math.max(reached, at);
    mati.hush();
    drawRoad();
    const box = el('div', { class: 'g-stage' });
    $('#stage').replaceChildren(box);
    STAGES[at].render(box);
    $('#guided').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

startPage(() => {
    $('#guided').hidden = false;
    mati.moveTo($('#dock'));
    go(0);
});
