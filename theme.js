(function(){
  "use strict";
  var KEY = "edusow-theme";
  var originalStyles = new WeakMap();
  var isHomePage = window.location.pathname === "/" || /\\/index\\.html$/i.test(window.location.pathname);

  function apply(dark){
    document.documentElement.classList.toggle("edu-dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    var button = document.getElementById("eduThemeToggle");
    if(button){
      button.textContent = dark ? "Turn off dark mode" : "Turn on dark mode";
      button.setAttribute("aria-pressed", dark ? "true" : "false");
    }
    if(dark) scanLightSurfaces();
    else restoreSurfaces();
  }

  function isExempt(el){
    if(!el || el.nodeType !== 1) return true;
    if(el.closest("header,nav,footer,.edu-theme-toggle,button,.button,.choose-file-btn,[role='button'],input,select,textarea")) return true;
    if(isHomePage && el.closest(".hero-art")) return true;
    return false;
  }

  function isLightColor(value){
    var m = value && value.match(/rgba?\\(([^)]+)\\)/i);
    if(!m) return false;
    var nums = m[1].split(",").map(function(x){return parseFloat(x.trim());});
    if(nums.length < 3 || (nums.length > 3 && nums[3] === 0)) return false;
    return nums[0] >= 218 && nums[1] >= 218 && nums[2] >= 218;
  }

  function hasLightGradient(value){
    if(!value || value === "none") return false;
    var colors = value.match(/rgba?\\([^)]+\\)/gi) || [];
    return colors.some(isLightColor) || /#(?:fff|ffffff|eff6ff|f8fafc|f8fbff|f0f9ff|f0fdfa|eaf2ff|eaf0f8)/i.test(value);
  }

  function scanLightSurfaces(){
    if(!document.body) return;
    var nodes = document.body.querySelectorAll("*");
    nodes.forEach(function(el){
      if(isExempt(el)) return;
      var cs = window.getComputedStyle(el);
      var alpha = cs.backgroundColor;
      var light = isLightColor(alpha) || hasLightGradient(cs.backgroundImage);
      if(light){
        if(!originalStyles.has(el)){
          originalStyles.set(el,{
            backgroundColor:[el.style.getPropertyValue("background-color"),el.style.getPropertyPriority("background-color")],
            backgroundImage:[el.style.getPropertyValue("background-image"),el.style.getPropertyPriority("background-image")],
            color:[el.style.getPropertyValue("color"),el.style.getPropertyPriority("color")],
            borderColor:[el.style.getPropertyValue("border-color"),el.style.getPropertyPriority("border-color")]
          });
        }
        el.setAttribute("data-edu-dark-surface","true");
        el.style.setProperty("background-color","#142238","important");
        el.style.setProperty("background-image","none","important");
        el.style.setProperty("color","#e7eef9","important");
        el.style.setProperty("border-color","#344963","important");
      }
    });
  }

  function restoreSurfaces(){
    document.querySelectorAll('[data-edu-dark-surface="true"]').forEach(function(el){
      var saved=originalStyles.get(el);
      if(saved){
        ["backgroundColor","backgroundImage","color","borderColor"].forEach(function(key){
          var prop=key.replace(/[A-Z]/g,function(x){return "-"+x.toLowerCase();});
          var pair=saved[key];
          if(pair[0]) el.style.setProperty(prop,pair[0],pair[1]);
          else el.style.removeProperty(prop);
        });
        originalStyles.delete(el);
      }
      el.removeAttribute("data-edu-dark-surface");
    });
  }

  var dark = false;
  try { dark = localStorage.getItem(KEY) === "dark"; } catch(e) {}
  apply(dark);

  if(isHomePage){
    function addToggle(){
      if(document.getElementById("eduThemeToggle")) return;
      var button = document.createElement("button");
      button.type = "button";
      button.id = "eduThemeToggle";
      button.className = "edu-theme-toggle";
      button.setAttribute("aria-label", "Toggle dark mode");
      button.addEventListener("click", function(){
        dark = !document.documentElement.classList.contains("edu-dark");
        try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch(e) {}
        apply(dark);
      });
      document.body.appendChild(button);
      apply(dark);
    }
    if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", addToggle);
    else addToggle();
  }

  if(dark){
    var observer = new MutationObserver(function(){ if(document.documentElement.classList.contains("edu-dark")) scanLightSurfaces(); });
    if(document.body) observer.observe(document.body,{childList:true,subtree:true});
    else document.addEventListener("DOMContentLoaded",function(){observer.observe(document.body,{childList:true,subtree:true});});
    window.addEventListener("load",scanLightSurfaces);
  }
})();