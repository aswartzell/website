"""Convert the 2005 formZ model (final.fmz) to model.glb.

formZ's .fmz format is undocumented; this reads only what the viewer needs.
Its object section holds, per solid, four arrays: faces (16-byte records),
loops (20), edge-uses (24) and vertices (3 big-endian doubles). Each array is
"00 01, record size, byte size, packed size" followed by PackBits-compressed
data whose bytes are split into planes (byte 0 of every record, then byte 1...).
The object header just before the arrays ends with the layer index.

    pip install numpy trimesh mapbox_earcut
    python3 fmz_to_glb.py final.fmz raw.glb
    npx gltfpack -i raw.glb -o model.glb -cc -kn -km
"""
import struct, sys, collections
import numpy as np, trimesh, mapbox_earcut as ec

d = open(sys.argv[1], 'rb').read()
SEC = {}
for i in range(0x58, 0xd8, 8):  # section table: id, count, offset
    sid, cnt, off = struct.unpack('>HHI', d[i:i + 8])
    SEC[sid] = off
OBJ_START, OBJ_END, LAYERS = SEC[2], SEC[0x10], SEC[8]

def unpackbits(pos, size):
    out = bytearray()
    while len(out) < size:
        n = d[pos]; pos += 1
        if n < 128: out += d[pos:pos + n + 1]; pos += n + 1
        elif n > 128: out += bytes([d[pos]]) * (257 - n); pos += 1
    return bytes(out), pos

def block(pos):
    if pos + 14 > len(d): return None
    flag, rs, size, cs = struct.unpack('>HIII', d[pos:pos + 14])
    if flag != 1 or rs == 0 or rs > 4096 or size % rs or size > 50_000_000 or cs > size * 2 + 16: return None
    try: raw, end = unpackbits(pos + 14, size)
    except IndexError: return None
    if len(raw) != size or end != pos + 14 + cs: return None
    n = size // rs; out = bytearray(size)
    for p in range(rs): out[p::rs] = raw[p * n:(p + 1) * n]
    return rs, bytes(out), end

# Find runs of consecutive arrays.
chains, pos, cur = [], OBJ_START, None
while pos < OBJ_END:
    if d[pos] == 0 and d[pos + 1] == 1 and (r := block(pos)):
        rs, data, end = r
        if cur is None or cur['end'] != pos:
            cur = {'start': pos, 'blocks': [], 'end': pos}; chains.append(cur)
        cur['blocks'].append((rs, data)); cur['end'] = end; pos = end; continue
    pos += 1

def ints(data, rs): return np.frombuffer(data, dtype='>i4').reshape(-1, rs // 4)

def newell(P):
    Q = np.roll(P, -1, 0)
    return np.array([np.sum((P[:, 1] - Q[:, 1]) * (P[:, 2] + Q[:, 2])),
                     np.sum((P[:, 2] - Q[:, 2]) * (P[:, 0] + Q[:, 0])),
                     np.sum((P[:, 0] - Q[:, 0]) * (P[:, 1] + Q[:, 1]))])

def triangulate(V, loops):
    if len(loops) == 1 and len(loops[0]) == 3: return [tuple(loops[0])]
    pts = [V[l] for l in loops]; ns = [newell(p) for p in pts]
    oi = int(np.argmax([np.linalg.norm(n) for n in ns])); n = ns[oi]
    if not np.linalg.norm(n): return []
    n = n / np.linalg.norm(n)
    u = np.cross(n, [1, 0, 0] if abs(n[0]) < .9 else [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(n, u)
    flat, rings, idx, c = [], [], [], 0
    for i in [oi] + [i for i in range(len(loops)) if i != oi]:  # outer loop first, then holes
        flat.append(np.stack([pts[i] @ u, pts[i] @ v], 1)); c += len(pts[i]); rings.append(c); idx += list(loops[i])
    t = ec.triangulate_float64(np.concatenate(flat), np.array(rings, dtype=np.uint32)).reshape(-1, 3)
    return [tuple(idx[j] for j in tri) for tri in t]

def solid(blocks):
    F, L, EU = ints(blocks[0][1], 16), ints(blocks[1][1], 20), ints(blocks[2][1], 24)
    V = np.frombuffer(blocks[3][1], dtype='>f8').reshape(-1, 3).astype(float)
    tris = []
    for f in range(len(F)):  # face -> ring of loops (L[:,3] = next) -> ring of edge-uses (EU[:,4] = next)
        l0 = l = F[f, 0]; loops = []
        while True:
            e0 = e = L[l, 0]; vs = []
            while True:
                vs.append(EU[e, 0]); e = EU[e, 4]
                if e == e0 or len(vs) > 100000: break
            if len(vs) >= 3: loops.append(vs)
            l = L[l, 3]
            if l == l0: break
        if loops: tris += triangulate(V, loops)
    return V, np.array(tris, dtype=np.int64).reshape(-1, 3)

names = [d[LAYERS + i * 92:LAYERS + i * 92 + 64].split(b'\0')[0].decode('latin1') for i in range(25)]
groups = collections.defaultdict(lambda: ([], []))
for i, ch in enumerate(chains):
    if tuple(b[0] for b in ch['blocks']) != (16, 20, 24, 24): continue
    hdr_end = ch['start']
    layer = struct.unpack('>i', d[hdr_end - 8:hdr_end - 4])[0] & 0xffff
    V, T = solid(ch['blocks'])
    if len(T) == 0: continue
    Vs, Ts = groups[layer]; Ts.append(T + sum(len(v) for v in Vs)); Vs.append(V)

C = np.array([-6456., 3459., 0.])  # centre of the convent site, inches
scene = trimesh.Scene()
for layer, (Vs, Ts) in sorted(groups.items()):
    V = np.concatenate(Vs) - C
    V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1) * 0.0254  # Z-up inches -> Y-up metres
    nm = (names[layer] if layer < 25 else 'layer%d' % layer).replace(' ', '_')
    scene.add_geometry(trimesh.Trimesh(V, np.concatenate(Ts), process=False), node_name=nm, geom_name=nm)
    print(nm, sum(len(t) for t in Ts), 'triangles')
scene.export(sys.argv[2])
