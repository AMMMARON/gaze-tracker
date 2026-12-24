# Instructions for coding assistants

This is a web page that shows who is looking at whom in a video. It is plain HTML, CSS and JavaScript. There are no packages to install and there is no build step: what is in the repository is what runs.

## Start it for the user

1. Check that Node.js 18 or newer is there: `node --version`. If it is not, ask the user to install it from https://nodejs.org, or use Python as shown below.
2. From the repository folder, run `npm start`. It keeps running, so start it in the background. It opens the page in the default browser and prints the address, normally `http://localhost:8080/`. If that port is taken it uses the next free one, so read the address from the output.
3. Tell the user the address, and to use Chrome or Edge.

- `node server.mjs --no-open --port 9000` starts it without opening a browser, on another port.
- Without Node.js: `python -m http.server 8080 --bind 127.0.0.1`, then open the address by hand.
- Do not open `index.html` as a file. The page has to come from `http://localhost`, or the models do not load.
- Do not run `npm install`. There is nothing to install.

## Check it

```sh
npm run check                                        # the page opens and the face tracker starts
npm run check -- path/to/clip.mp4                    # also reads the whole clip
npm run check -- clip.mp4 --from 5 --to 20 --out result.mp4   # reads a part and saves the finished video
npm run check -- clip.mp4 --lang ar --out result.mp4           # the same in Arabic
```

It uses a hidden Chrome or Edge and needs Node.js 22 or newer. Set `CHROME` to the browser's path if it is not found. It prints `OK` lines and ends with code 0, or prints `FAILED` with the reason and ends with code 1. Run it after every change. There is no sample clip in the repository: ask the user for one with clear faces.

The third and fourth commands are also the way to make a finished video without touching the page.

## Where things are

| Path | What it is |
| --- | --- |
| `index.html`, `css/style.css` | The page and its look |
| `js/app.js` | Everything the page does: choices, tracking people, estimating directions, drawing, playing, exporting |
| `js/logic.js` | Who looks at whom, and what belongs to one picture: cuts, inserted windows, who is speaking. Plain functions that know nothing of the page |
| `js/words.js` | Every text in Arabic, and how people are named: Person A in English, شخص 1 in Arabic |
| `js/faces.js` | Loads the face models. `Chip` is the fast path, `Readers` and `Judge` are the fallback |
| `js/chip.js` | Runs the models on the graphics chip. Loaded as text into a worker by `Chip.start` |
| `js/clip.js` | Reads MP4 and MOV files and decodes their frames |
| `js/field.js` | The moving iris in the background |
| `vendor/`, `models/` | Third-party libraries and models. Do not edit or reformat them |
| `server.mjs` | The local web server |
| `tools/check.mjs` | The check above |
| `tools/build_chip_models.py` | Rebuilds `models/chip_models.bin`. Only needed if the model changes |

Read `docs/HOW_IT_WORKS.md` before changing how faces or directions are found.

## Common changes

All of these are in `js/app.js`, near the top, under `choices`:

- Line colours: `LINES`. Thickness: `WEIGHTS`. Line style: `STY`. With everyone shown, `hue` gives each person one of these colours.
- The boxes at the bottom left: `CARDS`.
- Iris colours: `EYES`, with the matching `[data-eye=...]` rules in `css/style.css`.
- What is switched on at first, and the language: `opt`. The first language follows the browser. The user's own choices are kept in the browser's `localStorage` and win over it.

Further down: `draw` paints a frame, with `everyone` for all people at once and `boxes` for one person who is followed. `makePlan` puts together what is drawn in each frame, and `render` makes the finished video, including its bitrate. Who looks at whom is decided in `Logic.looks` in `js/logic.js`.

## Things to keep

- A line goes only from one person to another who is in the same picture. Never draw one to the camera, to a side or out of the picture.
- One person alone in the picture: nothing is drawn at all, no name, no line, no box.
- Faces in photos, on screens and in inserted footage are not people.
- Everyone in a wide shot is found and gets a line, not only the one who is speaking.
- The page and the video are in two languages. Write a new text in English and pass it through `tr()`, or `tell()` if it stays on the page. Fixed texts in `index.html` get a `data-t` attribute. Then add the Arabic to `js/words.js`. A text without Arabic is named in the browser console.
- Digits stay 0 to 9 in both languages.
- `FaceReader`, `FaceJudge` and `FaceChip` are sent to workers as text. They cannot use anything defined outside themselves.
- Close every `VideoFrame`. A frame that is not closed stops the decoder.
- The video stays on the user's computer. Do not add anything that uploads it, and keep the `connect-src` rule at the top of `index.html`: without it the MediaPipe library sends usage statistics to Google.
- Every face is checked before it counts as a person, so that hands, phones and logos are not followed. Test changes there on a clip with visible hands.
