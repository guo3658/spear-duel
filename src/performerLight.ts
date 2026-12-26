import { Effect, PBRMaterial, AbstractMesh } from '@babylonjs/core'
import { pbrVertexShader } from '@babylonjs/core/Shaders/pbr.vertex'
import { pbrPixelShader } from '@babylonjs/core/Shaders/pbr.fragment'

// Keep the original tangent maps, shadows, skinning, alpha cutouts, and
// morph targets. Only modify the light response of the known costume atlases.
const weave = `
#ifdef ALBEDO
vec2 thread = vAlbedoUV * 3920.;
float lod = 1. - smoothstep(1.6, 4.4, length(fwidth(thread)));
float fibre = sin(thread.x + .48*sin(thread.y)) * sin(thread.y);
float stitch = sin((thread.x+thread.y)*.155)*sin(thread.y*.41);
float warp = 1.-smoothstep(1.3,3.,length(fwidth(thread))*.32);
float skinMask = smoothstep(.025,.17,surfaceAlbedo.r-surfaceAlbedo.g)
               *smoothstep(.008,.08,surfaceAlbedo.g-surfaceAlbedo.b);
float cloth = (1. - skinMask)*smoothstep(.008,.06,dot(surfaceAlbedo,vec3(.33)));
surfaceAlbedo *= 1.+cloth*(.12*fibre*lod+.049*stitch*warp);
#endif`
const finish = `
float cosView=clamp(abs(dot(normalW,viewDirectionW)),0.,1.);
float edge=pow(1.-cosView,2.7);
float skylight=smoothstep(-.36,.75,normalW.y);
float back=clamp(.52+.34*normalW.y-.32*normalW.x,0.,1.);
vec3 warm=vec3(1.,.64,.36);
`
// Rest-space coordinates follow the same mesh through skinning and facial morphs.
const face = `
vec3 facePt = vActorBind - EYE_ORIGIN;
vec2 socket = vec2(abs(facePt.x)-.031,facePt.y);
float orbit = 1.-smoothstep(.007,.023,length(socket*vec2(.82,1.38)));
float eyeMask = orbit * smoothstep(.001,.010,facePt.z);
float cheek = exp(-2400.*dot(vec2(socket.x-.011,socket.y+.032),vec2(socket.x-.011,socket.y+.032)));
float pore = sin(dot(vActorBind, vec3(2493.,1927.,316.)))*sin(dot(vActorBind,vec3(-721.,1861.,2138.)));
float fine = 1.-smoothstep(.0004,.0017,length(fwidth(vActorBind)));
float hair=1.-smoothstep(.011,.052,max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b)));
vec3 halfLight=normalize(viewDirectionW+vec3(-.51,.83,.16));
float spec=pow(max(.0,dot(normalW,halfLight)),34.);
float gloss=pow(max(.0,dot(normalW,halfLight)),92.);
float sheen=pow(max(.0,dot(normalW,halfLight)),8.);
float skinTone=smoothstep(.016,.09,surfaceAlbedo.r-surfaceAlbedo.g)*(1.-hair);
float underJaw=1.-smoothstep(-.13,-.08,facePt.y);
float frontFace=smoothstep(-.02,.018,facePt.z);
float soft=pow(max(.0,dot(normalW,halfLight)),6.);
finalColor.rgb*=mix(vec3(.79,.74,.72),vec3(1.06,1.045,1.04),skylight);
finalColor.rgb*=1.-.19*underJaw*(1.-frontFace);
finalColor.rgb+=skinTone*(vec3(.075,.047,.035)*soft+vec3(.06,.023,.013)*back*edge);
finalColor.rgb+=skinTone*(vec3(.039,.031,.026)*spec+vec3(.051,.016,.009)*edge*back);
finalColor.rgb+=vec3(.034,.037,.041)*gloss*(1.-skinTone);
finalColor.rgb+=hair*(.007*sheen+.012*spec)*vec3(1.,.82,.62);
finalColor.rgb+=warm*edge*back*(.043+.065*hair);
finalColor.rgb *= 1.+.032*pore*fine*skinTone;
finalColor.rgb += cheek*skinTone*vec3(.019,.004,.002);
vec3 eyeHalf=normalize(viewDirectionW+vec3(-.48,.55,.13));
float sparkle=pow(max(dot(eyeHalf,normalW),0.),164.);
finalColor.rgb+=eyeMask*vec3(.81,.89,1.)*(.55*sparkle+.18*gloss);

`
const fabric = `
float braid=smoothstep(.16,.5,surfaceAlbedo.r)*smoothstep(.06,.25,surfaceAlbedo.g)
           *(1.-smoothstep(.39,.74,surfaceAlbedo.b/max(.01,surfaceAlbedo.r)));
float satin=pow(clamp(dot(normalW,normalize(viewDirectionW+vec3(-.5,.88,-.25))),0.,1.),12.);
finalColor.rgb*=.86+.23*skylight;
finalColor.rgb+=warm*(.045+.102*back)*edge;
finalColor.rgb+=satin*(vec3(.021,.022,.032)+braid*vec3(.23,.155,.065));
`
const gear = `
float lacquer=pow(max(0.,dot(normalW,normalize(viewDirectionW+vec3(-.48,.86,.21)))),52.);
finalColor.rgb+=vec3(.85,.92,1.)*.094*lacquer + warm*.066*edge*back;
`
const hair = `
float reflection=pow(abs(dot(normalW,normalize(viewDirectionW+vec3(.33,.86,.1)))),14.);
float lockPhase=1732.*vActorBind.x+537.*vActorBind.z+24.*sin(vActorBind.y*11.);
float wisps=sin(lockPhase)*(1.-smoothstep(.67,3.,fwidth(lockPhase)));
finalColor.rgb*=.88+.13*wisps;
finalColor.rgb+=warm*(.065*reflection+.13*edge*back)*(1.+.25*wisps);
`
export function performerLight(mesh: AbstractMesh) {
  const m = mesh.material
  if (!(m instanceof PBRMaterial)) return
  const kind = /^[a-z]+\d+_(head|body|opacity|hair|helmet|hat|equipment)$/i.exec(m.name)?.[1]
  if (!kind || !mesh.getScene().getEngine().getCaps().standardDerivatives) return
  if (kind === 'hair' && m.albedoTexture) {
    m.alpha = 0.56
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    m.backFaceCulling = false
    m.twoSidedLighting = false
  }
  if (kind === 'opacity') {
    // Soft coverage for lashes, flyaway tips and the edge of the parting.
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
    m.useAlphaFromAlbedoTexture = true
  }
  if (m.albedoTexture) m.albedoTexture.anisotropicFilteringLevel = 8
  if (m.bumpTexture) m.bumpTexture.anisotropicFilteringLevel = 4
  const woman = /^s?f/.test(m.name)
  const key = 'duelActor_' + kind + (kind === 'head' && woman ? 'F' : '')
  const facial = face.replace('EYE_ORIGIN', woman ? 'vec3(0.,1.612,.029)' : 'vec3(0.,1.686,.094)')
  if (!Effect.ShadersStore[key + 'PixelShader']) {
    Effect.ShadersStore[key + 'VertexShader'] = pbrVertexShader.shader
      .replace('#define CUSTOM_VERTEX_DEFINITIONS', 'varying vec3 vActorBind;')
      .replace('#define CUSTOM_VERTEX_MAIN_BEGIN', 'vActorBind=position;')
    Effect.ShadersStore[key + 'PixelShader'] = pbrPixelShader.shader
      .replace('#define CUSTOM_FRAGMENT_DEFINITIONS', 'varying vec3 vActorBind;')
      .replace('#define CUSTOM_FRAGMENT_BEFORE_LIGHTS', kind === 'body' ? weave : '')
      .replace(
        '#include<pbrBlockFinalColorComposition>',
        '#include<pbrBlockFinalColorComposition>\n' +
          finish +
          (kind === 'body'
            ? fabric
            : kind === 'head'
              ? facial
              : kind === 'opacity' || kind === 'hair'
                ? hair
                : gear)
      )
  }
  m.customShaderNameResolve = () => key
}
