# Linux-এ Ishara install করুন

[পুরো guide, English-এ](linux.md)

লাগবে 64-bit (x64) Linux আর একটা display। সবচেয়ে সহজ **X11**-এ; Hyprland আর GNOME Wayland-ও চলে। নতুন Ubuntu সাধারণত Wayland-এ চলে; login screen-এ X11 বা "Xorg" থাকলে সেটা বেছে নিতে পারেন।

## ১. দরকারি tool

Ubuntu বা Debian-এ X11 হলে terminal-এ:

```sh
sudo apt install xdotool
```

GNOME Wayland হলে:

```sh
sudo apt install python3-gi gir1.2-gst-plugins-base-1.0 gstreamer1.0-pipewire
```

Omarchy বা Hyprland-এর tool [English guide](linux.md#1-install-the-desktop-tools)-এ আছে।

## ২. Install

নিজের সাধারণ user দিয়ে চালান, `sudo` ছাড়া:

```sh
curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
```

File ঠিক আছে কিনা মিলিয়ে `~/.local/bin/ishara`-তে বসবে, আর app-এর list-এ **Ishara** আসবে। সেখান থেকে খুলুন, বা terminal-এ:

```sh
~/.local/bin/ishara
```

না খুললে FUSE 2 নেই হয়তো: `sudo apt install libfuse2`। নতুন Ubuntu-তে নামটা `libfuse2t64`।

## ৩. প্রথমবার চালু

1. Setup-এ একটা AI বাছুন। কোনটা নেবেন, [guide](guide.bn.md)-এ আছে। ChatGPT নিতে হলে আগে [Codex CLI](https://github.com/openai/codex) install করুন।
2. X11-এ **Ctrl + Space** চাপলে Ishara খোলে।
3. **GNOME Wayland-এ** shortcut নিজে বানাতে হয়: **Settings → Keyboard → View and Customize Shortcuts → Custom Shortcuts**-এ `ishara` চালানোর একটা shortcut দিন। না চললে পুরো ঠিকানা দিন, যেমন `/home/আপনার-নাম/.local/bin/ishara`।
4. GNOME Wayland অনুমতি চাইলে display বেছে **Allow Remote Interaction** চালু করে **Share** চাপুন।

## ৪. কাজ করছে কিনা দেখুন

ফাঁকা একটা document খুলুন, তারপর Ishara-র bar-এ লিখুন:

| লিখুন          | কী হবে                    |
| ------------- | ------------------------- |
| `label Hello` | Screen-এ একটা লেখা আসবে   |
| `type Hello`  | Document-এ Hello লেখা হবে |
| `scroll down` | পাতা নিচে নামবে           |

**মনে রাখুন:** Linux-এ আপনার AI পুরো screen দেখে, শুধু সামনের window না। কাজ দেওয়ার আগে ব্যক্তিগত window বন্ধ করুন।

## Update বা মুছে ফেলা

- **Update:** install-এর লাইনটা আবার চালান। Setting থেকে যাবে।
- **মুছে ফেলা:** Ishara বন্ধ করে `~/.local/bin/ishara` আর `~/.local/share/applications/ishara.desktop` মুছে দিন। Setting থাকে `~/.config/Ishara` folder-এ।
