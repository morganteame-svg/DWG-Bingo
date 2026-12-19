DWG BINGO - ASSETS
==================
Drop files into the folders below, then double-click  update-assets.bat  (in the main folder)
and refresh the game (F5). Everything is optional - the game falls back to built-in
sounds and animated shapes when a folder is empty. Several files in a folder = picked at random.

PICTURES  (jpg, png, gif, webp, svg)
  Pictures\background   slideshow behind the game (mixes with Video\background)
  Pictures\celebration  shown behind the BINGO! screen
  Pictures\ball         shown when a specific number is called (see below)

VIDEO  (mp4, webm)
  Video\background      looping, muted backdrop (mixes with the picture slideshow)
  Video\win             plays full-screen when someone wins (its own sound is used)
  Video\ball            plays when a specific number is called

SOUND  (mp3, wav, ogg)
  Sound\voice           a RECORDED caller voice, one file per number, named by the number:
                        44.mp3, 22.mp3 ... If a number has a file here, it is played INSTEAD of the
                        computer voice (so record the number and the nickname together, e.g.
                        "Forty-four... droopy drawers"). Numbers without a file still use the computer voice.
                        Tip: text-to-speech tools like ElevenLabs or Microsoft Edge's Read Aloud can create
                        natural-sounding files you can save here. Use the lines in js\calls.js as the script.
  Sound\ballcall       plays every time a ball is drawn (replaces the built-in "bloop")
  Sound\win             celebration music on BINGO! Plays for about 5 seconds, then fades out
                        (replaces the built-in fanfare). The game also says "Bingo!" aloud.
  Sound\miss            plays on a false bingo claim
  Sound\daub            plays when a square is daubed on a card
  Sound\music           background music playlist (toggle in Settings)
  Sound\ball            plays when a specific number is called

NUMBER-SPECIFIC MEDIA
  In any "ball" folder, start the file name with the number it belongs to:
     7.jpg   7-lucky.mp3   42 meaning of life.mp4   66_clickety_click.png
  When that ball is called, the matching picture / video / sound appears.
  You can have several files for the same number.

Sound\applause  - clapping that plays under the BINGO celebration (a built-in crowd clap is used if empty)
