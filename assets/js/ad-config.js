/* Adsterra ONLY - existing adult-OFF units for huain12.github.io (verified in dashboard) */
window.PA_ADS={
 enabled:true,
 units:{
  banner300:{id:32898933,width:300,height:250,key:'be7ffe4332e1e87ba5976d1004d75a06'},
  banner728:{id:32898931,width:728,height:90,key:'6755d3ffc65410494851128eed08e20b'},
  banner320:{id:32919263,width:320,height:50,key:'d90710f9bdbdefa067ce5533aef09953'}
 },
 socialBar:{id:32898930,src:'https://bauval.org/14/88e8881042755d8248bdf68f71172ccb'}
};
(function(){
 var cfg=window.PA_ADS; if(!cfg.enabled)return;
 function unitFor(slot){
  var w=Math.min(window.innerWidth||728,document.documentElement.clientWidth||728);
  if(slot==='between'||slot==='below-player'||slot==='sidebar') return w>=320?cfg.units.banner300:cfg.units.banner320;
  return w>=760?cfg.units.banner728:cfg.units.banner320;
 }
 function render(el){
  var slot=el.getAttribute('data-ad-slot')||'footer';
  var u=unitFor(slot);
  el.style.textAlign='center'; el.style.margin='16px auto'; el.style.maxWidth='100%'; el.style.overflow='hidden';
  el.setAttribute('aria-label','Advertisement');
  el.innerHTML='<span style="display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin:0 auto 6px">Advertisement</span>';
  var f=document.createElement('iframe');
  f.title='Advertisement'; f.width=u.width; f.height=u.height; f.scrolling='no'; f.frameBorder='0';
  f.style.cssText='border:0;display:block;margin:0 auto;max-width:100%';
  f.srcdoc='<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;text-align:center;overflow:hidden}</style></head><body><scr'+'ipt>atOptions={\'key\':\''+u.key+'\',\'format\':\'iframe\',\'height\':'+u.height+',\'width\':'+u.width+',\'params\':{}};</scr'+'ipt><scr'+'ipt src="https://bauval.org/22/'+u.key+'"></scr'+'ipt></body></html>';
  el.appendChild(f);
 }
 function init(){
  document.querySelectorAll('[data-ad-slot]').forEach(render);
  if(cfg.socialBar&&!document.querySelector('script[data-pa-social]')){
   var s=document.createElement('script'); s.async=true; s.src=cfg.socialBar.src; s.setAttribute('data-pa-social','32898930');
   document.body.appendChild(s);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
