/* ============================================================
   ADSTERRA CONFIG — paste official Adsterra codes here only.
   Ads are DISABLED until enabled:true AND a code is pasted.
   Never paste codes from any other network (Adsterra only).
   See ADSTERRA-SETUP.md for step-by-step instructions.
   ============================================================ */
window.PA_ADS = {
  enabled: false,               // <-- set true after pasting real codes
  socialBar: "",                // <-- PASTE Adsterra Social Bar code here
  nativeBanner: "",             // <-- PASTE Adsterra Native Banner code here
  displayBanner: "",            // <-- PASTE Adsterra Display Banner code here
  directLink: ""                // <-- optional Direct Link URL (only where permitted)
};
(function(){
  var cfg=window.PA_ADS; if(!cfg.enabled) return;
  function inject(el,code){ if(!code) {el.style.display='none';return;}
    el.innerHTML=''; var frag=document.createRange().createContextualFragment(code); el.appendChild(frag); }
  document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('[data-ad-slot]').forEach(function(el){
      var slot=el.getAttribute('data-ad-slot');
      inject(el, slot==='between' ? (cfg.nativeBanner||cfg.displayBanner) : cfg.displayBanner);
    });
    if(cfg.socialBar){ var d=document.createElement('div'); d.setAttribute('aria-label','Advertisement');
      document.body.appendChild(d); inject(d,cfg.socialBar); }
  });
})();
