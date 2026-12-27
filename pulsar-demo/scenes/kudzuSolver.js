// ============================================================================
// Kudzu Solver — Exact Facelet Moves + 2x2 Optimal Bi-BFS + 3x3 LBL Solver
// ============================================================================
// Face order (WCA): 0=U(+Y), 1=R(+X), 2=F(+Z), 3=D(-Y), 4=L(-X), 5=B(-Z)
// Every move is { axisIdx: 0|1|2, layer: 0..n-1, dir: -1|+1 } matching kudzu.js

const KUDZU_SOLVER_FACE_NORMALS = [
  [0, 1, 0],  // 0: U (+Y)
  [1, 0, 0],  // 1: R (+X)
  [0, 0, 1],  // 2: F (+Z)
  [0, -1, 0], // 3: D (-Y)
  [-1, 0, 0], // 4: L (-X)
  [0, 0, -1], // 5: B (-Z)
];

const KUDZU_SOLVER_OPP_COLOR = {
  W: 'Y', Y: 'W',
  R: 'O', O: 'R',
  G: 'B', B: 'G',
};

function kudzuSolverRotVec(x, y, z, axisIdx, dir) {
  // Right-hand rule +90° (dir=+1) or -90° (dir=-1) around +axisIdx
  if (axisIdx === 0) return dir > 0 ? [x, -z, y] : [x, z, -y];
  if (axisIdx === 1) return dir > 0 ? [z, y, -x] : [-z, y, x];
  return dir > 0 ? [-y, x, z] : [y, -x, z];
}

function kudzuSolverFaceletIndex(n, gx, gy, gz, nx, ny, nz) {
  const last = n - 1;
  const perFace = n * n;
  if (ny === 1 && gy === last) return 0 * perFace + gz * n + gx;
  if (nx === 1 && gx === last) return 1 * perFace + (last - gy) * n + (last - gz);
  if (nz === 1 && gz === last) return 2 * perFace + (last - gy) * n + gx;
  if (ny === -1 && gy === 0)   return 3 * perFace + (last - gz) * n + gx;
  if (nx === -1 && gx === 0)   return 4 * perFace + (last - gy) * n + gz;
  if (nz === -1 && gz === 0)   return 5 * perFace + (last - gy) * n + (last - gx);
  return -1;
}

// Cache exact facelet permutation arrays per (n, axisIdx, layer, dir)
const KUDZU_PERM_CACHE = new Map();

function kudzuGetMovePerm(n, axisIdx, layer, dir) {
  const key = `${n}:${axisIdx}:${layer}:${dir}`;
  let perm = KUDZU_PERM_CACHE.get(key);
  if (perm) return perm;

  const total = 6 * n * n;
  perm = new Int16Array(total);
  for (let i = 0; i < total; i++) perm[i] = i;

  const last = n - 1;
  const half = last * 0.5;

  for (let gx = 0; gx < n; gx++) {
    for (let gy = 0; gy < n; gy++) {
      for (let gz = 0; gz < n; gz++) {
        const gAxis = axisIdx === 0 ? gx : axisIdx === 1 ? gy : gz;
        if (gAxis !== layer) continue;

        const [rx, ry, rz] = kudzuSolverRotVec(gx - half, gy - half, gz - half, axisIdx, dir);
        const ngx = Math.round(rx + half);
        const ngy = Math.round(ry + half);
        const ngz = Math.round(rz + half);

        for (let f = 0; f < 6; f++) {
          const [nx, ny, nz] = KUDZU_SOLVER_FACE_NORMALS[f];
          const srcIdx = kudzuSolverFaceletIndex(n, gx, gy, gz, nx, ny, nz);
          if (srcIdx < 0) continue;
          const [nnx, nny, nnz] = kudzuSolverRotVec(nx, ny, nz, axisIdx, dir);
          const dstIdx = kudzuSolverFaceletIndex(n, ngx, ngy, ngz, nnx, nny, nnz);
          if (dstIdx >= 0) perm[dstIdx] = srcIdx;
        }
      }
    }
  }

  KUDZU_PERM_CACHE.set(key, perm);
  return perm;
}

export function kudzuApplyMoveStr(n, state, move) {
  const perm = kudzuGetMovePerm(n, move.axisIdx, move.layer, move.dir);
  const out = new Array(state.length);
  for (let i = 0; i < perm.length; i++) out[i] = state[perm[i]];
  return out.join('');
}

export function kudzuIsSolved(n, state) {
  const perFace = n * n;
  for (let f = 0; f < 6; f++) {
    const base = f * perFace;
    const ch = state[base];
    for (let i = 1; i < perFace; i++) {
      if (state[base + i] !== ch) return false;
    }
  }
  return true;
}

// Simplify a move sequence by canceling/merging consecutive moves on the same (axisIdx, layer)
function kudzuSimplifyMoves(moves) {
  const out = [];
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    out.push({ axisIdx: m.axisIdx, layer: m.layer, dir: m.dir });
    while (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      if (a.axisIdx !== b.axisIdx || a.layer !== b.layer) break;
      if (a.dir + b.dir === 0) {
        // Opposite quarter turns cancel
        out.pop();
        out.pop();
      } else if (out.length >= 3) {
        const c = out[out.length - 3];
        if (c.axisIdx === a.axisIdx && c.layer === a.layer && c.dir === a.dir && a.dir === b.dir) {
          // Three identical quarter turns = 1 reverse quarter turn
          out.pop();
          out.pop();
          out.pop();
          out.push({ axisIdx: a.axisIdx, layer: a.layer, dir: -a.dir });
        } else {
          break;
        }
      } else {
        break;
      }
    }
  }
  return out;
}

// ----------------------------------------------------------------------------
// 2x2 Optimal Quarter-Turn Solver (Bidirectional BFS on {U, U', R, R', F, F'})
// ----------------------------------------------------------------------------
function kudzuSolve2x2(startState) {
  if (kudzuIsSolved(2, startState)) return [];

  // Reference corner DBL (gx=0, gy=0, gz=0) stays fixed under {U, R, F} moves.
  // Its D, L, B stickers uniquely determine the target solved state!
  // Face indices for 2x2: perFace = 4
  // D (face 3): row = 1 - gz, col = gx -> (0,0,0) is row 1, col 0 -> idx 3*4 + 2 = 14
  // L (face 4): row = 1 - gy, col = gz -> (0,0,0) is row 1, col 0 -> idx 4*4 + 2 = 18
  // B (face 5): row = 1 - gy, col = 1 - gx -> (0,0,0) is row 1, col 1 -> idx 5*4 + 3 = 23
  const cD = startState[14];
  const cL = startState[18];
  const cB = startState[23];
  const cU = KUDZU_SOLVER_OPP_COLOR[cD];
  const cR = KUDZU_SOLVER_OPP_COLOR[cL];
  const cF = KUDZU_SOLVER_OPP_COLOR[cB];
  if (!cU || !cR || !cF) return null;

  const targetState =
    cU.repeat(4) + cR.repeat(4) + cF.repeat(4) + cD.repeat(4) + cL.repeat(4) + cB.repeat(4);
  if (startState === targetState) return [];

  const moves = [
    { axisIdx: 1, layer: 1, dir: -1 }, // 0: U
    { axisIdx: 1, layer: 1, dir:  1 }, // 1: U'
    { axisIdx: 0, layer: 1, dir: -1 }, // 2: R
    { axisIdx: 0, layer: 1, dir:  1 }, // 3: R'
    { axisIdx: 2, layer: 1, dir: -1 }, // 4: F
    { axisIdx: 2, layer: 1, dir:  1 }, // 5: F'
  ];
  const perms = moves.map((m) => kudzuGetMovePerm(2, m.axisIdx, m.layer, m.dir));
  const invIdx = [1, 0, 3, 2, 5, 4];

  const applyPerm = (s, perm) => {
    let r = '';
    for (let i = 0; i < 24; i++) r += s[perm[i]];
    return r;
  };

  // Maps: state -> { prevState, moveIdx }
  const visA = new Map([[startState, { prev: null, m: -1 }]]);
  const visB = new Map([[targetState, { prev: null, m: -1 }]]);
  let frontA = [startState];
  let frontB = [targetState];

  const reconstruct = (meetState) => {
    const pathA = [];
    let cur = meetState;
    while (true) {
      const rec = visA.get(cur);
      if (!rec || rec.m < 0) break;
      pathA.push(moves[rec.m]);
      cur = rec.prev;
    }
    pathA.reverse();

    const pathB = [];
    cur = meetState;
    while (true) {
      const rec = visB.get(cur);
      if (!rec || rec.m < 0) break;
      pathB.push(moves[invIdx[rec.m]]);
      cur = rec.prev;
    }
    return kudzuSimplifyMoves(pathA.concat(pathB));
  };

  for (let depth = 0; depth < 14; depth++) {
    // Expand the smaller frontier
    if (frontA.length <= frontB.length) {
      const nextFront = [];
      for (let i = 0; i < frontA.length; i++) {
        const s = frontA[i];
        const prevM = visA.get(s).m;
        for (let m = 0; m < 6; m++) {
          if (prevM >= 0 && m === invIdx[prevM]) continue;
          const ns = applyPerm(s, perms[m]);
          if (visA.has(ns)) continue;
          visA.set(ns, { prev: s, m });
          if (visB.has(ns)) return reconstruct(ns);
          nextFront.push(ns);
        }
      }
      frontA = nextFront;
    } else {
      const nextFront = [];
      for (let i = 0; i < frontB.length; i++) {
        const s = frontB[i];
        const prevM = visB.get(s).m;
        for (let m = 0; m < 6; m++) {
          if (prevM >= 0 && m === invIdx[prevM]) continue;
          const ns = applyPerm(s, perms[m]);
          if (visB.has(ns)) continue;
          visB.set(ns, { prev: s, m });
          if (visA.has(ns)) return reconstruct(ns);
          nextFront.push(ns);
        }
      }
      frontB = nextFront;
    }
    if (frontA.length === 0 || frontB.length === 0) break;
  }
  return null;
}

// ----------------------------------------------------------------------------
// 3x3 Fast Layer-by-Layer Solver (handles any center orientation, <1ms)
// ----------------------------------------------------------------------------
// Standard 3x3 outer face move definitions
const KUDZU_3X3_MOVES = {
  U:  { axisIdx: 1, layer: 2, dir: -1 },
  Up: { axisIdx: 1, layer: 2, dir:  1 },
  D:  { axisIdx: 1, layer: 0, dir:  1 },
  Dp: { axisIdx: 1, layer: 0, dir: -1 },
  R:  { axisIdx: 0, layer: 2, dir: -1 },
  Rp: { axisIdx: 0, layer: 2, dir:  1 },
  L:  { axisIdx: 0, layer: 0, dir:  1 },
  Lp: { axisIdx: 0, layer: 0, dir: -1 },
  F:  { axisIdx: 2, layer: 2, dir: -1 },
  Fp: { axisIdx: 2, layer: 2, dir:  1 },
  B:  { axisIdx: 2, layer: 0, dir:  1 },
  Bp: { axisIdx: 2, layer: 0, dir: -1 },
};

// Rotate a face move name around Y by rot (0=F is front, 1=R is front, 2=B is front, 3=L is front)
const KUDZU_Y_RING = ['F', 'R', 'B', 'L'];
function kudzuRotMoveY(name, rot) {
  const base = name[0];
  const prime = name.length > 1 ? 'p' : '';
  const idx = KUDZU_Y_RING.indexOf(base);
  if (idx < 0) return name;
  return KUDZU_Y_RING[(idx + rot) % 4] + prime;
}

// 3x3 facelet indices:
// U: 0..8   (4=center, 7=UF, 5=UR, 1=UB, 3=UL, 8=UFR, 2=URB, 0=UBL, 6=ULF)
// R: 9..17  (13=center, 10=RU, 12=RF, 14=RB, 16=RD, 9=RUF, 11=RBU, 15=RDF, 17=RBD)
// F: 18..26 (22=center, 19=FU, 21=FL, 23=FR, 25=FD, 18=FUL, 20=FUR, 24=FDL, 26=FDR)
// D: 27..35 (31=center, 28=DF, 32=DR, 34=DB, 30=DL, 29=DFR, 35=DBR, 33=DBL, 27=DFL)
// L: 36..44 (40=center, 37=LU, 39=LB, 41=LF, 43=LD, 36=LUB, 38=LUF, 42=LBD, 44=LFD)
// B: 45..53 (49=center, 46=BU, 48=BR, 50=BL, 52=BD, 45=BUR, 47=BUL, 51=BDR, 53=BDL)

// Edge definitions: [primaryIdx, secondaryIdx]
const KUDZU_3X3_EDGES = [
  // D-layer edges (0..3: DF, DR, DB, DL)
  [28, 25], [32, 16], [34, 52], [30, 43],
  // Middle-layer edges (4..7: FR, RB, BL, LF)
  [23, 12], [14, 48], [50, 39], [41, 21],
  // U-layer edges (8..11: UF, UR, UB, UL)
  [7, 19], [5, 10], [1, 46], [3, 37],
];

// Corner definitions: [UD_idx, right_or_cw_idx, left_or_ccw_idx]
// D-corners (0..3: DFR, DBR, DBL, DFL): [D, sideA, sideB] where sideA is front-ish, sideB is right-ish
const KUDZU_3X3_DCORNERS = [
  [29, 26, 15], // 0: DFR (D, F, R)
  [35, 17, 51], // 1: DBR (D, R, B)
  [33, 53, 42], // 2: DBL (D, B, L)
  [27, 44, 24], // 3: DFL (D, L, F)
];
// U-corners (0..3: UFR, URB, UBL, ULF): [U, sideA, sideB]
const KUDZU_3X3_UCORNERS = [
  [8, 20, 9],   // 0: UFR (U, F, R)
  [2, 11, 45],  // 1: URB (U, R, B)
  [0, 47, 36],  // 2: UBL (U, B, L)
  [6, 38, 18],  // 3: ULF (U, L, F)
];

function kudzuSolve3x3Fixed(startState) {
  if (kudzuIsSolved(3, startState)) return [];

  // Fast exact check for 1-2 outer quarter turns (keeps centers fixed, <0.1ms)
  const outerList = Object.values(KUDZU_3X3_MOVES);
  for (let i = 0; i < outerList.length; i++) {
    const s1 = kudzuApplyMoveStr(3, startState, outerList[i]);
    if (kudzuIsSolved(3, s1)) return [outerList[i]];
  }
  for (let i = 0; i < outerList.length; i++) {
    const m1 = outerList[i];
    const s1 = kudzuApplyMoveStr(3, startState, m1);
    for (let j = 0; j < outerList.length; j++) {
      const m2 = outerList[j];
      if (m1.axisIdx === m2.axisIdx && m1.layer === m2.layer && m1.dir + m2.dir === 0) continue;
      if (kudzuIsSolved(3, kudzuApplyMoveStr(3, s1, m2))) return [m1, m2];
    }
  }

  let state = startState;
  const outMoves = [];

  const doOne = (name) => {
    const m = KUDZU_3X3_MOVES[name];
    state = kudzuApplyMoveStr(3, state, m);
    outMoves.push(m);
  };

  // Run a space-separated sequence (supports ', 2) rotated around Y by rot (0..3)
  const run = (seq, rot = 0) => {
    const tokens = seq.trim().split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok) continue;
      const face = tok[0];
      const mod = tok.slice(1);
      if (mod === '2') {
        const mName = kudzuRotMoveY(face, rot);
        doOne(mName);
        doOne(mName);
      } else if (mod === "'") {
        doOne(kudzuRotMoveY(face + 'p', rot));
      } else {
        doOne(kudzuRotMoveY(face, rot));
      }
    }
  };

  // Read the 6 fixed center stickers
  const cU = state[4];
  const cR = state[13];
  const cF = state[22];
  const cD = state[31];
  const cL = state[40];
  const cB = state[49];
  const sideColors = [cF, cR, cB, cL]; // rot = 0, 1, 2, 3

  const findEdge = (colA, colB) => {
    for (let i = 0; i < KUDZU_3X3_EDGES.length; i++) {
      const [p, q] = KUDZU_3X3_EDGES[i];
      if (state[p] === colA && state[q] === colB) return { slot: i, flipped: false };
      if (state[p] === colB && state[q] === colA) return { slot: i, flipped: true };
    }
    return null;
  };

  const findCorner = (c1, c2, c3) => {
    const match = (a, b, c) =>
      (a === c1 || a === c2 || a === c3) &&
      (b === c1 || b === c2 || b === c3) &&
      (c === c1 || c === c2 || c === c3) &&
      a !== b && b !== c && a !== c;
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = KUDZU_3X3_DCORNERS[i];
      if (match(state[p], state[q], state[r])) return { layer: 'D', slot: i, colors: [state[p], state[q], state[r]] };
    }
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = KUDZU_3X3_UCORNERS[i];
      if (match(state[p], state[q], state[r])) return { layer: 'U', slot: i, colors: [state[p], state[q], state[r]] };
    }
    return null;
  };

  // --- STEP 1: D-Cross (4 bottom edges DF, DR, DB, DL) ---
  for (let rot = 0; rot < 4; rot++) {
    const sCol = sideColors[rot];
    let e = findEdge(cD, sCol);
    if (!e) return null;
    if (e.slot === rot && !e.flipped) continue;

    if (e.slot < 4) {
      run('F2', e.slot);
    } else if (e.slot < 8) {
      const mRot = e.slot - 4;
      run("R U R'", mRot);
    }

    e = findEdge(cD, sCol);
    const uSlot = e.slot - 8;
    const uTurns = (uSlot - rot + 4) % 4;
    for (let t = 0; t < uTurns; t++) run('U', 0);

    e = findEdge(cD, sCol);
    if (!e.flipped) {
      run('F2', rot);
    } else {
      run("U' R' F R", rot);
    }
  }

  // --- STEP 2: D-Corners (4 bottom corners DFR, DBR, DBL, DFL) ---
  for (let rot = 0; rot < 4; rot++) {
    const sA = sideColors[rot];
    const sB = sideColors[(rot + 1) % 4];
    let c = findCorner(cD, sA, sB);
    if (!c) return null;
    if (c.layer === 'D' && c.slot === rot && c.colors[0] === cD) continue;

    if (c.layer === 'D') {
      run("R U R' U'", c.slot);
    }

    c = findCorner(cD, sA, sB);
    const uTurns = (c.slot - rot + 4) % 4;
    for (let t = 0; t < uTurns; t++) run('U', 0);

    for (let k = 0; k < 6; k++) {
      c = findCorner(cD, sA, sB);
      if (c.layer === 'D' && c.slot === rot && c.colors[0] === cD) break;
      run("R U R' U'", rot);
    }
  }

  // --- STEP 3: Middle-Layer Edges (FR, RB, BL, LF) ---
  for (let rot = 0; rot < 4; rot++) {
    const sA = sideColors[rot];
    const sB = sideColors[(rot + 1) % 4];
    let e = findEdge(sA, sB);
    if (!e) return null;
    if (e.slot === 4 + rot && !e.flipped) continue;

    if (e.slot >= 4 && e.slot < 8) {
      run("U R U' R' U' F' U F", e.slot - 4);
    }

    e = findEdge(sA, sB);
    if (e.slot < 8) return null;
    const uSlot = e.slot - 8;

    if (!e.flipped) {
      const targetU = (rot + 1) % 4;
      const uTurns = (uSlot - targetU + 4) % 4;
      for (let t = 0; t < uTurns; t++) run('U', 0);
      run("U' L' U L U F U' F'", targetU);
    } else {
      const uTurns = (uSlot - rot + 4) % 4;
      for (let t = 0; t < uTurns; t++) run('U', 0);
      run("U R U' R' U' F' U F", rot);
    }
  }

  // --- STEP 4: U-Cross (Orient the 4 U-edges) ---
  for (let tries = 0; tries < 6; tries++) {
    const uGood = [
      state[7] === cU,
      state[5] === cU,
      state[1] === cU,
      state[3] === cU,
    ];
    const goodCount = uGood.filter(Boolean).length;
    if (goodCount === 4) break;
    if (goodCount === 0) {
      run("F R U R' U' F'", 0);
    } else if (uGood[1] && uGood[3]) {
      run("F R U R' U' F'", 0);
    } else if (uGood[0] && uGood[2]) {
      run("F R U R' U' F'", 1);
    } else {
      let lRot = 0;
      for (let r = 0; r < 4; r++) {
        if (uGood[(r + 2) % 4] && uGood[(r + 3) % 4]) {
          lRot = r;
          break;
        }
      }
      run("F R U R' U' F'", lRot);
    }
  }

  // --- STEP 5: Permute U-Edges (match side colors UF, UR, UB, UL) ---
  const uEdgeSideIdx = [19, 10, 46, 37];
  for (let tries = 0; tries < 8; tries++) {
    let bestU = 0;
    let bestMatches = -1;
    for (let u = 0; u < 4; u++) {
      let m = 0;
      for (let i = 0; i < 4; i++) {
        if (state[uEdgeSideIdx[(i + u) % 4]] === sideColors[i]) m++;
      }
      if (m > bestMatches) {
        bestMatches = m;
        bestU = u;
      }
    }
    for (let t = 0; t < bestU; t++) run('U', 0);
    if (bestMatches === 4) break;

    const matched = [0, 1, 2, 3].map((i) => state[uEdgeSideIdx[i]] === sideColors[i]);
    let suneRot = 0;
    for (let r = 0; r < 4; r++) {
      if (matched[(r + 1) % 4] && matched[(r + 2) % 4]) {
        suneRot = r;
        break;
      }
    }
    run("R U R' U R U2 R' U", suneRot);
  }

  // --- STEP 6: Permute U-Corners (position all 4 U-corners in right slots) ---
  const cornerMatchesSlot = (slot) => {
    const [p, q, r] = KUDZU_3X3_UCORNERS[slot];
    const s = [state[p], state[q], state[r]];
    const tA = sideColors[slot];
    const tB = sideColors[(slot + 1) % 4];
    return s.includes(cU) && s.includes(tA) && s.includes(tB);
  };

  for (let tries = 0; tries < 6; tries++) {
    const ok = [0, 1, 2, 3].map(cornerMatchesSlot);
    const okCount = ok.filter(Boolean).length;
    if (okCount === 4) break;
    let nRot = 0;
    for (let r = 0; r < 4; r++) {
      if (ok[r]) {
        nRot = r;
        break;
      }
    }
    run("U R U' L' U R' U' L", nRot);
  }

  // --- STEP 7: Orient U-Corners (twist each misoriented corner at UFR via R' D' R D) ---
  for (let i = 0; i < 4; i++) {
    let guard = 0;
    while (state[8] !== cU && guard < 6) {
      run("R' D' R D", 0);
      guard++;
    }
    run('U', 0);
  }

  for (let t = 0; t < 4; t++) {
    if (kudzuIsSolved(3, state)) break;
    run('U', 0);
  }

  if (!kudzuIsSolved(3, state)) return null;
  return kudzuSimplifyMoves(outMoves);
}

// Precompute shortest middle-slice (M/E/S) prefixes reaching all 23 non-identity center orientations
let KUDZU_3X3_MID_PREFIXES = null;
function kudzuGetMidPrefixes() {
  if (KUDZU_3X3_MID_PREFIXES) return KUDZU_3X3_MID_PREFIXES;
  const midMoves = [
    { axisIdx: 0, layer: 1, dir: -1 },
    { axisIdx: 0, layer: 1, dir:  1 },
    { axisIdx: 1, layer: 1, dir: -1 },
    { axisIdx: 1, layer: 1, dir:  1 },
    { axisIdx: 2, layer: 1, dir: -1 },
    { axisIdx: 2, layer: 1, dir:  1 },
  ];
  const centerIdx = [4, 13, 22, 31, 40, 49];
  const keyOf = (s) => centerIdx.map((i) => s[i]).join('');
  const base = ['W', 'R', 'G', 'Y', 'O', 'B'].map((c) => c.repeat(9)).join('');
  const seen = new Set([keyOf(base)]);
  const queue = [{ state: base, moves: [] }];
  const prefixes = [];

  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    if (cur.moves.length >= 3) continue;
    for (let i = 0; i < midMoves.length; i++) {
      const m = midMoves[i];
      const ns = kudzuApplyMoveStr(3, cur.state, m);
      const k = keyOf(ns);
      if (seen.has(k)) continue;
      seen.add(k);
      const nm = cur.moves.concat([m]);
      prefixes.push(nm);
      queue.push({ state: ns, moves: nm });
    }
  }
  KUDZU_3X3_MID_PREFIXES = prefixes;
  return prefixes;
}

// Exhaustive <=6 quarter-turn Bidirectional BFS across all 18 3x3 moves (outer + M/E/S)
// Canonicalizes colors by order of first appearance so a single depth-3 solved table matches all 24 orientations!
const KUDZU_3X3_ALL18 = [
  { axisIdx: 0, layer: 0, dir: -1 }, { axisIdx: 0, layer: 0, dir: 1 },
  { axisIdx: 0, layer: 1, dir: -1 }, { axisIdx: 0, layer: 1, dir: 1 },
  { axisIdx: 0, layer: 2, dir: -1 }, { axisIdx: 0, layer: 2, dir: 1 },
  { axisIdx: 1, layer: 0, dir: -1 }, { axisIdx: 1, layer: 0, dir: 1 },
  { axisIdx: 1, layer: 1, dir: -1 }, { axisIdx: 1, layer: 1, dir: 1 },
  { axisIdx: 1, layer: 2, dir: -1 }, { axisIdx: 1, layer: 2, dir: 1 },
  { axisIdx: 2, layer: 0, dir: -1 }, { axisIdx: 2, layer: 0, dir: 1 },
  { axisIdx: 2, layer: 1, dir: -1 }, { axisIdx: 2, layer: 1, dir: 1 },
  { axisIdx: 2, layer: 2, dir: -1 }, { axisIdx: 2, layer: 2, dir: 1 },
];
const KUDZU_3X3_ALL18_INV = [1, 0, 3, 2, 5, 4, 7, 6, 9, 8, 11, 10, 13, 12, 15, 14, 17, 16];
const KUDZU_CANON_MAP = new Int8Array(128);
const KUDZU_CANON_CHARS = ['0', '1', '2', '3', '4', '5'];

function kudzuCanon3x3(s) {
  KUDZU_CANON_MAP[87] = -1; // W
  KUDZU_CANON_MAP[82] = -1; // R
  KUDZU_CANON_MAP[71] = -1; // G
  KUDZU_CANON_MAP[89] = -1; // Y
  KUDZU_CANON_MAP[79] = -1; // O
  KUDZU_CANON_MAP[66] = -1; // B
  let next = 0;
  let out = '';
  for (let i = 0; i < 54; i++) {
    const code = s.charCodeAt(i);
    let id = KUDZU_CANON_MAP[code];
    if (id < 0) {
      id = next++;
      KUDZU_CANON_MAP[code] = id;
    }
    out += KUDZU_CANON_CHARS[id];
  }
  return out;
}

let KUDZU_3X3_PERMS18 = null;
let KUDZU_3X3_SHORT_BACK = null; // Map<canonState, { prevKey, m, depth }> up to depth 3 from solved

function kudzuGetShort3x3Tables() {
  if (KUDZU_3X3_SHORT_BACK) return KUDZU_3X3_SHORT_BACK;
  KUDZU_3X3_PERMS18 = KUDZU_3X3_ALL18.map((m) => kudzuGetMovePerm(3, m.axisIdx, m.layer, m.dir));
  const perms = KUDZU_3X3_PERMS18;

  const applyP = (s, p) => {
    let r = '';
    for (let i = 0; i < 54; i++) r += s[p[i]];
    return r;
  };

  const base = 'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB';
  const baseKey = kudzuCanon3x3(base);
  const back = new Map([[baseKey, { prev: null, m: -1, depth: 0 }]]);
  let frontier = [{ state: base, key: baseKey, prevM: -1 }];

  for (let d = 1; d <= 3; d++) {
    const nextFront = [];
    for (let i = 0; i < frontier.length; i++) {
      const node = frontier[i];
      const pm = node.prevM;
      const pmObj = pm >= 0 ? KUDZU_3X3_ALL18[pm] : null;
      for (let m = 0; m < 18; m++) {
        if (pm >= 0) {
          if (m === KUDZU_3X3_ALL18_INV[pm]) continue;
          const mObj = KUDZU_3X3_ALL18[m];
          // Commuting parallel slices: enforce non-decreasing layer order to prune duplicates
          if (mObj.axisIdx === pmObj.axisIdx && mObj.layer < pmObj.layer) continue;
        }
        const ns = applyP(node.state, perms[m]);
        const nk = kudzuCanon3x3(ns);
        if (back.has(nk)) continue;
        back.set(nk, { prev: node.key, m, depth: d });
        if (d < 3) nextFront.push({ state: ns, key: nk, prevM: m });
      }
    }
    frontier = nextFront;
  }

  KUDZU_3X3_SHORT_BACK = back;
  return back;
}

function kudzuSolve3x3Short6(startState) {
  const back = kudzuGetShort3x3Tables();
  const perms = KUDZU_3X3_PERMS18;
  const startKey = kudzuCanon3x3(startState);

  const reconstruct = (visA, meetKey) => {
    const pathA = [];
    let cur = meetKey;
    while (true) {
      const rec = visA.get(cur);
      if (!rec || rec.m < 0) break;
      pathA.push(KUDZU_3X3_ALL18[rec.m]);
      cur = rec.prev;
    }
    pathA.reverse();

    const pathB = [];
    cur = meetKey;
    while (true) {
      const rec = back.get(cur);
      if (!rec || rec.m < 0) break;
      pathB.push(KUDZU_3X3_ALL18[KUDZU_3X3_ALL18_INV[rec.m]]);
      cur = rec.prev;
    }
    return kudzuSimplifyMoves(pathA.concat(pathB));
  };

  // Depth 0..3 direct hit in cached solved table
  const visA = new Map([[startKey, { prev: null, m: -1 }]]);
  if (back.has(startKey)) return reconstruct(visA, startKey);

  const applyP = (s, p) => {
    let r = '';
    for (let i = 0; i < 54; i++) r += s[p[i]];
    return r;
  };

  // Expand 1..3 plies from startState (covers all 1..6 quarter-turn solutions)
  let frontier = [{ state: startState, key: startKey, prevM: -1 }];
  let bestSol = null;

  for (let d = 1; d <= 3; d++) {
    const nextFront = [];
    for (let i = 0; i < frontier.length; i++) {
      const node = frontier[i];
      const pm = node.prevM;
      const pmObj = pm >= 0 ? KUDZU_3X3_ALL18[pm] : null;
      for (let m = 0; m < 18; m++) {
        if (pm >= 0) {
          if (m === KUDZU_3X3_ALL18_INV[pm]) continue;
          const mObj = KUDZU_3X3_ALL18[m];
          if (mObj.axisIdx === pmObj.axisIdx && mObj.layer < pmObj.layer) continue;
        }
        const ns = applyP(node.state, perms[m]);
        const nk = kudzuCanon3x3(ns);
        if (visA.has(nk)) continue;
        visA.set(nk, { prev: node.key, m });
        if (back.has(nk)) {
          const sol = reconstruct(visA, nk);
          if (!bestSol || sol.length < bestSol.length) bestSol = sol;
        }
        if (d < 3 && !bestSol) nextFront.push({ state: ns, key: nk, prevM: m });
      }
    }
    if (bestSol) return bestSol;
    frontier = nextFront;
  }

  return null;
}

// Whole-cube rotation conjugation so LBL can solve any target face (0..5) as its first outer slab
// Maps each face f (0=U, 1=R, 2=F, 3=D, 4=L, 5=B) onto D (-Y) via elementary 90° cube rotations
const KUDZU_FACE_TO_D_STEPS = [
  [{ axisIdx: 0, dir: 1 }, { axisIdx: 0, dir: 1 }], // 0: U(+Y) -> D(-Y) via X+180°
  [{ axisIdx: 2, dir: -1 }],                        // 1: R(+X) -> D(-Y) via Z-90°
  [{ axisIdx: 0, dir: 1 }],                         // 2: F(+Z) -> D(-Y) via X+90°
  [],                                               // 3: D(-Y) -> D(-Y) identity
  [{ axisIdx: 2, dir: 1 }],                         // 4: L(-X) -> D(-Y) via Z+90°
  [{ axisIdx: 0, dir: -1 }],                        // 5: B(-Z) -> D(-Y) via X-90°
];

const KUDZU_FACE_CONJ_CACHE = new Array(6).fill(null);

function kudzuGetFaceConjugation(faceIdx) {
  const f = faceIdx >= 0 && faceIdx < 6 ? faceIdx : 3;
  if (KUDZU_FACE_CONJ_CACHE[f]) return KUDZU_FACE_CONJ_CACHE[f];
  const steps = KUDZU_FACE_TO_D_STEPS[f];

  const rotFwd = (x, y, z) => {
    let rx = x, ry = y, rz = z;
    for (let i = 0; i < steps.length; i++) {
      [rx, ry, rz] = kudzuSolverRotVec(rx, ry, rz, steps[i].axisIdx, steps[i].dir);
    }
    return [rx, ry, rz];
  };
  const rotInv = (x, y, z) => {
    let rx = x, ry = y, rz = z;
    for (let i = steps.length - 1; i >= 0; i--) {
      [rx, ry, rz] = kudzuSolverRotVec(rx, ry, rz, steps[i].axisIdx, -steps[i].dir);
    }
    return [rx, ry, rz];
  };

  // Build exact 54-sticker permutation for rotating the whole 3x3 cube forward
  const perm = new Int16Array(54);
  for (let gx = 0; gx < 3; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      for (let gz = 0; gz < 3; gz++) {
        const [rx, ry, rz] = rotFwd(gx - 1, gy - 1, gz - 1);
        const ngx = rx + 1, ngy = ry + 1, ngz = rz + 1;
        for (let fi = 0; fi < 6; fi++) {
          const [nx, ny, nz] = KUDZU_SOLVER_FACE_NORMALS[fi];
          const src = kudzuSolverFaceletIndex(3, gx, gy, gz, nx, ny, nz);
          if (src < 0) continue;
          const [nnx, nny, nnz] = rotFwd(nx, ny, nz);
          const dst = kudzuSolverFaceletIndex(3, ngx, ngy, ngz, nnx, nny, nnz);
          if (dst >= 0) perm[dst] = src;
        }
      }
    }
  }

  // Map a move from the conjugated frame back to the original cube frame via rotInv
  const unmapMove = (m) => {
    const ax = m.axisIdx === 0 ? 1 : 0;
    const ay = m.axisIdx === 1 ? 1 : 0;
    const az = m.axisIdx === 2 ? 1 : 0;
    const [vx, vy, vz] = rotInv(ax, ay, az);
    const origAxisIdx = vx !== 0 ? 0 : vy !== 0 ? 1 : 2;
    const axisSign = vx !== 0 ? vx : vy !== 0 ? vy : vz;
    return {
      axisIdx: origAxisIdx,
      layer: axisSign > 0 ? m.layer : 2 - m.layer,
      dir: m.dir * axisSign,
    };
  };

  const applyState = (s) => {
    let r = '';
    for (let i = 0; i < 54; i++) r += s[perm[i]];
    return r;
  };

  const entry = { applyState, unmapMove };
  KUDZU_FACE_CONJ_CACHE[f] = entry;
  return entry;
}

function kudzuSolve3x3FixedOnFace(startState, firstFaceIdx) {
  if (firstFaceIdx === 3 || firstFaceIdx === undefined || firstFaceIdx === null) {
    return kudzuSolve3x3Fixed(startState);
  }
  const conj = kudzuGetFaceConjugation(firstFaceIdx);
  const rotState = conj.applyState(startState);
  const rotMoves = kudzuSolve3x3Fixed(rotState);
  if (!rotMoves) return null;
  return kudzuSimplifyMoves(rotMoves.map(conj.unmapMove));
}

function kudzuSolve3x3(startState, firstFaceIdx = 3) {
  if (kudzuIsSolved(3, startState)) return [];

  // 1. Exhaustive <=6 quarter-turn search across all 18 moves (catches 1-6 move scrambles & checkerboard)
  const shortSol = kudzuSolve3x3Short6(startState);
  if (shortSol) return shortSol;

  // 2. Deeper scrambles: solve firstFaceIdx slab first, comparing fixed centers vs. 23 alt orientations
  const fixedSol = kudzuSolve3x3FixedOnFace(startState, firstFaceIdx);
  if (!fixedSol) return null;

  const prefixes = kudzuGetMidPrefixes();
  let bestAlt = null;
  for (let i = 0; i < prefixes.length; i++) {
    const pre = prefixes[i];
    let s = startState;
    for (let k = 0; k < pre.length; k++) s = kudzuApplyMoveStr(3, s, pre[k]);
    const rest = kudzuSolve3x3FixedOnFace(s, firstFaceIdx);
    if (!rest) continue;
    const cand = kudzuSimplifyMoves(pre.concat(rest));
    if (!bestAlt || cand.length < bestAlt.length) {
      bestAlt = cand;
    }
  }

  // Pick the shorter alternate-orientation path if it is < 10 moves OR < 1/3 of the fixed-center solve
  if (
    bestAlt &&
    bestAlt.length < fixedSol.length &&
    (bestAlt.length < 10 || bestAlt.length < fixedSol.length / 3)
  ) {
    return bestAlt;
  }
  return fixedSol;
}

// Public entry point: returns array of { axisIdx, layer, dir } quarter-turns, or null if unsupported/invalid
export function kudzuSolveCube(n, state, firstFaceIdx = 3) {
  if (n === 2) return kudzuSolve2x2(state);
  if (n === 3) return kudzuSolve3x3(state, firstFaceIdx);
  return null;
}
