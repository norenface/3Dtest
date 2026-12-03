// 階層のマップを作る（突入ごとに変わる地形）。同じ種（seed）からは必ず同じマップができるので、
// オートセーブからの再開や、同じ探索中に階層を行き来したときも同じ地形になる。
//
// どの関数も次の形を返す：
//   map      … 文字列の配列（1 文字 = 4m 四方のマス）
//              # 壁 / . 床 / P 柱・木・岩（見た目は階層のテーマで変わる）/ C ライトクリスタル / K 安全地帯の床 / M 記念碑（安全地帯の中心）
//              S 到着地点 / U 上層への門 / N 下層への門 / R 次元の亀裂の候補地点 / T 石碑（ゴブリンの森）/ ^ 罠（見えない）
//              1〜4 第1層の東西南北の門 / m 魔物の群れの出現地点（種類は regions で決まる）
//   regions  … マスごとの地域の名前（2 次元配列。魔物の種類・ギミック・地名の表示に使う）
//   arrivals … 別の階層から来たときの到着地点 { 来た階層の id: [行, 列] }（第3層）
//   prevCells… 上層への門の場所 { 戻る先の階層の id: [行, 列] }（第3層）

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function makeGrid(rows, cols, ch = '#') {
  return Array.from({ length: rows }, () => Array(cols).fill(ch));
}
function toRows(g) { return g.map(r => r.join('')); }
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const walkable = ch => ch !== '#' && ch !== 'P' && ch !== 'T' && ch !== 'M';

// 歩けるマスがすべてつながっているか（つながっていない所は壁で埋める）
function keepConnected(g, from) {
  const rows = g.length, cols = g[0].length;
  const seen = makeGrid(rows, cols, false);
  const stack = [from];
  seen[from[0]][from[1]] = true;
  while (stack.length) {
    const [r, c] = stack.pop();
    for (const [dr, dc] of DIRS) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || seen[nr][nc] || !walkable(g[nr][nc])) continue;
      seen[nr][nc] = true;
      stack.push([nr, nc]);
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!seen[r][c] && walkable(g[r][c])) g[r][c] = '#';
}

// 歩けるマスをたどった距離
function distances(g, from) {
  const rows = g.length, cols = g[0].length;
  const d = makeGrid(rows, cols, -1);
  const q = [from]; d[from[0]][from[1]] = 0;
  for (let i = 0; i < q.length; i++) {
    const [r, c] = q[i];
    for (const [dr, dc] of DIRS) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || d[nr][nc] >= 0 || !walkable(g[nr][nc])) continue;
      d[nr][nc] = d[r][c] + 1;
      q.push([nr, nc]);
    }
  }
  return d;
}

// 穴掘り法の迷路（nodeOk(r, c) が true のマスを節点に、2 マスおきに掘る）。loops の割合で壁を抜いて回り道を作る
function carveMaze(g, start, nodeOk, rnd, loops = 0.08, straight = 0) {
  const seen = new Set([start.join()]);
  const stack = [start];
  g[start[0]][start[1]] = '.';
  let lastDir = null;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    let nbrs = DIRS.map(([dr, dc]) => [r + dr * 2, c + dc * 2, r + dr, c + dc, dr, dc])
      .filter(([nr, nc]) => nodeOk(nr, nc) && !seen.has(nr + ',' + nc));
    if (!nbrs.length) { stack.pop(); lastDir = null; continue; }
    // straight が小さいほど曲がりやすい（急カーブの多い洞窟）
    const same = lastDir && nbrs.find(n => n[4] === lastDir[0] && n[5] === lastDir[1]);
    const pick = same && rnd() < straight ? same : nbrs[Math.floor(rnd() * nbrs.length)];
    const [nr, nc, mr, mc, dr, dc] = pick;
    g[mr][mc] = '.'; g[nr][nc] = '.';
    seen.add(nr + ',' + nc);
    stack.push([nr, nc]);
    lastDir = [dr, dc];
  }
  // 回り道
  for (let r = 1; r < g.length - 1; r++) for (let c = 1; c < g[0].length - 1; c++) {
    if (g[r][c] !== '#') continue;
    const h = nodeOk(r, c - 1) && nodeOk(r, c + 1) && g[r][c - 1] !== '#' && g[r][c + 1] !== '#';
    const v = nodeOk(r - 1, c) && nodeOk(r + 1, c) && g[r - 1][c] !== '#' && g[r + 1][c] !== '#';
    if ((h || v) && rnd() < loops) g[r][c] = '.';
  }
}

// 床のマスのうち、条件に合うものを互いに minGap 以上離して count 個選ぶ
function scatter(g, rnd, count, minGap, ok) {
  const cells = [];
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[0].length; c++) if (g[r][c] === '.' && ok(r, c)) cells.push([r, c]);
  shuffle(cells, rnd);
  const out = [];
  for (const p of cells) {
    if (out.length >= count) break;
    if (out.every(q => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= minGap)) out.push(p);
  }
  return out;
}

// ====================================================================== 第1層：水晶の洞窟
// 十字形の洞窟。外周の 1 マス幅の回廊はすべて暗黒地帯（dark。クリスタルの光が届かない）。内側は急カーブの多い迷路。
// 中央の空洞と記念碑の周りは安全地帯（魔物が入ってこない）。東西南北の腕の先に第2層への門（1 北 / 2 東 / 3 南 / 4 西）
export function crystalCave(seed) {
  const rnd = seededRandom(seed);
  const W = 35, H = 47, CR = 24, CC = 17;
  const inMask = (r, c) => (r >= 2 && r <= 44 && c >= 9 && c <= 25) || (r >= 16 && r <= 30 && c >= 1 && c <= 33);
  const g = makeGrid(H, W);
  const ring = new Set(), inner = new Set();
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!inMask(r, c)) continue;
    const edge = [-1, 0, 1].some(dr => [-1, 0, 1].some(dc => !inMask(r + dr, c + dc)));
    (edge ? ring : inner).add(r + ',' + c);
    if (edge) g[r][c] = '.';
  }
  const isInner = (r, c) => inner.has(r + ',' + c);
  // 迷路（行が偶数・列が奇数のマスが節点）。迷路と外周（暗黒地帯）のあいだには必ず 1 マスの壁が残る
  const node = (r, c) => isInner(r, c) && r % 2 === 0 && c % 2 === 1;
  carveMaze(g, [CR, CC], node, rnd, 0.1, 0.15);
  // 暗黒地帯への入口：通路の突き当たりの壁を抜く。北・東・南・西の腕にそれぞれ 2 か所だけ
  const entrances = [];
  const armOf = (r, c) => r < 16 ? 'north' : r > 30 ? 'south' : c < 9 ? 'west' : c > 25 ? 'east' : null;
  const cands = { north: [], east: [], south: [], west: [] };
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!node(r, c)) continue;
    for (const [dr, dc] of DIRS) {
      const mr = r + dr, mc = c + dc, fr = r + dr * 2, fc = c + dc * 2;
      const arm = armOf(r, c);
      if (arm && isInner(mr, mc) && g[mr][mc] === '#' && ring.has(fr + ',' + fc)) cands[arm].push([mr, mc]);
    }
  }
  for (const list of Object.values(cands)) {
    shuffle(list, rnd);
    const chosen = [];
    for (const p of list) {
      if (chosen.length >= 2) break;
      if (chosen.every(q => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= 8)) chosen.push(p);
    }
    for (const [r, c] of chosen) { g[r][c] = '.'; entrances.push([r, c]); }
  }
  // 中央の空洞（安全地帯）と記念碑
  for (let r = CR - 2; r <= CR + 2; r++) for (let c = CC - 2; c <= CC + 2; c++) g[r][c] = 'K';
  g[CR][CC] = 'M';
  // 東西南北の門（十字の腕の先の切れ込み）
  const gates = { 1: [1, 17], 2: [CR, 34], 3: [45, 17], 4: [CR, 0] };
  for (const [k, [r, c]] of Object.entries(gates)) g[r][c] = k;
  keepConnected(g, [CR, CC - 2]);

  // 地域：北・東・南・西の腕と中心部
  const regions = makeGrid(H, W, null);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (g[r][c] === '#') continue;
    let reg = 'center';
    if (r < 16) reg = 'north'; else if (r > 30) reg = 'south'; else if (c < 9) reg = 'west'; else if (c > 25) reg = 'east';
    if (g[r][c] === 'K' || g[r][c] === 'M') reg = 'safe';
    if (ring.has(r + ',' + c) || Object.values(gates).some(([gr, gc]) => gr === r && gc === c)) reg = 'dark';   // 外周の回廊
    regions[r][c] = reg;
  }

  // ライトクリスタル（迷路の中だけ。外周＝暗黒地帯には置かない）
  const crystalCells = scatter(g, rnd, 999, 4, (r, c) => isInner(r, c));
  for (const [r, c] of crystalCells) g[r][c] = 'C';
  for (const [r, c] of [[CR - 2, CC - 2], [CR - 2, CC + 2], [CR + 2, CC - 2], [CR + 2, CC + 2]]) g[r][c] = 'C';

  // 魔物の出現地点（安全地帯と門のそばは避ける）。数と間隔は地域ごと：
  //   北（ゴブリン）は 1〜2 体ずつ多めの地点に散らばる / 東（刃狼）は群れの地点が少数 /
  //   南（グール）・西（ノーム）は単体で徘徊する地点 / 中心部は種類の違う魔物が狭い範囲に密集する
  const far = (r, c) => Math.abs(r - CR) + Math.abs(c - CC) >= 6 && Object.values(gates).every(([gr, gc]) => Math.abs(gr - r) + Math.abs(gc - c) >= 4);
  const SPAWNS = { north: [5, 5], east: [2, 8], south: [5, 5], west: [5, 5], center: [6, 3] };   // [地点の数, 地点どうしの最小距離]
  for (const [reg, [n, gap]] of Object.entries(SPAWNS)) {
    for (const [r, c] of scatter(g, rnd, n, gap, (r, c) => regions[r][c] === reg && isInner(r, c) && far(r, c))) g[r][c] = 'm';
  }
  // 暗黒地帯にも、少ないが魔物がいる（単体。門と入口のすぐそばは避ける）
  const nearEntrance = (r, c) => entrances.some(([er, ec]) => Math.abs(er - r) + Math.abs(ec - c) < 3);
  for (const [r, c] of scatter(g, rnd, 4, 12, (r, c) => regions[r][c] === 'dark' && far(r, c) && !nearEntrance(r, c))) g[r][c] = 'm';
  // 次元の亀裂の候補（迷路の奥。中心と門から離れた所に 2 か所）
  for (const [r, c] of scatter(g, rnd, 2, 10, (r, c) => isInner(r, c) && regions[r][c] !== 'safe' && Math.abs(r - CR) + Math.abs(c - CC) >= 10)) g[r][c] = 'R';
  // 外周の回廊と門の切れ込みはすべて暗黒地帯（クリスタルの光が届かない）
  const dark = makeGrid(H, W, false);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (ring.has(r + ',' + c) && g[r][c] !== '#') dark[r][c] = true;
  for (const [r, c] of Object.values(gates)) dark[r][c] = true;
  return { map: toRows(g), regions, dark, entrances, arrivals: {}, prevCells: {} };
}

// ====================================================================== 第2層の 4 つのエリア
// 共通：到着地点 S、その隣に上層（第1層）への門 U、遠くに第3層への門 N（ゴブリンの森は石碑 T）、亀裂の候補 R、魔物の群れ m

// 開けた土地の共通部品 ---------------------------------------------------------------
// なめらかな乱数の地図（0〜1）。cell マスごとに乱数を置いて補間する（木立・岩場・崖の形に使う）
function smoothField(rnd, rows, cols, cell) {
  const gr = Math.ceil(rows / cell) + 2, gc = Math.ceil(cols / cell) + 2;
  const pts = Array.from({ length: gr }, () => Array.from({ length: gc }, () => rnd()));
  const sm = t => t * t * (3 - 2 * t);
  return (r, c) => {
    const y = r / cell, x = c / cell, yi = Math.floor(y), xi = Math.floor(x), fy = sm(y - yi), fx = sm(x - xi);
    const a = pts[yi][xi], b = pts[yi][xi + 1], c2 = pts[yi + 1][xi], d = pts[yi + 1][xi + 1];
    return a + (b - a) * fx + (c2 - a) * fy + (a - b - c2 + d) * fx * fy;
  };
}
// 外周を崖（壁）で囲んだ、開けた土地
function openLand(rows, cols) {
  const g = makeGrid(rows, cols, '.');
  for (let r = 0; r < rows; r++) { g[r][0] = '#'; g[r][cols - 1] = '#'; }
  for (let c = 0; c < cols; c++) { g[0][c] = '#'; g[rows - 1][c] = '#'; }
  return g;
}
// 外周の崖をでこぼこにする（まっすぐな壁にしない）
function raggedEdge(g, rnd, depth = 3) {
  const rows = g.length, cols = g[0].length;
  const f = smoothField(rnd, rows, cols, 6);
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    const d = Math.min(r, c, rows - 1 - r, cols - 1 - c);
    if (d <= depth && f(r, c) * depth > d - 0.5) g[r][c] = '#';
  }
}

// 獣の巣窟：分岐の多い峡谷。幅の広い谷が枝分かれして入り組み、迷いやすい（ただし迷路のような細い通路ではない）
export function canyon(seed) {
  const rnd = seededRandom(seed);
  const N = 71;
  // セル・オートマトンで自然な形の谷を作る（壁が多い所は崖、少ない所は谷になる）
  let g = makeGrid(N, N);
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) g[r][c] = rnd() < 0.47 ? '#' : '.';
  for (let it = 0; it < 6; it++) {
    const ng = makeGrid(N, N);
    for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (g[r + dr][c + dc] === '#') n++;
      ng[r][c] = n >= 5 ? '#' : '.';
    }
    g = ng;
  }
  // 谷を少し広げる（1 マスの細い所をなくす）
  const widened = g.map(row => row.slice());
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
    if (g[r][c] !== '#') continue;
    const open = DIRS.filter(([dr, dc]) => g[r + dr][c + dc] !== '#').length;
    if (open >= 3 && rnd() < 0.7) widened[r][c] = '.';
  }
  g = widened;
  // いちばん広くつながった谷だけを残す
  const seen = makeGrid(N, N, -1);
  let best = -1, bestSize = 0, id = 0;
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
    if (g[r][c] === '#' || seen[r][c] >= 0) continue;
    const q = [[r, c]]; seen[r][c] = id;
    for (let i = 0; i < q.length; i++) for (const [dr, dc] of DIRS) {
      const nr = q[i][0] + dr, nc = q[i][1] + dc;
      if (g[nr][nc] !== '#' && seen[nr][nc] < 0) { seen[nr][nc] = id; q.push([nr, nc]); }
    }
    if (q.length > bestSize) { bestSize = q.length; best = id; }
    id++;
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] !== '#' && seen[r][c] !== best) g[r][c] = '#';
  // 到着地点：南西の隅にいちばん近い谷のマス
  let S = null, sd = Infinity;
  for (let r = 3; r < N - 3; r++) for (let c = 3; c < N - 3; c++) {
    if (g[r][c] === '#') continue;
    const d = (N - 1 - r) + c;
    if (d < sd) { sd = d; S = [r, c]; }
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) g[S[0] + dr][S[1] + dc] = '.';
  // 谷底の岩（通り抜けできないが、見通しはさえぎらない）
  const rock = smoothField(rnd, N, N, 5);
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (g[r][c] === '.' && rock(r, c) > 0.72 && rnd() < 0.25) g[r][c] = 'P';
  return finishArea(g, rnd, S, { nextFar: true, groups: 24, groupGap: 6, rifts: 2 });
}

// 亡者の地：ぬかるむ黒い大地と石造建築の残骸が広がる。罠はなく、ひたすら北へ進めば第3層への門がある
export function deadland(seed) {
  const rnd = seededRandom(seed);
  const Wd = 41, Ht = 95, mid = Math.floor(Wd / 2);
  const g = openLand(Ht, Wd);
  raggedEdge(g, rnd, 3);
  // 石造建築の残骸：崩れた壁の一部と柱（大きな建物の跡のように、ところどころに固まって残る）
  const ruin = smoothField(rnd, Ht, Wd, 7);
  for (let r = 4; r < Ht - 4; r++) for (let c = 4; c < Wd - 4; c++) {
    if (Math.abs(c - mid) < 2) continue;   // 北へまっすぐ進める道を残す
    const v = ruin(r, c);
    if (v > 0.7 && rnd() < 0.35) g[r][c] = 'P';
    else if (v > 0.8 && (r % 5 === 0 || c % 6 === 0) && rnd() < 0.6) g[r][c] = '#';   // 壁の跡（低い）
  }
  const S = [Ht - 4, mid];
  for (let r = 1; r <= 3; r++) for (let c = mid - 1; c <= mid + 1; c++) g[r][c] = '.';
  g[2][mid] = 'N';
  for (let r = Ht - 6; r < Ht - 2; r++) for (let c = mid - 2; c <= mid + 2; c++) g[r][c] = '.';
  return finishArea(g, rnd, S, { groups: 24, groupGap: 6, rifts: 2 });
}

// 岩の砂漠：見渡す限りの砂と岩。ところどころに岩山（崖）と、松明に照らされた石造りの残骸
export function desert(seed) {
  const rnd = seededRandom(seed);
  const N = 75;
  const g = openLand(N, N);
  raggedEdge(g, rnd, 4);
  // 岩山（大きなかたまりが少しだけ）
  for (let i = 0; i < 9; i++) {
    const r = 8 + Math.floor(rnd() * (N - 16)), c = 8 + Math.floor(rnd() * (N - 16)), rad = 2 + rnd() * 2.5;
    for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++)
      if (dr * dr + dc * dc <= rad * rad * (0.8 + rnd() * 0.4)) g[r + dr][c + dc] = '#';
  }
  // 岩と残骸（ひとつずつ置かれた障害物。周りは開けている）
  const f = smoothField(rnd, N, N, 8);
  for (let r = 2; r < N - 2; r++) for (let c = 2; c < N - 2; c++) if (g[r][c] === '.' && rnd() < 0.015 + f(r, c) * 0.035) g[r][c] = 'P';
  const S = [Math.floor(N / 2), N - 6];   // 第1層の西の門から来るので、東の端に着く
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) g[S[0] + dr][S[1] + dc] = '.';
  return finishArea(g, rnd, S, { nextFar: true, groups: 26, groupGap: 6, rifts: 2 });
}

// ゴブリンの森：星明かりで比較的明るい森。木立と開けた空き地が交互にある。無数の罠。
// 第3層への門は 8 つの石碑のどれか 1 つ（開くと残りはただの石塊になる）
export function forest(seed) {
  const rnd = seededRandom(seed);
  const N = 75;
  const g = openLand(N, N);
  raggedEdge(g, rnd, 3);
  // 木立（木の密度がなめらかに変わる。濃い所は林、薄い所は空き地）
  const dens = smoothField(rnd, N, N, 7);
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
    if (g[r][c] !== '.') continue;
    const d = dens(r, c);
    if (rnd() < (d > 0.6 ? 0.22 : d > 0.4 ? 0.07 : 0.015)) g[r][c] = 'P';
  }
  const S = [N - 5, Math.floor(N / 2)];   // 第1層の北の門から来るので、南の端に着く
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) g[S[0] + dr][S[1] + dc] = '.';
  const res = finishArea(g, rnd, S, { groups: 26, groupGap: 6, rifts: 2, noNext: true });
  const G = res.map.map(r => r.split(''));
  // 石碑 8 つ（到着地点から遠く、互いに離す）
  for (const [r, c] of scatter(G, rnd, 8, 14, (r, c) => Math.abs(r - S[0]) + Math.abs(c - S[1]) > 22 && G[r - 1][c] !== '#')) G[r][c] = 'T';
  keepConnected(G, S);
  // 罠（見えない）。到着地点の近くには置かない
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++)
    if (G[r][c] === '.' && rnd() < 0.03 && Math.abs(r - S[0]) + Math.abs(c - S[1]) > 6) G[r][c] = '^';
  // 外周部（ホブゴブリンが出る）
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
    if (res.regions[r][c] && Math.min(r, c, N - 1 - r, N - 1 - c) <= 8) res.regions[r][c] = 'outer';
  res.map = toRows(G);
  return res;
}

// 第2層のエリアの仕上げ：つながり・到着地点・上層への門・下層への門・亀裂・群れ
function finishArea(g, rnd, S, opt) {
  const rows = g.length, cols = g[0].length;
  g[S[0]][S[1]] = 'S';
  // 上層への門は到着地点の隣
  for (const [dr, dc] of DIRS) { const r = S[0] + dr, c = S[1] + dc; if (g[r]?.[c] === '.') { g[r][c] = 'U'; break; } }
  keepConnected(g, S);
  const d = distances(g, S);
  if (opt.nextFar && !opt.noNext) {
    // いちばん遠い所に下層への門
    let best = null, bd = -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (g[r][c] === '.' && d[r][c] > bd) { bd = d[r][c]; best = [r, c]; }
    g[best[0]][best[1]] = 'N';
  }
  const regions = makeGrid(rows, cols, null);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (g[r][c] !== '#') regions[r][c] = 'main';
  // 亀裂の候補（到着地点から離れた所）
  for (const [r, c] of scatter(g, rnd, opt.rifts ?? 0, 10, (r, c) => d[r][c] > 20)) g[r][c] = 'R';
  // 魔物の群れ
  const prefer = opt.clear ? opt.clear.filter(([r, c]) => d[r][c] > 10) : [];
  const groups = [...prefer.slice(0, opt.groups)];
  for (const p of scatter(g, rnd, opt.groups, opt.groupGap ?? 7, (r, c) => d[r][c] > 12)) {
    if (groups.length >= opt.groups) break;
    if (groups.every(q => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= 5)) groups.push(p);
  }
  for (const [r, c] of groups) if (g[r][c] === '.') g[r][c] = 'm';
  return { map: toRows(g), regions, arrivals: {}, prevCells: {} };
}

// ====================================================================== 第3層：巡礼者の道
// 10 以上のフィールドからなる広い 1 つの階層。中心の尖塔（第4層への門）を魔女の森が囲み、その外側にフィールドが並ぶ。
// 第2層のどのエリアから来ても合流し、到着地点だけが来たエリアの方角で変わる（東 21・南 22・西 23・北 24）
export const PILGRIM_FIELDS = {
  witch: '魔女の森', hill: '鋼岩の丘', orc: 'オークの群落地', swamp: '緑尾の湿地', statue: '石像の遺跡',
  road_w: '巡礼者の街道', plain_nw: '霧の平原', battle_ne: '古戦場', valley_se: '枯れ谷', grass_sw: '風の草原', gate_n: '北の巡礼門',
};
export function pilgrimRoad(seed) {
  const rnd = seededRandom(seed);
  const N = 81, C = 40;
  const g = makeGrid(N, N, '.');
  for (let i = 0; i < N; i++) { g[0][i] = g[N - 1][i] = g[i][0] = g[i][N - 1] = '#'; }
  const regions = makeGrid(N, N, null);
  // フィールドの割り当て：中心から 13 マス以内は魔女の森。その外は方角で分ける
  const sector = (r, c) => {
    const dr = r - C, dc = c - C;
    if (Math.hypot(dr, dc) <= 13) return 'witch';
    const a = (Math.atan2(dr, dc) * 180 / Math.PI + 360) % 360;   // 0 = 東、90 = 南、180 = 西、270 = 北
    if (a < 22.5 || a >= 337.5) return 'orc';
    if (a < 67.5) return 'valley_se';
    if (a < 112.5) return 'swamp';
    if (a < 157.5) return 'statue';
    if (a < 202.5) return 'road_w';
    if (a < 247.5) return 'plain_nw';
    if (a < 292.5) return Math.hypot(dr, dc) > 30 ? 'gate_n' : 'hill';
    return 'battle_ne';
  };
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) regions[r][c] = sector(r, c);
  // 南西の端は風の草原（湿地と石像の遺跡のあいだ）
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (r > 58 && c < 22) regions[r][c] = 'grass_sw';
  // 地形：フィールドごとに木・岩・残骸を置く
  const density = { witch: 0.16, hill: 0.03, orc: 0.025, swamp: 0.05, statue: 0.05, road_w: 0.015, plain_nw: 0.02, battle_ne: 0.035, valley_se: 0.035, grass_sw: 0.015, gate_n: 0.025 };
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
    const reg = regions[r][c];
    if (rnd() < density[reg]) g[r][c] = 'P';
  }
  // 岩場（大きな岩がまばらに集まる。壁のかたまりは作らず、見通しのよい開けた土地にする）
  for (let i = 0; i < 30; i++) {
    const r = 3 + Math.floor(rnd() * (N - 6)), c = 3 + Math.floor(rnd() * (N - 6));
    if (regions[r][c] === 'witch' || Math.hypot(r - C, c - C) < 16) continue;
    for (let k = 0; k < 4; k++) { const rr = r + Math.floor(rnd() * 5) - 2, cc = c + Math.floor(rnd() * 5) - 2; if (g[rr]?.[cc] === '.') g[rr][cc] = 'P'; }
  }
  raggedEdge(g, rnd, 3);
  // 中心へ向かう 4 本の道（障害物を取り除く）
  for (let k = 1; k < N - 1; k++) for (const [r, c] of [[C, k], [k, C]]) for (const o of [-1, 0, 1]) {
    const rr = r === C ? C + o : r, cc = c === C ? C + o : c;
    if (g[rr][cc] !== '#' || Math.abs(rr - C) + Math.abs(cc - C) > 3) g[rr][cc] = '.';
  }
  // 中心の尖塔の広場と第4層への門
  for (let r = C - 3; r <= C + 3; r++) for (let c = C - 3; c <= C + 3; c++) g[r][c] = '.';
  for (let r = C - 1; r <= C + 1; r++) for (let c = C - 1; c <= C + 1; c++) g[r][c] = '#';   // 尖塔の土台（中心の 3×3）
  g[C + 2][C] = 'N';   // 尖塔の南側の入口が第4層への門
  // 到着地点と、来たエリアへ戻る門
  const arrivals = { 21: [C, N - 4], 22: [N - 4, C], 23: [C, 3], 24: [3, C] };
  const prevCells = { 21: [C + 2, N - 3], 22: [N - 3, C + 2], 23: [C + 2, 2], 24: [2, C + 2] };
  for (const [r, c] of [...Object.values(arrivals), ...Object.values(prevCells)]) {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (g[r + dr]?.[c + dc] && r + dr > 0 && c + dc > 0 && r + dr < N - 1 && c + dc < N - 1) g[r + dr][c + dc] = '.';
  }
  keepConnected(g, arrivals[22]);
  // 魔物の群れ：フィールドごと（オークの群落地は特に多い）
  const counts = { witch: 11, hill: 5, orc: 12, swamp: 5, statue: 4, road_w: 5, plain_nw: 5, battle_ne: 5, valley_se: 5, grass_sw: 3, gate_n: 3 };
  const nearArrival = (r, c) => Object.values(arrivals).some(([ar, ac]) => Math.abs(ar - r) + Math.abs(ac - c) < 10);
  for (const [reg, n] of Object.entries(counts)) {
    for (const [r, c] of scatter(g, rnd, n, 5, (r, c) => regions[r][c] === reg && !nearArrival(r, c) && Math.abs(r - C) + Math.abs(c - C) > 4)) g[r][c] = 'm';
  }
  // 次元の亀裂の候補（尖塔から離れた所に 3 か所）
  for (const [r, c] of scatter(g, rnd, 3, 20, (r, c) => Math.abs(r - C) + Math.abs(c - C) > 14 && !nearArrival(r, c))) g[r][c] = 'R';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] === '#') regions[r][c] = null;
  return { map: toRows(g), regions, arrivals, prevCells };
}

// ====================================================================== 第4層より上：開けたフィールド
// opt: rows, cols / cliffs（崖のかたまりの数）/ props（木・岩などの密度）/ hazard（危険な床の文字。L 溶岩）と hazardBlobs /
//      zones: [[地域の名前, しきい値]]（なめらかな乱数がしきい値を超えた所をその地域にする。残りは main）/ start: 'south' | 'east' | 'west' | 'north'
export function openField(seed, opt = {}) {
  const rnd = seededRandom(seed);
  const rows = opt.rows ?? 75, cols = opt.cols ?? 75;
  const g = openLand(rows, cols);
  raggedEdge(g, rnd, opt.edge ?? 3);
  for (let i = 0; i < (opt.cliffs ?? 8); i++) {
    const r = 8 + Math.floor(rnd() * (rows - 16)), c = 8 + Math.floor(rnd() * (cols - 16)), rad = 1.5 + rnd() * (opt.cliffRad ?? 2.5);
    for (let dr = -5; dr <= 5; dr++) for (let dc = -5; dc <= 5; dc++)
      if (dr * dr + dc * dc <= rad * rad * (0.75 + rnd() * 0.5) && g[r + dr]?.[c + dc] === '.') g[r + dr][c + dc] = '#';
  }
  const f = smoothField(rnd, rows, cols, 8);
  for (let r = 2; r < rows - 2; r++) for (let c = 2; c < cols - 2; c++) if (g[r][c] === '.' && rnd() < (opt.props ?? 0.02) * (0.4 + f(r, c) * 1.4)) g[r][c] = 'P';
  // 危険な床（溶岩など）：なめらかな形の池をいくつか
  if (opt.hazard) {
    for (let i = 0; i < (opt.hazardBlobs ?? 10); i++) {
      const r = 6 + Math.floor(rnd() * (rows - 12)), c = 6 + Math.floor(rnd() * (cols - 12)), rad = 1.2 + rnd() * 2.2;
      for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++)
        if (dr * dr + dc * dc <= rad * rad && g[r + dr]?.[c + dc] === '.') g[r + dr][c + dc] = opt.hazard;
    }
  }
  const S = { south: [rows - 5, Math.floor(cols / 2)], north: [4, Math.floor(cols / 2)], east: [Math.floor(rows / 2), cols - 5], west: [Math.floor(rows / 2), 4] }[opt.start ?? 'south'];
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) g[S[0] + dr][S[1] + dc] = '.';
  const res = finishArea(g, rnd, S, { nextFar: true, noNext: !!opt.noNext, groups: opt.groups ?? 28, groupGap: 6, rifts: opt.rifts ?? 3 });
  // 危険な床でも歩いて渡れる（つながりは壁だけで判定済み）。地域の割り当て
  const z = smoothField(rnd, rows, cols, opt.zoneCell ?? 10);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!res.regions[r][c]) continue;
    for (const [key, th] of opt.zones ?? []) if (z(r, c) > th && Math.abs(r - S[0]) + Math.abs(c - S[1]) > 8) res.regions[r][c] = key;
  }
  return res;
}

// ====================================================================== 次元の亀裂
// layout: arena（円形の闘技場）/ halls（連なる広間）/ maze（迷い路）/ vault（宝物庫）/ nest（巣穴）
// B 帰り道の門 / X 亀裂の主 / Q 宝箱 / m 魔物の群れ
export function riftRoom(seed, opt = {}) {
  const rnd = seededRandom(seed);
  const layout = opt.layout ?? 'arena';
  let g, B, X;
  if (layout === 'arena') {
    const N = 25, C = 12;
    g = makeGrid(N, N);
    for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (Math.hypot(r - C, c - C) <= 10.5) g[r][c] = '.';
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g[Math.round(C + Math.sin(a) * 6)][Math.round(C + Math.cos(a) * 6)] = 'P'; }   // 柱
    B = [C + 9, C]; X = [C - 3, C];
    for (const [r, c] of [[C - 6, C - 5], [C - 6, C + 5], [C, C - 8], [C, C + 8], [C + 4, C - 5], [C + 4, C + 5]]) g[r][c] = 'm';
  } else if (layout === 'halls') {
    const rooms = 4, RH = 9, RW = 11, N = 3 + rooms * (RH + 3);
    g = makeGrid(N, RW + 4);
    const mid = Math.floor((RW + 4) / 2);
    for (let k = 0; k < rooms; k++) {
      const top = 2 + k * (RH + 3);
      for (let r = top; r < top + RH; r++) for (let c = 2; c < 2 + RW; c++) g[r][c] = '.';
      if (k < rooms - 1) for (let r = top + RH; r < top + RH + 3; r++) for (let c = mid - 1; c <= mid + 1; c++) g[r][c] = '.';
      if (k > 0) { g[top + 3][mid - 3] = 'm'; g[top + 5][mid + 3] = 'm'; }
    }
    // 下から上へ進む：いちばん下の広間に帰り道、いちばん上の広間に亀裂の主
    B = [N - 4, mid]; X = [4, mid];
  } else if (layout === 'maze') {
    const N = 31;
    g = makeGrid(N, N);
    carveMaze(g, [1, 1], (r, c) => r % 2 === 1 && c % 2 === 1 && r < N - 1 && c < N - 1, rnd, 0.18, 0.1);
    // 通路を少し広げる
    const gg = g.map(row => row.slice());
    for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (g[r][c] === '#' && rnd() < 0.18 && r % 2 + c % 2 === 1) gg[r][c] = '.';
    g = gg;
    B = [N - 2, N - 2]; X = [1, 1];
    for (let r = 5; r < N - 2; r += 6) for (let c = 5; c < N - 2; c += 8) if (g[r][c] === '.') g[r][c] = 'm';
  } else if (layout === 'vault') {
    const N = 21, C = 10;
    g = makeGrid(N, N);
    for (let r = 2; r < N - 2; r++) for (let c = 2; c < N - 2; c++) g[r][c] = '.';
    for (let r = 5; r < N - 5; r++) for (const c of [6, 14]) if (r !== C) g[r][c] = '#';   // 宝物庫の仕切り
    B = [N - 3, C]; X = [6, C];
    for (const [r, c] of [[3, 3], [3, 17], [8, 3], [8, 17], [12, 3], [12, 17], [16, 4], [16, 16], [4, 9], [4, 11]]) g[r][c] = 'Q';
    for (const [r, c] of [[10, 8], [10, 12], [14, 10]]) g[r][c] = 'm';
  } else {   // nest
    const N = 45;
    g = makeGrid(N, N);
    for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) g[r][c] = rnd() < 0.42 ? '#' : '.';
    for (let it = 0; it < 5; it++) {
      const ng = makeGrid(N, N);
      for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
        let n = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (g[r + dr][c + dc] === '#') n++;
        ng[r][c] = n >= 5 ? '#' : '.';
      }
      g = ng;
    }
    B = [N - 4, Math.floor(N / 2)]; X = [4, Math.floor(N / 2)];
    for (const [r, c] of [B, X]) for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) g[r + dr][c + dc] = '.';
    // 帰り道から主の巣までの道を掘る
    for (let r = X[0]; r <= B[0]; r++) for (const dc of [-1, 0, 1]) g[r][X[1] + dc] = '.';
  }
  g[B[0]][B[1]] = 'B';
  g[X[0]][X[1]] = 'X';
  keepConnected(g, B);
  const d = distances(g, B);
  if (layout === 'nest') for (const [r, c] of scatter(g, rnd, 14, 5, (r, c) => d[r][c] > 6)) g[r][c] = 'm';
  const rows = g.length, cols = g[0].length;
  const regions = makeGrid(rows, cols, null);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (g[r][c] !== '#') regions[r][c] = 'main';
  return { map: toRows(g), regions, arrivals: {}, prevCells: {} };
}

export const GENERATORS = { crystalCave, canyon, deadland, desert, forest, pilgrimRoad, openField, riftRoom };
