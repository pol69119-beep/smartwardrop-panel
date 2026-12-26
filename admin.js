'use strict';
const $=id=>document.getElementById(id);
const local='http://127.0.0.1:8787';
const onPages=location.hostname.endsWith('.github.io');
let api=onPages?(localStorage.getItem('server')||local):location.origin;
let key='',timer,serial=0,page=0,logPage=0,expire;
const deviceKey=()=> 'wardrobe:device:'+api;
function updateOptions(){
 $('server').value=api;
 $('config').hidden=!onPages;
 $('config').open=onPages&&api!==local&&!localStorage.getItem(deviceKey());
 $('pairLabel').hidden=!onPages||!!localStorage.getItem(deviceKey())&&api===$('server').value;
 $('mode').textContent=api===local?'Локальная панель':'Личный кабинет';
}
updateOptions();
$('server').oninput=()=>{$('pairLabel').hidden=false};
function element(tag,value,cls){
 const node=document.createElement(tag);if(value!==undefined)node.textContent=value;if(cls)node.className=cls;return node;
}
async function request(op,body={}){
 const response=await fetch(api+'/api/admin/'+op,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{...(key?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'server');
 return result;
}
function logout(){
 serial++;clearTimeout(timer);clearTimeout(expire);key='';page=logPage=0;
 for(const id of ['find','secret','pair','looks','items'])$(id).value='';
 for(const id of ['rows','chart','metrics','journal','extra','status','summary','navigation','logNav','services'])$(id).replaceChildren();
 $('desk').hidden=$('leave').hidden=$('forget').hidden=true;$('box').hidden=false;updateOptions();
}
function failure(e){
 const msg={admin:'Неверный PIN или сессия истекла',pair:'Сначала привяжите этот браузер в настройках подключения.',slow:'Слишком много попыток. Попробуйте позже.',disabled:'PIN ещё не настроен на сервере.',origin:'Этот адрес панели не разрешён сервером.'};
 if(['admin','pair'].includes(e.message))logout();
 if(e.message==='pair'){$('config').open=true;$('pairLabel').hidden=false;}
 $('status').textContent=msg[e.message]||'Нет связи с сервером. Проверьте адрес и убедитесь, что сервер запущен.';
}
$('gate').onsubmit=async e=>{
 e.preventDefault();
 const address=$('server').value.trim().replace(/\/$/,'');
 if(onPages&&address!==local&&!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(address)){$('status').textContent='Укажите адрес сервера workers.dev';return;}
 if(onPages)api=address;
 const pin=$('secret').value,pair=$('pair').value.trim();
 $('secret').value=$('pair').value='';$('enter').disabled=true;
 try{
  const result=await request('unlock',{pin,device:localStorage.getItem(deviceKey()),pair});
  if(result.device)localStorage.setItem(deviceKey(),result.device);
  if(onPages)localStorage.setItem('server',api);
  key=result.session;
  expire=setTimeout(logout,1800000);await query();
 }catch(e){failure(e)}finally{$('enter').disabled=false}
};
async function query(op='stats',params={}){
 const id=++serial;
 try{
  const result=await request(op,{...params,q:$('find').value,period:Number($('period').value),page,logPage});if(id!==serial)return;
  $('box').hidden=true;$('desk').hidden=$('leave').hidden=false;
  $('forget').hidden=!localStorage.getItem(deviceKey());
  render(result);$('status').textContent=op==='stats'?'':'Изменения сохранены';
 }catch(e){if(serial===id)failure(e);}
}
function pager(id,index,total,change){
 const left=element('button','Назад'),right=element('button','Далее');
 left.disabled=index===0;right.disabled=(index+1)*20>=total;
 left.onclick=()=>change(index-1);right.onclick=()=>change(index+1);
 $(id).replaceChildren(...(total>20||index?[left,element('small',(index+1)+' / '+Math.max(1,Math.ceil(total/20))),right]:[]));
}
function render({stats,rows,series,limits,additional,history,logTotal,rowTotal,providers}){
 const names={grant:'Выдан Pro',extend:'Продление',revoke:'Отключение',expire:'Срок истёк'};
 $('services').textContent=(providers.google?'Google настроен':'Google не подключён')+'   ·   '+(providers.email?'Почта настроена':'Почта не подключена');
 $('summary').textContent=additional.changed+' аккаунтов с изменениями Pro за период. Сейчас вещей в гардеробах — '+additional.clothes+'. В ближайшие 7 дней истекает Pro у '+additional.expiring+'.';
 $('extra').replaceChildren(...Object.entries({views:'Открыли Pro',clicks:'Нажали «Оформить»',granted:'Выдачи Pro',extended:'Продления',cancelled:'Отключения',expired:'Истёкшие',registered:'Регистрации',google:'Входы Google',email:'Входы по почте',freeLooks:'Подборы без Pro',proLooks:'Подборы Pro'}).map(([k,label])=>{
  const x=element('div');x.append(element('small',label),element('b',additional[k]));return x;
 }));
 $('journal').replaceChildren(...history.map(h=>{
  const tr=element('tr');for(const v of [new Date(h.stamp).toLocaleString('ru-RU'),h.email,names[h.kind],h.untilDate?new Date(h.untilDate).toLocaleDateString('ru-RU'):'—'])tr.append(element('td',v));return tr;
 }));
 $('noLog').hidden=!!history.length;
 pager('navigation',page,rowTotal,n=>{page=n;query()});pager('logNav',logPage,logTotal,n=>{logPage=n;query()});
 $('looks').value=limits.looks;$('items').value=limits.items;
 $('metrics').replaceChildren(...Object.entries({users:'Аккаунты',active:'Активны за 7 дней',total:'Всего подборов',reached:'Достигли лимита',pro:'С тарифом Pro'}).map(([k,t])=>{
   const node=element('div',undefined,'metric');node.append(element('small',t),element('b',stats[k]));return node;
 }));
 const peak=Math.max(1,...series.map(d=>d.n));
 $('chart').replaceChildren(...series.map(d=>{
   const node=element('div',undefined,'bar'),bar=element('i');bar.style.height=(2+99*d.n/peak)+'px';
   node.append(element('span',d.n),bar,element('small',new Date(d.t).toISOString().slice(5,10).split('-').reverse().join('.')));return node;
 }));
 $('empty').hidden=!!rows.length;
 $('rows').replaceChildren(...rows.map(u=>{
   const tr=element('tr'),pro=u.proUntil>Date.now();
   const fmt=ms=>new Date(ms).toLocaleDateString('ru-RU');
   for(const v of [u.email,pro?'Pro до '+fmt(u.proUntil):'Бесплатный',u.count,u.free+' / '+limits.looks,u.total,fmt(u.seen)])tr.append(element('td',v));
   if(pro)tr.children[1].className='pro';
   const cell=element('td'),plan=element('button',pro?'Снять Pro':'Pro на 30 дней'),reset=element('button','Сброс вещей');
   plan.onclick=()=>{if(confirm(plan.textContent+' для '+u.email+'?'))query('plan',{id:u.id,days:pro?0:30})};
   reset.onclick=()=>{if(confirm('Сбросить счётчики вещей на всех устройствах для '+u.email+'? Фотографии останутся на устройствах.'))query('resetStock',{id:u.id})};
   cell.append(plan);
   if(pro){const plus=element('button','+30 дней');plus.onclick=()=>{if(confirm('Продлить Pro для '+u.email+' ещё на 30 дней?'))query('plan',{id:u.id,days:30})};cell.append(plus)}
   cell.append(reset);tr.append(cell);return tr;
 }));
}

$('leave').onclick=()=>{request('leave').catch(()=>{});logout()};
$('forget').onclick=()=>{request('forget',{device:localStorage.getItem(deviceKey())}).catch(()=>{});localStorage.removeItem(deviceKey());logout()};
$('refresh').onclick=()=>query();
$('period').onchange=()=>{logPage=0;query()};
$('find').oninput=()=>{clearTimeout(timer);page=logPage=0;timer=setTimeout(()=>query(),300)};
$('limits').onsubmit=e=>{e.preventDefault();if(confirm('Применить новые лимиты ко всем бесплатным аккаунтам?'))query('limits',{looks:Number($('looks').value),items:Number($('items').value)})};
window.addEventListener('pagehide',logout);
