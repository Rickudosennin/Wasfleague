import {watchAdmin,watchPublicPages} from './league-store.js';
const root=document.documentElement;
const script=document.querySelector('script[data-page-module]');
const page=location.pathname.split('/').pop().replace(/\.html$/,'')||'index';
let admin=false,publicOpen=false,started=false,loaded=false,adminKnown=false,pagesKnown=false;
const showPreview=()=>root.classList.add('league-ready');
setTimeout(()=>{if(!root.classList.contains('league-admin-view'))showPreview();},8000);
async function refresh(){
 const allowed=admin||publicOpen;
 if(!allowed){root.classList.remove('league-admin-view');if(adminKnown&&pagesKnown)showPreview();return;}
 if(!started){started=true;try{if(script.dataset.pageModule)await import(new URL(script.dataset.pageModule,document.baseURI).href);loaded=true;}catch(error){started=false;console.error(error);}}
 if(loaded&&(admin||publicOpen))root.classList.add('league-admin-view');
 if(!loaded&&!started)showPreview();
}
watchAdmin(value=>{admin=value;adminKnown=true;refresh();},()=>{admin=false;adminKnown=true;refresh();});
watchPublicPages((value,confirmed)=>{if(confirmed){publicOpen=value[page]===true;pagesKnown=true;refresh();}},()=>{publicOpen=false;pagesKnown=true;refresh();});
