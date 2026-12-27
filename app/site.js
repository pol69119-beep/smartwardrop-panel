'use strict';
const $=q=>document.querySelector(q);
const all=q=>[...document.querySelectorAll(q)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const toast=$('#toast');
let dismiss;
function tell(message){
  clearTimeout(dismiss);
  toast.textContent=message;
  toast.classList.add('visible');
  dismiss=setTimeout(()=>toast.classList.remove('visible'),3600);
}
$('#shareLink').addEventListener('click',async()=>{
  const url=$('link[rel=canonical]').href;
  if(navigator.share){
    try{await navigator.share({title:'Smartwardrop',text:'Smartwardrop для Android',url});return}
    catch(e){if(e.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(url);tell('Ссылка на приложение скопирована')}
  catch{window.prompt('Скопируйте ссылку',url)}
});
const guide=$('#guide');
$('.how').onclick=()=>guide.showModal();
$('.close').onclick=()=>guide.close();
guide.onclick=e=>{
  if(e.target!==guide)return;
  const r=guide.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();
};
$('#download').addEventListener('click',()=>tell('Если загрузка не началась, откройте «Как установить?»'));
for(const button of all('.pill')){
  button.addEventListener('pointermove',e=>{
    if(reduce.matches||e.pointerType!=='mouse')return;
    const rect=button.getBoundingClientRect();
    button.style.setProperty('--x',(e.clientX-rect.left)+'px');
    button.style.setProperty('--y',(e.clientY-rect.top)+'px');
  });
  button.addEventListener('pointerdown',e=>{
    if(reduce.matches||e.button!==0)return;
    const rect=button.getBoundingClientRect(),size=2*Math.max(rect.width,rect.height);
    const ripple=document.createElement('span');ripple.className='ripple';
    ripple.style.cssText='width:'+size+'px;height:'+size+'px;left:'+(e.clientX-rect.left-size/2)+'px;top:'+(e.clientY-rect.top-size/2)+'px';
    button.append(ripple);setTimeout(()=>ripple.remove(),700);
  });
}
const outfits=[
  [[3,0,1,8,6],'+10°','На каждый день','Пальто, свитер, джинсы, сумка и кеды'],
  [[7,5,8,6],'+21°','Минимализм','Рубашка, льняные брюки, сумка и кеды'],
  [[3,7,5,8,2],'+14°','Деловой стиль','Пальто, рубашка, светлые брюки, сумка и челси'],
  [[4,1,8,6],'+23°','На прогулку','Поло, джинсы, сумка и кеды']
];
let current=0,touch;
const look=$('.look');
function change(step){
  current=(current+step+outfits.length)%outfits.length;
  const [images,weather,style,desc]=outfits[current];
  const set=document.createElement('div');
  set.className='set '+(images.length===4?'summer':'winter');
  for(const id of images){
    const img=new Image();img.src='demo/'+id+'.webp';img.alt='';set.append(img);
  }
  look.replaceChildren(set);
  look.setAttribute('aria-label',desc);
  $('#weather').textContent=weather;$('#style').textContent=style;
  all('.dots b').forEach((el,i)=>el.classList.toggle('on',i===current));
}
$('#next').onclick=()=>change(1);
$('#prev').onclick=()=>change(-1);
look.addEventListener('touchstart',e=>touch=e.touches[0],{passive:true});
look.addEventListener('touchend',e=>{
  if(!touch)return;
  const dx=e.changedTouches[0].clientX-touch.clientX;
  if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-touch.clientY))change(dx<0?1:-1);
  touch=null;
},{passive:true});
if('IntersectionObserver' in window&&!reduce.matches){
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.remove('waiting');reveal.unobserve(entry.target);
    }
  },{threshold:.1});
  all('.grid>div').forEach((el,i)=>{
    el.classList.add('waiting');el.style.transitionDelay=i*.09+'s';reveal.observe(el);
  });
}
const stage=$('.stage'),phone=$('.phone'),canvas=$('canvas'),ctx=canvas.getContext('2d');
const mouse={x:0,y:0};
document.addEventListener('pointermove',e=>{
  if(reduce.matches||e.pointerType!=='mouse')return;
  mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5;
},{passive:true});
stage.onpointermove=e=>{
  if(reduce.matches||e.pointerType!=='mouse')return;
  const r=stage.getBoundingClientRect();
  phone.style.setProperty('--rx',(0.5-(e.clientY-r.top)/r.height)*12+'deg');
  phone.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*17+'deg');
};
stage.onpointerleave=()=>{phone.style.removeProperty('--rx');phone.style.removeProperty('--ry')};
let w,h,loop,last=0,visible=true,x=0,y=0;
const points=Array.from({length:76},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28]);
function paint(time){
  ctx.clearRect(0,0,w,h);
  const mobile=w<=700;
  const t=time*.00032;
  x+=(mouse.x-x)*.065;y+=(mouse.y-y)*.065;
  const focus=mobile?.67:.445;
  ctx.save();ctx.translate(x*26,y*29);
  for(let n=0;n<2;n++){
    const grad=ctx.createLinearGradient(0,0,w,0);
    grad.addColorStop(0,'rgba(164,202,144,.29)');
    grad.addColorStop(.24,'rgba(102,169,126,.055)');
    grad.addColorStop(.56,'rgba(136,219,153,.36)');
    grad.addColorStop(.82,'rgba(226,219,147,.42)');
    grad.addColorStop(1,'rgba(173,216,157,.22)');
    ctx.strokeStyle=grad;
    const strands=mobile?18:32;
    const A=Math.sin(t+n*2.7)*.07,B=Math.cos(t*.8+n*4)*.11;
    for(let i=0;i<strands;i++){
      const v=i/strands;
      ctx.beginPath();ctx.lineWidth=i%8?.68:1.04;
      ctx.globalAlpha=(1-v*.74)*(n?.43:.87);
      const start=mobile?.58:.76;
      ctx.moveTo(-w*.1,h*(start+A+v*.17));
      ctx.bezierCurveTo(w*.23,h*(start+.28-v*.18+B),w*.52,h*(focus-.19+A+v*.53),w*1.12,h*(focus-.3+B+v*.45+n*.24));
      ctx.stroke();
    }
  }
  ctx.fillStyle='#ffe2a5';
  for(const [u,v,r,p] of points){
    ctx.globalAlpha=(.15+.75*(.5+.5*Math.sin(t*2+p)))*((mobile?v<.45:u<.48)?.46:1);
    ctx.beginPath();ctx.arc(w*u+13*Math.cos(t+p),v*h+24*Math.sin(t*.86+p),.45+1.25*r,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function frame(time){
  if(time-last>33){paint(time);last=time}
  loop=requestAnimationFrame(frame);
}
function resume(){
  cancelAnimationFrame(loop);
  if(!visible||document.hidden)return;
  const dpr=Math.min(devicePixelRatio||1,1.5);
  w=canvas.clientWidth;h=canvas.clientHeight;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  paint(reduce.matches?0:performance.now());
  if(!reduce.matches)loop=requestAnimationFrame(frame);
}
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()}).observe(canvas);
window.addEventListener('resize',resume);
document.addEventListener('visibilitychange',resume);
reduce.addEventListener('change',resume);
resume();
