// Basic settings you may want to tweak. Media files are NOT listed here:
// drop them into the Assets folders and run update-assets.bat (see Assets/README.txt).
window.BINGO_CONFIG = {
  title: "DWG Bingo",
  tagline: "Eyes down, look in!",
  pauseAfterNumber: 1200,  // ms of silence between the parts of the call ("54 ... line ... five and four. 54")
  // Voices to swap between (top bar). `id` = folder of recorded files in Assets\Sound\voice\<id>\<number>.wav (then run update-assets.bat).
  // The first six are natural-sounding recordings made with Piper (the "DWG Bingo voice tool" folder, not needed to play).
  // The last three use your PC's computer voices: `match` is tested against "name language"; `fallbackPitch` is used if none matches.
  // The LAST entry must be the "My pick" one - it uses the voice chosen in Settings.
  voiceSets: [
    { id: 'jenny',    label: 'Jenny · British woman' },
    { id: 'northern', label: 'Tom · Northern English man' },
    { id: 'cori',     label: 'Cori · British woman' },
    { id: 'ryan',     label: 'Ryan · American man' },
    { id: 'lessac',   label: 'Lessac · American woman' },
    { id: 'aussie-f', label: 'Aussie woman (computer)', match: /en-AU.*(natasha|catherine|annette|carly|elsie|freya|joanne|kim|tina|hayley)|(natasha|catherine|annette|carly|elsie|freya|joanne|kim|tina|hayley).*en-AU/i, pitch: 1.0, fallbackPitch: 1.25 },
    { id: 'aussie-m', label: 'Aussie man (computer)', match: /en-AU.*(william|james|darren|duncan|ken|neil|tim)|(william|james|darren|duncan|ken|neil|tim).*en-AU/i, pitch: 0.9, fallbackPitch: 0.6 },
    { id: 'mine',     label: 'My pick (Settings)', match: null, pitch: 1.0, fallbackPitch: 1.0 }
  ],
  welcomeName: 'Dee Why Gardens',   // "Welcome to <welcomeName> BINGO" on the opening screen (and the "<name> Bingo" button in the game)
  welcomeSub: "Make yourself comfy, we'll be starting shortly!",
  calloutSeconds: 6    // how long a number-specific picture/video stays up
};
