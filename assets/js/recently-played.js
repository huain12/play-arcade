window.PA_RECENT={list:function(){try{return JSON.parse(localStorage.getItem('pa-recent')||'[]')}catch(e){return[]}},
 push:function(s){var l=this.list().filter(function(x){return x!==s});l.unshift(s);
  localStorage.setItem('pa-recent',JSON.stringify(l.slice(0,8)));}};
