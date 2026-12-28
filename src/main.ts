import { runDebug } from './debug';
import { registerPwa } from './pwa';
import { mountApp } from './ui/app';

const app = document.getElementById('app');
if (!app) throw new Error('#app bulunamadı');
const debug = new URLSearchParams(location.search).get('debug');
if (debug) void runDebug(debug, app);
else mountApp(app);
registerPwa();
