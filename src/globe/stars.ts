export function stars(canvas:HTMLCanvasElement){
  let seed=812
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  const ratio=Math.min(2,window.devicePixelRatio)
  const w=canvas.clientWidth,h=canvas.clientHeight
  canvas.width=w*ratio;canvas.height=h*ratio
  const ctx=canvas.getContext('2d')!
  ctx.scale(ratio,ratio)
  for(let i=0;i<w*h/636;i++){
    const x=random()*w,y=random()*h,s=random()**5
    const alpha=(.15+s*.68)*random()
    ctx.fillStyle='rgba(190,213,251,'+alpha+')'
    ctx.beginPath();ctx.arc(x,y,.23+s*.72,0,Math.PI*2);ctx.fill()
    if(s>.95){ctx.fillStyle='rgba(128,171,231,'+alpha*.09+')';ctx.beginPath();ctx.arc(x,y,1.68,0,Math.PI*2);ctx.fill()}
  }
}
