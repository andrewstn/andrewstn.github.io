// Scene IDs determine the random seed. Preserve the order of random draws
// so that every print is repeatable at a given canvas size.
function drawPrint(canvas, scene, dark) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const w = Math.min(2550, Math.round(rect.width * 2));
  const h = Math.round(w * rect.height / rect.width);
  const ratio = w / h;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const { sin, cos, floor, abs, pow, PI, max, min } = Math;

  let seed = 3182 + scene * 537;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const samples = Array.from({ length: 4096 }, () => rand() * 2 - 1);
  function noise(x) {
    const i = floor(x);
    const t = x - i;
    return samples[i & 4095] * (1 - t) + samples[(i + 1) & 4095] * t;
  }

  function rugged(x) {
    let sum = 0;
    let amplitude = 0.085;
    for (let i = 0; i < 10; i++) {
      sum += noise(x) * amplitude;
      x = x * 2.06 + 155.7;
      amplitude *= 0.62;
    }
    return sum;
  }

  const water = scene === 1;
  const night = scene === 2;
  const paper = dark && !night ? [26, 26, 24] : [248, 245, 237];
  const ink = dark && !night ? [244, 240, 228] : [26, 27, 23];
  // Nightfall has a dark sky in both themes. Match the Garnet tones in site.css.
  const accent = dark || night ? [255, 120, 134] : [178, 34, 60];
  const sunX = w * (water ? .315 : night ? .59 : .704);
  const sunY = h * (water ? .31 : night ? .165 : .275);
  const radius = h * (water ? .159 : night ? .083 : .139);
  const horizon = floor(h * .669);
  const depths = new Float32Array(w * h);
  const shades = water ? [.14, .29, .52, .82, .99]
    : night ? [.39, .50, .66, .72, .8, .92, 1] : [.1, .185, .325, .45, .62, .8, .98];
  const treeSizes = water ? [0, 0, .018, .049, .087] : [0, 0, 0, .008, .026, .065, .133];

  function tree(x, y, size, shade) {
    const tip = floor(y - size);
    const lean = (rand() - .5) * size * .16;
    for (let yy = max(0, tip); yy <= min(h - 1, y); yy++) {
      const t = (yy - tip) / size;
      const rad = size * (.028 + t * .165) * (.24 + rand() * .9);
      const mid = x + lean * (1 - t);
      for (let xx = max(0, floor(mid - rad * rand())); xx < min(w, mid + rad * rand()); xx++) {
        depths[yy * w + xx] = shade;
      }
    }
  }

  // Heights are fractions of the print height, ordered from back to front.
  const profiles = water ? [
    t => .435 + .09 * sin(9*t - 1.4),
    t => .52 + .066 * sin(11*t - 3),
    t => .656 + .082 * sin(8*t - .9),
    t => .7 - .163 * cos(t*5),
    t => .83 + .31 * sin(5.2*t + .1)
  ] : [
    t => .229 + .112 * sin(6*t - 2.7) + .088 * cos(14*t + 1),
    t => .32 + .135 * sin(7*t - 1.8) + .05 * cos(21*t + 2),
    t => .43 + .155 * sin(5.7*t - .8) + .07 * cos(10*t + .75),
    t => .56 + .12 * sin(6.8*t - 3.1) + .045 * cos(16*t - 1),
    t => .64 + .166 * sin(6*t - .65) + .08 * cos(9*t + 2),
    t => .82 + .19 * sin(6*t - 2.4) + .042 * cos(11*t),
    t => .95 + .18 * sin(6*t + .85)
  ];

  if (night) {
    for (let y = 0; y < h; y++) {
      depths.fill(.97 - .8 * pow(y / h, 1.2), y * w, (y + 1) * w);
    }
  }

  const ridge = new Float64Array(w);
  for (let layer = 0; layer < shades.length; layer++) {
    for (let x = 0; x < w; x++) {
      const t = (x / w - .5) * min(1, ratio / 3.3) + .5;
      let y = night
        ? .465 + .085 * layer + .097 * cos((t + .17 * layer) * 7.7 - 1) + .045 * sin(15*t + 2*layer)
        : profiles[layer](t);
      y += rugged(x / h * (1.36 + layer * .13) + layer * 126 + 45) * (water ? .42 : layer < 3 ? 1 : .52);
      if (!water && !night && layer < 2) y += .068;
      ridge[x] = y * h;
    }

    const shade = shades[layer];
    const edge = water ? horizon : h;
    for (let x = 0; x < w; x++) {
      const start = max(0, floor(ridge[x]));
      if (start >= edge) continue;
      const rise = (ridge[min(w - 1, x + 12)] - ridge[max(0, x - 12)]) / 24;
      const z = shade + .027 * max(-1, min(1, rise));
      for (let y = start; y < edge; y++) {
        const d = (y - start) / h;
        depths[y*w + x] = z - (layer < 5 ? .21 : .06) * min(1, d*3) + .035 * noise(x*.033 + y*.018);
      }
      if (treeSizes[layer] && rand() < .6) {
        tree(x, start, h * treeSizes[layer] * (.16 + pow(rand(), 3) * .94), shade);
      }
    }
  }

  // Reflect the terrain with a different horizontal displacement per scanline.
  if (water) {
    for (let y = horizon; y < h; y++) {
      const d = (y - horizon) / h;
      const offset = noise(y * 1.7) * h * d * .43;
      for (let x = 0; x < w; x++) {
        const ripple = noise(x*.015 + y*2.35) * h * (d*.22 + .014);
        const ix = min(w - 1, max(0, floor(x + offset + ripple)));
        depths[y*w + x] = .06 + .73 * depths[(2*horizon - y)*w + ix] + .075 * noise(x*.025 + y);
      }
    }
  }

  // Dither the density map and reserve the accent for the sun, moon and reflection.
  const pic = ctx.createImageData(w, h);
  const data = pic.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y*w + x;
      const value = depths[i];
      const speck = rand();
      const dx = x - sunX;
      const dy = y - sunY;
      let glow = dx*dx + dy*dy < radius*radius;
      if (night) glow = glow && (dx - radius*.46)**2 + (dy + radius*.28)**2 > radius**2;
      const reflection = water && y > horizon;
      if (reflection && abs(dx + noise(y*.43)*radius*.29) < radius*.95 && noise(x*.025 + y*.5) > .33) {
        glow = true;
      }
      const red = glow && (night || value === 0 || reflection);
      const density = value <= 0 ? 0 : value >= 1 ? 1 : .195*value + .805*(speck < value ? 1 : 0);
      const color = red ? accent : ink;
      const alpha = red ? (speck < .035 ? .68 : 1) : density;
      for (let k = 0; k < 3; k++) data[i*4 + k] = paper[k] + alpha * (color[k] - paper[k]);
      data[i*4 + 3] = 255;
    }
  }
  ctx.putImageData(pic, 0, 0);

  if (night) {
    ctx.fillStyle = 'rgb(' + paper.join(',') + ')';
    for (let i = 0; i < w * .06; i++) {
      const x = rand() * w, y = rand() * h * .4, r = h * (rand() * .003 + .0005);
      if (depths[floor(y)*w + floor(x)] < .62) continue;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2*PI);
      ctx.fill();
    }
  } else {
    ctx.lineWidth = max(1, h * .003);
    ctx.strokeStyle = 'rgb(' + ink.join(',') + ')';
    for (let k = 0; k < 6; k++) {
      const x = w * (water ? .65 : .43) + (rand() - .5) * h * .39;
      const y = h * (.135 + rand() * .13);
      const r = h * (.008 + .01 * rand());
      ctx.beginPath();
      ctx.moveTo(x - r, y - r*.44);
      ctx.quadraticCurveTo(x - r*.21, y - r*.42, x, y);
      ctx.quadraticCurveTo(x + r*.12, y - r*.58, x + r, y - r*.72);
      ctx.stroke();
    }
  }
}
