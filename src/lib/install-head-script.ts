// An inline script for the document head. `beforeinstallprompt` can fire
// before the app's modules have loaded and React has hydrated, and a
// listener added in an effect would miss it. The script keeps the event (and
// stops the browser's own mini-infobar) for the install store
// (src/lib/install.ts). A fixed string: no user data goes into it.
export const INSTALL_HEAD_SCRIPT = `(function(){var s=window.__kotivaloInstall={event:null,installed:false};window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();s.event=e});window.addEventListener('appinstalled',function(){s.installed=true})})()`
