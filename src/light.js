// The room's soft light. Every lamp that casts no shadow is added up once, while loading, into a small 3D grid that each surface then reads with three lookups. So thirty lamps cost the same as one.
import * as THREE from 'three';
import { clamp, smooth } from './util.js';

const U = { roomR: { value: null }, roomG: { value: null }, roomB: { value: null }, roomMin: { value: new THREE.Vector3() }, roomSize: { value: new THREE.Vector3(1, 1, 1) }, liveAt: { value: new THREE.Vector3() }, liveCol: { value: new THREE.Color(0, 0, 0) }, hallMin: { value: new THREE.Vector3(-1, -1, -1) }, hallMax: { value: new THREE.Vector3(1, 1, 1) }, photoAt: { value: new THREE.Vector3() } };
const C = THREE.ShaderChunk;
C.lights_pars_begin += `
uniform highp sampler3D roomR, roomG, roomB; uniform vec3 roomMin, roomSize, liveAt, liveCol; vec3 lampDir = vec3( 0.0, 1.0, 0.0 ), lampCol = vec3( 0.0 );
vec3 roomLight( vec3 viewPos, vec3 viewNormal ) {
	vec3 p = ( vec4( viewPos, 0.0 ) * viewMatrix ).xyz + cameraPosition, n = ( vec4( viewNormal, 0.0 ) * viewMatrix ).xyz, q = ( p + n * 0.08 - roomMin ) / roomSize;
	vec4 m = vec4( 1.0, n ), r = texture( roomR, q ), g = texture( roomG, q ), b = texture( roomB, q ); vec3 e = max( vec3( dot( r, m ), dot( g, m ), dot( b, m ) ), vec3( 0.0 ) );
	vec3 way = r.yzw * 0.3 + g.yzw * 0.59 + b.yzw * 0.11; lampDir = normalize( ( viewMatrix * vec4( way + vec3( 0.0, 1e-4, 0.0 ), 0.0 ) ).xyz ); lampCol = 2.0 * vec3( length( r.yzw ), length( g.yzw ), length( b.yzw ) );
	vec3 d = liveAt - p; float l = dot( d, d ); return e + liveCol * max( 0.0, 0.25 + 0.75 * dot( n, d ) * inversesqrt( l ) ) / ( l + 0.12 ) * max( 0.0, 1.0 - l * 0.055 );
}`;
const swap = (k, a, b) => { if (!C[k].includes(a)) throw new Error('light.js does not fit this version of three.js: ' + k); C[k] = C[k].replace(a, b); };
swap('lights_fragment_begin', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) + roomLight( geometryPosition, geometryNormal );');
swap('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', ''); // the grid does this job, and knows where in the room it is
/* The grid also knows where most of the light comes from, so varnish, brass and leather can glint as they would under the lamps themselves. */
C.lights_fragment_maps += `
#if defined( STANDARD ) && defined( RE_IndirectSpecular )
	{ PhysicalMaterial shine = material; shine.roughness = max( shine.roughness, 0.3 ); float facing = saturate( dot( geometryNormal, lampDir ) );
	reflectedLight.directSpecular += min( lampCol * facing * BRDF_GGX( lampDir, geometryViewDir, geometryNormal, shine ), vec3( 1.6 ) ); }
#endif`;
/* The photograph of the room is taken from one spot. Follow each reflected ray to the wall it would hit, and look there, so a reflection sits where the thing it shows is. */
C.envmap_physical_pars_fragment = C.envmap_physical_pars_fragment.replace('#ifdef USE_ENVMAP\n', `#ifdef USE_ENVMAP
	uniform vec3 hallMin, hallMax, photoAt;
	vec3 toWall( vec3 ray ) { vec3 p = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz + cameraPosition; if ( p.z < hallMin.z - 0.02 ) return ray; p = clamp( p, hallMin + 0.01, hallMax - 0.01 ); vec3 r = ray + vec3( 1e-5 ), far = max( ( hallMin - p ) / r, ( hallMax - p ) / r ); return p + ray * min( far.x, min( far.y, far.z ) ) - photoAt; }
`);
swap('envmap_physical_pars_fragment', 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,', 'vec4 envMapColor = textureLod( envMap, envMapRotation * toWall( reflectVec ),');
/** The box the reflections are fitted to, and where the photograph was taken. */
export const fitReflections = (min, max, at) => { U.hallMin.value.set(...min); U.hallMax.value.set(...max); U.photoAt.value.set(...at); };
/** Every material gets the grid. A material with its own onBeforeCompile must call this too. */
export const lit = (s) => { Object.assign(s.uniforms, U); };
THREE.Material.prototype.onBeforeCompile = function (s) { lit(s); };

/** One lamp whose light can move and flicker: the hearth, or a burning drink. */
export const live = { at: U.liveAt.value, col: U.liveCol.value };

/**
 * lamps: [x, y, z, colour, strength, reach, size]. sky and ground: the faint light that is everywhere.
 * Each cell keeps the average light and the direction it comes from. Corners and the floor's edge are darker, as in a real room.
 */
export function bakeLight({ x0, x1, z, h, z0 = -z }, lamps, sky, ground) {
  const step = 0.32, X = Math.ceil((x1 - x0) / step), Y = Math.ceil(h / step), Z = Math.ceil((z - z0) / step), half = THREE.DataUtils.toHalfFloat, out = [0, 1, 2].map(() => new Uint16Array(X * Y * Z * 4)), a = new THREE.Color(sky), b = new THREE.Color(ground);
  const L = lamps.map(([x, y, zz, c, i, reach, size = 0.12]) => { const k = new THREE.Color(c); return [x, y, zz, [k.r * i, k.g * i, k.b * i], reach, size * size]; }), A = [a.r, a.g, a.b], B = [b.r, b.g, b.b], v = new Float64Array(12);
  for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o += 4) {
    const px = x0 + ((i + 0.5) / X) * (x1 - x0), py = ((j + 0.5) / Y) * h, pz = z0 + ((k + 0.5) / Z) * (z - z0);
    for (let c = 0; c < 3; c++) { v[c * 4] = (A[c] + B[c]) / 2; v[c * 4 + 1] = v[c * 4 + 3] = 0; v[c * 4 + 2] = (A[c] - B[c]) / 2; }
    for (const [lx, ly, lz, col, reach, soft] of L) {
      const dx = lx - px, dy = ly - py, dz = lz - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > reach * reach) continue; const d = Math.sqrt(d2) || 1e-3, e = (1 - (d / reach) ** 4) ** 2 / (d2 + soft);
      for (let c = 0; c < 3; c++) { const q = col[c] * e; v[c * 4] += q * 0.25; v[c * 4 + 1] += (q * 0.5 * dx) / d; v[c * 4 + 2] += (q * 0.5 * dy) / d; v[c * 4 + 3] += (q * 0.5 * dz) / d; }
    }
    const near = (d, r) => 0.62 + 0.38 * smooth(clamp(d / r)), dark = near(Math.min(px - x0, x1 - px), 0.7) * near(Math.min(pz - z0, z - pz), 0.7) * (0.8 + 0.2 * smooth(clamp(py / 0.7)));
    for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) out[c][o + q] = half(v[c * 4 + q] * dark);
  }
  ['roomR', 'roomG', 'roomB'].forEach((n, i) => { const t = new THREE.Data3DTexture(out[i], X, Y, Z); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U[n].value?.dispose(); U[n].value = t; });
  U.roomMin.value.set(x0, 0, z0); U.roomSize.value.set(x1 - x0, h, z - z0);
}
