/** The daily local paper (fictional, original). One per day, cycling. */
export interface Paper { date: string; head: { ml: string; en: string }; items: { ml: string; en: string }[] }
export const NEWSPAPER: Paper[] = [
  { date: 'ചൊവ്വ', head: { ml: 'റോഡ് പണി വീണ്ടും നീളും', en: 'Road work delayed — again' },
    items: [
      { ml: 'കവല–കോളേജ് റോഡിന് ഫണ്ട് അനുവദിച്ചു; പണി മഴ കഴിഞ്ഞ്', en: 'Funds sanctioned for the junction–college road; work after the monsoon' },
      { ml: 'ജില്ലയിൽ മൂന്ന് ദിവസം ഓറഞ്ച് അലർട്ട്', en: 'Orange alert in the district for three days' },
      { ml: 'ഏകദിനം: അവസാന ഓവറിൽ ജയം', en: 'ODI: won in the final over' },
      { ml: 'നാളികേര വില ഇടിഞ്ഞു', en: 'Coconut prices fall' },
    ] },
  { date: 'ബുധൻ', head: { ml: 'പുതിയ ബസ് സമയക്രമം തിങ്കൾ മുതൽ', en: 'New bus timings from Monday' },
    items: [
      { ml: 'രാവിലത്തെ ബസ് ഇനി കവലയിൽ നിർത്തില്ലെന്ന് അഭ്യൂഹം', en: 'Rumour: the morning bus will no longer stop at the junction' },
      { ml: 'വായനശാല വാർഷികം ഞായറാഴ്ച', en: "Reading room's anniversary on Sunday" },
      { ml: 'റബ്ബർ വില സ്ഥിരം; കർഷകർ നിരാശയിൽ', en: 'Rubber prices flat; farmers disappointed' },
      { ml: '"മഴത്തുള്ളി" രണ്ടാം വാരത്തിലേക്ക്', en: '"Mazhathulli" enters its second week' },
    ] },
  { date: 'വ്യാഴം', head: { ml: 'ക്ഷേത്രോത്സവം: ഗതാഗത നിയന്ത്രണം', en: 'Temple festival: traffic restrictions' },
    items: [
      { ml: 'ഉത്സവത്തിന് രണ്ട് ആനകൾ', en: 'Two elephants for the festival' },
      { ml: 'പി.എസ്.സി. റാങ്ക് ലിസ്റ്റ് പ്രസിദ്ധീകരിച്ചു', en: 'PSC rank list published' },
      { ml: 'തെരുവുനായ ശല്യം: പഞ്ചായത്ത് യോഗം', en: 'Stray dog menace: panchayat meeting' },
      { ml: 'ഫുട്ബോൾ: നാട്ടിലെ ടീം ഫൈനലിൽ', en: 'Football: local club in the final' },
    ] },
  { date: 'വെള്ളി', head: { ml: 'കനത്ത മഴ തുടരും', en: 'Heavy rain to continue' },
    items: [
      { ml: 'താഴ്ന്ന പ്രദേശങ്ങളിൽ വെള്ളക്കെട്ട്', en: 'Waterlogging in low-lying areas' },
      { ml: 'ഗൾഫ് റിക്രൂട്ട്മെന്റ് തട്ടിപ്പ്: ജാഗ്രത', en: 'Gulf recruitment scam: be careful' },
      { ml: 'സ്കൂളുകൾക്ക് നാളെ അവധി', en: 'Schools closed tomorrow' },
      { ml: 'പെട്രോൾ വില വീണ്ടും കൂടി', en: 'Petrol price up again' },
    ] },
];
