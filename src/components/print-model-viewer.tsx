"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { PrintMesh } from "@/lib/print-model";
import styles from "./print-model.module.css";

function Silhouette({ mesh }: { mesh: PrintMesh }) {
  const size = Math.max(...mesh.dimensions), points = mesh.positions;
  const center = [0, 1, 2].map(axis => { let min = Infinity, max = -Infinity; for (let i = axis; i < points.length; i += 3) { min = Math.min(min, points[i]); max = Math.max(max, points[i]); } return (min + max) / 2; });
  const polygons = [];
  for (let face = 0; face < mesh.triangles; face += Math.max(1, Math.ceil(mesh.triangles / 800))) {
    const corners = [];
    for (let vertex = 0; vertex < 3; vertex++) { const start = face * 9 + vertex * 3, x = (points[start] - center[0]) / size, y = (points[start + 1] - center[1]) / size, z = (points[start + 2] - center[2]) / size; corners.push(`${100 + (x - z * .45) * 110},${100 + (-y + z * .3) * 110}`); }
    polygons.push(<polygon key={face} points={corners.join(" ")} fill="#d8a084" stroke="#9a583a" strokeWidth=".6"/>);
  }
  return <svg className={styles.silhouette} viewBox="0 0 200 200" role="img" aria-label="Static model preview">{polygons}</svg>;
}

export default function PrintModelViewer({ mesh }: { mesh: PrintMesh }) {
  const host = useRef<HTMLDivElement>(null), actions = useRef<{ rotate: (direction: number) => void; zoom: (factor: number) => void; reset: () => void } | null>(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const target = host.current;
    if (!target) return;
    let renderer: THREE.WebGLRenderer | undefined, observer: ResizeObserver | undefined, controls: OrbitControls | undefined, geometry: THREE.BufferGeometry | undefined, material: THREE.MeshStandardMaterial | undefined;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); target.append(renderer.domElement);
      const scene = new THREE.Scene(); scene.background = new THREE.Color("#f5f6f3");
      const camera = new THREE.PerspectiveCamera(42, 1, .01, 100); camera.position.set(3, 2.3, 3.6);
      geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(mesh.positions), 3)); geometry.center();
      const scale = 2 / Math.max(...mesh.dimensions); geometry.scale(scale, scale, scale); geometry.computeVertexNormals();
      material = new THREE.MeshStandardMaterial({ color: "#d47b4e", roughness: .7, metalness: .03, side: THREE.DoubleSide });
      const object = new THREE.Mesh(geometry, material); scene.add(object);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x667367, 2.5)); const light = new THREE.DirectionalLight(0xffffff, 3); light.position.set(3, 5, 4); scene.add(light);
      const render = () => renderer?.render(scene, camera);
      controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false; controls.minDistance = 1.5; controls.maxDistance = 12; controls.saveState(); controls.addEventListener("change", render);
      observer = new ResizeObserver(() => { const width = target.clientWidth, height = target.clientHeight; if (!width || !height) return; renderer?.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); render(); }); observer.observe(target);
      actions.current = { rotate: direction => { object.rotation.y += direction * Math.PI / 8; render(); }, zoom: factor => { camera.position.multiplyScalar(factor); controls?.update(); render(); }, reset: () => { object.rotation.set(0, 0, 0); controls?.reset(); render(); } };
      render();
    } catch { queueMicrotask(() => setFallback(true)); }
    return () => { actions.current = null; observer?.disconnect(); controls?.dispose(); geometry?.dispose(); material?.dispose(); renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove(); };
  }, [mesh]);
  return <div className={styles.viewer}>
    <div ref={host} className={styles.viewport} role={fallback ? undefined : "img"} aria-label={fallback ? undefined : "Interactive 3D model preview"}>{fallback && <Silhouette mesh={mesh}/>}</div>
    {!fallback && <div className={styles.toolbar} aria-label="Model preview controls"><button type="button" onClick={() => actions.current?.rotate(-1)} aria-label="Rotate model left">↶</button><button type="button" onClick={() => actions.current?.rotate(1)} aria-label="Rotate model right">↷</button><button type="button" onClick={() => actions.current?.zoom(.85)} aria-label="Zoom in on model">＋</button><button type="button" onClick={() => actions.current?.zoom(1.15)} aria-label="Zoom out of model">−</button><button type="button" onClick={() => actions.current?.reset()}>Reset view</button></div>}
    <p className={styles.caption}>{fallback ? "Static preview · Interactive graphics are unavailable in this browser." : "Drag to rotate · Scroll or pinch to zoom"}</p>
  </div>;
}
