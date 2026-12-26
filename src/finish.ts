import { Effect, StandardMaterial } from '@babylonjs/core'
import { defaultVertexShader } from '@babylonjs/core/Shaders/default.vertex'
import { defaultPixelShader } from '@babylonjs/core/Shaders/default.fragment'

// Use the engine's texture, animation, shadow and fog passes. Each surface
// has its own effect key, so the fabric material can't acquire the hair lobe.
function surface(name: string, light: string, preLight = '', uniforms: string[] = []) {
  const key = 'duel' + name
  Effect.ShadersStore[key + 'VertexShader'] = defaultVertexShader.shader
    .replace('#define CUSTOM_VERTEX_DEFINITIONS', 'varying vec3 actorPoint;')
    .replace('#define CUSTOM_VERTEX_UPDATE_POSITION', 'actorPoint=positionUpdated;')
  Effect.ShadersStore[key + 'PixelShader'] = defaultPixelShader.shader
    .replace(
      '#define CUSTOM_FRAGMENT_DEFINITIONS',
      'varying vec3 actorPoint;' + uniforms.map((k) => 'uniform vec4 ' + k + ';').join('')
    )
    .replace('#define CUSTOM_FRAGMENT_UPDATE_DIFFUSE', preLight)
    .replace('#define CUSTOM_FRAGMENT_BEFORE_FOG', light)
    .replace(
      'specularColor=specularMapColor.rgb;',
      name === 'Dermis'
        ? 'specularColor*=.51+specularMapColor.rgb*2.1;'
        : 'specularColor=specularMapColor.rgb;'
    )
  return (m: StandardMaterial) => {
    if (m.getScene().getEngine().getCaps().standardDerivatives)
      m.customShaderNameResolve = (_name, entries) => {
        entries.push(...uniforms)
        return key
      }
  }
}

// Find the fibre direction on the actual strand in world space. The second,
// wider sheen carries the colour of the fibre. Use symmetric lobes so root
// and tip can be in either direction in the atlas.
export const groomLight = surface(
  'Locks',
  `
#ifdef DIFFUSE
vec3 across = dFdx(vPositionW)*dFdy(vDiffuseUV.x) - dFdy(vPositionW)*dFdx(vDiffuseUV.x);
vec3 strand = across*inversesqrt(max(1.e-18,dot(across,across)));
vec3 H=normalize(viewDirectionW+vec3(-.44,.81,-.32));
float facing=abs(dot(normalW, viewDirectionW));
float bend=dot(strand,H);
float keyLight=exp(-48.*bend*bend);
float glint=dot(strand,normalize(viewDirectionW+vec3(.24,.85,.45)));
float secondary=exp(-18.*glint*glint);
float fiber=actorPoint.y*240.+actorPoint.z*1723.+actorPoint.x*1017.;
float detail=1.-smoothstep(.8,3.14,fwidth(fiber));
float striation=sin(fiber+1.3*sin(fiber*.46));
color.rgb*=1.+.083*striation*detail;
keyLight*=1.+.29*striation*detail;
float rim=pow(max(0.,1.-facing),2.);
float scatter=.25+.75*smoothstep(-.5,.82,normalW.y);
float occlusion=smoothstep(-.04,.18,actorPoint.y)+.34;
vec3 gloss=mix(vec3(.88,.83,.76),baseColor.rgb,.46);
color.rgb=color.rgb*.91+(.062*keyLight*gloss+.136*baseColor.rgb*secondary)*scatter*occlusion;
color.rgb+=rim*(baseColor.rgb+.19)*(.089+scatter*.13);
#endif
`
)

// Directional fill in shadow, a small warm grazing response at the ear and
// cheek and a very broad, low-amplitude specular response on the T zone.
export const skinLight = surface(
  'Dermis',
  `
float incidence = clamp(dot(normalW,viewDirectionW),0.,1.);
float acrossFace = abs(actorPoint.z);
float front = smoothstep(.045,.104,actorPoint.x);
float orbit=1.-smoothstep(.008,.021,abs(actorPoint.y-.012));
float ridge = (1.-smoothstep(.005,.032,acrossFace))*front;
float cheek = (1.-smoothstep(.012,.047,abs(actorPoint.y+.033)))*front;
float hem = pow(1.-incidence,3.) * smoothstep(-.128,.034,actorPoint.y);
vec3 halfWay=normalize(viewDirectionW+vec3(-.39,.78,-.58));
float broad = pow(max(0.,dot(normalW,halfWay)),15.);
float sheen = pow(max(0.,dot(normalW,halfWay)),65.);
float shade = (1.-smoothstep(-.102,.028,actorPoint.y)) * (1.-smoothstep(-.045,.113,actorPoint.x));
float hot = .28+.51*ridge+.24*cheek;
#ifdef SPECULAR
float glossMap=texture2D(specularSampler,vSpecularUV).r;
hot*=mix(.72,1.42,glossMap);
color.rgb+=vec3(1.,.946,.89)*pow(max(0.,dot(normalW,halfWay)),138.)*glossMap*.122*front;
#endif
color.rgb=mix(color.rgb,color.rgb*vec3(.96,.78,.70),.29*shade);
color.rgb+=baseColor.rgb*vec3(.23,.106,.058)*hem;
color.rgb+=vec3(1.,.82,.73)*(.062*broad+.076*sheen)*hot*(1.-.69*orbit);
color.rgb*=1.-.19*smoothstep(.055,.122,actorPoint.y);
`,
  `
#ifdef DIFFUSE
// Express both colour sheets in the same eye-local coordinate frame.
// Keep UVs continuous throughout the blink, including the eyelid crease.
float cols = orbitData.w;
float magnify = cols<4.?1.:1.32;
vec2 tile=fract(vec2(vDiffuseUV.x*cols,(1.-vDiffuseUV.y)*2.));
float px=(abs(tile.x-orbitData.x)-orbitData.z)*magnify;
float py=(tile.y-orbitData.y)*magnify;
float blink=clamp(lidData.x+lidData.y*sign(actorPoint.z),0.,1.);
float ex=px/.145;
float halfWidth=1.-smoothstep(.83,1.12,abs(ex));
float arch=max(0.,1.-ex*ex);
float bottom=.025+.028*arch-.022*ex;
float top=.004-.042*arch-.022*ex;
float closed=.018+.014*arch-.021*ex;
float upper=mix(top,closed,blink);
float lower=mix(bottom,closed,blink);
float visibleMask = smoothstep(.038,.085,actorPoint.x);
float region=smoothstep(-.087,-.049,py)*(1.-smoothstep(.072,.11,py))*halfWidth*visibleMask;
float cover=1.-smoothstep(upper-.007,upper+.005,py)*(1.-smoothstep(lower-.004,lower+.006,py));
vec2 cheekUV=vec2(vDiffuseUV.x, vDiffuseUV.y + (py-.117-.019*ex*ex)/magnify*.5);
vec3 flesh=texture2D(diffuseSampler,cheekUV).rgb;
float crease=exp(-pow(abs(py-upper+.043)/.012,2.));
vec3 lid=flesh*vec3(.96,.889,.858)*(1.-.14*crease);
float widthLid=clamp(fwidth(py-upper),.001,.05);
float shortLine=exp(-pow(abs(py-upper)/.021,2.));
float lash=(1.-smoothstep(.004,.012+.54*widthLid,abs(py-upper)))*min(1.,.028/widthLid);
lid*=1.-.31*shortLine-.60*lash;
float opacity=mix(cover,1.,smoothstep(.7,.96,blink));
baseColor.rgb=mix(baseColor.rgb,lid*vColor.rgb,opacity*region*smoothstep(.0,.32,blink));
float wet=exp(-pow(abs(py-lower+.003)/.005,2.))*arch;
float lit=1.-smoothstep(.0,.52,blink);
float rim=length(vec2(px/.049,(py+.002)/.055));
float iris=exp(-pow(abs(rim-1.)/.13,2.));
baseColor.rgb*=1.-.145*iris*region*(1.-cover)*lit;
baseColor.rgb+=vec3(.107,.087,.074)*wet*region*lit;
float sparkle=exp(-pow(abs(px+.009)/.009,2.)-pow(abs(py+.013)/.01,2.));
baseColor.rgb+=vec3(.6,.55,.51)*sparkle*region*(1.-smoothstep(.0,.38,blink));
// Fill the extreme upper forehead from clean skin instead of stretching a
// single row of eyebrow pixels over the entire forehead.
float forehead=smoothstep(.062,.088,actorPoint.y)*visibleMask;
vec3 bridge=texture2D(diffuseSampler,vec2(vDiffuseUV.x+(orbitData.x-tile.x)*.72/cols,vDiffuseUV.y+tile.y*.5-.008)).rgb;
if(cols<4.)baseColor.rgb=mix(baseColor.rgb,bridge*vColor.rgb,.76*forehead);
#endif
`,
  ['orbitData', 'lidData']
)

export const wovenLight = surface(
  'Weave',
  `
vec3 axis=abs(normalW);
float rimThread=pow(1.-abs(dot(normalW,viewDirectionW)),3.);
vec2 thread=vec2(actorPoint.z+actorPoint.x*.64,actorPoint.y-actorPoint.x*.31)*1080.;
vec2 grad=fwidth(thread);
vec2 visible=1.-smoothstep(vec2(.63),vec2(3.13),grad);
float warp=sin(thread.x+.43*sin(thread.y*.53))*visible.x;
float weft=sin(thread.y+.36*sin(thread.x*.49))*visible.y;
color.rgb*=1.+.051*warp+.041*weft+.045*warp*weft;
color.rgb+=vec3(.051,.044,.038)*rimThread*(.3+.7*axis.y);
`
)

// Directional reflections move across the forged bevels as the wrist turns.
// Fade sub-pixel marks before the field camera can alias them.
export const steelLight = surface(
  'Steel',
  `
float grey=1.-smoothstep(.15,.32,abs(baseColor.r-baseColor.b));
float mask=grey*smoothstep(.072,.29,baseColor.b);
vec3 reflected=reflect(-viewDirectionW,normalW);
float skyBand=smoothstep(-.12,.41,reflected.y);
float strip=exp(-pow(abs(reflected.y-.21+actorPoint.x*.23)*9.,2.));
float seam=actorPoint.y*1480.+sin(actorPoint.x*61.)*.13;
float hairline=sin(seam)*(1.-smoothstep(.72,3.14,fwidth(seam)));
vec3 polish=mix(vec3(.085,.104,.144),vec3(.48,.604,.731),skyBand);
vec3 blade=color.rgb*.716+polish*.28+vec3(.34,.324,.283)*strip;
color.rgb=mix(color.rgb,blade*(1.+.055*hairline),mask);
`
)
export const javelinLight = surface(
  'AshAndSteel',
  `
float x=actorPoint.x;
vec3 reflected=reflect(-viewDirectionW,normalW);
float bevel=smoothstep(-.02,.21,reflected.y);
float flare=exp(-pow(abs(reflected.y-.21+x*.76)*10.,2.));
float tip=smoothstep(-.305,-.29,x);
vec3 forged=mix(vec3(.13,.18,.26),vec3(.76,.88,.96),bevel);
color.rgb=mix(color.rgb,color.rgb*.52+forged*.51+vec3(.47,.42,.335)*flare,tip);
float grain=actorPoint.y*1144.+actorPoint.z*704.+sin(x*21.)+sin(x*6.)*3.;
float wood=step(x,-.59)*step(.24,abs(x+1.))*step(-1.84,x);
color.rgb*=1.+.17*wood*sin(grain)*(1.-smoothstep(.8,2.9,fwidth(grain)));
float cord=sin(x*414.+atan(actorPoint.y,actorPoint.z+.00001)*2.);
color.rgb+=vec3(.046,.035,.026)*step(abs(x+1.),.228)*cord*(1.-smoothstep(.7,3.,fwidth(cord)));
`
)
export const laminateLight = surface(
  'Timber',
  `
float grain=actorPoint.x*953.+3.*sin(actorPoint.y*38.)+.31*sin(42.*actorPoint.x+actorPoint.y*64.);
float wood=smoothstep(.021,.22,baseColor.r-baseColor.b)*(1.-smoothstep(.43,.76,baseColor.r));
float rings=.71*sin(grain)+.29*sin(2.8*grain+.65);
color.rgb*=1.+wood*.216*rings*(1.-smoothstep(.88,3.12,fwidth(grain)));
`
)
