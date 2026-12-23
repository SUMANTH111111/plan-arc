import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Lazy-loaded Three.js canvas for the full-page 3D Studio (#/studio).
 * Supports Orbit, Top View, Walk-Through camera presets, floor filter,
 * roof toggle, click-to-select items, and automatic fallback message if WebGL fails.
 */
export default function StudioCanvas({
  state,
  selectedId,
  onSelect,
  floorFilter,
  cameraMode,
}) {
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || webglFailed) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const width = Math.max(260, mount.clientWidth || 340);
    const height = Math.max(320, mount.clientHeight || 420);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor('#F1F5F9', 1);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cx = state.plotW / 2;
    const cz = state.plotL / 2;
    const maxSpan = Math.max(state.plotW, state.plotL);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 400);
    if (cameraMode === 'top') {
      camera.position.set(cx, maxSpan * 1.45, cz + 0.01);
    } else if (cameraMode === 'walk') {
      camera.position.set(cx, 5.5, state.plotL - 2);
    } else {
      camera.position.set(cx + maxSpan * 0.9, maxSpan * 0.72, cz + maxSpan * 1.0);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(cx, cameraMode === 'walk' ? 5 : 4, cz);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = cameraMode === 'walk' ? Math.PI * 0.6 : Math.PI / 2 - 0.03;
    controls.update();

    scene.add(new THREE.AmbientLight('#FFFFFF', 0.8));
    const sun = new THREE.DirectionalLight('#FFFDF7', 0.85);
    sun.position.set(maxSpan, maxSpan * 1.5, maxSpan * 0.8);
    scene.add(sun);

    // Plot base + setback border
    const plotMesh = new THREE.Mesh(
      new THREE.BoxGeometry(state.plotW, 0.3, state.plotL),
      new THREE.MeshLambertMaterial({ color: '#E2E8F0' })
    );
    plotMesh.position.set(cx, -0.15, cz);
    scene.add(plotMesh);

    const sbW = Math.max(2, state.plotW - state.setback * 2);
    const sbL = Math.max(2, state.plotL - state.setback * 2);
    const sbMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sbW, 0.05, sbL),
      new THREE.MeshLambertMaterial({ color: '#F8FAFC' })
    );
    sbMesh.position.set(cx, 0.02, cz);
    scene.add(sbMesh);

    const pickables = [];

    for (const item of state.items) {
      if (floorFilter !== 'all' && item.floor !== Number(floorFilter)) continue;
      const yBase = item.floor * 10;
      const isSelected = item.id === selectedId;
      const isRoom = item.kind === 'room';
      const geo = new THREE.BoxGeometry(item.w, item.h, item.d);
      const mat = new THREE.MeshLambertMaterial({
        color: isSelected ? '#1B4B8F' : item.color,
        transparent: isRoom,
        opacity: isRoom ? 0.55 : 0.96,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.x + item.w / 2, yBase + item.h / 2, item.z + item.d / 2);
      mesh.rotation.y = ((item.rot || 0) * Math.PI) / 180;
      mesh.userData.itemId = item.id;
      scene.add(mesh);
      pickables.push(mesh);

      if (isRoom || isSelected) {
        const edges = new THREE.EdgesGeometry(geo);
        const line = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: isSelected ? '#0F172A' : '#475569' })
        );
        mesh.add(line);
      }
    }

    if (state.roofOn && floorFilter === 'all') {
      const rooms = state.items.filter((i) => i.kind === 'room');
      if (rooms.length > 0) {
        const maxFloor = Math.max(...rooms.map((r) => r.floor));
        const topRooms = rooms.filter((r) => r.floor === maxFloor);
        const minX = Math.min(...topRooms.map((r) => r.x));
        const maxX = Math.max(...topRooms.map((r) => r.x + r.w));
        const minZ = Math.min(...topRooms.map((r) => r.z));
        const maxZ = Math.max(...topRooms.map((r) => r.z + r.d));
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(maxX - minX + 0.6, 0.5, maxZ - minZ + 0.6),
          new THREE.MeshLambertMaterial({ color: state.roofColor || '#475569', transparent: true, opacity: 0.78 })
        );
        roof.position.set((minX + maxX) / 2, (maxFloor + 1) * 10 + 0.25, (minZ + maxZ) / 2);
        scene.add(roof);
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    function handleClick(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0 && hits[0].object.userData.itemId) {
        onSelect(hits[0].object.userData.itemId);
      }
    }
    renderer.domElement.addEventListener('click', handleClick);

    let animId = null;
    function animate() {
      animId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    function handleResize() {
      if (!mount) return;
      const nextW = Math.max(260, mount.clientWidth || 340);
      const nextH = Math.max(320, mount.clientHeight || 420);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    }
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleClick);
      if (animId) window.cancelAnimationFrame(animId);
      controls.dispose();
      renderer.dispose();
    };
  }, [state, selectedId, floorFilter, cameraMode, onSelect, webglFailed]);

  if (webglFailed) {
    return (
      <div className="alert alert-info" role="status">
        3D Studio WebGL is unavailable on this device. Use the Items &amp; Settings panels to edit the room list.
      </div>
    );
  }

  return <div ref={mountRef} className="studio-canvas-mount" aria-label="Interactive 3D Studio canvas" />;
}
