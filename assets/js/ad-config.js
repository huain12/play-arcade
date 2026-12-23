/* Adsterra ONLY - existing adult-OFF units for huain12.github.io (verified in dashboard) */
/* Layout order (Nasee): homepage = 10 placements; game page = top banner below
   header + left/right hanging sticky rails (wide desktop only) + below-player +
   below-instructions + footer. Ads never overlay the player or its controls. */
window.PA_ADS={
  enabled:true,
  units:{
    banner300:{id:32898933,width:300,height:250,key:'be7ffe4332e1e87ba5976d1004d75a06'},
    banner728:{id:32898931,width:728,height:90,key:'6755d3ffc65410494851128eed08e20b'},
    banner320:{id:32919263,width:320,height:50,key:'d90710f9bdbdefa067ce5533aef09953'},banner160:{id:32898932,width:160,height:600,key:'3e3b26fb7e9cc0a75297592d825a96c0'}
  },
  socialBar:{id:32898930,src:'https://www.highperformanceformat.com/88e8881042755d8248bdf68f71172ccb/invoke.js'}
};
(function(){
  var cfg=window.PA_ADS; if(!cfg.enabled) return;
  var WIDE='(min-width:1550px)';

  function injectCss(){
    if(document.getElementById('pa-ad-style')) return;
    var s=document.createElement('style'); s.id='pa-ad-style';
    s.textContent=
      '.ad-slot{min-height:107px}.ad-slot[data-ad-format="300"]{min-height:267px}.pa-hanging{min-height:617px}.ad-slot{display:flex!important;flex-direction:column;align-items:center;justify-content:center;'+ 
      'text-align:center;margin:18px auto!important;max-width:100%;overflow:hidden;clear:both}'+ 
      '.ad-slot iframe{border:0;display:block;margin:0 auto;max-width:100%}'+ 
      '.pa-ad-label{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin:0 auto 6px;text-align:center}'+ 
      '.pa-hanging{display:none!important}'+ 
      '@media '+WIDE+'{'+ 
        '.pa-hanging{display:flex!important;position:fixed;top:92px;width:160px;z-index:20;margin:0!important}'+ 
        '.pa-hanging-left{left:10px}.pa-hanging-right{right:10px}'+ 
        '.pa-hanging iframe{margin:0 auto 10px}'+ 
      '}';
    document.head.appendChild(s);
  }

  function makeSlot(name,format,cls){
    var d=document.createElement('div');
    d.className='ad-slot'+(cls?' '+cls:'');
    d.setAttribute('data-ad-slot',name);
    if(format) d.setAttribute('data-ad-format',format);
    d.innerHTML='<span class="pa-ad-label">Advertisement</span>';
    return d;
  }
  function hasSlot(name){ return !!document.querySelector('[data-ad-slot="'+name+'"]'); }
  function slotCount(){ return document.querySelectorAll('[data-ad-slot]').length; }

  /* Homepage: existing header + between + footer (3) plus one placement before
     each remaining section (featured/new/favorites/recently/recommended/
     all-games/about) = 10 placements total. Capped at 10. */
  function ensureHomepage(){
    if(!document.querySelector('.hero')) return;
    var sections=Array.prototype.slice.call(document.querySelectorAll('main > section'))
      .filter(function(sec){ return !sec.classList.contains('hero') && sec.id!=='popular'; });
    sections.forEach(function(sec,i){
      if(slotCount()>=10) return;
      var name='home-before-'+(sec.id||'about');
      if(hasSlot(name)) return;
      var format=(i%2===0)?'728':'300';
      sec.parentNode.insertBefore(makeSlot(name,format),sec); }); [['home-before-recently','Recently Played','300'],['home-before-recommended','Recommended For You','728'],['home-before-prose','Free HTML5 games','300']].forEach(function(t){ if((slotCount()>=10&&t[0]!=='home-before-prose')||hasSlot(t[0]))return; var hs=document.querySelectorAll('main h2'); for(var i=0;i<hs.length;i++){ if(hs[i].textContent.indexOf(t[1])>-1){ hs[i].parentNode.insertBefore(makeSlot(t[0],t[2]),hs[i]); break; } } }); (function(){
    });
  }

  /* Game pages: guarantee top / below-player / below-instructions / footer,
     then add hanging left+right rails. Rails are fixed in the empty side
     margins only on >=1750px screens, so they cannot cover the player,
     Start button or controls; on mobile they are hidden and not rendered. */
  function ensureGamePage(){
    var wrap=document.querySelector('.game-wrap');
    if(!wrap || !document.querySelector('.player-box')) return;
    if(!hasSlot('header')) wrap.parentNode.insertBefore(makeSlot('header','728'),wrap);
    if(!hasSlot('below-player')){
      var anchor=document.querySelector('.controls')||document.querySelector('.player-box');
      anchor.parentNode.insertBefore(makeSlot('below-player','300'),anchor.nextSibling);
    }
    if(!hasSlot('below-instructions')){
      var related=document.querySelector('main > section');
      if(related) related.parentNode.insertBefore(makeSlot('below-instructions','728'),related);
    }
    if(!hasSlot('footer')){
      var footer=document.querySelector('.site-footer');
      if(footer) footer.insertBefore(makeSlot('footer','728'),footer.firstChild);
    }
    ['right'].forEach(function(side){
      var name='hanging-'+side;
      if(!hasSlot(name)) document.body.appendChild(makeSlot(name,'160','pa-hanging pa-hanging-'+side));
    });
  }

  function unitFor(el){
    var slot=el.getAttribute('data-ad-slot')||'footer';
    var format=el.getAttribute('data-ad-format');
    var w=Math.min(window.innerWidth||728,document.documentElement.clientWidth||728);
    if(slot.indexOf('hanging-')===0) return cfg.units.banner160;
    if(format==='300'||slot==='between'||slot==='below-player'||slot==='sidebar')
      return w>=320?cfg.units.banner300:cfg.units.banner320;
    return w>=760?cfg.units.banner728:cfg.units.banner320;
  }

  function addIframe(el,u){
    var f=document.createElement('iframe');
    f.title='Advertisement'; f.width=u.width; f.height=u.height;
    f.scrolling='no'; f.frameBorder='0';
    f.style.cssText='border:0;display:block;margin:0 auto;max-width:100%';
    (window.__paQ=window.__paQ||[]).push([el,u]);if(!window.__paBusy){window.__paBusy=1;setTimeout(function next(){var it=window.__paQ.shift();if(!it){window.__paBusy=0;return}window.atOptions={'key':it[1].key,'format':'iframe','height':it[1].height,'width':it[1].width,'params':{}};var sc=document.createElement('script');sc.src='https://www.highperformanceformat.com/'+it[1].key+'/invoke.js';sc.onload=sc.onerror=function(){setTimeout(next,400)};it[0].appendChild(sc)},50)}
    /* inline invoke */
  }

  function render(el){
    if(el.getAttribute('data-pa-rendered')) return;
    var slot=el.getAttribute('data-ad-slot')||'footer';
    el.setAttribute('aria-label','Advertisement');
    if(!el.querySelector('.pa-ad-label'))
      el.innerHTML='<span class="pa-ad-label">Advertisement</span>';
    if(slot.indexOf('hanging-')===0 && !window.matchMedia(WIDE).matches){
      /* Mobile/tablet/narrow desktop: keep the labelled placement in the DOM
         but do not render a creative that could overlap the game. If the
         window is widened past the breakpoint, render it then. */
      var mq=window.matchMedia(WIDE);
      var onWide=function(){ if(mq.matches){ mq.removeEventListener('change',onWide); render(el); } };
      if(mq.addEventListener) mq.addEventListener('change',onWide);
      return;
    }
    el.setAttribute('data-pa-rendered','1');
    var u=unitFor(el);
    addIframe(el,u);
    /* Hanging rail: two stacked 300x250 units form the tall side column. */
    /* single Banner 160x600 unit 32898932 per side rail */
  }

  function init(){
    injectCss();
    ensureHomepage();
    ensureGamePage();
    document.querySelectorAll('[data-ad-slot]').forEach(render);
    if(cfg.socialBar && !document.querySelector('script[data-pa-social]')){
      var s=document.createElement('script'); s.async=true; s.src=cfg.socialBar.src;
      s.setAttribute('data-pa-social','32898930');
      document.body.appendChild(s);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();

/* Collapse empty ad slots: filled ads keep full height, no-fill slots stop leaving a blank gap.
   Space stays reserved while a slot's invoke script loads (low layout shift). If no creative
   (iframe/img/etc. at least 20px tall) appears within 6s of that script being added, the slot
   collapses completely; a late fill re-expands it. Sequential ad loading is unchanged. */
(function () {
  var GRACE_MS = 6000;      // after a slot's invoke script is added
  var NO_SCRIPT_MS = 25000; // slot queued/stalled with no invoke script at all
  var seen = new WeakMap();
  function hasCreative(el) {
    var nodes = el.querySelectorAll('iframe,img,video,canvas,object,embed,a');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], r = n.getBoundingClientRect();
      var declared = parseInt(n.getAttribute('height') || (n.style && n.style.height) || '0', 10);
      if ((r.height >= 20 && r.width >= 20) || declared >= 20) return true;
    }
    return false;
  }
  function setState(el, state) {
    if (el.getAttribute('data-ad-state') === state) return;
    el.setAttribute('data-ad-state', state);
    if (state === 'filled') {
      el.classList.remove('ad-empty');
      el.style.minHeight = '0px'; // height = label + creative, no extra reserved gap
    } else if (state === 'empty') {
      el.classList.add('ad-empty');
    } else {
      el.classList.remove('ad-empty');
    }
  }
  var last = 0, pending = null;
  function tick() {
    var now = Date.now();
    if (now - last < 400) {
      if (!pending) pending = setTimeout(function () { pending = null; tick(); }, 400);
      return;
    }
    last = now;
    document.querySelectorAll('.ad-slot').forEach(function (el) {
      if (hasCreative(el)) { setState(el, 'filled'); return; }
      if (el.getAttribute('data-ad-state') === 'filled') return;
      var rec = seen.get(el);
      if (!rec) { rec = { slotAt: now, scriptAt: 0 }; seen.set(el, rec); }
      if (!rec.scriptAt && el.querySelector('script')) {
        rec.scriptAt = now;
        if (el.getAttribute('data-ad-state') === 'empty') setState(el, 'loading');
      }
      var waited = rec.scriptAt ? now - rec.scriptAt : now - rec.slotAt;
      var limit = rec.scriptAt ? GRACE_MS : NO_SCRIPT_MS;
      if (waited >= limit) setState(el, 'empty');
    });
  }
  function start() {
    var st = document.createElement('style');
    st.textContent = '.ad-slot.ad-empty{display:none!important}';
    document.head.appendChild(st);
    tick();
    var iv = setInterval(tick, 500);
    var mo = new MutationObserver(tick);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'height', 'width'] });
    setTimeout(function () { clearInterval(iv); mo.disconnect(); tick(); }, 90000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
