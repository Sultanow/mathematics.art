"""Generate the project motifs of the mathematics.art homepage.

All geometry is computed (real polyhedra / surfaces), projected and written as
static SVG so the page needs no runtime JS for them. Drawn like technical plates:
flat ink lines, hidden lines dashed, one accent in cyan – no glow, no floor shadows.
Usage: python scripts/generate_home_motifs.py src/assets/home
"""
import sys, math, itertools
import numpy as np

OUT = sys.argv[1]
CYAN = '#33d7f0'
ICE = '#9ff3ff'
WHITE = '#effdff'
INK = '#ebe7df'


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.') if abs(v) < 1e5 else str(v)


def rot(ax, ay, az):
    cx, sx = math.cos(ax), math.sin(ax)
    cy, sy = math.cos(ay), math.sin(ay)
    cz, sz = math.cos(az), math.sin(az)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def project(P, cx, cy, scale, dist=6.0):
    """perspective; +z points towards the viewer, screen y down"""
    k = dist / (dist - P[:, 2])
    return np.stack([cx + P[:, 0] * k * scale, cy - P[:, 1] * k * scale], 1)


# card motifs are cropped to their painted content (+4 units);
# values measured once with getBBox() in Chrome
CROP = {
    'card-polytope.svg': (43.0, 15.4, 154.2, 154.9),
    'card-spectral.svg': (13.2, 56.6, 207.6, 106.9),
    'card-collatz.svg': (56.0, 11.0, 130.4, 180.4),
}


def write(name, w, h, body):
    x, y = 0, 0
    if name in CROP:
        x, y, w, h = CROP[name]
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{f(x)} {f(y)} {f(w)} {f(h)}" '
           f'width="{round(w)}" height="{round(h)}" fill="none">{body}</svg>\n')
    with open(f'{OUT}/{name}', 'w') as fh:
        fh.write(svg)
    print(name, len(svg) // 1024, 'KB')


# ---------------------------------------------------------------- geometry
def icosahedron():
    p = (1 + 5 ** .5) / 2
    V = np.array([[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0],
                  [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p],
                  [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]], float)
    V /= np.linalg.norm(V[0])
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2),
         (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5),
         (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    return V, F


def geodesic(freq=2, spherify=1.0):
    V, F = icosahedron()
    verts, idx, faces = [], {}, []

    def vid(p):
        key = tuple(np.round(p, 6))
        if key not in idx:
            idx[key] = len(verts)
            verts.append(p)
        return idx[key]

    for a, b, c in F:
        A, B, C = V[a], V[b], V[c]
        grid = {}
        for i in range(freq + 1):
            for j in range(freq + 1 - i):
                p = A + (B - A) * i / freq + (C - A) * j / freq
                n = p / np.linalg.norm(p)
                grid[i, j] = vid(p * (1 - spherify) + n * spherify)
        for i in range(freq):
            for j in range(freq - i):
                faces.append((grid[i, j], grid[i + 1, j], grid[i, j + 1]))
                if i + j < freq - 1:
                    faces.append((grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
    return np.array(verts), faces


def edges_of(faces):
    E = set()
    for t in faces:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            E.add((min(a, b), max(a, b)))
    return sorted(E)


# ------------------------------------------------------- card 1: polytope
def card_polytope():
    W, H = 240, 200
    V, F = geodesic(2, 1.0)
    R = rot(0.42, -0.55, 0.18)
    P = V @ R.T
    S = project(P, W / 2, H / 2 - 6, 74)
    light = np.array([-0.45, 0.75, 0.55]); light /= np.linalg.norm(light)
    body = ['<defs>',
            '<linearGradient id="face" x1="0" y1="0" x2="0" y2="1">'
            f'<stop offset="0" stop-color="{INK}"/><stop offset="1" stop-color="{CYAN}"/></linearGradient>',
            '</defs>']
    # back edges (faint), then lit front faces, then front edges
    front = []
    for t in F:
        n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])
        c = P[list(t)].mean(0)
        if np.dot(n, c) < 0:
            n = -n
        front.append(n[2] > 0)
        t_n = n / np.linalg.norm(n)
    E = edges_of(F)
    zmid = P[:, 2]
    back_paths, front_paths = [], []
    for a, b in E:
        seg = f'M{f(S[a,0])} {f(S[a,1])}L{f(S[b,0])} {f(S[b,1])}'
        (front_paths if (zmid[a] + zmid[b]) / 2 > -0.12 else back_paths).append(seg)
    body.append(f'<path d="{"".join(back_paths)}" stroke="{INK}" stroke-opacity=".3" stroke-width=".55" stroke-dasharray="1.6 2.2"/>')
    faces_svg = []
    order = sorted(range(len(F)), key=lambda i: P[list(F[i])][:, 2].mean())
    for i in order:
        t = F[i]
        n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])
        c = P[list(t)].mean(0)
        if np.dot(n, c) < 0:
            n = -n
        n /= np.linalg.norm(n)
        if n[2] <= 0:
            continue
        lam = max(0.0, float(np.dot(n, light)))
        op = 0.02 + 0.16 * lam ** 1.6
        pts = ' '.join(f'{f(S[k,0])},{f(S[k,1])}' for k in t)
        faces_svg.append(f'<polygon points="{pts}" fill="url(#face)" fill-opacity="{op:.3f}"/>')
    body.extend(faces_svg)
    body.append(f'<path d="{"".join(front_paths)}" stroke="{INK}" stroke-opacity=".88" '
                f'stroke-width=".85" stroke-linejoin="round"/>')
    # vertices: front ones as dots, a few brighter
    dots = []
    for k in range(len(V)):
        if P[k, 2] > 0.05:
            r = 1.0 + 0.7 * P[k, 2]
            dots.append(f'<circle cx="{f(S[k,0])}" cy="{f(S[k,1])}" r="{r:.2f}" fill="{CYAN}"/>')
    body.append(''.join(dots))
    write('card-polytope.svg', W, H, ''.join(body))


# ------------------------------------------- card 2: saddle (computational geometry)
def card_spectral():
    """Dirichlet eigenmode u = sin(2πx/a)·sin(πy/b) of a rectangular membrane; nodal line in cyan."""
    W, H = 240, 200
    NX, NY = 20, 14
    a, b = 2.6, 1.7
    xs = np.linspace(-a / 2, a / 2, NX + 1)
    ys = np.linspace(-b / 2, b / 2, NY + 1)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    Z = 0.62 * np.sin(2 * np.pi * (X / a + .5)) * np.sin(np.pi * (Y / b + .5))
    P0 = np.stack([X.ravel(), Z.ravel(), Y.ravel()], 1)
    R = rot(0.78, 0.55, 0.0)
    P = P0 @ R.T
    S = project(P, W / 2, H / 2 + 6, 70, dist=5.5).reshape(NX + 1, NY + 1, 2)
    Pz = P[:, 2].reshape(NX + 1, NY + 1)
    Pg = P.reshape(NX + 1, NY + 1, 3)
    light = np.array([-0.3, 0.8, 0.5]); light /= np.linalg.norm(light)
    zmin, zmax = Pz.min(), Pz.max()
    body = []
    quads = []
    for i in range(NX):
        for j in range(NY):
            c = [Pg[i, j], Pg[i, j + 1], Pg[i + 1, j + 1], Pg[i + 1, j]]
            n = np.cross(c[1] - c[0], c[3] - c[0]); n /= np.linalg.norm(n)
            if n[2] < 0:
                n = -n
            lam = max(0.0, float(np.dot(n, light)))
            depth = (np.mean([q[2] for q in c]) - zmin) / (zmax - zmin)
            op = (0.015 + 0.11 * lam ** 2) * (0.35 + 0.65 * depth)
            pts = ' '.join(f'{f(S[p_,q_,0])},{f(S[p_,q_,1])}' for p_, q_ in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)))
            quads.append((np.mean([q[2] for q in c]), f'<polygon points="{pts}" fill="{INK}" fill-opacity="{op:.3f}"/>'))
    quads.sort(key=lambda q: q[0])
    body.extend(q[1] for q in quads)
    lines = []
    for i in range(NX + 1):
        for k in range(NY):
            d = ((Pz[i, k] + Pz[i, k + 1]) / 2 - zmin) / (zmax - zmin)
            lines.append(f'<path d="M{f(S[i,k,0])} {f(S[i,k,1])}L{f(S[i,k+1,0])} {f(S[i,k+1,1])}" stroke-opacity="{0.1 + 0.5 * d:.2f}"/>')
    for j in range(NY + 1):
        for k in range(NX):
            d = ((Pz[k, j] + Pz[k + 1, j]) / 2 - zmin) / (zmax - zmin)
            lines.append(f'<path d="M{f(S[k,j,0])} {f(S[k,j,1])}L{f(S[k+1,j,0])} {f(S[k+1,j,1])}" stroke-opacity="{0.1 + 0.5 * d:.2f}"/>')
    body.append(f'<g stroke="{INK}" stroke-width=".55">{"".join(lines)}</g>')
    # clamped boundary (Dirichlet condition) and the nodal line x = 0
    rim = [S[i, 0] for i in range(NX + 1)] + [S[NX, j] for j in range(NY + 1)] + \
          [S[i, NY] for i in range(NX, -1, -1)] + [S[0, j] for j in range(NY, -1, -1)]
    body.append(f'<path d="M{"L".join(f"{f(x)} {f(y)}" for x, y in rim)}Z" stroke="{INK}" stroke-width=".95" stroke-opacity=".85"/>')
    mid = NX // 2
    body.append(f'<path d="M{"L".join(f"{f(x)} {f(y)}" for x, y in S[mid, :, :])}" stroke="{CYAN}" stroke-width="1.5" stroke-linecap="round"/>')
    write('card-spectral.svg', W, H, ''.join(body))


def card_collatz():
    """'Collatz coral': each number is reached from 1 along its reversed trajectory,
    turning one way on even and the other way on odd values."""
    W, H = 240, 200
    LIMIT, EVEN, ODD, STEP = 1000, 0.15, -0.28, 1.0
    nxt = lambda v: v // 2 if v % 2 == 0 else 3 * v + 1
    pos, head, depth = {1: (0.0, 0.0)}, {1: math.pi / 2}, {1: 0}

    def place(v):
        chain = []
        while v not in pos:
            chain.append(v); v = nxt(v)
        for w in reversed(chain):
            p = nxt(w)
            hd = head[p] + (EVEN if w % 2 == 0 else ODD)
            head[w] = hd
            pos[w] = (pos[p][0] + STEP * math.cos(hd), pos[p][1] + STEP * math.sin(hd))
            depth[w] = depth[p] + 1

    for n in range(2, LIMIT + 1):
        place(n)
    pts = np.array(list(pos.values()))
    xmin, ymin = pts.min(0); xmax, ymax = pts.max(0)
    sc = min((W - 30) / (xmax - xmin), (H - 30) / (ymax - ymin))
    ox = W / 2 - sc * (xmin + xmax) / 2
    oy = H / 2 + sc * (ymin + ymax) / 2
    tr = lambda q: (ox + sc * q[0], oy - sc * q[1])
    dmax = max(depth.values())
    layers = {}
    for v in pos:
        if v == 1:
            continue
        a, b = tr(pos[nxt(v)]), tr(pos[v])
        band = min(4, int(4 * depth[v] / dmax))
        layers.setdefault(band, []).append(f'M{f(a[0])} {f(a[1])}L{f(b[0])} {f(b[1])}')
    body = []
    root = tr(pos[1])
    for band in sorted(layers):
        op = 0.82 - 0.14 * band
        width = 0.95 - 0.12 * band
        body.append(f'<path d="{"".join(layers[band])}" stroke="{INK}" stroke-opacity="{op:.2f}" stroke-width="{width:.2f}" stroke-linecap="round"/>')
    body.append(f'<circle cx="{f(root[0])}" cy="{f(root[1])}" r="2.4" fill="{CYAN}"/>')
    write('card-collatz.svg', W, H, ''.join(body))



def syracuse_levels(depth):
    """Exact law of S = Σ 3^(j-1) 2^-(a_1+…+a_j) modulo 3^n, n = 0 … depth (same recursion as
    src/syracuse/syracuseLaw.js): μ_n(x) = ½ ν_n(2x) + ½ μ_n(2x) along the single cycle of units."""
    mus = [np.array([1.0])]
    for n in range(1, depth + 1):
        prev, M, L = mus[-1], 3 ** n, 2 * 3 ** (n - 1)
        g = lambda u: prev[(u - 1) // 3] if u % 3 == 1 else 0.0
        mu = np.zeros(M)
        h, w, u = 0.0, 1.0, 1
        for _ in range(min(L, 1100)):
            w *= 0.5; u = 2 * u % M; h += w * g(u)
        h /= 1 - 2.0 ** -L
        mu[1] = h
        nxt = 1
        for _ in range(1, L):
            x = nxt // 2 if nxt % 2 == 0 else (nxt + M) // 2
            h = 0.5 * g(nxt) + 0.5 * h
            mu[x] = h; nxt = x
        mus.append(mu)
    return mus


def card_syracuse():
    """The 3-adic integers as nested discs – every disc a residue class, its three inner discs the
    next digit – filled with the mass of the Syracuse law. The class x ≡ 0 (mod 3) is empty (dashed),
    the heaviest chain of classes is drawn in cyan."""
    W, H, D = 240, 200, 4
    R, RHO, TWIST = 88.0, 0.462, 0.0
    cx, cy = W / 2, H / 2
    mus = syracuse_levels(D)
    discs = []

    def rec(x, y, r, j, res, ang):
        discs.append((x, y, r, j, res))
        if j == D:
            return
        cr = r * RHO
        d = r - cr - 0.035 * r
        for k in range(3):
            th = ang + k * 2 * math.pi / 3
            rec(x + d * math.cos(th), y - d * math.sin(th), cr, j + 1, res + k * 3 ** j, ang + TWIST)

    rec(cx, cy, R, 0, 0, math.pi / 2)
    mass = lambda j, res: mus[j][res]
    fmax = max(3 ** D * mass(j, c) for x, y, r, j, c in discs if j == D)
    heavy, res = [], 0
    for j in range(1, D + 1):
        res = max((res + k * 3 ** (j - 1) for k in range(3)), key=lambda c: mass(j, c))
        heavy.append((j, res))
    heavy = set(heavy)
    fills, outlines, empty, accent = [], {}, [], []
    for x, y, r, j, c in discs:
        m = mass(j, c)
        circ = f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}"/>'
        if m == 0:
            if j <= 2:
                empty.append(circ)
            continue
        if j == D:
            op = 0.05 + 0.72 * (3 ** D * m / fmax) ** 0.6
            fills.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r * 0.86)}" fill="{CYAN}" fill-opacity="{op:.2f}"/>')
        elif (j, c) in heavy:
            accent.append(circ)
        else:
            outlines.setdefault(j, []).append(circ)
    body = [f'<g stroke="{INK}" stroke-opacity=".28" stroke-width=".5" stroke-dasharray="1.6 2.2">{"".join(empty)}</g>',
            ''.join(fills)]
    for j in sorted(outlines):
        op, wd = 0.85 - 0.14 * j, 0.95 - 0.14 * j
        body.append(f'<g stroke="{INK}" stroke-opacity="{op:.2f}" stroke-width="{wd:.2f}">{"".join(outlines[j])}</g>')
    body.append(f'<g stroke="{CYAN}" stroke-width="1.1">{"".join(accent)}</g>')
    CROP['card-syracuse.svg'] = (cx - R - 4, cy - R - 4, 2 * R + 8, 2 * R + 8)
    write('card-syracuse.svg', W, H, ''.join(body))

card_polytope()
card_spectral()
card_collatz()
card_syracuse()
