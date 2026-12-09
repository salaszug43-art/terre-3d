// Atmosphère : halo lumineux (effet Fresnel) qui respecte la coupe en quart.
import * as THREE from 'three';

export function createAtmosphere(L, planes, radius = L.visOuter) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(L.colorOuter) },
      intensity: { value: 1.4 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      #include <clipping_planes_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <logdepthbuf_pars_fragment>
      #include <clipping_planes_pars_fragment>
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        #include <clipping_planes_fragment>
        #include <logdepthbuf_fragment>
        float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewDir)));
        float f = pow(rim, 2.2) * intensity + 0.06;
        gl_FragColor = vec4(glowColor, clamp(f, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clipping: true,
    clippingPlanes: planes,
    clipIntersection: true,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), material);
  mesh.renderOrder = 3;
  return mesh;
}
