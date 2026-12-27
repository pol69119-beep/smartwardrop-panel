'use strict';
const $=id=>document.getElementById(id);
const local='http://127.0.0.1:8787';
const onPages=location.hostname.endsWith('.github.io');
const remote=document.querySelector('meta[name=smartwardrop-api]')?.content;
const api=onPages?(remote||local):location.origin;
let key='',timer,serial=0,page=0,logPage=0,expire;
const deviceKey=()=> 'wardrobe:device:'+api;
const pendingKey='smartwardrop:owner';
let paired=location.hash==='#verified'&&sessionStorage.getItem(pendingKey);
const denied=location.hash==='#denied';
if(location.hash)history.replaceState(null,'',location.pathname);
if(!paired)sessionStorage.removeItem(pendingKey);
function updateOptions(){
 const needsPair=onPages&&remote&&!localStorage.getItem(deviceKey())&&!paired;
 $('config').hidden=!needsPair;
 $('gate').hidden=!!needsPair;
 $('mode').textContent=paired?'Аккаунт подтверждён':'Доступ владельца';
}
$('owner').onclick=async()=>{
 $('owner').disabled=true;
 try{
  const result=await request('google');
  if(new URL(result.url).origin!=='https://accounts.google.com')throw Error('server');
  sessionStorage.setItem(pendingKey,result.challenge);
  location.assign(result.url);
 }catch(e){failure(e);$('owner').disabled=false}
};
updateOptions();
if(denied)$('status').textContent='Этот аккаунт не является владельцем панели.';
function element(tag,value,cls){
 const node=document.createElement(tag);if(value!==undefined)node.textContent=value;if(cls)node.className=cls;return node;
}
async function request(op,body={}){
 const response=await fetch(api+'/api/admin/'+op,{method:'POST',signal:AbortSignal.timeout(8500),credentials:'omit',cache:'no-store',redirect:'error',headers:{...(key?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'server');
 return result;
}
function logout(){
 serial++;clearTimeout(timer);clearTimeout(expire);key='';page=logPage=0;
 for(const id of ['find','secret','looks','items'])$(id).value='';
 for(const id of ['rows','chart','metrics','journal','extra','status','summary','navigation','logNav','services'])$(id).replaceChildren();
 $('desk').hidden=$('leave').hidden=$('forget').hidden=true;$('box').hidden=false;updateOptions();
}
function failure(e){
 const msg={admin:'Неверный PIN или сессия истекла',pair:'Подтвердите аккаунт владельца через Google.',slow:'Слишком много попыток. Попробуйте позже.',disabled:'PIN ещё не настроен на сервере.',origin:'Этот адрес панели не разрешён сервером.'};
 if(['admin','pair'].includes(e.message))logout();
 if(e.message==='pair'){localStorage.removeItem(deviceKey());sessionStorage.removeItem(pendingKey);paired=false;updateOptions()}
 $('status').textContent=msg[e.message]||'Панель временно недоступна. Проверьте соединение и повторите вход.';
 if(onPages&&api===local&&!msg[e.message]){
  $('status').textContent='Браузер не смог открыть панель через сайт. ';
  const direct=element('a','Войти на этом компьютере');direct.href=local+'/admin';direct.style.color='inherit';$('status').append(direct);
 }
}
$('gate').onsubmit=async e=>{
 e.preventDefault();
 const pin=$('secret').value,pair=paired||'';
 $('secret').value='';$('enter').disabled=true;
 try{
  const result=await request('unlock',{pin,device:localStorage.getItem(deviceKey()),pair});
  if(result.device){localStorage.setItem(deviceKey(),result.device);paired=false;sessionStorage.removeItem(pendingKey)}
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
