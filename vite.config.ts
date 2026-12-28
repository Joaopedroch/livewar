import {readFileSync} from 'node:fs'
import {renderPage,sitemap,robots} from './shared/pages'
import {formPaths,lookup,paths} from './shared/routes'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins:[react(),{
    name:'conflict-pages',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const path=req.url?.split('?')[0]??'/'
        if(path==='/sitemap.xml'||path==='/robots.txt'){
          res.setHeader('Content-Type',path.endsWith('.xml')?'application/xml':'text/plain');res.end(path.endsWith('.xml')?sitemap:robots);return
        }
        if(/^\/preview\/(livewar|ukraine)\.png$/.test(path)){
          res.setHeader('Content-Type','image/png');res.end(readFileSync('docs/'+path.slice(9)));return
        }
        next()
      })
    },
    transformIndexHtml(html,ctx){
      if(!ctx.server)return html
      const path=(ctx.originalUrl??ctx.path).split('?')[0].replace(/\/+$/,'')||'/'
      return renderPage(html,lookup(path)||paths.includes(path)||formPaths.includes(path)?path:'/')
    },
    generateBundle(){
      for(const name of ['livewar','ukraine'])this.emitFile({type:'asset',fileName:'preview/'+name+'.png',source:readFileSync('docs/'+name+'.png')})
    }
  }],
  server:{host:'127.0.0.1',port:5173,strictPort:true,
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.dev.vars*','**/.wrangler/**','**/work/**','**/production.local.json','**/*.sqlite*']},
    watch:{ignored:['**/.wrangler/**','**/work/**','**/production.local.json']},
    proxy:{'/api':{target:'http://127.0.0.1:8787',ws:true}}},
  build:{target:'es2022',assetsInlineLimit:1000,chunkSizeWarningLimit:1300},
  optimizeDeps:{include:['maplibre-gl','@deck.gl/core','@deck.gl/maplibre','@deck.gl/layers','@deck.gl/mesh-layers','@deck.gl/geo-layers']}
})
