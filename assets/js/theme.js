document.addEventListener('DOMContentLoaded',function(){
 var b=document.getElementById('themeToggle');
 if(b)b.addEventListener('click',function(){var t=document.documentElement.dataset.theme==='light'?'dark':'light';
  document.documentElement.dataset.theme=t;localStorage.setItem('pa-theme',t);});
 var m=document.getElementById('menuToggle'),n=document.querySelector('.main-nav');
 if(m&&n)m.addEventListener('click',function(){n.classList.toggle('open');});
});
