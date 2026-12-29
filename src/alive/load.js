// How a living scene gets its pictures. In the game they come through its one door (shared/door.ts), in the studio straight from `url`.
export async function packed(options,file){
  if(options.packed)return options.packed(file)
  const got=await fetch(options.url(file))
  if(!got.ok)throw Error(file+' '+got.status)
  return got.blob()
}
/** For drawing it on a canvas first. */
export async function image(options,file){
  const img=new Image(),url=URL.createObjectURL(await packed(options,file))
  img.src=url
  try{await img.decode();return img}finally{URL.revokeObjectURL(url)}
}
/** For a texture. It is unpacked in the background: an ordinary image would be unpacked once more on its way to the graphics chip, and everything would stand still for up to 50 ms. */
export const bitmap=async(options,file)=>createImageBitmap(await packed(options,file),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
/** The scenes get ready while something else is on the screen. Between two steps the page draws a picture of that. */
export const breath=()=>new Promise(done=>{requestAnimationFrame(()=>setTimeout(done));setTimeout(done,150) /* a hidden page draws nothing */})
/** Waits until the graphics chip has done what it was given. A shader that is used for the first time asks it questions, and the page would stand still until everything before them is done. */
async function drained(renderer,options){
  await options.quiet?.()
  const gl=renderer.getContext(),done=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  gl.flush()
  do await breath();while(!gl.isContextLost()&&gl.getSyncParameter(done,gl.SYNC_STATUS)!==gl.SIGNALED)
  gl.deleteSync(done)
}
/** Compiles every shader in the background, then draws one thing with each of them, and lets the page draw a picture in between. After that nothing in this scene is new to the graphics chip. */
export async function introduce(renderer,scene,camera,options,target=null){
  renderer.setRenderTarget(target)
  const compiled=renderer.compileAsync(scene,camera)
  renderer.setRenderTarget(null)
  await compiled
  const things=[],kinds=new Map()
  scene.traverse(each=>{if(each.material){things.push([each,each.visible]);kinds.set(each.material.vertexShader+each.material.fragmentShader,each)}})
  for(const kind of kinds.values()){
    await drained(renderer,options)
    for(const [each] of things)each.visible=each===kind
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
    for(const [each,visible] of things)each.visible=visible
  }
  await breath()
}
/** The flame has burnt for two and a half seconds when it is first seen. That is 675 small pictures, a few at a time. */
export async function kindle(fire,u,dead,step=5){
  for(let tick=step-75;tick<=0;tick+=step){await breath();if(dead())return;fire.sample(tick/30,u)}
}
