// Science page (science.html): energy and electricity. Home → a topic (learn / practice) → or the
// summary exam. Questions come from js/sci-data.js, pictures from js/sci-viz.js.
// Written answers are checked against the key points: by keywords, and by Chrome's built-in AI.

import { $, $$, el, confetti, confettiAt, pick } from './util.js';
import { store } from './store.js';
import { rich } from './math.js';
import { mati } from './avatar.js';
import { startPage, refreshStats } from './page.js';
import { strip } from './niqqud.js';
import { coveredPoints, canListen, listenHebrew } from './ai.js';
import { E, E_KEYS, SCI_TOPICS, makeQuestion, makeExam, EXAM_DATE } from './sci-data.js';
import { sciViz, flowView } from './sci-viz.js';

const PRAISE = ['כָּל הַכָּבוֹד!', 'מְעוּלֶּה!', 'נָכוֹן מְאוֹד!', 'בּוּל!', 'אַלּוּפִים!', 'מַדְעָנִים אֲמִיתִּיִּים!'];
const AGAIN = ['כִּמְעַט! נַסּוּ שׁוּב.', 'עוֹד לֹא. חִשְׁבוּ שׁוּב!', 'לֹא נוֹרָא, טוֹעִים וְלוֹמְדִים. נַסּוּ שׁוּב!'];

const view = { topic: null, tab: 'learn', q: null, tries: 0, done: false, exam: null };
const say = (text, feel = 'point', chestSign, bubble) => mati.say(text, { feel, chestSign, bubble });

/* ================================================================ home */

function countdown() {
    const days = Math.ceil((EXAM_DATE - new Date()) / 86400000);
    if (days < 0) return null;
    return days === 0 ? 'הַמִּבְחָן הַיּוֹם! בְּהַצְלָחָה! 🍀' : days === 1 ? 'הַמִּבְחָן מָחָר! 💪' : `עוֹד ${days} יָמִים לַמִּבְחָן!`;
}

function showHome() {
    view.topic = null;
    view.exam = null;
    $('#sci-home').hidden = false;
    $('#sci-topic').hidden = true;
    $('#sci-exam').hidden = true;
    mati.moveTo($('#home-mati'));
    const cd = countdown();
    $('#countdown').hidden = !cd;
    $('#countdown').textContent = cd ?? '';
    $('#sci-topics').replaceChildren(
        ...SCI_TOPICS.map((t, i) => {
            const p = store.topic(t.id);
            return el('button', { class: 'topic-card', type: 'button', style: { '--c': t.color, '--i': i }, onclick: () => openTopic(t.id) },
                el('span', { class: 'tc-num', text: i + 1 }),
                el('span', { class: 'tc-icon', text: t.icon }),
                el('h3', { text: t.title }),
                el('p', { text: t.sub }),
                el('div', { class: 'tc-foot' },
                    el('span', { class: 'tc-level', text: `${t.lesson.length} שְׁקָפִים` }),
                    el('span', { class: 'tc-ok', text: p.ok ? `✓ ${p.ok}` : 'חָדָשׁ!' })));
        }),
        el('button', { class: 'topic-card exam-card', type: 'button', style: { '--c': '#f472b6', '--i': SCI_TOPICS.length }, onclick: startExam },
            el('span', { class: 'tc-icon', text: '🎓' }),
            el('h3', { text: 'מִבְחָן מְסַכֵּם' }),
            el('p', { text: '12 שְׁאֵלוֹת מִכָּל הַנּוֹשְׂאִים, כְּמוֹ בַּמִּבְחָן הָאֲמִיתִּי' }),
            el('div', { class: 'tc-foot' }, el('span', { class: 'tc-level', text: cd ?? '' }), el('span', { class: 'tc-ok', text: store.get('sciBest') != null ? `שִׂיא: ${store.get('sciBest')}%` : 'בּוֹאוּ!' }))));
    scrollTo({ top: 0 });
}

/* ================================================================ topic */

function openTopic(id, tab) {
    const t = SCI_TOPICS.find(x => x.id === id);
    view.topic = t;
    $('#sci-home').hidden = true;
    $('#sci-exam').hidden = true;
    $('#sci-topic').hidden = false;
    $('#sci-topic').style.setProperty('--c', t.color);
    $('#t-title').replaceChildren(el('span', { text: t.icon }), ' ', t.title);
    mati.moveTo($('#dock'));
    showTab(tab ?? (store.topic(id).tries ? 'practice' : 'learn'));
    scrollTo({ top: 0 });
}

function showTab(tab) {
    view.tab = tab;
    mati.hush();
    $$('#sci-topic .tabs [role="tab"]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    if (tab === 'learn') renderLearn();
    else newQuestion();
}

function renderLearn() {
    const t = view.topic;
    const steps = [...t.lesson.map(s => ({ ...s, tag: 'לוֹמְדִים' })), { he: 'זֶהוּ, עַכְשָׁיו אַתֶּם יוֹדְעִים! בּוֹאוּ נְתַרְגֵּל.', tag: 'סִיַּמְנוּ', end: true }];
    let at = 0;
    const dots = el('div', { class: 'l-dots' }, steps.map((_, k) => el('button', { type: 'button', 'aria-label': `שקף ${k + 1}`, onclick: () => go(k) })));
    const board = el('div', { class: 'board' });
    const prev = el('button', { class: 'btn ghost', type: 'button', text: '→ הַקּוֹדֵם', onclick: () => go(at - 1) });
    const next = el('button', { class: 'btn primary big', type: 'button', onclick: () => (steps[at].end ? showTab('practice') : go(at + 1)) });
    $('#stage').replaceChildren(el('div', { class: 'lesson' }, dots, board, el('div', { class: 'l-nav' }, prev, next)));
    function go(k) {
        at = Math.max(0, Math.min(steps.length - 1, k));
        const s = steps[at];
        [...dots.children].forEach((d, i) => { d.className = i === at ? 'on' : i < at ? 'done' : ''; });
        board.replaceChildren(...[
            el('span', { class: 'board-tag', text: s.tag }),
            el('p', { class: 'board-text', html: rich(s.he) }),
            sciViz(s.viz),
            s.end && el('div', { class: 'board-end', text: '🔬' }),
        ].filter(Boolean));
        board.classList.remove('in'); void board.offsetWidth; board.classList.add('in');
        prev.disabled = at === 0;
        next.textContent = s.end ? 'לְתַרְגּוּל! ✏️' : 'הַבָּא ←';
        say(s.he, s.end ? 'happy' : 'point', s.end ? '🔬' : String(at + 1));
        if (s.end) confettiAt(board, 60);
    }
    go(0);
}

/* ================================================================ practice */

function newQuestion() {
    Object.assign(view, { q: makeQuestion(view.topic), tries: 0, done: false, revealed: false });
    const box = el('div', { class: 'practice' });
    $('#stage').replaceChildren(box);
    view.fb = renderQuestion(box, view.q, { onResult: practiceResult });
    box.append(el('div', { class: 'ex-actions' },
        el('button', { class: 'btn ghost', type: 'button', text: '👀 הַרְאוּ לִי אֶת הַתְּשׁוּבָה', onclick: reveal }),
        el('button', { class: 'btn ghost', type: 'button', text: '🎲 שְׁאֵלָה אַחֶרֶת', onclick: newQuestion })));
    const hi = pick(['הִנֵּה שְׁאֵלָה!', 'מוּכָנִים? הִנֵּה עוֹד אַחַת!', 'בּוֹאוּ נִרְאֶה אֶת זֶה!']);
    say(`${hi} ${view.q.he}`, 'point', '?', hi);
}

function reveal() {
    if (view.done) return;
    view.done = true;
    view.revealed = true;
    const fb = view.fb;
    fb.replaceChildren(el('div', { class: 'panel' },
        el('h3', { text: '👀 הַתְּשׁוּבָה' }),
        answerKey(view.q),
        el('button', { class: 'btn primary', type: 'button', text: 'שְׁאֵלָה חֲדָשָׁה ←', onclick: newQuestion })));
    view.q.lock?.();
    say(`הִנֵּה הַתְּשׁוּבָה. ${plainExplain(view.q)}`, 'point', '👀', 'הִנֵּה הַתְּשׁוּבָה. קִרְאוּ אוֹתָהּ, וְנַסּוּ שְׁאֵלָה חֲדָשָׁה.');
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

const plainExplain = q => (q.kind === 'open' ? q.model : q.explain);

function answerKey(q) {
    if (q.kind === 'open') return el('div', { class: 'note hint' }, el('span', { text: '📝' }), el('p', { html: rich(q.model) }));
    if (q.kind === 'flow') return el('div', {}, flowView(q.flow).root, el('p', { class: 'g-text', html: rich(q.explain) }));
    return el('div', { class: 'note hint' }, el('span', { text: '💡' }), el('p', { html: rich(q.explain) }));
}

/** result: { ok, remarks, final } — final: the question can't be retried (true/false missed, exam). */
function practiceResult({ ok, remarks = [], final }) {
    if (view.done) return;
    view.tries += 1;
    const q = view.q;
    if (ok || final) view.done = true;
    const stars = ok ? (view.revealed ? 0 : Math.max(1, 4 - view.tries)) : 0;
    if (ok) store.record(q.topic, true, stars);
    else if (view.tries === 1) store.record(q.topic, false, 0);
    refreshStats(true);
    const title = ok ? pick(PRAISE) : final ? 'לֹא נוֹרָא, עַכְשָׁיו אַתֶּם יוֹדְעִים!' : pick(AGAIN);
    const showKey = ok || final;
    const fb = view.fb;
    fb.replaceChildren(el('div', { class: `verdict ${ok ? 'ok' : 'bad'}` },
        el('div', { class: 'verdict-head' },
            el('span', { class: 'verdict-icon', text: ok ? '🎉' : '🤔' }),
            el('h3', { text: title }),
            ok && el('span', { class: 'verdict-stars' }, [1, 2, 3].map(n => el('i', { class: n <= stars ? 'on' : '', style: { '--k': n }, text: '★' })))),
        remarks.length ? el('ul', { class: 'remarks' }, remarks.map(r => el('li', { html: rich(r) }))) : null,
        showKey && answerKey(q),
        el('div', { class: 'verdict-actions' },
            showKey
                ? el('button', { class: 'btn primary big', type: 'button', text: 'שְׁאֵלָה הַבָּאָה ←', onclick: newQuestion })
                : el('button', { class: 'btn ghost', type: 'button', text: '👀 הַרְאוּ לִי אֶת הַתְּשׁוּבָה', onclick: reveal }))));
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (ok) {
        confettiAt(fb, 110);
        say(`${title} ${plainExplain(q)}`, 'happy', '✓', title);
    } else {
        say(remarks[0] ?? title, 'oops', '?');
    }
}

/* ================================================================ one question, any kind */

/**
 * Draw a question into `box`, with a feedback area under it (returned).
 * onResult({ ok, remarks, final }) is called on every check.
 * once: one try only (the exam).
 */
function renderQuestion(box, q, { onResult, once = false }) {
    const card = el('div', { class: 'ex-card' },
        el('div', { class: 'ex-top' }, el('span', { class: 'ex-tag', text: KIND_TAG[q.kind] })),
        el('p', { class: 'ex-text', html: rich(q.he) }),
        q.viz && sciViz(q.viz));
    const body = RENDER[q.kind](q, onResult, once);
    // Each question has its own feedback area: the practice and exam screens can both be in the page.
    const fb = el('div', { class: 'feedback' });
    box.append(card, body, fb);
    return fb;
}

const KIND_TAG = { choice: 'בְּחִירָה', tf: 'נָכוֹן אוֹ לֹא?', sort: 'מִיּוּן', match: 'הַתְאָמָה', flow: 'תַּרְשִׁים זְרִימָה', link: 'עוֹבֶרֶת אוֹ מוּמֶּרֶת?', open: 'כִּתְבוּ תְּשׁוּבָה' };

/* ---------------------------------------------------------------- choice, true / false, link */

function choiceButtons(q, options, correct, onResult, once, whyOf) {
    const wrap = el('div', { class: `choices ${options.length === 2 ? 'two' : ''}` });
    let over = false;
    options.forEach((o, i) => wrap.append(el('button', {
        class: 'choice-btn', type: 'button', html: rich(o),
        onclick: e => {
            if (over || e.currentTarget.classList.contains('wrong')) return;
            const ok = i === correct;
            e.currentTarget.classList.add(ok ? 'right' : 'wrong');
            const final = ok || once || options.length === 2;
            if (final) { over = true; if (!ok) wrap.children[correct].classList.add('right'); }
            onResult({ ok, final, remarks: ok ? [] : [whyOf(i)].filter(Boolean) });
        },
    })));
    q.lock = () => { over = true; wrap.children[correct]?.classList.add('right'); };
    return wrap;
}

const RENDER = {
    choice: (q, onResult, once) => choiceButtons(q, q.options, q.correct, onResult, once, i => q.why?.[i] ?? (once ? null : 'חִשְׁבוּ שׁוּב, וְנַסּוּ תְּשׁוּבָה אַחֶרֶת.')),
    tf: (q, onResult, once) => choiceButtons(q, ['נָכוֹן ✓', 'לֹא נָכוֹן ✗'], q.ok ? 0 : 1, onResult, once, () => null),
    link: (q, onResult, once) => el('div', { class: 'q-flow' }, flowView(q.flow, { at: q.at }).root, choiceButtons(q, q.options, q.correct, onResult, once, () => 'אִם סוּג הָאֶנֶרְגְּיָה נִשְׁאָר אוֹתוֹ דָּבָר, הִיא עוֹבֶרֶת. אִם הַסּוּג מִשְׁתַּנֶּה, הִיא מוּמֶּרֶת.')),
    sort: renderSort,
    match: renderMatch,
    flow: renderFlow,
    open: renderOpen,
};

/* ---------------------------------------------------------------- sort into two bins */

function renderSort(q, onResult, once) {
    const place = new Map();               // item index → bin
    let picked = null;
    let over = false;
    const pool = el('div', { class: 'sort-pool' });
    const bins = q.bins.map((b, bi) => el('div', { class: 'sort-bin', 'data-bin': bi, onclick: () => drop(bi), ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); picked = Number(e.dataTransfer.getData('text')); drop(bi); } },
        el('h4', {}, el('span', { text: b.icon }), ' ', b.he), el('div', { class: 'sort-items' })));
    const check = el('button', { class: 'btn primary', type: 'button', text: 'בְּדִיקָה ✓', disabled: true, onclick: doCheck });

    const chip = i => el('button', {
        class: `sort-chip ${picked === i ? 'picked' : ''}`, type: 'button', draggable: 'true', text: q.items[i].he,
        ondragstart: e => e.dataTransfer.setData('text', String(i)),
        onclick: e => {
            e.stopPropagation();
            if (over) return;
            if (place.has(i)) { place.delete(i); picked = null; }
            else picked = picked === i ? null : i;
            draw();
        },
    });
    function drop(bi) {
        if (over || picked == null) return;
        place.set(picked, bi);
        picked = null;
        draw();
    }
    function draw() {
        pool.replaceChildren(...q.items.map((_, i) => (place.has(i) ? null : chip(i))).filter(Boolean));
        bins.forEach((b, bi) => b.querySelector('.sort-items').replaceChildren(...[...place].filter(([, x]) => x === bi).map(([i]) => chip(i))));
        bins.forEach(b => b.classList.toggle('ready', picked != null));
        check.disabled = place.size < q.items.length;
        if (!pool.children.length) pool.append(el('small', { class: 'sort-done', text: 'כָּל הַפְּרִיטִים בְּמָקוֹם. לַחֲצוּ "בְּדִיקָה".' }));
    }
    function doCheck() {
        const wrong = [...place].filter(([i, bi]) => q.items[i].bin !== bi).map(([i]) => i);
        bins.forEach(b => b.querySelectorAll('.sort-chip').forEach(c => {
            const i = q.items.findIndex(it => it.he === c.textContent);
            c.classList.add(wrong.includes(i) ? 'wrong' : 'right');
        }));
        const ok = !wrong.length;
        if (ok || once) over = true;
        onResult({ ok, final: once, remarks: ok ? [] : [`${wrong.length} ${wrong.length === 1 ? 'פְּרִיט נִמְצָא' : 'פְּרִיטִים נִמְצְאוּ'} בַּמָּקוֹם הַלֹּא נָכוֹן${once ? '' : '. הֵם חוֹזְרִים לְמַעְלָה: נַסּוּ שׁוּב.'}`] });
        if (!ok && !once) setTimeout(() => { wrong.forEach(i => place.delete(i)); draw(); }, 1400);
    }
    q.lock = () => { over = true; q.items.forEach((it, i) => place.set(i, it.bin)); draw(); bins.forEach(b => b.querySelectorAll('.sort-chip').forEach(c => c.classList.add('right'))); };
    draw();
    return el('div', { class: 'sort-box' }, pool, el('div', { class: 'sort-bins' }, bins), check);
}

/* ---------------------------------------------------------------- match pairs */

function renderMatch(q, onResult, once) {
    const rights = q.pairs.map((p, i) => ({ text: p[1], i })).sort(() => Math.random() - .5);
    const pairOf = new Map();              // left index → right index
    let sel = null;
    let over = false;
    const lefts = q.pairs.map((p, li) => el('button', { class: 'm-left', type: 'button', onclick: () => { if (over) return; if (pairOf.has(li)) pairOf.delete(li); sel = li; draw(); } },
        el('b', { text: p[0] }), el('span', { class: 'm-slot' })));
    const pool = el('div', { class: 'm-pool' });
    const check = el('button', { class: 'btn primary', type: 'button', text: 'בְּדִיקָה ✓', disabled: true, onclick: doCheck });
    function draw() {
        lefts.forEach((b, li) => {
            b.classList.toggle('sel', sel === li);
            const r = pairOf.get(li);
            b.querySelector('.m-slot').textContent = r == null ? (sel === li ? '👈 בַּחֲרוּ תַּפְקִיד' : '') : q.pairs[r][1];
            b.classList.toggle('paired', r != null);
        });
        const used = new Set(pairOf.values());
        pool.replaceChildren(...rights.filter(r => !used.has(r.i)).map(r => el('button', {
            class: 'm-right', type: 'button', text: r.text,
            onclick: () => {
                if (over) return;
                const li = sel ?? lefts.findIndex((_, k) => !pairOf.has(k));
                if (li < 0) return;
                pairOf.set(li, r.i);
                sel = lefts.findIndex((_, k) => !pairOf.has(k));
                if (sel < 0) sel = null;
                draw();
            },
        })));
        check.disabled = pairOf.size < q.pairs.length;
    }
    function doCheck() {
        const wrong = [...pairOf].filter(([li, ri]) => li !== ri).map(([li]) => li);
        lefts.forEach((b, li) => b.classList.add(wrong.includes(li) ? 'wrong' : 'right'));
        const ok = !wrong.length;
        if (ok || once) over = true;
        onResult({ ok, final: once, remarks: ok ? [] : [`${wrong.length} הַתְאָמוֹת לֹא נְכוֹנוֹת${once ? '' : '. הֵן מִתְבַּטְּלוֹת: נַסּוּ שׁוּב.'}`] });
        if (!ok && !once) setTimeout(() => { wrong.forEach(li => pairOf.delete(li)); lefts.forEach(b => b.classList.remove('wrong', 'right')); sel = wrong[0]; draw(); }, 1400);
    }
    q.lock = () => { over = true; q.pairs.forEach((_, i) => pairOf.set(i, i)); sel = null; draw(); lefts.forEach(b => b.classList.add('right')); };
    sel = 0;
    draw();
    return el('div', { class: 'match-box' }, el('div', { class: 'm-lefts' }, lefts), el('p', { class: 'm-tip', text: 'בַּחֲרוּ רְכִיב, וְאָז לַחֲצוּ עַל הַתַּפְקִיד שֶׁלּוֹ:' }), pool, check);
}

/* ---------------------------------------------------------------- flow diagram blanks */

function renderFlow(q, onResult, once) {
    const { root, slots } = flowView(q.flow, { blanks: q.blanks });
    const truth = idx => (idx < q.flow.nodes.length ? q.flow.nodes[idx][0] : q.flow.waste[idx - q.flow.nodes.length][0]);
    let active = slots[0];
    let over = false;
    const mark = () => slots.forEach(s => s.el.classList.toggle('active', s === active && !over));
    slots.forEach(s => s.el.addEventListener('click', () => { if (over) return; active = s; s.clear(); mark(); update(); }));
    const check = el('button', { class: 'btn primary', type: 'button', text: 'בְּדִיקָה ✓', disabled: true, onclick: doCheck });
    const bank = el('div', { class: 'e-bank' }, E_KEYS.map(k => el('button', {
        class: `e-chip e-${k}`, type: 'button', onclick: () => {
            if (over || !active) return;
            active.fill(k);
            active = slots.find(s => !s.key) ?? null;
            mark(); update();
        },
    }, el('span', { text: E[k].icon }), E[k].short)));
    function update() { check.disabled = slots.some(s => !s.key); }
    function doCheck() {
        const wrong = slots.filter(s => s.key !== truth(s.idx));
        slots.forEach(s => s.el.classList.add(wrong.includes(s) ? 'wrong' : 'right'));
        const ok = !wrong.length;
        if (ok || once) over = true;
        mark();
        onResult({ ok, final: once, remarks: ok ? [] : wrong.map(s => `בַּמָּקוֹם הַזֶּה לֹא ${E[s.key].name}. ${E[s.key].def}`) });
        if (!ok && !once) setTimeout(() => { wrong.forEach(s => { s.clear(); s.el.classList.remove('wrong'); }); slots.forEach(s => s.el.classList.remove('right')); active = wrong[0]; mark(); update(); }, 1600);
    }
    q.lock = () => { over = true; slots.forEach(s => { s.fill(truth(s.idx)); s.el.classList.add('right'); }); mark(); };
    mark();
    return el('div', { class: 'q-flow' }, root, el('p', { class: 'm-tip', text: 'לַחֲצוּ עַל סוּג הָאֶנֶרְגְּיָה הַמַּתְאִים לְכָל "?":' }), bank, check);
}

/* ---------------------------------------------------------------- written answer */

const norm = s => strip(String(s)).replace(/[^א-ת0-9a-zA-Z ]/g, ' ').replace(/\s+/g, ' ').trim();

function renderOpen(q, onResult, once) {
    const area = el('textarea', { class: 'open-in', rows: 4, placeholder: 'כתבו כאן את התשובה במילים שלכם...', dir: 'rtl' });
    const mic = canListen() && el('button', { class: 'btn ghost', type: 'button', text: '🎤 עֲנוּ בְּקוֹל', onclick: toggleMic });
    const check = el('button', { class: 'btn primary', type: 'button', text: 'בְּדִיקָה ✓', onclick: doCheck });
    const status = el('div', { class: 'open-status', hidden: true });
    const result = el('ul', { class: 'open-points', hidden: true });
    let listening = null;
    let over = false;

    async function toggleMic() {
        if (listening) { listening.stop(); return; }
        const before = area.value.trim();
        mic.textContent = '⏹️ סִיַּמְתִּי לְדַבֵּר';
        mic.classList.add('rec');
        listening = listenHebrew(t => { area.value = `${before ? `${before} ` : ''}${t}`; });
        await listening.promise;
        listening = null;
        mic.textContent = '🎤 עֲנוּ בְּקוֹל';
        mic.classList.remove('rec');
    }

    async function doCheck() {
        if (over) return;
        const answer = area.value.trim();
        if (answer.length < 3) return say('כִּתְבוּ תְּשׁוּבָה קְצָרָה, אוֹ לַחֲצוּ עַל הַמִּיקְרוֹפוֹן וְעֲנוּ בְּקוֹל.', 'think', '✏️');
        listening?.stop();
        check.disabled = true;
        status.hidden = false;
        status.replaceChildren(el('i', { class: 'spin' }), el('span', { text: 'מַתִּי קוֹרֵא אֶת הַתְּשׁוּבָה...' }));
        mati.feel('think', '🤔');
        const plain = ` ${norm(answer)} `;
        const byWords = q.points.map(p => p.kw.some(k => plain.includes(norm(k))));
        const byAI = await coveredPoints({ question: q.en, points: q.points.map(p => p.en), answer });
        const covered = q.points.map((_, i) => byWords[i] || !!byAI?.[i]);
        status.hidden = true;
        check.disabled = false;
        const n = covered.filter(Boolean).length;
        const ok = n >= q.need;
        if (ok || once) { over = true; area.disabled = true; check.hidden = true; if (mic) mic.hidden = true; }
        result.hidden = false;
        result.replaceChildren(...q.points.map((p, i) => el('li', { class: covered[i] ? 'yes' : 'no' }, el('b', { text: covered[i] ? '✓' : '○' }), el('span', { html: rich(p.he) }))));
        const remarks = ok
            ? [`כְּתַבְתֶּם ${n} מִתּוֹךְ ${q.points.length} רַעְיוֹנוֹת חֲשׁוּבִים${q.need < q.points.length ? `, וְצָרִיךְ ${q.need}` : ''}.`]
            : [`צָרִיךְ ${q.need} רַעְיוֹנוֹת, וּמָצָאתִי ${n}. הִסְתַּכְּלוּ עַל הָרְשִׁימָה: הַסִּימָן ○ מְסַמֵּן מָה עוֹד אֶפְשָׁר לִכְתּוֹב.${once ? '' : ' הוֹסִיפוּ וּבִדְקוּ שׁוּב.'}`];
        if (!byAI && !ok) remarks.push('בָּדַקְתִּי לְפִי מִילּוֹת מַפְתֵּחַ. אִם כְּתַבְתֶּם אֶת הָרַעְיוֹן בְּמִילִּים אֲחֵרוֹת, הַשְׁווּ לַתְּשׁוּבָה לְדוּגְמָה.');
        onResult({ ok, final: once, remarks });
    }
    q.lock = () => { over = true; area.disabled = true; check.hidden = true; if (mic) mic.hidden = true; };
    return el('div', { class: 'open-box' }, area, el('div', { class: 'open-actions' }, check, mic), status, result);
}

/* ================================================================ the summary exam */

function startExam() {
    view.exam = { list: makeExam(12), at: 0, right: 0, wrongTopics: [] };
    $('#sci-home').hidden = true;
    $('#sci-topic').hidden = true;
    $('#sci-exam').hidden = false;
    mati.moveTo($('#exam-dock'));
    examQuestion();
}

function examQuestion() {
    const X = view.exam;
    const q = X.list[X.at];
    const box = $('#exam-stage');
    let answered = false;
    box.replaceChildren(el('div', { class: 'exam-bar' },
        el('b', { text: `שְׁאֵלָה ${X.at + 1} מִתּוֹךְ ${X.list.length}` }),
        el('div', { class: 'exam-progress' }, el('i', { style: { width: `${(X.at / X.list.length) * 100}%` } })),
        el('span', { text: `✓ ${X.right}` })));
    const qbox = el('div', { class: 'practice' });
    box.append(qbox);
    const fb = renderQuestion(qbox, q, {
        once: true,
        onResult: ({ ok, remarks }) => {
            if (answered) return;
            answered = true;
            if (ok) X.right += 1; else X.wrongTopics.push(q.topic);
            const last = X.at === X.list.length - 1;
            fb.replaceChildren(el('div', { class: `verdict ${ok ? 'ok' : 'bad'}` },
                el('div', { class: 'verdict-head' }, el('span', { class: 'verdict-icon', text: ok ? '✅' : '❌' }), el('h3', { text: ok ? pick(PRAISE) : 'לֹא נָכוֹן' })),
                !ok && remarks.length ? el('ul', { class: 'remarks' }, remarks.map(r => el('li', { html: rich(r) }))) : null,
                answerKey(q),
                el('div', { class: 'verdict-actions' }, el('button', { class: 'btn primary big', type: 'button', text: last ? 'לַצִּיּוּן שֶׁלִּי 🎓' : 'הַשְּׁאֵלָה הַבָּאָה ←', onclick: () => { X.at += 1; if (last) examEnd(); else examQuestion(); } }))));
            q.lock?.();
            if (ok) say(pick(PRAISE), 'happy', '✓');
            else say(`לֹא נָכוֹן. ${plainExplain(q)}`, 'oops', '✗', 'לֹא נָכוֹן. קִרְאוּ אֶת הַהֶסְבֵּר.');
            fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },
    });
    say(q.he, 'point', String(X.at + 1));
    scrollTo({ top: 0, behavior: 'smooth' });
}

function examEnd() {
    const X = view.exam;
    const pct = Math.round((X.right / X.list.length) * 100);
    const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0;
    store.record('sci-exam', pct >= 70, stars);
    if (store.get('sciBest') == null || pct > store.get('sciBest')) store.set('sciBest', pct);
    refreshStats(true);
    const weak = [...new Set(X.wrongTopics)].map(id => SCI_TOPICS.find(t => t.id === id));
    const box = $('#exam-stage');
    box.replaceChildren(el('div', { class: 'exam-end' },
        el('div', { class: 'grade', style: { '--p': pct } }, el('b', { text: `${pct}` }), el('small', { text: 'צִיּוּן' })),
        el('div', { class: 'verdict-stars' }, [1, 2, 3].map(s => el('i', { class: s <= stars ? 'on' : '', style: { '--k': s }, text: '★' }))),
        el('h3', { text: pct >= 90 ? 'מְצוּיָּן! אַתֶּם מוּכָנִים לַמִּבְחָן!' : pct >= 70 ? 'יָפֶה מְאוֹד! עוֹד קְצָת חֲזָרָה, וְזֶה מוּשְׁלָם.' : 'כְּדַאי לַחֲזוֹר עַל כַּמָּה נוֹשְׂאִים.' }),
        el('p', { text: `עֲנִיתֶם נָכוֹן עַל ${X.right} מִתּוֹךְ ${X.list.length} שְׁאֵלוֹת.` }),
        weak.length && el('div', { class: 'weak' },
            el('h4', { text: 'כְּדַאי לַחֲזוֹר עַל:' }),
            el('div', { class: 'weak-list' }, weak.map(t => el('button', { class: 'btn ghost', type: 'button', onclick: () => openTopic(t.id, 'learn') }, el('span', { text: t.icon }), ' ', t.title)))),
        el('div', { class: 'test-actions' },
            el('button', { class: 'btn primary big', type: 'button', text: 'מִבְחָן חָדָשׁ 🎲', onclick: startExam }),
            el('button', { class: 'btn ghost', type: 'button', text: '→ לְכָל הַנּוֹשְׂאִים', onclick: showHome }))));
    if (stars >= 2) confetti();
    say(`הַצִּיּוּן שֶׁלָּכֶם: ${pct}. ${pct >= 90 ? 'מְצוּיָּן! אַתֶּם מוּכָנִים לַמִּבְחָן!' : pct >= 70 ? 'יָפֶה מְאוֹד!' : 'כְּדַאי לַחֲזוֹר עַל הַנּוֹשְׂאִים שֶׁבָּרְשִׁימָה.'}`, stars >= 2 ? 'happy' : 'point', `${pct}`);
}

/* ================================================================ start */

$$('#sci-topic .tabs [role="tab"]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#t-back').addEventListener('click', () => { mati.hush(); showHome(); });
$('#exam-back').addEventListener('click', () => { mati.hush(); showHome(); });

startPage(() => {
    showHome();
    const name = store.get('name');
    const cd = countdown();
    say(`${name ? `שָׁלוֹם ${name}! ` : ''}בָּרוּכִים הַבָּאִים לַמַּדָּעִים: אֶנֶרְגְּיָה וְחַשְׁמַל. ${cd ?? ''} בַּחֲרוּ נוֹשֵׂא, אוֹ נַסּוּ אֶת הַמִּבְחָן הַמְּסַכֵּם.`, 'wave', '⚡');
    if (location.hash === '#exam') startExam();
});

