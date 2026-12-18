// Sets the theme the person chose in Profilim before the first paint (no flash). A classic script in <head>, because a module script runs after the first paint
// and the Content-Security-Policy allows no inline script. Keep the key and the values in step with src/theme.ts.
try {
  var chosen = localStorage.getItem('kursbul.theme')
  if (chosen === 'dark' || chosen === 'light') document.documentElement.setAttribute('data-theme', chosen)
} catch (e) {
  // storage blocked: the theme follows the device
}
