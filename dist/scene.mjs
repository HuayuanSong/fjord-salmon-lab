// All visual marks are schematic. This renderer is not an individual-fish model.
export class OceanScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.record = null;
    this.showLice = false;
    this.motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    this.reduced = this.motionPreference.matches;
    this.motionPreference.addEventListener("change", (event) => {
      this.reduced = event.matches;
      this.scheduleFrame();
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.motionPaused = false;
    this.elapsed = 4;
    this.background = document.createElement("canvas");
    this.lastDraw = 0;
    this.draw = this.draw.bind(this);
    this.frame = null;
    this.inView = true;
    if ("IntersectionObserver" in window) {
      this.visibility = new IntersectionObserver((entries) => {
        this.inView = entries.at(-1).isIntersecting;
        this.scheduleFrame();
      });
      this.visibility.observe(canvas);
    }
    document.addEventListener("visibilitychange", () => this.scheduleFrame());
  }
  scheduleFrame() {
    if (this.inView && !document.hidden && this.frame === null)
      this.frame = requestAnimationFrame(this.draw);
  }
  setMotionPaused(paused) {
    this.motionPaused = paused;
    this.scheduleFrame();
  }
  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(bounds.width * pixelRatio);
    this.canvas.height = Math.round(bounds.height * pixelRatio);
    this.dpr = pixelRatio;
    this.width = bounds.width;
    this.height = bounds.height;
    if (this.width && this.height) {
      this.background.width = this.canvas.width;
      this.background.height = this.canvas.height;
      const ctx = this.background.getContext("2d");
      ctx.scale(this.background.width / 1000, this.background.height / 560);
      paintFjord(ctx, this.height / 560 / (this.width / 1000));
    }
    this.scheduleFrame();
  }
  update(record, showLice) {
    this.record = record;
    this.showLice = showLice;
    this.scheduleFrame();
  }
  drawFish(context, x, y, size, direction, phase, depth, lice) {
    // A turn narrows the silhouette before the fish changes direction.
    const facing =
      (direction < 0 ? -1 : 1) * (0.36 + 0.64 * Math.abs(direction));
    context.save();
    context.translate(x, y);
    context.scale(
      (facing * size * (this.height / 560)) / (this.width / 1000),
      size,
    );
    context.globalAlpha = 0.68 + depth * 0.32;
    const shimmer = context.createLinearGradient(0, -5, 0, 7);
    shimmer.addColorStop(0, "#6984a6");
    shimmer.addColorStop(0.42, "#c7dded");
    shimmer.addColorStop(0.55, "#fff3df");
    shimmer.addColorStop(1, "#85a4ba");
    context.fillStyle = shimmer;
    context.beginPath();
    context.moveTo(-17, 0);
    context.bezierCurveTo(-5, -9, 13, -8, 20, -1);
    context.bezierCurveTo(21, 1, 11, 5, 1, 6);
    context.bezierCurveTo(-7, 5, -12, 3, -17, 0);
    context.fill();
    context.fillStyle = "#9cb4cd";
    const tail = Math.sin(phase) * 2;
    context.beginPath();
    context.moveTo(-15, 0);
    context.lineTo(-26, -7 + tail);
    context.lineTo(-23, 0);
    context.lineTo(-26, 7 + tail);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-5, -5);
    context.lineTo(1, -11);
    context.lineTo(7, -5);
    context.closePath();
    context.fill();
    context.fillStyle = "#708dab";
    context.beginPath();
    context.moveTo(5, 2);
    context.lineTo(0, 9);
    context.lineTo(-1, 3);
    context.fill();
    context.strokeStyle = "#54617b";
    context.lineWidth = 0.5;
    context.beginPath();
    context.moveTo(10, -4);
    context.quadraticCurveTo(6, 0, 10, 4);
    context.stroke();
    context.fillStyle = "#202c44";
    context.beginPath();
    context.arc(15, -1.7, 1.1, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha *= 0.65;
    for (let k = 0; k < 5; k++) {
      context.beginPath();
      context.arc(-7 + k * 3, -2 + (k % 2), 0.5, 0, Math.PI * 2);
      context.fill();
    }
    if (lice) {
      context.globalAlpha = 0.95;
      context.fillStyle = "#ff7045";
      for (let k = 0; k < Math.min(4, Math.ceil(lice)); k++) {
        context.beginPath();
        context.ellipse(
          -6 + k * 4,
          -1 + (k % 2) * 3,
          1.5,
          1,
          0,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
    context.restore();
  }
  draw(now) {
    this.frame = null;
    if (!this.inView || document.hidden || !this.width || !this.height) return;
    // Reduced motion still needs a fresh frame after edits or a resize.
    if (!this.reduced && !this.motionPaused) {
      this.scheduleFrame();
      if (now - this.lastDraw < 40) return;
      this.elapsed += Math.min(0.08, (now - this.lastDraw) / 1000);
    }
    this.lastDraw = now;
    const context = this.context;
    const w = this.width,
      h = this.height,
      sx = w / 1000,
      sy = h / 560;
    context.setTransform(this.dpr * sx, 0, 0, this.dpr * sy, 0, 0);
    const elapsedSeconds = this.elapsed,
      record = this.record;
    context.drawImage(this.background, 0, 0, 1000, 560);
    context.strokeStyle = "#8e9cb9";
    context.lineWidth = 1;
    context.globalAlpha = 0.16;
    for (let i = 0; i < 20; i++) {
      const x = (i * 83 + Math.sin(elapsedSeconds * 0.17 + i) * 8) % 1000,
        y = 163 + (i % 5) * 10;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 18, y - 3, x + 39, y);
      context.stroke();
    }
    context.globalAlpha = 1;
    // An elliptical sea cage. Front mesh stays translucent to keep the system visible.
    const cx = 500,
      top = 221,
      bottom = 443,
      rx = w < 640 ? 392 : 329,
      ry = 52;
    context.strokeStyle = "#a2aaba31";
    context.lineWidth = 1.1;
    for (let k = 0; k < 10; k++) {
      const a = Math.PI + (k * Math.PI) / 9,
        x = cx + rx * Math.cos(a),
        y = top + ry * Math.sin(a);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(
        cx + rx * 0.82 * Math.cos(a),
        bottom + ry * 0.7 * Math.sin(a),
      );
      context.stroke();
    }
    for (let k = 1; k < 6; k++) {
      const q = k / 6;
      context.beginPath();
      context.ellipse(
        cx,
        top + (bottom - top) * q,
        rx * (1 - 0.18 * q),
        ry * (1 - 0.3 * q),
        0,
        Math.PI,
        2 * Math.PI,
      );
      context.stroke();
    }
    const shadow = context.createRadialGradient(cx, 410, 20, cx, 410, 230);
    shadow.addColorStop(0, "#06153244");
    shadow.addColorStop(1, "#06153200");
    context.fillStyle = shadow;
    context.fillRect(cx - 260, 280, 520, 210);
    // Fish are representative marks. Their number follows a fraction of survival.
    const growth = record ? Math.cbrt(record.W / 150) : 1,
      count = Math.max(
        3,
        Math.round((37 * (record?.N ?? 100000)) / (this.initialFish || 100000)),
      );
    const fish = [];
    for (let i = 0; i < count; i++) {
      const a = i * 2.399 + elapsedSeconds * (0.13 + (i % 4) * 0.018),
        depth = (Math.sin(a) + 1) / 2;
      fish.push({
        i,
        a,
        depth,
        x: cx + Math.cos(a) * rx * (0.36 + (i % 5) * 0.095),
        y: top + 75 + ((i * 43.53) % 126) + Math.sin(a) * 23,
      });
    }
    fish.sort((a, b) => a.depth - b.depth);
    // Enlarge the representative school while keeping it inside a narrow cage.
    const fishScale =
      Math.min(1.7, 0.69 + growth * 0.3) * Math.min(1, (1.36 * sx) / sy);
    for (const f of fish) {
      const size = fishScale * (0.78 + f.depth * 0.34);
      this.drawFish(
        context,
        f.x,
        f.y,
        size,
        -Math.tanh(Math.sin(f.a) * 4),
        elapsedSeconds * 5 + f.i,
        f.depth,
        this.showLice && record?.mobile > 0.08 ? record.mobile : 0,
      );
    }
    context.strokeStyle = "#bad5ed40";
    context.lineWidth = 0.9;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 15,
        x = cx + rx * Math.cos(a),
        y = top + ry * Math.sin(a);
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(
        cx + rx * 0.94 * Math.cos(a),
        320,
        cx + rx * 0.82 * Math.cos(a),
        bottom + ry * 0.7 * Math.sin(a),
      );
      context.stroke();
    }
    for (let k = 1; k <= 7; k++) {
      const q = k / 7;
      context.beginPath();
      context.ellipse(
        cx,
        top + (bottom - top) * q,
        rx * (1 - 0.18 * q),
        ry * (1 - 0.3 * q),
        0,
        0,
        Math.PI,
      );
      context.stroke();
    }
    // Mooring lines.
    context.strokeStyle = "#b2b9c847";
    context.lineWidth = 1.5;
    for (const [x, y, ex, ey] of [
      [cx - rx, top, -20, 338],
      [cx + rx, top, 1008, 298],
      [cx - rx * 0.74, top + 35, -25, 532],
      [cx + rx * 0.74, top + 35, 1025, 532],
    ]) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(ex, ey);
      context.stroke();
    }
    context.beginPath();
    context.ellipse(cx, top, rx, ry, 0, 0, Math.PI * 2);
    context.strokeStyle = "#1b2842";
    context.lineWidth = 13;
    context.stroke();
    context.strokeStyle = "#94abc1";
    context.lineWidth = 6;
    context.stroke();
    context.beginPath();
    context.ellipse(cx, top - 9, rx, ry, 0, 0, Math.PI * 2);
    context.strokeStyle = "#d6e0e9cb";
    context.lineWidth = 1.3;
    context.stroke();
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12;
      const x = cx + rx * Math.cos(a),
        y = top + ry * Math.sin(a);
      context.strokeStyle = "#979faf";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x, y - 11);
      context.stroke();
      if (k % 3 === 0) {
        context.fillStyle = "#ff886a";
        context.beginPath();
        context.ellipse(x, y, 8, 6, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Feed and free-swimming particles are explicitly magnified schematic marks.
    if (this.showLice && record?.R > 0) {
      const n = Math.min(55, Math.ceil(record.R / 3000));
      context.fillStyle = "#e48c76";
      for (let i = 0; i < n; i++) {
        const x = 170 + ((i * 79.7 + elapsedSeconds * 10) % 660),
          y = 220 + ((i * 31.7 + Math.sin(elapsedSeconds + i) * 6) % 195);
        context.globalAlpha = 0.3 + (i % 3) * 0.18;
        context.beginPath();
        context.arc(x, y, 1.2 + (i % 3) * 0.3, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }
    if (record?.recovery > 0) {
      context.strokeStyle = "#b3c4e5";
      context.lineWidth = 1.2;
      context.globalAlpha = 0.4;
      for (let i = 0; i < 3; i++) {
        context.beginPath();
        context.ellipse(cx, top + 60 + i * 30, rx * 0.8, 35, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    for (let i = 0; i < 18; i++) {
      context.fillStyle = "#b8c0d1";
      context.globalAlpha = 0.12;
      const x = (i * 137) % 1000,
        y = 230 + ((((i * 67 - elapsedSeconds * 3) % 300) + 300) % 300);
      context.beginPath();
      context.arc(x, y, 1, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    const bottomFade = context.createLinearGradient(0, 470, 0, 560);
    bottomFade.addColorStop(0, "#10244200");
    bottomFade.addColorStop(1, "#102442");
    context.fillStyle = bottomFade;
    context.fillRect(0, 410, 1000, 150);
  }
}
// Draw the still layers once per resize. Only the water, fish and interaction
// marks need to move between frames. All dimensions use the scene's 1000 × 560 frame.
function paintFjord(ctx, aspect) {
  function polygon(fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }
  function gradient(y1, y2, stops) {
    const g = ctx.createLinearGradient(0, y1, 0, y2);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    return g;
  }
  function wash(y, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, y, 1000, h);
  }
  // Deterministic silhouettes, so resizing the view keeps the same landscape.
  let seed = 937;
  function noise() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function ridge(points, fill, relief, forest = 0) {
    const path = [];
    function segment(x, y, endX, endY, a) {
      if (endX - x < 3) {
        path.push([x, y]);
        return;
      }
      const mid = (x + endX) / 2;
      const elevation = (y + endY) / 2 + a * (noise() - 0.5);
      segment(x, y, mid, elevation, a * 0.58);
      segment(mid, elevation, endX, endY, a * 0.58);
    }
    for (let i = 1; i < points.length; i++)
      segment(...points[i - 1], ...points[i], relief);
    path.push(points.at(-1));
    polygon(fill, [...path, [points.at(-1)[0], 162], [points[0][0], 162]]);
    if (forest) {
      for (const [x, y] of path) {
        const h = forest * (0.18 + noise() * 0.82),
          r = h * 0.18;
        polygon(fill, [
          [x - r, y + 2],
          [x, y - h],
          [x + r, y + 2],
        ]);
      }
    }
  }
  wash(
    0,
    164,
    gradient(0, 164, [
      [0, "#809ec9"],
      [0.42, "#edbab6"],
      [0.78, "#ffd2a9"],
      [1, "#ffdfaa"],
    ]),
  );
  ctx.save();
  ctx.translate(623, 91);
  ctx.scale(aspect, 1);
  const dawn = ctx.createRadialGradient(0, 0, 20, 0, 0, 230);
  dawn.addColorStop(0, "#fff4cdb0");
  dawn.addColorStop(1, "#ffc09000");
  ctx.fillStyle = dawn;
  ctx.fillRect(-230, -230, 460, 460);
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 19; i++) {
    const x = noise() * 1000,
      y = 14 + noise() * 90,
      r = 20 + noise() * 110;
    polygon(i % 2 ? "#fff1d83b" : "#fff6ed44", [
      [x - r, y],
      [x - r * 0.45, y - 1],
      [x - r * 0.22, y - 4],
      [x + r * 0.17, y - 2],
      [x + r, y + 1],
      [x - r * 0.24, y + 1],
    ]);
  }
  ridge(
    [
      [0, 96],
      [250, 67],
      [355, 78],
      [391, 93],
      [425, 77],
      [493, 119],
      [546, 92],
      [578, 121],
      [600, 116],
      [651, 127],
      [748, 79],
      [945, 60],
      [1000, 79],
    ],
    "#c397a3",
    13,
  );
  ridge(
    [
      [0, 64],
      [77, 15],
      [138, 55],
      [210, 25],
      [243, 48],
      [270, 40],
      [341, 100],
      [378, 96],
      [448, 119],
      [497, 135],
      [540, 144],
      [629, 138],
      [710, 113],
      [754, 73],
      [792, 66],
      [852, 19],
      [882, 46],
      [940, 7],
      [1000, 40],
    ],
    gradient(20, 165, [
      [0, "#6b7094"],
      [1, "#b59aab"],
    ]),
    13,
  );
  // Sunlit folds and snow above the darker headlands.
  polygon("#e4bfbe", [
    [77, 15],
    [133, 51],
    [163, 76],
    [105, 51],
    [122, 69],
    [82, 40],
    [53, 57],
  ]);
  polygon("#ffddcb", [
    [45, 42],
    [77, 15],
    [104, 34],
    [97, 33],
    [107, 45],
    [77, 28],
    [69, 34],
    [72, 27],
  ]);
  polygon("#edc2ba", [
    [208, 25],
    [242, 49],
    [267, 44],
    [277, 49],
    [317, 87],
    [270, 60],
    [289, 83],
    [216, 43],
    [225, 70],
    [196, 53],
  ]);
  polygon("#ffdfcf", [
    [161, 47],
    [210, 25],
    [241, 48],
    [220, 39],
    [225, 46],
    [213, 39],
    [202, 48],
    [203, 36],
    [178, 49],
    [188, 39],
  ]);
  polygon("#ebc6c1", [
    [753, 86],
    [816, 49],
    [852, 19],
    [837, 59],
    [799, 99],
    [813, 72],
    [783, 94],
    [802, 70],
  ]);
  polygon("#ffe0d2", [
    [804, 58],
    [852, 19],
    [879, 44],
    [855, 32],
    [854, 42],
    [849, 33],
    [829, 54],
    [838, 39],
  ]);
  polygon("#e4b7b9", [
    [938, 7],
    [932, 44],
    [906, 60],
    [917, 43],
    [849, 91],
    [883, 50],
  ]);
  polygon("#ffdbcb", [
    [874, 50],
    [940, 7],
    [980, 33],
    [944, 19],
    [922, 41],
    [928, 25],
    [895, 47],
    [909, 31],
  ]);
  ridge(
    [
      [0, 17],
      [72, 57],
      [152, 70],
      [240, 102],
      [316, 98],
      [419, 137],
      [488, 151],
      [588, 157],
      [749, 123],
      [845, 89],
      [893, 82],
      [967, 44],
      [1000, 54],
    ],
    "#5b6789",
    10,
  );
  ridge(
    [
      [0, 57],
      [115, 90],
      [228, 110],
      [349, 148],
      [394, 160],
    ],
    "#344b6b",
    7,
    7,
  );
  ridge(
    [
      [647, 162],
      [777, 142],
      [850, 109],
      [926, 99],
      [1000, 70],
    ],
    "#384f70",
    7,
    6,
  );
  ridge(
    [
      [0, 90],
      [53, 118],
      [114, 126],
      [148, 140],
      [247, 144],
      [299, 162],
    ],
    "#1f3753",
    6,
    13,
  );
  ridge(
    [
      [788, 162],
      [894, 139],
      [954, 132],
      [1000, 110],
    ],
    "#213850",
    3,
    10,
  );
  function cabin(x, y, w, h, body) {
    ctx.fillStyle = body;
    ctx.fillRect(x, y - h, w, h);
    polygon("#382f49", [
      [x, y],
      [x + w * 0.34, y],
      [x + w * 0.34, y - h],
      [x + w * 0.17, y - h * 1.6],
      [x, y - h],
    ]);
    polygon("#ffdfc3", [
      [x - 2, y - h + 1],
      [x + w * 0.17, y - h * 1.6],
      [x + w * 0.85, y - h * 1.6],
      [x + w + 2, y - h + 1],
      [x + w * 0.33, y - h + 1],
      [x + w * 0.16, y - h * 1.33],
    ]);
    ctx.fillStyle = "#ffe0a6";
    for (const f of [0.09, 0.45, 0.75])
      ctx.fillRect(x + w * f, y - h * 0.7, w * 0.08, h * 0.35);
  }
  cabin(117, 154, 29, 14, "#d46252");
  cabin(166, 154, 34, 11, "#f08462");
  cabin(209, 157, 24, 9, "#d75a4c");
  cabin(885, 157, 26, 10, "#ea7654");
  cabin(923, 154, 20, 9, "#c45243");
  for (const [x, y, s] of [
    [395, 44, 1],
    [438, 50, 0.67],
    [415, 65, 0.5],
    [735, 32, 0.65],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, y - 4 * s);
    ctx.quadraticCurveTo(x - 3 * s, y - 5 * s, x, y);
    ctx.quadraticCurveTo(x + 2 * s, y - 6 * s, x + 10 * s, y - 7 * s);
    ctx.lineWidth = 1.65 * s;
    ctx.strokeStyle = "#394459";
    ctx.stroke();
  }
  wash(
    162,
    398,
    gradient(162, 560, [
      [0, "#7499b0"],
      [0.07, "#366e91"],
      [0.2, "#245884"],
      [0.56, "#163c67"],
      [0.9, "#102846"],
      [1, "#102442"],
    ]),
  );
  wash(
    162,
    20,
    gradient(162, 182, [
      [0, "#ffc6aa88"],
      [1, "#ffcca000"],
    ]),
  );
  for (let i = 0; i < 400; i++) {
    const x = noise() * 1000,
      y = 162 + noise() ** 2 * 71;
    const sparkle = Math.abs(x - 617) < noise() * 120;
    ctx.fillStyle = sparkle ? "#ffe2bfa8" : i % 2 ? "#ccdef45a" : "#132e4a36";
    ctx.fillRect(x, y, 2 + noise() * 36, 0.4 + noise() * 1.2);
  }
  for (let i = 0; i < 27; i++) {
    const x = 20 + noise() * 1050,
      l = 5 + noise() * 62;
    polygon(
      gradient(165, 490, [
        [0, "#d2ebff10"],
        [1, "#c4e7ff00"],
      ]),
      [
        [x, 165],
        [x + l, 165],
        [x + l - 85, 525],
        [x - 205, 525],
      ],
    );
  }
  for (let i = 0; i < 270; i++) {
    ctx.fillStyle = i % 2 ? "#a5e3fc39" : "#fff3da45";
    ctx.beginPath();
    ctx.arc(
      noise() * 1000,
      220 + noise() * 320,
      0.2 + noise() * 1.2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}
