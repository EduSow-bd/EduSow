(function(){
  "use strict";
  var KEY="edusow-theme";
  var isHome=window.location.pathname==="/" || /\/index\.html$/i.test(window.location.pathname);
  var saved=new WeakMap();
  function setDarkSurface(el){
    if(!saved.has(el)){
      saved.set(el,{
        bg:[el.style.getPropertyValue("background-color"),el.style.getPropertyPriority("background-color")],
        image:[el.style.getPropertyValue("background-image"),el.style.getPropertyPriority("background-image")],
        color:[el.style.getPropertyValue("color"),el.style.getPropertyPriority("color")],
        border:[el.style.getPropertyValue("border-color"),el.style.getPropertyPriority("border-color")],
        filter:[el.style.getPropertyValue("filter"),el.style.getPropertyPriority("filter")]
      });
    }
    var isLogo=el.matches("img.logo, .logo img, img[src*='edusow-logo']");
    var isDashboardPromo=el.matches(".learning-dashboard-promo-link");
    var insideDashboardPromo=!!el.closest(".learning-dashboard-promo-link") && !isDashboardPromo;
    el.style.setProperty("background-color",isLogo?"#ffffff":isDashboardPromo?"#142943":insideDashboardPromo?"transparent":"#0b1424","important");
    el.style.setProperty("background-image","none","important");
    el.style.setProperty("color","#f1f5fb","important");
    el.style.setProperty("border-color",isDashboardPromo?"#31547d":"#263a54","important");
    if(el.tagName==="IMG" && !isLogo) el.style.setProperty("filter","brightness(.48) saturate(.72)","important");
  }
  function apply(dark){
    document.documentElement.classList.toggle("edu-dark",dark);
    document.documentElement.style.colorScheme=dark?"dark":"light";
    if(dark){
      if(document.body) document.body.querySelectorAll("*").forEach(setDarkSurface);
    }else{
      document.querySelectorAll("body *").forEach(function(el){
        var v=saved.get(el); if(!v)return;
        [["background-color",v.bg],["background-image",v.image],["color",v.color],["border-color",v.border],["filter",v.filter]].forEach(function(pair){
          if(pair[1][0])el.style.setProperty(pair[0],pair[1][0],pair[1][1]);
          else el.style.removeProperty(pair[0]);
        });
        saved.delete(el);
      });
    }
    var b=document.getElementById("eduThemeToggle");
    if(b){b.textContent=dark?"Turn off dark mode":"Turn on dark mode";b.setAttribute("aria-pressed",dark?"true":"false");}
  }
  var dark=false;
  try{dark=localStorage.getItem(KEY)==="dark";}catch(e){}
  apply(dark);
  if(dark && document.body){
    var observer=new MutationObserver(function(records){
      records.forEach(function(r){r.addedNodes.forEach(function(n){
        if(n.nodeType!==1)return;
        setDarkSurface(n);n.querySelectorAll("*").forEach(setDarkSurface);
      });});
    });
    observer.observe(document.body,{childList:true,subtree:true});
  }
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