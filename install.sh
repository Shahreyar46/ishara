#!/bin/sh
# Installs the newest published Ishara on macOS or Linux, or updates it:
#   curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
set -eu

fail() {
  echo "$1" >&2
  exit 1
}

# In a function, so a download that stops halfway runs nothing.
main() {
  repo=https://github.com/Shahreyar46/ishara
  system=$(uname -s)
  chip=$(uname -m)
  case "$system-$chip" in
    Darwin-arm64) file=mac-arm64.zip ;;
    Linux-x86_64) file=linux-x64.AppImage ;;
    *) fail "There is no download for $system $chip. See $repo to run it from source." ;;
  esac
  [ "$(id -u)" != 0 ] || fail "Run this as your usual user, without sudo."

  # The "latest" page leads to the newest release. This needs no GitHub API.
  page=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$repo/releases/latest")
  version=$(printf '%s\n' "$page" | sed -nE 's#^.*/releases/tag/v([0-9]+\.[0-9]+\.[0-9]+)$#\1#p')
  [ -n "$version" ] || fail "No version has been published yet. See $repo to run it from source."
  name="Ishara-$version-$file"

  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  trap 'exit 1' HUP INT TERM
  echo "Downloading Ishara $version..."
  curl -fsSL -o "$work/SHA256SUMS" "$repo/releases/download/v$version/SHA256SUMS"
  curl -fL --progress-bar -o "$work/$name" "$repo/releases/download/v$version/$name"
  expected=$(awk -v name="$name" '{ sub(/^\*/, "", $2) } $2 == name { print $1 }' "$work/SHA256SUMS")
  if command -v sha256sum >/dev/null 2>&1; then
    actual=$(sha256sum "$work/$name" | awk '{ print $1 }')
  else
    actual=$(shasum -a 256 "$work/$name" | awk '{ print $1 }')
  fi
  [ -n "$expected" ] || fail "The release has no checksum for $name. Nothing was installed."
  [ "$expected" = "$actual" ] || fail "The download does not match its checksum. Nothing was installed."

  if [ "$system" = Darwin ]; then
    if pgrep -x Ishara >/dev/null 2>&1; then
      fail "Quit Ishara first, then run this again."
    fi
    ditto -xk "$work/$name" "$work/app"
    [ -d "$work/app/Ishara.app" ] || fail "The download has no Ishara.app in it."
    apps=/Applications
    [ -w "$apps" ] || apps="$HOME/Applications"
    mkdir -p "$apps"
    if [ -e "$apps/Ishara.app" ]; then mv "$apps/Ishara.app" "$work/old.app"; fi
    if ! mv "$work/app/Ishara.app" "$apps/Ishara.app"; then
      if [ -e "$work/old.app" ]; then mv "$work/old.app" "$apps/Ishara.app"; fi
      fail "Ishara could not be copied to $apps."
    fi
    echo "Ishara $version is in $apps. Open it from there."
  else
    mkdir -p "$HOME/.local/bin" "$HOME/.local/share/applications"
    chmod +x "$work/$name"
    # A rename replaces the file even while the old version is running.
    mv "$work/$name" "$HOME/.local/bin/.ishara-new"
    mv -f "$HOME/.local/bin/.ishara-new" "$HOME/.local/bin/ishara"
    printf '[Desktop Entry]\nType=Application\nName=Ishara\nExec="%s"\nCategories=Utility;\n' \
      "$HOME/.local/bin/ishara" >"$HOME/.local/share/applications/ishara.desktop"
    echo "Ishara $version is installed. Open it from your apps, or run ~/.local/bin/ishara"
    if [ "${XDG_SESSION_TYPE:-x11}" = x11 ] && ! command -v xdotool >/dev/null 2>&1; then
      echo "It needs xdotool to click and type. Add it with your package manager, such as: sudo apt install xdotool"
    fi
  fi
}

main
