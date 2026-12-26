# Where the voices come from

The words were written for this game. Copyright (C) 2026 Carol and Josh (jhdrummer3).

The voices are computer voices, not recordings of people saying these words. They were made with Piper (github.com/OHF-Voice/piper1-gpl) and its voice `en_US-libritts_r-medium` (huggingface.co/rhasspy/piper-voices). That voice was trained on LibriTTS-R (openslr.org/141), by Yuma Koizumi and others, Google, licensed under Creative Commons Attribution 4.0 (creativecommons.org/licenses/by/4.0). LibriTTS-R is made from LibriVox recordings. The voices were made higher or deeper, and faster or slower, for each character. `art/build_voices.py` does this. The files that begin with `w_` are the clues of the Word Hunt.

The files are 24-bit, 48,000 Hz, stereo WAV. The voice itself makes 22,050 Hz sound, so the new format does not add detail.
