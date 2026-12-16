(function(){var p=location.pathname.split('/').pop()||'index.html';var L=[['index.html','Biorama'],['claim.html','Claim'],['bowl.html','Bowl'],['directory.html','Directory'],['board.html','Board'],['rama.html','Rama']];
var n=document.createElement('nav');n.className='snav';n.setAttribute('aria-label','Biorama');
n.innerHTML=L.map(function(l){return '<a href="'+l[0]+'"'+(p===l[0]?' class="cur" aria-current="page"':'')+'>'+l[1]+'</a>'}).join('');
document.body.insertBefore(n,document.body.firstChild);})();
