<script lang="ts">
  import { app } from '../store.svelte';
  import { today, daysBetween } from '../../core/dates';

  const p = $derived(app.profile!);
  const age = $derived(p.birthDate ? Math.floor(daysBetween(p.birthDate, today()) / 365.25) : null);
  const needs = $derived.by(() => {
    if (!p.weightKg || !p.heightCm || age === null) return null;
    // Mifflin-St Jeor (homme) × facteur d'activité 1,6–1,8 : estimation seulement.
    const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age + 5;
    return { low: Math.round((bmr * 1.6) / 50) * 50, high: Math.round((bmr * 1.8) / 50) * 50, protein: Math.round(p.weightKg * 1.6), proteinHigh: Math.round(p.weightKg * 2.2) };
  });
</script>

<div class="screen">
  <h1 class="title">Nutrition</h1>
  <div class="banner">Le planificateur de repas, la liste d’épicerie et le journal alimentaire arrivent dans une prochaine version. Rien ici n’est une limite : ce sont des repères.</div>

  {#if needs}
    <div class="card">
      <div class="label">Repères estimés</div>
      <div class="between"><span>Énergie</span><b>≈ {needs.low.toLocaleString('fr-CA')} – {needs.high.toLocaleString('fr-CA')} kcal</b></div>
      <div class="between"><span>Protéines</span><b>≈ {needs.protein} g / jour</b></div>
      <div class="small muted">Estimation (formule Mifflin-St Jeor × activité). La vraie référence, c’est la tendance de ton poids : si elle ne monte pas du tout en 3–4 semaines, on ajoute un peu. Au-delà de ≈ {needs.proteinHigh} g de protéines, le bénéfice devient incertain (Morton 2018).</div>
    </div>
  {:else}
    <div class="card small muted">Ajoute ta taille, ton poids et ta date de naissance dans Profil pour voir des repères estimés.</div>
  {/if}

  <div class="card">
    <div class="label">Les bases qui comptent le plus</div>
    <div class="small">• 3 repas + 1 collation, avec une source de protéines à chaque fois.</div>
    <div class="small">• Un repas ou une collation avec protéines dans les 2 h après l’entraînement.</div>
    <div class="small">• Des fruits ou légumes à au moins 2 repas par jour.</div>
    <div class="small">• L’eau d’abord ; boissons sucrées réduites graduellement, pas d’un coup.</div>
    <div class="small">• Un gros repas ne « s’annule » pas : on continue normalement le lendemain.</div>
  </div>
  {#if p.allergies}<div class="small muted">À éviter (noté) : {p.allergies}</div>{/if}
</div>
