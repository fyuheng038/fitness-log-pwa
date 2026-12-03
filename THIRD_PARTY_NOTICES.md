# Third-party artwork

Body geometry in src/body-paths.json is converted from MaleFrontPaths.swift and MaleBackPaths.swift in melihcolpan/MuscleMap, commit 5f576a5d3d697c3720abfada8e618d1cef08ea32. Original SVG path strings are unchanged; the data container is converted from Swift to JSON.

Source: https://github.com/melihcolpan/MuscleMap

Copyright (c) 2026 Melih Colpan. MIT license: public/MuscleMap-LICENSE.txt (also linked in the app).

No openGym code, exercise text, Gym visual images or animations are included. Application interaction code is independently authored.

## Exercise photographs and catalogue metadata

48 photographs (24 exercises), English names and muscle/equipment metadata originate from yuhonas/free-exercise-db, commit f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5. Its README explicitly permits local use of the JSON data and images. The repository declares the Unlicense/public-domain dedication, reproduced at public/ExerciseDB-LICENSE.txt. Chinese names and concise instructions are authored for this project; examples show two still poses, not continuous video.

Source: https://github.com/yuhonas/free-exercise-db

The catalogue records each exercise's upstream source. scripts/media-manifest.json lists the pinned image URLs. No copyrighted Gym visual media from openGym is used.

## 饮食照片识别

- [TinyCLIP](https://github.com/microsoft/Cream/tree/main/TinyCLIP) 为 Microsoft 的 MIT 许可模型。本站使用 [ONNX Community 的量化导出](https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX)，由 [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 在设备上运行。
- [Tesseract.js](https://github.com/naptha/tesseract.js) 和简体中文、英文语言数据遵循 Apache 2.0 许可。

TinyCLIP and ONNX Runtime Web are distributed under the following license.

MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
