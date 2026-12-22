# Mac-এ Ishara install করুন

[English](install-mac.md)

সময় লাগে প্রায় ১০ মিনিট। লাগবে Apple chip-এর Mac (M1 বা নতুন) আর internet। Intel Mac-এর জন্য download নেই।

**Mac-এ Ishara এখনো পরীক্ষামূলক।** Install, app খোলা আর সাধারণ command macOS 15 ও 26-এ পরীক্ষা করা। Click আর লেখার permission শুধু মানুষ নিজে দিতে পারে, তাই এগুলো আগে এমন কিছুতে দেখুন যেটা ভুল হলে ক্ষতি নেই। কী হলো [আমাদের জানান](https://github.com/Shahreyar46/ishara/issues)।

## ১. Install

1. **Command + Space** চাপুন, **Terminal** লিখে Return চাপুন।
2. এই লাইনটা paste করে Return চাপুন:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
   ```

3. Ishara নামবে, file ঠিক আছে কিনা মিলিয়ে **Applications**-এ বসবে।
4. Applications থেকে **Ishara** খুলুন।

**Terminal ছাড়া:** [Releases](https://github.com/Shahreyar46/ishara/releases/latest) থেকে **Ishara-…-mac-arm64.dmg** নামিয়ে খুলুন, তারপর Ishara-কে টেনে Applications-এ রাখুন। App এখনো Apple-এর কাছে signed নয়, তাই Mac প্রথমবার আটকাবে। একবার খুলুন, তারপর **System Settings → Privacy & Security**-তে গিয়ে **Open Anyway** চাপুন।

## ২. প্রথমবার চালু

কয়েকটা ছোট ধাপ। যেকোনোটা বাদ দিতে পারেন।

1. **Voice:** কথা বলে চালাতে microphone চালু করুন, না হলে শুধু লিখে চালান।
2. **AI বাছাই:** **ChatGPT** নিলে Ishara নিজেই OpenAI-এর ছোট একটা helper নামাবে, তারপর sign in করতে browser খুলবে। অন্যগুলোর তুলনা [guide](guide.bn.md)-এ আছে।
3. **Permission:** পরের অংশ দেখুন।
4. **Shortcut:** **Control + Space**। macOS keyboard বদলাতে ওটা ব্যবহার করলে **Option + Space**। কোনটা পেলেন, setup দেখিয়ে দেবে।

## ৩. Permission দিন

এগুলো ছাড়া Ishara খুলবে আর উত্তর দেবে, কিন্তু screen-এ কাজ করতে পারবে না।

| Ishara-তে নাম       | System Settings → Privacy & Security-তে নাম | কী কাজে লাগে                       |
| ------------------- | ------------------------------------------- | ---------------------------------- |
| **Click and type**  | **Accessibility**                           | আপনার হয়ে mouse আর keyboard চালাতে |
| **See your screen** | **Screen Recording**                        | ঠিক button খুঁজে পেতে                |
| **Hear you**        | **Microphone**                              | শুধু কথা বলে চালাতে                  |

1. Ishara-তে **Turn on access** চাপুন। System Settings-এর ঠিক পাতাটা খুলবে।
2. **Ishara**-র পাশের switch চালু করুন। List-এ না থাকলে screen-এর নিচের ছোট Ishara panel থেকে টেনে list-এ ছাড়ুন।
3. macOS Ishara বন্ধ করে আবার খুলতে বললে তাই করুন।

## ৪. কাজ করছে কিনা দেখুন

1. Shortcut চেপে লিখুন `label Hello`। Screen-এ একটা লেখা আসবে।
2. TextEdit-এ ফাঁকা পাতা খুলুন। Shortcut চেপে লিখুন `type hello`। TextEdit-এ hello লেখা হবে।

দুইটাই হলে [ব্যবহারের নিয়ম](guide.bn.md) দেখুন। যেকোনো সময় থামাতে **Esc** বা **Stop** চাপুন, বা mouse নাড়ান।

## Update বা মুছে ফেলা

- **Update:** Ishara বন্ধ করে ১ নম্বর অংশের লাইনটা আবার চালান। Setting থেকে যাবে। App-এ এখনো Apple-এর certificate নেই, তাই macOS নতুন version-এ আবার permission চাইতে পারে।
- **মুছে ফেলা:** Ishara বন্ধ করে Applications থেকে Trash-এ ফেলুন। Setting থাকে `~/Library/Application Support/Ishara` folder-এ; সেটাও মুছতে চাইলে folder-টা delete করুন।

## সমস্যা হলে

| যা দেখছেন                                            | যা করবেন                                                                                                                          |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| "Ishara can't be opened", বা Apple যাচাই করতে পারেনি | **System Settings → Privacy & Security → Open Anyway**                                                                            |
| Shortcut চাপলে কিছু হয় না                             | **Option + Space** চেপে দেখুন। **Settings → Shortcut**-এ অন্যটা দেওয়া যায়                                                           |
| উত্তর দেয়, কিন্তু click বা লেখা হয় না                   | **Accessibility** আর **Screen Recording** চালু কিনা দেখুন। চালু থাকলেও না হলে দুই list থেকে Ishara সরিয়ে আবার যোগ করে Ishara আবার খুলুন |
| "Quit Ishara first, then run this again"             | Ishara পুরো বন্ধ করে লাইনটা আবার চালান                                                                                              |
| "There is no download for Darwin x86_64"             | এটা Intel Mac। [Code থেকে চালাতে](guide.bn.md#install) পারেন                                                                      |
