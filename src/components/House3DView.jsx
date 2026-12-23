import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { resolveStyleHex } from '../lib/houseModel';
import { FloorPlan2D } from './FloorPlan2D';

/**
 * Lazy-loaded Three.js 3D house viewer driven by the exact same houseModel.js
 * coordinates as FloorPlan2D. Includes touch rotate/pinch zoom, floor selector,
 * roof on/off, screenshot capture, and automatic 2D fallback when WebGL fails.
 */
export default function House3DView({ model, onCapture }) {
  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const [visibleFloor, setVisibleFloor] = useState('all');
  const [showRoof, setShowRoof] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || webglFailed) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    rendererRef.current = renderer;
    const width = Math.max(260, mount.clientWidth || 320);
    const height = 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor('#F1F5F9', 1);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const { widthFt, lengthFt, roadSide } = model.plot;
    const cx = widthFt / 2;
    const cz = lengthFt / 2;
    const maxSpan = Math.max(widthFt, lengthFt);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 400);
    camera.position.set(cx + maxSpan * 0.95, maxSpan * 0.78, cz + maxSpan * 1.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(cx, (model.floors.length * model.floorHeightFt) / 3, cz);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 15;
    controls.maxDistance = maxSpan * 3;
    controls.update();

    // Soft daylight lighting (no expensive shadows for cheap Android performance)
    scene.add(new THREE.AmbientLight('#FFFFFF', 0.75));
    const sun = new THREE.DirectionalLight('#FFFDF7', 0.85);
    sun.position.set(maxSpan, maxSpan * 1.6, maxSpan * 0.8);
    scene.add(sun);

    // Plot ground slab
    const plotGeo = new THREE.BoxGeometry(widthFt, 0.4, lengthFt);
    const plotMat = new THREE.MeshLambertMaterial({ color: '#E2E8F0' });
    const plotMesh = new THREE.Mesh(plotGeo, plotMat);
    plotMesh.position.set(cx, -0.2, cz);
    scene.add(plotMesh);

    // Road strip along plot edge
    const roadMat = new THREE.MeshLambertMaterial({ color: '#94A3B8' });
    let roadGeo;
    let roadPos;
    if (roadSide === 'north') {
      roadGeo = new THREE.BoxGeometry(widthFt + 4, 0.35, 5);
      roadPos = [cx, -0.22, -2.5];
    } else if (roadSide === 'east') {
      roadGeo = new THREE.BoxGeometry(5, 0.35, lengthFt + 4);
      roadPos = [widthFt + 2.5, -0.22, cz];
    } else if (roadSide === 'west') {
      roadGeo = new THREE.BoxGeometry(5, 0.35, lengthFt + 4);
      roadPos = [-2.5, -0.22, cz];
    } else {
      roadGeo = new THREE.BoxGeometry(widthFt + 4, 0.35, 5);
      roadPos = [cx, -0.22, lengthFt + 2.5];
    }
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(...roadPos);
    scene.add(roadMesh);

    // Parking pad on ground
    if (model.parking) {
      const pGeo = new THREE.BoxGeometry(model.parking.w, 0.15, model.parking.h);
      const pMat = new THREE.MeshLambertMaterial({ color: '#CBD5E1' });
      const pMesh = new THREE.Mesh(pGeo, pMat);
      pMesh.position.set(
        model.parking.x + model.parking.w / 2,
        0.08,
        model.parking.y + model.parking.h / 2
      );
      scene.add(pMesh);
    }

    const wallHex = resolveStyleHex('wallColor', model.style?.wallColor);
    const roofHex = resolveStyleHex('roofColor', model.style?.roofColor);
    const matTint =
      model.style?.material === 'exposed-brick'
        ? '#B86B55'
        : model.style?.material === 'stone-cladding'
          ? '#8A939E'
          : wallHex;

    const wallMat = new THREE.MeshLambertMaterial({ color: wallHex });
    const baseWallMat = new THREE.MeshLambertMaterial({ color: matTint });
    const doorMat = new THREE.MeshLambertMaterial({ color: '#1B4B8F' });
    const winMat = new THREE.MeshLambertMaterial({ color: '#38BDF8', transparent: true, opacity: 0.78 });

    const maxFloorToShow =
      visibleFloor === 'all' ? model.floors.length - 1 : Math.min(Number(visibleFloor), model.floors.length - 1);

    model.floors.forEach((floor, fIdx) => {
      if (fIdx > maxFloorToShow) return;
      const yBase = floor.elevationFt;
      const h = floor.heightFt;

      // Room floor slabs (exact same x, y, w, h as 2D SVG)
      floor.rooms.forEach((room) => {
        const rGeo = new THREE.BoxGeometry(room.w, 0.25, room.h);
        const rMat = new THREE.MeshLambertMaterial({ color: room.fill });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.position.set(room.x + room.w / 2, yBase + 0.125, room.y + room.h / 2);
        scene.add(rMesh);

        if (room.type === 'stairs') {
          const stepCount = 6;
          for (let i = 0; i < stepCount; i += 1) {
            const sGeo = new THREE.BoxGeometry(room.w * 0.85, (h / stepCount) * (i + 1), room.h / stepCount);
            const sMat = new THREE.MeshLambertMaterial({ color: '#CBD5E1' });
            const sMesh = new THREE.Mesh(sGeo, sMat);
            sMesh.position.set(
              room.x + room.w / 2,
              yBase + ((h / stepCount) * (i + 1)) / 2,
              room.y + (room.h / stepCount) * (i + 0.5)
            );
            scene.add(sMesh);
          }
        }
      });

      // Walls (exact same coordinates as 2D SVG)
      const useWallMat = fIdx === 0 ? baseWallMat : wallMat;
      floor.walls.forEach((w) => {
        const isHoriz = Math.abs(w.y2 - w.y1) < 0.01;
        const len = isHoriz ? Math.abs(w.x2 - w.x1) : Math.abs(w.y2 - w.y1);
        const wallH = visibleFloor === 'all' ? h : h * 0.48; // cutaway height when inspecting single floor
        const geo = isHoriz
          ? new THREE.BoxGeometry(len, wallH, w.thickness)
          : new THREE.BoxGeometry(w.thickness, wallH, len);
        const mesh = new THREE.Mesh(geo, useWallMat);
        mesh.position.set((w.x1 + w.x2) / 2, yBase + wallH / 2, (w.y1 + w.y2) / 2);
        scene.add(mesh);
      });

      // Doors
      floor.doors.forEach((d) => {
        const dH = visibleFloor === 'all' ? 7 : Math.min(7, h * 0.45);
        const geo = d.orientation === 'h'
          ? new THREE.BoxGeometry(d.w, dH, 0.9)
          : new THREE.BoxGeometry(0.9, dH, d.w);
        const mesh = new THREE.Mesh(geo, doorMat);
        mesh.position.set(d.x, yBase + dH / 2, d.y);
        scene.add(mesh);
      });

      // Windows
      floor.windows.forEach((win) => {
        const wH = 4;
        const geo = win.orientation === 'h'
          ? new THREE.BoxGeometry(win.w, wH, 0.95)
          : new THREE.BoxGeometry(0.95, wH, win.w);
        const mesh = new THREE.Mesh(geo, winMat);
        mesh.position.set(win.x, yBase + Math.min(5, h * 0.42), win.y);
        scene.add(mesh);
      });
    });

    // Roof on top of highest visible floor when showRoof is on & showing all floors
    if (showRoof && visibleFloor === 'all') {
      const topY = (maxFloorToShow + 1) * model.floorHeightFt;
      const { x: fx, y: fy, widthFt: fw, lengthFt: fl } = model.footprint;
      const roofMat = new THREE.MeshLambertMaterial({ color: roofHex });

      if (model.style?.roofType === 'sloped') {
        const coneH = Math.max(4, Math.min(8, Math.min(fw, fl) * 0.25));
        const roofGeo = new THREE.ConeGeometry(Math.max(fw, fl) * 0.72, coneH, 4);
        const roofMesh = new THREE.Mesh(roofGeo, roofMat);
        roofMesh.rotation.y = Math.PI / 4;
        roofMesh.scale.set(fw / Math.max(fw, fl), 1, fl / Math.max(fw, fl));
        roofMesh.position.set(fx + fw / 2, topY + coneH / 2, fy + fl / 2);
        scene.add(roofMesh);
      } else {
        const slabGeo = new THREE.BoxGeometry(fw + 0.8, 0.6, fl + 0.8);
        const slabMesh = new THREE.Mesh(slabGeo, roofMat);
        slabMesh.position.set(fx + fw / 2, topY + 0.3, fy + fl / 2);
        scene.add(slabMesh);

        if (model.style?.roofType === 'parapet') {
          const pH = 2.2;
          const parapetWalls = [
            [fw + 0.8, pH, 0.5, fx + fw / 2, topY + 0.6 + pH / 2, fy - 0.15],
            [fw + 0.8, pH, 0.5, fx + fw / 2, topY + 0.6 + pH / 2, fy + fl + 0.15],
            [0.5, pH, fl + 0.8, fx - 0.15, topY + 0.6 + pH / 2, fy + fl / 2],
            [0.5, pH, fl + 0.8, fx + fw + 0.15, topY + 0.6 + pH / 2, fy + fl / 2],
          ];
          parapetWalls.forEach(([bw, bh, bd, px, py, pz]) => {
            const pMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat);
            pMesh.position.set(px, py, pz);
            scene.add(pMesh);
          });
        }
      }
    }

    let animId = null;
    function animate() {
      animId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    function handleResize() {
      if (!mount) return;
      const nextW = Math.max(260, mount.clientWidth || 320);
      camera.aspect = nextW / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, height);
    }
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animId) window.cancelAnimationFrame(animId);
      controls.dispose();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [model, visibleFloor, showRoof, webglFailed]);

  function handleScreenshot() {
    const renderer = rendererRef.current;
    if (!renderer || !onCapture) return;
    const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.82);
    onCapture(dataUrl);
  }

  if (webglFailed) {
    return (
      <div className="house3d-fallback">
        <div className="alert alert-info" role="status">
          3D view is not available on this device. Showing the to-scale 2D draft floor plan instead.
        </div>
        <FloorPlan2D model={model} />
      </div>
    );
  }

  return (
    <div className="house3d-root">
      <div className="floorplan-toolbar">
        <div className="floorplan-tabs" role="group" aria-label="3D floor selector">
          <button
            type="button"
            className={`fp-tab-btn ${visibleFloor === 'all' ? 'is-active' : ''}`}
            onClick={() => setVisibleFloor('all')}
          >
            All Floors
          </button>
          {model.floors.map((f, idx) => (
            <button
              key={f.label}
              type="button"
              className={`fp-tab-btn ${visibleFloor === String(idx) ? 'is-active' : ''}`}
              onClick={() => setVisibleFloor(String(idx))}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="house3d-actions">
          <button
            type="button"
            className={`fp-tab-btn ${showRoof ? 'is-active' : ''}`}
            onClick={() => setShowRoof((prev) => !prev)}
          >
            Roof: {showRoof ? 'ON' : 'OFF'}
          </button>
          {onCapture && (
            <button
              type="button"
              className="fp-tab-btn"
              onClick={handleScreenshot}
            >
              Use for AI Preview
            </button>
          )}
        </div>
      </div>

      <div ref={mountRef} className="house3d-canvas-wrap" aria-label="Interactive 3D house preview" />
      <p className="field-hint">
        Drag to rotate · Pinch or scroll to zoom · Same sizes as 2D ({model.footprint.widthFt}×{model.footprint.lengthFt} ft footprint).
      </p>
    </div>
  );
}
