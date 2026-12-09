'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const GRID_DOT_VERT = `
  uniform float uTime;
  uniform vec2 uMouseWorld;
  uniform float uHover;
  attribute float aColNorm;
  varying float vIntensity;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Gentle synchronized architectural wave
    float baseWave =
      sin(pos.x * 0.42 + uTime * 0.85) * 0.28 +
      cos(pos.z * 0.48 - uTime * 0.65) * 0.24;

    // Smooth tactile cursor swell (no jittery repulsion)
    float dist = distance(pos.xz, uMouseWorld);
    float gauss = exp(-(dist * dist) * 0.14) * uHover;
    float ripple = sin(dist * 1.4 - uTime * 3.0) * exp(-dist * 0.26) * 0.28 * uHover;
    float lift = gauss * 0.85 + ripple;

    pos.y += baseWave + lift;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float perspectiveSize = clamp(28.0 / max(2.0, -mvPos.z), 3.0, 7.8);
    gl_PointSize = perspectiveSize * (1.05 + gauss * 0.85);

    // Subtle distance fade + brighter left-to-right readability balance
    float zFade = smoothstep(-14.0, -3.5, mvPos.z) * smoothstep(2.0, -3.2, mvPos.z);
    float copyClear = mix(0.32, 1.0, smoothstep(0.02, 0.52, aColNorm));
    vIntensity = clamp((baseWave + 0.52) * 0.45 + gauss * 0.95, 0.0, 1.0);
    vAlpha = clamp((0.36 + gauss * 0.54) * zFade * copyClear, 0.08, 0.88);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const GRID_DOT_FRAG = `
  varying float vIntensity;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c);
    if (r > 0.48) discard;

    // Anti-aliased crisp circular dot
    float edge = 1.0 - smoothstep(0.26, 0.48, r);
    vec3 slateDot = vec3(0.42, 0.55, 0.74);
    vec3 cobaltDot = vec3(0.145, 0.388, 0.922);
    vec3 col = mix(slateDot, cobaltDot, vIntensity);

    gl_FragColor = vec4(col, edge * vAlpha);
  }
`;

export default function HeroWebGLBackground() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || 720;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 3.1, 9.6);
    camera.lookAt(0, -0.15, 0);

    // 1. Ordered Isometric 3D Architectural Wave Dot Matrix (clean, structured, responsive)
    const COLS = 44;
    const ROWS = 22;
    const count = COLS * ROWS;
    const positions = new Float32Array(count * 3);
    const colNorms = new Float32Array(count);

    const spanX = 18.0;
    const spanZ = 10.5;
    let idx = 0;
    for (let ix = 0; ix < COLS; ix++) {
      const u = ix / (COLS - 1);
      const x = (u - 0.5) * spanX;
      for (let iz = 0; iz < ROWS; iz++) {
        const v = iz / (ROWS - 1);
        const z = (v - 0.5) * spanZ;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = -0.65;
        positions[idx * 3 + 2] = z;
        colNorms[idx] = u;
        idx++;
      }
    }

    const dotGeom = new THREE.BufferGeometry();
    dotGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dotGeom.setAttribute('aColNorm', new THREE.BufferAttribute(colNorms, 1));

    const dotUniforms = {
      uTime: { value: 0 },
      uMouseWorld: { value: new THREE.Vector2(2.6, 0.0) },
      uHover: { value: 0.4 },
    };

    const dotMat = new THREE.ShaderMaterial({
      vertexShader: GRID_DOT_VERT,
      fragmentShader: GRID_DOT_FRAG,
      uniforms: dotUniforms,
      transparent: true,
      depthWrite: false,
    });
    const dotField = new THREE.Points(dotGeom, dotMat);
    scene.add(dotField);

    // 2. Calm Technical/Educational 3D Sculptures framing open space between headline & showcase
    const sculptureGroup = new THREE.Group();
    sculptureGroup.position.set(width < 768 ? 1.8 : 0.35, 1.35, -1.8);
    sculptureGroup.scale.setScalar(0.68);
    scene.add(sculptureGroup);

    // Nested geometric blueprint core (CAD nested cube + delicate tilted orbital ring)
    const outerOctGeo = new THREE.OctahedronGeometry(1.75, 0);
    const outerOctEdges = new THREE.EdgesGeometry(outerOctGeo);
    const outerOct = new THREE.LineSegments(
      outerOctEdges,
      new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22 })
    );
    sculptureGroup.add(outerOct);

    const innerBoxGeo = new THREE.BoxGeometry(1.15, 1.15, 1.15);
    const innerBoxEdges = new THREE.EdgesGeometry(innerBoxGeo);
    const innerBox = new THREE.LineSegments(
      innerBoxEdges,
      new THREE.LineBasicMaterial({ color: 0x1e3a8a, transparent: true, opacity: 0.16 })
    );
    sculptureGroup.add(innerBox);

    const orbitRingGeo = new THREE.TorusGeometry(2.35, 0.015, 8, 96);
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.2,
    });
    const orbitRing1 = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing1.rotation.x = Math.PI / 2.4;
    orbitRing1.rotation.y = 0.25;
    sculptureGroup.add(orbitRing1);

    const orbitRing2 = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing2.scale.setScalar(0.84);
    orbitRing2.rotation.x = -Math.PI / 3.2;
    orbitRing2.rotation.y = -0.35;
    sculptureGroup.add(orbitRing2);

    // Pointer tracking mapped cleanly onto the grid plane y = -0.65 via Three.js Raycaster
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(0.35, -0.1);
    const gridPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.65);
    const hitPoint = new THREE.Vector3(2.2, -0.65, 0);
    const targetMouseWorld = new THREE.Vector2(2.6, 0);
    let targetHover = 0.45;
    const normMouse = new THREE.Vector2(0.65, 0.5);

    const updateFromClient = (cx: number, cy: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const u = (cx - rect.left) / rect.width;
      const v = (cy - rect.top) / rect.height;
      if (u >= -0.05 && u <= 1.05 && v >= -0.05 && v <= 1.05) {
        normMouse.set(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, 1 - v)));
        ndc.set(u * 2 - 1, -(v * 2 - 1));
        raycaster.setFromCamera(ndc, camera);
        if (raycaster.ray.intersectPlane(gridPlane, hitPoint)) {
          targetMouseWorld.set(
            Math.max(-9, Math.min(9, hitPoint.x)),
            Math.max(-6, Math.min(6, hitPoint.z))
          );
          targetHover = 1.0;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => updateFromClient(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) updateFromClient(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onPointerLeave = () => {
      targetHover = 0.35;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = entry.contentRect.width;
        const nh = entry.contentRect.height;
        if (nw > 0 && nh > 0) {
          width = nw;
          height = nh;
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh);
          sculptureGroup.position.x = nw < 768 ? 1.8 : 0.35;
        }
      }
    });
    resizeObserver.observe(container);

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = prefersReduced ? 0.5 : clock.getElapsedTime();

      dotUniforms.uTime.value = t;
      dotUniforms.uMouseWorld.value.lerp(targetMouseWorld, 0.09);
      dotUniforms.uHover.value += (targetHover - dotUniforms.uHover.value) * 0.06;

      // Calm damped camera parallax
      const targetCamX = (normMouse.x - 0.5) * 0.75;
      const targetCamY = 3.1 + (normMouse.y - 0.5) * 0.45;
      camera.position.x += (targetCamX - camera.position.x) * 0.045;
      camera.position.y += (targetCamY - camera.position.y) * 0.045;
      camera.lookAt(0, -0.15, 0);

      // Gentle architectural rotation responsive to mouse orientation
      outerOct.rotation.y = t * 0.14 + (normMouse.x - 0.5) * 0.65;
      outerOct.rotation.x = t * 0.08 + (normMouse.y - 0.5) * 0.35;
      innerBox.rotation.y = -t * 0.18 + (normMouse.x - 0.5) * 0.45;
      innerBox.rotation.z = t * 0.1;
      orbitRing1.rotation.z = t * 0.12;
      orbitRing2.rotation.z = -t * 0.1;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      dotGeom.dispose();
      dotMat.dispose();
      outerOctGeo.dispose();
      outerOctEdges.dispose();
      innerBoxGeo.dispose();
      innerBoxEdges.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_78%_28%,_#EBF3FF_0%,_#F7FAFF_48%,_#FFFFFF_100%)]"
      aria-hidden="true"
    />
  );
}
