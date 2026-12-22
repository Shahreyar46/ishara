// How a practised person does common jobs. A small, fast model knows what a
// mail is, but tends to give up when no address is on the screen. Only the
// tips that fit the request are sent, each once per request.
const about = "ABOUT ISHARA (true facts; say only these about yourself): ";
const answers =
  /\b(?:reply|repl(?:ies|ying)|respond|answer (?:him|her|them|it|his|their|the (?:message|mail|e-?mail)))\b|রিপ্লাই|উত্তর (?:দা|দে|দি|লি|পা)|জবাব|(?:একটা|একটি|সুন্দর) উত্তর/iu;
// Work where a quick first idea is often wrong: understanding what someone
// means, writing for a person, comparing. Clicking needs none of this.
const thinking =
  /\b(?:write|draft|compose|summari[sz]e|explain|compare|analy[sz]e|review|translate|rewrite|plan|why|decide|recommend|understand)\b|বিশ্লেষণ|সারাংশ|সারসংক্ষেপ|তুলনা|ব্যাখ্যা|অনুবাদ|বোঝাও|বুঝে|বোঝো|পরিকল্পনা|কেন(?!\p{L}|\p{M})|(?:মেইল|মেসেজ|চিঠি|পোস্ট|বার্তা).{0,40}লিখ|গুছিয়ে|গুছিয়ে/iu;
const needsThought = (request) => {
  const text = String(request).normalize("NFC");
  return answers.test(text) || thought.test(text);
};
const tips = [
  {
    when: answers,
    tell:
      "REPLY: First find every message the other person wrote after the last reply from this person, and who wrote each. Work out what they ask and what they suggest. Then answer exactly that, point by point, the question first. General remarks about the topic are not an answer. “It” and “this” mean what the conversation is about, not the last name mentioned. " +
      "Write as the person whose account it is, in the tone they use with each other, in the language asked for. Use only facts from the conversation, the request or these notes. If the answer depends on something only the person knows, such as results, a date or a promise, don't invent or dodge it: stop before sending and ask them. Read your text once as the receiver would: does it answer their message? Only then send, if asked to. " +
      "When the conversation is about Ishara, these facts help: it is a desktop agent, the eyes and hands for a model the person chooses, so both matter: the model understands and plans, while Ishara decides how exactly and quickly things are seen, clicked and checked. It runs on {model} now; Claude can drive it through the Claude app or Claude Code, with the person's own plan.",
  },
  {
    // So it never makes things up about itself.
    when: /\b(?:ishara|yourself|about you)\b|ইশারা|তোমার সম্পর্কে|নিজের সম্পর্কে/iu,
    tell:
      about +
      "Ishara is not an AI model or LLM of its own. It is a free, open-source desktop agent for Windows, Mac and Linux: the eyes and hands for a model the person chooses. " +
      "Brain: a ChatGPT plan through OpenAI's Codex, or an OpenAI, Google Gemini, Claude or other API key, or a local model with Ollama or LM Studio. Claude Code can use Ishara as a tool over MCP. Right now it runs on {model}. " +
      "How it works: 1) it hears a request by voice (Google speech-to-text, or Whisper on the computer itself) or as text, in Bangla too; 2) it takes a screenshot and reads the names of buttons through the system's accessibility interface (UI Automation on Windows); 3) the model plans several steps at once; 4) Ishara does them with the real mouse and keyboard, or in a tab of the person's Chrome through an extension; 5) it looks again, checks the result and corrects it. " +
      "For speed, simple things such as sums, opening apps and finding files run on the computer without AI, and it remembers the way that worked in an app. It can ask before it sends, pays or deletes, and stops when the person moves the mouse. " +
      "Built with Electron, Node.js and native Windows calls, on open-source work credited in its NOTICE file. Its author is Shahreyar Shimul. It is not yet as fast as OpenAI's Skydive, whose model watches live video.",
  },
  {
    // Voice turns “Sudais's Rahman” into loose words; YouTube's search copes.
    when: /\byou ?tube\b|ইউটিউব|ইউটুব|ইউটিউবে/iu,
    tell:
      "YOUTUBE: Go straight to the search results, never through Google and never by hunting for the search box: the address https://www.youtube.com/results?search_query= followed by the words, joined with +. In Ishara's browser use browse with it; in the person's browser press primary+l, type it and press enter. " +
      "Write the words the way people search, in English letters when the name has a usual English spelling, such as surah+ar+rahman+sudais for “সুদাইসের সূরা রহমান”. Speech is often unclear: guess the most likely meaning from names of reciters, singers and titles. " +
      "To play: click the first video in the results that fits, not an ad or a Short. One click starts it; then say what is playing.",
  },
  {
    when: /\b(?:e-?mails?|g-?mail|outlook|inbox|mail)\b|মেইল|মেল|জিমেইল|ইমেইল/iu,
    tell:
      "MAIL: To write one, use mail right away as the only step, with to, subject and text. Ishara opens it filled in, in the browser where the person is signed in, and types the name. Then look at the suggestions and choose the one whose name fits with a click or Enter. Send with primary+enter, but only if the person asked to send. You don't need an address to start. " +
      "No suggestion: try other spellings and only the short name. Still none: search the mailbox for the name, open a message from them and use that address. " +
      "Never make up an address. Fill in a short fitting subject yourself. Before sending, check that To shows the right person and the text is complete.",
  },
  {
    when: /\b(?:clean|clear|delete|remove|empty|tidy|unsubscribe)\b.*\b(?:e-?mails?|g-?mail|inbox|newsletters?)\b|\b(?:e-?mails?|g-?mail|inbox)\b.*\b(?:clean|clear|delete|remove|empty|tidy)\b|(?:মেইল|মেল|ইনবক্স).*(?:ডিলিট|মুছ|মোছ|পরিষ্কার|ক্লিন|সাফ|ফাঁকা|trash)|(?:ডিলিট|মুছ|মোছ|পরিষ্কার|ক্লিন|সাফ|ফাঁকা|trash).*(?:মেইল|মেল|ইনবক্স)/iu,
    tell:
      "CLEAN MAIL: Two steps of browse do this in seconds in Gmail; never click mail by mail. 1) browse with the text “senders: in:inbox” lists everybody in the inbox, all pages, with address, number and subjects. 2) Decide, then send all deletions together in one reply, each a browse with “trash: ” and a Gmail search that contains in:inbox, such as “trash: in:inbox from:(a.com OR b.com)” or “trash: in:inbox subject:(Run failed)”. To keep only a few, turn it round in one search: “trash: in:inbox -from:(mybank.com OR work.com)”. Use the exact addresses from the list. Each says how many went and checks that nothing is left. 3) Finish with “senders: in:inbox” once more and report from that. That is three replies in all: don't check the same thing again in other ways. " +
      "Trash keeps them for 30 days. Never delete forever and never empty Trash. Follow the rules the person gave. Without other rules, newsletters, advertisements, social and automatic mails go; mail from a person, work, bills, orders, bookings, banks and security notices stay, and what you aren't sure of. Stay in the mailbox that is open and never switch accounts; say in the report which address it was. Report how many went for each kind and what is left.",
  },
  {
    when: /\bwhats ?app\b|হোয়াটস ?অ্যাপ|হোয়াটসঅ্যাপ|ওয়াটসঅ্যাপ/iu,
    tell: "WHATSAPP: Press primary+f or click the search box above the chats, type part of the name of the person or group, wait, then open the match. A name can be written in other letters than you heard, such as ক্যাফে for Cafe. If that chat is open already, go on there. To answer someone, read their last messages first. A long text goes in with one type. Check the name at the top of the chat before you type: it has to be the one that was asked for. If several fit equally or none does, send nothing and say which names you saw. Enter sends. Look once more: the message is there, once.",
  },
  {
    when: /\bslack\b|স্ল্যাক/iu,
    tell: "SLACK: Press primary+k, type the name of the person or channel, wait and press Enter on the match. For one person choose their own direct message, not a group with more names. Check the name at the top before you type. Enter sends.",
  },
  {
    when: /\b(?:files?|folders?|documents?|pdf|downloads?|photos?)\b|ফাইল|ফোল্ডার|ডকুমেন্ট|ছবিটা/iu,
    tell: "FILES: Work without File Explorer. find looks through every folder by name or kind in a second; open_file or show_file then takes its number. tidy with a place sorts that folder. Call them right away, without opening files first.",
  },
  {
    when: /\b(?:report|analytics|sales|dashboard|statistics|stats|revenue|compare)\b|রিপোর্ট|সেলস|বিক্রি|অ্যানালিটিক্স|পরিসংখ্যান|তুলনা|ফ্রিমিয়াস/iu,
    tell: "REPORT: Take the numbers from the exact text of the page, not from the picture. Use the period and comparison the page already offers, such as Month to date compared to the previous month; never type dates into it unless nothing offered fits. For several products or accounts, find their addresses in the list of links (open the menu once if they aren't there) and send one browse step for each in a single reply: every page's text comes back together. Every row of a comparison needs the same period. Choosing a period or a filter on a page only changes what is shown, so it is allowed when the person says to change nothing. When some pages show another period, such as Today, look for the period in the address of the pages that are right and browse the others with it, or choose it there, and read them again before you answer. Then answer: the conclusion first, one line for each with its numbers and change, the best and the worst, and the period.",
  },
  {
    when: /\b(?:disk|storage|space|clean ?up|full)\b|স্টোরেজ|জায়গা|জায়গা|ড্রাইভ|পরিষ্কার/iu,
    tell: "DISK: Use space right away. It lists what fills the disk with numbers. Suggest the best ones and ask which to clear, unless the person already said which.",
  },
  {
    when: /\b(?:excel|spread ?sheets?|sheets?|csv|table)\b|এক্সেল|স্প্রেডশিট|শিট/iu,
    tell: "SPREADSHEET: Click the first cell, then type all rows in one go: a tab between cells, a line break between rows. Go to a cell by typing its name, such as B7, in the name box at the top left and pressing enter. Formulas start with =. For a new sheet in the browser use browse https://sheets.new. Check the cells in the new image.",
  },
  {
    when: /\b(?:edit|trim|cut)\b.*\bvideos?\b|\bvideos?\b.*\b(?:edit\w*|trim|cut)\b|ভিডিও.*(?:এডিট|কাট|ট্রিম)/iu,
    tell: "VIDEO: Find the clip with find and keep its full path. Open the installed video editor, import with primary+i or its import button, and type the full path in the Open dialog. Trim by moving the playhead and splitting (often s), then delete the part not wanted. Save or export only if asked.",
  },
  {
    when: /\b(?:calculat\w*|add|subtract|multiply|divide|plus|minus)\b|ক্যালকুলেটর|যোগ|বিয়োগ|বিয়োগ|গুণ|ভাগ করো|হিসাব/iu,
    tell: "CALCULATOR: Open it, then in one call press escape, type the whole sum such as 125+375 and press enter. Don't click the keys.",
  },
  {
    when: /\b(?:timers?|alarms?|clock)\b|টাইমার|অ্যালার্ম|এলার্ম/iu,
    tell: "TIMER: The boxes are hours, minutes, seconds from left to right. For 7 minutes click the middle box, type 7, leave hours at 0 and save. Check that it reads 00:07:00.",
  },
  {
    when: /\b(?:premiere)\b|প্রিমিয়ার/iu,
    tell: "PREMIERE PRO: primary+i import, v select, c razor, primary+k cut at the playhead, shift+delete ripple delete, i and o mark in and out, space play, primary+m export.",
  },
  {
    when: /\b(?:da ?vinci|resolve)\b|ডাভিঞ্চি|ডা ভিঞ্চি/iu,
    tell: "DAVINCI RESOLVE: primary+i import, primary+b split at the playhead, delete closes the gap, backspace leaves it, space play. Pages: shift+4 Edit, shift+6 Color, shift+7 Fairlight, shift+8 Deliver to export.",
  },
  {
    when: /\b(?:cap ?cut|filmora)\b|ক্যাপকাট|ফিলমোরা/iu,
    tell: "CAPCUT and FILMORA: primary+i import, primary+b split at the playhead, delete removes the selected clip, space play, primary+e export.",
  },
  {
    when: /\bclip ?champ\b|ক্লিপচ্যাম্প/iu,
    tell: "CLIPCHAMP: Choose Create a new video first. Import media, add the clip to the timeline with its plus button, s splits at the playhead, delete removes, space plays. It may ask the person to sign in; only they can do that.",
  },
  {
    when: /\bphoto ?shop\b|ফটোশপ/iu,
    tell: "PHOTOSHOP: v move, t text, c crop, w quick select, primary+t resize, primary+j copy layer, primary+d deselect, primary+alt+i image size, primary+alt+shift+w export.",
  },
  {
    when: /\b(?:winword|word|powerpnt|power ?point|excel)\b|পাওয়ারপয়েন্ট|মাইক্রোসফট ওয়ার্ড/iu,
    tell: "OFFICE on Windows: alt+q searches every command by name; type it and press enter. PowerPoint: primary+m adds a slide, f5 starts the show.",
  },
  {
    when: /\b(?:vs ?code|visual studio code|cursor|antigravity|kiro|windsurf)\b|^code$|ভিএস কোড/iu,
    tell: "CODE EDITOR: primary+shift+p opens every command by name, primary+p opens a file by name, primary+shift+f searches all files.",
  },
  {
    when: /\b(?:android studio|studio64|intellij|idea64|pycharm|webstorm|phpstorm)\b/iu,
    tell: "JETBRAINS EDITOR: primary+shift+a finds any command by name; type it and press enter.",
  },
  {
    when: /\bfigma\b|ফিগমা/iu,
    tell: "FIGMA: primary+k finds any command by name. f frame, r rectangle, t text, v select, shift+1 shows everything.",
  },
  {
    when: /\bblender\b|ব্লেন্ডার/iu,
    tell: "BLENDER: Keep the pointer over the view you mean. f3 finds any command by name. g move, s scale, r rotate, each followed by a number and enter.",
  },
  {
    when: /\b(?:mspaint|paint)\b|পেইন্ট/iu,
    tell: "PAINT: primary+e sets the canvas size. Choose a tool and a color first, then drag on the white canvas.",
  },
  {
    // Every other app. Sent once, when a request goes on past its first look.
    when: /(?:)/u,
    late: true,
    tell:
      "ANY APP: You can use apps you have never seen. Look for the command in this order: a button or menu you can see, the app's own search of commands, its menus (press f10 on Windows), a right-click on the thing itself. " +
      "A small window shows little: on Windows meta+up makes it large. Try one step to learn how the app reacts, then do the rest in one call. Wrong result: primary+z and another way. Symbols such as ® or é can be typed directly, without a character list. Before you say it is done, read the result on the screen and compare it with the request, letter by letter for names and numbers. Never say an app can't be used before you tried two ways. If it needs a sign-in or a purchase, stop and tell the person.",
  },
];
// “য়” can be written with one character or two.
const same = (text) => String(text).normalize("NFC");
const ready = tips.map(({ when, tell, late }) => ({
  late,
  when: new RegExp(same(when.source), when.flags),
  tell,
}));
const thought = new RegExp(same(thinking.source), thinking.flags);
class KnowHow {
  // `task` is the entry of this request in the journal. A new one starts over.
  // `app` is the program in front, which the request may not name.
  for(request, task, app = "") {
    const first = !this.told || task !== this.task;
    if (first) this.told = new Set();
    this.task = task;
    const text = same(request);
    const fresh = ready.filter(
      (tip) =>
        !this.told.has(tip) &&
        !(first && tip.late) &&
        (tip.when.test(text) || (app && tip.when.test(same(app)))),
    );
    for (const tip of fresh) this.told.add(tip);
    return fresh
      .map((tip) =>
        tip.tell.replaceAll("{model}", this.model?.() || "that model"),
      )
      .join("\n");
  }
}
module.exports = { KnowHow, needsThought };
