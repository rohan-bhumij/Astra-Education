'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const SILK_VERT = `
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;
  varying float vElev;
  varying float vCursor;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float w1 = sin(pos.x * 0.42 + uTime * 0.48) * cos(pos.y * 0.52 - uTime * 0.36);
    float w2 = sin((pos.x * 0.28 - pos.y * 0.42) + uTime * 0.55) * 0.65;
    float w3 = cos(pos.x * 0.78 + pos.y * 0.38 - uTime * 0.32) * 0.35;

    float d = distance(uv, uMouse);
    float cursorPull = exp(-d * 3.2);
    float ripple = cursorPull * 0.55 * sin(d * 16.0 - uTime * 2.8);

    float elev = (w1 + w2 + w3) * 0.52 + ripple + cursorPull * 0.35;
    pos.z += elev;

    vElev = elev;
    vCursor = cursorPull;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SILK_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  varying float vElev;
  varying float vCursor;

  void main() {
    vec3 whiteBase = vec3(1.0, 1.0, 1.0);
    vec3 iceBlue = vec3(0.91, 0.955, 1.0);
    vec3 skyRibbon = vec3(0.74, 0.86, 0.995);
    vec3 cobaltLine = vec3(0.18, 0.43, 0.94);
    vec3 warmGold = vec3(0.99, 0.89, 0.68);

    float norm = clamp((vElev + 0.85) / 1.85, 0.0, 1.0);

    // Crisp animated architectural contour ridges
    float ridge = abs(fract(vElev * 4.8 - uTime * 0.14) - 0.5) * 2.0;
    float contour = smoothstep(0.91, 0.985, ridge);

    vec3 col = mix(whiteBase, iceBlue, smoothstep(0.08, 0.52, norm));
    col = mix(col, skyRibbon, smoothstep(0.45, 0.88, norm) * 0.82);
    col = mix(col, warmGold, smoothstep(0.62, 0.98, vUv.x) * smoothstep(0.55, 0.92, norm) * 0.35);

    // Contour lines clearly visible across waves & stronger near cursor
    float lineStrength = contour * (0.16 + vCursor * 0.28);
    col = mix(col, cobaltLine, clamp(lineStrength, 0.0, 0.45));

    // Luminous cursor glow
    col = mix(col, skyRibbon, vCursor * 0.32);

    // Keep left copy readable while preserving clear ribbon texture everywhere
    float copyShield = smoothstep(0.02, 0.55, vUv.x);
    col = mix(mix(whiteBase, iceBlue, 0.45), col, mix(0.42, 1.0, copyShield));

    // Smooth top/bottom fade
    float edgeFade = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    col = mix(whiteBase, col, edgeFade);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const NODE_VERT = `
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float depthScale = clamp(10.0 / max(1.0, -mvPos.z), 0.75, 2.4);
    gl_PointSize = aScale * depthScale * 18.0;
    vAlpha = clamp(0.55 + aScale * 0.32, 0.45, 0.95);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const NODE_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float dist = length(c);
    if (dist > 0.5) discard;
    float core = 1.0 - smoothstep(0.14, 0.46, dist);
    gl_FragColor = vec4(vColor, core * vAlpha);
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
    let height = container.clientHeight || 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0, 9.0);

    // 1. Vivid flowing topological silk shader plane
    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.68, 0.52) },
    };
    const planeGeom = new THREE.PlaneGeometry(26, 15, 72, 46);
    const silkMat = new THREE.ShaderMaterial({
      vertexShader: SILK_VERT,
      fragmentShader: SILK_FRAG,
      uniforms,
      depthWrite: false,
    });
    const silkMesh = new THREE.Mesh(planeGeom, silkMat);
    silkMesh.position.z = -3.2;
    scene.add(silkMesh);

    // 2. Sculptural floating 3D geometric wireframe core (reacts subtly to cursor tilt)
    const polyGroup = new THREE.Group();
    polyGroup.position.set(3.4, 0.4, -0.8);
    scene.add(polyGroup);

    const icoGeom = new THREE.IcosahedronGeometry(2.15, 1);
    const icoEdges = new THREE.EdgesGeometry(icoGeom);
    const icoWire = new THREE.LineSegments(
      icoEdges,
      new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22 })
    );
    polyGroup.add(icoWire);

    const ringGeom = new THREE.TorusGeometry(2.85, 0.018, 8, 72);
    const ringMesh = new THREE.Mesh(
      ringGeom,
      new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.22 })
    );
    ringMesh.rotation.x = Math.PI / 2.6;
    polyGroup.add(ringMesh);

    // 3. Crisp, high-visibility 3D Constellation Node Network with direct mouse springs
    const NODE_COUNT = 96;
    const MAX_LINKS = NODE_COUNT * 10;
    const basePos = new Float32Array(NODE_COUNT * 3);
    const curPos = new Float32Array(NODE_COUNT * 3);
    const vel = new Float32Array(NODE_COUNT * 3);
    const scales = new Float32Array(NODE_COUNT);
    const colors = new Float32Array(NODE_COUNT * 3);
    const phases = new Float32Array(NODE_COUNT);

    const cobalt = new THREE.Color(0x2563eb);
    const sky = new THREE.Color(0x0284c7);
    const navy = new THREE.Color(0x1e3a8a);
    const amber = new THREE.Color(0xd97706);

    for (let i = 0; i < NODE_COUNT; i++) {
      const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 39.425) * 65432.111) % 1 + 1) % 1;

      const x = (rx - 0.45) * 14.8;
      const y = (ry - 0.5) * 8.2;
      const z = (rz - 0.5) * 3.0;

      basePos[i * 3] = curPos[i * 3] = x;
      basePos[i * 3 + 1] = curPos[i * 3 + 1] = y;
      basePos[i * 3 + 2] = curPos[i * 3 + 2] = z;
      phases[i] = i * 0.43;

      scales[i] = 0.7 + (i % 5) * 0.16;
      const c = i % 8 === 0 ? amber : i % 3 === 0 ? sky : i % 2 === 0 ? cobalt : navy;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const nodeGeom = new THREE.BufferGeometry();
    nodeGeom.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
    nodeGeom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    nodeGeom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const nodeMat = new THREE.ShaderMaterial({
      vertexShader: NODE_VERT,
      fragmentShader: NODE_FRAG,
      transparent: true,
      depthWrite: false,
    });
    scene.add(new THREE.Points(nodeGeom, nodeMat));

    const linePositions = new Float32Array(MAX_LINKS * 6);
    const lineColors = new Float32Array(MAX_LINKS * 6);
    const lineGeom = new THREE.BufferGeometry();
    lineGeom.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeom.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeom.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    scene.add(new THREE.LineSegments(lineGeom, lineMat));

    const normMouse = new THREE.Vector2(0.65, 0.5);
    const worldMouse = new THREE.Vector3(1.8, 0.0, 0);
    let pointerActive = false;

    const updatePointer = (cx: number, cy: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const u = (cx - rect.left) / rect.width;
      const v = 1.0 - (cy - rect.top) / rect.height;
      if (u >= -0.1 && u <= 1.1 && v >= -0.1 && v <= 1.1) {
        normMouse.set(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
        pointerActive = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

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
          polyGroup.position.x = nw < 768 ? 1.2 : 3.4;
        }
      }
    });
    resizeObserver.observe(container);

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = prefersReduced ? 0.6 : clock.getElapsedTime();

      uniforms.uTime.value = t;
      uniforms.uMouse.value.lerp(normMouse, 0.08);

      // Interactive 3D camera parallax & rotating polyhedron
      const targetCamX = (normMouse.x - 0.5) * 1.1;
      const targetCamY = (normMouse.y - 0.5) * 0.7;
      camera.position.x += (targetCamX - camera.position.x) * 0.06;
      camera.position.y += (targetCamY - camera.position.y) * 0.06;
      camera.lookAt(0, 0, 0);

      polyGroup.rotation.y = t * 0.18 + (normMouse.x - 0.5) * 0.85;
      polyGroup.rotation.x = t * 0.11 + (normMouse.y - 0.5) * 0.55;

      const halfH = Math.tan(THREE.MathUtils.degToRad(44 / 2)) * camera.position.z;
      const halfW = halfH * (width / Math.max(1, height));
      const tx = (normMouse.x * 2 - 1) * halfW;
      const ty = (normMouse.y * 2 - 1) * halfH;
      worldMouse.x += (tx - worldMouse.x) * 0.16;
      worldMouse.y += (ty - worldMouse.y) * 0.16;

      if (!prefersReduced) {
        for (let i = 0; i < NODE_COUNT; i++) {
          const i3 = i * 3;
          const hx = basePos[i3] + Math.sin(t * 0.42 + phases[i]) * 0.36;
          const hy = basePos[i3 + 1] + Math.cos(t * 0.35 + phases[i] * 1.1) * 0.3;
          const hz = basePos[i3 + 2] + Math.sin(t * 0.45 + phases[i]) * 0.28;

          if (pointerActive) {
            const dx = curPos[i3] - worldMouse.x;
            const dy = curPos[i3 + 1] - worldMouse.y;
            const d2 = dx * dx + dy * dy;
            const radius = 3.2;
            if (d2 < radius * radius && d2 > 0.001) {
              const dist = Math.sqrt(d2);
              const strength = (1.0 - dist / radius) * 0.11;
              vel[i3] += (dx / dist) * strength - (dy / dist) * strength * 0.4;
              vel[i3 + 1] += (dy / dist) * strength + (dx / dist) * strength * 0.4;
            }
          }

          vel[i3] += (hx - curPos[i3]) * 0.045;
          vel[i3 + 1] += (hy - curPos[i3 + 1]) * 0.045;
          vel[i3 + 2] += (hz - curPos[i3 + 2]) * 0.045;
          vel[i3] *= 0.84;
          vel[i3 + 1] *= 0.84;
          vel[i3 + 2] *= 0.84;

          curPos[i3] += vel[i3];
          curPos[i3 + 1] += vel[i3 + 1];
          curPos[i3 + 2] += vel[i3 + 2];
        }
        (nodeGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      }

      let linkVerts = 0;
      const linkDist = 2.65;
      const linkDistSq = linkDist * linkDist;

      for (let a = 0; a < NODE_COUNT; a++) {
        const a3 = a * 3;
        const ax = curPos[a3];
        const ay = curPos[a3 + 1];
        const az = curPos[a3 + 2];

        // Bright interactive tethers to mouse cursor
        if (pointerActive) {
          const mdx = ax - worldMouse.x;
          const mdy = ay - worldMouse.y;
          const md2 = mdx * mdx + mdy * mdy;
          if (md2 < 9.5 && linkVerts < MAX_LINKS * 2 - 2) {
            const fade = Math.max(0, 1 - Math.sqrt(md2) / 3.1);
            const vOff = linkVerts * 3;
            linePositions[vOff] = ax;
            linePositions[vOff + 1] = ay;
            linePositions[vOff + 2] = az;
            linePositions[vOff + 3] = worldMouse.x;
            linePositions[vOff + 4] = worldMouse.y;
            linePositions[vOff + 5] = 0.5;

            const r = 1.0 - (1.0 - 0.14) * fade;
            const g = 1.0 - (1.0 - 0.39) * fade;
            const b = 1.0 - (1.0 - 0.92) * fade;
            lineColors[vOff] = lineColors[vOff + 3] = r;
            lineColors[vOff + 1] = lineColors[vOff + 4] = g;
            lineColors[vOff + 2] = lineColors[vOff + 5] = b;
            linkVerts += 2;
          }
        }

        for (let b = a + 1; b < NODE_COUNT; b++) {
          if (linkVerts >= MAX_LINKS * 2 - 2) break;
          const b3 = b * 3;
          const dx = ax - curPos[b3];
          const dy = ay - curPos[b3 + 1];
          const dz = az - curPos[b3 + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < linkDistSq) {
            const fade = 1.0 - Math.sqrt(d2) / linkDist;
            const vOff = linkVerts * 3;
            linePositions[vOff] = ax;
            linePositions[vOff + 1] = ay;
            linePositions[vOff + 2] = az;
            linePositions[vOff + 3] = curPos[b3];
            linePositions[vOff + 4] = curPos[b3 + 1];
            linePositions[vOff + 5] = curPos[b3 + 2];

            // Distinct Astra cobalt & slate connecting edges
            const r = 1.0 - (1.0 - 0.25) * fade * 0.78;
            const g = 1.0 - (1.0 - 0.48) * fade * 0.78;
            const bCol = 1.0 - (1.0 - 0.92) * fade * 0.78;
            lineColors[vOff] = lineColors[vOff + 3] = r;
            lineColors[vOff + 1] = lineColors[vOff + 4] = g;
            lineColors[vOff + 2] = lineColors[vOff + 5] = bCol;
            linkVerts += 2;
          }
        }
      }

      lineGeom.setDrawRange(0, linkVerts);
      (lineGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (lineGeom.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      planeGeom.dispose();
      silkMat.dispose();
      icoGeom.dispose();
      icoEdges.dispose();
      ringGeom.dispose();
      nodeGeom.dispose();
      nodeMat.dispose();
      lineGeom.dispose();
      lineMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-white via-[#F0F6FF] to-[#DFECFE]"
      aria-hidden="true"
    />
  );
}
