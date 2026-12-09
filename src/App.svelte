<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './ui/store.svelte';
  import { getProfile } from './db/repo';
  import TabBar from './ui/components/TabBar.svelte';
  import Onboarding from './ui/screens/Onboarding.svelte';
  import Today from './ui/screens/Today.svelte';
  import CheckIn from './ui/screens/CheckIn.svelte';
  import Bodyweight from './ui/screens/Bodyweight.svelte';
  import Diagnostics from './ui/screens/Diagnostics.svelte';
  import Workout from './ui/screens/Workout.svelte';
  import Training from './ui/screens/Training.svelte';
  import Progress from './ui/screens/Progress.svelte';
  import Nutrition from './ui/screens/Nutrition.svelte';
  import Profile from './ui/screens/Profile.svelte';
  import { useRegisterSW } from 'virtual:pwa-register/svelte';

  let fatal = $state<string | null>(null);
  const { needRefresh, updateServiceWorker } = useRegisterSW();

  onMount(async () => {
    try {
      app.profile = (await getProfile()) ?? null;
    } catch (e) {
      fatal = 'Impossible d’ouvrir la base de données locale. Vérifie que tu n’es pas en navigation privée. ' + (e as Error).message;
    }
    app.loaded = true;
  });
</script>

{#if fatal}
  <div class="screen full"><h1 class="title">Oups</h1><div class="banner err">{fatal}</div></div>
{:else if !app.loaded}
  <div class="screen full"></div>
{:else if !app.profile}
  <Onboarding />
{:else if app.overlay === 'workout'}
  <Workout />
{:else if app.overlay === 'checkin'}
  <CheckIn />
{:else if app.overlay === 'bodyweight'}
  <Bodyweight />
{:else if app.overlay === 'diagnostics'}
  <Diagnostics />
{:else}
  {#if app.tab === 'today'}<Today />
  {:else if app.tab === 'training'}<Training />
  {:else if app.tab === 'nutrition'}<Nutrition />
  {:else if app.tab === 'progress'}<Progress />
  {:else}<Profile />{/if}
  <TabBar />
{/if}

{#if $needRefresh}
  <div style="position: fixed; left: 12px; right: 12px; top: calc(env(safe-area-inset-top) + 8px); z-index: 30" class="banner row">
    <span style="flex: 1">Nouvelle version disponible.</span>
    <button class="btn" onclick={() => updateServiceWorker(true)}>Mettre à jour</button>
  </div>
{/if}

{#if app.toast}
  <div role="status" style="position: fixed; left: 12px; right: 12px; top: calc(env(safe-area-inset-top) + 8px); z-index: 30; background: #f3f5f7; color: #0b0d10; border-radius: 14px; padding: 12px 14px; font-size: 14px; font-weight: 600">{app.toast}</div>
{/if}
