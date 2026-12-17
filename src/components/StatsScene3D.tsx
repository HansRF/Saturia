import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface StatPillarDatum {
  id: string;
  label: string;
  shortLabel: string;
  value: number; // 0..100
  displayValue: string;
  problemSolved: string;
  detail: string;
  colorHex: string;
}

interface StatsScene3DProps {
  title: string;
  subtitle: string;
  pillars: StatPillarDatum[];
  selectedPillarId?: string;
  onSelectPillar?: (id: string) => void;
  heightClass?: string;
  darkBackdrop?: boolean;
}

export function StatsScene3D({
  title,
  subtitle,
  pillars,
  selectedPillarId,
  onSelectPillar,
  heightClass = 'h-[360px] sm:h-[400px]',
  darkBackdrop = false,
}: StatsScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pillarsRef = useRef(pillars);
  const selectedIdRef = useRef(selectedPillarId);
  const onSelectRef = useRef(onSelectPillar);

  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    pillarsRef.current = pillars;
  }, [pillars]);

  useEffect(() => {
    selectedIdRef.current = selectedPillarId;
  }, [selectedPillarId]);

  useEffect(() => {
    onSelectRef.current = onSelectPillar;
  }, [onSelectPillar]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isMobile = window.innerWidth < 768;
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      setWebglReady(false);
      return;
    }

    const isSoftwareGl = (() => {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
      const gpu = String(probeGl.getParameter(param));
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = mount.clientWidth || 560;
    const height = mount.clientHeight || 380;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 3.1, 7.6);
    camera.lookAt(0, 1.0, 0);

    // Three-point studio lighting
    const hemi = new THREE.HemisphereLight(0xf3e8ff, 0x2e1065, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff6ed, 1.75);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = !isSoftwareGl && !isMobile;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x8b5cf6, 2.0, 18);
    rimLight.position.set(-4.5, 3.5, -3.5);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xf97316, 1.5, 14);
    warmFill.position.set(4.0, 1.5, 3.2);
    scene.add(warmFill);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Grounded architectural pedestal + radial soft shadow
    const baseOuterMat = new THREE.MeshStandardMaterial({
      color: darkBackdrop ? 0x251b47 : 0xede9fe,
      metalness: 0.25,
      roughness: 0.45,
    });
    const baseInnerMat = new THREE.MeshStandardMaterial({
      color: darkBackdrop ? 0x171329 : 0xffffff,
      metalness: 0.15,
      roughness: 0.35,
    });

    const pedestalLower = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.65, 0.22, 48), baseOuterMat);
    pedestalLower.position.y = -0.14;
    pedestalLower.receiveShadow = true;
    stageGroup.add(pedestalLower);

    const pedestalTop = new THREE.Mesh(new THREE.CylinderGeometry(3.22, 3.3, 0.08, 48), baseInnerMat);
    pedestalTop.position.y = 0.0;
    pedestalTop.receiveShadow = true;
    stageGroup.add(pedestalTop);

    // Subtle concentric calibration rings on stage
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      metalness: 0.7,
      roughness: 0.25,
      transparent: true,
      opacity: 0.45,
    });
    const stageRing = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.018, 12, 72), ringMat);
    stageRing.rotation.x = Math.PI / 2;
    stageRing.position.y = 0.05;
    stageGroup.add(stageRing);

    // Orbiting telemetry halo ring around the bars
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.85,
      roughness: 0.2,
      transparent: true,
      opacity: 0.72,
    });
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.02, 12, 84), haloMat);
    haloRing.rotation.x = Math.PI / 2.28;
    haloRing.position.y = 1.65;
    stageGroup.add(haloRing);

    // Build 4 composite multi-part metric pillars (base socket, main hexagonal/beveled shaft, metallic collar, floating cap gem)
    const count = Math.max(1, pillarsRef.current.length);
    const spacing = 1.48;
    const startX = -((count - 1) * spacing) / 2;

    interface PillarRig {
      id: string;
      group: THREE.Group;
      shaft: THREE.Mesh;
      cap: THREE.Mesh;
      beacon: THREE.Mesh;
      ring: THREE.Mesh;
      shaftMat: THREE.MeshPhysicalMaterial;
      currentHeight: number;
    }

    const rigs: PillarRig[] = [];
    const raycastTargets: THREE.Object3D[] = [];

    // Beveled rounded-square prism shape extruded for crisp studio reflections
    const barShape = new THREE.Shape();
    const hw = 0.36;
    const r = 0.09;
    barShape.moveTo(-hw + r, -hw);
    barShape.lineTo(hw - r, -hw);
    barShape.quadraticCurveTo(hw, -hw, hw, -hw + r);
    barShape.lineTo(hw, hw - r);
    barShape.quadraticCurveTo(hw, hw, hw - r, hw);
    barShape.lineTo(-hw + r, hw);
    barShape.quadraticCurveTo(-hw, hw, -hw, hw - r);
    barShape.lineTo(-hw, -hw + r);
    barShape.quadraticCurveTo(-hw, -hw, -hw + r, -hw);

    const shaftGeo = new THREE.ExtrudeGeometry(barShape, {
      depth: 1,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 3,
      steps: 1,
    });
    shaftGeo.rotateX(-Math.PI / 2); // Extrude upwards along +Y from y=0 to y=1

    const socketMat = new THREE.MeshStandardMaterial({
      color: darkBackdrop ? 0x3b0764 : 0xddd6fe,
      metalness: 0.45,
      roughness: 0.3,
    });

    const metallicTrimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.9,
      roughness: 0.16,
    });

    pillarsRef.current.forEach((p, idx) => {
      const g = new THREE.Group();
      const x = startX + idx * spacing;
      const z = idx % 2 === 0 ? 0.18 : -0.18;
      g.position.set(x, 0.04, z);

      // Base socket
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.14, 24), socketMat);
      socket.position.y = 0.07;
      socket.receiveShadow = true;
      g.add(socket);

      // Selection ring around socket
      const selRingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(p.colorHex),
        metalness: 0.7,
        roughness: 0.25,
      });
      const selRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 12, 32), selRingMat);
      selRing.rotation.x = Math.PI / 2;
      selRing.position.y = 0.04;
      g.add(selRing);

      // Main extruded shaft (unit height, scaled dynamically)
      const shaftMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(p.colorHex),
        metalness: 0.28,
        roughness: 0.2,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.y = 0.14;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      shaft.userData = { pillarId: p.id };
      g.add(shaft);
      raycastTargets.push(shaft);

      // Metallic crown cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.76), metallicTrimMat);
      cap.position.y = 1.2;
      cap.userData = { pillarId: p.id };
      g.add(cap);
      raycastTargets.push(cap);

      // Floating beacon gem above pillar
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(p.colorHex),
          emissive: new THREE.Color(p.colorHex),
          emissiveIntensity: 0.28,
          metalness: 0.65,
          roughness: 0.18,
        }),
      );
      beacon.position.y = 1.5;
      beacon.userData = { pillarId: p.id };
      g.add(beacon);
      raycastTargets.push(beacon);

      stageGroup.add(g);
      rigs.push({
        id: p.id,
        group: g,
        shaft,
        cap,
        beacon,
        ring: selRing,
        shaftMat,
        currentHeight: 0.35,
      });
    });

    // Instanced subtle background data particles
    const dotCount = isMobile ? 16 : 28;
    const dotGeo = new THREE.OctahedronGeometry(0.045, 0);
    const dotMat = new THREE.MeshStandardMaterial({ color: 0xc4b5fd, metalness: 0.4, roughness: 0.3 });
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, dotCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dotCount; i++) {
      const ang = (i / dotCount) * Math.PI * 2;
      const rad = 3.6 + (i % 3) * 0.45;
      dummy.position.set(Math.cos(ang) * rad, 0.4 + (i % 6) * 0.42, Math.sin(ang) * rad * 0.65 - 0.3);
      dummy.scale.setScalar(0.65 + (i % 3) * 0.25);
      dummy.updateMatrix();
      dots.setMatrixAt(i, dummy.matrix);
      dots.setColorAt(i, new THREE.Color(i % 2 === 0 ? 0xfb923c : 0x8b5cf6));
    }
    dots.computeBoundingSphere();
    stageGroup.add(dots);

    // Pointer hover parallax & click/hover raycasting
    let targetRotY = 0;
    let targetRotX = 0;
    let localHovered: string | null = null;
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    let lastHoverCheck = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetRotY = nx * 0.24;
      targetRotX = ny * 0.08;

      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      pointerNdc.set(nx, ny);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      const hitId = hits.length > 0 ? String(hits[0].object.userData?.pillarId ?? '') : null;
      if (hitId !== localHovered) {
        localHovered = hitId || null;
        setHoveredId(localHovered);
        renderer.domElement.style.cursor = localHovered ? 'pointer' : 'grab';
      }
    };

    const onPointerLeave = () => {
      targetRotY = 0;
      targetRotX = 0;
      localHovered = null;
      setHoveredId(null);
      renderer.domElement.style.cursor = 'grab';
    };

    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0 && hits[0].object.userData?.pillarId) {
        onSelectRef.current?.(String(hits[0].object.userData.pillarId));
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 560;
      const h = mount.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const currentPillars = pillarsRef.current;

      rigs.forEach((rig, idx) => {
        const datum = currentPillars.find((d) => d.id === rig.id) ?? currentPillars[idx];
        const targetH = datum ? Math.max(0.35, (datum.value / 100) * 2.55) : 1.0;

        rig.currentHeight = reducedMotion
          ? targetH
          : THREE.MathUtils.damp(rig.currentHeight, targetH, 6.5, dt);

        rig.shaft.scale.y = rig.currentHeight;
        rig.cap.position.y = 0.14 + rig.currentHeight + 0.06;
        const bob = reducedMotion ? 0 : Math.sin(elapsed * 1.8 + idx * 0.9) * 0.07;
        rig.beacon.position.y = rig.cap.position.y + 0.28 + bob;
        if (!reducedMotion) {
          rig.beacon.rotation.y += dt * 1.1;
        }

        const isActive = selectedIdRef.current === rig.id || localHovered === rig.id;
        const targetScale = isActive ? 1.1 : 1.0;
        const nextScale = reducedMotion ? targetScale : THREE.MathUtils.damp(rig.group.scale.x, targetScale, 8, dt);
        rig.group.scale.set(nextScale, 1, nextScale);
        rig.ring.scale.setScalar(isActive ? 1.12 : 1.0);
        rig.shaftMat.emissive.set(datum ? datum.colorHex : '#6D28D9');
        rig.shaftMat.emissiveIntensity = isActive ? 0.22 : 0.04;
      });

      if (!reducedMotion) {
        haloRing.rotation.z += dt * 0.35;
        dots.rotation.y -= dt * 0.06;
        stageGroup.rotation.y = THREE.MathUtils.damp(stageGroup.rotation.y, targetRotY, 4.5, dt);
        stageGroup.rotation.x = THREE.MathUtils.damp(stageGroup.rotation.x, -targetRotX, 4.5, dt);
      }

      renderer.render(scene, camera);

      if (reducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      envTex.dispose();
      renderer.dispose();
    };
  }, [reducedMotion, darkBackdrop]);

  const activeDatum =
    pillars.find((p) => p.id === (hoveredId ?? selectedPillarId)) ?? pillars[0];

  if (!webglReady) {
    return (
      <div
        className={`rounded-2xl border p-6 space-y-4 ${
          darkBackdrop ? 'border-white/15 bg-[#1E1438] text-white' : 'border-[#EDE9FE] bg-white text-[#171329]'
        }`}
      >
        <div>
          <p className="font-display text-base font-bold">{title}</p>
          <p className={`text-xs ${darkBackdrop ? 'text-purple-200' : 'text-[#77748A]'}`}>{subtitle}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {pillars.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPillar?.(p.id)}
              className="rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] p-3 text-left text-[#171329]"
            >
              <p className="text-xs font-semibold text-[#77748A]">{p.shortLabel}</p>
              <p className="mt-1 font-display text-xl font-extrabold tabular-nums" style={{ color: p.colorHex }}>
                {p.displayValue}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col">
      {/* Top concise HUD bar (solid/translucent RGBA without backdrop-blur over WebGL) */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-2 pb-2">
        <div>
          <p className={`font-display text-sm font-bold ${darkBackdrop ? 'text-white' : 'text-[#171329]'}`}>
            {title}
          </p>
          <p className={`text-xs ${darkBackdrop ? 'text-purple-200/80' : 'text-[#77748A]'}`}>{subtitle}</p>
        </div>
        {activeDatum && (
          <div
            className={`rounded-xl border px-3 py-1.5 text-right ${
              darkBackdrop
                ? 'border-white/15 bg-[#171329]/95 text-white'
                : 'border-[#EDE9FE] bg-white text-[#171329]'
            }`}
          >
            <p className="text-[11px] font-medium text-[#77748A]">{activeDatum.label}</p>
            <p className="font-mono text-sm font-bold tabular-nums" style={{ color: activeDatum.colorHex }}>
              {activeDatum.displayValue}
            </p>
          </div>
        )}
      </div>

      {/* Interactive 3D Viewport */}
      <div
        ref={containerRef}
        className={`${heightClass} w-full select-none`}
        aria-label="Visualisasi statistik 3D interaktif dampak operasional SATURIA"
      />

      {/* Interactive Pillar Selector Strip docked cleanly below canvas */}
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {pillars.map((p) => {
          const isSelected = (hoveredId ?? selectedPillarId ?? pillars[0]?.id) === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPillar?.(p.id)}
              className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                isSelected
                  ? darkBackdrop
                    ? 'border-[#FB923C] bg-[#3B0764] text-white'
                    : 'border-[#6D28D9] bg-[#EDE9FE]/60 text-[#171329]'
                  : darkBackdrop
                    ? 'border-white/15 bg-white/5 text-purple-100 hover:bg-white/10'
                    : 'border-[#EDE9FE] bg-white text-[#171329] hover:border-[#8B5CF6]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold opacity-80">{p.shortLabel}</span>
                <span className="font-mono text-xs font-bold tabular-nums" style={{ color: p.colorHex }}>
                  {p.displayValue}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] opacity-70">{p.problemSolved}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
