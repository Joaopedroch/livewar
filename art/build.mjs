// Adapted from Geowatch art/pack.mjs (Apache-2.0). Both formats start from the same model.
import fs from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import sharp from 'sharp'
const all=['airforce','fighter','glide','drone','helicopter','armor','infantry','artillery','base','naval','carrier','strike','biplane','propeller','landship','medium','battleship','rifleman','missile','sam','mlrs','submarine','fortification','convoy','smoke']
const requested=process.argv.slice(2).filter(n=>all.includes(n))
const names=requested.length?requested:all
const path='/Applications/Blender.app/Contents/MacOS/Blender'
const blender=process.env.BLENDER|| (existsSync(path)?path:'blender')
for(const dir of ['work/frames','public/models','public/sprites'])await fs.mkdir(dir,{recursive:true})
if(!process.argv.includes('--pack-only')){
  execFileSync(blender,['-b','--factory-startup','-t','8','--python-exit-code','1','-P','art/studio.py','--',names.join(','),'36','256'],{stdio:'inherit'})
}
let contact=[]
for (const [k,name] of names.entries()){
  const frames=[]
  let lowest=128
  for(let i=0;i<36;i++){
    const frame='work/frames/'+name+'/'+String(i).padStart(2,'0')+'.png'
    let {data,info}=await sharp(frame).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    for(let n=0;n<data.length/4;n++)if(data[4*n+3]>64){
      const x=n%info.width,y=Math.floor(n/info.width)
      lowest=Math.min(lowest,x,y,info.width-1-x,info.height-1-y)
    }
    const input=await sharp(frame).resize(128,128).png().toBuffer()
    frames.push({input,top:Math.floor(i/6)*128,left:(i%6)*128})
    if(i===4)contact.push({input,top:Math.floor(k/5)*144+8,left:(k%5)*144+8})
  }
  console.log(name,'minimum frame margin',lowest)
  const sprite=sharp({create:{width:768,height:768,channels:4,background:'#00000000'}}).composite(frames)
  await sprite.webp({quality:90,alphaQuality:94,effort:5}).toFile('public/sprites/'+name+'.webp')
}
await sharp({create:{width:720,height:Math.ceil(names.length/5)*144,channels:4,background:'#0f1621'}}).composite(contact).png().toFile('work/frames/sheet.png')
