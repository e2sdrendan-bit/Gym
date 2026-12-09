<script lang="ts">
  import { app, type Tab } from '../store.svelte';
  import Icon from './Icon.svelte';
  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'today', label: "Aujourd'hui", icon: 'home' },
    { id: 'training', label: 'Entraînement', icon: 'dumbbell' },
    { id: 'nutrition', label: 'Nutrition', icon: 'food' },
    { id: 'progress', label: 'Progrès', icon: 'chart' },
    { id: 'profile', label: 'Profil', icon: 'user' },
  ];
</script>

<nav class="tabbar" aria-label="Navigation principale">
  {#each tabs as t (t.id)}
    <button class="tab" class:on={app.tab === t.id} aria-current={app.tab === t.id ? 'page' : undefined} onclick={() => { app.tab = t.id; window.scrollTo(0, 0); }}>
      <Icon name={t.icon} />
      {t.label}
    </button>
  {/each}
</nav>
