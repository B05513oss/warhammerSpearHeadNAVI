'use strict';
const panel=document.getElementById('phasePanel');
const nav=document.getElementById('quickNav');
function updateNav(){nav.hidden=panel.hidden;}
new MutationObserver(updateNav).observe(panel,{attributes:true,attributeFilter:['hidden']});
updateNav();
