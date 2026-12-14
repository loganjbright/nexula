/**
 * The look: four light themes (paper backgrounds, ink-coloured neuron, a coloured signal),
 * the neuron's shader, the background shader and the final grain/vignette pass.
 *
 * Themes are on trial: the app shows a small switcher so they can be compared on a phone.
 * To settle on one, keep it in THEMES and delete the switcher in main.ts.
 */
import * as THREE from 'three';

export type ThemeId = 'cobalt' | 'atlas' | 'halo' | 'aura';
export interface Theme {
  id: ThemeId; name: string;
  /** Background style in BG_FRAG. */
  bg: number;
  /** Ink colour the neuron is drawn in (parts lean towards it), and its edge colour. */
  ink: [number, number, number]; rim: [number, number, number];
  /** Signal head colour, and the trail: one colour, or a gradient from head to tail. */
  head: string; trail: string | string[];
  grain: number; vig: number;
  /** Background colour of the quiet zone behind the neuron. */
  calm: [number, number, number];
  /** Page colour for the HTML around the canvas (loading screen, browser bar). */
  paper: string;
}
export const THEMES: Theme[] = [
  { id: 'cobalt', name: 'Cobalt print', bg: 0, ink: [.07, .19, .56], rim: [.12, .28, .72], head: '#ff6a3d', trail: '#ff6a3d', grain: 1.3, vig: .08, calm: [.94, .91, .84], paper: '#efe8d6' },
  { id: 'atlas', name: 'Atlas', bg: 2, ink: [.24, .14, .09], rim: [.4, .25, .15], head: '#d6342a', trail: '#d6342a', grain: 1.2, vig: .08, calm: [.95, .93, .88], paper: '#f2ede0' },
  { id: 'halo', name: 'Light halo', bg: 1, ink: [.06, .14, .42], rim: [.15, .3, .7], head: '#2f5bff', trail: '#5b8cff', grain: 1.1, vig: .08, calm: [.965, .955, .935], paper: '#f6f3ee' },
  { id: 'aura', name: 'Pastel aura', bg: 3, ink: [.12, .12, .16], rim: [.3, .3, .4], head: '#ff3d8b', trail: ['#ff7a2e', '#ff3d8b', '#1fc8d0'], grain: 1.3, vig: .08, calm: [.965, .955, .94], paper: '#f6f3ef' },
];

const NOISE = `
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}`;

/** uA is the cell body on screen (pixels), uB the axon end; rings centre on uA. */
export const BG_FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform int uStyle; uniform vec2 uA,uB; uniform float uCalm,uCalmR,uRing; uniform vec3 uCalmCol;
${NOISE}
vec3 aura(float r){return mix(mix(vec3(1.,.58,.22),vec3(1.,.3,.62),smoothstep(0.,.22,r)),vec3(.15,.75,.85),smoothstep(.2,.5,r));}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y); float t=uTime; vec3 col;
  vec2 c=uA/uRes; c.x*=asp; float rc=length(p-c);
  if(uStyle==0){            // cobalt print: cream paper, faint printed rings
    col=vec3(.94,.91,.84);
    col-=vec3(.03,.035,.04)*((fbm(p*vec2(40.,6.))*.5+fbm(p*9.)*.5)-.5)*1.4;
    col-=vec3(.05,.045,.03)*smoothstep(.3,1.2,length((uv-.5)*vec2(1.,1.4)));
    col=mix(col,vec3(.5,.62,.86),pow(.5+.5*cos(rc*90.),14.)*exp(-rc*3.)*.28*uRing);
  } else if(uStyle==1){     // light halo: pale blue rings ripple out from the cell body
    col=vec3(.965,.955,.935);
    col=mix(col,vec3(.55,.68,.95),pow(.5+.5*cos(rc*70.-t*1.),12.)*exp(-rc*2.6)*.35*uRing);
    col=mix(col,vec3(.75,.82,.98),exp(-rc*4.)*.35*uRing);
  } else if(uStyle==2){     // atlas: graph paper
    col=vec3(.95,.93,.88)-vec3(.02,.02,.025)*(fbm(p*25.)-.5);
    vec2 g=abs(fract(p*14.)-.5); col=mix(col,vec3(.55,.4,.3),(1.-smoothstep(0.,.03,min(g.x,g.y)))*.1);
    vec2 G=abs(fract(p*2.8)-.5); col=mix(col,vec3(.55,.4,.3),(1.-smoothstep(0.,.012,min(G.x,G.y)))*.18);
  } else {                  // pastel aura: a soft bloom in the top-left corner
    col=vec3(.965,.955,.94);
    vec2 q=p-(vec2(asp*.02,.98)+.05*vec2(sin(t*.12),cos(t*.1)));
    q+=.06*vec2(fbm(p*2.5+t*.05),fbm(p*2.5-t*.05));
    float r=length(q);
    col=mix(col,mix(aura(r),vec3(1.),.25),exp(-r*r*5.)*.6);
  }
  vec2 pa=gl_FragCoord.xy-uA, ba=uB-uA; float hh=clamp(dot(pa,ba)/max(dot(ba,ba),1.),0.,1.);
  float dd=length(pa-ba*hh);
  col=mix(col,uCalmCol,.85*uCalm*(1.-smoothstep(uCalmR*.35,uCalmR*1.7,dd)));
  gl_FragColor=vec4(col,1.);
}`;

export const FINAL = {
  uniforms: { tDiffuse: { value: null }, uGrain: { value: .07 }, uTime: { value: 0 }, uVig: { value: .08 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uGrain,uTime,uVig; varying vec2 vUv;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      c*=mix(1.-uVig,1.,smoothstep(1.1,.2,length((vUv-.5)*vec2(1.,1.3))));
      float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.3)*vec2(91.,37.),vec2(127.1,311.7)))*43758.5453)-.5;
      gl_FragColor=vec4(c+g*uGrain,1.);
    }`,
};

export const NEURON_VERT = `
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 p=vec4(position,1.); vec3 nn=normal;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p; nn=mat3(instanceMatrix)*nn;
  #endif
  vec4 mv=modelViewMatrix*p;
  vN=normalize(normalMatrix*nn); vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
/**
 * Lit, solid ink (uGlass 0) or a see-through glass shell (uGlass 1).
 * uLit lifts a part towards its own colour (selection), uDim pushes it back, uFlash is the signal.
 * uOp fades whole parts in and out between levels.
 */
export const NEURON_FRAG = `
uniform vec3 uColor,uRim,uTint,uFlashCol; uniform float uRimK,uCore,uAlpha,uOp,uGlass,uLit,uDim,uFlash;
varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n=normalize(vN), v=normalize(vV);
  if(!gl_FrontFacing) n=-n;
  float f=1.-abs(dot(n,v)), fr=f*f;
  vec3 rim=mix(uRim,uTint,uLit*.6);
  vec3 base=mix(uColor,uTint,uLit*.55);
  vec3 L=normalize(vec3(-.35,.65,.65)), L2=normalize(vec3(.6,-.45,.3));
  float nl=dot(n,L), dif=max(nl,0.)*.7+.22*(nl*.5+.5), dif2=max(dot(n,L2),0.)*.22;
  float spec=pow(max(dot(n,normalize(L+v)),0.),36.)*.3;
  float dim=mix(1.,.58,uDim);
  vec3 solid=(base*(.1+dif*.78+dif2)+spec*.7+rim*fr*1.15*uRimK)*dim*(1.+uLit*.3)+uTint*uLit*.14;
  vec3 ghost=(base*uCore*(1.+uLit*2.5)*1.6+rim*fr*2.)*dim*(1.+uLit*1.2);
  vec3 c=mix(solid,ghost,uGlass)+uFlashCol*uFlash*(.6+fr);
  float aG=clamp(uAlpha*(uCore+fr*1.2)*dim,0.,1.);
  gl_FragColor=vec4(c,clamp((mix(mix(1.,.8,uDim),aG,uGlass)+uFlash*.6)*uOp,0.,1.));
}`;

/* ---------- signal sprites ---------- */
function spriteTex(star: boolean) {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d')!, r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(star ? .08 : .2, 'rgba(255,255,255,.8)');
  r.addColorStop(star ? .25 : .5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
  if (star) {
    for (const [w, h] of [[s, 3], [3, s]] as const) {
      const l = g.createLinearGradient(0, 0, w > h ? s : 0, w > h ? 0 : s);
      l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l; g.fillRect((s - w) / 2, (s - h) / 2, w, h);
    }
  }
  return new THREE.CanvasTexture(c);
}
let DOT: THREE.Texture | null = null, STAR: THREE.Texture | null = null;
/** A soft dot (or a four-point star) that always draws on top of the neuron. */
export function sprite(star: boolean, scale: number) {
  const map = star ? (STAR ??= spriteTex(true)) : (DOT ??= spriteTex(false));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
  s.scale.setScalar(scale); s.renderOrder = 10; return s;
}
