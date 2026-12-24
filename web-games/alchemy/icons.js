// Procedural vector icons for Alchemy, drawn in normalized [-32, 32] space.
// Restricted to a cohesive 20-color "box of crayons" palette.

export const CRAYONS = {
  ink: '#2C1E16',
  white: '#F8FAFC',
  cloud: '#CBD5E1',
  slate: '#64748B',
  charcoal: '#1E293B',
  espresso: '#451A03',
  bark: '#78350F',
  chestnut: '#B45309',
  cream: '#FEF3C7',
  tan: '#D6B89C',
  red: '#EF4444',
  maroon: '#991B1B',
  orange: '#F97316',
  amber: '#D97706',
  yellow: '#FACC15',
  leaf: '#22C55E',
  moss: '#15803D',
  sky: '#38BDF8',
  ocean: '#0284C7',
  pink: '#F472B6',
};

const C = CRAYONS;

// Compact Canvas shape helpers (zero external deps, works in Node mocks too)
function rrectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function paint(ctx, fill, lw = 3, stroke = C.ink) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lw > 0 && stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function shape(ctx, build, fill, lw = 3, stroke = C.ink) {
  ctx.beginPath();
  build();
  ctx.closePath();
  paint(ctx, fill, lw, stroke);
}

function strokeLine(ctx, build, color = C.ink, lw = 3) {
  ctx.beginPath();
  build();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, fill, lw = 2.8, rot = 0, stroke = C.ink) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  paint(ctx, fill, lw, stroke);
}

function dot(ctx, x, y, r, fill, lw = 0, stroke = C.ink) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  paint(ctx, fill, lw, stroke);
}

function poly(ctx, pts, fill, lw = 3, stroke = C.ink) {
  shape(ctx, () => {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  }, fill, lw, stroke);
}

function rrect(ctx, x, y, w, h, r, fill, lw = 2.8, stroke = C.ink) {
  rrectPath(ctx, x, y, w, h, r);
  paint(ctx, fill, lw, stroke);
}

function mirror(ctx, drawSide) {
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    drawSide(dir);
    ctx.restore();
  }
}

const ICON_DRAWERS = {
  stone(ctx) {
    const body = () => {
      ctx.moveTo(-22, 16);
      ctx.quadraticCurveTo(-28, 2, -16, -12);
      ctx.lineTo(-2, -20);
      ctx.quadraticCurveTo(16, -22, 24, -4);
      ctx.quadraticCurveTo(28, 12, 18, 20);
      ctx.lineTo(-10, 22);
    };
    shape(ctx, body, C.cloud, 0);
    shape(ctx, () => {
      ctx.moveTo(-18, 12);
      ctx.quadraticCurveTo(2, 10, 20, -2);
      ctx.quadraticCurveTo(28, 12, 18, 20);
      ctx.lineTo(-10, 22);
    }, C.slate, 0);
    shape(ctx, body, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-12, -8);
      ctx.lineTo(-2, -14);
      ctx.lineTo(8, -11);
    }, C.white, 3.2);
  },

  flint(ctx) {
    const body = [[0, -26], [20, 4], [12, 22], [-4, 24], [-20, 8], [-14, -10]];
    poly(ctx, body, C.slate, 0);
    poly(ctx, [[0, -26], [-14, -10], [-20, 8], [-2, 4]], C.cloud, 0);
    poly(ctx, [[0, -26], [20, 4], [12, 22], [-2, 4]], C.charcoal, 0);
    poly(ctx, body, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(0, -22);
      ctx.lineTo(-2, 4);
      ctx.lineTo(-10, 18);
    }, C.white, 2.2);
  },

  plant(ctx) {
    strokeLine(ctx, () => {
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(-2, 6, 0, -10);
    }, C.ink, 8);
    strokeLine(ctx, () => {
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(-2, 6, 0, -10);
    }, C.moss, 3.5);
    oval(ctx, 0, 23, 12, 4.5, C.bark, 2.4);

    const drawLeaf = (dir, y, s, col) => {
      ctx.save();
      ctx.translate(0, y);
      ctx.scale(dir * s, s);
      shape(ctx, () => {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(10, -18, 26, -12);
        ctx.quadraticCurveTo(18, 8, 0, 0);
      }, col, 3);
      strokeLine(ctx, () => {
        ctx.moveTo(4, -2);
        ctx.quadraticCurveTo(12, -8, 20, -9);
      }, C.cream, 2);
      ctx.restore();
    };
    drawLeaf(-1, 6, 0.92, C.leaf);
    drawLeaf(1, 0, 0.96, C.moss);
    drawLeaf(-1, -10, 0.78, C.leaf);
  },

  dirt(ctx) {
    const mound = () => {
      ctx.moveTo(-26, 18);
      ctx.quadraticCurveTo(-22, -6, -8, -14);
      ctx.quadraticCurveTo(2, -20, 12, -10);
      ctx.quadraticCurveTo(24, 0, 26, 18);
    };
    shape(ctx, mound, C.chestnut, 0);
    shape(ctx, () => {
      ctx.moveTo(-26, 18);
      ctx.quadraticCurveTo(-4, 4, 24, 8);
      ctx.lineTo(26, 18);
    }, C.bark, 0);
    shape(ctx, mound, null, 3);
    dot(ctx, -10, 6, 3.2, C.espresso);
    dot(ctx, 4, 2, 2.8, C.amber);
    dot(ctx, 12, 11, 3.4, C.espresso);
    dot(ctx, -2, -6, 2.5, C.tan);
    dot(ctx, -14, 13, 2.2, C.amber);
  },

  water(ctx) {
    const drop = () => {
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(18, -4, 22, 10, 16, 20);
      ctx.quadraticCurveTo(0, 29, -16, 20);
      ctx.bezierCurveTo(-22, 10, -18, -4, 0, -26);
    };
    shape(ctx, drop, C.sky, 0);
    shape(ctx, () => {
      ctx.moveTo(2, -22);
      ctx.bezierCurveTo(18, -2, 21, 10, 15, 19);
      ctx.quadraticCurveTo(4, 26, -6, 23);
      ctx.quadraticCurveTo(10, 16, 8, -2);
    }, C.ocean, 0);
    shape(ctx, drop, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-9, 10);
      ctx.quadraticCurveTo(-11, 0, -5, -8);
    }, C.white, 4);
  },

  rabbit(ctx) {
    mirror(ctx, () => {
      ctx.save();
      ctx.translate(9, -6);
      ctx.rotate(0.18);
      oval(ctx, 0, -12, 6.5, 15, C.white, 2.8);
      oval(ctx, 0, -11, 3.2, 9.5, C.pink, 0);
      ctx.restore();
    });
    oval(ctx, 0, 8, 19, 16, C.white, 0);
    oval(ctx, 3, 12, 14, 11, C.cloud, 0);
    oval(ctx, 0, 8, 19, 16, null, 3);
    dot(ctx, -7, 5, 2.7, C.ink);
    dot(ctx, 7, 5, 2.7, C.ink);
    oval(ctx, 0, 11, 4, 2.8, C.pink, 1.6);
    strokeLine(ctx, () => {
      ctx.moveTo(0, 14);
      ctx.lineTo(-3, 17);
      ctx.moveTo(0, 14);
      ctx.lineTo(3, 17);
    }, C.ink, 1.8);
  },

  spark(ctx) {
    const star = (outer, inner, fill, lw) => {
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + 0.15;
        const r = i % 2 === 0 ? outer : inner;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      poly(ctx, pts, fill, lw);
    };
    star(27, 9, C.orange, 3);
    star(19, 6.5, C.yellow, 0);
    star(10, 3.5, C.white, 0);
    for (const [dx, dy, r] of [[-18, -17, 3.5], [18, -14, 3], [-16, 18, 2.8], [19, 17, 3.2]]) {
      dot(ctx, dx, dy, r, C.yellow, 1.8);
    }
  },

  campfire(ctx) {
    for (const ang of [-0.24, 0.24]) {
      ctx.save();
      ctx.translate(0, 17);
      ctx.rotate(ang);
      rrect(ctx, -23, -5.5, 46, 11, 5, C.bark, 2.8);
      ctx.restore();
    }
    shape(ctx, () => {
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(10, -14, 21, -2, 16, 13);
      ctx.quadraticCurveTo(0, 21, -16, 13);
      ctx.bezierCurveTo(-21, -2, -10, -14, 0, -26);
    }, C.orange, 3);
    shape(ctx, () => {
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(8, -4, 11, 4, 8, 12);
      ctx.quadraticCurveTo(0, 16, -8, 12);
      ctx.bezierCurveTo(-11, 4, -8, -4, 0, -12);
    }, C.yellow, 0);
    oval(ctx, 0, 8, 4.5, 6, C.cream, 0);
  },

  deer(ctx) {
    mirror(ctx, () => {
      const antler = () => {
        ctx.moveTo(8, -4);
        ctx.lineTo(14, -18);
        ctx.lineTo(22, -24);
        ctx.moveTo(12, -13);
        ctx.lineTo(22, -12);
        ctx.moveTo(14, -18);
        ctx.lineTo(10, -26);
      };
      strokeLine(ctx, antler, C.ink, 6.5);
      strokeLine(ctx, antler, C.cream, 2.8);
      ctx.save();
      ctx.translate(16, 0);
      ctx.rotate(0.45);
      oval(ctx, 0, 0, 8, 4.5, C.chestnut, 2.5);
      ctx.restore();
    });
    shape(ctx, () => {
      ctx.moveTo(-13, -4);
      ctx.quadraticCurveTo(0, -10, 13, -4);
      ctx.lineTo(11, 14);
      ctx.quadraticCurveTo(0, 26, -11, 14);
    }, C.amber, 3);
    oval(ctx, 0, 16, 8, 6.5, C.cream, 0);
    dot(ctx, -6, 6, 2.5, C.ink);
    dot(ctx, 6, 6, 2.5, C.ink);
    oval(ctx, 0, 15, 4.2, 2.8, C.ink, 0);
  },

  mud(ctx) {
    const splat = () => {
      ctx.moveTo(-25, 10);
      ctx.quadraticCurveTo(-28, -4, -14, -8);
      ctx.quadraticCurveTo(-8, -20, 4, -12);
      ctx.quadraticCurveTo(18, -18, 22, -4);
      ctx.quadraticCurveTo(28, 8, 16, 18);
      ctx.quadraticCurveTo(0, 25, -14, 20);
      ctx.quadraticCurveTo(-22, 18, -25, 10);
    };
    shape(ctx, splat, C.bark, 0);
    shape(ctx, () => {
      ctx.moveTo(-22, 12);
      ctx.quadraticCurveTo(0, 8, 22, 6);
      ctx.quadraticCurveTo(26, 14, 16, 18);
      ctx.quadraticCurveTo(0, 25, -14, 20);
    }, C.espresso, 0);
    shape(ctx, splat, null, 3);
    dot(ctx, -6, -2, 5.5, C.chestnut, 2.2);
    dot(ctx, 10, 4, 3.8, C.chestnut, 2.2);
    strokeLine(ctx, () => {
      ctx.moveTo(-12, -2);
      ctx.quadraticCurveTo(-8, -9, -3, -8);
    }, C.tan, 2.4);
  },

  boar(ctx) {
    mirror(ctx, () => {
      poly(ctx, [[10, -10], [22, -22], [20, -4]], C.espresso, 2.8);
    });
    oval(ctx, 0, 4, 22, 18, C.bark, 0);
    oval(ctx, 2, 10, 18, 11, C.espresso, 0);
    oval(ctx, 0, 4, 22, 18, null, 3);
    mirror(ctx, () => {
      shape(ctx, () => {
        ctx.moveTo(10, 12);
        ctx.quadraticCurveTo(24, 10, 22, -4);
        ctx.quadraticCurveTo(16, 6, 9, 8);
      }, C.cream, 2.5);
    });
    oval(ctx, 0, 12, 11, 7.5, C.pink, 2.5);
    dot(ctx, -4, 12, 2, C.ink);
    dot(ctx, 4, 12, 2, C.ink);
    dot(ctx, -8, -1, 2.5, C.ink);
    dot(ctx, 8, -1, 2.5, C.ink);
  },

  roast(ctx) {
    ctx.save();
    ctx.rotate(-0.45);
    rrect(ctx, -28, -4.5, 22, 9, 4, C.cream, 2.8);
    dot(ctx, -26, -5.5, 4.5, C.cream, 2.8);
    dot(ctx, -26, 5.5, 4.5, C.cream, 2.8);
    oval(ctx, 8, 0, 21, 15, C.red, 0);
    oval(ctx, 10, 5, 17, 9, C.maroon, 0);
    oval(ctx, 8, 0, 21, 15, null, 3);
    oval(ctx, 16, -2, 6, 8, C.amber, 0, 0.15);
    oval(ctx, 17, -2, 3, 4.5, C.cream, 0, 0.15);
    strokeLine(ctx, () => {
      ctx.moveTo(-2, -7);
      ctx.quadraticCurveTo(6, -11, 13, -7);
    }, C.tan, 3);
    ctx.restore();
  },

  mammoth(ctx) {
    mirror(ctx, () => {
      oval(ctx, 19, -4, 6.5, 8.5, C.espresso, 2.6, 0.25);
    });
    const head = () => {
      ctx.moveTo(-19, 10);
      ctx.quadraticCurveTo(-24, -14, -8, -22);
      ctx.quadraticCurveTo(0, -28, 8, -22);
      ctx.quadraticCurveTo(24, -14, 19, 10);
      ctx.quadraticCurveTo(0, 18, -19, 10);
    };
    shape(ctx, head, C.bark, 0);
    shape(ctx, () => {
      ctx.moveTo(-18, 4);
      ctx.quadraticCurveTo(0, 0, 18, 4);
      ctx.lineTo(19, 10);
      ctx.quadraticCurveTo(0, 18, -19, 10);
    }, C.espresso, 0);
    shape(ctx, head, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-8, -16);
      ctx.quadraticCurveTo(0, -22, 8, -16);
    }, C.chestnut, 3.2);
    mirror(ctx, () => {
      shape(ctx, () => {
        ctx.moveTo(7, 8);
        ctx.quadraticCurveTo(26, 22, 26, 0);
        ctx.quadraticCurveTo(20, 12, 6, 3);
      }, C.cream, 2.6);
    });
    shape(ctx, () => {
      ctx.moveTo(-6, 4);
      ctx.quadraticCurveTo(-8, 22, 4, 24);
      ctx.quadraticCurveTo(10, 24, 9, 19);
      ctx.quadraticCurveTo(4, 19, 4, 16);
      ctx.quadraticCurveTo(5, 10, 6, 4);
    }, C.bark, 2.8);
    dot(ctx, -8, -4, 2.5, C.ink);
    dot(ctx, 8, -4, 2.5, C.ink);
  },

  wolf(ctx) {
    mirror(ctx, () => {
      poly(ctx, [[7, -8], [18, -26], [20, -4]], C.slate, 2.8);
      poly(ctx, [[10, -10], [16, -21], [17, -7]], C.cloud, 0);
    });
    const face = [
      [0, -12], [16, -8], [24, 6], [13, 12], [8, 22], [0, 26],
      [-8, 22], [-13, 12], [-24, 6], [-16, -8],
    ];
    poly(ctx, face, C.slate, 0);
    poly(ctx, [
      [-22, 6], [-12, 12], [-8, 22], [0, 26], [8, 22], [12, 12],
      [22, 6], [10, 4], [0, 10], [-10, 4],
    ], C.cloud, 0);
    poly(ctx, face, null, 3);
    mirror(ctx, (dir) => {
      oval(ctx, 8, 1, 3.6, 2.5, C.yellow, 1.6, dir * -0.25);
      dot(ctx, 8, 1, 1.4, C.ink);
    });
    poly(ctx, [[-5, 16], [5, 16], [0, 22]], C.ink, 0);
  },

  cow(ctx) {
    mirror(ctx, () => {
      shape(ctx, () => {
        ctx.moveTo(10, -14);
        ctx.quadraticCurveTo(20, -24, 15, -27);
        ctx.quadraticCurveTo(10, -21, 6, -15);
      }, C.cream, 2.4);
      ctx.save();
      ctx.translate(19, -4);
      ctx.rotate(0.35);
      oval(ctx, 0, 0, 8.5, 4.8, C.bark, 2.6);
      ctx.restore();
    });
    oval(ctx, 0, 2, 18, 18, C.white, 0);
    oval(ctx, -9, -8, 8, 6.5, C.bark, 0, -0.35);
    oval(ctx, 11, -1, 6.5, 5.5, C.bark, 0, 0.3);
    oval(ctx, 0, 2, 18, 18, null, 3);
    oval(ctx, 0, 14, 15, 9.5, C.pink, 2.8);
    oval(ctx, -5.5, 14, 2.2, 3, C.ink, 0, -0.2);
    oval(ctx, 5.5, 14, 2.2, 3, C.ink, 0, 0.2);
    dot(ctx, -7, -1, 2.5, C.ink);
    dot(ctx, 7, -1, 2.5, C.ink);
  },

  horse(ctx) {
    shape(ctx, () => {
      ctx.moveTo(-4, -22);
      ctx.quadraticCurveTo(-24, -14, -22, 6);
      ctx.quadraticCurveTo(-26, 18, -16, 26);
      ctx.lineTo(-4, 24);
    }, C.espresso, 2.8);
    poly(ctx, [[-3, -15], [1, -27], [9, -15]], C.chestnut, 2.8);
    const neck = () => {
      ctx.moveTo(-14, 26);
      ctx.quadraticCurveTo(-16, 0, -4, -14);
      ctx.quadraticCurveTo(6, -18, 12, -10);
      ctx.lineTo(25, 6);
      ctx.quadraticCurveTo(27, 14, 18, 16);
      ctx.lineTo(8, 11);
      ctx.quadraticCurveTo(4, 18, 4, 26);
    };
    shape(ctx, neck, C.chestnut, 0);
    shape(ctx, () => {
      ctx.moveTo(-14, 26);
      ctx.quadraticCurveTo(-4, 10, 8, 11);
      ctx.quadraticCurveTo(4, 18, 4, 26);
    }, C.bark, 0);
    shape(ctx, neck, null, 3);
    shape(ctx, () => {
      ctx.moveTo(9, -8);
      ctx.lineTo(22, 6);
      ctx.quadraticCurveTo(21, 12, 16, 11);
      ctx.lineTo(6, -3);
    }, C.cream, 0);
    dot(ctx, 19, 10, 2, C.ink);
    dot(ctx, 6, -3, 2.5, C.ink);
  },

  hut(ctx) {
    rrect(ctx, -20, 0, 40, 24, 5, C.tan, 3);
    ctx.fillStyle = C.chestnut;
    ctx.fillRect(-18, 16, 36, 6);
    shape(ctx, () => {
      ctx.moveTo(-7, 24);
      ctx.lineTo(-7, 12);
      ctx.arc(0, 12, 7, Math.PI, 0);
      ctx.lineTo(7, 24);
    }, C.ink, 0);
    const roof = [
      [0, -25], [27, 4], [18, 1], [12, 6], [6, 1], [0, 6],
      [-6, 1], [-12, 6], [-18, 1], [-27, 4],
    ];
    poly(ctx, roof, C.amber, 0);
    poly(ctx, [[0, -25], [27, 4], [18, 1], [12, 6], [6, 1], [0, 6]], C.chestnut, 0);
    poly(ctx, roof, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-4, -14);
      ctx.lineTo(-9, -6);
      ctx.moveTo(2, -16);
      ctx.lineTo(5, -6);
    }, C.cream, 2.2);
  },

  milk(ctx) {
    const bottle = () => {
      ctx.moveTo(-9, -18);
      ctx.lineTo(9, -18);
      ctx.lineTo(10, -10);
      ctx.quadraticCurveTo(18, -2, 17, 16);
      ctx.quadraticCurveTo(17, 25, 9, 25);
      ctx.lineTo(-9, 25);
      ctx.quadraticCurveTo(-17, 25, -17, 16);
      ctx.quadraticCurveTo(-18, -2, -10, -10);
    };
    shape(ctx, bottle, C.white, 0);
    shape(ctx, () => {
      ctx.moveTo(3, -10);
      ctx.quadraticCurveTo(16, -2, 16, 16);
      ctx.quadraticCurveTo(16, 24, 9, 24);
      ctx.lineTo(2, 24);
    }, C.cloud, 0);
    shape(ctx, bottle, null, 3);
    rrect(ctx, -11, -25, 22, 8.5, 4, C.sky, 2.8);
    ctx.fillStyle = C.sky;
    ctx.fillRect(-14, 3, 28, 7);
    strokeLine(ctx, () => {
      ctx.moveTo(-15, 3);
      ctx.lineTo(15, 3);
      ctx.moveTo(-15, 10);
      ctx.lineTo(15, 10);
    }, C.ocean, 1.8);
    strokeLine(ctx, () => {
      ctx.moveTo(-9, -4);
      ctx.quadraticCurveTo(-12, 6, -10, 17);
    }, C.white, 3.2);
  },

  dog(ctx) {
    mirror(ctx, () => {
      ctx.save();
      ctx.translate(18, 2);
      ctx.rotate(0.25);
      oval(ctx, 0, 4, 7.5, 13, C.bark, 2.8);
      ctx.restore();
    });
    oval(ctx, 0, 2, 18, 18, C.amber, 0);
    oval(ctx, 2, 7, 14, 11, C.chestnut, 0);
    oval(ctx, 0, 2, 18, 18, null, 3);
    oval(ctx, 0, 11, 11, 8.5, C.cream, 0);
    shape(ctx, () => {
      ctx.moveTo(-4, 16);
      ctx.quadraticCurveTo(0, 26, 4, 16);
    }, C.pink, 2.2);
    oval(ctx, 0, 9, 5, 3.5, C.ink, 0);
    dot(ctx, -6.5, -2, 2.7, C.ink);
    dot(ctx, 6.5, -2, 2.7, C.ink);
  },

  cat(ctx) {
    mirror(ctx, () => {
      poly(ctx, [[6, -9], [18, -25], [20, -4]], C.amber, 2.8);
      poly(ctx, [[10, -10], [16, -20], [17, -7]], C.pink, 0);
    });
    oval(ctx, 0, 4, 20, 17, C.amber, 0);
    oval(ctx, 3, 9, 15, 11, C.chestnut, 0);
    oval(ctx, 0, 4, 20, 17, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(0, -11);
      ctx.lineTo(0, -4);
      ctx.moveTo(-6, -10);
      ctx.lineTo(-4, -5);
      ctx.moveTo(6, -10);
      ctx.lineTo(4, -5);
    }, C.bark, 2.6);
    mirror(ctx, () => {
      dot(ctx, 7.5, 2, 4, C.leaf, 1.8);
      oval(ctx, 7.5, 2, 1.4, 3, C.ink, 0);
    });
    poly(ctx, [[-3.5, 8], [3.5, 8], [0, 12.5]], C.pink, 1.6);
    strokeLine(ctx, () => {
      ctx.moveTo(-11, 9);
      ctx.lineTo(-24, 7);
      ctx.moveTo(-11, 12);
      ctx.lineTo(-23, 14);
      ctx.moveTo(11, 9);
      ctx.lineTo(24, 7);
      ctx.moveTo(11, 12);
      ctx.lineTo(23, 14);
    }, C.ink, 2);
  },

  airplane(ctx) {
    ctx.save();
    ctx.rotate(-0.62);
    poly(ctx, [[-4, -3], [-14, -27], [-3, -27], [10, -3]], C.ocean, 2.6);
    poly(ctx, [[-4, 3], [-14, 27], [-3, 27], [10, 3]], C.sky, 2.6);
    poly(ctx, [[-18, -2], [-27, -12], [-20, -12], [-12, -2]], C.ocean, 2.6);
    poly(ctx, [[-18, 2], [-27, 12], [-20, 12], [-12, 2]], C.sky, 2.6);
    oval(ctx, 2, 0, 26, 6.8, C.white, 2.8);
    oval(ctx, 16, 0, 5.5, 3.2, C.charcoal, 0);
    ctx.beginPath();
    ctx.arc(24, 0, 3, -Math.PI * 0.5, Math.PI * 0.5);
    paint(ctx, C.red, 0);
    ctx.restore();
  },

  rocket(ctx) {
    ctx.save();
    ctx.rotate(0.55);
    shape(ctx, () => {
      ctx.moveTo(-7, 16);
      ctx.quadraticCurveTo(0, 33, 7, 16);
    }, C.orange, 2.4);
    shape(ctx, () => {
      ctx.moveTo(-3.5, 16);
      ctx.quadraticCurveTo(0, 25, 3.5, 16);
    }, C.yellow, 0);
    mirror(ctx, () => {
      poly(ctx, [[8, 4], [19, 18], [8, 16]], C.red, 2.6);
    });
    const body = () => {
      ctx.moveTo(0, -27);
      ctx.bezierCurveTo(13, -12, 12, 6, 9, 16);
      ctx.lineTo(-9, 16);
      ctx.bezierCurveTo(-12, 6, -13, -12, 0, -27);
    };
    shape(ctx, body, C.white, 0);
    shape(ctx, () => {
      ctx.moveTo(2, -23);
      ctx.bezierCurveTo(12, -10, 12, 6, 9, 16);
      ctx.lineTo(2, 16);
      ctx.quadraticCurveTo(5, 0, 2, -23);
    }, C.cloud, 0);
    shape(ctx, () => {
      ctx.moveTo(0, -27);
      ctx.bezierCurveTo(6.5, -19, 8.5, -13, 9.5, -9);
      ctx.lineTo(-9.5, -9);
      ctx.bezierCurveTo(-8.5, -13, -6.5, -19, 0, -27);
    }, C.red, 0);
    shape(ctx, body, null, 2.8);
    dot(ctx, 0, 1, 5.5, C.sky, 2.4);
    ctx.restore();
  },

  computer(ctx) {
    rrect(ctx, -6, 12, 12, 9, 2, C.slate, 2.6);
    rrect(ctx, -16, 19, 32, 6.5, 3, C.cloud, 2.6);
    rrect(ctx, -25, -22, 50, 36, 6, C.white, 3);
    rrect(ctx, -19, -16, 38, 24, 3, C.charcoal, 0);
    strokeLine(ctx, () => {
      ctx.moveTo(-11, -8);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-11, 0);
    }, C.sky, 2.8);
    strokeLine(ctx, () => {
      ctx.moveTo(0, 0);
      ctx.lineTo(9, 0);
    }, C.leaf, 2.8);
    dot(ctx, 16, 11, 1.8, C.leaf);
  },

  stick(ctx) {
    ctx.save();
    ctx.rotate(-0.65);
    rrect(ctx, -26, -4.5, 52, 9, 4.5, C.bark, 2.8);
    strokeLine(ctx, () => {
      ctx.moveTo(4, -3);
      ctx.lineTo(13, -13);
    }, C.ink, 7.5);
    strokeLine(ctx, () => {
      ctx.moveTo(4, -3);
      ctx.lineTo(13, -13);
    }, C.chestnut, 3.2);
    strokeLine(ctx, () => {
      ctx.moveTo(-19, -1.5);
      ctx.lineTo(18, -1.5);
    }, C.tan, 2.2);
    ctx.restore();
  },

  wheel(ctx) {
    dot(ctx, 0, 0, 23, C.charcoal, 3);
    dot(ctx, 0, 0, 13, C.cloud, 2.6);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      strokeLine(ctx, () => {
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      }, C.slate, 2.4);
    }
    dot(ctx, 0, 0, 4.5, C.slate, 2);
  },

  engine(ctx) {
    rrect(ctx, -20, -8, 40, 24, 5, C.slate, 3);
    rrect(ctx, -14, -18, 28, 12, 3, C.cloud, 2.6);
    rrect(ctx, -6, -24, 12, 7, 2, C.yellow, 2.4);
    rrect(ctx, 18, -2, 8, 12, 3, C.red, 2.4);
    rrect(ctx, -26, 2, 8, 10, 3, C.charcoal, 2.2);
    dot(ctx, -6, 4, 6.5, C.cloud, 2.4);
    dot(ctx, -6, 4, 2.4, C.charcoal);
    dot(ctx, 9, 4, 4.5, C.yellow, 2);
  },

  steel(ctx) {
    const drawBeam = (ox, oy, topCol, sideCol) => {
      poly(ctx, [
        [ox - 18, oy + 2], [ox + 6, oy - 12], [ox + 22, oy - 4], [ox - 2, oy + 10],
      ], topCol, 2.6);
      poly(ctx, [
        [ox - 18, oy + 2], [ox - 2, oy + 10], [ox - 2, oy + 19], [ox - 18, oy + 11],
      ], sideCol, 2.6);
      poly(ctx, [
        [ox - 2, oy + 10], [ox + 22, oy - 4], [ox + 22, oy + 5], [ox - 2, oy + 19],
      ], C.charcoal, 2.6);
    };
    drawBeam(-4, 6, C.cloud, C.slate);
    drawBeam(2, -8, C.white, C.cloud);
    strokeLine(ctx, () => {
      ctx.moveTo(-10, -6);
      ctx.lineTo(6, -15);
    }, C.white, 2.6);
  },



  fuel(ctx) {
    rrect(ctx, -18, -14, 36, 38, 6, C.red, 3);
    rrect(ctx, -12, -22, 16, 10, 3, C.maroon, 2.6);
    rrect(ctx, 8, -21, 9, 8, 2, C.charcoal, 2.2);
    rrect(ctx, -10, -8, 20, 4, 2, C.maroon, 0);
    shape(ctx, () => {
      ctx.moveTo(0, -1);
      ctx.bezierCurveTo(9, 7, 9, 15, 0, 18);
      ctx.bezierCurveTo(-9, 15, -9, 7, 0, -1);
    }, C.yellow, 2);
  },




  car(ctx) {
    shape(ctx, () => {
      ctx.moveTo(-16, 2);
      ctx.lineTo(-9, -12);
      ctx.lineTo(9, -12);
      ctx.lineTo(16, 2);
    }, C.sky, 2.6);
    strokeLine(ctx, () => { ctx.moveTo(0, -11); ctx.lineTo(0, 2); }, C.ink, 2.4);
    rrect(ctx, -26, 0, 52, 16, 7, C.red, 3);
    rrect(ctx, -24, 9, 48, 6, 3, C.maroon, 0);
    dot(ctx, 22, 6, 3, C.yellow, 1.6);
    dot(ctx, -14, 16, 7.5, C.charcoal, 2.6);
    dot(ctx, -14, 16, 3, C.cloud);
    dot(ctx, 14, 16, 7.5, C.charcoal, 2.6);
    dot(ctx, 14, 16, 3, C.cloud);
  },


  ai(ctx) {
    // Radiating neural links
    strokeLine(ctx, () => {
      ctx.moveTo(-16, -12); ctx.lineTo(0, 0); ctx.lineTo(16, -12);
      ctx.moveTo(-20, 4); ctx.lineTo(0, 0); ctx.lineTo(20, 4);
      ctx.moveTo(-10, 20); ctx.lineTo(0, 0); ctx.lineTo(10, 20);
      ctx.moveTo(0, -21); ctx.lineTo(0, 0);
    }, C.ocean, 3.2);

    // Outer synaptic nodes
    for (const [nx, ny, col] of [
      [-16, -12, C.sky], [16, -12, C.sky], [0, -21, C.yellow],
      [-20, 4, C.sky], [20, 4, C.sky], [-10, 20, C.leaf], [10, 20, C.leaf],
    ]) {
      dot(ctx, nx, ny, 5.2, col, 2.2);
    }

    // Glowing central 4-point spark/mind core
    const star = [];
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const r = i % 2 === 0 ? 15 : 5.5;
      star.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    poly(ctx, star, C.yellow, 2.8);
    dot(ctx, 0, 0, 3.6, C.white);
  },

  pinball(ctx) {
    // Upright backbox marquee
    rrect(ctx, -18, -26, 36, 13, 3, C.amber, 2.8);
    rrect(ctx, -13, -22, 26, 5.5, 2, C.yellow, 0);
    dot(ctx, -7, -19.2, 1.8, C.red);
    dot(ctx, 0, -19.2, 1.8, C.sky);
    dot(ctx, 7, -19.2, 1.8, C.pink);

    // Slanted playfield cabinet
    poly(ctx, [[-17, -13], [17, -13], [22, 23], [-22, 23]], C.ocean, 3);
    poly(ctx, [[-13, -9], [13, -9], [17, 19], [-17, 19]], C.charcoal, 0);

    // Glowing bumpers
    dot(ctx, -6, -2, 4.4, C.red, 1.8);
    dot(ctx, 6, -2, 4.4, C.yellow, 1.8);
    dot(ctx, 0, 5.5, 4.4, C.pink, 1.8);

    // Steel pinball with glint
    dot(ctx, 8, 9, 3.6, C.cloud, 1.6);
    dot(ctx, 7, 8, 1.2, C.white);

    // Flippers at bottom
    strokeLine(ctx, () => {
      ctx.moveTo(-12, 14);
      ctx.lineTo(-3, 17.5);
      ctx.moveTo(12, 14);
      ctx.lineTo(3, 17.5);
    }, C.white, 3.4);
  },

  arcade(ctx) {
    // Tall upright arcade cabinet silhouette
    rrect(ctx, -18, -26, 36, 52, 5, C.ocean, 3);
    // Glowing marquee
    rrect(ctx, -14, -22, 28, 7.5, 2, C.yellow, 2);
    rrect(ctx, -10, -20, 20, 3.5, 1, C.red, 0);
    // CRT screen recess
    rrect(ctx, -13, -11, 26, 17, 3, C.charcoal, 2.2);
    rrect(ctx, -10, -8, 20, 11, 1.5, C.sky, 0);
    // Tiny retro sprite on screen
    rrect(ctx, -3, -5, 6, 4, 1, C.yellow, 0);
    dot(ctx, 4, 0, 1.5, C.red);
    // Control deck with joystick & buttons
    poly(ctx, [[-17, 7], [17, 7], [21, 14], [-21, 14]], C.slate, 2.4);
    strokeLine(ctx, () => { ctx.moveTo(-8, 10); ctx.lineTo(-8, 3); }, C.ink, 2.6);
    dot(ctx, -8, 2, 3.4, C.red, 1.6);
    dot(ctx, 4, 10.5, 2.5, C.yellow, 1.4);
    dot(ctx, 11, 10.5, 2.5, C.leaf, 1.4);
    // Coin door
    rrect(ctx, -6, 16, 12, 7.5, 1.5, C.charcoal, 1.8);
    dot(ctx, -2.5, 19.8, 1.3, C.amber);
    dot(ctx, 2.5, 19.8, 1.3, C.amber);
  },

  moon_base(ctx) {
    // Antenna mast with beacon
    strokeLine(ctx, () => { ctx.moveTo(15, 4); ctx.lineTo(15, -18); }, C.ink, 4);
    strokeLine(ctx, () => { ctx.moveTo(15, 4); ctx.lineTo(15, -18); }, C.slate, 1.8);
    dot(ctx, 15, -19, 3.4, C.red, 1.8);

    // Side pressurized module
    rrect(ctx, 6, 4, 16, 12, 4, C.cloud, 2.6);
    dot(ctx, 14, 9.5, 2.6, C.sky, 1.4);

    // Big main geodesic dome
    shape(ctx, () => {
      ctx.arc(-4, 14, 20, Math.PI, 0);
      ctx.closePath();
    }, C.white, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-4, -6);
      ctx.quadraticCurveTo(-13, 4, -12, 14);
      ctx.moveTo(-4, -6);
      ctx.quadraticCurveTo(5, 4, 4, 14);
      ctx.moveTo(-22, 5);
      ctx.quadraticCurveTo(-4, 0, 14, 5);
    }, C.sky, 2.2);

    // Dark airlock hatch
    rrect(ctx, -9, 4, 10, 10, 3, C.charcoal, 2.2);

    // Curved cratered lunar surface
    shape(ctx, () => {
      ctx.moveTo(-28, 22);
      ctx.quadraticCurveTo(0, 10, 28, 22);
      ctx.lineTo(28, 27);
      ctx.lineTo(-28, 27);
    }, C.cloud, 2.8);
    oval(ctx, -14, 21, 5, 2, C.slate, 0);
    oval(ctx, 12, 22, 6, 2.2, C.slate, 0);
  },
  rope(ctx) {
    // Coiled golden-tan rope loops
    for (const [y, w] of [[12, 22], [2, 20], [-8, 17]]) {
      oval(ctx, 0, y, w, 7.5, C.tan, 2.8);
      strokeLine(ctx, () => {
        ctx.moveTo(-w + 6, y + 1);
        ctx.lineTo(-w + 10, y - 3);
        ctx.moveTo(-2, y + 3);
        ctx.lineTo(2, y - 2);
        ctx.moveTo(w - 10, y + 2);
        ctx.lineTo(w - 6, y - 3);
      }, C.chestnut, 2.4);
    }
    oval(ctx, 0, -10, 9, 3.2, C.espresso, 2.2);
    strokeLine(ctx, () => {
      ctx.moveTo(14, 15);
      ctx.quadraticCurveTo(24, 18, 22, 24);
    }, C.ink, 7.2);
    strokeLine(ctx, () => {
      ctx.moveTo(14, 15);
      ctx.quadraticCurveTo(24, 18, 22, 24);
    }, C.tan, 3.2);
  },

  clothing(ctx) {
    // Cozy T-shirt / tunic
    poly(ctx, [
      [-10, -21], [10, -21], [27, -10], [21, 3], [14, -2],
      [14, 23], [-14, 23], [-14, -2], [-21, 3], [-27, -10],
    ], C.sky, 3);
    poly(ctx, [
      [8, -20], [14, -2], [14, 23], [6, 23], [6, -20],
    ], C.ocean, 0);
    poly(ctx, [
      [-10, -21], [10, -21], [27, -10], [21, 3], [14, -2],
      [14, 23], [-14, 23], [-14, -2], [-21, 3], [-27, -10],
    ], null, 3);
    shape(ctx, () => {
      ctx.arc(0, -21, 7.5, 0, Math.PI);
    }, C.white, 2.4);
    rrect(ctx, -9, -4, 8, 8, 2, C.white, 1.8);
  },

  tree(ctx) {
    // Trunk
    rrect(ctx, -5, 4, 10, 21, 3, C.bark, 2.8);
    strokeLine(ctx, () => { ctx.moveTo(-2, 8); ctx.lineTo(-2, 22); }, C.chestnut, 2);
    // Layered chunky foliage
    dot(ctx, -12, -2, 11, C.moss, 2.8);
    dot(ctx, 12, -2, 11, C.moss, 2.8);
    dot(ctx, 0, -10, 14, C.leaf, 3);
    dot(ctx, -6, -12, 8, C.leaf, 0);
    dot(ctx, 6, -4, 7, C.moss, 0);
    strokeLine(ctx, () => {
      ctx.moveTo(-7, -16);
      ctx.quadraticCurveTo(0, -22, 7, -16);
    }, C.cream, 2.2);
  },

  forest(ctx) {
    const pine = (x, y, s, col) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      rrect(ctx, -3, 10, 6, 11, 2, C.bark, 2.4);
      poly(ctx, [[0, -20], [14, 0], [-14, 0]], col, 2.6);
      poly(ctx, [[0, -10], [16, 12], [-16, 12]], col, 2.6);
      ctx.restore();
    };
    pine(-14, 6, 0.78, C.moss);
    pine(14, 6, 0.78, C.moss);
    pine(0, 2, 1.0, C.leaf);
  },

  brick(ctx) {
    // Isometric red-terracotta brick
    const top = [[-22, -4], [4, -17], [24, -6], [-2, 7]];
    const left = [[-22, -4], [-2, 7], [-2, 21], [-22, 10]];
    const right = [[-2, 7], [24, -6], [24, 8], [-2, 21]];
    poly(ctx, top, C.orange, 2.8);
    poly(ctx, left, C.red, 2.8);
    poly(ctx, right, C.maroon, 2.8);
    dot(ctx, -5, -5, 2.4, C.cream);
    dot(ctx, 4, -9, 2.4, C.cream);
    dot(ctx, 13, -5, 2.4, C.cream);
  },

  copper(ctx) {
    // Gleaming warm copper ingot
    poly(ctx, [[-18, -8], [10, -16], [24, -6], [-4, 2]], C.orange, 2.8);
    poly(ctx, [[-18, -8], [-4, 2], [-6, 16], [-24, 6]], C.chestnut, 2.8);
    poly(ctx, [[-4, 2], [24, -6], [20, 8], [-6, 16]], C.bark, 2.8);
    strokeLine(ctx, () => { ctx.moveTo(-10, -7); ctx.lineTo(10, -12); }, C.cream, 3);
  },

  bronze(ctx) {
    // Gold-amber bronze bar with rivets
    poly(ctx, [[-20, -6], [10, -16], [24, -5], [-6, 5]], C.yellow, 2.8);
    poly(ctx, [[-20, -6], [-6, 5], [-6, 17], [-22, 7]], C.amber, 2.8);
    poly(ctx, [[-6, 5], [24, -5], [22, 7], [-6, 17]], C.chestnut, 2.8);
    strokeLine(ctx, () => { ctx.moveTo(-11, -5); ctx.lineTo(9, -11); }, C.white, 3);
  },

  plow(ctx) {
    // Wooden plow frame + iron share
    strokeLine(ctx, () => {
      ctx.moveTo(-24, -10);
      ctx.lineTo(16, 8);
      ctx.moveTo(-12, -5);
      ctx.lineTo(-10, 14);
      ctx.moveTo(-22, -14);
      ctx.lineTo(-16, -2);
    }, C.ink, 7.5);
    strokeLine(ctx, () => {
      ctx.moveTo(-24, -10);
      ctx.lineTo(16, 8);
      ctx.moveTo(-12, -5);
      ctx.lineTo(-10, 14);
      ctx.moveTo(-22, -14);
      ctx.lineTo(-16, -2);
    }, C.chestnut, 3.2);
    poly(ctx, [[-14, 14], [18, 14], [25, 22], [-18, 22]], C.slate, 2.8);
    strokeLine(ctx, () => { ctx.moveTo(-10, 17); ctx.lineTo(16, 17); }, C.cloud, 2.2);
  },

  grain(ctx) {
    // Golden wheat stalks tied in middle
    for (const [tilt, tx] of [[-0.28, -8], [0, 0], [0.28, 8]]) {
      ctx.save();
      ctx.translate(tx, 10);
      ctx.rotate(tilt);
      strokeLine(ctx, () => { ctx.moveTo(0, 14); ctx.lineTo(0, -24); }, C.amber, 3);
      for (const gy of [-20, -13, -6]) {
        oval(ctx, -4, gy, 3.6, 5.2, C.yellow, 1.8, -0.4);
        oval(ctx, 4, gy, 3.6, 5.2, C.yellow, 1.8, 0.4);
      }
      ctx.restore();
    }
    rrect(ctx, -10, 10, 20, 6, 3, C.chestnut, 2.2);
  },

  bread(ctx) {
    // Plump golden scored loaf
    const loaf = () => {
      ctx.moveTo(-24, 12);
      ctx.quadraticCurveTo(-26, -16, 0, -18);
      ctx.quadraticCurveTo(26, -16, 24, 12);
      ctx.quadraticCurveTo(0, 18, -24, 12);
    };
    shape(ctx, loaf, C.amber, 0);
    shape(ctx, () => {
      ctx.moveTo(-23, 6);
      ctx.quadraticCurveTo(0, 11, 23, 6);
      ctx.lineTo(24, 12);
      ctx.quadraticCurveTo(0, 18, -24, 12);
    }, C.chestnut, 0);
    shape(ctx, loaf, null, 3);
    for (const sx of [-10, 0, 10]) {
      strokeLine(ctx, () => {
        ctx.moveTo(sx - 3, -11);
        ctx.quadraticCurveTo(sx + 2, -6, sx + 4, -2);
      }, C.cream, 3.2);
    }
  },

  cart(ctx) {
    // Wooden hand cart + spoked wheel
    strokeLine(ctx, () => { ctx.moveTo(14, 0); ctx.lineTo(27, -6); }, C.ink, 6.5);
    strokeLine(ctx, () => { ctx.moveTo(14, 0); ctx.lineTo(27, -6); }, C.chestnut, 2.8);
    poly(ctx, [[-24, -12], [18, -12], [14, 6], [-20, 6]], C.chestnut, 3);
    rrect(ctx, -21, -8, 36, 4, 2, C.tan, 0);
    strokeLine(ctx, () => { ctx.moveTo(-18, 6); ctx.lineTo(-22, 19); }, C.ink, 5.5);
    strokeLine(ctx, () => { ctx.moveTo(-18, 6); ctx.lineTo(-22, 19); }, C.bark, 2.4);
    dot(ctx, 2, 12, 12, C.bark, 2.8);
    dot(ctx, 2, 12, 6.5, C.tan, 2.2);
    dot(ctx, 2, 12, 2.5, C.ink);
  },

  road(ctx) {
    // Perspective curving road with dashed center stripe
    poly(ctx, [[-27, 25], [-8, -24], [8, -24], [27, 25]], C.slate, 3);
    strokeLine(ctx, () => { ctx.moveTo(-25, 24); ctx.lineTo(-7, -23); }, C.charcoal, 2.5);
    strokeLine(ctx, () => { ctx.moveTo(25, 24); ctx.lineTo(7, -23); }, C.charcoal, 2.5);
    strokeLine(ctx, () => { ctx.moveTo(0, 22); ctx.lineTo(0, 12); }, C.cream, 3.8);
    strokeLine(ctx, () => { ctx.moveTo(0, 3); ctx.lineTo(0, -6); }, C.cream, 3);
    strokeLine(ctx, () => { ctx.moveTo(0, -14); ctx.lineTo(0, -20); }, C.cream, 2.2);
  },

  village(ctx) {
    // Pair of cozy thatched huts
    const miniHut = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      rrect(ctx, -13, 0, 26, 16, 3, C.tan, 2.6);
      rrect(ctx, -4, 6, 8, 10, 2, C.ink, 0);
      poly(ctx, [[0, -16], [18, 2], [-18, 2]], C.amber, 2.6);
      ctx.restore();
    };
    miniHut(-12, 4, 0.85);
    miniHut(11, 8, 0.95);
  },

  town(ctx) {
    // Three snug pitched-roof houses
    const house = (x, y, w, h, roofCol, wallCol) => {
      rrect(ctx, x - w / 2, y, w, h, 2, wallCol, 2.4);
      poly(ctx, [[x, y - 12], [x + w / 2 + 4, y + 2], [x - w / 2 - 4, y + 2]], roofCol, 2.4);
      rrect(ctx, x - 3, y + h - 8, 6, 8, 1, C.ink, 0);
    };
    house(-15, 2, 18, 20, C.red, C.cream);
    house(14, 4, 18, 18, C.ocean, C.white);
    house(0, -4, 20, 26, C.amber, C.tan);
    dot(ctx, 0, 4, 3, C.sky, 1.4);
  },

  city(ctx) {
    // Skyline with lit yellow windows
    rrect(ctx, -26, -4, 18, 29, 2, C.slate, 2.6);
    rrect(ctx, -10, -24, 20, 49, 2, C.ocean, 2.8);
    rrect(ctx, 8, -12, 18, 37, 2, C.charcoal, 2.6);
    for (const wy of [-16, -8, 0, 8, 16]) {
      rrect(ctx, -5, wy, 4, 4, 0.5, C.yellow, 0);
      rrect(ctx, 2, wy, 4, 4, 0.5, C.yellow, 0);
    }
    for (const wy of [4, 12]) {
      rrect(ctx, -21, wy, 4, 4, 0.5, C.sky, 0);
      rrect(ctx, 15, wy - 8, 4, 4, 0.5, C.yellow, 0);
      rrect(ctx, 15, wy, 4, 4, 0.5, C.yellow, 0);
    }
    strokeLine(ctx, () => { ctx.moveTo(-28, 25); ctx.lineTo(28, 25); }, C.ink, 3);
  },

  cave_art(ctx) {
    // Sandstone rock slab with red-ochre handprint & stick deer
    rrect(ctx, -24, -20, 48, 40, 10, C.tan, 3);
    // Warm painted cave wall figure
    strokeLine(ctx, () => {
      ctx.moveTo(-14, 6);
      ctx.lineTo(0, 0);
      ctx.lineTo(12, 5);
      ctx.moveTo(-11, 5); ctx.lineTo(-14, 13);
      ctx.moveTo(-7, 4); ctx.lineTo(-8, 13);
      ctx.moveTo(8, 4); ctx.lineTo(7, 13);
      ctx.moveTo(12, 5); ctx.lineTo(15, 13);
      ctx.moveTo(10, 2); ctx.lineTo(14, -7);
      ctx.moveTo(14, -7); ctx.lineTo(19, -11);
      ctx.moveTo(14, -7); ctx.lineTo(10, -13);
    }, C.maroon, 3.2);
    dot(ctx, 16, -5, 3.2, C.maroon);
    // Little red sun/dot symbol
    dot(ctx, -11, -9, 5, C.red, 0);
    dot(ctx, -11, -9, 2.2, C.orange, 0);
  },

  coal(ctx) {
    // Chunky jagged dark charcoal lump
    const rock = [[-22, 8], [-16, -12], [0, -20], [18, -10], [24, 6], [10, 20], [-12, 18]];
    poly(ctx, rock, C.charcoal, 0);
    poly(ctx, [[-16, -12], [0, -20], [6, -2], [-14, 2]], C.slate, 0);
    poly(ctx, rock, null, 3);
    dot(ctx, -6, 6, 3, C.orange);
    dot(ctx, 10, 4, 2.5, C.red);
  },

  furnace(ctx) {
    // Brick blast furnace glowing inside
    rrect(ctx, -20, -18, 40, 42, 6, C.red, 3);
    rrect(ctx, -10, -26, 20, 10, 2, C.maroon, 2.6);
    strokeLine(ctx, () => {
      ctx.moveTo(-20, -6); ctx.lineTo(20, -6);
      ctx.moveTo(-20, 4); ctx.lineTo(20, 4);
      ctx.moveTo(-8, -18); ctx.lineTo(-8, -6);
      ctx.moveTo(8, -6); ctx.lineTo(8, 4);
    }, C.maroon, 2.2);
    shape(ctx, () => {
      ctx.moveTo(-12, 24);
      ctx.lineTo(-12, 12);
      ctx.arc(0, 12, 12, Math.PI, 0);
      ctx.lineTo(12, 24);
    }, C.charcoal, 2.6);
    shape(ctx, () => {
      ctx.moveTo(-8, 22);
      ctx.quadraticCurveTo(0, 0, 8, 22);
    }, C.orange, 0);
    oval(ctx, 0, 19, 4.5, 4.5, C.yellow, 0);
  },

  iron(ctx) {
    // Heavy cool slate-silver iron bar
    poly(ctx, [[-18, -8], [10, -16], [24, -6], [-4, 2]], C.white, 2.8);
    poly(ctx, [[-18, -8], [-4, 2], [-6, 16], [-24, 6]], C.cloud, 2.8);
    poly(ctx, [[-4, 2], [24, -6], [20, 8], [-6, 16]], C.slate, 2.8);
    strokeLine(ctx, () => { ctx.moveTo(-10, -7); ctx.lineTo(10, -12); }, C.cloud, 2.6);
  },

  sand(ctx) {
    // Rippled warm golden-tan sand dune
    const dune = () => {
      ctx.moveTo(-26, 18);
      ctx.quadraticCurveTo(-16, -6, 0, -12);
      ctx.quadraticCurveTo(14, -18, 26, 18);
    };
    shape(ctx, dune, C.cream, 0);
    shape(ctx, () => {
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(14, -18, 26, 18);
      ctx.lineTo(2, 18);
    }, C.tan, 0);
    shape(ctx, dune, null, 3);
    dot(ctx, -10, 6, 2.2, C.amber);
    dot(ctx, 4, 4, 2, C.chestnut);
    dot(ctx, -4, 12, 2.4, C.amber);
    dot(ctx, 12, 11, 2, C.chestnut);
  },

  glass(ctx) {
    // Sparkling slanted sky-blue glass pane
    poly(ctx, [[-16, -20], [18, -16], [16, 22], [-18, 18]], C.sky, 3);
    poly(ctx, [[-16, -20], [6, -18], [-18, 10]], C.white, 0);
    strokeLine(ctx, () => {
      ctx.moveTo(-10, 12);
      ctx.lineTo(10, -8);
      ctx.moveTo(-2, 15);
      ctx.lineTo(12, 1);
    }, C.white, 3);
  },

  gear(ctx) {
    // Bold 8-tooth bronze/amber cogwheel
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 4) * i);
      rrect(ctx, -5, -26, 10, 12, 2, C.amber, 2.6);
      ctx.restore();
    }
    dot(ctx, 0, 0, 18, C.amber, 3);
    dot(ctx, 0, 0, 12, C.chestnut, 0);
    dot(ctx, 0, 0, 7, C.white, 2.6);
  },

  steam(ctx) {
    // Curling fluffy cloud puffs
    dot(ctx, -12, 8, 10, C.white, 2.8);
    dot(ctx, 10, 6, 12, C.white, 2.8);
    dot(ctx, 0, -4, 14, C.white, 2.8);
    dot(ctx, -12, 8, 8.5, C.white, 0);
    dot(ctx, 10, 6, 10.5, C.white, 0);
    dot(ctx, 0, -4, 12.5, C.white, 0);
    strokeLine(ctx, () => {
      ctx.moveTo(-8, 14);
      ctx.quadraticCurveTo(0, 18, 8, 14);
    }, C.cloud, 2.6);
    dot(ctx, -10, -19, 4.5, C.cloud, 2);
  },

  oil(ctx) {
    // Glossy dark-espresso oil drop
    const drop = () => {
      ctx.moveTo(0, -26);
      ctx.bezierCurveTo(18, -4, 22, 10, 16, 20);
      ctx.quadraticCurveTo(0, 29, -16, 20);
      ctx.bezierCurveTo(-22, 10, -18, -4, 0, -26);
    };
    shape(ctx, drop, C.espresso, 0);
    shape(ctx, () => {
      ctx.moveTo(2, -22);
      ctx.bezierCurveTo(18, -2, 21, 10, 15, 19);
      ctx.quadraticCurveTo(4, 26, -6, 23);
      ctx.quadraticCurveTo(10, 16, 8, -2);
    }, C.charcoal, 0);
    shape(ctx, drop, null, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-9, 10);
      ctx.quadraticCurveTo(-11, 0, -5, -8);
    }, C.tan, 3.6);
  },

  wire(ctx) {
    // Coiled shiny copper wire with stripped tips
    for (const y of [-10, 0, 10]) {
      oval(ctx, 0, y, 19, 6.5, null, 5.2, 0, C.ink);
      oval(ctx, 0, y, 19, 6.5, null, 2.8, 0, C.orange);
    }
    strokeLine(ctx, () => {
      ctx.moveTo(-18, 10);
      ctx.quadraticCurveTo(-26, 18, -20, 23);
      ctx.moveTo(18, -10);
      ctx.quadraticCurveTo(26, -18, 20, -23);
    }, C.ink, 5);
    strokeLine(ctx, () => {
      ctx.moveTo(-18, 10);
      ctx.quadraticCurveTo(-26, 18, -20, 23);
      ctx.moveTo(18, -10);
      ctx.quadraticCurveTo(26, -18, 20, -23);
    }, C.yellow, 2.4);
  },

  electricity(ctx) {
    // Punchy golden lightning bolt
    poly(ctx, [
      [4, -27], [-17, 2], [-2, 2], [-8, 27], [17, -4], [2, -4],
    ], C.yellow, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(0, -18);
      ctx.lineTo(-9, -1);
    }, C.white, 3);
  },

  electronics(ctx) {
    // Green PCB board with gold traces & tiny dark IC
    rrect(ctx, -23, -20, 46, 40, 5, C.moss, 3);
    strokeLine(ctx, () => {
      ctx.moveTo(-16, -10); ctx.lineTo(-8, -10); ctx.lineTo(-8, -4);
      ctx.moveTo(16, -8); ctx.lineTo(8, -8); ctx.lineTo(8, -2);
      ctx.moveTo(-14, 12); ctx.lineTo(-4, 12); ctx.lineTo(-4, 6);
      ctx.moveTo(14, 10); ctx.lineTo(6, 10); ctx.lineTo(6, 4);
    }, C.yellow, 2.6);
    for (const [cx, cy] of [[-16, -10], [16, -8], [-14, 12], [14, 10]]) {
      dot(ctx, cx, cy, 3, C.yellow, 1.4);
    }
    rrect(ctx, -9, -8, 18, 16, 2, C.charcoal, 2.4);
    dot(ctx, -4, -3, 2, C.sky);
  },

  factory(ctx) {
    // Smokestacks + puffs
    dot(ctx, 10, -23, 4.5, C.white, 1.8);
    dot(ctx, 20, -25, 3.8, C.cloud, 1.6);
    rrect(ctx, 6, -18, 9, 24, 2, C.slate, 2.6);
    rrect(ctx, 16, -12, 8, 18, 2, C.charcoal, 2.4);
    // Sawtooth industrial roof + main hall
    poly(ctx, [[-24, 2], [-12, -10], [-12, 2], [0, -10], [0, 2], [24, 2], [24, 22], [-24, 22]], C.red, 3);
    rrect(ctx, -18, 9, 8, 7, 1, C.yellow, 1.6);
    rrect(ctx, -5, 9, 8, 7, 1, C.yellow, 1.6);
    rrect(ctx, 9, 10, 10, 12, 1, C.charcoal, 1.8);
  },

};

export function drawItemIcon(ctx, x, y, size, id) {
  const fn = ICON_DRAWERS[id];
  ctx.save();
  ctx.translate(x, y);
  const s = size / 64;
  ctx.scale(s, s);
  if (fn) {
    fn(ctx);
  } else {
    dot(ctx, 0, 0, 20, C.cloud, 3);
  }
  ctx.restore();
}
