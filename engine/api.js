const loaded=new WeakMap()
let compiled
function install(ctx) {
  if(!loaded.has(ctx)) {
    const url=location.protocol==='file:' ? 'data:text/javascript;charset=utf-8,'+encodeURIComponent(processor) : URL.createObjectURL(new Blob([processor],{type:'text/javascript'}))
    const pending=ctx.audioWorklet.addModule(url).catch(err=>{loaded.delete(ctx);throw err})
      .finally(()=>URL.revokeObjectURL(url))
    loaded.set(ctx,pending)
  }
  return loaded.get(ctx)
}
function check(value,max=1) {
  if(!Number.isFinite(value)||value<0||value>max) throw new RangeError('Expected 0..'+max)
  return value
}
class VOTS {
  constructor({context,destination,volume=.25,filter=.5,algorithm=0}={}) {
    this.context=context??destination?.context
    this.shared=!!this.context
    this.destination=destination
    this.volume(volume).filter(filter).algorithm(algorithm)
  }
  volume(value) {
    this.level=check(value)
    if(this.active) this.output.gain.setTargetAtTime(value,this.context.currentTime,.015)
    return this
  }
  filter(value) {
    this.cutoff=check(value)
    if(this.node) this.node.parameters.get('filter').setTargetAtTime(value,this.context.currentTime,.008)
    return this
  }
  algorithm(value) {
    if(!Number.isInteger(value)) throw new RangeError('Integer algorithm required')
    this.mode=check(value,16)
    if(this.node) this.node.parameters.get('algorithm').setValueAtTime(value,this.context.currentTime)
    return this
  }
  async start() {
    if(this.disposed) throw new Error('VOTS disposed')
    const ctx=this.context??=new AudioContext()
    if(!ctx.audioWorklet) throw new Error('AudioWorklet requires a secure context')
    this.active=true
    const ready=ctx.state==='suspended' && !ctx.startRendering ? ctx.resume() : Promise.resolve()
    compiled??=WebAssembly.compile(Uint8Array.from(atob(binary),c=>c.charCodeAt(0)))
    const [mod]=await Promise.all([compiled,install(ctx),ready])
    if(!this.active||this.disposed||this.node) return this
    const seeds=Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n||1)
    this.node=new AudioWorkletNode(ctx,'428lab-vots-01',{
      numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],
      processorOptions:{mod,seeds},parameterData:{filter:this.cutoff,algorithm:this.mode}
    })
    this.output=ctx.createGain()
    this.output.gain.value=0
    this.node.connect(this.output).connect(this.destination??ctx.destination)
    this.volume(this.level)
    return this
  }
  async stop() {
    this.active=false
    const {node,output,context}=this
    if(!node) return
    this.node=this.output=null
    output.gain.setTargetAtTime(0,context.currentTime,.012)
    await new Promise(resolve=>setTimeout(resolve,110))
    node.port.postMessage('stop')
    node.disconnect()
    output.disconnect()
    node.port.close()
  }
  async dispose() {
    this.disposed=true
    await this.stop()
    if(!this.shared && this.context && this.context.state!=='closed') await this.context.close()
  }
}

