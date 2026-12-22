import {useEffect,useRef,useState} from 'react'
import {Download,Share,SquarePlus,X,EllipsisVertical,MonitorDown} from 'lucide-react'
import {local,save} from './storage.ts'
import css from './install.module.css'

type InstallPrompt=Event & {
  prompt:()=>Promise<unknown>
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>
}

// Capture the single-use browser event even when the banner is dismissed.
let pending:InstallPrompt|undefined
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  pending=event as InstallPrompt
})
const standalone=window.matchMedia('(display-mode: standalone)')
function inApp(){
  return standalone.matches||(navigator as Navigator & {standalone?:boolean}).standalone===true
}

function Steps({ru}:{ru:boolean}){
  const tr=(r:string,en:string)=>ru?r:en
  const ua=navigator.userAgent
  const ipad=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)
  const ios=ipad||/iPhone|iPod/.test(ua)
  const android=/Android/.test(ua)
  const edge=/Edg\//.test(ua)
  return <>
    <p>{tr('Откройте эту страницу в ','Open this page in ')}<b>{ios?'Safari':android?'Chrome':edge?'Microsoft Edge':tr('Chrome или Edge','Chrome or Edge')}</b>.</p>
    <a href={import.meta.env.BASE_URL} target="_blank" rel="noopener noreferrer">{location.origin+import.meta.env.BASE_URL}</a>
    {ios?<ol>
      <li><Share/>{tr('Нажмите «Поделиться». Если кнопка скрыта, откройте меню страницы.','Tap Share. If hidden, open the Page Menu.')}</li>
      <li><SquarePlus/>{ipad?tr('Нажмите «Показать больше», затем «На экран Домой».','Tap More, then Add to Home Screen.'):tr('Выберите «На экран Домой». Если пункта нет, откройте «Редактировать действия».','Choose Add to Home Screen. If missing, use Edit Actions.')}</li>
      <li>{tr('Включите «Открыть как веб-приложение», если этот пункт есть, и нажмите «Добавить».','Turn on Open as Web App if available, then tap Add.')}</li>
    </ol>:android?<ol>
      <li><EllipsisVertical/>{tr('Откройте меню рядом с адресной строкой.','Open the menu next to the address bar.')}</li>
      <li>{tr('Нажмите «Установить и создать ярлык» или «Добавить на главный экран».','Choose Install and create shortcut or Add to Home screen.')}</li>
      <li>{tr('Выберите «Установить» и подтвердите установку WetFinger.','Choose Install and confirm installation of WetFinger.')}</li>
    </ol>:<ol>
      <li><MonitorDown/>{tr('Нажмите значок установки в адресной строке и подтвердите установку.','Click the install icon in the address bar and confirm.')}</li>
      <li>{tr('Если значка нет, в меню Chrome выберите «Транслировать, сохранить, поделиться» → «Установить страницу как приложение».','If the icon is missing, open the Chrome menu and choose Cast, save, and share → Install page as app.')}</li>
      <li>{tr('В Edge откройте меню → «Другие инструменты» → «Приложения» и выберите установку сайта.','In Edge, open the menu → More tools → Apps and install this site as an app.')}</li>
    </ol>}
  </>
}

export function Install({ru,panel}:{ru:boolean,panel:string}){
  const tr=(r:string,en:string)=>ru?r:en
  const [hidden,hide]=useState(()=>local('hideInstall')==='1')
  const [installed,setInstalled]=useState(inApp)
  const [busy,setBusy]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    function installed(){pending=undefined;setInstalled(true)}
    function changed(){setInstalled(inApp())}
    window.addEventListener('appinstalled',installed)
    standalone.addEventListener('change',changed)
    return ()=>{
      window.removeEventListener('appinstalled',installed)
      standalone.removeEventListener('change',changed)
    }
  },[])
  const settings=panel==='settings'
  if(installed||(!settings&&(hidden||!!panel&&panel!=='pick')))return null
  const action=tr('Установить приложение','Install app')
  async function install(){
    if(!pending){dialog.current?.showModal();return}
    const request=pending
    pending=undefined
    setBusy(true)
    try{
      await request.prompt()
      const choice=await request.userChoice
      if(choice.outcome==='accepted')setInstalled(true)
    }catch{dialog.current?.showModal()}
    finally{setBusy(false)}
  }
  return <div className={css.install}>
    {settings?<button className={css.settings} disabled={busy} onClick={install}><Download size={18}/>{action}</button>:
      <div className={css.banner}>
        <button className={css.dismiss} aria-label={tr('Скрыть предложение установки','Dismiss install banner')} onClick={()=>{hide(true);save('hideInstall','1')}}><X size={17}/></button>
        <strong>{tr('Установите WetFinger','Install WetFinger')}</strong>
        <small>{tr('Быстрый доступ с главного экрана','Quick access from your home screen')}</small>
        <button className={css.action} disabled={busy} onClick={install}><Download size={17}/>{action}</button>
      </div>}
    <dialog ref={dialog} className={css.guide} aria-labelledby="install-title">
      <h2 id="install-title">{tr('Как установить WetFinger','How to install WetFinger')}</h2>
      <Steps ru={ru}/>
      <button className={css.action} onClick={()=>dialog.current?.close()}>{tr('Понятно','Got it')}</button>
    </dialog>
  </div>
}
