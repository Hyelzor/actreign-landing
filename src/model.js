import './model.css';

export function mountShield(root) {
  root.innerHTML = `
    <button type="button" class="sculpture" aria-label="Rotate the 3D shield" aria-describedby="model-help">
      <img src="/shield.svg" alt="" draggable="false" width="630" height="570">
    </button>
    <div class="motion-controls">
      <span id="model-help"><i data-lucide="rotate-3d"></i>Drag to rotate<span class="sr-only">. Use the left and right arrow keys to turn, or Home to reset.</span></span>
      <button class="motion-toggle" type="button"><i data-lucide="pause"></i><i data-lucide="play"></i></button>
    </div>`;
  const surface = root.querySelector('.sculpture');
  const toggle = root.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduced.matches;
  let visible = false;
  let render;
  let frame;
  let last = 0;
  let phase = 0;
  let rotation = 0;
  let target = 0;
  let yaw = 0;
  let pitch = 0;
  let drag;
  let moved = false;

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = undefined;
    const delta = Math.min((now - last) / 1000, .05);
    last = now;
    if (playing) phase += delta;
    const dest = target + yaw;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-delta * (drag ? 21 : 7));
    rotation += (dest - rotation) * ease;
    const turn = rotation + .115 * Math.sin(phase * .64);
    const lift = .06 * Math.sin(phase * 1.15);
    if (render) render(turn, pitch, lift, phase);
    else surface.firstElementChild.style.transform = `perspective(700px) translateY(${-lift * 16}%) rotateY(${turn}rad) rotateX(${pitch}rad)`;
    if (playing || Math.abs(dest - rotation) > .001) schedule();
  }
  function setPlaying(value) {
    playing = value;
    toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
    toggle.title = toggle.getAttribute('aria-label');
    toggle.classList.toggle('paused', !playing);
    schedule();
  }
  setPlaying(playing);
  toggle.addEventListener('click', () => setPlaying(!playing));
  reduced.addEventListener('change', () => setPlaying(!reduced.matches));
  document.addEventListener('visibilitychange', schedule);

  // Vertical touch gestures scroll the page. A horizontal drag takes control of the model.
  surface.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    drag = { x: e.clientX, angle: target + yaw, id: e.pointerId };
    yaw = 0;
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    const box = surface.getBoundingClientRect();
    if (drag) {
      const distance = e.clientX - drag.x;
      if (Math.abs(distance) > 4) moved = true;
      target = drag.angle + distance / box.width * Math.PI * 2;
    } else if (playing && e.pointerType === 'mouse') {
      yaw = ((e.clientX - box.left) / box.width - .5) * .46;
      pitch = ((e.clientY - box.top) / box.height - .5) * .22;
    }
    schedule();
  });
  surface.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = undefined;
  });
  surface.addEventListener('pointerleave', () => {
    yaw = pitch = 0;
    schedule();
  });
  surface.addEventListener('click', (e) => {
    if (moved && e.detail) return;
    target += reduced.matches ? Math.PI / 6 : Math.PI * 2;
    schedule();
  });
  surface.addEventListener('keydown', (e) => {
    if (e.key === 'Home') target = 0;
    else if (e.key === 'ArrowRight') target += Math.PI / 8;
    else if (e.key === 'ArrowLeft') target -= Math.PI / 8;
    else return;
    e.preventDefault();
    schedule();
  });

  let requested = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) return;
    schedule();
    if (requested) return;
    requested = true;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!context) return;
    import('./shield.js').then(({ createShield }) => {
      const scene = createShield(canvas, context);
      function resize() {
        scene.resize(surface.clientWidth, surface.clientHeight);
        schedule();
      }
      render = scene.draw;
      resize();
      render(rotation, pitch, 0, phase);
      surface.append(canvas);
      root.classList.add('model-ready');
      new ResizeObserver(resize).observe(surface);
      canvas.addEventListener('webglcontextlost', () => {
        root.classList.remove('model-ready');
        render = undefined;
        schedule();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        render = scene.draw;
        root.classList.add('model-ready');
        resize();
      });
    }).catch(() => { /* Keep the interactive SVG when WebGL is unavailable. */ });
  }).observe(root);
}
