// Classic deferred scripts also work when index.html is opened directly from disk.
(() => {
  const root = document.documentElement;
  const main = document.getElementById('main');
  const siteTitle = document.title;
  const mode = document.querySelector('#mode');
  const canvas = document.querySelector('.prints canvas');
  const prints = [
    { title: 'Still water', scene: 1, alt: 'A sun reflected in a lake between two wooded hills.' },
    { title: 'Ridgeline', scene: 0, alt: 'Birds above layers of forested ridges at sunrise.' },
    { title: 'Nightfall', scene: 2, alt: 'A crescent moon above a mountain pass.' }
  ];
  let index = 0;
  let drawnScene;
  let variant;
  const printFrames = new Map();
  let resizeTimer;

  function clearFrames() {
    // Release the backing stores without waiting for garbage collection.
    for (const frame of printFrames.values()) frame.width = 0;
    printFrames.clear();
  }

  function paint() {
    const dark = root.hasAttribute('data-dark');
    mode.setAttribute('aria-pressed', String(dark));
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) {
      // Keep the displayed print for a return to Home, but free the copies.
      clearFrames();
      return;
    }
    const key = [width, height, dark].join('/');
    if (key !== variant) {
      clearFrames();
      drawnScene = undefined;
      variant = key;
    }

    const scene = prints[index].scene;
    if (drawnScene === scene) return;

    // Save a print only when leaving it. The first view needs no extra canvas.
    if (drawnScene !== undefined && !printFrames.has(drawnScene)) {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      printFrames.set(drawnScene, copy);
    }
    if (printFrames.has(scene)) {
      canvas.getContext('2d').drawImage(printFrames.get(scene), 0, 0);
    } else {
      drawPrint(canvas, scene, dark);
    }
    drawnScene = scene;
  }

  function changePrint(step) {
    index = (index + step + prints.length) % prints.length;
    const number = n => String(n).padStart(2, '0');
    document.querySelector('.number').textContent = number(index + 1) + ' / ' + number(prints.length);
    document.querySelector('.name').textContent = prints[index].title;
    canvas.setAttribute('aria-label', prints[index].alt);
    paint();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      canvas.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 260 });
    }
  }

  document.querySelector('#prev').onclick = () => changePrint(-1);
  document.querySelector('#next').onclick = () => changePrint(1);
  document.querySelector('.controls').onkeydown = event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    changePrint(event.key === 'ArrowRight' ? 1 : -1);
  };
  mode.onclick = () => {
    const dark = root.toggleAttribute('data-dark');
    try {
      localStorage.setItem('as-dark', dark ? '1' : '0');
    } catch {
      // A blocked storage API still permits switching themes for this visit.
    }
    paint();
  };
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(paint, 120);
  });

  // Keep the current page's hash so reloading after a skip still opens that page.
  document.querySelector('.skip').onclick = event => {
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView();
  };

  function route() {
    const id = location.hash.slice(1);
    const page = ['about', 'contact'].includes(id) ? id : 'home';
    document.querySelectorAll('.page').forEach(view => {
      view.hidden = view.id !== 'view-' + page;
    });
    document.querySelectorAll('nav a').forEach(link => {
      if (link.hash === '#' + id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const titles = { home: '', contact: 'Contact — ', about: 'About — ' };
    document.title = titles[page] + siteTitle;
    const target = id === 'work' ? document.getElementById('work') : main;
    if (id) target.focus({ preventScroll: true });
    if (id === 'work' || id === 'main') target.scrollIntoView();
    else window.scrollTo(0, 0);
    paint();
  }

  // Repeating the current fragment doesn't fire hashchange.
  document.querySelectorAll('header a[href^="#"], footer a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      if (link.hash !== location.hash || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      route();
    });
  });

  window.addEventListener('hashchange', route);
  window.addEventListener('preview-writing', route);
  // Give the local editor a chance to capture the original markup before routing.
  document.addEventListener('DOMContentLoaded', route);
})();
