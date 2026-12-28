/* light.js: the light behind the glass. One moving sheet of light, in two moods, for black and for white pages.
   It is see-through, so the colour of the page shows underneath. You never need to edit this file. */
(() => {
  const FRAG = `precision highp float;uniform vec2 R;uniform float t,seed,mood,mid,dust;
float field(vec2 p){float a=t*.05;p+=seed*vec2(3.7,1.9);for(float i=1.;i<5.;i++){p.x+=.62/i*sin(i*1.35*p.y+a*(1.+.25*i)+seed*i);p.y+=.55/i*cos(i*1.15*p.x-a*(.8+.2*i)+seed*1.7*i);}return .5+.5*sin(1.25*p.x+1.6*p.y);}
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5;}
void main(){vec2 u=gl_FragCoord.xy/R,p=(u-.5)*vec2(R.x/R.y,1.)*1.55;
 float e=.012,h=field(p),hx=field(p+vec2(e,0.))-h,hy=field(p+vec2(0.,e))-h;vec3 n=normalize(vec3(-hx/e*.55,-hy/e*.55,1.));
 vec3 l=normalize(vec3(-.45,.75,.55));float d=max(dot(n,l),0.),s=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),18.),rim=pow(1.-n.z,1.6);
 float right=smoothstep(.30,.98,u.x+.10*sin(u.y*3.+seed)),edge=smoothstep(.18,.78,length((u-.5)*vec2(1.,1.25))*1.25),m=mid>1.5?smoothstep(.36,.86,u.y+.05*sin(u.x*4.+seed)):mix(right,edge,mid);
 vec3 c;float a;
 if(mood<.5){ // black: embers seen through smoked glass
  float g=pow(h,2.4)*m*m;c=vec3(1.,.29,.02)*g*.58+vec3(1.,.52,.16)*pow(h,7.)*m*m*.5+vec3(1.,.80,.62)*s*m*.32*h;c+=vec3(1.,.42,.12)*rim*.10*m;c*=mid>.5?.7:.84;a=clamp(max(c.r,max(c.g,c.b)),0.,1.);
 }else{ // white: daylight through clear glass
  float sh=(1.-d)*.30*(.35+.65*m),w=(pow(h,3.)*.12+pow(h,16.)*.55)*m;vec3 grey=vec3(.40,.37,.36),peach=vec3(1.,.45,.07);a=clamp(sh*.62+w,0.,1.);c=(grey*sh*.62+peach*w);float hi=s*.5*m;c=c*(1.-hi)+vec3(1.)*hi;a=a*(1.-hi)+hi;
 }
 float q=grain(gl_FragCoord.xy+seed)*dust;c=clamp(c+q*a,0.,1.);a=clamp(a,max(c.r,max(c.g,c.b)),1.);gl_FragColor=vec4(c,a);}`;
  /* the looks: name: [mood, which fold of light, 1 when the words are in the middle] */
  const LOOKS = {}; for (const m of ['black', 'white']) [[1, 0], [4, 0], [7, 0], [6, 0], [5, 1], [9, 1], [14, 1], [8, 1]].forEach(([s, c], i) => { LOOKS[m + (i + 1)] = [m, s, c]; });
  const MOOD = { black: 0, white: 1 }; let gl, U, cv;
  function start() { if (gl !== undefined) return !!gl; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true }) || null; if (!gl) return false;
    const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const sh = gl.createShader(k); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); gl = null; return false; } gl.attachShader(pr, sh); }
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0); U = {}; for (const k of ['R', 't', 'seed', 'mood', 'mid', 'dust']) U[k] = gl.getUniformLocation(pr, k); return true; }
  window.Light = { LOOKS, start, draw(w, h, mood, seed, mid, t, dust = .022) { if (!start()) return null; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); gl.uniform2f(U.R, w, h); gl.uniform1f(U.t, t); gl.uniform1f(U.seed, seed); gl.uniform1f(U.mood, MOOD[mood]); gl.uniform1f(U.mid, mid); gl.uniform1f(U.dust, dust); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv; } };
})();
