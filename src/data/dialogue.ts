/** Short, reusable lines for ordering, serving, paying and reacting. {P} = how the speaker addresses the player. */
export interface L { ml: string; en: string }
const l = (ml: string, en: string): L => ({ ml, en });

export const THANKS: L[] = [l('ആ.', 'Ah.'), l('ഉം, കൊള്ളാം.', 'Mm, nice.'), l('ആഹ്, നല്ല ചൂട്.', 'Ah, nice and hot.'), l('ഇത് മതി.', 'This is perfect.'), l('താങ്ക്സ്, {P}.', 'Thanks, {Pen}.')];
export const REMINDERS: L[] = [l('{P}, എന്റെ ചായ?', '{Pen}, my tea?'), l('മറന്നോ എന്നെ?', 'Forgot me?'), l('ഇനിയും ആയില്ലേ?', 'Not ready yet?'), l('{P}, ഇവിടെ ഒരാൾ കാത്തിരിക്കുന്നുണ്ട്, കേട്ടോ.', "{Pen}, someone's waiting here, you know.")];
export const GIVE_UP: L[] = [l('ശരി, ഞാൻ പോട്ടെ. പിന്നെ വരാം.', "Fine, I'll go. I'll come later."), l('ഇന്ന് ചായ യോഗമില്ല.', 'No tea for me today, it seems.')];
export const ANOTHER: L[] = [l('ഒരു ചായ കൂടി ആവാം.', 'One more tea, I think.'), l('{P}, ഒന്നുകൂടി.', '{Pen}, one more.')];
export const ANOTHER_RAIN: L[] = [l('മഴയല്ലേ, ഒരു ചായ കൂടി.', "It's raining — one more tea."), l('ഈ മഴയത്ത് ഒരു കട്ടൻ കൂടി വേണം.', 'This rain needs another kattan.')];
export const ASK_BILL: L[] = [l('എത്രയായി?', 'How much?'), l('{P}, എത്ര?', '{Pen}, how much?'), l('കണക്ക് പറ.', "Tell me what I owe.")];
export const PAY_EXACT: L[] = [l('ഇതാ.', 'Here.'), l('ചില്ലറ ഉണ്ട്, ഇതാ.', 'I have change — here.')];
export const PAY_NOTE: L[] = [l('{amt} രൂപയുടെ നോട്ടേ ഉള്ളൂ.', 'Only have a {amt} note.'), l('ബാക്കി തന്നേക്ക്.', 'Give me the balance.')];
export const PAY_UPI: L[] = [l('ജി-പേ ചെയ്തിട്ടുണ്ട്, {P}.', "I've paid on GPay, {Pen}."), l('ക്യൂആർ സ്കാൻ ചെയ്തു.', 'Scanned the QR.')];
export const PAY_CREDIT: L[] = [l('പറ്റിൽ എഴുതിക്കോ.', 'Put it on my account.'), l('ഇന്ന് പറ്റിൽ, നാളെ തരാം.', "On the account today, I'll pay tomorrow.")];
export const BYE: L[] = [l('ശരി, പോട്ടെ.', 'Right, off I go.'), l('നാളെ കാണാം.', 'See you tomorrow.'), l('വരട്ടെ.', 'Let me go then.'), l('ശരി {P}.', 'Okay {Pen}.')];
export const RAIN_ARRIVE: L[] = [l('ഹോ, എന്തൊരു മഴ!', 'Whoa, what rain!'), l('നനഞ്ഞു കുളിച്ചു.', 'Soaked through.'), l('ഇവിടെ ഒന്ന് നിൽക്കട്ടെ, മഴ മാറട്ടെ.', 'Let me stand here till the rain stops.')];
export const RAIN_WAIT: L[] = [l('മഴ മാറിയിട്ട് പോകാം.', "I'll go once the rain stops."), l('ഈ മഴയത്ത് എങ്ങോട്ട് പോകാനാ.', 'Where would I go in this rain.')];
export const BYSTANDER: L[] = [l('തുടങ്ങി രണ്ടും.', 'Here they go again.'), l('ഹഹഹ!', 'Hahaha!'), l('ഒന്ന് പതുക്കെ, ആളുകൾ കേൾക്കും.', 'Keep it down, people can hear.'), l('ഇവർക്ക് വേറെ പണിയൊന്നുമില്ലേ?', "Don't these two have anything else to do?"), l('എല്ലാ ദിവസവും ഇതുതന്നെ.', 'Every single day.')];
export const GREET_NEW: L[] = [l('പുതിയ ആളാണല്ലേ ഇവിടെ?', "You're new here, aren't you?"), l('കട തുറന്നല്ലോ, നന്നായി.', "Good, the shop's open.")];
export const GREET_FAMILIAR: L[] = [l('എന്താ {P}, സുഖമല്ലേ?', 'Hey {Pen}, all well?'), l('ആ, {P}!', 'Ah, {Pen}!'), l('ഇന്നും ഞാൻ തന്നെ ആദ്യം.', "I'm first again today.")];
export const USUAL: L[] = [l('പതിവ്.', 'The usual.'), l('പതിവ് പോലെ.', 'Same as always.')];
export const SHUTTER_WAIT: L[] = [l('തുറന്നില്ലേ ഇതുവരെ?', 'Not open yet?'), l('{P}, ഷട്ടർ!', '{Pen}, the shutter!')];
export const SOLDOUT_SEEN: L[] = [l('അയ്യോ, അതിൽ ഇരിപ്പുണ്ടല്ലോ!', "Hey, I can see some right there!")];
export const ORDER_NONE: L[] = [l('എന്നാൽ ചായ മാത്രം മതി.', 'Then just the tea.'), l('ശരി, വേണ്ട.', "Okay, never mind.")];
export const ALT_TPL: L[] = [l('എന്നാൽ ഒരു {alt} തരൂ.', 'Then give me a {altEn}.'), l('എന്നാൽ {alt} മതി.', '{altEn} will do then.')];
export const ASK_AVAIL: L[] = [l('{snack} ഉണ്ടോ?', 'Any {snackEn}?')];

/** Arjun, the owner, walking up to the counter. */
export const OWNER_HELLO: { ml: string; en: string }[] = [
  { ml: 'എന്താ, കട ഇപ്പോഴും നിൽക്കുന്നുണ്ടല്ലോ. Good.', en: "Well, the shop's still standing. Good." },
  { ml: 'ഞാൻ വെറുതെ വന്നതാ. Inspection ഒന്നുമല്ല. ...ശരിക്കും.', en: "Just dropped by. Not an inspection. ...Really." },
  { ml: 'നാല് മണിക്കൂർ ബസ്. ഒരു കട്ടൻ കിട്ടിയാൽ ഞാൻ വീണ്ടും മനുഷ്യനാകും.', en: 'Four hours on the bus. One kattan and I might be human again.' },
  { ml: 'ഹലോ. ഒന്നും മാറ്റിയിട്ടില്ലല്ലോ? നല്ലത്. മാറ്റിയാലും പറയണ്ട.', en: "Hello. Haven't changed anything, have you? Good. If you have, don't tell me." },
];
/** Arjun on his own at the table: half to himself, sketching or on his phone. */
export const OWNER_MUTTER: { ml: string; en: string }[] = [
  { ml: 'ഹ്മ്. ഇത് വേണ്ട.', en: 'Hmm. Not this one.' },
  { ml: 'ഒരു പിക്സൽ കൂടി... അല്ല. അത് മതി.', en: 'One more pixel... no. That will do.' },
  { ml: 'ഇത് നാളെ നോക്കാം. നാളെ ഞാൻ വേറെ ആളാവും, അയാൾ നോക്കട്ടെ.', en: "I'll look at this tomorrow. Tomorrow's me can deal with it." },
  { ml: 'ആ ബോർഡിന്റെ നിഴൽ... ഇല്ല, ഇപ്പോ വേണ്ട.', en: "That shadow on the board... no, not now." },
  { ml: 'പുതിയ ഐഡിയ. ...പഴയ ഐഡിയ ആയിരുന്നു.', en: 'New idea. ...It was an old idea.' },
];

/** Arjun paying at his own shop, and leaving. */
export const OWNER_BILL: { ml: string; en: string }[] = [
  { ml: 'എത്രയായി? ...സ്വന്തം കടയിൽ ഞാൻ തന്നെ കാശ് കൊടുക്കുന്നു. Irony.', en: 'How much? ...Paying at my own shop. Irony.' },
  { ml: 'ബില്ല് പറ. Discount ചോദിക്കില്ല, പേടിക്കണ്ട.', en: "Tell me the bill. I won't ask for a discount, relax." },
];
export const OWNER_BYE: { ml: string; en: string }[] = [
  { ml: 'ശരി, ഞാൻ ഇറങ്ങുന്നു. ഒന്നും മാറ്റണ്ട. ...ബോർഡ് ഒഴികെ. അതും വേണ്ട.', en: "Right, I'm off. Don't change anything. ...Except the board. Actually, no." },
  { ml: 'അടുത്ത ബസ് പിടിക്കണം. നന്നായി നോക്കിക്കോ.', en: 'Got to catch the next bus. Look after the place.' },
  { ml: 'പോട്ടെ. ബസിൽ ഇരുന്ന് ഒരു ഐഡിയ കൂടി ഉണ്ടാക്കണം.', en: "I'll go. Need to come up with one more idea on the bus." },
];
/** Arjun walking past his own ad at the bus stop. */
export const OWNER_AD: { ml: string; en: string }[] = [
  { ml: 'ആ ഫോണ്ട് ഇപ്പോ കാണുമ്പോൾ... ഹ്മ്. അടുത്ത വേർഷനിൽ ശരിയാക്കാം.', en: 'Looking at that font now... hmm. Next version.' },
  { ml: 'ആരെങ്കിലും ഇത് സ്കാൻ ചെയ്യുന്നുണ്ടോ ആവോ.', en: 'I wonder if anyone actually scans this.' },
  { ml: 'എന്റെ മുഖം ഇത്ര വലുതായി കാണുന്നത് ഒരു വല്ലാത്ത അനുഭവമാണ്.', en: 'Seeing my own face this big is a strange experience.' },
];

/** At the bus shelter ad ("You have business, but no design? Scan QR to know more"). */
export const AD_LOOK: { ml: string; en: string; laugh?: boolean }[] = [
  { ml: 'ബിസിനസ് ഉണ്ട്, ഡിസൈൻ ഇല്ല... ഇത് എന്നെപ്പറ്റിയാണല്ലോ!', en: "Business, but no design... that's me!", laugh: true },
  { ml: 'ഒന്ന് സ്കാൻ ചെയ്ത് നോക്കാം.', en: 'Let me scan that.' },
  { ml: 'കടയുടെ ബോർഡ് മാറ്റണം. ഇത് സേവ് ചെയ്തു വെക്കാം.', en: 'My shop board needs redoing. Saving this one.' },
  { ml: 'ഈ കണ്ണടക്കാരനെ എവിടെയോ കണ്ടിട്ടുണ്ട്.', en: "I've seen this fellow with the specs somewhere." },
  { ml: 'പരസ്യം തന്നെ നല്ല ഡിസൈൻ. ഇതാണ് സാമ്പിൾ.', en: 'The ad itself is a good design. That is the sample.' },
  { ml: 'QR സ്കാൻ ചെയ്താൽ കാശ് പോവില്ലല്ലോ, അല്ലേ?', en: "Scanning won't take my money, will it?", laugh: true },
  { ml: 'മോളുടെ കല്യാണക്കുറിക്ക് ഇവനെ വിളിക്കാം.', en: "I could call him for my daughter's wedding card." },
];
/** Walking in under the Anjooran poster ("കേറി വാടാ മക്കളെ"). */
export const POSTER_QUOTE: { ml: string; en: string }[] = [
  { ml: 'കേറി വാടാ മക്കളേ!', en: '"Keri vaada makkale!" Come on in, kids!' },
  { ml: 'അഞ്ഞൂറാൻ ഇവിടെയുമുണ്ടല്ലോ!', en: "Anjooran's here too!" },
  { ml: 'അഞ്ഞൂറാൻ വിളിച്ചാൽ കേറാതിരിക്കാൻ പറ്റുമോ?', en: "When Anjooran calls you in, how can you not?" },
];
