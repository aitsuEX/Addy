// Three steps. TRACE follows light around the hole and writes down what each pixel hits; it only
// runs again when the view or the disc moves. SHADE colours those hits every frame. The rest is glow and grading.
const head = /* glsl */ `
precision highp float;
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
layout(location=0) out vec4 g0; // string hit 1 xy, relative to the camera so half floats stay sharp up close
layout(location=1) out vec4 g1; // disc hit 1: x, y, speed toward us; disc hits passed before each string hit
layout(location=2) out vec4 g2; // disc hit 2: x, y, speed toward us; 0 sky, 1 swallowed
layout(location=3) out vec4 g3; // final direction (octahedral), string hit 2 xy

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
  if (r0 > 55.) { // far away light runs straight: skip to where it starts to bend, or straight to the sky
    float b = dot(p, v), q = b * b - r0 * r0 + 3025.; if (q < 0. || b > 0.) { g3.xy = oct(v); return; }
    p += v * (-b - sqrt(q));
  }
  float r2 = dot(p, p); vec3 a = -1.5 * h2 * p / (r2 * r2 * sqrt(r2));
  for (int i = 0; i < uSteps; i++) {
    float dt = clamp(.075 * sqrt(r2), .02, 3.) * (r2 < 1.2 ? .3 : 1.);
    vec3 vm = v + a * dt * .5, q = p + vm * dt;
    r2 = dot(q, q); a = -1.5 * h2 * q / (r2 * r2 * sqrt(r2));
    vec3 w = vm + a * dt * .5, d = normalize(w), s = q - p;
    float ts = (STR - p.z) / s.z, n0 = dot(p, uN), n1 = dot(q, uN), td = n0 * n1 < 0. ? n0 / (n0 - n1) : 9.;
    if (td < 9. && discs < 2) {
      vec3 k = p + td * s; float X = dot(k, uE1), Y = dot(k, uE2), R = length(vec2(X, Y));
      if (R > RI && R < RO) {
        vec4 o = vec4(X, Y, dot((-Y * uE1 + X * uE2) / R, d), 0.);
        if (discs == 0) g1 = o; else g2 = o;
        discs++;
      } else td = 9.;
    }
    if (ts >= 0. && ts < 1. && strings < 2) {
      vec2 k = p.xy + ts * s.xy;
      if (abs(k.x) < HW && k.y < 60.) {
        float before = float(discs) - (td < 9. && td > ts ? 1. : 0.);
        if (strings == 0) { g0.xy = k - uCam.xy; rank = before; } else { g3.zw = k - uCam.xy; rank += 4. * before; }
        strings++;
      }
    }
    p = q; v = w;
    if (r2 < 1.008) { state = 1.; break; }
    if (r2 > 4000.) break;
  }
  g1.w = rank; g2.w = state; g3.xy = oct(normalize(v));
}`

export const SHADE = head + /* glsl */ `
uniform sampler2D g0, g1, g2, g3, tSky, tDisc;
uniform float uTime, uSky;
uniform vec4 uString[6]; // how far it swings, where it is in the swing, half width, highlight
out vec4 o;
const vec3 STEEL = vec3(.95, .93, 1.);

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
vec3 col = vec3(0.); float tr = 1.;
void lay(vec3 c, float a){ col += tr * a * c; tr *= 1. - a; }

void strings(vec2 rel){
  if (rel.x > 500.) return;
  vec3 q = vec3(rel + uCam.xy, STR); float px = length(vec3(rel, STR - uCam.z)) * uFov / uRes.x * .7, L = glow(q);
  float hot = min(1.5 / (1. + dot(q.xy, q.xy) / 17.6), 1.4), shape = sin(6.2831853 * clamp((q.y + 46.) / 50., 0., 1.)), A = 0.; vec3 C = vec3(0.);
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
    float I = (.03 + .5 * L * (.3 + .7 * (1. - e * e)) + 1.6 * hot) * wind * (1. + 1.5 * s.w);
    if (cv > A) { A = cv; C = mix(STEEL, vec3(1., .72, .34), s.w) * I; }
  }
  lay(C, A * .98 * smoothstep(5., 24., length(rel)) * smoothstep(50., 32., -q.y)); // gone before they reach the words
}
void disc(vec4 g){
  float R = length(g.xy); if (R < 1.) return;
  float ph = atan(g.y, g.x), s = (R - RI) / (RO - RI), sp = (ph - 2.2 * log(R)) / 6.2831853;
  float n1 = textureLod(tDisc, vec2(sp - uTime * .021, s), 0.).r, n2 = textureLod(tDisc, vec2(sp - uTime * .034, s), 0.).g;
  float b = sqrt(.5 / R), dop = sqrt(1. - b * b) / (1. + b * g.z), gr = sqrt(1. - 1. / R) * dop, f = RI / R;
  float I = f * f * clamp(1. + 2.7 * (n1 - .5) + 1.68 * (n2 - .5), .04, 3.) * clamp((R - RI) / .25, 0., 1.) * clamp((RO - R) / 3., 0., 1.) * gr * gr * gr * 4.2;
  float a = clamp(I * 1.3, .02, .94); lay(heat(gr * pow(f, .55)) * I / a, a);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(g0, p, 0), b = texelFetch(g1, p, 0), c = texelFetch(g2, p, 0), e = texelFetch(g3, p, 0);
  float r2 = floor(b.w / 4. + .01), r1 = b.w - 4. * r2; vec3 d = unoct(e.xy);
  if (r1 < .5) strings(a.xy); if (r2 < .5) strings(e.zw);
  disc(b);
  if (r1 > .5 && r1 < 1.5) strings(a.xy); if (r2 > .5 && r2 < 1.5) strings(e.zw);
  disc(c);
  if (r1 > 1.5) strings(a.xy); if (r2 > 1.5) strings(e.zw);
  if (c.w < .5) lay(uSky * sky(tSky, d) + .5 * stars(d, 34., .0021, .16), 1.); // mostly empty, on purpose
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
