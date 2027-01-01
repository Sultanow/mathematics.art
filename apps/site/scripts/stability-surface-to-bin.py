"""Pack the stability surfaces of the 3D-box paper into compact binaries for spectral.mathematics.art.

Input: stability_surface_box_N{N}_grid200.csv from cone-operator-lab/rectangle-and-box/data/meshes
(columns a,b,c,x,y,z; a = 1, b and c on np.geomspace(0.3, 3, 200), z = f* an integer in 1…200).
Output: src/spectral/data/stability_N{N}.bin – 40 000 bytes, z[i·200 + j] for b = grid[i], c = grid[j].
Usage: python scripts/stability-surface-to-bin.py path/to/data/meshes
"""
import sys, pathlib
import numpy as np
import pandas as pd

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'spectral' / 'data'
grid = np.geomspace(0.3, 3.0, 200)
for csv in sorted(src.glob('stability_surface_box_N*_grid200.csv')):
    df = pd.read_csv(csv)
    assert np.allclose(df['a'], 1.0)
    Z = df.pivot(index='b', columns='c', values='z')
    assert np.allclose(Z.index.values, grid) and np.allclose(Z.columns.values, grid)
    z = Z.values
    assert np.allclose(z, np.round(z)) and z.min() >= 1 and z.max() <= 255
    N = csv.stem.split('_N')[1].split('_')[0]
    (out / f'stability_N{N}.bin').write_bytes(z.astype(np.uint8).tobytes())
    print(csv.name, '→', f'stability_N{N}.bin', int(z.min()), int(z.max()))
