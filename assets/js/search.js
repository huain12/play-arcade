document.addEventListener('DOMContentLoaded',function(){
 var input=document.getElementById('gameSearch'); if(!input)return;
 var cat='All';
 function apply(){var q=input.value.trim().toLowerCase(),shown=0;
  document.querySelectorAll('#games .game-card').forEach(function(c){
   var ok=(!q||c.dataset.title.indexOf(q)>=0)&&(cat==='All'||c.dataset.cat===cat);
   c.style.display=ok?'':'none'; if(ok)shown++;});
  var e=document.getElementById('noResults'); if(e)e.style.display=shown?'none':'block';}
 input.addEventListener('input',apply);
 document.querySelectorAll('.chip').forEach(function(ch){ch.addEventListener('click',function(){
  document.querySelectorAll('.chip').forEach(function(x){x.classList.remove('active')});
  ch.classList.add('active');cat=ch.dataset.cat;apply();});});
});
