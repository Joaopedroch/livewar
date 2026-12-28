import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins:[react()],
  server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:8787',ws:true}}},
  build:{target:'es2022',assetsInlineLimit:1000,chunkSizeWarningLimit:1300},
  optimizeDeps:{include:['maplibre-gl','@deck.gl/core','@deck.gl/maplibre','@deck.gl/layers','@deck.gl/mesh-layers','@deck.gl/geo-layers']}
})
