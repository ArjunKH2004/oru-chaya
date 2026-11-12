/**
 * One compressed day: 15 real minutes from opening (06:50) to closing time (19:40).
 * 770 game minutes / 900 real seconds ≈ 0.856 game-minutes per real second.
 * Hold T to let time drift faster.
 */
export class TimeSystem {
  minutes = 6 * 60 + 50; // 06:50
  rate = 770 / 900;      // game minutes per real second (a day ≈ 15 real minutes)
  multiplier = 1;
  paused = false;
  lastDelta = 0;

  update(dt: number) {
    if (this.paused) { this.lastDelta = 0; return; }
    this.lastDelta = dt * this.rate * this.multiplier;
    // the clock stops just before midnight if the shop is left open that long
    this.lastDelta = Math.max(0, Math.min(this.lastDelta, 23 * 60 + 59 - this.minutes));
    this.minutes += this.lastDelta;
  }
  get hour() { return this.minutes / 60; }
  /** 0..1 across 06:00..19:00 for the sun arc. */
  get sunT() { return (this.hour - 6) / 13; }
  format(m = this.minutes, ml = false): string {
    const h24 = Math.floor(m / 60) % 24; const mm = Math.floor(m % 60);
    const h = ((h24 + 11) % 12) + 1;
    const suffix = ml ? (h24 < 12 ? 'രാവിലെ' : h24 < 16 ? 'ഉച്ചയ്ക്ക്' : h24 < 19 ? 'വൈകിട്ട്' : 'രാത്രി') : (h24 < 12 ? 'AM' : 'PM');
    return ml ? `${suffix} ${h}:${String(mm).padStart(2, '0')}` : `${h}:${String(mm).padStart(2, '0')} ${suffix}`;
  }
}
export const parseTime = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
