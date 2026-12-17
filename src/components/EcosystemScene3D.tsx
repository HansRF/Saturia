import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MODULE_NODES = [
  { label: 'Produktivitas', color: 0x6d28d9, angle: 0, radius: 2.35, yOffset: 0.45 },
  { label: 'Operasional', color: 0xf97316, angle: Math.PI / 3, radius: 2.45, yOffset: -0.35 },
  { label: 'Keuangan', color: 0x8b5cf6, angle: (2 * Math.PI) / 3, radius: 2.25, yOffset: 0.55 },
  { label: 'Inventaris', color: 0xfb923c, angle: Math.PI, radius: 2.45, yOffset: -0.45 },
  { label: 'Jejaring Mitra', color: 0x6d28d9, angle: (4 * Math.PI) / 3, radius: 2.35, yOffset: 0.35 },
  { label: 'Komunitas', color: 0xf97316, angle: (5 * Math.PI) / 3, radius: 2.35, yOffset: -0.25 },
];

export function EcosystemScene3D({
  activeModule,
  onSelectModule,
}: {
  activeModule?: string;
  onSelectModule?: (label: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeModuleRef = useRef(activeModule);
  const onSelectRef = useRef(onSelectModule);
  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    activeModuleRef.current = activeModule;
  }, [activeModule]);

  useEffect(() => {
    onSelectRef.current = onSelectModule;
  }, [onSelectModule]);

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

    const isMobileViewport = window.innerWidth < 768;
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
    const height = mount.clientHeight || 460;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobileViewport;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.65, 7.2);
    camera.lookAt(0, 0, 0);

    // Warm/cool studio lighting rig
    const hemi = new THREE.HemisphereLight(0xede9fe, 0x3b0764, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4eb, 1.85);
    keyLight.position.set(5, 6, 5);
    keyLight.castShadow = !isSoftwareGl && !isMobileViewport;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight(0x8b5cf6, 2.2, 16);
    purpleRim.position.set(-4.5, 2.5, -2.5);
    scene.add(purpleRim);

    const orangeAccent = new THREE.PointLight(0xf97316, 2.0, 14);
    orangeAccent.position.set(4.2, -1.8, 3.0);
    scene.add(orangeAccent);

    const ecosystemRoot = new THREE.Group();
    scene.add(ecosystemRoot);

    // Composite central SATURIA Core (multi-part group: outer glass shell, inner brushed crystal, equator ring, top/bottom caps)
    const coreGroup = new THREE.Group();
    ecosystemRoot.add(coreGroup);

    const coreCrystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x6d28d9,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), coreCrystalMat);
    coreGroup.add(coreCrystal);

    const innerFrameMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      metalness: 0.88,
      roughness: 0.22,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.045, 20, 64), innerFrameMat);
    innerRing.rotation.x = Math.PI / 2.6;
    coreGroup.add(innerRing);

    const outerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xede9fe,
      metalness: 0.05,
      roughness: 0.12,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.28,
      depthWrite: false,
      clearcoat: 1.0,
    });
    const outerShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 1), outerGlassMat);
    outerShell.renderOrder = 2;
    coreGroup.add(outerShell);

    const topCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 6), innerFrameMat);
    topCap.position.y = 1.08;
    coreGroup.add(topCap);

    const bottomCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 6), innerFrameMat);
    bottomCap.rotation.x = Math.PI;
    bottomCap.position.y = -1.08;
    coreGroup.add(bottomCap);

    // Orbital rings (curved tubes)
    const orbitGroup = new THREE.Group();
    ecosystemRoot.add(orbitGroup);

    const orbitMat1 = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      metalness: 0.72,
      roughness: 0.28,
      transparent: true,
      opacity: 0.75,
    });
    const orbitRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.022, 14, 96), orbitMat1);
    orbitRing1.rotation.x = Math.PI / 2.25;
    orbitRing1.rotation.y = 0.22;
    orbitGroup.add(orbitRing1);

    const orbitMat2 = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      metalness: 0.75,
      roughness: 0.24,
      transparent: true,
      opacity: 0.65,
    });
    const orbitRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.018, 14, 96), orbitMat2);
    orbitRing2.rotation.x = -Math.PI / 2.8;
    orbitRing2.rotation.y = -0.35;
    orbitGroup.add(orbitRing2);

    // Composite satellite module nodes (each node is a 3-part Group: body, collar ring, connector beam)
    const nodeGroups: {
      group: THREE.Group;
      mat: THREE.MeshPhysicalMaterial;
      label: string;
      baseAngle: number;
      radius: number;
      yOffset: number;
    }[] = [];
    const raycastTargets: THREE.Mesh[] = [];
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.5 });

    MODULE_NODES.forEach((cfg) => {
      const nodeGroup = new THREE.Group();
      const x = Math.cos(cfg.angle) * cfg.radius;
      const z = Math.sin(cfg.angle) * cfg.radius * 0.68;
      nodeGroup.position.set(x, cfg.yOffset, z);

      const primaryMat = new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        emissive: new THREE.Color(cfg.color),
        emissiveIntensity: 0.06,
        metalness: 0.45,
        roughness: 0.22,
        clearcoat: 0.8,
      });
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), primaryMat);
      body.userData = { label: cfg.label };
      nodeGroup.add(body);
      raycastTargets.push(body);

      const collarMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.85,
        roughness: 0.18,
      });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 12, 32), collarMat);
      collar.rotation.x = Math.PI / 2.4;
      nodeGroup.add(collar);

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.6, roughness: 0.2 }),
      );
      beacon.position.y = 0.42;
      nodeGroup.add(beacon);

      // Spoke line to center
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(x, cfg.yOffset, z),
      ]);
      const spoke = new THREE.Line(lineGeo, lineMat);
      orbitGroup.add(spoke);

      orbitGroup.add(nodeGroup);
      nodeGroups.push({
        group: nodeGroup,
        mat: primaryMat,
        label: cfg.label,
        baseAngle: cfg.angle,
        radius: cfg.radius,
        yOffset: cfg.yOffset,
      });
    });

    // Instanced subtle geometric ambient cubes
    const particleCount = isMobileViewport ? 18 : 34;
    const instGeo = new THREE.OctahedronGeometry(0.05, 0);
    const instMat = new THREE.MeshStandardMaterial({ color: 0xddd6fe, metalness: 0.5, roughness: 0.3 });
    const particles = new THREE.InstancedMesh(instGeo, instMat, particleCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < particleCount; i++) {
      const a = (i / particleCount) * Math.PI * 2;
      const r = 3.1 + (i % 5) * 0.35;
      dummy.position.set(Math.cos(a) * r, ((i % 7) - 3) * 0.55, Math.sin(a) * r * 0.65 - 0.5);
      const s = 0.7 + (i % 4) * 0.25;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
      particles.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0xfb923c : 0x8b5cf6));
    }
    particles.computeBoundingSphere();
    scene.add(particles);

    // Mouse parallax & click raycasting
    let targetPointerX = 0;
    let targetPointerY = 0;
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetPointerX = nx * 0.32;
      targetPointerY = ny * 0.22;
    };

    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0 && hits[0].object.userData?.label) {
        onSelectRef.current?.(String(hits[0].object.userData.label));
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 560;
      const h = mount.clientHeight || 460;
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

      if (!reducedMotion) {
        coreGroup.rotation.y += dt * 0.45;
        innerRing.rotation.z += dt * 0.6;
        outerShell.rotation.y -= dt * 0.22;
        orbitGroup.rotation.y += dt * 0.18;
        particles.rotation.y -= dt * 0.05;

        nodeGroups.forEach((n, idx) => {
          n.group.position.y = n.yOffset + Math.sin(elapsed * 1.4 + idx) * 0.12;
          n.group.rotation.y += dt * 0.7;
          const isSelected = activeModuleRef.current === n.label;
          const targetScale = isSelected ? 1.35 : 1.0;
          n.group.scale.x = THREE.MathUtils.damp(n.group.scale.x, targetScale, 8, dt);
          n.group.scale.y = n.group.scale.x;
          n.group.scale.z = n.group.scale.x;
          n.mat.emissiveIntensity = THREE.MathUtils.damp(n.mat.emissiveIntensity, isSelected ? 0.38 : 0.06, 8, dt);
        });

        ecosystemRoot.rotation.y = THREE.MathUtils.damp(ecosystemRoot.rotation.y, targetPointerX, 5, dt);
        ecosystemRoot.rotation.x = THREE.MathUtils.damp(ecosystemRoot.rotation.x, -targetPointerY, 5, dt);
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
  }, [reducedMotion]);

  if (!webglReady) {
    return (
      <div className="relative flex h-[380px] w-full items-center justify-center rounded-3xl border border-[#EDE9FE] bg-gradient-to-br from-[#EDE9FE]/60 via-white to-[#FFEDD5]/60 p-8">
        <div className="text-center max-w-xs">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6D28D9] text-white font-display text-2xl font-bold shadow-lg">
            S
          </div>
          <p className="font-display text-base font-semibold text-[#171329]">Inti Ekosistem SATURIA</p>
          <p className="mt-1 text-sm text-[#77748A]">
            Produktivitas · Operasional · Keuangan · Inventaris · Jejaring Mitra · Komunitas
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[360px] sm:h-[420px] lg:h-[470px] w-full cursor-grab active:cursor-grabbing select-none"
      aria-label="Visualisasi interaktif 3D ekosistem digital SATURIA"
    />
  );
}
