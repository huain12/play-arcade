document.addEventListener('DOMContentLoaded',function(){
 var wrap=document.querySelector('[data-game]'); if(!wrap)return;
 var slug=wrap.getAttribute('data-game'),canvas=document.getElementById('gameCanvas'),ctx=canvas.getContext('2d');
 var scoreEl=document.getElementById('score'),highEl=document.getElementById('highScore'),
     statusEl=document.getElementById('gameStatus'),overEl=document.getElementById('gameOver'),
     overMsg=document.getElementById('gameOverMsg'),achEl=document.getElementById('achievements');
 var score=0,sound=localStorage.getItem('pa-sound')!=='off',audio=null,playing=false;
 var high=parseInt(localStorage.getItem('pa-high-'+slug)||'0',10); highEl.textContent=high;
 if(window.PA_RECENT)window.PA_RECENT.push(slug);
 function beep(f,d){if(!sound)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();
  var o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f||440;o.type='sine';
  g.gain.setValueAtTime(.12,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+(d||120)/1000);
  o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+(d||120)/1000);}catch(e){}}
 function setScore(n){score=n;scoreEl.textContent=score;
  if(score>high){high=score;highEl.textContent=high;localStorage.setItem('pa-high-'+slug,String(high));}}
 var env={canvas:canvas,ctx:ctx,W:480,H:480,difficulty:'medium',
  setScore:setScore,addScore:function(n){setScore(score+n);},
  setStatus:function(t){statusEl.textContent=t;},beep:beep,
  gameOver:function(msg){playing=false;overMsg.textContent=msg||'Game over!';
   document.getElementById('finalScore').textContent=score;overEl.classList.add('show');beep(220,300);
   var ach=JSON.parse(localStorage.getItem('pa-ach')||'[]'),got=[];
   [[10,'First 10 points'],[50,'50-point club'],[100,'Century scorer'],[500,'500-point legend']].forEach(function(a){
    if(score>=a[0]&&ach.indexOf(slug+':'+a[1])<0){ach.push(slug+':'+a[1]);got.push(a[1]);}});
   localStorage.setItem('pa-ach',JSON.stringify(ach));
   achEl.textContent=got.length?('🏆 Achievement unlocked: '+got.join(', ')):'';
   if(window.PA_RECENT)window.PA_RECENT.push(slug);}};
 var mod=window.PlayArcadeGames&&window.PlayArcadeGames[slug];
 if(!mod){statusEl.textContent='Game failed to load. Please refresh.';return;}
 var game=mod.init(env);
 function start(){overEl.classList.remove('show');setScore(0);playing=true;game.start();}
 document.getElementById('btnStart').addEventListener('click',start);
 document.getElementById('btnPlayAgain').addEventListener('click',function(){overEl.classList.remove('show');setScore(0);playing=true;game.restart();});
 document.getElementById('btnRestart').addEventListener('click',function(){overEl.classList.remove('show');setScore(0);playing=true;game.restart();});
 var pauseBtn=document.getElementById('btnPause');
 pauseBtn.addEventListener('click',function(){if(playing){game.pause();playing=false;pauseBtn.textContent='▶ Resume';statusEl.textContent='Paused';}
  else{game.resume();playing=true;pauseBtn.textContent='⏸ Pause';}});
 var sndBtn=document.getElementById('btnSound');sndBtn.textContent=sound?'🔊 Sound':'🔇 Muted';
 sndBtn.addEventListener('click',function(){sound=!sound;localStorage.setItem('pa-sound',sound?'on':'off');
  sndBtn.textContent=sound?'🔊 Sound':'🔇 Muted';});
 document.getElementById('btnFullscreen').addEventListener('click',function(){
  var box=document.getElementById('playerBox');
  if(document.fullscreenElement)document.exitFullscreen();else if(box.requestFullscreen)box.requestFullscreen();});
 var diff=document.getElementById('difficulty');
 diff.addEventListener('change',function(){env.difficulty=diff.value;if(game.setDifficulty)game.setDifficulty(diff.value);});
 var fav=document.getElementById('btnFav');
 function favLabel(){fav.textContent=window.PA_FAV.has(slug)?'★ Favorited':'☆ Favorite';}
 favLabel();fav.addEventListener('click',function(){window.PA_FAV.toggle(slug);favLabel();});
 window.addEventListener('beforeunload',function(){if(game.destroy)game.destroy();});
});
