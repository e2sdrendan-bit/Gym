import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { app as state } from './ui/store.svelte';

// Une erreur imprévue ne doit jamais passer en silence : on l'affiche (et rien n'est envoyé ailleurs).
window.addEventListener('unhandledrejection', (e) => {
  const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
  state.say(`Erreur : ${msg.slice(0, 120)}. Réessaie ; si ça revient, dis-le-moi.`);
});

const app = mount(App, { target: document.getElementById('app')! });

export default app;
