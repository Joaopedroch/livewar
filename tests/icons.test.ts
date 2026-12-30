import {expect,it} from 'vitest'
import sharp from 'sharp'
import {archivalModels,units} from '../shared/types'

const size=36 // Mini's default CSS size
const tileCount=6
const width=size*tileCount
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const luminance=(r:number,g:number,b:number)=>.2126*linear[r]+.7152*linear[g]+.0722*linear[b]
// The warm event tile is one of the lightest backgrounds in the panel.
const plate=[53,38,46] as const
const minimum=3*(luminance(...plate)+.05)-.05

it.each([...units,...archivalModels,'fighter','glide'])('%s keeps visible highlights throughout the animation',async name=>{
  const pixels=await sharp('public/sprites/'+name+'.webp').resize(width,width).ensureAlpha().raw().toBuffer()
  const frames=Array.from({length:tileCount**2},()=>({solid:0,bright:0}))
  for(let i=0;i<width*width;i++){
    const a=pixels[i*4+3]/255
    if(a<.75)continue
    const frame=frames[Math.floor(i/(size*width))*tileCount+Math.floor(i%width/size)]
    const channel=(k:number)=>Math.round(pixels[i*4+k]*a+plate[k]*(1-a))
    frame.solid++
    if(luminance(channel(0),channel(1),channel(2))>=minimum)frame.bright++
  }
  // Allow shadows and fine detail while catching a uniformly dark silhouette.
  frames.forEach(({bright,solid},i)=>{
    expect(solid,'empty frame '+i).toBeGreaterThan(0)
    expect(bright/solid,'dim frame '+i).toBeGreaterThanOrEqual(1/3)
  })
})
