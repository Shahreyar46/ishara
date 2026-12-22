# Windows-এ Ishara ইনস্টল করুন

সময় লাগে প্রায় ১০ মিনিট। লাগবে Windows 10 বা 11 (64-bit) আর ইন্টারনেট।

## ১. ঐচ্ছিক: Claude Code ইনস্টল করুন

Ishara চিন্তা করে ChatGPT বা Claude দিয়ে। **ChatGPT-র জন্য আগে কিছু করতে হয় না** (ফ্রি অ্যাকাউন্টেও চলে), সরাসরি ২ নম্বর ধাপে যান। নিজের Claude প্ল্যান (Pro বা Max) দিয়ে চালাতে চাইলে তবেই এই ধাপ করুন।

1. Windows কী চাপুন, **PowerShell** লিখে খুলুন।
2. এই লাইনটা পেস্ট করে Enter চাপুন:

   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```

3. শেষ হলে PowerShell বন্ধ করে আবার খুলুন, `claude` লিখে Enter চাপুন।
4. চাইলে আপনার Claude অ্যাকাউন্টে সাইন ইন করুন। Claude-এর প্রম্পট দেখা গেলে সাইন ইন হয়ে গেছে। `/exit` লিখে উইন্ডো বন্ধ করুন।

## ২. Ishara ইনস্টল করুন

1. Windows কী চাপুন, **PowerShell** লিখে খুলুন।
2. এই লাইনটা পেস্ট করে Enter চাপুন:

   ```powershell
   irm https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.ps1 | iex
   ```

3. Ishara নামবে (প্রায় ১৮০ MB), ফাইল ঠিক আছে কিনা মিলিয়ে ইনস্টল হবে। Windows অনুমতি চাইলে সেটা ভয়েসের জন্য Microsoft-এর একটা অংশ: **Yes** চাপুন।
4. Ishara নিজে থেকেই খুলে যাবে।

**PowerShell ছাড়া:** [Releases](https://github.com/Shahreyar46/ishara/releases/latest) থেকে **Ishara-…-win-x64-Setup.exe** নামিয়ে খুলুন। **"Windows protected your PC"** দেখালে **More info**, তারপর **Run anyway** চাপুন; installer এখনো সাইন করা নয় বলে এটা আসে। পরে ভয়েস কাজ না করলে Microsoft-এর [VC_redist.x64.exe](https://aka.ms/vs/17/release/vc_redist.x64.exe) ইনস্টল করুন।

## ৩. প্রথমবার চালু

Ishara ৬টা ছোট ধাপে নিয়ে যাবে:

1. **Set up Ishara** চাপুন।
2. **ভয়েস:** কথা বলে চালাতে **Turn on microphone**, শুধু লিখে চালাতে **Continue without voice**।
3. **Choose your AI:**
   - **ChatGPT (Suggested)** বেছে নিন। Ishara নিজেই OpenAI-এর ছোট একটা সহায়ক নামাবে (প্রায় ১৭০ MB, কয়েক মিনিট লাগতে পারে)। তারপর browser খুলবে: আপনার ChatGPT অ্যাকাউন্টে sign in করুন, ফ্রি অ্যাকাউন্টেও চলে। "ChatGPT is connected" দেখালে **Continue** চাপুন।
   - Claude চাইলে **Claude** বেছে নিন। Claude Code নিজেই খুঁজে নেবে। "missing" বা "signed out" বললে ১ নম্বর ধাপ করে **Try again** চাপুন।
4. **শর্টকাট:** Alt + Space চাপলে যেকোনো জায়গা থেকে Ishara খোলে। অন্য অ্যাপ এটা ব্যবহার করলে **Skip** চাপুন।
5. **Try it:** প্যানেলে যা বলে তা করুন।
6. **শেষ।** Windows চালু হলেই Ishara চালু চাইলে **Open at login** চালু করুন। এমপ্লয়িদের নির্ধারিত কাজ শুধু Ishara খোলা থাকলেই চলে।

## ৪. ঐচ্ছিক: এমপ্লয়িরা আপনার Chrome-এ কাজ করুক

এমপ্লয়িরা আপনার নিজের Chrome-এর ট্যাবে ওয়েবসাইট পড়তে পারে, যেখানে আপনি আগে থেকেই লগইন করা (Gmail, ড্যাশবোর্ড ইত্যাদি)। এটা না করলে তারা Ishara-র নিজের ব্রাউজার ব্যবহার করে।

1. Ishara-তে **Settings → More** খুলুন। **Use its own browser for websites** চালু করুন, তারপর **Work in my own Chrome**। **Add it to Chrome once**-এর নিচে একটা ফোল্ডারের ঠিকানা দেখাবে। কপি করুন।
2. Chrome-এ `chrome://extensions` খুলে ডান দিকের উপরে **Developer mode** চালু করুন।
3. **Load unpacked** চাপুন, ফোল্ডারের ঠিকানা পেস্ট করে **Select Folder** চাপুন।

## ৫. ঐচ্ছিক: WhatsApp-এ রিপোর্ট পাঠানো

Microsoft Store থেকে **WhatsApp** ইনস্টল করে সাইন ইন করুন। তারপর এমপ্লয়ির নির্ধারিত কাজে **Post in a WhatsApp group** চাপুন, আর গ্রুপের নাম ঠিক যেমন WhatsApp-এ দেখায় তেমন লিখুন।

## ৬. প্রথম এমপ্লয়ি নিয়োগ

হোম স্ক্রিনে **Hire an employee** চাপুন। নাম, পদ (যেমন Researcher) আর এক-দুই লাইনে কাজটা লিখুন। তারপর নাম ধরে কাজ দিন:

> Rafi, Node.js-এর লেটেস্ট ভার্সন কোনটা? লিংক দাও।

প্রতিদিন বা নিয়মিত করার কাজের জন্য **Plan a task** চেপে সময় দিন।

## ভাষা

**Settings → Voice → Language** দিয়ে উত্তর আর এমপ্লয়িদের রিপোর্টের ভাষা ঠিক হয় (১০০+ ভাষা)। **Settings → More → Menus in** দিয়ে Ishara-র বাটন আর মেনুর ভাষা ঠিক হয় (English, বাংলা, 한국어, 中文)।

## আপডেট বা মুছে ফেলা

- **আপডেট:** প্রথমবার Ishara জিজ্ঞেস করবে দিনে একবার আপডেট খুঁজবে কিনা। **Keep on** চাপুন। নতুন ভার্সন এলে নোটিস আসবে। তখন ২ নম্বর ধাপের লাইনটা আবার চালান, অথবা **View release** চেপে নতুন Setup.exe নামান। **Settings → More → Updates → Check now** দিয়ে যেকোনো সময় খোঁজা যায়। এমপ্লয়ি আর সেটিংস থেকে যাবে।
- **মুছে ফেলা:** Windows **Settings → Apps → Installed apps → Ishara → Uninstall**। এমপ্লয়ি আর সেটিংস `%APPDATA%\Ishara` ফোল্ডারে থেকে যায়। সেগুলোও মুছতে চাইলে ফোল্ডারটা ডিলিট করুন।

## সমস্যা হলে

| যা দেখছেন                                                                     | যা করবেন                                                                                                                                                                                            |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Windows protected your PC"                                                   | **More info → Run anyway**।                                                                                                                                                                         |
| "Voice needs the Microsoft Visual C++ Runtime" বা কথা বললে "That didn’t work" | Microsoft-এর [VC_redist.x64.exe](https://aka.ms/vs/17/release/vc_redist.x64.exe) ইনস্টল করুন, তারপর Ishara বন্ধ করে আবার খুলুন। লিখে কাজ দেওয়া তখনো চলে।                                                                                                         |
| "That didn’t work" (লিখে দিলেও)                                               | নিচের ছোট লেখাটা পড়ুন। **Settings → Your AI**-তে AI "Signed in" আছে কিনা দেখুন; না থাকলে আবার sign in করুন।                                                                                            |
| কিছুতেই ঠিক না হলে                                                             | Windows কী + R চেপে `%APPDATA%\Ishara` লিখে Enter চাপুন। ভেতরের **task-times.csv** ফাইলটা যিনি Ishara দিয়েছেন তাঁকে পাঠান। কী ভুল হয়েছিল সেটা ওতে লেখা থাকে; কোনো ছবি, পাসওয়ার্ড বা AI-এর উত্তর থাকে না। |
| Claude Code পাওয়া যাচ্ছে না                                                    | ১ নম্বর ধাপ করুন, তারপর Ishara আবার চালু করুন।                                                                                                                                                          |
| "Sign in to Claude Code first"                                                | PowerShell খুলে `claude` লিখে সাইন ইন করুন।                                                                                                                                                           |
| Alt + Space কাজ করে না                                                        | অন্য অ্যাপ এটা নিয়ে রেখেছে। **Settings**-এ নতুন শর্টকাট দিন।                                                                                                                                            |
| "Chrome isn't connected"                                                      | ৪ নম্বর অংশ আবার করুন, Chrome খোলা রাখুন।                                                                                                                                                              |
| WhatsApp-এ রিপোর্ট যায়নি                                                       | WhatsApp একবার খুলুন, গ্রুপের নাম হুবহু মিলছে কিনা দেখুন। Ishara পোস্ট করার সময় WhatsApp-এ টাইপ করবেন না।                                                                                                   |
| নির্ধারিত কাজ চলেনি                                                            | Ishara খোলা থাকতে হবে। পিসি বন্ধ থাকলে প্রতিদিনের কাজ সেদিন পরে চালু করলেও চলে।                                                                                                                        |
