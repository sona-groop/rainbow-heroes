# SPDX-License-Identifier: AGPL-3.0-or-later
# Rainbow Heroes. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps, nodejs }:

stdenv.mkDerivation {
  pname = "rainbow-hero";
  version = "1.21.0";
  src = lib.fileset.toSource { root = ./.; fileset = lib.fileset.unions [ ./www ./linux ./data ./tests ./LICENSE ./README.md ]; };
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection nodejs ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good ];
  dontBuild = true;
  doCheck = true;
  checkPhase = ''
    runHook preCheck
    node tests/test_hero.js
    runHook postCheck
  '';
  installPhase = ''
    runHook preInstall
    d=$out/share/rainbow-hero
    mkdir -p $d/www $d/linux $out/bin
    cp -r www/sounds.js www/world.js www/hero.js www/sfx www/img www/voices $d/www/
    cp linux/main.js linux/makesounds.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/rainbow-hero <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/rainbow-hero
    install -Dm644 data/org.sona.RainbowHero.desktop $out/share/applications/org.sona.RainbowHero.desktop
    install -Dm644 data/org.sona.RainbowHero.svg $out/share/icons/hicolor/scalable/apps/org.sona.RainbowHero.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  meta = {
    description = "Rainbow Heroes: hearts, shamrocks and rainbows, for blind and sighted players";
    license = lib.licenses.agpl3Plus;
    mainProgram = "rainbow-hero";
    platforms = lib.platforms.linux;
  };
}
