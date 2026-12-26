; SPDX-License-Identifier: AGPL-3.0-or-later
Unicode true
!include "MUI2.nsh"
Name "Rainbow Heroes"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Rainbow Hero"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\RainbowHero"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-RAINBOW-HERO.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\RainbowHero.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  Delete "$SMPROGRAMS\Rainbow Hero.lnk"
  Delete "$DESKTOP\Rainbow Hero.lnk"
  CreateShortcut "$SMPROGRAMS\Rainbow Heroes.lnk" "$INSTDIR\RainbowHero.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Rainbow Heroes.lnk" "$INSTDIR\RainbowHero.exe" "" "$INSTDIR\resources\app\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Rainbow Heroes"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Rainbow Heroes.lnk"
  Delete "$DESKTOP\Rainbow Heroes.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Rainbow Hero"
  DeleteRegKey HKCU "${UKEY}"
SectionEnd
