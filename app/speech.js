// The renderer sends 20 ms mono PCM16 blocks at the provider’s native rate.
function wave(data, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF");
  h.writeUInt32LE(data.length + 36, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return "data:audio/wav;base64," + Buffer.concat([h, data]).toString("base64");
}
function level(data) {
  let power = 0;
  for (let i = 0; i < data.length; i += 2) power += data.readInt16LE(i) ** 2;
  return Math.sqrt(power / (data.length / 2 || 1));
}
const isLoud = (data) => level(data) > 380;
// Said while Ishara works, these end the work. They're never a new request.
const stopWords =
  /^(?:(?:hey )?ishara,? )?(?:please )?(?:stop|stop it|stop now|cancel|cancel that|wait|enough|থামো|থামুন|থাম|থামাও|বন্ধ করো|বন্ধ কর|রাখো|হয়েছে থামো|बस|रुको)[.!।]*$/iu;
const saysStop = (text) => stopWords.test(text.trim());
function noTranscript(client) {
  // Clear any provisional words so they don't look like an accepted command.
  client.partial?.("");
  if (client.missed) return client.missed();
  const message = "Whisper didn’t recognize a command. Try again or type it.";
  client.done(client.tr?.(message) ?? message);
}
class Speech {
  constructor(start, submit, prepare, rate = 24000) {
    this.rate = rate;
    // People stop for half a second in the middle of a sentence. Blocks are
    // 20 ms, so this waits 0.9 s before it decides that they are finished.
    this.pauseBlocks = 45;
    // How loud the room is when nobody speaks. Quiet microphones need a lower
    // limit, noisy rooms the usual one.
    this.floor = 130;
    this.prepare = prepare;
    this.start = start;
    this.submit = submit;
    this.reset();
  }
  useLocalTranscription(recognize, onPartial) {
    this.pauseBlocks = 40;
    this.recognize = recognize;
    this.onPartial = onPartial;
  }
  discardTranscript() {
    this.pending?.controller.abort();
    this.pending = null;
  }
  discardPartial() {
    this.partialRequest?.controller.abort();
    this.partialRequest = null;
  }
  startPartial() {
    if (!this.onPartial || this.parts.length < 12 || this.parts.length > 150)
      return;
    const controller = new AbortController();
    const request = { controller };
    this.partialRequest = request;
    this.recognize(
      wave(Buffer.concat(this.parts), this.rate),
      controller.signal,
    )
      .then((text) => {
        if (this.partialRequest === request && text && text.trim())
          this.onPartial(text.trim());
      })
      .catch(() => {})
      .finally(() => {
        if (this.partialRequest === request) this.partialRequest = null;
      });
  }
  async transcript(audio, signal, pending) {
    if (pending) {
      const text = await pending.result;
      signal.throwIfAborted();
      if (pending.timeout) throw pending.timeout;
      if (text) return text;
    }
    return this.recognize(audio, signal);
  }
  reset() {
    this.discardTranscript();
    this.discardPartial();
    this.partialBlocks = 0;
    this.attempts = 0;
    this.parts = [];
    this.loud = 0;
    this.quiet = 0;
    this.active = false;
    this.peak = 0;
    this.recent = [];
  }
  // A fan or a car that started meanwhile is louder than the limit, but steady
  // and far below the voice. Without this the sentence would never end.
  steady(volume) {
    this.peak = Math.max(this.peak, volume);
    this.recent.push(volume);
    if (this.recent.length > 40) this.recent.shift();
    if (this.recent.length < 40) return false;
    const top = Math.max(...this.recent);
    return top < this.peak * 0.3 && top < Math.min(...this.recent) * 2.2;
  }
  // The person let go of the talk key: what they said so far is all of it.
  finish() {
    if (!this.active) {
      this.reset();
      return false;
    }
    const pending = this.pending;
    this.pending = null;
    const audio = wave(Buffer.concat(this.parts), this.rate);
    this.reset();
    this.prepare?.();
    this.submit(audio, pending);
    return true;
  }
  // While Ishara talks it must not hear itself. Muted blocks are dropped, and
  // so are the 300 ms after, while the room still echoes.
  mute(on) {
    this.look?.abort();
    this.look = null;
    this.heard = [];
    this.sinceLook = 0;
    if (on) {
      this.muted = true;
      this.tail = 0;
      // Forget half-heard speech; a request already submitted owns its own
      // transcription and is not touched.
      this.reset();
    } else if (this.muted) {
      this.muted = false;
      this.tail = 15;
    }
  }
  // While muted, the last 2.2 s are kept and looked through once a second for
  // “stop”, “wait” or the name (see voice-turns.js). The words only quiet
  // Ishara or stop its work. They never start a request or approve anything.
  listen(bytes) {
    if (!this.cutIn || !this.recognize) return;
    const data = Buffer.from(bytes);
    if (data.length !== this.rate / 25) return;
    this.heard.push(data);
    if (this.heard.length > 110) this.heard.shift();
    if (++this.sinceLook < 50 || this.look) return;
    this.sinceLook = 0;
    // With headphones the room is silent, so nothing is sent for reading.
    if (this.heard.filter((d) => level(d) > 300).length < 8) return;
    const controller = new AbortController();
    this.look = controller;
    this.recognize(
      wave(Buffer.concat(this.heard), this.rate),
      controller.signal,
    )
      .then((text) => {
        if (this.muted && !controller.signal.aborted && text)
          this.cutIn(String(text));
      })
      .catch(() => {})
      .finally(() => {
        if (this.look === controller) this.look = null;
      });
  }
  push(bytes) {
    if (this.muted) return this.listen(bytes);
    if (this.tail > 0) {
      this.tail--;
      return;
    }
    const data = Buffer.from(bytes);
    if (data.length !== this.rate / 25) return;
    const volume = level(data);
    let loud = volume > Math.min(380, Math.max(170, this.floor * 3));
    if (this.active && this.steady(volume)) loud = false;
    if (!this.active && !loud) this.floor += (volume - this.floor) * 0.05;
    this.parts.push(data);
    if (!this.active) {
      if (this.parts.length > 14) this.parts.shift();
      this.loud = loud ? this.loud + 1 : 0;
      if (this.loud >= 4) {
        const prefix = this.parts;
        this.start();
        this.parts = prefix;
        this.active = true;
        this.partialBlocks = 0;
      }
    } else {
      if (loud && this.pending) this.discardTranscript();
      if (!loud) this.discardPartial();
      if (loud && !this.partialRequest) {
        this.partialBlocks++;
        if (this.partialBlocks >= 15) {
          this.partialBlocks = 0;
          this.startPartial();
        }
      }
      this.quiet = loud ? 0 : this.quiet + 1;
      // Hide the bar while waiting for the end of speech. The screenshot itself
      // is still acquired at submission so a resumed sentence gets a fresh view.
      if (this.quiet === this.pauseBlocks - 7) this.prepare?.();
      // 200 ms of quiet is enough to start: if the person goes on, the
      // early words are thrown away. This saves about half a second.
      if (this.quiet === Math.min(10, this.pauseBlocks - 7)) {
        // Only Whisper can start early. Keep every action, screenshot and
        // remote request behind the normal end-of-speech boundary.
        // Limit repeat work on the local server during longer dictation.
        if (this.recognize && this.parts.length <= 150 && this.attempts < 2) {
          this.attempts++;
          const controller = new AbortController();
          const clip = wave(Buffer.concat(this.parts), this.rate);
          // A timed-out clip already used the full Whisper budget. Report it
          // only if this pause ends the sentence. Other failures can retry.
          const pending = { controller };
          pending.result = this.recognize(clip, controller.signal)
            .then((text) => {
              // “Open Calculator” is complete. Don't wait out the pause.
              if (this.pending === pending && this.complete?.(text))
                this.quiet = Math.max(this.quiet, this.pauseBlocks - 1);
              return text;
            })
            .catch((error) => {
              if (error?.cause?.name === "TimeoutError")
                pending.timeout = error;
            });
          this.pending = pending;
        }
      }
      if (this.quiet >= this.pauseBlocks || this.parts.length >= 1500) {
        // The submitted turn now owns cancellation of the local request.
        const pending = this.pending;
        this.pending = null;
        const audio = wave(Buffer.concat(this.parts), this.rate);
        this.reset();
        this.submit(audio, pending);
      }
    }
  }
}
module.exports = { Speech, wave, isLoud, level, saysStop, noTranscript };
