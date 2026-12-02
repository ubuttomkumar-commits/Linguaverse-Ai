import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { GameRealmId } from '../../domain/learningGameEngine';
import type { HydratedWorldRealm } from '../../domain/learningWorldEngine';

interface LearningWorld3DCanvasProps {
  realms: HydratedWorldRealm[];
  selectedRealmId: GameRealmId;
  onSelectRealm: (realmId: GameRealmId) => void;
  onFallbackTo2D: (reason: string) => void;
}

/**
 * Generates a tileable grayscale procedural stone/terrain micro-relief bump texture.
 */
function createStoneBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i += 1) {
      const x = (i * 53) % 128;
      const y = (i * 97) % 128;
      const r = 2 + (i % 5);
      const shade = 105 + ((i * 29) % 50);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Builds a multi-part composite 3D architectural island group (5–9 distinct parts per realm)
 * with tapered floating rock underside, beveled top terrace, unique realm landmark, and star beacons.
 */
function buildCompositeRealmIsland(
  realm: HydratedWorldRealm,
  bumpMap: THREE.CanvasTexture
): { group: THREE.Group; hitMesh: THREE.Mesh; beaconMesh: THREE.Mesh; ringMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(realm.position3D.x, realm.position3D.y, realm.position3D.z);

  const primaryColor = new THREE.Color(realm.primaryColorHex);
  const accentColor = new THREE.Color(realm.accentColorHex);

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x1c2847,
    roughness: 0.88,
    metalness: 0.08,
    bumpMap,
    bumpScale: 0.14,
  });

  const terraceMat = new THREE.MeshStandardMaterial({
    color: primaryColor.clone().multiplyScalar(0.55),
    roughness: 0.62,
    metalness: 0.15,
    bumpMap,
    bumpScale: 0.06,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.24,
    metalness: 0.55,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: primaryColor,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.2,
  });

  // 1. Tapered rock underside (floating sky island silhouette)
  const underside = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.6, 8), rockMat);
  underside.rotation.x = Math.PI;
  underside.position.y = -1.8;
  group.add(underside);

  // 2. Stepped island deck + upper terrace (offset >= 0.04 on Y to avoid Z-fighting)
  const baseDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.25, 0.55, 10), rockMat);
  baseDeck.position.y = 0.25;
  group.add(baseDeck);

  const topTerrace = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 0.26, 10), terraceMat);
  topTerrace.position.y = 0.66;
  group.add(topTerrace);

  // 3. Selection / highlight ring around the island + Orbital Mastery Progress Ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.4,
  });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.08, 8, 32), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.62;
  group.add(ringMesh);

  // Orbital Mastery Progress Arc scaled cleanly from real D1 realm stars/accuracy
  const progressRatio = Math.max(
    0.16,
    Math.min(
      1,
      realm.progress.starsEarned > 0
        ? realm.progress.starsEarned / 3
        : realm.progress.bestAccuracyPercent / 100
    )
  );
  const progressRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: primaryColor,
    emissiveIntensity: realm.progress.starsEarned > 0 ? 1.15 : 0.45,
    roughness: 0.22,
    metalness: 0.35,
  });
  const progressArc = new THREE.Mesh(
    new THREE.TorusGeometry(4.18, 0.065, 8, 36, Math.PI * 2 * progressRatio),
    progressRingMat
  );
  progressArc.rotation.x = Math.PI / 2;
  progressArc.rotation.z = -Math.PI / 2;
  progressArc.position.y = 0.86;
  group.add(progressArc);

  // Luminous Sky Beacon Aura Spire above the island center
  const beaconAuraMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: realm.progress.starsEarned > 0 ? 0.26 : 0.14,
    depthWrite: false,
  });
  const beaconAura = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.62, 5.4, 12, 1, true), beaconAuraMat);
  beaconAura.position.y = 3.5;
  group.add(beaconAura);

  // 4. Unique multi-part architectural landmark per realm (3-6 parts each)
  const landmark = new THREE.Group();
  landmark.position.y = 0.8;

  switch (realm.landmarkType) {
    case 'lighthouse': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 0.6, 8), rockMat);
      base.position.y = 0.3;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 2.5, 10), trimMat);
      shaft.position.y = 1.85;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.55, 8), beaconMat);
      lantern.position.y = 3.35;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.7, 8), rockMat);
      roof.position.y = 3.95;
      landmark.add(base, shaft, lantern, roof);
      break;
    }
    case 'viaduct': {
      for (const offset of [-1.2, 0, 1.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 0.55), rockMat);
        pillar.position.set(offset, 1.05, 0);
        landmark.add(pillar);
      }
      const span = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.38, 0.72), trimMat);
      span.position.y = 2.25;
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), beaconMat);
      crest.position.y = 3.05;
      landmark.add(span, crest);
      break;
    }
    case 'acoustic_grove': {
      const positions = [
        [-1.1, 0.6],
        [1.0, -0.5],
        [0, 0.2],
      ];
      positions.forEach(([x, z], idx) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.4 + idx * 0.25, 6), rockMat);
        trunk.position.set(x, 0.7 + idx * 0.12, z);
        const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 + idx * 0.12, 0), trimMat);
        canopy.position.set(x, 1.65 + idx * 0.25, z);
        landmark.add(trunk, canopy);
      });
      const soundRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 24), beaconMat);
      soundRing.position.y = 2.75;
      landmark.add(soundRing);
      break;
    }
    case 'plaza_towers': {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6, 0.8), rockMat);
      t1.position.set(-0.9, 1.3, -0.3);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), trimMat);
      t2.position.set(0.2, 1.6, 0.3);
      const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.0, 0.7), rockMat);
      t3.position.set(1.2, 1.0, -0.4);
      const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.35), beaconMat);
      skyBridge.position.set(-0.35, 2.1, 0);
      landmark.add(t1, t2, t3, skyBridge);
      break;
    }
    case 'summit_beacon': {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.1, 6), rockMat);
      peak.position.y = 1.55;
      const shoulder = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.9, 6), terraceMat);
      shoulder.position.set(-0.95, 0.95, 0.55);
      const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.52), beaconMat);
      spire.position.y = 3.55;
      landmark.add(peak, shoulder, spire);
      break;
    }
    case 'orbital_observatory': {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.2, 12), rockMat);
      pedestal.position.y = 0.6;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        trimMat
      );
      dome.position.y = 1.2;
      const orbitA = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.07, 8, 28), beaconMat);
      orbitA.position.y = 2.0;
      orbitA.rotation.x = Math.PI / 3;
      const orbitB = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.07, 8, 28), trimMat);
      orbitB.position.y = 2.0;
      orbitB.rotation.y = Math.PI / 3;
      landmark.add(pedestal, dome, orbitA, orbitB);
      break;
    }
    case 'story_pavilion': {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.35, 8), rockMat);
      plinth.position.y = 0.18;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2 + Math.PI / 4;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.7, 8), trimMat);
        col.position.set(Math.cos(angle) * 1.1, 1.15, Math.sin(angle) * 1.1);
        landmark.add(col);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.0, 8), terraceMat);
      roof.position.y = 2.45;
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), beaconMat);
      finial.position.y = 3.25;
      landmark.add(plinth, roof, finial);
      break;
    }
    case 'citadel_castle': {
      const keep = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.5, 1.7), rockMat);
      keep.position.y = 1.25;
      const corners = [
        [-1.05, -1.05],
        [1.05, -1.05],
        [-1.05, 1.05],
        [1.05, 1.05],
      ];
      for (const [cx, cz] of corners) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.0, 8), trimMat);
        turret.position.set(cx, 1.5, cz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 8), beaconMat);
        cap.position.set(cx, 3.35, cz);
        landmark.add(turret, cap);
      }
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), beaconMat);
      crown.position.y = 3.6;
      landmark.add(keep, crown);
      break;
    }
  }

  group.add(landmark);

  // 5. Floating star crystals reflecting earned stars (0..3)
  const starsEarned = Math.min(3, Math.max(0, realm.progress.starsEarned));
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.5,
  });
  for (let s = 0; s < starsEarned; s += 1) {
    const angle = (s * Math.PI * 2) / 3;
    const starMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), starMat);
    starMesh.position.set(Math.cos(angle) * 2.1, 4.4, Math.sin(angle) * 2.1);
    group.add(starMesh);
  }

  // 6. Invisible generous raycast target volume for crisp clicking
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 5.2, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 1.8;
  hitMesh.userData = { realmId: realm.id };
  group.add(hitMesh);

  // Reference beacon mesh for subtle animation
  const beaconMesh = landmark.children[landmark.children.length - 1] as THREE.Mesh;

  return { group, hitMesh, beaconMesh, ringMesh };
}

export function LearningWorld3DCanvas({
  realms,
  selectedRealmId,
  onSelectRealm,
  onFallbackTo2D,
}: LearningWorld3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectRealm);
  const onFallbackRef = useRef(onFallbackTo2D);
  const selectedIdRef = useRef<GameRealmId>(selectedRealmId);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const focusTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.5, 0));
  const ringMapRef = useRef<Map<GameRealmId, THREE.Mesh>>(new Map());

  onSelectRef.current = onSelectRealm;
  onFallbackRef.current = onFallbackTo2D;
  selectedIdRef.current = selectedRealmId;

  useEffect(() => {
    const found = realms.find((r) => r.id === selectedRealmId);
    if (found) {
      focusTargetRef.current.set(
        found.position3D.x * 0.45,
        found.position3D.y * 0.4 + 0.8,
        found.position3D.z * 0.45
      );
    }
    ringMapRef.current.forEach((ring, id) => {
      const mat = ring.material as THREE.MeshStandardMaterial;
      const isSelected = id === selectedRealmId;
      mat.emissiveIntensity = isSelected ? 1.45 : 0.35;
      ring.scale.setScalar(isSelected ? 1.07 : 1.0);
    });
    requestRenderRef.current?.();
  }, [selectedRealmId, realms]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      onFallbackRef.current('webgl_init_failed');
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.innerHTML = '';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyBg = new THREE.Color('#071029');
    scene.background = skyBg;
    scene.fog = new THREE.FogExp2('#071029', 0.0115);

    // Studio PBR environment reflections via RoomEnvironment on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 520),
      0.5,
      180
    );

    // Warm key directional light + cool sky/ground Hemisphere fill
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(22, 34, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.camera.left = -28;
      keyLight.shadow.camera.right = 28;
      keyLight.shadow.camera.top = 28;
      keyLight.shadow.camera.bottom = -28;
    }
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.15);
    scene.add(hemiLight);

    // Subtle ocean/cloud floor plane far below islands for depth cues
    const seaGeo = new THREE.CircleGeometry(95, 36);
    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x091636,
      roughness: 0.72,
      metalness: 0.2,
    });
    const seaPlane = new THREE.Mesh(seaGeo, seaMat);
    seaPlane.rotation.x = -Math.PI / 2;
    seaPlane.position.y = -5.5;
    scene.add(seaPlane);

    // Instanced starlight motes across the sky dome (single draw call)
    const starCount = 120;
    const starGeo = new THREE.OctahedronGeometry(0.12, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const starInstanced = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i += 1) {
      const angle = (i / starCount) * Math.PI * 2 * 3.7;
      const radius = 26 + (i % 7) * 5.2;
      dummy.position.set(
        Math.cos(angle) * radius,
        6 + ((i * 13) % 24),
        Math.sin(angle) * radius
      );
      const scale = 0.7 + ((i * 7) % 8) * 0.1;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      starInstanced.setMatrixAt(i, dummy.matrix);
    }
    starInstanced.instanceMatrix.needsUpdate = true;
    scene.add(starInstanced);

    // Build all 8 composite realm islands
    const bumpMap = createStoneBumpTexture();
    const interactables: THREE.Object3D[] = [];
    const beacons: THREE.Mesh[] = [];
    const realmById = new Map<GameRealmId, HydratedWorldRealm>();
    ringMapRef.current.clear();

    for (const realm of realms) {
      realmById.set(realm.id, realm);
      const built = buildCompositeRealmIsland(realm, bumpMap);
      scene.add(built.group);
      interactables.push(built.hitMesh);
      beacons.push(built.beaconMesh);
      ringMapRef.current.set(realm.id, built.ringMesh);
    }

    // Build curved glowing sky-bridges between connected realms (deduplicated)
    const drawnEdges = new Set<string>();
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.3,
    });
    for (const realm of realms) {
      for (const targetId of realm.connectedTo) {
        const edgeKey = [realm.id, targetId].sort().join('--');
        if (drawnEdges.has(edgeKey)) continue;
        drawnEdges.add(edgeKey);
        const target = realmById.get(targetId);
        if (!target) continue;
        const p1 = new THREE.Vector3(realm.position3D.x, realm.position3D.y + 0.5, realm.position3D.z);
        const p2 = new THREE.Vector3(target.position3D.x, target.position3D.y + 0.5, target.position3D.z);
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        mid.y += 1.4;
        const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.08, 6, false), bridgeMat);
        scene.add(tube);
      }
    }

    // Initial selection ring state
    ringMapRef.current.forEach((ring, id) => {
      const mat = ring.material as THREE.MeshStandardMaterial;
      const isSelected = id === selectedIdRef.current;
      mat.emissiveIntensity = isSelected ? 1.45 : 0.35;
      ring.scale.setScalar(isSelected ? 1.07 : 1.0);
    });

    // Camera orbit parameters & scratch vectors (zero per-frame allocations)
    let yaw = 0.06;
    let pitch = 0.48;
    let distance = 44;
    const currentTarget = new THREE.Vector3(1.2, 1.0, 0.4);
    const desiredCamPos = new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const updateCameraImmediate = () => {
      const horiz = Math.cos(pitch) * distance;
      desiredCamPos.set(
        currentTarget.x + Math.sin(yaw) * horiz,
        currentTarget.y + Math.sin(pitch) * distance,
        currentTarget.z + Math.cos(yaw) * horiz
      );
      camera.position.copy(desiredCamPos);
      camera.lookAt(currentTarget);
    };
    updateCameraImmediate();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Software WebGL fence-synced on-demand renderer (never stalls Headless Chromium)
    let disposed = false;
    let rafId = 0;
    let renderScheduled = false;
    let lastTime = performance.now();

    const afterDraw = (onReady: () => void) => {
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED) {
              gl2.deleteSync(sync);
              onReady();
              return;
            }
            if (status === gl2.WAIT_FAILED) {
              gl2.deleteSync(sync);
              onReady();
              return;
            }
            rafId = requestAnimationFrame(poll);
          };
          rafId = requestAnimationFrame(poll);
          return;
        }
      }
      rafId = requestAnimationFrame(onReady);
    };

    const renderOnce = () => {
      if (disposed) return;
      renderScheduled = false;
      currentTarget.lerp(focusTargetRef.current, isSoftwareGl ? 1 : 0.08);
      updateCameraImmediate();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (disposed || renderScheduled) return;
      renderScheduled = true;
      if (isSoftwareGl) {
        rafId = requestAnimationFrame(() => {
          renderOnce();
          afterDraw(() => {});
        });
      } else {
        rafId = requestAnimationFrame(renderOnce);
      }
    };
    requestRenderRef.current = requestRender;

    // Initial render immediately
    renderOnce();

    // Smooth GPU loop only on real hardware GPUs
    const animateGpu = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const damp = 1 - Math.exp(-5.5 * dt);
      currentTarget.lerp(focusTargetRef.current, damp);
      for (let i = 0; i < beacons.length; i += 1) {
        beacons[i].rotation.y += dt * 0.45;
      }
      updateCameraImmediate();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animateGpu);
    };

    if (!isSoftwareGl) {
      rafId = requestAnimationFrame(animateGpu);
    }

    // Pointer drag orbit & click raycasting on interactables only
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      startX = e.clientX;
      startY = e.clientY;
      yaw -= dx * 0.006;
      pitch = Math.max(0.22, Math.min(1.12, pitch + dy * 0.005));
      if (isSoftwareGl) requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      renderer.domElement.style.cursor = 'grab';
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData?.realmId as GameRealmId | undefined;
          if (hitId) {
            onSelectRef.current(hitId);
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = Math.max(22, Math.min(54, distance + e.deltaY * 0.02));
      if (isSoftwareGl) requestRender();
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onFallbackRef.current('webgl_context_lost');
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 520);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl) requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      requestRenderRef.current = null;
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      envTarget.dispose();
      pmrem.dispose();
      bumpMap.dispose();
      renderer.dispose();
    };
  }, [realms]);

  return (
    <div
      ref={mountRef}
      data-testid="world-3d-canvas-mount"
      className="h-full w-full"
      aria-label="Interactive 3D Learning Universe"
    />
  );
}
