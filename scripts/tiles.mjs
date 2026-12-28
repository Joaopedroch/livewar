// Reproject the NASA Earth Observatory mosaics into local EPSG:3857 tiles.
// The static color grade is an illustration, never a source of current activity.
import fs from 'node:fs/promises'
import sharp from 'sharp'
import {execFileSync} from 'node:child_process'
const source='https://assets.science.nasa.gov/content/dam/science/esd/eo/images/'
const day='bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg'
const night='imagerecords/144000/144898/BlackMarble_2016_3km.jpg'
await fs.mkdir('work/geo',{recursive:true})
const tile=512, max=5, width=tile<<max
async function pixels(name,url) {
  const path='work/geo/'+name+'.jpg'
  try {await fs.access(path)} catch {execFileSync('curl',['-fsSL','--retry','3',source+url,'-o',path])}
  return sharp(path,{limitInputPixels:false}).removeAlpha().resize(width,width/2).toColourspace('srgb').raw().toBuffer()
}
const [d,n]=await Promise.all([pixels('day',day),pixels('night',night)])
const out=Buffer.alloc(width*width*3)
const clamp=(x,b=1)=>Math.min(b,Math.max(0,x))
const byte=x=>Math.round(clamp(x,255))
for(let y=0;y<width;y++){
  const sy=(.5-Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/width)))/Math.PI)*width/2-.5
  const w=sy%1, h=1-w, a=width*Math.floor(sy)*3, b=a+width*3
  for(let x=0;x<width*3;x+=3){
    const R=d[a+x]*h+d[b+x]*w,G=d[a+x+1]*h+d[b+x+1]*w,B=d[a+x+2]*h+d[b+x+2]*w
    const light=clamp((n[a+x]*h+n[b+x]*w-.81*(n[a+x+2]*h+n[b+x+2]*w)-3)/145)
    const lights=Math.pow(light,.82)
    const ocean=clamp((B-R-11)/30)*clamp((B-G-2)/18)
    const l= .33*R+.52*G+.15*B
    const land=18+l*.295
    const sea=4+l*.19
    const i=y*width*3+x
    out[i]=byte((1-ocean)*(land*.94+(R-l)*.105)+ocean*(sea*.32)+lights*212)
    out[i+1]=byte((1-ocean)*(land*1.04+7+(G-l)*.095)+ocean*(sea*.85+3)+lights*165)
    out[i+2]=byte((1-ocean)*(land*1.08+15+(B-l)*.085)+ocean*(sea*1.52+9)+lights*89)
  }
}
for(let z=max;z>=0;z--){
  const size=tile<<z
  const buf=z===max?out:await sharp(out,{raw:{width,height:width,channels:3},limitInputPixels:false}).resize(size,size,{kernel:'lanczos3'}).raw().toBuffer()
  for(let x=0;x<1<<z;x++){
    const dir='public/maps/earth/'+z+'/'+x
    await fs.mkdir(dir,{recursive:true})
    await Promise.all(Array.from({length:1<<z},async(_,y)=>{
      let cell=Buffer.allocUnsafe(tile*tile*3)
      for(let i=0;i<tile;i++){let p=((y*tile+i)*size+x*tile)*3;buf.copy(cell,i*tile*3,p,p+tile*3)}
      await sharp(cell,{raw:{width:tile,height:tile,channels:3}}).webp({quality:z<4?93:84,effort:3}).toFile(dir+'/'+y+'.webp')
    }))
  }
  console.log('Finished zoom',z)
}
