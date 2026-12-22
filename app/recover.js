// Some failures mean only “look again”: the page moved before a click, a click
// did nothing, or the model sent steps that don’t make sense. No input went
// out, or its effect is known, so the model may plan again from a new picture.
//
// Everything else ends the request. Above all: the person took over, pressed
// Stop, said no, or a private window is in front.
const advice = [
  [
    /^Steps 1 to \d+ done, but the check of step \d+ failed/,
    "{error} Look at the new image, then go on from there.",
  ],
  [
    /^Paused · The target changed\./,
    "Nothing was sent: the place changed, or the person went to another window. Look at the new image and plan again. If your app is no longer in front, use open with its name and go on.",
  ],
  [
    /^Paused · That action had no visible effect\./,
    "Not sent: the same action just had no visible effect. If it was a click on a text box, the box already has focus: type the text now. If the goal is reached, say so. Otherwise try another way, such as the keyboard.",
  ],
  [
    /^Paused · This button gave no answer\./,
    "That button may or may not have been pressed. Look at the new image: if it worked, go on; if not, use the keyboard or another way.",
  ],
  [
    /^(?:Expected 1–\d+ actions|Unsupported (?:action|app|shortcut)|Invalid (?:text|position|region|scroll amount|sketch)|A drag needs two places|Press a key 1–20 times)/,
    "Nothing was sent: the steps were not valid ({error}). Send valid steps, or answer in words if you are finished.",
  ],
  [
    /^Paused · The page is open in the person's own browser in front\./,
    "Nothing was done: browse doesn't work here, because the page is open in the person's browser in front of you. Work in that window with click, type and press. To go to another address, press primary+l, type the full address and press enter. To find something on a site, go straight to its search address, such as https://www.youtube.com/results?search_query=surah+ar+rahman+sudais.",
  ],
  [
    /^Paused · Ishara’s own browser is turned off\./,
    "Nothing was done: browse is turned off here. Use the person's browser in front: open it with open, then press primary+l, type the full address and press enter.",
  ],
  [
    /^Paused · This belongs in the app /,
    "Nothing was done. {error} on this computer, not on a website. Use open with that name, then work in its window.",
  ],
  [
    /^Paused · (?:Chrome didn’t answer|The tab was closed|Couldn’t see the page)/,
    "The browser didn't answer in time. The last step may or may not have happened. Use browse with the address to open the page again, then check before you repeat anything that sends or deletes.",
  ],
  [
    /^Paused · That spot is hidden from your AI\./,
    "Nothing was sent: that place is hidden. Only use what you can see, or open the app you need.",
  ],
];
const limit = 4;
// Someone may use their mouse often during a long task. That isn't a failure.
const handsLimit = 15;
class Recovery {
  constructor() {
    this.count = 0;
    this.hands = 0;
  }
  // Steps that worked. A long task may look again many times; only the same
  // trouble over and over ends it.
  worked(result) {
    if (/^(?:The screen changed|Done)/.test(result || "")) this.count = 0;
  }
  // What to tell the model, or null when the request has to end.
  advice(error) {
    const message = error?.message || "";
    if (error?.again && ++this.hands <= handsLimit)
      return `The person used their mouse or keyboard, so Ishara waited. Steps finished before that: ${error.done || 0}. The next one may be partly done, and the rest did not run. Look at the new image and continue their request.`;
    const found = advice.find(([pattern]) => pattern.test(message));
    this.all = (this.all || 0) + !!found;
    if (!found || ++this.count > limit || this.all > handsLimit) return null;
    return found[1].replace("{error}", message.replace(/^Paused · /, ""));
  }
}
module.exports = { Recovery };
