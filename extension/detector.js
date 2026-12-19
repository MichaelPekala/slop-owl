// Runs the bundled AI-image detector. Works only in extension pages. See vendor/NOTICE.txt.
const Detector = (() => {
  const SIZE = 384, SHORT_EDGE = 440;
  const mean = [.485, .456, .406], deviation = [.229, .224, .225];
  let session, queue = Promise.resolve();

  function start() {
    if (!session) {
      // Threads need an isolated page, which the manifest asks for.
      ort.env.wasm.numThreads = crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency >> 1)) : 1;
      ort.env.wasm.wasmPaths = chrome.runtime.getURL('vendor/');
      session = ort.InferenceSession.create(chrome.runtime.getURL('vendor/ai-image-detector.onnx'), {executionProviders:['wasm']});
      session.catch(() => { session = null; });
    }
    return session;
  }

  function draw(image, width, height, x, y, w, h) {
    const ctx = new OffscreenCanvas(width, height).getContext('2d', {willReadFrequently:true});
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, x, y, w, h);
    return ctx;
  }

  async function prepare(blob) {
    const bitmap = await createImageBitmap(blob);
    // Match the pictures used to choose the cutoffs: at most 1000 pixels, then
    // shortest edge 440 and a centered square.
    const fit = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * fit)), h = Math.max(1, Math.round(bitmap.height * fit));
    const small = draw(bitmap, w, h, 0, 0, w, h).canvas;
    bitmap.close();
    const scale = SHORT_EDGE / Math.min(w, h);
    const {data} = draw(small, SIZE, SIZE, (SIZE - w * scale) / 2, (SIZE - h * scale) / 2, w * scale, h * scale)
      .getImageData(0, 0, SIZE, SIZE);
    const input = new Float32Array(3 * SIZE * SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) {
      for (let c = 0; c < 3; c++) input[c * SIZE * SIZE + i] = (data[i * 4 + c] / 255 - mean[c]) / deviation[c];
    }
    return new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]);
  }

  async function run(blob) {
    const model = await start();
    const output = await model.run({[model.inputNames[0]]: await prepare(blob)});
    const score = output[model.outputNames[0]].data[0];
    if (!Number.isFinite(score)) throw Error('No score');
    return score;
  }

  // One picture at a time. Higher scores look more like AI. See Listing.level().
  function score(blob) {
    const result = queue.then(() => run(blob));
    queue = result.catch(() => {});
    return result;
  }
  return { score, start };
})();
