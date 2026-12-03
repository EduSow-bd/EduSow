(function(){
  "use strict";
  var KEY = "edusow-theme";

  function apply(dark){
    document.documentElement.classList.toggle("edu-dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    var button = document.getElementById("eduThemeToggle");
    if(button){
      button.textContent = dark ? "Turn off dark mode" : "Turn on dark mode";
      button.setAttribute("aria-pressed", dark ? "true" : "false");
    }
  }

  var dark = false;
  try { dark = localStorage.getItem(KEY) === "dark"; } catch(e) {}
  apply(dark);

  // The control belongs only on the public homepage. The saved preference
  // is still read and applied by this script on every EduSow page.
  var path = window.location.pathname;
  var isHomePage = path === "/" || /\/index\.html$/i.test(path);
  if(!isHomePage) return;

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

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", addToggle);
  } else {
    addToggle();
  }
})();