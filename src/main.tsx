import {createRoot} from 'react-dom/client'
import {App} from './app/App'
import {openRoute} from './app/store'
import './styles/global.css'
import './styles/picker.css'
import './styles/dialog.css'
import './styles/detail.css'
import './styles/timeline.css'
import './styles/archive.css'
import './styles/era.css'
import './styles/insight.css'
// Preserve a deliberate switch to text while the entry module was downloading.
if(!document.documentElement.hasAttribute('data-text-view')){
  // Resolve deep links before the first React frame and the first map request.
  openRoute()
  createRoot(document.getElementById('root')!).render(<App/>)
}
