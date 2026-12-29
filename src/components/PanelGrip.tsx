import {useEffect,useRef,type PointerEvent} from 'react'
import {resizePanel,store} from '../app/store'

type Drag={rail:HTMLElement;id:number;y:number;height:number;moved:boolean}

export function PanelGrip({expanded}:{expanded:boolean}){
  const drag=useRef<Drag|null>(null)
  const suppressClick=useRef(false)

  function reset(){
    const current=drag.current
    if(!current)return
    drag.current=null
    current.rail.style.removeProperty('height')
    delete current.rail.dataset.dragging
  }
  useEffect(()=>{
    window.addEventListener('resize',reset)
    return ()=>{window.removeEventListener('resize',reset);reset()}
  },[])

  function start(e:PointerEvent<HTMLButtonElement>){
    if(!e.isPrimary||e.button!==0||drag.current)return
    if(e.pointerType==='mouse')e.preventDefault()
    const rail=e.currentTarget.closest('aside')!
    e.currentTarget.setPointerCapture(e.pointerId)
    suppressClick.current=false
    drag.current={rail,id:e.pointerId,y:e.clientY,height:rail.getBoundingClientRect().height,moved:false}
  }
  function move(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    const dy=e.clientY-d.y
    if(!d.moved&&Math.abs(dy)<5)return
    d.moved=suppressClick.current=true
    d.rail.dataset.dragging='true'
    d.rail.style.height=Math.max(0,d.height-dy)+'px'
  }
  function finish(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    reset()
    if(e.type!=='pointerup'||!d.moved)return
    const dy=e.clientY-d.y
    if(!expanded&&dy>=Math.min(72,d.height*.3))store().set({collapsed:true,expanded:false,hovered:null})
    else if(Math.abs(dy)>=28)resizePanel(dy<0)
  }
  return <button className="mobile grip" aria-label={expanded?'Reduce panel':'Expand panel'} aria-expanded={expanded}
    onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onClick={e=>{if(!suppressClick.current||e.detail===0)resizePanel(!expanded)}}><span/></button>
}
