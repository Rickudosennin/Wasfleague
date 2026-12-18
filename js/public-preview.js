import {watchAdmin,watchPublicPages} from './league-store.js';
const root=document.documentElement;
const script=document.querySelector('script[data-page-module]');
const page=location.pathname.split('/').pop().replace(/\.html$/,'')||'index';
let admin=false,publicOpen=false,started=false,loaded=false;
async function refresh(){
 const allowed=admin||publicOpen;
 if(!allowed){root.classList.remove('league-admin-view');return;}
 if(!started){started=true;try{if(script.dataset.pageModule)await import(new URL(script.dataset.pageModule,document.baseURI).href);loaded=true;}catch(error){started=false;console.error(error);}}
 if(loaded&&(admin||publicOpen))root.classList.add('league-admin-view');
}
watchAdmin(value=>{admin=value;refresh();},()=>{admin=false;refresh();});
watchPublicPages((value,confirmed)=>{if(confirmed){publicOpen=value[page]===true;refresh();}},()=>{publicOpen=false;refresh();});
