const cssRadius = 2 * 96 / 2.54;
const updateDelay = 72;

export function mountLens({ container, url, page = 1, geometry, label, onStatus }) {
  const { width, height, maxRadius } = geometry;
  const wrapper = document.createElement('div');
  wrapper.className = 'focus-lens';
  const canvas = document.createElement('canvas');
  canvas.className = 'focus-lens__canvas';
  canvas.width = width;
  canvas.height = height;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', label);
  wrapper.append(canvas);
  container.replaceChildren(wrapper);

  const context = canvas.getContext('2d');
  const previewRequest = new AbortController();
  let preview;
  let patch;
  let point;
  let currentRequest;
  let timer;
  let lastStart = 0;
  let generation = 0;
  let keyboard = false;
  let disposed = false;

  async function loadImage(path, signal) {
    const separator = path.includes('?') ? '&' : '?';
    const response = await fetch(`${url}/${path}${separator}p=${page}`, { signal, cache: 'no-store' });
    if (!response.ok) {
      const error = new Error('Image request failed');
      error.status = response.status;
      throw error;
    }
    return createImageBitmap(await response.blob());
  }

  function draw() {
    context.clearRect(0, 0, width, height);
    if (preview) context.drawImage(preview, 0, 0, width, height);
    if (!point) return;
    const { x, y, radius } = point;
    context.save();
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    if (patch) {
      context.save();
      context.clip();
      context.drawImage(patch.image, patch.x - patch.radius, patch.y - patch.radius);
      context.restore();
    }
    context.lineWidth = Math.max(2, width / canvas.clientWidth * 1.5);
    context.strokeStyle = 'rgba(255, 250, 235, 0.86)';
    context.stroke();
    context.restore();
  }

  function schedule() {
    if (!preview || timer || currentRequest || !point || disposed) return;
    if (patch && point.x === patch.x && point.y === patch.y && point.radius === patch.radius) return;
    timer = setTimeout(() => {
      timer = undefined;
      requestPatch();
    }, Math.max(0, updateDelay - (performance.now() - lastStart)));
  }

  async function requestPatch() {
    if (!point || disposed) return;
    const requested = point;
    const turn = generation;
    const controller = new AbortController();
    currentRequest = controller;
    lastStart = performance.now();
    let accessLost = false;
    try {
      const image = await loadImage(`spotlight?x=${requested.x}&y=${requested.y}&r=${requested.radius}`, controller.signal);
      if (disposed || turn !== generation || !point) {
        image.close();
        return;
      }
      patch?.image.close();
      patch = { ...requested, image };
      onStatus(null);
      draw();
    } catch (error) {
      if (controller.signal.aborted || disposed || turn !== generation) return;
      accessLost = true;
      reset();
      if ([401, 403, 404, 409].includes(error.status)) {
        preview?.close();
        preview = null;
        draw();
      }
      onStatus('lensUnavailable', true);
    } finally {
      if (currentRequest === controller) currentRequest = undefined;
      if (!accessLost) schedule();
    }
  }

  function move(x, y) {
    if (disposed) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const radius = Math.max(18, Math.min(maxRadius, Math.round(cssRadius * width / box.width)));
    point = { x: Math.max(0, Math.min(width - 1, Math.round(x))), y: Math.max(0, Math.min(height - 1, Math.round(y))), radius };
    draw();
    schedule();
  }

  function fromPointer(event) {
    const box = canvas.getBoundingClientRect();
    keyboard = false;
    move((event.clientX - box.left) / box.width * width, (event.clientY - box.top) / box.height * height);
  }

  function reset() {
    generation += 1;
    clearTimeout(timer);
    timer = undefined;
    currentRequest?.abort();
    currentRequest = undefined;
    patch?.image.close();
    patch = undefined;
    point = undefined;
    draw();
  }

  canvas.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') fromPointer(event); });
  canvas.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch' || canvas.hasPointerCapture(event.pointerId)) fromPointer(event); });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') canvas.setPointerCapture(event.pointerId);
    fromPointer(event);
  });
  canvas.addEventListener('pointerleave', () => { if (!keyboard) reset(); });
  canvas.addEventListener('pointercancel', reset);
  canvas.addEventListener('focus', () => {
    if (!point && canvas.matches(':focus-visible')) {
      keyboard = true;
      move(width / 2, height / 2);
    }
  });
  canvas.addEventListener('blur', () => { if (keyboard) reset(); });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { reset(); return; }
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta) return;
    event.preventDefault();
    keyboard = true;
    const step = width / canvas.clientWidth * (event.shiftKey ? 38 : 16);
    move((point?.x ?? width / 2) + delta[0] * step, (point?.y ?? height / 2) + delta[1] * step);
  });
  const resize = new ResizeObserver(() => { if (point) move(point.x, point.y); });
  resize.observe(canvas);

  onStatus('lensLoad');
  loadImage('preview', previewRequest.signal).then((image) => {
    if (disposed) { image.close(); return; }
    preview = image;
    onStatus(null);
    draw();
    schedule();
  }).catch(() => { if (!disposed) onStatus('lensUnavailable', true); });

  return () => {
    disposed = true;
    previewRequest.abort();
    resize.disconnect();
    reset();
    preview?.close();
    preview = null;
  };
}
