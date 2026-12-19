// A teaching unit page (unit.html?u=div-a): learn every question type → practice together
// (guided steps, the pupil does every calculation) → quiz (no help, a grade).
// Content: js/units-div.js. Shares the header and the AI gate (js/page.js) with the other pages.

import { $, el, confetti, confettiAt, pick } from './util.js';
import { store } from './store.js';
import { rich, mathHTML } from './math.js';
import { mati } from './avatar.js';
import { startPage, refreshStats } from './page.js';
import { f, F } from './frac.js';
import { shuffle } from './gen.js';
import { UNITS } from './units-div.js';

const id = new URLSearchParams(location.search).get('u') in UNITS ? new URLSearchParams(location.search).get('u') : 'div-a';
const U = UNITS[id];
const say = (text, feel = 'point', chestSign, bubble) => mati.say(text, { feel, chestSign, bubble });
const PRAISE = ['כָּל הַכָּבוֹד!', 'מְעוּלֶּה!', 'נָכוֹן!', 'בּוּל!', 'אַלּוּפִים!', 'יוֹפִי!'];

/* ================================================================ fraction circles */

/**
 * "שברים בעיגולים": n circles, each cut into d equal parts.
 * mode 'count' colours the parts one by one; 'group' colours them in groups of `group` parts.
 * Returns { root, show(mode, group) }.
 */
function pieView({ n, d, mode, group }) {
    const R = 32, C = 36;
    const sectors = [];
    const circles = Array.from({ length: n }, (_, c) => {
        const paths = Array.from({ length: d }, (_, i) => {
            const a1 = -Math.PI / 2 + (2 * Math.PI * i) / d, a2 = -Math.PI / 2 + (2 * Math.PI * (i + 1)) / d;
            const p = (a, r = R) => `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d === 1 ? `M${C} ${C - R} A${R} ${R} 0 1 1 ${C - .01} ${C - R} Z` : `M${C} ${C} L${p(a1)} A${R} ${R} 0 0 1 ${p(a2)} Z`);
            path.setAttribute('class', 'sec');
            sectors.push(path);
            return path;
        });
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 72 72');
        svg.setAttribute('class', 'pie');
        svg.style.setProperty('--c', c);
        svg.append(...paths);
        return svg;
    });
    const label = el('div', { class: 'pie-label' });
    const root = el('div', { class: 'viz pies' }, el('div', { class: 'pie-row', dir: 'rtl' }, circles), label);
    function show(m, g) {
        sectors.forEach((s, i) => {
            s.setAttribute('class', 'sec');
            s.style.removeProperty('--k');
            if (m === 'count1' && i < d) { s.classList.add('on'); s.style.setProperty('--k', i); }
            if (m === 'count') { s.classList.add('on'); s.style.setProperty('--k', i); }
            if (m === 'group') {
                const k = Math.floor(i / g);
                if ((k + 1) * g <= sectors.length) { s.classList.add(`g${k % 3}`); s.style.setProperty('--k', k); }
                else s.classList.add('rest');
            }
        });
        label.textContent = m === 'count1' ? `${d} חֲלָקִים בְּשָׁלֵם אֶחָד` : m === 'count' ? `${n * d} חֲלָקִים` : m === 'group' ? `${Math.floor((n * d) / g)} קְבוּצוֹת שֶׁל ${g}${(n * d) % g ? `, וְעוֹד ${(n * d) % g} חֲלָקִים` : ''}` : '';
    }
    if (mode) show(mode, group);
    return { root, show };
}

/* ================================================================ answer boxes */

const digits = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
const num = (cls, label) => el('input', { class: cls, inputmode: 'numeric', autocomplete: 'off', 'aria-label': label, oninput: digits });

/**
 * An answer box for one question. onAnswer(value, button) is called on every try:
 * number (int), F (frac), option index (choice) or '<' / '=' / '>' (sign).
 * Returns { root, lock(rightValue) }.
 */
function answerBox(q, onAnswer) {
    if (q.kind === 'choice' || q.kind === 'sign') {
        const opts = q.kind === 'sign' ? ['<', '=', '>'] : q.options;
        const wrap = el('div', { class: q.kind === 'sign' ? 'signs' : `choices ${opts.length === 2 ? 'two' : ''}` });
        const btns = opts.map((o, i) => el('button', {
            class: q.kind === 'sign' ? 'sign-btn' : 'choice-btn', type: 'button', html: q.kind === 'sign' ? mathHTML(o, 'xl') : rich(o),
            onclick: e => { if (!wrap.classList.contains('locked') && !e.currentTarget.classList.contains('wrong')) onAnswer(q.kind === 'sign' ? o : i, e.currentTarget); },
        }));
        wrap.append(...btns);
        return {
            root: wrap,
            lock(v) { wrap.classList.add('locked'); btns[q.kind === 'sign' ? opts.indexOf(v) : v]?.classList.add('right'); },
        };
    }
    const form = el('form', { class: 'u-answer', onsubmit: e => { e.preventDefault(); const v = read(); if (v != null) onAnswer(v); else say('כִּתְבוּ תְּשׁוּבָה בַּתֵּיבוֹת.', 'think', '✏️'); } });
    let read;
    if (q.kind === 'int') {
        const w = num('fin-w wide', 'תשובה');
        read = () => (w.value === '' ? null : Number(w.value));
        form.append(el('div', { class: 'fin', dir: 'ltr' }, w));
        form.lockWith = v => { w.value = v; w.disabled = true; };
    } else {
        const w = num('fin-w', 'שלם'), n = num('fin-n', 'מונה'), d = num('fin-d', 'מכנה');
        read = () => {
            if (n.value === '' && d.value === '') return w.value === '' ? null : f(Number(w.value));
            if (n.value === '' || d.value === '' || Number(d.value) === 0) return null;
            return f(Number(n.value), Number(d.value)).add(f(Number(w.value) || 0));
        };
        form.append(el('div', { class: 'fin', dir: 'ltr' }, w, el('div', { class: 'fin-f' }, n, el('i'), d)));
        form.lockWith = v => {
            const x = v instanceof F ? v : f(v);
            const W = Math.floor(x.n / x.d), N = x.n - W * x.d;
            w.value = W || (N ? '' : '0'); n.value = N || ''; d.value = N ? x.d : '';
            [w, n, d].forEach(i => { i.disabled = true; });
        };
    }
    if (q.unit) form.append(el('span', { class: 'unit', text: q.unit }));
    form.append(el('button', { class: 'btn primary', type: 'submit', text: 'בְּדִיקָה ✓' }));
    if (q.kind === 'frac') form.append(el('small', { class: 'typed-tip', text: 'שָׁלֵם מִשְּׂמֹאל, מוֹנֶה לְמַעְלָה, מְכַנֶּה לְמַטָּה. מִסְפָּר שָׁלֵם? רַק בַּתֵּיבָה הַשְּׂמָאלִית.' }));
    setTimeout(() => form.querySelector('input')?.focus({ preventScroll: true }), 400);
    return {
        root: form,
        lock(v) { form.classList.add('locked'); form.lockWith(v); form.querySelector('button[type=submit]')?.remove(); form.querySelector('.typed-tip')?.remove(); },
    };
}

const isRight = (q, v) => (q.kind === 'frac' ? v instanceof F && v.eq(q.answer instanceof F ? q.answer : f(q.answer)) : v === q.answer);
const keyOf = (q, v) => (q.kind === 'frac' ? v.mk() : String(v));
const answerText = q => (q.kind === 'choice' ? q.options[q.answer] : q.kind === 'sign' ? `{{${q.answer}}}` : `{{${(q.answer instanceof F ? q.answer : f(q.answer)).mk()}}}`);

/* ================================================================ stage 1: learn */

function stLearn(box) {
    const slides = [
        { he: `${U.title}. אֲנִי אַסְבִּיר כָּל סוּג שְׁאֵלָה, אַחַר כָּךְ נְתַרְגֵּל יַחַד, וּבַסּוֹף בּוֹחַן קָצָר.${U.ownGuess ? ' (אֶת הַנּוֹשֵׂא הַזֶּה בָּנִינוּ לְבַד, כְּהֶמְשֵׁךְ לַנּוֹשְׂאִים הַקּוֹדְמִים.)' : ''}`, tag: `נוֹשֵׂא ${U.num}`, m: U.sample },
        ...U.types.flatMap((t, ti) => t.lesson.map(s => ({ ...s, tag: `סוּג ${ti + 1}: ${t.title}` }))),
        { he: 'זֶהוּ! עַכְשָׁיו מְתַרְגְּלִים יַחַד: אֲנִי שׁוֹאֵל, וְאַתֶּם מְחַשְּׁבִים.', tag: 'סִיַּמְנוּ', end: true },
    ];
    let at = 0;
    const dots = el('div', { class: 'l-dots' }, slides.map((_, k) => el('button', { type: 'button', 'aria-label': `שקף ${k + 1}`, onclick: () => go(k) })));
    const board = el('div', { class: 'board' });
    const prev = el('button', { class: 'btn ghost', type: 'button', text: '→ הַקּוֹדֵם', onclick: () => go(at - 1) });
    const next = el('button', { class: 'btn primary big', type: 'button', onclick: () => (slides[at].end ? goStage(1) : go(at + 1)) });
    box.append(el('div', { class: 'lesson' }, dots, board, el('div', { class: 'l-nav' }, prev, next)));
    function go(k) {
        at = Math.max(0, Math.min(slides.length - 1, k));
        const s = slides[at];
        [...dots.children].forEach((d, i) => { d.className = i === at ? 'on' : i < at ? 'done' : ''; });
        board.replaceChildren(...[
            el('span', { class: 'board-tag', html: rich(s.tag) }),
            el('p', { class: 'board-text', html: rich(s.he) }),
            s.m && el('div', { class: 'board-math', html: mathHTML(s.m, 'xl') }),
            s.m2 && el('div', { class: 'board-math', html: mathHTML(s.m2, 'xl') }),
            s.viz && pieView(s.viz).root,
            s.end && el('div', { class: 'board-end', text: '🤝' }),
        ].filter(Boolean));
        board.classList.remove('in'); void board.offsetWidth; board.classList.add('in');
        prev.disabled = at === 0;
        next.textContent = s.end ? 'מְתַרְגְּלִים יַחַד 🤝' : 'הַבָּא ←';
        say(s.he, s.end ? 'happy' : 'point', s.end ? '🤝' : String(at + 1));
    }
    go(0);
}

/* ================================================================ stage 2: practice together */

const practice = { type: 0, done: new Set() };

function stTogether(box) {
    const t = U.types[practice.type];
    const ex = t.guided();
    const chips = el('div', { class: 'u-types' }, U.types.map((x, i) => el('button', {
        class: `u-type ${i === practice.type ? 'on' : ''} ${practice.done.has(i) ? 'done' : ''}`, type: 'button', onclick: () => { practice.type = i; goStage(1); },
    }, el('b', { text: i + 1 }), el('span', { html: rich(x.title) }))));
    const pie = ex.viz ? pieView(ex.viz) : null;
    const card = el('div', { class: 'ex-card' },
        el('div', { class: 'ex-top' }, el('span', { class: 'ex-tag', html: rich(`סוּג ${practice.type + 1}: ${t.title}`) })),
        el('p', { class: 'ex-text', html: rich(ex.he) }),
        ex.m && el('div', { class: 'ex-math', html: mathHTML(ex.m, 'xl') }),
        pie?.root);
    const stepsBox = el('div', { class: 'u-steps' });
    box.append(chips, card, stepsBox);
    say(`${ex.he} ${ex.steps[0].q}`, 'point', String(practice.type + 1), 'פּוֹתְרִים יַחַד, שָׁלָב אַחֲרֵי שָׁלָב. אֶת הַחִישּׁוּבִים עוֹשִׂים אַתֶּם!');

    let si = 0;
    const runStep = () => {
        const s = ex.steps[si];
        let tries = 0;
        const msg = el('div', { class: 'g-msg', hidden: true });
        const wrap = el('div', { class: 'g-ask u-step' }, el('span', { class: 'u-num', text: si + 1 }), el('p', { class: 'g-q', html: rich(s.q) }));
        const ans = answerBox(s, (v, btn) => {
            if (isRight(s, v)) {
                ans.lock(v);
                wrap.classList.add('right');
                msg.hidden = false; msg.className = 'g-msg ok'; msg.innerHTML = rich(s.after ?? pick(PRAISE));
                if (pie && s.show) pie.show(s.show, s.group ?? ex.viz?.group);
                say(`${pick(PRAISE)} ${s.after ?? ''}`, 'happy', '✓');
                si += 1;
                if (si < ex.steps.length) setTimeout(runStep, 500);
                else setTimeout(finish, 600);
                return;
            }
            tries += 1;
            btn?.classList.add('wrong');
            wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
            const trap = s.traps?.[keyOf(s, v)];
            const text = trap ?? (tries >= 3 ? `הַתְּשׁוּבָה הִיא ${answerText(s)}. ${s.kind === 'choice' || s.kind === 'sign' ? 'בַּחֲרוּ אוֹתָהּ' : 'כִּתְבוּ אוֹתָהּ'}, וְנַמְשִׁיךְ.` : s.hints?.[Math.min(tries - 1, s.hints.length - 1)] ?? 'לֹא בְּדִיּוּק. נַסּוּ שׁוּב!');
            msg.hidden = false; msg.className = `g-msg ${trap ? 'bad' : 'hint'}`; msg.innerHTML = rich(text);
            say(text, 'oops', '?');
        });
        wrap.append(ans.root, msg);
        stepsBox.append(wrap);
        if (si) wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    const finish = () => {
        practice.done.add(practice.type);
        chips.children[practice.type]?.classList.add('done');
        const nextType = U.types.findIndex((_, i) => !practice.done.has(i));
        const allDone = nextType < 0;
        const end = el('div', { class: 'verdict ok' },
            el('div', { class: 'verdict-head' }, el('span', { class: 'verdict-icon', text: '🎉' }), el('h3', { text: 'פְּתַרְתֶּם יַחַד אִתִּי!' })),
            el('div', { class: 'verdict-actions' },
                el('button', { class: 'btn ghost', type: 'button', text: '🎲 עוֹד תַּרְגִּיל מֵאוֹתוֹ סוּג', onclick: () => goStage(1) }),
                allDone
                    ? el('button', { class: 'btn primary big', type: 'button', text: 'לַבּוֹחַן! 🏆', onclick: () => goStage(2) })
                    : el('button', { class: 'btn primary big', type: 'button', text: 'לַסּוּג הַבָּא ←', onclick: () => { practice.type = nextType; goStage(1); } })));
        stepsBox.append(end);
        confettiAt(end, 70);
        end.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        say(allDone ? 'תִּרְגַּלְנוּ אֶת כָּל סוּגֵי הַשְּׁאֵלוֹת! עַכְשָׁיו בּוֹחַן, בְּלִי עֶזְרָה.' : 'כָּל הַכָּבוֹד! עוֹד תַּרְגִּיל, אוֹ לַסּוּג הַבָּא?', 'happy', '🎉');
    };
    runStep();
}

/* ================================================================ stage 3: quiz */

const QUIZ_LEN = 10;
let quiz = null;

function stQuiz(box) {
    if (!quiz || quiz.done) {
        const order = shuffle([...U.types.map((_, i) => i), ...Array.from({ length: QUIZ_LEN - U.types.length }, () => Math.floor(Math.random() * U.types.length))]);
        quiz = { list: order.map(i => ({ ...U.types[i].quiz(), type: i })), at: 0, right: 0, wrong: [], done: false };
    }
    const q = quiz.list[quiz.at];
    box.append(el('div', { class: 'exam-bar' },
        el('b', { text: `שְׁאֵלָה ${quiz.at + 1} מִתּוֹךְ ${quiz.list.length}` }),
        el('div', { class: 'exam-progress' }, el('i', { style: { width: `${(quiz.at / quiz.list.length) * 100}%` } })),
        el('span', { text: `✓ ${quiz.right}` })));
    const fb = el('div', { class: 'feedback' });
    let answered = false;
    const ans = answerBox(q, (v, btn) => {
        if (answered) return;
        answered = true;
        const ok = isRight(q, v);
        ans.lock(q.kind === 'choice' || q.kind === 'sign' ? q.answer : (q.answer instanceof F ? q.answer : f(q.answer)));
        if (!ok) btn?.classList.add('wrong');
        if (ok) quiz.right += 1; else quiz.wrong.push(q.type);
        const trap = ok ? null : q.traps?.[keyOf(q, v)];
        const last = quiz.at === quiz.list.length - 1;
        fb.replaceChildren(el('div', { class: `verdict ${ok ? 'ok' : 'bad'}` },
            el('div', { class: 'verdict-head' }, el('span', { class: 'verdict-icon', text: ok ? '✅' : '❌' }), el('h3', { text: ok ? pick(PRAISE) : 'לֹא נָכוֹן' })),
            trap && el('ul', { class: 'remarks' }, el('li', { html: rich(trap) })),
            el('div', { class: 'note hint' }, el('span', { text: '💡' }), el('p', { html: rich(q.explain) })),
            el('div', { class: 'verdict-actions' }, el('button', { class: 'btn primary big', type: 'button', text: last ? 'לַצִּיּוּן שֶׁלִּי 🎓' : 'הַשְּׁאֵלָה הַבָּאָה ←', onclick: () => { quiz.at += 1; if (last) quiz.done = true; goStage(2, { end: last }); } }))));
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        say(ok ? pick(PRAISE) : `לֹא נָכוֹן. ${trap ?? ''} ${q.explain}`, ok ? 'happy' : 'oops', ok ? '✓' : '✗', ok ? null : 'לֹא נָכוֹן. קִרְאוּ אֶת הַהֶסְבֵּר.');
    });
    box.append(el('div', { class: 'practice' },
        el('div', { class: 'ex-card' },
            el('div', { class: 'ex-top' }, el('span', { class: 'ex-tag', text: 'בּוֹחַן' })),
            el('p', { class: 'ex-text', html: rich(q.he) }),
            q.m && el('div', { class: 'ex-math', html: mathHTML(q.m, 'xl') })),
        ans.root, fb));
    say(q.he, 'point', String(quiz.at + 1));
}

function quizEnd(box) {
    const pct = Math.round((quiz.right / quiz.list.length) * 100);
    const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 50 ? 1 : 0;
    store.record(`unit-${id}`, pct >= 70, stars);
    const bestKey = `best-${id}`;
    if (store.get(bestKey) == null || pct > store.get(bestKey)) store.set(bestKey, pct);
    refreshStats(true);
    const weak = [...new Set(quiz.wrong)];
    box.append(el('div', { class: 'exam-end' },
        el('div', { class: 'grade', style: { '--p': pct } }, el('b', { text: `${pct}` }), el('small', { text: 'צִיּוּן' })),
        el('div', { class: 'verdict-stars' }, [1, 2, 3].map(s => el('i', { class: s <= stars ? 'on' : '', style: { '--k': s }, text: '★' }))),
        el('h3', { text: pct >= 90 ? 'מְצוּיָּן! שָׁלַטְתֶּם בַּנּוֹשֵׂא!' : pct >= 70 ? 'יָפֶה מְאוֹד! עוֹד קְצָת תִּרְגּוּל, וְזֶה מוּשְׁלָם.' : 'כְּדַאי לְתַרְגֵּל עוֹד קְצָת.' }),
        el('p', { text: `עֲנִיתֶם נָכוֹן עַל ${quiz.right} מִתּוֹךְ ${quiz.list.length} שְׁאֵלוֹת.` }),
        weak.length && el('div', { class: 'weak' }, el('h4', { text: 'כְּדַאי לְתַרְגֵּל שׁוּב:' }),
            el('div', { class: 'weak-list' }, weak.map(i => el('button', { class: 'btn ghost', type: 'button', html: rich(`${i + 1}. ${U.types[i].title}`), onclick: () => { practice.type = i; goStage(1); } })))),
        el('div', { class: 'test-actions' },
            el('button', { class: 'btn primary big', type: 'button', text: 'בּוֹחַן חָדָשׁ 🎲', onclick: () => goStage(2) }),
            el('a', { class: 'btn ghost', href: 'index.html#math', text: '→ לְכָל הַנּוֹשְׂאִים' }))));
    if (stars >= 2) confetti();
    say(`הַצִּיּוּן שֶׁלָּכֶם: ${pct}. ${pct >= 90 ? 'מְצוּיָּן!' : pct >= 70 ? 'יָפֶה מְאוֹד!' : 'בּוֹאוּ נְתַרְגֵּל עוֹד קְצָת אֶת הַסּוּגִים שֶׁבָּרְשִׁימָה.'}`, stars >= 2 ? 'happy' : 'point', `${pct}`);
}

/* ================================================================ the road */

const STAGES = [
    { icon: '📖', name: 'לוֹמְדִים', render: stLearn },
    { icon: '🤝', name: 'מְתַרְגְּלִים יַחַד', render: stTogether },
    { icon: '🏆', name: 'בּוֹחַן', render: stQuiz },
];
let stage = 0;

function goStage(k, { end } = {}) {
    stage = k;
    mati.hush();
    $('#road').replaceChildren(...STAGES.map((s, i) => el('button', { class: `road-chip ${i === stage ? 'on' : ''}`, type: 'button', style: { '--k': i }, onclick: () => goStage(i) },
        el('span', { text: s.icon }), el('small', { text: s.name }))));
    const box = el('div', { class: 'g-stage' });
    $('#stage').replaceChildren(box);
    if (end) quizEnd(box); else STAGES[k].render(box);
    $('#unit').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

startPage(() => {
    document.title = `מתי · ${U.title.replace(/[\u0591-\u05C7]/g, '')}`;
    $('#unit').hidden = false;
    $('#unit').style.setProperty('--c', U.color);
    $('#u-title').replaceChildren(el('span', { text: U.icon }), ' ', el('span', { text: `נוֹשֵׂא ${U.num}: ` }), U.title);
    mati.moveTo($('#dock'));
    goStage(0);
});
