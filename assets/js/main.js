document.addEventListener('DOMContentLoaded',function(){
 var cards={};document.querySelectorAll('#games .game-card').forEach(function(c){cards[c.dataset.slug]=c;});
 function fill(id,slugs,empty){var box=document.getElementById(id);if(!box)return;box.innerHTML='';
  var any=false;slugs.forEach(function(s){if(cards[s]){box.appendChild(cards[s].cloneNode(true));any=true;}});
  if(!any)box.innerHTML='<p class="empty-note">'+empty+'</p>';
  box.querySelectorAll('[data-fav]').forEach(function(b){var s=b.getAttribute('data-fav');
   b.textContent=window.PA_FAV.has(s)?'★':'☆';
   b.addEventListener('click',function(){window.PA_FAV.toggle(s);window.PA_RENDER_HOME();});});}
 window.PA_RENDER_HOME=function(){
  fill('favGrid',window.PA_FAV.list(),'Tap ☆ on any game to save it here.');
  fill('recentGrid',window.PA_RECENT.list(),'Games you play will appear here.');
  var favCats={};window.PA_FAV.list().forEach(function(s){if(cards[s])favCats[cards[s].dataset.cat]=1;});
  var rec=Object.keys(cards).filter(function(s){return favCats[cards[s].dataset.cat]&&!window.PA_FAV.has(s);});
  if(rec.length<4)rec=rec.concat(Object.keys(cards).filter(function(s){return rec.indexOf(s)<0;}));
  fill('recGrid',rec.slice(0,4),'Play a few games and recommendations will appear here.');};
 if(document.getElementById('favGrid'))window.PA_RENDER_HOME();
});
