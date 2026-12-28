import {useId,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent,type ReactNode} from 'react'
import {Check,ChevronDown,Search,X} from 'lucide-react'

export type PickOption={
  id:string;label:string;detail?:string;group?:string;keywords?:string;flags?:string[]
}
export const optionsOf=(labels:string[])=>labels.map(label=>({id:label,label}))

const normalize=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'')
  .replace(/×/g,'x').replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim()

export function filterOptions(options:PickOption[],text:string){
  const search=normalize(text)
  if(!search)return options
  const words=search.split(' ')
  return options.filter(o=>{
    const haystack=normalize([o.label,o.detail,o.group,o.keywords].join(' '))
    return words.every(w=>w.length===2?(' '+haystack).includes(' '+w):haystack.includes(w))
  })
}
type Props={
  label:string;value?:string;placeholder?:string;options:PickOption[];search:string
  className?:string;children?:ReactNode;onChange:(id:string)=>void
}

// Use the top layer so even lists in the scrolling alerts dialog or the map's
// clipped sidebar can fill the available space. Follow the on-screen keyboard.
function position(anchor:HTMLElement,popup:HTMLElement){
  const box=anchor.getBoundingClientRect(),v=window.visualViewport
  const x=(v?.offsetLeft??0)+8,y=(v?.offsetTop??0)+8
  const w=(v?.width??innerWidth)-16,h=(v?.height??innerHeight)-16
  const width=Math.min(w,Math.max(box.width,anchor.closest('.archive-controls')?310:238))
  const left=Math.max(x,Math.min(x+w-width,anchor.closest('.archive-controls')?.lastElementChild===popup?box.right-width:box.left))
  const above=box.top-y-6,below=y+h-box.bottom-6
  const up=below<270&&above>below
  const free=up?above:below
  const height=Math.min(306,h,Math.max(180,free))
  const edge=up?Math.min(y+h,Math.max(y+height,box.top-6)):Math.max(y,Math.min(y+h-height,box.bottom+6))
  Object.assign(popup.style,{left:left+'px',width:width+'px',top:edge+'px',maxHeight:height+'px'})
  popup.classList.toggle('above',up)
}

const batch=48
export function SearchSelect({label,value,placeholder,search,options,className='',children,onChange}:Props){
  const id=useId(),listId=id+'-items'
  const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null)
  const [open,setOpen]=useState(false),[query,setQuery]=useState('')
  const [cursor,setCursor]=useState(0),[limit,setLimit]=useState(batch)
  const selected=options.find(o=>o.id===value)
  const rows=useMemo(()=>filterOptions(options,query),[options,query])
  const index=Math.min(cursor,rows.length-1)
  const active=index<0?undefined:id+'-'+index
  function show(text='',last=false){
    setQuery(text)
    const start=text?0:last?options.length-1:Math.max(0,options.findIndex(o=>o.id===value))
    setCursor(start);setLimit(start+batch);setOpen(true)
  }
  function close(){
    setOpen(false)
    trigger.current?.focus({preventScroll:true})
  }
  function commit(row:PickOption){
    close()
    onChange(row.id)
  }
  function filter(text:string){
    setQuery(text);setCursor(0);setLimit(batch)
    if(list.current)list.current.scrollTop=0
  }
  useLayoutEffect(()=>{
    const button=trigger.current,popup=panel.current
    if(!open||!popup||!button)return
    const layout=()=>{
      if(!button.getClientRects().length){setOpen(false);return}
      position(button,popup)
    }
    const outside=(e:Event)=>{
      if(!popup.contains(e.target as Node)&&!button.contains(e.target as Node))setOpen(false)
    }
    const scroll=(e:Event)=>{if(!popup.contains(e.target as Node))layout()}
    popup.showPopover?.()
    layout()
    input.current?.focus({preventScroll:true})
    const observer=new ResizeObserver(layout)
    observer.observe(button)
    document.addEventListener('pointerdown',outside,true)
    document.addEventListener('focusin',outside,true)
    document.addEventListener('scroll',scroll,true)
    window.addEventListener('resize',layout)
    window.visualViewport?.addEventListener('resize',layout)
    window.visualViewport?.addEventListener('scroll',layout)
    return ()=>{
      observer.disconnect()
      document.removeEventListener('pointerdown',outside,true)
      document.removeEventListener('focusin',outside,true)
      document.removeEventListener('scroll',scroll,true)
      window.removeEventListener('resize',layout)
      window.visualViewport?.removeEventListener('resize',layout)
      window.visualViewport?.removeEventListener('scroll',layout)
    }
  },[open])
  useLayoutEffect(()=>{
    if(!open||!list.current||!active)return
    const row=document.getElementById(active),host=list.current
    if(!row)return
    if(row.offsetTop<host.scrollTop)host.scrollTop=row.offsetTop
    else if(row.offsetTop+row.offsetHeight>host.scrollTop+host.clientHeight)host.scrollTop=row.offsetTop+row.offsetHeight-host.clientHeight
  },[open,active,query])
  const start=(e:KeyboardEvent<HTMLButtonElement>)=>{
    if(e.nativeEvent.isComposing||e.metaKey||e.altKey||e.ctrlKey)return
    if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
      e.preventDefault();e.stopPropagation()
      show('',e.key==='ArrowUp'||e.key==='End')
      if(e.key==='Home')setCursor(0)
    }else if(e.key.length===1&&e.key!==' '){
      e.preventDefault();e.stopPropagation();show(e.key)
    }
  }
  const key=(e:KeyboardEvent<HTMLInputElement>)=>{
    e.stopPropagation()
    if(e.nativeEvent.isComposing)return
    if(e.key==='Tab'){close();return}
    if(e.key==='Escape'){e.preventDefault();close();return}
    if(e.key==='Enter'){e.preventDefault();if(rows[index])commit(rows[index]);return}
    const step:Record<string,number>={ArrowDown:1,ArrowUp:-1,PageDown:5,PageUp:-5}
    if(Object.hasOwn(step,e.key)){
      e.preventDefault()
      setCursor(Math.max(0,Math.min(rows.length-1,index+step[e.key])))
    }else if(!query&&(e.key==='Home'||e.key==='End')){
      e.preventDefault();setCursor(e.key==='Home'?0:Math.max(0,rows.length-1))
    }
  }
  return <>
    <button ref={trigger} type="button" className={'picker '+className} aria-label={label}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} aria-description={selected?.label}
      onClick={()=>open?close():show()} onKeyDown={start}>
      {children??<span>{selected?.label??placeholder??label}</span>}<ChevronDown size={15} aria-hidden/>
    </button>
    {open&&<div ref={panel} id={id} role="dialog" aria-label={label+' options'} popover="manual" className="pick-popup">
      <div className="pick-query">
        <Search size={16} aria-hidden/>
        <input ref={input} role="combobox" aria-label={search} aria-expanded="true" aria-controls={listId}
          aria-autocomplete="list" aria-activedescendant={active} autoComplete="off" autoCapitalize="off" spellCheck={false}
          placeholder={search} value={query} onChange={e=>filter(e.target.value)} onKeyDown={key} enterKeyHint="go"/>
        <button type="button" tabIndex={-1} aria-label={query?'Clear search':'Close options'} onMouseDown={e=>e.preventDefault()}
          onClick={()=>{if(!query)return close();filter('');input.current?.focus({preventScroll:true})}}><X size={15}/></button>
      </div>
      <div className="pick-list" role="listbox" aria-label={label} id={listId} ref={list} onScroll={e=>{
        const el=e.currentTarget
        if(el.scrollHeight-el.scrollTop-el.clientHeight<140&&limit<rows.length)setLimit(n=>Math.max(index+1,n)+batch)
      }}>
        {rows.slice(0,Math.max(limit,index+1)).map((row,i)=><div key={row.id} role="presentation">
          {row.group&&row.group!==rows[i-1]?.group&&<div className="pick-group" aria-hidden>{row.group}</div>}
          <div role="option" aria-selected={value===row.id} id={id+'-'+i} aria-posinset={i+1} aria-setsize={rows.length}
            className={'pick-option'+(index===i?' current':'')} onMouseDown={e=>e.preventDefault()}
            onPointerMove={e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))setCursor(i)}}
            onClick={()=>commit(row)}>
            {!!row.flags?.length&&<span className="pick-flags">{row.flags.slice(0,2).map(f=><img key={f} src={'/flags/'+f+'.svg'} loading="lazy" alt=""/>)}</span>}
            <span className="pick-name">{row.label}</span>
            {row.detail&&<span className="pick-detail">{row.detail}</span>}
            {row.id===value&&<Check size={15} aria-hidden/>}
          </div>
        </div>)}
      </div>
      {!rows.length&&<div className="pick-empty" role="status">No matches found</div>}
    </div>}
  </>
}
