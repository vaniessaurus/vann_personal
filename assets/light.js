/* light.js: the light behind everything. It is one picture for the whole screen, drawn once per frame, so it stays smooth.
   While you travel it travels with you: it rushes past, leans and turns, and the next page opens inside it like a drop of water.
   You never need to edit this file. */
(() => {
  const FRAG = `precision highp float;uniform vec2 R,focus,dir;uniform vec3 a,b;uniform vec4 va,vb;uniform float t,w,front,round,wide;
float field(vec2 p,float seed){float q=t*.05;p+=seed*vec2(3.7,1.9);for(float i=1.;i<5.;i++){p.x+=.62/i*sin(i*1.35*p.y+q*(1.+.25*i)+seed*i);p.y+=.55/i*cos(i*1.15*p.x-q*(.8+.2*i)+seed*1.7*i);}return .5+.5*sin(1.25*p.x+1.6*p.y);}
vec3 sky(vec2 u,vec2 q,vec3 k,vec4 o){float z=o.x,cr=cos(o.w),sr=sin(o.w);vec2 p=mat2(cr,sr,-sr,cr)*q*exp2(-z)+o.yz;
 float e=.012,h=field(p,k.x),hx=field(p+vec2(e,0.),k.x)-h,hy=field(p+vec2(0.,e),k.x)-h;vec3 n=normalize(vec3(-hx/e*.55,-hy/e*.55,1.));
 vec3 l=normalize(vec3(-.45,.75,.55));float d=max(dot(n,l),0.),s=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),18.),rim=pow(1.-n.z,1.6);
 float right=smoothstep(.30,.98,u.x+.10*sin(u.y*3.+k.x)),edge=smoothstep(.18,.78,length((u-.5)*vec2(1.,1.25))*1.25),left=smoothstep(.30,.98,1.-u.x+.10*sin(u.y*3.+k.x)),low=smoothstep(.36,.86,(k.z>3.5?1.-u.y:u.y)+.05*sin(u.x*4.+k.x));
 float m=k.z<.5?right:k.z<1.5?edge:k.z<2.5||k.z>3.5?low:left;m=mix(m,.85,min(1.,(abs(z)+length(o.yz))*1.2));
 if(k.y<.5){float g=pow(h,2.4)*m*m;vec3 c=vec3(1.,.29,.02)*g*.58+vec3(1.,.52,.16)*pow(h,7.)*m*m*.5+vec3(1.,.80,.62)*s*m*.32*h+vec3(1.,.42,.12)*rim*.10*m;c*=k.z>.5&&k.z<2.5?.7:.84;c=clamp(c,0.,1.);return vec3(.043)*(1.-max(c.r,max(c.g,c.b)))+c;}
 float sh=(1.-d)*.30*(.35+.65*m)*.62,v=(pow(h,3.)*.12+pow(h,16.)*.55)*m,hi=s*.5*m,al=clamp(sh+v,0.,1.);vec3 c=vec3(.40,.37,.36)*sh+vec3(1.,.45,.07)*v;return mix(c+vec3(1.-al),vec3(1.),hi);}
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(p,vec2(39.346,11.135)))*24634.6345)-1.;}
void main(){vec2 u=gl_FragCoord.xy/R,asp=vec2(R.x/R.y,1.),q=(u-.5)*asp*1.55;vec3 c;
 if(w<.5)c=sky(u,q,a,va);
 else{ // the edge of the next page: round when you dive, a slope when you are thrown
  vec2 g=(u-focus)*asp;float wob=.035*sin(g.x*3.1+t*2.)*cos(g.y*2.7-t*1.6),r=length(g),e=round>.5?front-r+wob*min(1.,front*2.):round<-.5?r-front-wob*min(1.,front*2.):front+dot(g,dir)+wob*2.;vec2 n=round>.5?g/max(r,.001):round<-.5?-g/max(r,.001):-dir;
  float lens=exp(-pow(e/.075,2.))*(1.-wide),m=smoothstep(-.006-wide*.5,.006+wide*.5,e);
  if(m<.001)c=sky(u,q-n*lens*.16,a,va);else if(m>.999)c=sky(u,q+n*lens*.42,b,vb);else c=mix(sky(u,q-n*lens*.16,a,va),sky(u,q+n*lens*.42,b,vb),m);
  float rimlight=exp(-pow((e-.004)/.007,2.))*(1.-wide),glow=exp(-max(e,0.)/.06)*step(0.,e)*(1.-wide);c+=vec3(1.,.93,.86)*rimlight*.55+vec3(1.,.36,.04)*glow*(b.y<.5?.34:-.0);if(b.y>.5)c=mix(c,vec3(1.,.62,.36),glow*.34);
 }
 gl_FragColor=vec4(clamp(c+grain(gl_FragCoord.xy+fract(t))*.0065,0.,1.),1.);}`;
  /* the looks: name: [which fold of light, 0 black or 1 white, 0 light on the right, 1 light around the edges, 2 light at the top, 3 light on the left, 4 light at the bottom] */
  const LOOKS = {}; ['black', 'white'].forEach((m, k) => [[1, 0], [4, 0], [7, 0], [6, 0], [5, 1], [9, 1], [14, 1], [8, 1]].forEach(([s, c], i) => { LOOKS[m + (i + 1)] = [s, k, c]; }));
  const look = e => LOOKS[[...e.classList].find(c => LOOKS[c])] || [1, 1, 0], NAMES = ['R', 'focus', 'dir', 'a', 'b', 'va', 'vb', 't', 'w', 'front', 'round', 'wide'];

  function make(cv) { // one drawing surface. Gives null when this browser can't do it
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return null;
    const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const sh = gl.createShader(k); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return null; } gl.attachShader(pr, sh); }
    gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.bindAttribLocation(pr, 0, 'p'); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const U = {}; NAMES.forEach(k => U[k] = gl.getUniformLocation(pr, k)); let lost = false; cv.addEventListener('webglcontextlost', () => { lost = true; });
    return { get lost() { return lost; }, end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); }, draw(w, h, s) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } const v = { w: 0, t: 0, front: 0, round: 1, wide: 0, focus: [.5, .5], dir: [1, 0], b: [1, 1, 0], va: [0, 0, 0, 0], vb: [0, 0, 0, 0], ...s, R: [w, h] };
      for (const k of NAMES) { const x = v[k]; typeof x === 'number' ? gl.uniform1f(U[k], x) : x.length === 2 ? gl.uniform2fv(U[k], x) : x.length === 3 ? gl.uniform3fv(U[k], x) : gl.uniform4fv(U[k], x); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    } };
  }
  window.Light = { LOOKS, look, make };
})();
