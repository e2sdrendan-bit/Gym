import type { Profile } from '../db/schema';

export type Tab = 'today' | 'training' | 'nutrition' | 'progress' | 'profile';
export type Overlay = null | 'checkin' | 'workout' | 'bodyweight' | 'diagnostics';

class AppState {
  profile = $state<Profile | null>(null);
  loaded = $state(false);
  tab = $state<Tab>('today');
  overlay = $state<Overlay>(null);
  /** Incrémenté après chaque écriture : les écrans rechargent leurs données. */
  version = $state(0);
  toast = $state<string | null>(null);
  progressSub = $state<'resume' | 'corps' | 'bilans'>('resume');

  bump() {
    this.version++;
  }
  say(msg: string) {
    this.toast = msg;
    setTimeout(() => {
      if (this.toast === msg) this.toast = null;
    }, 3500);
  }
}

export const app = new AppState();
