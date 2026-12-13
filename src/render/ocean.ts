import * as THREE from "three";

const VERT = /* glsl */ `
uniform float uTime;
uniform float uChop;
varying vec3 vWorld;
varying vec3 vNrm;
void main() {
  vec3 p = position;
  float w1 = sin(p.x * 0.012 + p.z * 0.018 + uTime * 0.7) * 1.4 * uChop;
  float w2 = sin(p.x * 0.031 - p.z * 0.015 + uTime * 1.15) * 0.55 * uChop;
  float w3 = sin(p.x * 0.07 + p.z * 0.06 + uTime * 1.8) * 0.18 * uChop;
  p.z += w1 + w2 + w3;
  float dx = cos(p.x * 0.012 + position.z * 0.018 + uTime * 0.7) * 0.012 * 1.4 * uChop;
  float dz = cos(position.x * 0.031 - p.z * 0.015 + uTime * 1.15) * 0.015 * 0.55 * uChop;
  vNrm = normalize(vec3(-dx, 1.0, -dz));
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uGlint;
varying vec3 vWorld;
varying vec3 vNrm;
void main() {
  vec3 n = normalize(vNrm);
  vec3 view = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(view, n), 0.0), 3.0);
  vec3 col = mix(uDeep, uShallow, fres * 0.55 + 0.1);
  float spec = pow(max(dot(reflect(-uSunDir, n), view), 0.0), 48.0) * uGlint;
  col += uSun * spec;
  float fog = 1.0 - exp(-length(cameraPosition - vWorld) * 0.00012);
  col = mix(col, vec3(0.55, 0.68, 0.78), fog * 0.65);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createOcean(chop: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(9000, 9000, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uChop: { value: chop },
      uDeep: { value: new THREE.Color(0x0a3a55) },
      uShallow: { value: new THREE.Color(0x2a7ea8) },
      uSun: { value: new THREE.Color(0xfff2c8) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.75, 0.3).normalize() },
      uGlint: { value: 1.1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "ocean";
  mesh.frustumCulled = false;
  return mesh;
}

export function updateOcean(
  ocean: THREE.Mesh,
  t: number,
  tod: "day" | "dusk" | "night",
  chop: number,
): void {
  const mat = ocean.material as THREE.ShaderMaterial;
  mat.uniforms.uTime.value = t;
  mat.uniforms.uChop.value = chop;
  if (tod === "night") {
    mat.uniforms.uDeep.value.set(0x02060c);
    mat.uniforms.uShallow.value.set(0x0a2033);
    mat.uniforms.uGlint.value = 0.25;
  } else if (tod === "dusk") {
    mat.uniforms.uDeep.value.set(0x0c2438);
    mat.uniforms.uShallow.value.set(0x3a5a72);
    mat.uniforms.uSun.value.set(0xffaa66);
    mat.uniforms.uGlint.value = 0.9;
  } else {
    mat.uniforms.uDeep.value.set(0x0a3a55);
    mat.uniforms.uShallow.value.set(0x2a7ea8);
    mat.uniforms.uSun.value.set(0xfff2c8);
    mat.uniforms.uGlint.value = 1.15;
  }
}
