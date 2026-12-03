(function(){
  "use strict";
  var KEY="edusow-theme";
  var isHome=window.location.pathname==="/" || /\/index\.html$/i.test(window.location.pathname);
  function apply(dark){
    document.documentElement.classList.toggle("edu-dark",dark);
    document.documentElement.style.colorScheme=dark?"dark":"light";
    var b=document.getElementById("eduThemeToggle");
    if(b){b.textContent=dark?"Turn off dark mode":"Turn on dark mode";b.setAttribute("aria-pressed",dark?"true":"false");}
  }
  var dark=false;
  try{dark=localStorage.getItem(KEY)==="dark";}catch(e){}
  apply(dark);
  if(isHome){
    function addToggle(){
      if(document.getElementById("eduThemeToggle"))return;
      var b=document.createElement("button");
      b.type="button";b.id="eduThemeToggle";b.className="edu-theme-toggle";
      b.setAttribute("aria-label","Toggle dark mode");
      b.addEventListener("click",function(){
        dark=!document.documentElement.classList.contains("edu-dark");
        try{localStorage.setItem(KEY,dark?"dark":"light");}catch(e){}
        apply(dark);
      });
      document.body.appendChild(b);apply(dark);
    }
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addToggle);
    else addToggle();
  }
})();