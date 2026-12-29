import { Quasar } from '../../quasar/index.js';

const MIN_NODES = 4;
const MAX_NODES = 20;
const DEFAULT_NODES = 8;
const NODE_RADIUS = 25; // 50 logical units diameter
const NODE_HIT_SIZE = 100; // invisible square touch area around each circle

const NODE_COLOR_CLEAR = '#bef224'; // bright chartreuse (distinct from #32cd32 lime lines)
const NODE_COLOR_CROSSED = '#ff5a26'; // bright red-orange (distinct from #ef4444 red lines)

function drawButton(g, btn, label, disabled = false, theme = null, captureHold = false) {
  const { x, y, w, h, down, inside, draggedOutside } = btn;
  const r = 14;
  const active = !disabled && down && (captureHold || inside);
  const dimOutside = !captureHold && draggedOutside;

  g.beginPath();
  if (typeof g.roundRect === 'function') {
    g.roundRect(x, y, w, h, r);
  } else {
    g.rect(x, y, w, h);
  }

  if (disabled) {
    g.fillStyle = 'rgba(255, 255, 255, 0.45)';
  } else if (theme) {
    g.fillStyle = active ? theme.activeFill : dimOutside ? theme.dragFill : theme.fill;
  } else if (active) {
    g.fillStyle = '#dbeafe';
  } else if (dimOutside) {
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
  } else {
    g.fillStyle = '#ffffff';
  }
  g.fill();

  g.strokeStyle = disabled ? '#9ca3af' : dimOutside ? '#6b7280' : '#111827';
  g.lineWidth = active ? 4.5 : 3;
  g.stroke();

  g.fillStyle = disabled ? '#9ca3af' : dimOutside ? '#4b5563' : '#111827';
  g.font = '700 28px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + h / 2 + (active ? 2 : 0));
}

const HINT_BTN_THEME = {
  fill: '#fde68a',
  activeFill: '#f59e0b',
  dragFill: 'rgba(253, 230, 138, 0.6)',
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function onSegment(ax, ay, bx, by, px, py) {
  return (
    px >= Math.min(ax, bx) - 1e-6 &&
    px <= Math.max(ax, bx) + 1e-6 &&
    py >= Math.min(ay, by) - 1e-6 &&
    py <= Math.max(ay, by) + 1e-6
  );
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orient(a.x, a.y, b.x, b.y, c.x, c.y);
  const o2 = orient(a.x, a.y, b.x, b.y, d.x, d.y);
  const o3 = orient(c.x, c.y, d.x, d.y, a.x, a.y);
  const o4 = orient(c.x, c.y, d.x, d.y, b.x, b.y);

  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return true;
  }

  const eps = 1e-6;
  if (Math.abs(o1) < eps && onSegment(a.x, a.y, b.x, b.y, c.x, c.y)) return true;
  if (Math.abs(o2) < eps && onSegment(a.x, a.y, b.x, b.y, d.x, d.y)) return true;
  if (Math.abs(o3) < eps && onSegment(c.x, c.y, d.x, d.y, a.x, a.y)) return true;
  if (Math.abs(o4) < eps && onSegment(c.x, c.y, d.x, d.y, b.x, b.y)) return true;
  return false;
}

function inCircumcircle(ax, ay, bx, by, cx, cy, px, py) {
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-12) return false;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const r2 = (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy);
  const dist2 = (px - ux) * (px - ux) + (py - uy) * (py - uy);
  return dist2 <= r2 + 1e-12;
}

/**
 * Generate a full planar graph for N nodes via 2D Bowyer-Watson Delaunay triangulation:
 * - Scatters N points in 2D with minimum spacing (so interior nodes form naturally).
 * - Computes the full Delaunay triangulation (up to 3N - 6 edges, guaranteed planar).
 * - Discards the 2D positions; caller places the N nodes shuffled on the circle.
 */
function buildPlanarEdges(n) {
  // 1. Sample N well-spaced random 2D points in [0, 1] x [0, 1]
  const pts = [];
  const minDistSq = 0.012;
  for (let i = 0; i < n; i += 1) {
    let px = Math.random();
    let py = Math.random();
    for (let tries = 0; tries < 25; tries += 1) {
      const cx = Math.random();
      const cy = Math.random();
      let ok = true;
      for (const q of pts) {
        const dx = cx - q.x;
        const dy = cy - q.y;
        if (dx * dx + dy * dy < minDistSq) {
          ok = false;
          break;
        }
      }
      px = cx;
      py = cy;
      if (ok) break;
    }
    pts.push({ x: px, y: py });
  }

  // 2. Super-triangle enclosing [0, 1] x [0, 1]
  const s0 = n;
  const s1 = n + 1;
  const s2 = n + 2;
  pts.push({ x: -10, y: -10 }, { x: 20, y: -10 }, { x: 0.5, y: 20 });

  let triangles = [[s0, s1, s2]];

  // 3. Bowyer-Watson incremental insertion
  for (let i = 0; i < n; i += 1) {
    const p = pts[i];
    const bad = [];
    const good = [];

    for (const t of triangles) {
      const a = pts[t[0]];
      const b = pts[t[1]];
      const c = pts[t[2]];
      if (inCircumcircle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y)) {
        bad.push(t);
      } else {
        good.push(t);
      }
    }

    // Boundary edges of the polygonal hole (edges appearing in exactly 1 bad triangle)
    const edgeCounts = new Map();
    for (const t of bad) {
      const triEdges = [
        [t[0], t[1]],
        [t[1], t[2]],
        [t[2], t[0]],
      ];
      for (const [u, v] of triEdges) {
        const key = u < v ? `${u},${v}` : `${v},${u}`;
        const entry = edgeCounts.get(key);
        if (entry) {
          entry.count += 1;
        } else {
          edgeCounts.set(key, { u, v, count: 1 });
        }
      }
    }

    for (const entry of edgeCounts.values()) {
      if (entry.count === 1) {
        good.push([entry.u, entry.v, i]);
      }
    }
    triangles = good;
  }

  // 4. Extract unique edges + exact outer hull edges (edges in exactly 1 valid Delaunay triangle)
  const edgeTriCount = new Map();
  const edges = [];
  for (const t of triangles) {
    if (t[0] >= n || t[1] >= n || t[2] >= n) continue;
    const triEdges = [
      [t[0], t[1]],
      [t[1], t[2]],
      [t[2], t[0]],
    ];
    for (const [u, v] of triEdges) {
      const a = Math.min(u, v);
      const b = Math.max(u, v);
      const key = `${a},${b}`;
      const prev = edgeTriCount.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        edgeTriCount.set(key, { a, b, count: 1 });
        edges.push({ a, b, crossed: false });
      }
    }
  }

  // Walk hull edges (count === 1) in cyclic order
  const hullAdj = new Map();
  for (const entry of edgeTriCount.values()) {
    if (entry.count === 1) {
      if (!hullAdj.has(entry.a)) hullAdj.set(entry.a, []);
      if (!hullAdj.has(entry.b)) hullAdj.set(entry.b, []);
      hullAdj.get(entry.a).push(entry.b);
      hullAdj.get(entry.b).push(entry.a);
    }
  }

  const hull = [];
  if (hullAdj.size >= 3) {
    const start = hullAdj.keys().next().value;
    let prev = -1;
    let curr = start;
    for (let step = 0; step < n + 1; step += 1) {
      hull.push(curr);
      const nexts = hullAdj.get(curr);
      if (!nexts || nexts.length < 2) break;
      const nxt = nexts[0] === prev ? nexts[1] : nexts[0];
      if (nxt === start) break;
      if (hull.includes(nxt)) break;
      prev = curr;
      curr = nxt;
    }
  }

  return { edges, hull };
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

function parseSavedDuneState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { n, edges, hull, starts, nodes } = raw;
  if (!Number.isInteger(n) || n < MIN_NODES || n > MAX_NODES) return null;

  if (!Array.isArray(edges) || edges.length === 0) return null;
  const cleanEdges = [];
  for (const e of edges) {
    let a;
    let b;
    if (Array.isArray(e) && e.length >= 2) {
      a = e[0];
      b = e[1];
    } else if (e && typeof e === 'object') {
      a = e.a;
      b = e.b;
    } else {
      return null;
    }
    if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
    if (a < 0 || a >= n || b < 0 || b >= n || a === b) return null;
    cleanEdges.push({ a, b });
  }

  if (!Array.isArray(hull) || hull.length < 3) return null;
  const hullSeen = new Set();
  const cleanHull = [];
  for (const v of hull) {
    if (!Number.isInteger(v) || v < 0 || v >= n || hullSeen.has(v)) return null;
    hullSeen.add(v);
    cleanHull.push(v);
  }

  if (!Array.isArray(starts) || starts.length !== n) return null;
  const cleanStarts = [];
  for (const pt of starts) {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    if (typeof pt[0] !== 'number' || !Number.isFinite(pt[0])) return null;
    if (typeof pt[1] !== 'number' || !Number.isFinite(pt[1])) return null;
    cleanStarts.push([pt[0], pt[1]]);
  }

  if (!Array.isArray(nodes) || nodes.length !== n) return null;
  const cleanNodes = [];
  for (const pt of nodes) {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    if (typeof pt[0] !== 'number' || !Number.isFinite(pt[0])) return null;
    if (typeof pt[1] !== 'number' || !Number.isFinite(pt[1])) return null;
    cleanNodes.push([pt[0], pt[1]]);
  }

  return {
    n,
    edges: cleanEdges,
    hull: cleanHull,
    starts: cleanStarts,
    nodes: cleanNodes,
  };
}

export class DuneScene {
  constructor(ctx) {
    this.ctx = ctx;
    const isApp = ctx.pulsar.mode === 'app';

    this.q = new Quasar(ctx.el, {
      context: '2d',
      shortEdge: 800,
      interactive: isApp,
    });

    const validatedSaved = isApp ? parseSavedDuneState(ctx.saved) : null;
    this._pendingRestore = null;

    if (ctx.n !== undefined) {
      const parsedN = Number.parseInt(ctx.n, 10);
      const clampedUrlN = Number.isFinite(parsedN)
        ? clamp(parsedN, MIN_NODES, MAX_NODES)
        : DEFAULT_NODES;
      this.count = clampedUrlN;
      if (validatedSaved && validatedSaved.n === clampedUrlN) {
        this._pendingRestore = validatedSaved;
      }
      if (isApp) {
        this._syncCountParam();
      }
    } else if (validatedSaved) {
      this.count = validatedSaved.n;
      this._pendingRestore = validatedSaved;
      this._syncCountParam();
    } else {
      this.count = DEFAULT_NODES;
    }

    this.generation = 0;
    this.nodes = [];
    this.edges = [];
    this.hull = [];
    this._needsInit = true;
    this._hintAdj = null;
    this._hintFaces = [];
    this._hintFaceIdx = 0;
    this._hintAttemptTime = 0;
    this._hintStallTime = 0;
    this._hintRepelDisabled = false;
    this._hintWasDown = false;
    this._dragDirty = false;
  }

  _syncCountParam() {
    if (this.ctx.pulsar.mode !== 'app' || typeof this.ctx.pulsar.setParam !== 'function') return;
    this.ctx.pulsar.setParam('n', this.count === DEFAULT_NODES ? null : this.count);
  }

  _resetHintState() {
    this._hintAdj = null;
    this._hintFaces = [];
    this._hintFaceIdx = 0;
    this._hintAttemptTime = 0;
    this._hintStallTime = 0;
    this._hintRepelDisabled = false;
  }

  _initHintSolver() {
    const n = this.nodes.length;
    const adj = Array.from({ length: n }, () => []);
    for (const e of this.edges) {
      adj[e.a].push(e.b);
      adj[e.b].push(e.a);
    }

    const candidates = [];
    if (this.hull && this.hull.length >= 3) {
      candidates.push(this.hull);
    }

    this._hintAdj = adj;
    this._hintFaces = candidates;
    this._hintFaceIdx = 0;
    this._hintAttemptTime = 0;
    this._hintStallTime = 0;
    this._hintRepelDisabled = false;
  }

  // Strictly convex rounded-box (superellipse, p = 3.2) so the outer ring keeps a boxy
  // shape filling the playfield while guaranteeing no 3 hull nodes are ever collinear.
  _pointOnBoxPerimeter(t, left, top, right, bottom) {
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const rx = Math.max(1, (right - left) / 2);
    const ry = Math.max(1, (bottom - top) / 2);
    const theta = -Math.PI / 2 + t * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const exp = 2 / 3.2;
    const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
    const sy = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);
    return {
      x: cx + sx * rx,
      y: cy + sy * ry,
    };
  }

  _stepHint(dt, w, h, playTop, pad) {
    if (!this._hintAdj) {
      this._initHintSolver();
    }
    if (this._hintFaces.length === 0) return;

    const hasCrossings = this.edges.some((e) => e.crossed);
    const byId = new Array(this.nodes.length);
    for (const node of this.nodes) byId[node.id] = node;

    const face = this._hintFaces[this._hintFaceIdx % this._hintFaces.length];
    const pinnedSet = new Set(face);

    // Outer rounded box inside the playfield below the header
    const margin = 30;
    const left = pad + NODE_RADIUS + margin;
    const right = w - pad - NODE_RADIUS - margin;
    const top = playTop + NODE_RADIUS + margin;
    const bottom = h - pad - NODE_RADIUS - margin;

    // Space all outer-hull nodes evenly around the strictly convex squircle perimeter
    const anchors = new Map();
    const k = face.length;
    for (let i = 0; i < k; i += 1) {
      anchors.set(face[i], this._pointOnBoxPerimeter(i / k, left, top, right, bottom));
    }

    // Slow, graceful migration
    const pinAlpha = 1 - Math.exp(-0.95 * dt);
    const freeAlpha = 1 - Math.exp(-1.2 * dt);
    const repelMinDist = Math.max(
      85,
      Math.min(130, (Math.min(right - left, bottom - top) / Math.sqrt(this.nodes.length)) * 0.68)
    );

    if (hasCrossings) {
      this._hintAttemptTime += dt;
      if (this._hintAttemptTime > 5.0) {
        this._hintRepelDisabled = true;
      }
    }

    // Use gentle interior spacing repulsion early on, fading to pure Tutte if crossings linger
    let repelWeight = 0;
    if (!this._hintRepelDisabled) {
      if (!hasCrossings || this._hintAttemptTime < 3.0) {
        repelWeight = 0.2;
      } else {
        repelWeight = Math.max(0, 0.2 * (1 - (this._hintAttemptTime - 3.0) / 2.0));
      }
    }

    const nextPos = new Map();

    for (const node of this.nodes) {
      if (node.dragPointerId !== null) continue;
      if (pinnedSet.has(node.id)) {
        const target = anchors.get(node.id);
        nextPos.set(node.id, {
          x: node.x + (target.x - node.x) * pinAlpha,
          y: node.y + (target.y - node.y) * pinAlpha,
        });
      } else {
        const neighbors = this._hintAdj[node.id];
        if (!neighbors || neighbors.length === 0) continue;
        let sx = 0;
        let sy = 0;
        for (const nbId of neighbors) {
          const nb = byId[nbId];
          sx += nb.x;
          sy += nb.y;
        }
        let tx = sx / neighbors.length;
        let ty = sy / neighbors.length;

        // Gentle short-range repulsion so interior nodes spread out instead of clumping
        if (repelWeight > 0) {
          let rx = 0;
          let ry = 0;
          for (const other of this.nodes) {
            if (other.id === node.id) continue;
            const dx = node.x - other.x;
            const dy = node.y - other.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.001 && dist < repelMinDist) {
              const push = (repelMinDist - dist) * repelWeight;
              rx += (dx / dist) * push;
              ry += (dy / dist) * push;
            }
          }
          tx += rx;
          ty += ry;
        }

        nextPos.set(node.id, {
          x: node.x + (tx - node.x) * freeAlpha,
          y: node.y + (ty - node.y) * freeAlpha,
        });
      }
    }

    for (const node of this.nodes) {
      const np = nextPos.get(node.id);
      if (!np) continue;
      node.x = clamp(np.x, pad + NODE_RADIUS, w - pad - NODE_RADIUS);
      node.y = clamp(np.y, playTop + NODE_RADIUS, h - pad - NODE_RADIUS);
    }
  }

  _saveState(w, h, playTop, pad) {
    if (this.ctx.pulsar.mode !== 'app' || typeof this.ctx.pulsar.save !== 'function') return;
    const n = this.count;
    if (this.nodes.length !== n) return;

    const playW = Math.max(1, w - pad * 2);
    const playH = Math.max(1, h - playTop - pad);
    const cx = w / 2;
    const cy = playTop + playH / 2;

    const byId = new Array(n);
    for (const node of this.nodes) {
      byId[node.id] = node;
    }

    const starts = new Array(n);
    const nodes = new Array(n);
    for (let i = 0; i < n; i += 1) {
      const node = byId[i];
      if (!node) return;
      starts[i] = [round4((node.startX - cx) / playW), round4((node.startY - cy) / playH)];
      nodes[i] = [round4((node.x - cx) / playW), round4((node.y - cy) / playH)];
    }

    this.ctx.pulsar.save({
      n,
      edges: this.edges.map((e) => [e.a, e.b]),
      hull: this.hull.slice(),
      starts,
      nodes,
    });
  }

  _restoreState(saved, w, h, playTop, pad) {
    this.generation += 1;
    this._resetHintState();
    this._hintWasDown = false;
    this._dragDirty = false;

    this.count = saved.n;
    this.edges = saved.edges.map((e) => ({ a: e.a, b: e.b, crossed: false }));
    this.hull = saved.hull.slice();

    const playW = Math.max(1, w - pad * 2);
    const playH = Math.max(1, h - playTop - pad);
    const cx = w / 2;
    const cy = playTop + playH / 2;
    const minX = pad + NODE_RADIUS;
    const maxX = w - pad - NODE_RADIUS;
    const minY = playTop + NODE_RADIUS;
    const maxY = h - pad - NODE_RADIUS;

    this.nodes = [];
    for (let i = 0; i < saved.n; i += 1) {
      const [snx, sny] = saved.starts[i];
      const [nx, ny] = saved.nodes[i];
      this.nodes.push({
        id: i,
        x: clamp(cx + nx * playW, minX, maxX),
        y: clamp(cy + ny * playH, minY, maxY),
        startX: clamp(cx + snx * playW, minX, maxX),
        startY: clamp(cy + sny * playH, minY, maxY),
        crossed: false,
        dragPointerId: null,
        dragOffsetX: 0,
        dragOffsetY: 0,
      });
    }

    this._updateCrossings();
  }

  _newGame(w, h, playTop, pad) {
    this.generation += 1;
    this.nodes = [];
    this._resetHintState();
    this._hintWasDown = false;
    this._dragDirty = false;

    const margin = 24;
    const playW = Math.max(120, w - pad * 2);
    const playH = Math.max(120, h - playTop - pad);
    const cx = w / 2;
    const cy = playTop + playH / 2;

    const maxRx = playW / 2 - NODE_RADIUS - margin;
    const maxRy = playH / 2 - NODE_RADIUS - margin;
    const ringR = Math.max(40, Math.min(maxRx, maxRy, 310));

    const built = buildPlanarEdges(this.count);
    this.edges = built.edges;
    this.hull = built.hull;

    // Compute the N circle slot positions starting at 12 o'clock clockwise
    const slots = [];
    for (let i = 0; i < this.count; i += 1) {
      const angle = -Math.PI / 2 + (i / this.count) * Math.PI * 2;
      slots.push({
        x: cx + Math.cos(angle) * ringR,
        y: cy + Math.sin(angle) * ringR,
      });
    }

    // Create nodes
    for (let i = 0; i < this.count; i += 1) {
      this.nodes.push({
        id: i,
        x: 0,
        y: 0,
        startX: 0,
        startY: 0,
        crossed: false,
        dragPointerId: null,
        dragOffsetX: 0,
        dragOffsetY: 0,
      });
    }

    // Uniform Fisher-Yates card shuffle of node IDs into the N circle slots
    // (retry a few times if a small-N shuffle happens to land uncrossed)
    const order = [];
    for (let i = 0; i < this.count; i += 1) order.push(i);

    for (let attempt = 0; attempt < 12; attempt += 1) {
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }

      for (let slotIdx = 0; slotIdx < this.count; slotIdx += 1) {
        const node = this.nodes[order[slotIdx]];
        const pos = slots[slotIdx];
        node.x = pos.x;
        node.y = pos.y;
        node.startX = pos.x;
        node.startY = pos.y;
      }

      this._updateCrossings();
      if (this.edges.some((e) => e.crossed)) break;
    }

    this._saveState(w, h, playTop, pad);
  }

  _retry(w, h, playTop, pad) {
    this._resetHintState();
    this._hintWasDown = false;
    this._dragDirty = false;
    for (const node of this.nodes) {
      node.x = node.startX;
      node.y = node.startY;
      node.dragPointerId = null;
    }
    if (w !== undefined) {
      this._saveState(w, h, playTop, pad);
    }
  }

  _updateCrossings() {
    const byId = new Array(this.nodes.length);
    for (const node of this.nodes) {
      node.crossed = false;
      byId[node.id] = node;
    }
    for (const edge of this.edges) {
      edge.crossed = false;
    }

    for (let i = 0; i < this.edges.length; i += 1) {
      const e1 = this.edges[i];
      const a = byId[e1.a];
      const b = byId[e1.b];
      if (!a || !b) continue;

      for (let j = i + 1; j < this.edges.length; j += 1) {
        const e2 = this.edges[j];
        // Adjacent edges sharing a node do not count as crossing
        if (e1.a === e2.a || e1.a === e2.b || e1.b === e2.a || e1.b === e2.b) {
          continue;
        }
        const c = byId[e2.a];
        const d = byId[e2.b];
        if (!c || !d) continue;

        if (segmentsIntersect(a, b, c, d)) {
          e1.crossed = true;
          e2.crossed = true;
          a.crossed = true;
          b.crossed = true;
          c.crossed = true;
          d.crossed = true;
        }
      }
    }

    return byId;
  }

  draw(dt = 0.016) {
    const touch = this.q.frame();
    const g = this.q.ctx;
    if (!g) return;

    const isApp = this.ctx.pulsar.mode === 'app';
    const w = this.q.logicalWidth;
    const h = this.q.logicalHeight;
    const pad = 28;

    // Row 1 layout: title + Back button
    const row1Y = pad;
    const row1H = 64;
    const backW = 140;

    // Row 2 layout: [-  N  +]  [Retry] [New Game]   [Hint]
    const row2Y = row1Y + row1H + 18;
    const row2H = 64;
    const stepBtnW = 64;
    const countW = 64;
    const retryW = 126;
    const newGameW = 184;
    const hintW = 132;

    const minusX = pad;
    const countX = minusX + stepBtnW;
    const plusX = countX + countW;
    const retryX = plusX + stepBtnW + 22;
    const newGameX = retryX + retryW + 14;
    const hintX = w - pad - hintW;

    const playTop = row2Y + row2H + 24;

    if (this._needsInit) {
      this._needsInit = false;
      if (isApp && this._pendingRestore) {
        const saved = this._pendingRestore;
        this._pendingRestore = null;
        this._restoreState(saved, w, h, playTop, pad);
      } else {
        this._newGame(w, h, playTop, pad);
      }
    }

    // Evaluate buttons (active in app mode, static rects in tile preview)
    const evalBtn = (id, x, y, bw, bh) =>
      isApp
        ? this.q.rect(id, x, y, bw, bh, touch)
        : { id, x, y, w: bw, h: bh, down: false, inside: false, draggedOutside: false, tapped: false };

    const backBtn = evalBtn('dune-back', w - pad - backW, row1Y, backW, row1H);
    if (backBtn.tapped) {
      this.ctx.pulsar.back();
      return;
    }

    const minusBtn = evalBtn('dune-minus', minusX, row2Y, stepBtnW, row2H);
    const plusBtn = evalBtn('dune-plus', plusX, row2Y, stepBtnW, row2H);
    const retryBtn = evalBtn('dune-retry', retryX, row2Y, retryW, row2H);
    const newGameBtn = evalBtn('dune-new', newGameX, row2Y, newGameW, row2H);
    const hintBtn = evalBtn('dune-hint', hintX, row2Y, hintW, row2H);

    if (minusBtn.tapped && this.count > MIN_NODES) {
      this.count -= 1;
      this._syncCountParam();
      this._newGame(w, h, playTop, pad);
    } else if (plusBtn.tapped && this.count < MAX_NODES) {
      this.count += 1;
      this._syncCountParam();
      this._newGame(w, h, playTop, pad);
    } else if (newGameBtn.tapped) {
      this._newGame(w, h, playTop, pad);
    } else if (retryBtn.tapped) {
      this._retry(w, h, playTop, pad);
    }

    // Capturing hold-to-hint: stays active from press inside Hint until finger lifts anywhere
    if (isApp) {
      if (hintBtn.down) {
        this._stepHint(dt, w, h, playTop, pad);
        this._hintWasDown = true;
      } else if (this._hintWasDown) {
        this._hintWasDown = false;
        this._saveState(w, h, playTop, pad);
      }
    }

    // Update draggable nodes
    if (isApp) {
      const fingersById = new Map();
      for (const f of touch.fingers) fingersById.set(f.id, f);

      const claimed = new Set();
      if (hintBtn.down && hintBtn.pointer) {
        claimed.add(hintBtn.pointer.id);
      }
      // 1. Continue active drags
      for (const node of this.nodes) {
        if (node.dragPointerId !== null) {
          const f = fingersById.get(node.dragPointerId);
          if (f) {
            claimed.add(f.id);
            node.x = clamp(f.x + node.dragOffsetX, pad + NODE_RADIUS, w - pad - NODE_RADIUS);
            node.y = clamp(f.y + node.dragOffsetY, playTop + NODE_RADIUS, h - pad - NODE_RADIUS);
            this._dragDirty = true;
          } else {
            node.dragPointerId = null;
          }
        }
      }

      // 2. Check new grabs top-most first via invisible 100x100 Quasar touch rects
      const halfHit = NODE_HIT_SIZE / 2;
      const promoted = [];
      for (let i = this.nodes.length - 1; i >= 0; i -= 1) {
        const node = this.nodes[i];
        const rectId = `dune-node-${this.generation}-${node.id}`;
        const filteredTouch =
          claimed.size === 0
            ? touch
            : {
                ...touch,
                fingers: touch.fingers.filter((f) => !claimed.has(f.id)),
                down: touch.down.filter((f) => !claimed.has(f.id)),
                up: touch.up.filter((f) => !claimed.has(f.id)),
              };
        const r = this.q.rect(rectId, node.x - halfHit, node.y - halfHit, NODE_HIT_SIZE, NODE_HIT_SIZE, filteredTouch);
        if (node.dragPointerId === null && r.justDown && r.pointer) {
          claimed.add(r.pointer.id);
          node.dragPointerId = r.pointer.id;
          node.dragOffsetX = node.x - r.pointer.x;
          node.dragOffsetY = node.y - r.pointer.y;
          this._dragDirty = true;
          promoted.push(node);
        }
      }

      // Bring newly-grabbed nodes to the top of the draw order (drawn last, hit-tested first)
      for (const node of promoted) {
        const idx = this.nodes.indexOf(node);
        if (idx >= 0 && idx < this.nodes.length - 1) {
          this.nodes.splice(idx, 1);
          this.nodes.push(node);
        }
      }

      if (touch.count === 0 && this._dragDirty) {
        this._dragDirty = false;
        this._saveState(w, h, playTop, pad);
      }
    }

    const nodesById = this._updateCrossings();

    // Header background: warm desert sand; playfield below divider: dark dusty brown
    const dividerY = playTop - 10;
    g.fillStyle = '#f5e6c8';
    g.fillRect(0, 0, w, dividerY);

    g.fillStyle = '#2c221b';
    g.fillRect(0, dividerY, w, Math.max(0, h - dividerY));

    // Row 1: Title + Back
    g.fillStyle = '#111827';
    g.font = '700 44px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('Dune', pad, row1Y + row1H / 2);

    if (isApp) {
      drawButton(g, backBtn, 'Back');
    }

    // Row 2: [-  count  +]  [Retry] [New Game]   [Hint]
    drawButton(g, minusBtn, '−', this.count <= MIN_NODES);

    g.fillStyle = '#111827';
    g.font = '700 32px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(this.count), countX + countW / 2, row2Y + row2H / 2);

    drawButton(g, plusBtn, '+', this.count >= MAX_NODES);
    drawButton(g, retryBtn, 'Retry');
    drawButton(g, newGameBtn, 'New Game');
    drawButton(g, hintBtn, 'Hint', false, HINT_BTN_THEME, true);

    // Crisp divider between header and playfield
    g.strokeStyle = '#1f1712';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, dividerY);
    g.lineTo(w, dividerY);
    g.stroke();

    // Find currently-dragged nodes and their connected neighbors
    const draggedIds = new Set();
    for (const node of this.nodes) {
      if (node.dragPointerId !== null) draggedIds.add(node.id);
    }
    const draggedNeighborIds = new Set();
    if (draggedIds.size > 0) {
      for (const edge of this.edges) {
        if (draggedIds.has(edge.a)) draggedNeighborIds.add(edge.b);
        if (draggedIds.has(edge.b)) draggedNeighborIds.add(edge.a);
      }
    }

    // Draw connecting lines underneath nodes (green uncrossed first, red crossed on top)
    g.lineCap = 'round';
    g.lineWidth = 4.5;

    g.strokeStyle = '#32cd32';
    g.beginPath();
    for (const edge of this.edges) {
      if (edge.crossed) continue;
      const a = nodesById[edge.a];
      const b = nodesById[edge.b];
      if (!a || !b) continue;
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
    }
    g.stroke();

    g.strokeStyle = '#ef4444';
    g.beginPath();
    for (const edge of this.edges) {
      if (!edge.crossed) continue;
      const a = nodesById[edge.a];
      const b = nodesById[edge.b];
      if (!a || !b) continue;
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
    }
    g.stroke();

    // Draw white halo + crisp top pass on lines connecting any dragged node to its neighbors
    if (draggedIds.size > 0) {
      const traceDraggedEdges = () => {
        g.beginPath();
        for (const edge of this.edges) {
          if (!draggedIds.has(edge.a) && !draggedIds.has(edge.b)) continue;
          const a = nodesById[edge.a];
          const b = nodesById[edge.b];
          if (!a || !b) continue;
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
        }
      };

      g.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      g.lineWidth = 18;
      traceDraggedEdges();
      g.stroke();

      g.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      g.lineWidth = 10;
      traceDraggedEdges();
      g.stroke();

      g.lineWidth = 4.5;
      g.strokeStyle = '#32cd32';
      g.beginPath();
      for (const edge of this.edges) {
        if (edge.crossed) continue;
        if (!draggedIds.has(edge.a) && !draggedIds.has(edge.b)) continue;
        const a = nodesById[edge.a];
        const b = nodesById[edge.b];
        if (!a || !b) continue;
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
      }
      g.stroke();

      g.strokeStyle = '#ef4444';
      g.beginPath();
      for (const edge of this.edges) {
        if (!edge.crossed) continue;
        if (!draggedIds.has(edge.a) && !draggedIds.has(edge.b)) continue;
        const a = nodesById[edge.a];
        const b = nodesById[edge.b];
        if (!a || !b) continue;
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
      }
      g.stroke();
    }

    // Draw draggable circles with halos:
    // - Dragged node: big 120-diameter (r=60) white halo visible around finger
    // - Connected neighbors of dragged node: tight white halo
    // - Other nodes: tight green (all clear) or red (any crossed) halo
    for (const node of this.nodes) {
      const dragging = node.dragPointerId !== null;
      const isNeighbor = !dragging && draggedNeighborIds.has(node.id);

      if (dragging) {
        g.beginPath();
        g.arc(node.x, node.y, 60, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.22)';
        g.fill();
        g.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        g.lineWidth = 3;
        g.stroke();

        g.beginPath();
        g.arc(node.x, node.y, 44, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.26)';
        g.fill();
      } else if (isNeighbor) {
        g.beginPath();
        g.arc(node.x, node.y, NODE_RADIUS + 14, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        g.fill();

        g.beginPath();
        g.arc(node.x, node.y, NODE_RADIUS + 7, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.72)';
        g.fill();
      } else {
        const glowRgb = node.crossed ? '239, 68, 68' : '50, 205, 50';

        g.beginPath();
        g.arc(node.x, node.y, NODE_RADIUS + 14, 0, Math.PI * 2);
        g.fillStyle = `rgba(${glowRgb}, 0.22)`;
        g.fill();

        g.beginPath();
        g.arc(node.x, node.y, NODE_RADIUS + 7, 0, Math.PI * 2);
        g.fillStyle = `rgba(${glowRgb}, 0.45)`;
        g.fill();
      }

      g.beginPath();
      g.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
      g.fillStyle = node.crossed ? NODE_COLOR_CROSSED : NODE_COLOR_CLEAR;
      g.fill();

      g.strokeStyle = '#111827';
      g.lineWidth = dragging ? 5 : 3;
      g.stroke();
    }
  }

  destroy() {
    if (this.q) {
      this.q.destroy();
      this.q = null;
    }
  }
}
