# מתי · Mati, the math and science teacher 🤖

A site for 6th graders, led by **Mati**, an animated robot. After entering their name, the pupil picks a subject: **מתמטיקה** (index.html) or **מדעים** (science.html). All text and speech are in Hebrew, with niqqud.
It is plain **HTML + CSS + JavaScript (ES modules)**: no server code, no build, no API keys.

## Open it

The files can be hosted anywhere static (GitHub Pages, Cloudflare Pages, Netlify), or viewed locally with any static file server:

```bash
python3 -m http.server 8791    # then open http://localhost:8791
```

Double-clicking `index.html` won't work: browsers block ES modules on `file://`.

## Requirements (checked at start)

Mati needs Chrome's built-in AI with image input. At start the page checks for it:
- **Ready**: the app opens.
- **Needs download**: a button downloads the model once (a few minutes), then the app opens.
- **Not possible**: Mati explains that a stronger laptop (16GB RAM, or a GPU with more than 4GB) with the latest Chrome and 22GB free disk space is needed, and the app does not start.

## Science: אנרגיה וחשמל (science.html)

From the class sheets "דף הכנה למבחן במדעים – חשמל ואנרגיה" and "חזרה למבחן כיתה ו" (exam 14.12; the home page counts down to it).

| Topic | What it covers |
|---|---|
| סוגי אנרגיה | the 7 types, source vs type, renewable vs non-renewable, why energy matters |
| מעברים והמרות | flow diagrams, transfer vs conversion, wanted / unwanted energy, conservation of energy |
| חשמל בטבע | lightning, static electricity, electric eel, nerves, why lightning can't power homes |
| מחולל ומגנטיות | compass experiment, electromagnetic induction, generator parts, when current is made |
| תחנות חשמל | coal-steam (boiler, turbine, condenser, chimney, why by the sea), gas / oil, hydro, wind, pros and cons |
| תא סולארי | light → electricity directly, no turbine, pros and cons |
| חיסכון בחשמל | saving habits, energy label A–G, why save |

Each topic has a lesson (slides with animated pictures: energy cards, flow diagrams, station chains, a generator with a spinning magnet, a compass experiment, a wind turbine, the energy label, a comparison table) and endless practice in 7 kinds: multiple choice, true / false, sort into two groups, match pairs, fill a flow diagram, transfer-or-conversion, and **written answers**. A written answer (typed, or spoken with the 🎤 button, Hebrew speech recognition) is checked against the key points of the teacher's answer key: by keywords, and by Chrome's built-in AI, which only says which key points the answer covers; the feedback text is the app's own. **מבחן מסכם**: 12 questions from every topic, a grade, and the topics to review.

## Math subjects (from the class worksheets)

15 subjects in three groups on the home page.

| Group | Subject | Example | Answer |
|---|---|---|---|
| שברים | כפל שבר בשבר | 1/4 × 2/5 | fraction |
| | כפל מספרים מעורבים (incl. "a whole number that makes 2 1/3 × □ whole") | 1/7 × 1 1/6 | fraction / box |
| | כפל שלם בשבר | 5 × 7/10 | fraction |
| | כפל של כמה שברים (reduce first) | 1/4 × 2/3 × 6/10 | fraction |
| | חלק של כמות ("של" = כפל) | 2/5 של 10 | number |
| | חיבור וחיסור שברים (common denominator, mixed, borrowing) | 5 2/5 − 1 5/8 | fraction |
| | חילוק ושברים (whole : whole, fraction : whole, rope / bottles / pizza) | 3/5 : 6 | fraction |
| | מסדרים שברים ועשרוניים | 1/3, 0.5, 3/4, 31/40 | tap in order / < = > |
| | גדול, קטן או שווה? | □ × 16 > 16 | box / < = > |
| | בעיות מילוליות | 3/8 of 240 pupils | number |
| מספרים וחשבון | סדר פעולות חשבון | 68 − 8 : 4 + 4 | number |
| | חשבון במספרים גדולים (columns, place-value splits) | 59 × 325 | number |
| | אומדן | 399,919 and 798,899 | multiple choice |
| גאומטריה | מנסרות ופירמידות (lateral faces, edges, vertices, bases; true / false with counterexamples) | מנסרה מחומשת | number / true-false |
| | שטח והיקף של מלבן (and backwards: find a side) | 12 × 7 | number |

### Section "חילוק שלם בשבר" (unit.html?u=div-a | div-b | div-c)

From workbook topics 10 and 11 (pages 117–136). Each topic is a page with three stages:
**לומדים** (every question type explained on Mati's board, with animated "fraction circles" that count and group the parts), **מתרגלים יחד** (a guided exercise per question type: the pupil answers every step, with hints that get more direct, and the answer shown after 3 misses), and **בוחן** (10 questions, at least one of each type, no help, a grade and the types to practice again).

| Topic | Question types |
|---|---|
| 10 · חילוק שלם בשבר (א) | how many parts in N wholes · N : 1/d · word problems, × or ÷ · bigger or smaller without calculating · how many times bigger is the quotient |
| 11 · חילוק שלם בשבר (ב) | N : a/b in steps · the short way (multiply by the flipped fraction) · how many times smaller (1/4 vs 3/4) · quotient bigger / equal / smaller than the dividend · the missing number · multi-step word problem |
| 12 · המשך (our own, the workbook pages were not sent) | dividing by a mixed number · × or ÷ · number triples · two-step problem |

### Guided problems (pages of their own, linked from the home page)

- **find-whole.html: מוצאים את הכמות לפי חלק ממנה** (workbook נושא 9, question 4: the library stock-take, answer 313). Mati leads, the pupil calculates: what is being asked (multiple choice), then one book type at a time with a bar diagram the pupil fills in, each type with less help than the one before (denominator → whole; whole alone; part of several pieces → one piece → whole; the same alone), the sum, the rule (divide by the numerator, multiply by the denominator, check), and a test: a new problem with new numbers (library or toy shop), answered without help and checked per answer, with stars.

Each subject has two tabs:
- **לומדים**: Mati explains the rule step by step on a board, with animated pictures (area model, groups, column arithmetic, number line, order-of-operations ladder, 3D prisms and pyramids, rectangles with unit squares), then works through a new example.
- **מתרגלים**: new exercises every time, getting harder after every 3 correct answers (3 levels). Hint, full worked solution, another exercise.

## How a solution is checked

1. The pupil solves on paper and uploads, drops or pastes a photo (iPhone HEIC works too; a decoder loads from a CDN only when needed).
2. **Chrome's built-in AI** (Prompt API, Gemini Nano with image input) copies the handwritten lines as text. It never solves or grades.
3. The pupil sees what was read and can fix it. If the AI could not read the photo, the pupil types the lines instead.
4. `js/check.js` checks **every "="** with exact fractions: it marks each step ✓ / ✗, names the first wrong step and gives its correct value, and points out answers that aren't reduced, unfinished lines and well-known mistakes (adding instead of multiplying, multiplying wholes and fractions separately, forgetting the numerator…).

The pupil can also type just the final answer.

Chrome flags for photo reading: `chrome://flags/#prompt-api-for-gemini-nano`, `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`.

## Files

```
index.html       subject choice + math
find-whole.html  guided problem page
unit.html        a teaching unit (learn, practice together, quiz)
science.html     science
css/app.css     look, robot moods and animations
js/app.js       screens, lesson, practice, photo flow, grading
js/page.js      shared by every page: header switches, stars, the AI gate
js/whole.js     the guided page find-whole.html
js/unit.js      the unit page: fraction circles, answer boxes, the three stages
js/units-div.js the "חילוק שלם בשבר" units: types, lessons, guided and quiz makers
js/science.js   the science page: lessons, practice, question kinds, exam
js/sci-data.js  science content: energy types, flows, stations, lessons, question makers
js/sci-viz.js   science pictures
js/topics.js    fraction subjects + the full subject list and groups
js/topics-more.js  review-sheet subjects: add/subtract, divide, order, operations, big numbers, estimation, solids, rectangle
js/gen.js       shared generator helpers
js/viz.js       board pictures (SVG / HTML, animated)
js/check.js     reads a written line and checks every step (exact, no AI)
js/frac.js      exact fractions
js/math.js      math markup → stacked fractions (HTML) and spoken Hebrew
js/avatar.js    Mati: SVG robot, moods, speech bubble
js/ai.js        Chrome built-in AI: reading handwriting; photo preparation
js/speech.js    Hebrew voice
js/niqqud.js    ניקוד switch
js/store.js     progress, stars, settings (localStorage)
js/util.js      DOM helpers, toasts, confetti
```
