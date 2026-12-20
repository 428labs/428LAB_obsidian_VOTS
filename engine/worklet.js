class Voice extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {name:'filter',defaultValue:.5,minValue:0,maxValue:1},
      {name:'algorithm',defaultValue:0,minValue:0,maxValue:16,automationRate:'k-rate'}
    ]
  }
  constructor({processorOptions:{mod,seeds}}) {
    super()
    this.dsp=new WebAssembly.Instance(mod).exports
    this.dsp.init(...seeds)
    this.buf=new Float32Array(this.dsp.memory.buffer,this.dsp.render(0,0),256)
    this.port.onmessage=()=>{this.done=true}
  }
  process(_,[[left,right]],{filter,algorithm}) {
    if(this.done) return false
    if(!left) return true
    const mode=Math.max(0,Math.min(16,Math.round(algorithm[0])))
    for(let offset=0;offset<left.length;offset+=128) {
      const n=Math.min(128,left.length-offset)
      for(let i=0;i<n;i++) this.buf[i]=filter.length===1?filter[0]:filter[offset+i]
      this.dsp.render(mode,n)
      for(let i=0;i<n;i++) {
        left[offset+i]=this.buf[i]
        if(right) right[offset+i]=this.buf[i+128]
      }
    }
    return true
  }
}
registerProcessor('428lab-vots-01',Voice)

