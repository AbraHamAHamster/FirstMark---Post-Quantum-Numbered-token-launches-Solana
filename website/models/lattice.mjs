import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync } from "node:fs";
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer();
    this.onloadend();
  }
};
const tau = Math.PI * 2;
class Knot extends T.Curve {
  getPoint(t) {
    let a = t * tau;
    return new T.Vector3(
      Math.sin(a) + 2 * Math.sin(2 * a),
      Math.cos(a) - 2 * Math.cos(2 * a),
      -1.1 * Math.sin(3 * a),
    );
  }
}
const curve = new Knot(),
  n = 280 * 5,
  m = 32,
  { normals, binormals } = curve.computeFrenetFrames(n, true);
const pos = [],
  idx = [],
  preview = [];
for (let i = 0; i < n; i++) {
  const c = curve.getPointAt(i / n),
    r = [0.61, 0.704, 0.718, 0.704, 0.61][i % 5];
  if (!(i % 5)) preview.push(c);
  for (let j = 0; j < m; j++) {
    let a = (tau * j) / m;
    pos.push(
      ...c
        .clone()
        .addScaledVector(normals[i], r * Math.cos(a))
        .addScaledVector(binormals[i], r * Math.sin(a))
        .toArray(),
    );
    const k = i * m + j,
      l = i * m + ((j + 1) % m);
    idx.push(k, l, (k + m) % (m * n), l, (l + m) % (m * n), (k + m) % (m * n));
  }
}
const g = new T.BufferGeometry();
g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
g.setIndex(idx);
g.computeVertexNormals();
const mesh = new T.Mesh(
  g,
  new T.MeshStandardMaterial({
    color: 0xe8e8e8,
    metalness: 0.94,
    roughness: 0.25,
    side: T.DoubleSide,
  }),
);
writeFileSync(
  "public/lattice.glb",
  Buffer.from(await new GLTFExporter().parseAsync(mesh, { binary: true })),
);
writeFileSync(
  "public/lattice.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 8 8">' +
    preview
      .sort((a, b) => a.z - b.z)
      .map(
        (p) =>
          '<circle cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r=".705" fill="#ccc" stroke="#242424" stroke-width=".042"/>',
      )
      .join("") +
    "</svg>",
);
