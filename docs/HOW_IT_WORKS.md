# How it works

A clip goes through five stages. All of them run in the browser.

```
clip.js            faces.js / chip.js          app.js              app.js            app.js
decode frames  ->  find and read faces    ->   follow people  ->   decide what   ->  draw, play
and their times    on the graphics chip        and name them       they look at      and export
```

## 1. Frames: `js/clip.js`

`Clip.open` reads the tables of an MP4 or MOV file, and `Clip.frames` decodes it with WebCodecs, so every frame arrives once with its exact time. For any other file `Clip.open` gives `null`, and the page steps through the video in a player instead. That is slower but works for whatever the browser can play.

## 2. Faces: `js/faces.js` and `js/chip.js`

Three small networks from MediaPipe do the reading: one finds faces, one places 478 points on a face including the irises, and one describes the look of the eyes, such as blinks.

There are two ways to run them:

- **`Chip`**, the fast path. One worker (`FaceChip` in `js/chip.js`) runs the networks with LiteRT.js on WebGPU. A frame is handed over once and stays on the graphics chip, where a shader cuts out, turns and scales each face. Eight faces are read at a time, which is why `models/chip_models.bin` holds the same networks widened to eight pictures.
- **`Readers` and `Judge`**, the fallback. Several workers run the ordinary MediaPipe library on the processor. The page changes over by itself when WebGPU is missing, too slow, or stops in the middle of a clip.

On its first start the graphics driver has to translate about eighty small programs. `FaceChip` has them translated in the background, so the opening animation does not freeze.

## 3. People: `js/app.js`, sections "engine" and "after the pass"

- `scout` notices camera cuts and splits the clip into shots.
- `group` handles up to 24 frames at a time. It reads key frames first (`follow`, `sweep`), and fills in the frames between them where something moves. Different shots are read side by side.
- `distant` looks for small faces in wide views. Below `FAR` pixels the irises cannot be read, so the turn of the head gives the direction. Up to `SOFT` pixels the same is done when the picture is too blurred.
- `judge` checks every face several times across its shot. A hand, a phone or a logo can pass for a face in one frame but not in many, so it is dropped.
- `finish` cleans up with past and future frames: it removes readings no eye could make, bridges blinks, and steadies the direction while the eyes rest.
- `measure` and `match` decide who is the same person across cuts, from skin, hair, face proportions, clothes and seating order. Two faces seen together are never the same person.

## 4. Where they look: `js/app.js`, `eyes` to `makePlan`

- `eyes` turns the position of the irises between the corners of the eyes into an angle, and `aim3` adds the turn of the head.
- `odds` compares that direction with every other face, with the camera, and with left, right, up and down, and gives each a likelihood.
- `targets` solves the whole stretch at once. Changing the target costs something, so the line stays calm; it costs much less when the eyes clearly moved, so a real change lands on the right frame.
- `makePlan` puts the result together: one entry for every frame.

## 5. Picture and file: `js/app.js`, "drawing", "playing" and `render`

`draw` paints a frame with the line and the two boxes. The preview and the finished video use the same function, so they look alike. `render` draws and encodes each frame on its own with WebCodecs and writes an MP4, so the file is smooth even on a slow computer. Where WebCodecs cannot do it, `exportIt` records the playing picture instead.

Reading starts as soon as a file is open (`headStart`), before the length is chosen. `shorten` drops what was read past the chosen end.

## Two languages: `js/words.js`

The English text in the code is the key, and `tr()` gives it in the chosen language. `speak`, near the end of `js/app.js`, changes the whole page at once: every text, the direction of the page, and the picture. The people and directions are kept as numbers and codes, so nothing has to be read again. In Arabic the measurements box is laid out from the right. The dial in it and the timeline are not mirrored, because left in the picture stays left.

## Memory

`read` limits the frames held at once to about half a gigabyte, whatever the size of the picture. Every frame is closed as soon as it has been read and shown.

## Rebuilding the widened models

`python tools/build_chip_models.py` makes `models/chip_models.bin` from `models/face_landmarker.task`, and with `--check` it only compares them. It changes the sizes written in the files, never the weights.
