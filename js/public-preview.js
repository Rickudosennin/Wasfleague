import {watchAdmin} from './league-store.js';
const root=document.documentElement;
const script=document.querySelector('script[data-page-module]');
let started=false, allowed=false;
function deny(){allowed=false;root.classList.remove('league-admin-view');if(started)location.reload();}
watchAdmin(async signedIn=>{
 if(!signedIn){deny();return;}
 allowed=true;
 if(started)return;
 started=true;
 try{
  await import(new URL(script.dataset.pageModule,document.baseURI).href);
  if(allowed)root.classList.add('league-admin-view');
 }catch(error){console.error(error);root.classList.remove('league-admin-view');}
},deny);
