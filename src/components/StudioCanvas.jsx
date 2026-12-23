import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function makeLabelSprite(title, sub) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 76, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 18), 128, 36);

  if (sub) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(sub, 128, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 2.0, 1);
  return sprite;
}

function addFurnitureGroup(group, item, matBody) {
  const sub = item.subtype || (item.label || '').toLowerCase();
  const w = item.w;
  const d = item.d;
  const darkMat = new THREE.MeshLambertMaterial({ color: '#334155' });
  const whiteMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });

  if (sub.includes('bed')) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.65, d), new THREE.MeshLambertMaterial({ color: '#78350F' }));
    frame.position.set(0, 0.325, 0);
    group.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.55, d * 0.92), new THREE.MeshLambertMaterial({ color: '#F8FAFC' }));
    mattress.position.set(0, 0.9, 0.05 * d);
    group.add(mattress);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.14, d * 0.52), matBody);
    blanket.position.set(0, 1.2, d * 0.18);
    group.add(blanket);
    const head = new THREE.Mesh(new THREE.BoxGeometry(w, 2.1, 0.28), new THREE.MeshLambertMaterial({ color: '#78350F' }));
    head.position.set(0, 1.05, -d / 2 + 0.14);
    group.add(head);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.28, d * 0.2), whiteMat);
    p1.position.set(-w * 0.22, 1.3, -d * 0.28);
    const p2 = p1.clone();
    p2.position.x = w * 0.22;
    group.add(p1, p2);
    return;
  }

  if (sub.includes('sofa')) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), matBody);
    base.position.set(0, 0.5, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d * 0.26), matBody);
    back.position.set(0, 1.4, -d * 0.37);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, d), matBody);
    armL.position.set(-w / 2 + 0.22, 1.05, 0);
    const armR = armL.clone();
    armR.position.x = w / 2 - 0.22;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.28, d * 0.65), new THREE.MeshLambertMaterial({ color: '#F5E6D3' }));
    cushion.position.set(0, 1.12, d * 0.1);
    group.add(base, back, armL, armR, cushion);
    return;
  }

  if (sub.includes('dining') || sub.includes('table')) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), matBody);
    top.position.set(0, 2.2, 0);
    group.add(top);
    const legGeo = new THREE.BoxGeometry(0.22, 2.1, 0.22);
    for (const lx of [-w / 2 + 0.25, w / 2 - 0.25]) {
      for (const lz of [-d / 2 + 0.25, d / 2 - 0.25]) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 1.05, lz);
        group.add(leg);
      }
    }
    const chairGeo = new THREE.BoxGeometry(1.0, 1.4, 1.0);
    for (const cx of [-w * 0.28, w * 0.28]) {
      for (const cz of [-d / 2 - 0.55, d / 2 + 0.55]) {
        const ch = new THREE.Mesh(chairGeo, new THREE.MeshLambertMaterial({ color: '#B45309' }));
        ch.position.set(cx, 0.7, cz);
        group.add(ch);
      }
    }
    return;
  }

  if (sub.includes('counter') || sub.includes('kitchen')) {
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), new THREE.MeshLambertMaterial({ color: '#E2E8F0' }));
    cabinet.position.set(0, 1.3, 0);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), darkMat);
    slab.position.set(0, 2.71, 0);
    const sink = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.6, w * 0.3), 0.08, d * 0.58), new THREE.MeshLambertMaterial({ color: '#94A3B8' }));
    sink.position.set(w * 0.2, 2.84, 0);
    group.add(cabinet, slab, sink);
    return;
  }

  if (sub.includes('toilet')) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.52, 1.3, 12), whiteMat);
    bowl.position.set(0, 0.65, d * 0.14);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.65), whiteMat);
    tank.position.set(0, 1.35, -d * 0.26);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 12), new THREE.MeshLambertMaterial({ color: '#E2E8F0' }));
    lid.position.set(0, 1.35, d * 0.14);
    group.add(bowl, tank, lid);
    return;
  }

  if (sub.includes('bike')) {
    const wheelGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.26, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wFront = new THREE.Mesh(wheelGeo, darkMat);
    wFront.position.set(0, 0.95, d * 0.34);
    const wRear = wFront.clone();
    wRear.position.z = -d * 0.34;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, d * 0.62), new THREE.MeshLambertMaterial({ color: '#1B4B8F' }));
    body.position.set(0, 1.55, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.25, d * 0.34), darkMat);
    seat.position.set(0, 2.1, -d * 0.1);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.18), darkMat);
    bar.position.set(0, 2.45, d * 0.28);
    group.add(wFront, wRear, body, seat, bar);
    return;
  }

  // Generic fallback box
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, item.h, d), matBody);
  box.position.set(0, item.h / 2, 0);
  group.add(box);
}

/**
 * Splits a straight wall segment around any doors that overlap it so real open
 * door gaps appear in 3D.
 */
function addWallWithDoorGaps(scene, x1, z1, x2, z2, yBase, wallH, thick, wallMat, doors, isHoriz) {
  const len = isHoriz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
  if (len < 0.2) return;
  const start = isHoriz ? Math.min(x1, x2) : Math.min(z1, z2);
  const end = start + len;
  const fixed = isHoriz ? z1 : x1;

  // Find doors sitting on this wall line
  const gaps = [];
  for (const d of doors) {
    const doorFixed = isHoriz ? d.z + d.d / 2 : d.x + d.w / 2;
    if (Math.abs(doorFixed - fixed) > 0.85) continue;
    const dStart = isHoriz ? d.x : d.z;
    const dEnd = dStart + (isHoriz ? d.w : d.d);
    if (dEnd > start + 0.1 && dStart < end - 0.1) {
      gaps.push([Math.max(start, dStart), Math.min(end, dEnd)]);
    }
  }
  gaps.sort((a, b) => a[0] - b[0]);

  const segments = [];
  let cursor = start;
  for (const [g0, g1] of gaps) {
    if (g0 - cursor > 0.15) segments.push([cursor, g0]);
    cursor = Math.max(cursor, g1);
  }
  if (end - cursor > 0.15) segments.push([cursor, end]);

  const edgeMat = new THREE.LineBasicMaterial({ color: '#94A3B8' });
  for (const [s0, s1] of segments) {
    const segLen = s1 - s0;
    const geo = isHoriz
      ? new THREE.BoxGeometry(segLen, wallH, thick)
      : new THREE.BoxGeometry(thick, wallH, segLen);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(
      isHoriz ? (s0 + s1) / 2 : fixed,
      yBase + wallH / 2,
      isHoriz ? fixed : (s0 + s1) / 2
    );
    scene.add(mesh);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
  }
}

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

    const width = Math.max(280, mount.clientWidth || 340);
    const height = Math.max(360, mount.clientHeight || 520);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor('#EAF1F8', 1);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cx = state.plotW / 2;
    const cz = state.plotL / 2;
    const maxSpan = Math.max(state.plotW, state.plotL);

    // Camera automatically fitted to the house & plot size
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 500);
    const fitDist = maxSpan * (width < 520 ? 1.55 : 1.18);
    if (cameraMode === 'top') {
      camera.position.set(cx, maxSpan * 1.48, cz + 0.01);
    } else if (cameraMode === 'walk') {
      camera.position.set(cx, 5.2, state.plotL - 1.5);
    } else {
      camera.position.set(cx + fitDist * 0.68, fitDist * 0.66, cz + fitDist * 0.85);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(cx, cameraMode === 'walk' ? 4.5 : 3.2, cz);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = cameraMode === 'walk' ? Math.PI * 0.6 : Math.PI / 2 - 0.04;
    controls.minDistance = 10;
    controls.maxDistance = maxSpan * 3.2;
    controls.update();

    // Better daylight lighting
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#CBD5E1', 0.95));
    const sun = new THREE.DirectionalLight('#FFFBEB', 0.85);
    sun.position.set(maxSpan * 1.2, maxSpan * 1.8, maxSpan * 0.9);
    scene.add(sun);
    const fill = new THREE.DirectionalLight('#E0F2FE', 0.35);
    fill.position.set(-maxSpan, maxSpan * 0.8, -maxSpan);
    scene.add(fill);

    // Surrounding ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(maxSpan * 6, maxSpan * 6),
      new THREE.MeshLambertMaterial({ color: '#DDE8D8' })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, -0.32, cz);
    scene.add(ground);

    // Plot slab
    const plotMesh = new THREE.Mesh(
      new THREE.BoxGeometry(state.plotW, 0.3, state.plotL),
      new THREE.MeshLambertMaterial({ color: '#F1F5F9' })
    );
    plotMesh.position.set(cx, -0.15, cz);
    scene.add(plotMesh);

    // Road strip + dashed center line along roadSide
    const roadSide = state.roadSide || 'south';
    const roadMat = new THREE.MeshLambertMaterial({ color: '#475569' });
    const isNS = roadSide === 'north' || roadSide === 'south';
    const roadW = isNS ? state.plotW + 18 : 9;
    const roadD = isNS ? 9 : state.plotL + 18;
    const roadX = roadSide === 'west' ? -4.8 : roadSide === 'east' ? state.plotW + 4.8 : cx;
    const roadZ = roadSide === 'north' ? -4.8 : roadSide === 'south' ? state.plotL + 4.8 : cz;
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.2, roadD), roadMat);
    roadMesh.position.set(roadX, -0.21, roadZ);
    scene.add(roadMesh);

    // Dashed white centerline
    const dashCount = 6;
    const dashMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
    for (let i = 0; i < dashCount; i += 1) {
      const offset = -((dashCount - 1) * 5) / 2 + i * 5;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? 2.4 : 0.25, 0.22, isNS ? 0.25 : 2.4),
        dashMat
      );
      dash.position.set(isNS ? cx + offset : roadX, -0.2, isNS ? roadZ : cz + offset);
      scene.add(dash);
    }

    const pickables = [];
    const wallH = cameraMode === 'top' ? 2.4 : 7.8;
    const baseWallMat = new THREE.MeshLambertMaterial({ color: state.wallColor || '#F5F2EB' });
    const highlightMat = new THREE.MeshLambertMaterial({ color: '#93C5FD' });

    const allDoors = state.items.filter((i) => i.kind === 'door');

    for (const item of state.items) {
      if (floorFilter !== 'all' && item.floor !== Number(floorFilter)) continue;
      const yBase = item.floor * 10;
      const isSelected = item.id === selectedId;
      const cxItem = item.x + item.w / 2;
      const czItem = item.z + item.d / 2;

      if (item.kind === 'room') {
        // Floor tile with distinct color per room
        const floorGeo = new THREE.BoxGeometry(item.w, 0.22, item.d);
        const floorMesh = new THREE.Mesh(
          floorGeo,
          new THREE.MeshLambertMaterial({ color: isSelected ? '#BFDBFE' : item.color })
        );
        floorMesh.position.set(cxItem, yBase + 0.11, czItem);
        floorMesh.userData.itemId = item.id;
        scene.add(floorMesh);
        pickables.push(floorMesh);

        // Selection outline
        if (isSelected) {
          floorMesh.add(
            new THREE.LineSegments(
              new THREE.EdgesGeometry(floorGeo),
              new THREE.LineBasicMaterial({ color: '#1B4B8F' })
            )
          );
        }

        // Real 4 walls with thickness + open door gaps
        const floorDoors = allDoors.filter((d) => d.floor === item.floor);
        const wm = isSelected ? highlightMat : baseWallMat;
        const thick = 0.42;
        addWallWithDoorGaps(scene, item.x, item.z, item.x + item.w, item.z, yBase, wallH, thick, wm, floorDoors, true);
        addWallWithDoorGaps(scene, item.x, item.z + item.d, item.x + item.w, item.z + item.d, yBase, wallH, thick, wm, floorDoors, true);
        addWallWithDoorGaps(scene, item.x, item.z, item.x, item.z + item.d, yBase, wallH, thick, wm, floorDoors, false);
        addWallWithDoorGaps(scene, item.x + item.w, item.z, item.x + item.w, item.z + item.d, yBase, wallH, thick, wm, floorDoors, false);

        // Room name + dimension label
        const sprite = makeLabelSprite(item.label, `${item.w}×${item.d} ft`);
        if (sprite) {
          sprite.position.set(cxItem, yBase + (cameraMode === 'top' ? 3.2 : 3.8), czItem);
          scene.add(sprite);
        }
        continue;
      }

      if (item.kind === 'stairs') {
        const group = new THREE.Group();
        group.position.set(cxItem, yBase, czItem);
        const steps = 8;
        const stepD = item.d / steps;
        const stepMat = new THREE.MeshLambertMaterial({ color: isSelected ? '#93C5FD' : '#CBD5E1' });
        for (let i = 0; i < steps; i += 1) {
          const sh = (9 / steps) * (i + 1);
          const step = new THREE.Mesh(new THREE.BoxGeometry(item.w * 0.9, sh, stepD * 0.96), stepMat);
          step.position.set(0, sh / 2, -item.d / 2 + stepD * (i + 0.5));
          step.userData.itemId = item.id;
          group.add(step);
          pickables.push(step);
        }
        scene.add(group);
        const sp = makeLabelSprite(item.label, `${item.w}×${item.d} ft`);
        if (sp) {
          sp.position.set(cxItem, yBase + 6.5, czItem);
          scene.add(sp);
        }
        continue;
      }

      if (item.kind === 'window') {
        const group = new THREE.Group();
        group.position.set(cxItem, yBase + (cameraMode === 'top' ? 1.5 : 4.2), czItem);
        group.rotation.y = ((item.rot || 0) * Math.PI) / 180;
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(item.w, Math.min(3.5, wallH * 0.8), item.d),
          new THREE.MeshLambertMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.78 })
        );
        glass.userData.itemId = item.id;
        const frame = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(item.w + 0.15, Math.min(3.6, wallH * 0.82), item.d + 0.15)),
          new THREE.LineBasicMaterial({ color: '#0F172A' })
        );
        group.add(glass, frame);
        scene.add(group);
        pickables.push(glass);
        continue;
      }

      if (item.kind === 'door') {
        // Subtle threshold + frame (open gap is already cut in the wall!)
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(item.w, 0.25, item.d + 0.25),
          new THREE.MeshLambertMaterial({ color: isSelected ? '#F59E0B' : '#1B4B8F' })
        );
        frame.position.set(cxItem, yBase + 0.125, czItem);
        frame.userData.itemId = item.id;
        scene.add(frame);
        pickables.push(frame);
        continue;
      }

      if (item.kind === 'furniture') {
        const group = new THREE.Group();
        group.position.set(cxItem, yBase + 0.22, czItem);
        group.rotation.y = ((item.rot || 0) * Math.PI) / 180;
        const bodyMat = new THREE.MeshLambertMaterial({ color: isSelected ? '#1B4B8F' : item.color });
        addFurnitureGroup(group, item, bodyMat);
        group.traverse((child) => {
          if (child.isMesh) {
            child.userData.itemId = item.id;
            pickables.push(child);
          }
        });
        scene.add(group);
        continue;
      }

      // Parking, compound wall, etc.
      const geo = new THREE.BoxGeometry(item.w, item.h, item.d);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color: isSelected ? '#93C5FD' : item.color })
      );
      mesh.position.set(cxItem, yBase + item.h / 2, czItem);
      mesh.rotation.y = ((item.rot || 0) * Math.PI) / 180;
      mesh.userData.itemId = item.id;
      scene.add(mesh);
      pickables.push(mesh);
    }

    // Optional roof (OFF by default)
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
          new THREE.BoxGeometry(maxX - minX + 1.0, 0.5, maxZ - minZ + 1.0),
          new THREE.MeshLambertMaterial({
            color: state.roofColor || '#475569',
            transparent: true,
            opacity: 0.72,
          })
        );
        roof.position.set((minX + maxX) / 2, maxFloor * 10 + wallH + 0.25, (minZ + maxZ) / 2);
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
      const nextW = Math.max(280, mount.clientWidth || 340);
      const nextH = Math.max(360, mount.clientHeight || 520);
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
