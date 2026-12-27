// Reflections on the polished floor and the bar top, traced ray by ray. For every wet-looking pixel a ray bounces off the varnish and is followed through the picture until it meets something.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export class Reflections extends Pass {
  /** tops: [height, x0, z0, x1, z1, polish] for each level surface that shines. */
  constructor(camera, tops) {
    super(); this.cam = camera;
    const n = tops.length;
    this.m = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, unproject: { value: new THREE.Matrix4() }, project: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, area: { value: tops.map((s) => new THREE.Vector4(...s.slice(1, 5))) }, level: { value: tops.map((s) => new THREE.Vector2(s[0], s[5])) }, near: { value: 0.03 }, far: { value: 40 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform highp sampler2D tDepth; uniform mat4 unproject, project; uniform vec3 eye; uniform vec4 area[${n}]; uniform vec2 level[${n}]; uniform float near, far;
float reach( vec2 q ) { float z = texture2D( tDepth, q ).x; return near * far / ( far - z * ( far - near ) ); }
void main() {
	vec4 base = texture2D( tDiffuse, v ); gl_FragColor = base; float z = texture2D( tDepth, v ).x; if ( z >= 1.0 ) return;
	vec4 h = unproject * vec4( vec3( v, z ) * 2.0 - 1.0, 1.0 ); vec3 p = h.xyz / h.w; float polish = 0.0, slack = min( 0.0035 + 0.0014 * distance( p, eye ), 0.012 );
	for ( int i = 0; i < ${n}; i ++ ) if ( abs( p.y - level[ i ].x ) < slack && p.x > area[ i ].x && p.z > area[ i ].y && p.x < area[ i ].z && p.z < area[ i ].w ) polish = level[ i ].y;
	if ( polish == 0.0 ) return;
	vec3 look = normalize( p - eye ), ray = vec3( look.x, - look.y, look.z ); float k = polish * mix( 0.12, 0.8, pow( 1.0 - ray.y, 3.0 ) ); if ( ray.y <= 0.0 ) return;
	float noise = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), size = 0.045, t = size * ( 0.4 + noise ), was = 0.0; vec2 q = v; bool found = false;
	for ( int i = 0; i < 30; i ++ ) {
		vec4 c = project * vec4( p + ray * t, 1.0 ); q = c.xy / c.w * 0.5 + 0.5; if ( c.w < near || any( lessThan( q, vec2( 0.0 ) ) ) || any( greaterThan( q, vec2( 1.0 ) ) ) ) return;
		float gap = c.w - reach( q );
		if ( gap > 0.004 && gap < size * 1.4 + 0.12 ) {
			float a = was, b = t; for ( int j = 0; j < 5; j ++ ) { float m = ( a + b ) * 0.5; c = project * vec4( p + ray * m, 1.0 ); q = c.xy / c.w * 0.5 + 0.5; if ( c.w > reach( q ) + 0.004 ) b = m; else a = m; } t = b; found = true; break;
		}
		was = t; size *= 1.135; t += size;
	}
	if ( ! found ) return;
	vec2 edge = smoothstep( vec2( 0.0 ), vec2( 0.07 ), q ) * smoothstep( vec2( 0.0 ), vec2( 0.07 ), 1.0 - q ); float blur = 0.0011 + 0.0045 * t / ( t + distance( p, eye ) ), turn = noise * 6.2832;
	vec3 sum = vec3( 0.0 ); for ( int i = 0; i < 5; i ++ ) { float a = turn + float( i ) * 2.4; sum += min( texture2D( tDiffuse, q + vec2( cos( a ), sin( a ) * 2.2 ) * blur * sqrt( float( i ) + 0.3 ) ).rgb, vec3( 5.0 ) ); }
	gl_FragColor = vec4( mix( base.rgb, sum * 0.2, k * edge.x * edge.y * smoothstep( 9.0, 3.0, t ) ), base.a );
}`,
    });
    this.quad = new FullScreenQuad(this.m);
  }
  render(renderer, write, read) {
    const u = this.m.uniforms, c = this.cam; u.tDiffuse.value = read.texture; u.tDepth.value = read.depthTexture; u.near.value = c.near; u.far.value = c.far; u.eye.value.setFromMatrixPosition(c.matrixWorld);
    u.project.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.unproject.value.copy(u.project.value).invert();
    renderer.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(renderer);
  }
  dispose() { this.m.dispose(); this.quad.dispose(); }
}
