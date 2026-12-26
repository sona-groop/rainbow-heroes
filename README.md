# Rainbow Heroes

A game of hearts, shamrocks and rainbows for girls and boys and everyone else, for blind and sighted players. It works with screen readers and with its own voice.

Copyright (C) 2026 Carol and Josh (jhdrummer3).

## How to play

- **The story**: The Heart of the Rainbow, an original story in ten chapters, set in the magical land of Everbow. After it the story never ends: new visitors come to your cottage, and each one brings a new book of five chapters. You choose what to say, and your quests are done by playing. Every player chooses to play with the story or without it, and can change that at any time.
- **Shifts**: choose how long your helpers work. They gather hearts and shamrocks until the shift is over, also while the game is closed.
- **Helpers**: animals, leprechauns and cupids, twenty kinds, each much faster than the last. With 25 of a kind you can turn them golden.
- **Deliveries**: send the animals, the leprechauns or the cupids to bring hearts and shamrocks to people. Each team brings back something different. Helpers can also deliver by themselves during a shift.
- **Coins and gold while you are away**: every shift earns coins and gold by the clock, also while the game is closed.
- **Character voices**: all 55 characters have their own voice and sweet, funny and encouraging phrases. The words are always on the screen too, and the voices can be turned off.
- **Daily goals, achievements and badges**: six goals a day, in their own tab and in the cottage, seventeen achievement paths with five levels each, and 35 badges.
- **Puzzles, trivia and hints**: puzzles pop up while you play and give hints about places to go and things to do. Trivia about the game gathers while it is closed.
- **Rainbow Nursery**: 16 babies to care for: baby Kindness Bears, fairies, cupids, Easter bunnies, unicorns and leprechauns, a lamb, a duckling, a kitten and a puppy. Feed them, play with them and sing to them. They learn to giggle, to walk along on tiny deliveries, and to help the helpers.
- **Treasures**: 2,400,000 different treasures, each with a name, a story and a rarity. The game says what it is as soon as it is found, and none comes twice. Helpers find them during shifts, and you find them in all the games. On a treasure hunt you dig under the seven colors.
- **Puzzles and Trivia tab**: a surprise game of five random puzzles and questions, and eight games to choose from: Rainbow mix, Riddles, The odd one out, Counting, Rainbow colors, Remember the basket, Trivia, and True or false. Best scores are kept.
- **Cottage tab**: everything starts here, in your own cottage at the foot of the rainbow, with your profile, your stats and a Magic Workshop that shows what goes on behind the scenes: what is happening right now, how fast your helpers are and why, how the chances work, and a magic book of the latest news.
- **Progress**, in the cottage: today, the days before, what came in while the game was closed, your best day, and how close you are to the next things. Press T to hear today's progress.
- **Sign in**: profiles with or without a password. The game and the progress are saved for each person after every choice, on this device only.
- **Riddle trails**: one riddle tells you where hearts, shamrocks or eggs are hiding, and a second one tells you who needs them. Trails pay double.
- **A short questionnaire after each shift**: three questions with a reward. The answers stay on your device.
- **Magic friends**: fairies, unicorns and Kindness Bears deliver too, each with a special job. Fairies sprinkle fairy dust that speeds up your helpers, unicorns paint a rainbow stripe for free, and the bears give hugs that lead to a thank you party. You can also play a game with each of them.
- **Word Hunt**: 30 hidden words. The characters give you up to three clues for each one, in their own voices, and you type the word. Ask for more clues, for letters, or for four words to choose from. Every word you find goes into your word book.
- **Adventure Club**: five games for everyone who loves adventure. Race in the Rainbow Grand Prix and hear where the road goes. Sail on a pirate ship and paint gray ships with a rainbow cannon. Dig for bones, name twelve real dinosaurs and fill a museum with true facts. Program Bolt the Robot, one step at a time. Train with a friendly dragon and a shield.
- **Six kinds of heroes**: Heart Keeper, Shamrock Scout, Rainbow Painter, Shamrock Knight, Rainbow Racer and Treasure Captain. Change your kind at any time, for free.
- **Easter eggs and surprises**: helpers find painted eggs, and eggs fall in Rainbow Runs. Every 1,000 hearts, shamrocks and eggs you catch or deliver bring a surprise. There are 20 keepsakes to collect.
- **Rainbow lands**: seven lands. Each one you open makes all helpers twice as fast.
- **Paint the rainbow**: use hearts and shamrocks to paint seven colors. A pot of gold waits at the end of each rainbow.
- **Golden shamrocks** appear during a shift. Collect them for money, gold and rainbow sparkle.
- **Rainbow Run**: hearts, shamrocks, Easter eggs, gold, rainbows and storms fall on the left, in the middle or on the right. The voice says what falls and where, and the sound comes from that side. There are four speeds.
- **Upgrade your hero**: eleven upgrades, a gold shop, outfits, hats, sparkle trails and friends.
- **Grand Rainbow**: start again for stars, and spend them on talents that last forever. It also opens special errands and a crew.
- **Every day**: a daily gift and six goals. There are 35 badges.
- **Learn the sounds**: hear every sound and what it means.

Rainbow Heroes was inspired by idle games such as Package Hero. It is an original game with its own words, sounds and code, and is not connected with Package Hero or its makers. It has no ads and nothing to buy with real money.

Every game starts with $80,000 and 20,000 gold. The developers of the game start with $800,000,000 and 200,000,000 gold. They are known by the first name of the hero or the profile. All money and gold is pretend.

## Keys

- Left arrow or A: left. Up or Down arrow or S: middle. Right arrow or D: right.
- In a run: T time left, C what you caught, W where you are, P pause, Escape run menu.
- G collects golden shamrocks. S says how things are going. T tells you today's progress. X opens your treasures. B opens the nursery. A opens the Adventure Club. W opens the Word Hunt. D opens your daily goals. C goes to your cottage. O opens the story. V says what the picture shows.
- Number keys choose. R reads the screen again. Escape goes back.
- F1 help, F2 voice on or off, F3 sounds on or off, F5 say the last thing again.

## Pictures and sounds

The pictures are real photographs, and 3D pictures made for this game with realistic light. Every picture has a description. Press V to hear it. You can turn the pictures off in Settings.

The sounds are real recordings: thunder, a heartbeat, a galloping horse, beating wings, coins, birds, a race car, and real harp, flute, fiddle, horn and bells. They are 24-bit, 48,000 Hz, stereo WAV files.

Everything is free to share. See `www/img/SOURCES.md` and `www/sfx/SOURCES.md`.

## Get it

- Linux: `bash scripts/build-linux.sh`, or `nix-build` on NixOS and Sona.
- Android: `cd mobile/android && nix-shell sdk.nix --run ./build.sh`
- Windows: `nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh`
- Any web browser: open `www/index.html`.

## Tests

- `node tests/test_hero.js` plays the game without a screen.
- `electron tests/web_smoke.js` tests the web app.
- `RAINBOW_HERO_SELFTEST=1 rainbow-hero` tests the Linux app. Use a hidden display.

## Privacy

Your game is kept on your own device. Nothing is sent anywhere.

## License

GNU Affero General Public License, version 3 or later. See LICENSE. Copyright (C) 2026 Carol and Josh (jhdrummer3).
