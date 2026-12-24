# Third-party notices

These files come from other projects and keep their own licences.

| Files | Project | Licence |
| --- | --- | --- |
| `vendor/litert.js`, `vendor/litert_wasm.js`, `vendor/litert_wasm.wasm` | [@litertjs/core](https://www.npmjs.com/package/@litertjs/core) 2.6.0, Google | [Apache 2.0](licenses/Apache-2.0.txt) |
| `vendor/vision_bundle.js`, `vendor/vision_wasm_internal.js`, `vendor/vision_wasm_internal.wasm` | [@mediapipe/tasks-vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.5.0, Google | [Apache 2.0](licenses/mediapipe-LICENSE.txt), with [its own notices](licenses/mediapipe-NOTICE.txt) |
| `models/face_landmarker.task` | [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), Google | [Apache 2.0](licenses/Apache-2.0.txt) |
| `models/chip_models.bin` | Made from the model above | [Apache 2.0](licenses/Apache-2.0.txt) |
| `vendor/mp4_muxer.js` | [mp4-muxer](https://www.npmjs.com/package/mp4-muxer) 5.2.2, Vanilagy | MIT, at the top of the file |

## Changes made to them

- `vendor/litert.js` is the original module bundled into a plain script. The MediaPipe files in `vendor/` are unchanged.
- `models/chip_models.bin` holds the three networks of `face_landmarker.task`, changed to take eight pictures at a time. The weights are the same. `tools/build_chip_models.py` makes it.

The page also loads the Instrument Sans font from Google Fonts. The font is under the SIL Open Font License 1.1 and is not in this repository.
