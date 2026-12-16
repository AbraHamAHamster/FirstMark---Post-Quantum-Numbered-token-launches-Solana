import { lazy, Suspense, useEffect, useState } from "react";
import { Rotate3d, RotateCcw } from "lucide-react";
const Model = lazy(() => import("./Model"));

export function Viewer() {
  const [ready, set] = useState(false),
    [key, reset] = useState(0);
  useEffect(() => {
    set(!!document.createElement("canvas").getContext("webgl2"));
  }, []);
  const still = <img className="still" src="/lattice.svg" alt="Knotted lattice sculpture" />;
  return (
    <div className="viewer">
      <div className="stage" key={key}>
        <Suspense fallback={still}>{ready ? <Model /> : still}</Suspense>
      </div>
      <i>+</i>
      <i>+</i>
      <i>+</i>
      <i>+</i>
      <small className="fig">FIG. 01 &nbsp; / &nbsp; LATTICE</small>
      {ready && (
        <button onClick={() => reset(key + 1)} title="Reset view" aria-label="Reset view">
          <RotateCcw size={15} />
        </button>
      )}
      <small className="spin">
        <Rotate3d size={17} />
        {ready ? "Drag to rotate" : "Lattice model"}
      </small>
    </div>
  );
}
