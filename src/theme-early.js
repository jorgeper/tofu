/* Sets the saved theme and motion before the page is first drawn, so a dark page does not flash light and
   nothing moves that should not. Put it in the page's head, before the stylesheets, as an ordinary script
   (not a module), or paste it there inline. */
try {
  var theme = localStorage.getItem("tofu-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  var motion = localStorage.getItem("tofu-motion");
  if (motion === "full" || motion === "reduced" || motion === "off") document.documentElement.dataset.motion = motion;
} catch (e) {}
