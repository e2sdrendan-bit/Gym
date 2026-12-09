<script lang="ts">
  let { points, label, unit = '' }: { points: { x: string; y: number }[]; label: string; unit?: string } = $props();
  const W = 320, H = 120;
  const geo = $derived.by(() => {
    if (points.length === 0) return null;
    const ys = points.map((p) => p.y);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const span = hi - lo || 1;
    const pts = points.map((p, i) => [
      points.length === 1 ? W / 2 : 6 + (i * (W - 12)) / (points.length - 1),
      H - 10 - ((p.y - lo) / span) * (H - 20),
    ]);
    return { d: 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'), last: pts[pts.length - 1] };
  });
</script>

{#if geo}
  <svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="{label} : de {points[0].y}{unit} à {points[points.length - 1].y}{unit}">
    <path d="M0 {H - 10}H{W}M0 {H / 2}H{W}M0 10H{W}" stroke="#262C35" stroke-width="1" />
    <path d={geo.d} fill="none" stroke="#C8F135" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
    <circle cx={geo.last[0]} cy={geo.last[1]} r="5" fill="#C8F135" />
  </svg>
  <div class="between small muted"><span>{points[0].x} · {points[0].y}{unit}</span><span>{points[points.length - 1].x} · {points[points.length - 1].y}{unit}</span></div>
{:else}
  <div class="muted small">Pas encore de données.</div>
{/if}
