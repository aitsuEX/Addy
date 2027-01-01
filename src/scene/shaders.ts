// Three steps. TRACE follows light around the hole and writes down what each pixel hits; it only
// runs again when the view or the disc moves. SHADE colours those hits every frame. The rest is glow and grading.
const head = /* glsl */ `
precision highp float;
#define BOARD -3.5
#define STR -3.2
#define HW 6.6
#define RI 2.6
#define RO 9.0
uniform vec3 uCam;
uniform vec2 uRes;
uniform float uFov;
`

export const VERT = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`

export const TRACE = head + /* glsl */ `
uniform vec3 uRight, uUp, uFwd, uN, uE1, uE2;
uniform int uSteps;
layout(location=0) out vec4 g0; // string hit 1 xy, board hit xy (all relative to the camera, so half floats stay sharp up close)
layout(location=1) out vec4 g1; // disc hit 1: x, y, speed toward us; disc hits passed before each string hit
layout(location=2) out vec4 g2; // disc hit 2: x, y, speed toward us; 0 sky, 1 swallowed, 2 board
layout(location=3) out vec4 g3; // final direction (octahedral), string hit 2 xy

float hash(ivec2 p){ uvec2 q = uvec2(p + 4096); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15)) * 2246822519u; return float(h >> 8) / 16777216.; }
// planks break away as the neck nears the hole
bool solid(vec2 q){
  if (abs(q.x) > HW || q.y > 60. || q.y < -40.) return false;
  float r = length(q), j = floor((q.x + HW) / .75);
  return hash(ivec2(j, floor((q.y + 50. + .8 * sin(j * 2.3)) / 1.15))) < pow(clamp((r - 2.4) / 5.2, 0., 1.), .8);
}
vec2 oct(vec3 d){ d /= abs(d.x) + abs(d.y) + abs(d.z); return d.z >= 0. ? d.xy : (1. - abs(d.yx)) * vec2(d.x < 0. ? -1. : 1., d.y < 0. ? -1. : 1.); }

void main(){
  vec2 uv = ((gl_FragCoord.xy - .5 * uRes) / uRes.x) * uFov;
  vec3 p = uCam, v = normalize(uFwd + uv.x * uRight + uv.y * uUp);
  // close in, gravity squeezes the whole sky toward straight up: what someone standing there would really see
  float r0 = length(p); vec3 up = p / r0; v = normalize(v + up * dot(v, up) * (sqrt(1. - 1. / r0) - 1.) * smoothstep(5., 2., r0));
  vec3 c = cross(p, v);
  float h2 = dot(c, c);
  int discs = 0, strings = 0; float rank = 0., state = 0.;
  g0 = vec4(1e3, 0., 0., 0.); g1 = vec4(0.); g2 = vec4(0.); g3 = vec4(0., 0., 1e3, 0.);
  float r2 = dot(p, p); vec3 a = -1.5 * h2 * p / (r2 * r2 * sqrt(r2));
  for (int i = 0; i < uSteps; i++) {
    float dt = clamp(.075 * sqrt(r2), .02, 3.) * (r2 < 1.2 ? .3 : 1.);
    vec3 vm = v + a * dt * .5, q = p + vm * dt;
    r2 = dot(q, q); a = -1.5 * h2 * q / (r2 * r2 * sqrt(r2));
    vec3 w = vm + a * dt * .5, d = normalize(w), s = q - p;
    float ts = (STR - p.z) / s.z, tb = (BOARD - p.z) / s.z, n0 = dot(p, uN), n1 = dot(q, uN), td = n0 * n1 < 0. ? n0 / (n0 - n1) : 9.;
    if (tb < 0. || tb >= 1. || !solid(p.xy + tb * s.xy)) tb = 9.;
    if (td < tb && discs < 2) {
      vec3 k = p + td * s; float X = dot(k, uE1), Y = dot(k, uE2), R = length(vec2(X, Y));
      if (R > RI && R < RO) {
        vec4 o = vec4(X, Y, dot((-Y * uE1 + X * uE2) / R, d), 0.);
        if (discs == 0) g1 = o; else g2 = o;
        discs++;
      } else td = 9.;
    }
    if (ts >= 0. && ts < 1. && ts < tb && strings < 2) {
      vec2 k = p.xy + ts * s.xy;
      if (abs(k.x) < HW && k.y < 60.) {
        float before = float(discs) - (td < 9. && td > ts ? 1. : 0.);
        if (strings == 0) { g0.xy = k - uCam.xy; rank = before; } else { g3.zw = k - uCam.xy; rank += 4. * before; }
        strings++;
      }
    }
    if (tb < 9.) { g0.zw = p.xy + tb * s.xy - uCam.xy; state = 2.; v = w; break; }
    p = q; v = w;
    if (r2 < 1.008) { state = 1.; break; }
    if (r2 > 4000.) break;
  }
  g1.w = rank; g2.w = state; g3.xy = oct(normalize(v));
}`

export const SHADE = head + /* glsl */ `
uniform sampler2D g0, g1, g2, g3, tSky, tSoft, tDisc, tWood;
uniform float uTime;
uniform vec4 uFoot; // whatever floats over the board: where, how wide, how dark
uniform vec4 uString[6]; // how far it swings, where it is in the swing, half width, highlight
out vec4 o;
const vec3 LIGHT = vec3(1., .68, .5), STEEL = vec3(.95, .93, 1.), WOOD = vec3(.075, .04, .085);

vec3 unoct(vec2 e){ vec3 d = vec3(e, 1. - abs(e.x) - abs(e.y)); if (d.z < 0.) d.xy = (1. - abs(d.yx)) * vec2(d.x < 0. ? -1. : 1., d.y < 0. ? -1. : 1.); return normalize(d); }
vec2 sphere(vec3 d){ return vec2(.5 + atan(d.x, d.y) / 6.2831853, .5 + asin(clamp(d.z, -1., 1.)) / 3.1415927); }
vec3 sky(sampler2D t, vec3 d){ vec3 c = textureLod(t, sphere(d), 0.).rgb; return c * c * 1.6; }
vec3 hash3(vec3 p){ uvec3 q = uvec3(ivec3(p) + 512); uint h = q.x * 1597334677u ^ q.y * 3812015801u ^ q.z * 2798796415u; uvec3 k = h * uvec3(2246822519u, 3266489917u, 668265263u); k ^= k >> 15; return vec3(k >> 8) / 16777216.; }
vec3 stars(vec3 d, float n, float size, float keep){
  vec3 c = floor(d * n), h = hash3(c), at = normalize((c + .3 + .4 * h) / n);
  float m = fract(h.x * 71.3), b = keep > fract(h.y * 37.7) ? .5 + 5. * pow(m, 9.) : 0.;
  return mix(vec3(.62, .78, 1.), vec3(1., .76, .5), smoothstep(.3, .7, h.z)) * b * smoothstep(size, size * .25, length(d - at));
}
vec3 heat(float t){
  vec3 c = mix(vec3(.02, .10, .42), vec3(.10, .22, .80), clamp(t / .3, 0., 1.));
  c = mix(c, vec3(.70, .10, .62), clamp((t - .3) / .2, 0., 1.)); c = mix(c, vec3(1., .5, .3), clamp((t - .5) / .22, 0., 1.));
  c = mix(c, vec3(1., .8, .45), clamp((t - .72) / .18, 0., 1.)); return mix(c, vec3(1., .97, .88), clamp((t - .9) / .2, 0., 1.));
}
float glow(vec3 q){ float r = dot(q, q) / 38.4; return 1.9 / pow(1. + r, 1.25); }
float gleam(vec3 q, vec3 d, float k){ return pow(clamp(dot(vec3(d.xy, -d.z), -normalize(q)), 0., 1.), k); }
float shadow(vec2 q){ vec2 e = (q - uFoot.xy) / uFoot.z; return 1. - uFoot.w * exp(-dot(e, e)); }
vec3 col = vec3(0.); float tr = 1.;
void lay(vec3 c, float a){ col += tr * a * c; tr *= 1. - a; }

void strings(vec2 rel){
  if (rel.x > 500.) return;
  vec3 q = vec3(rel + uCam.xy, STR); float px = length(vec3(rel, STR - uCam.z)) * uFov / uRes.x * .7, L = glow(q);
  float hot = min(1.5 / (1. + dot(q.xy, q.xy) / 17.6), 1.4), shape = sin(6.2831853 * clamp((q.y + 27.) / 31., 0., 1.)), A = 0.; vec3 C = vec3(0.);
  for (int i = 0; i < 6; i++) {
    vec4 s = uString[i]; float x = q.x - (float(i) - 2.5) * 2.05, w = s.z, a = abs(s.x * shape), k = 1.;
    if (abs(x) > a + w + px * 2.) continue;
    if (a > .02) { // a ringing string shows as a fan of itself, brightest where it is right now
      float at = acos(clamp(x / a, -1., 1.)), n = .39269908, near = a * cos(round(at / n) * n), now = s.x * shape * cos(s.y);
      float t = smoothstep(.02, .12, a); x = mix(x - now, x - near, t); w *= mix(1., .55, t);
      k = mix(1., .42 + .75 * exp(-pow((near - now) / (a * .3 + .01), 2.)), t);
    }
    float cv = clamp((w + px - abs(x)) / (2. * px), 0., 1.) * min(1., w / px) * k;
    float wind = i < 3 ? 1. - .45 * (.5 + .5 * sin(q.y * 55.)) * clamp(1. - px / .03, 0., 1.) : 1., e = clamp(x / w, -1., 1.);
    float I = (.05 + .72 * L * (.3 + .7 * (1. - e * e)) + 1.6 * hot) * wind * (1. + 1.5 * s.w);
    if (cv > A) { A = cv; C = mix(STEEL, vec3(1., .72, .34), s.w) * I; }
  }
  lay(C * pow(shadow(q.xy), .4), A * .98);
}
void disc(vec4 g){
  float R = length(g.xy); if (R < 1.) return;
  float ph = atan(g.y, g.x), s = (R - RI) / (RO - RI), sp = (ph - 2.2 * log(R)) / 6.2831853;
  float n1 = textureLod(tDisc, vec2(sp - uTime * .021, s), 0.).r, n2 = textureLod(tDisc, vec2(sp - uTime * .034, s), 0.).g;
  float b = sqrt(.5 / R), dop = sqrt(1. - b * b) / (1. + b * g.z), gr = sqrt(1. - 1. / R) * dop, f = RI / R;
  float I = f * f * clamp(1. + 2.7 * (n1 - .5) + 1.68 * (n2 - .5), .04, 3.) * clamp((R - RI) / .25, 0., 1.) * clamp((RO - R) / 3., 0., 1.) * gr * gr * gr * 4.2;
  float a = clamp(I * 1.3, .02, .94); lay(heat(gr * pow(f, .55)) * I / a, a);
}
float fretY(float n){ return -31. + 50. * (1. - exp2(-n / 12.)); }
void board(vec2 rel, vec3 d){
  vec3 q = vec3(rel + uCam.xy, BOARD); float x = q.x, y = q.y, dist = length(vec3(rel, BOARD - uCam.z)), L = glow(q);
  vec2 uv = vec2((x + HW) / (2. * HW), (y + 40.) * .0199); float lod = log2(max(1., 60. * dist * uFov / uRes.x));
  vec3 t = (textureLod(tWood, uv, lod).rgb - .5) * 6.; float g = .62 + .2 * t.r + .22 * t.g, rough = (textureLod(tWood, vec2(x, y) * .0586, lod).b - .5) * 6.;
  vec3 C = WOOD * clamp(g, .08, 2.) * L * 1.35 * LIGHT * 1.25 + LIGHT * gleam(q, d, 46.) * (.62 + .16 * rough) * clamp(g, .3, 1.5) * .95;
  float fr = 1. - abs(d.z); fr = .06 + .94 * fr * fr * fr * fr;
  C += sky(tSoft, vec3(d.xy, abs(d.z))) * fr * 1.5 * clamp(.75 + .25 * g, .2, 1.4);
  float n = y < 18.9 ? -12. * log2(1. - (y + 31.) / 50.) : 99., m = clamp(round(n), 1., 24.), f = y - fretY(m), px = dist * dist * uFov / uRes.x * .35;
  C *= 1. - .55 * exp(-f * f * 20.);
  float k = ceil(n);
  if (k == 3. || k == 5. || k == 7. || k == 9. || k == 12. || k == 15. || k == 17.) {
    float z = length(vec2(k == 12. ? abs(x) - 2.05 : x, y - .5 * (fretY(k) + fretY(k - 1.))));
    C = mix(C, vec3(.93, .86, .74) * (.1 + 1.25 * L + .8 * gleam(q, d, 20.)), smoothstep(.42 + px, .42 - px, z));
  }
  float e = sqrt(clamp(1. - f * f / .005625, 0., 1.));
  C = mix(C, STEEL * vec3(1., .78, .52) * (.03 + .75 * L * e + gleam(q, d, 12.) * e * e) * .7, smoothstep(.075 + px, .075 - px, abs(f)));
  float sh = 1.;
  for (int i = 0; i < 6; i++) { float w = (x - (float(i) - 2.5) * 2.05 * 1.086) / (uString[i].z * 1.5); sh *= 1. - .6 * exp(-w * w) * smoothstep(.3, .0, uString[i].x); }
  lay(C * sh * shadow(q.xy) * (.35 + .65 * clamp((HW - abs(x)) / .12, 0., 1.)), 1.);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(g0, p, 0), b = texelFetch(g1, p, 0), c = texelFetch(g2, p, 0), e = texelFetch(g3, p, 0);
  float r2 = floor(b.w / 4. + .01), r1 = b.w - 4. * r2; vec3 d = unoct(e.xy);
  if (r1 < .5) strings(a.xy); if (r2 < .5) strings(e.zw);
  disc(b);
  if (r1 > .5 && r1 < 1.5) strings(a.xy); if (r2 > .5 && r2 < 1.5) strings(e.zw);
  disc(c);
  if (r1 > 1.5) strings(a.xy); if (r2 > 1.5) strings(e.zw);
  if (c.w > 1.5) board(a.zw, d);
  else if (c.w < .5) lay(.72 * (sky(tSky, d) + stars(d, 34., .0024, .3) + .6 * stars(d.yzx, 71., .0016, .26)), 1.);
  o = vec4(col, 1.);
}`

export const DOWN = /* glsl */ `precision highp float; uniform sampler2D t; uniform vec2 px; uniform vec2 uRes; out vec4 o;
void main(){ vec2 u = gl_FragCoord.xy / uRes; vec3 c = min(texture(t, u).rgb, 6.) * 4.;
  for (int i = 0; i < 4; i++) c += min(texture(t, u + px * vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.)).rgb, 6.); o = vec4(c / 8., 1.); }`

export const UPSAMPLE = /* glsl */ `precision highp float; uniform sampler2D t, own; uniform vec2 px; uniform vec2 uRes; uniform float k; out vec4 o;
void main(){ vec2 u = gl_FragCoord.xy / uRes; vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 s = vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.); c += 2. * texture(t, u + px * s * .5).rgb + texture(t, u + px * (i < 2 ? vec2(s.y, 0.) : vec2(0., s.y))).rgb; }
  o = vec4(c / 12. + k * texture(own, u).rgb, 1.); }`

export const FINAL = /* glsl */ `precision highp float; uniform sampler2D t, tGlow; uniform vec2 uRes; uniform float uDim; out vec4 o;
void main(){
  vec2 u = gl_FragCoord.xy / uRes, k = u - .5; vec3 c = texture(t, u).rgb + .06 * texture(tGlow, u).rgb;
  c = pow(1. - exp(-1.3 * c), vec3(.562)); // 1/2.1 gamma and 1.18 contrast in one
  c = clamp(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.28), 0., 1.);
  c *= clamp(1. - .42 * (2.56 * k.x * k.x + 1.25 * k.y * k.y), .3, 1.) * uDim;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .025;
  o = vec4(c, 1.);
}`
