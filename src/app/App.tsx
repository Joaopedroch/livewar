import {useLive} from './live'
import {useTheater} from '../simulation/hooks'
import {useEffect} from 'react'
import {Globe} from '../globe/Globe'
import {Controls} from '../components/Controls'
import {Timeline} from '../components/Timeline'
import {MapContext} from '../components/MapContext'
import {InfoDialog} from '../components/InfoDialog'
import {Sidebar} from '../components/Catalog'
import {store,useStore,openRoute} from './store'
export function App(){
  useTheater()
  useLive()
  const collapsed=useStore(s=>s.collapsed),chosen=useStore(s=>s.selected),replay=useStore(s=>s.replay)
  useEffect(()=>{
    openRoute()
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||e.defaultPrevented||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||document.querySelector('.layers,.filter-menu'))return
      const s=store()
      if(s.section)s.set({section:null})
      else if(s.focus)s.set({focus:null})
      else if(s.expanded)s.set({expanded:false})
      else if(s.collapsed)s.set({collapsed:false})
      else if(s.selected)s.select(null)
    }
    window.addEventListener('hashchange',openRoute);window.addEventListener('keydown',escape,true)
    return ()=>{window.removeEventListener('hashchange',openRoute);window.removeEventListener('keydown',escape,true)}
  },[])
  return <main className={'app'+(collapsed?' collapsed':'')+(chosen?' selected':'')+(replay?' replay':'')}>
    <Globe/><Controls/><Sidebar/>
    {chosen&&<><MapContext c={chosen}/><Timeline key={chosen.id} c={chosen}/></>}
    <InfoDialog/>
  </main>
}
