import {createRoot} from 'react-dom/client'
import {App} from './app/App'
import './styles/global.css'
import './styles/dialog.css'
import './styles/detail.css'
import './styles/timeline.css'
createRoot(document.getElementById('root')!).render(<App/>)
