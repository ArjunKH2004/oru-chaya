/** Things worth remembering about today (feeds the postcard). */
export class DayLog {
  teas = { chaya: 0, kattan: 0, kaapi: 0, vellam: 0 };
  snacksServed = 0;
  regulars = new Set<string>();
  rainStart: string | null = null;
  joined = 0;
  argumentsHeard = 0;
  intervened = 0;
  umbrellaLeftBy: string | null = null;
  lastCustomerLeft: string | null = null;
  ate: string[] = [];
  drank: string[] = [];
  paperRead = false;
  takings = 0;
  credit = 0;
  glassesWashed = 0;
  wiped = 0;
  soldOutSaid = 0;
  satDown = 0;
  breaks = 0;
  wagePaid = 0;
  wageRec = 0;
  helperQuit = false;
  helperServed = 0;
  helperWashed = 0;
  moments: string[] = [];
  firstCustomer: string | null = null;
  get teaTotal() { return this.teas.chaya + this.teas.kattan + this.teas.kaapi; }
  moment(s: string) { if (!this.moments.includes(s)) this.moments.push(s); }
}
