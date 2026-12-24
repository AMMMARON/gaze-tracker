# Gaze tracker

[العربية](README.ar.md)

![The opening screen: a large iris made of fine moving fibres, with the question "What are you looking at?" and a choice of English or Arabic](docs/cover.jpg)

Upload an interview clip and see where everyone is looking. The page finds each face, follows it across camera cuts, estimates the direction of the eyes, and draws a line from the eyes to what the person is looking at. Then it saves the result as a video.

The page and the finished video are in English or Arabic. You choose on the first screen.

Everything runs in the browser on your own computer. There is no account and no API key, and the video is never uploaded: a rule in `index.html` lets the page talk to its own address only. That rule also blocks the usage statistics the MediaPipe library would otherwise send to Google.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer, and Chrome or Edge.

```sh
git clone https://github.com/AMMMARON/gaze-tracker.git
cd gaze-tracker
npm start
```

The page opens at `http://localhost:8080`. There is nothing to install or build: the libraries and the models are in the repository.

On Windows you can also double-click `start.bat`. On macOS or Linux, `sh start.sh` does the same. Both fall back to Python when Node.js is missing.

Opening `index.html` directly from the folder does not work, because browsers block pages opened that way from loading the models.

### Or let an AI assistant do it

Paste this into a coding assistant that can run commands on your computer, such as Claude Code or Codex:

> Clone https://github.com/AMMMARON/gaze-tracker, read AGENTS.md, start the program and open it in my browser.

An ordinary chat window cannot start programs on your computer. There, ask it to walk you through the three commands above.

## Use it

1. Choose **English** or **العربية**, press **Start** and choose a video. MP4 and MOV files read fastest.
2. Choose how much to read: the full video, the first 30 seconds, or a part.
3. Pick the person to follow. Change the line, the boxes, the colours and the language while it plays. Nothing has to be read again.
4. Press **Full screen** (or F) to see it large. The style choices stay within reach there.
5. Press **Make the video**. The finished file goes to your downloads.

## Speed

Measured on one laptop (Intel Core Ultra 7, built-in graphics, Windows, Chrome) with a 71-second broadcast clip at 1024×576:

| Reading runs on | Time |
| --- | --- |
| Graphics chip, through WebGPU | 7 to 12 seconds |
| Processor, when WebGPU is not available | about a minute |

Reading starts as soon as the file is open, while you are still choosing how much to read.

## The stack

| Part | What it does |
| --- | --- |
| Plain HTML, CSS and JavaScript | The whole page. No framework and no build step |
| [LiteRT.js](https://www.npmjs.com/package/@litertjs/core) 2.6.0 on WebGPU | Runs the face models on the graphics chip, eight pictures at a time |
| [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.5.0 | The same models on the processor, as a fallback |
| MediaPipe Face Landmarker model | Finds faces, 478 points on each, and the look of the eyes |
| WebCodecs | Decodes the clip and encodes the finished video |
| [mp4-muxer](https://www.npmjs.com/package/mp4-muxer) 5.2.2 | Writes the MP4 file |
| WebGL | The moving iris in the background |

[docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) explains how a clip becomes a gaze line, file by file.

## Check that it works

```sh
npm run check
npm run check -- clip.mp4 --to 30 --out result.mp4
npm run check -- clip.mp4 --to 30 --lang ar --out result.mp4
```

The first command opens the page in a hidden browser and starts the face tracker. The second also reads the first 30 seconds of a clip and saves the finished video. The third does the same in Arabic. The check needs Node.js 22 or newer.

## Limits

- The direction is an estimate from the irises and the turn of the head. The percentages are likelihoods, not measurements.
- For small or blurred faces the irises cannot be read, so only the turn of the head is used.
- It was tested in Chrome on Windows. Other browsers and systems have not been tested.
- The font comes from Google Fonts. Without a connection the page uses Arial, and everything else works offline.

## Third-party parts

The libraries and models in `vendor/` and `models/` have their own licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
