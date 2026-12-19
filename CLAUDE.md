# Mati · math and science teacher

Read README.md first. 6th grade math and science (Hebrew), led by the robot Mati. Sister project of "../Learn English".

## Decisions already made (don't undo without asking)

- **No server side.** Only static HTML + CSS + JS + animations. Anything that needs processing runs in the browser (e.g. HEIC decoding via `heic-to` from a CDN, loaded only when needed).
- **AI gate:** at start the app checks Chrome's built-in AI (with image input). If it is unavailable, Mati says a stronger laptop and an up-to-date Chrome are needed, and NO app content starts. If it only needs downloading, the gate offers the download (a click is required), then starts. Only "available" opens the app.
- Photo reading uses **Chrome's built-in AI** (Gemini Nano), not a cloud API. The AI only copies handwriting; it never grades. The pupil confirms or fixes the copied lines, and `js/check.js` grades with exact fractions.
- All Hebrew is plural / gender-neutral and written with **full niqqud on top of full spelling** (so removing marks gives normal spelling). The ניקוד switch shows it with or without marks; the voice always gets the pointed text.
- Math inside Hebrew text is written as `{{markup}}` (see the top of js/math.js); the same markup is drawn and spoken.
- Full spelling under the niqqud means no kubutz: דּוּגְמָה, not דֻּגְמָה. After a prefix with sheva, בג"ד כפ"ת letters lose the dagesh (לְפִירָמִידָה).
- Every exercise generator gives the full worked steps, a hint and known wrong answers ("traps"). Every step with "=" must be exact: the check in the browser console that runs all generators and verifies each step with js/check.js should stay clean after changes.
- Subjects come from the pupil's class worksheets; the November review sheet added the subjects in js/topics-more.js.
- Guided problems are separate pages (find-whole.html → js/whole.js) that share js/page.js (header + AI gate) with index.html. In a guided page Mati never does the arithmetic: each step is a question the pupil answers, help shrinks from step to step, and it ends with a test on new numbers.
- Teaching units (unit.html?u=…, js/unit.js, content in js/units-div.js) follow the order the user asked for: explain every question type → practice together (each step a question the pupil answers) → quiz. Unit div-c (topic 12) is our own guess until its workbook pages arrive; replace it then.
- After the name, the pupil picks a subject (index.html #choose): math on index.html (index.html#math skips the choice, used by the math pages' back links), science on science.html. Both use js/page.js.
- Science grading: closed questions are checked by the app. Written answers are checked against key points (each with Hebrew text, keywords and an English line for the AI); the built-in AI only returns which points are covered (JSON), and Mati's feedback is always the app's own Hebrew. Keywords alone still work when the AI does not answer.
- `mati.say(text, { bubble })`: `bubble` is a shorter text shown while the long `text` is spoken.
- The look is "WOW": dark glass, gradients, a robot with moods (talk, happy, oops, think, scan, point, wave), confetti.

## Not verified yet

Science written answers were only checked with the keyword path (no Gemini Nano in the test browser), and Hebrew speech recognition (🎤) was never tried. The test browser had no Gemini Nano, so reading real handwriting with the AI was never seen working, and the download path of the gate was never seen. The lessons, practice, step checker and feedback were tested before the gate was added (via the "type the lines" path, still used when the AI cannot read a photo). HEIC decoding with heic-to was not run in a test (a JPEG of the same photo was); the older heic2any failed on these iPhone photos.
