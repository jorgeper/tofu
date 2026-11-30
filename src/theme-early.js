/* Sets the saved theme before the page is first drawn, so a dark page does not flash light. Put it in the
   page's head, before the stylesheets, as an ordinary script (not a module), or paste it there inline. */
try {
  var theme = localStorage.getItem("tofu-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch (e) {}
