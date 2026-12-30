import {useEffect,useLayoutEffect,useRef,type ReactNode} from 'react'
import {X} from 'lucide-react'

// The frame every information window shares. A new view starts at the top.
export function Dialog({title,view=title,className='',tabs,onClose,children}:{title:string;view?:string;className?:string;tabs?:ReactNode;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current
    if(!dialog)return
    if(!dialog.open)dialog.showModal()
    dialog.querySelector('.dialog-content')?.scrollTo(0,0)
  },[view])
  // Closing before the element leaves the page returns the focus to where it was.
  useLayoutEffect(()=>{const dialog=ref.current;return ()=>dialog?.close()},[])
  return <dialog ref={ref} aria-label={title} className={'dialog glass '+className} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div className="dialog-inner">
      <div className="dialog-heading row-between"><h2>{title}</h2><button className="plain-btn" aria-label="Close dialog" onClick={onClose}><X size={19}/></button></div>
      {tabs}
      <div className="dialog-content" tabIndex={0}>{children}</div>
    </div>
  </dialog>
}
