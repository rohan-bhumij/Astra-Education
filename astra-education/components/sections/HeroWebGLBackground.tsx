'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const BACKDROP_VERT = `
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;
  varying float vElev;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float w1 = sin(pos.x * 0.45 + uTime * 0.35) * cos(pos.y * 0.55 - uTime * 0.25);
    float w2 = sin((pos.x * 0.3 - pos.y * 0.45) + uTime * 0.45) * 0.5;
    float d = distance(uv, uMouse);
    float magnet = exp(-d * 4.5) * 0.45;

    float elev = (w1 + w2) * 0.35 + magnet;
    pos.z += elev;
    vElev = elev;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const BACKDROP_FRAG = `
  uniform float uTime;
  uniform vec2 uMouse;
  varying vec2 vUv;
  varying float vElev;

  void main() {
    vec3 whiteBase = vec3(1.0, 1.0, 1.0);
    vec3 coolMist = vec3(0.955, 0.975, 1.0);
    vec3 skySilk = vec3(0.87, 0.93, 1.0);
    vec3 cobaltHalo = vec3(0.80, 0.89, 1.0);

    float norm = clamp((vElev + 0.5) / 1.1, 0.0, 1.0);
    float d = distance(vUv, uMouse);
    float cursorAura = exp(-d * 3.6);

    vec3 col = mix(whiteBase, coolMist, smoothstep(0.1, 0.65, norm));
    col = mix(col, skySilk, smoothstep(0.5, 1.0, norm) * 0.55);
    col = mix(col, cobaltHalo, cursorAura * 0.42);

    // Keep text readability crystal high on left side
    float rightBias = smoothstep(0.08, 0.72, vUv.x);
    col = mix(whiteBase, col, mix(0.28, 1.0, rightBias));

    // Clean fade along top and bottom boundaries
    float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
    col = mix(whiteBase, col, edgeFade);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const POINT_VERT = `
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float depthScale = clamp(10.5 / max(1.0, -mvPos.z), 0.7, 2.2);
    gl_PointSize = aScale * depthScale * 14.0;
    vAlpha = clamp(aScale * 0.55, 0.25, 0.85);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const POINT_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float dist = length(centered);
    if (dist > 0.5) discard;
    // Smooth anti-aliased circle with luminous soft halo
    float core = 1.0 - smoothstep(0.18, 0.48, dist);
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
    let height = container.clientHeight || 720;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 9.2);

    // 1. Subtle interactive luminance backdrop shader
    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.68, 0.52) },
    };
    const planeGeom = new THREE.PlaneGeometry(24, 14, 64, 40);
    const backdropMat = new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERT,
      fragmentShader: BACKDROP_FRAG,
      uniforms,
      depthWrite: false,
    });
    const backdropMesh = new THREE.Mesh(planeGeom, backdropMat);
    backdropMesh.position.z = -3.0;
    scene.add(backdropMesh);

    // 2. Mouse-reactive 3D Constellation Node Network (circular anti-aliased shaders + dynamic connecting lines)
    const NODE_COUNT = 88;
    const MAX_LINKS = NODE_COUNT * 8;
    const basePos = new Float32Array(NODE_COUNT * 3);
    const curPos = new Float32Array(NODE_COUNT * 3);
    const vel = new Float32Array(NODE_COUNT * 3);
    const scales = new Float32Array(NODE_COUNT);
    const colors = new Float32Array(NODE_COUNT * 3);
    const phases = new Float32Array(NODE_COUNT);

    const cobalt = new THREE.Color(0x2563eb);
    const slate = new THREE.Color(0x64748b);
    const sky = new THREE.Color(0x0284c7);
    const amber = new THREE.Color(0xd97706);

    for (let i = 0; i < NODE_COUNT; i++) {
      // Spread smoothly across visible stage, slightly denser in center-right
      const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 39.425) * 65432.111) % 1 + 1) % 1;

      const x = (rx - 0.44) * 14.2;
      const y = (ry - 0.5) * 7.8;
      const z = (rz - 0.5) * 2.8;

      basePos[i * 3] = curPos[i * 3] = x;
      basePos[i * 3 + 1] = curPos[i * 3 + 1] = y;
      basePos[i * 3 + 2] = curPos[i * 3 + 2] = z;
      phases[i] = i * 0.47;

      scales[i] = 0.72 + (i % 5) * 0.14;
      const c = i % 9 === 0 ? amber : i % 3 === 0 ? sky : i % 2 === 0 ? cobalt : slate;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const nodeGeom = new THREE.BufferGeometry();
    nodeGeom.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
    nodeGeom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    nodeGeom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const nodeMat = new THREE.ShaderMaterial({
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const pointsMesh = new THREE.Points(nodeGeom, nodeMat);
    scene.add(pointsMesh);

    const linePositions = new Float32Array(MAX_LINKS * 6);
    const lineColors = new Float32Array(MAX_LINKS * 6);
    const lineGeom = new THREE.BufferGeometry();
    lineGeom.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeom.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeom.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const linesMesh = new THREE.LineSegments(lineGeom, lineMat);
    scene.add(linesMesh);

    // Interactive pointer tracking mapped accurately into 3D world space
    const normMouse = new THREE.Vector2(0.68, 0.52);
    const worldMouse = new THREE.Vector3(2.4, 0.2, 0);
    let pointerActive = false;

    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const u = (clientX - rect.left) / rect.width;
      const v = 1.0 - (clientY - rect.top) / rect.height;
      if (u >= -0.08 && u <= 1.08 && v >= -0.08 && v <= 1.08) {
        normMouse.set(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
        pointerActive = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => updatePointerFromClient(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY);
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

      uniforms.uTime.value = t;
      uniforms.uMouse.value.lerp(normMouse, 0.08);

      // Gentle 3D camera parallax toward cursor
      const targetCamX = (normMouse.x - 0.5) * 0.85;
      const targetCamY = (normMouse.y - 0.5) * 0.55;
      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (targetCamY - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);

      // Map normalized cursor to visible world plane at z=0
      const halfH = Math.tan(THREE.MathUtils.degToRad(45 / 2)) * camera.position.z;
      const halfW = halfH * (width / Math.max(1, height));
      const targetWorldX = (normMouse.x * 2 - 1) * halfW;
      const targetWorldY = (normMouse.y * 2 - 1) * halfH;
      worldMouse.x += (targetWorldX - worldMouse.x) * 0.14;
      worldMouse.y += (targetWorldY - worldMouse.y) * 0.14;

      if (!prefersReduced) {
        for (let i = 0; i < NODE_COUNT; i++) {
          const i3 = i * 3;
          const driftX = Math.sin(t * 0.36 + phases[i]) * 0.34;
          const driftY = Math.cos(t * 0.31 + phases[i] * 1.1) * 0.28;
          const driftZ = Math.sin(t * 0.42 + phases[i]) * 0.25;

          const homeX = basePos[i3] + driftX;
          const homeY = basePos[i3 + 1] + driftY;
          const homeZ = basePos[i3 + 2] + driftZ;

          // Mouse spring repulsion / orbital swirl within radius 2.8
          if (pointerActive) {
            const dx = curPos[i3] - worldMouse.x;
            const dy = curPos[i3 + 1] - worldMouse.y;
            const d2 = dx * dx + dy * dy;
            const radius = 2.9;
            if (d2 < radius * radius && d2 > 0.001) {
              const dist = Math.sqrt(d2);
              const strength = (1.0 - dist / radius) * 0.095;
              // Radial push + subtle vortex swirl
              vel[i3] += (dx / dist) * strength - (dy / dist) * strength * 0.35;
              vel[i3 + 1] += (dy / dist) * strength + (dx / dist) * strength * 0.35;
            }
          }

          // Restoring spring toward gentle drifting home coordinates
          vel[i3] += (homeX - curPos[i3]) * 0.045;
          vel[i3 + 1] += (homeY - curPos[i3 + 1]) * 0.045;
          vel[i3 + 2] += (homeZ - curPos[i3 + 2]) * 0.045;

          vel[i3] *= 0.84;
          vel[i3 + 1] *= 0.84;
          vel[i3 + 2] *= 0.84;

          curPos[i3] += vel[i3];
          curPos[i3 + 1] += vel[i3 + 1];
          curPos[i3 + 2] += vel[i3 + 2];
        }
        (nodeGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      }

      // Dynamic constellation edges between close neighbors + luminous cursor links
      let linkVerts = 0;
      const linkDist = 2.35;
      const linkDistSq = linkDist * linkDist;

      for (let a = 0; a < NODE_COUNT; a++) {
        const a3 = a * 3;
        const ax = curPos[a3];
        const ay = curPos[a3 + 1];
        const az = curPos[a3 + 2];

        // Cursor tether highlight when mouse is active near nodes
        if (pointerActive) {
          const mdx = ax - worldMouse.x;
          const mdy = ay - worldMouse.y;
          const md2 = mdx * mdx + mdy * mdy;
          if (md2 < 7.5 && linkVerts < MAX_LINKS * 2 - 2) {
            const fade = Math.max(0, 1 - Math.sqrt(md2) / 2.75);
            const vOff = linkVerts * 3;
            linePositions[vOff] = ax;
            linePositions[vOff + 1] = ay;
            linePositions[vOff + 2] = az;
            linePositions[vOff + 3] = worldMouse.x;
            linePositions[vOff + 4] = worldMouse.y;
            linePositions[vOff + 5] = 0.4;

            // Highlight interactive cursor links in bright cobalt mixed toward white background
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

            // Cool slate-cobalt network lines blending softly on white
            const r = 1.0 - (1.0 - 0.45) * fade * 0.72;
            const g = 1.0 - (1.0 - 0.62) * fade * 0.72;
            const bCol = 1.0 - (1.0 - 0.92) * fade * 0.72;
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
      backdropMat.dispose();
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
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-white via-[#F6F9FF] to-[#EBF2FE]"
      aria-hidden="true"
    />
  );
}
