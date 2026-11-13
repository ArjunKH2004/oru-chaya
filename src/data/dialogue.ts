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
