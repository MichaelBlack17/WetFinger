import {defineConfig} from 'vite'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({
 base:'/WetFinger/',
 plugins:[VitePWA({
  registerType:'prompt', injectRegister:false,
  manifest:{
    name:'WetFinger',short_name:'WetFinger',start_url:'/WetFinger/',scope:'/WetFinger/',
    display:'standalone',background_color:'#061d34',theme_color:'#061d34',
    icons:[192,512].map(size=>({src:'icon-'+size+'.png',sizes:size+'x'+size,type:'image/png'}))
  },
  workbox:{skipWaiting:false,clientsClaim:true,globPatterns:['**/*.{html,css,js,svg,png,webmanifest}'],navigateFallback:'index.html',cleanupOutdatedCaches:true}
 })]
})
