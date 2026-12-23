window.PA_FAV={list:function(){try{return JSON.parse(localStorage.getItem('pa-favs')||'[]')}catch(e){return[]}},
 toggle:function(s){var l=this.list(),i=l.indexOf(s);if(i>=0)l.splice(i,1);else l.push(s);
  localStorage.setItem('pa-favs',JSON.stringify(l));return i<0;},has:function(s){return this.list().indexOf(s)>=0;}};
document.addEventListener('DOMContentLoaded',function(){
 document.querySelectorAll('[data-fav]').forEach(function(b){var s=b.getAttribute('data-fav');
  b.textContent=window.PA_FAV.has(s)?'★':'☆';
  b.addEventListener('click',function(){b.textContent=window.PA_FAV.toggle(s)?'★':'☆';
   if(window.PA_RENDER_HOME)window.PA_RENDER_HOME();});});
});
