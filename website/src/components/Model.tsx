import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, Environment, Lightformer } from "@react-three/drei";
import { useRef } from "react";
import type { Group } from "three";
import lattice from "@/assets/lattice.glb.asset.json";

function Sculpture() {
  const { scene } = useGLTF(lattice.url),
    ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current.rotation.y = 0.42 * Math.sin(clock.elapsedTime * 0.48);
      ref.current.rotation.z = 0.13 * Math.cos(clock.elapsedTime * 0.36);
    }
  });
  return (
    <group ref={ref}>
      <primitive object={scene} position={[0, 0.28, 0]} />
    </group>
  );
}

const lights: [number, number, number][] = [
  [-3, 3, 2],
  [4, 1, 1],
  [0, 4, -1],
  [0, -4, 1],
  [-2, -1, -4],
  [1, 0, 5],
];

export default function Model() {
  return (
    <Canvas
      dpr={[1, 1.7]}
      camera={{ position: [0, 0, 12], fov: 36 }}
      fallback={<img src="/lattice.svg" alt="Knotted lattice sculpture" />}
    >
      <ambientLight intensity={0.52} />
      <Environment resolution={128}>
        {lights.map((p, i) => (
          <Lightformer
            key={i}
            position={p}
            intensity={i === 5 ? 1.1 : 4}
            scale={i % 2 ? [1, 8, 1] : [8, 2, 1]}
            onUpdate={(s) => s.lookAt(0, 0, 0)}
          />
        ))}
      </Environment>
      <Sculpture />
      <OrbitControls enablePan={false} enableZoom={false} enableDamping />
    </Canvas>
  );
}
