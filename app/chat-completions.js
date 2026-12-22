const {
  usesPixels,
  pixelInstructions,
  pixelTool,
  imageSize,
  sizeNote,
  toGrid,
  hintToPixels,
} = require("./space");
const { setTimeout: wait } = require("node:timers/promises");
const { Recovery } = require("./recover");
const { conversation } = require("./conversation");
const { Speech, noTranscript, saysStop } = require("./speech");
const { readMessage, IncompleteResponseError } = require("./chat-stream");
const { instructions } = require("./realtime");
const { tool, validate, LocalCommands, heardStep } = require("./commands");

// This check only adds a hint to the displayed answer. Some gateways leave
// a closing tool tag and an extra brace after the JSON. Never dispatch it.
function desktopAsText(content) {
  const text = content.trim();
  if (!text.startsWith("{") && !text.startsWith("<tool_call>")) return false;
  try {
    const plan = JSON.parse(
      text.replace(/^<tool_call>/, "").replace(/}}?\s*<\/tool_call>$/, "}"),
    );
    if (Object.keys(plan).length !== 1) return false;
    validate(plan.steps);
    return true;
  } catch {
    return false;
  }
}

// A rejected request can quote the Authorization header, for example when the
// key contains a line break. Match only known causes. Never show the raw error.
function requestFailure(error) {
  if (error?.name === "TimeoutError") return "{provider} timed out. Try again.";
  if (error instanceof IncompleteResponseError)
    return "The response from {provider} ended early. Check your connection.";
  switch (error?.cause?.code) {
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "Could not resolve {provider}. Check your network and DNS.";
    case "ECONNREFUSED":
      return "The {provider} connection was refused. Check your network or proxy settings.";
    case "ENETUNREACH":
    case "EHOSTUNREACH":
    case "ENETDOWN":
    case "ETIMEDOUT":
    case "UND_ERR_CONNECT_TIMEOUT":
      return "Could not reach {provider}. Check your network or proxy settings.";
    case "CERT_NOT_YET_VALID":
    case "CERT_HAS_EXPIRED":
    case "CERT_REVOKED":
    case "CERT_UNTRUSTED":
    case "CERT_REJECTED":
    case "CERT_SIGNATURE_FAILURE":
    case "DEPTH_ZERO_SELF_SIGNED_CERT":
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "UNABLE_TO_GET_ISSUER_CERT":
    case "UNABLE_TO_GET_ISSUER_CERT_LOCALLY":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "ERR_TLS_CERT_ALTNAME_INVALID":
      return "Could not verify the {provider} server certificate. Check your device clock or contact your network administrator.";
    default:
      return "{provider} request failed. Check your network and API key.";
  }
}

class ChatCompletions {
  static closeUps = true;
  constructor(key, callbacks, request = fetch) {
    Object.assign(this, callbacks);
    this.shortcuts ??= new LocalCommands();
    this.key = key;
    this.request = request;
    this.history = [];
    this.rate = this.constructor.rate;
    this.speech = new Speech(
      () => {
        // A cough or a word to someone else must not end the work. Find out
        // what was said first.
        if (this.speech.recognize && this.working) return;
        this.interrupt();
        this.status("Listening…");
      },
      (audio, pending) =>
        this.speech.recognize && this.working
          ? this.overhear(audio, pending).catch(() => {})
          : this.ask(null, audio, pending),
      this.prepare,
      this.rate,
    );
  }
  mute(on) {
    if (this.speech && this.cutIn && this.speech.recognize)
      this.speech.cutIn ??= (text) => this.cutIn(text);
    this.speech?.mute(on);
  }
  audio(data) {
    if (this.closed) return;
    this.speech.push(data);
  }
  // Something said while Ishara works: “stop”, a correction, or just noise.
  async overhear(audio, pending) {
    const turn = this.turn;
    const controller = pending?.controller ?? new AbortController();
    const text = await this.speech.transcript(
      audio,
      controller.signal,
      pending,
    );
    if (this.closed || turn !== this.turn) return;
    if (!text || this.addressed?.(text) === false) return;
    if (saysStop(text)) {
      this.interrupt();
      return this.stopped?.();
    }
    if (this.working && text.split(/\s+/).length < 2) return;
    this.interrupt();
    return this.ask(null, audio, {
      controller: new AbortController(),
      result: Promise.resolve(text),
    });
  }
  async ask(text, audio, pending) {
    if (this.closed) return;
    this.turn?.abort();
    this.recall();
    const { label } = this.constructor;
    const endpoint = this.constructor.endpoint ?? this.endpoint;
    const turn = pending?.controller ?? new AbortController();
    this.turn = turn;
    try {
      if (audio && this.speech.recognize) {
        this.arm();
        this.status("Transcribing locally…");
        text = await this.speech.transcript(audio, turn.signal, pending);
        if (turn.signal.aborted) return;
        if (!text) return noTranscript(this);
        if (this.addressed?.(text) === false) return this.ignored();
        this.partial?.(text);
        const workflow = this.workflow?.(text);
        if (workflow) {
          const result = await workflow;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        const step = this.shortcuts.match(text, this.language);
        const numbered = this.numbers?.(text);
        if (numbered) {
          const result = await numbered;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        if (step) {
          const result = await this.act(heardStep(step), true);
          if (turn.signal.aborted) return;
          this.shortcuts.completed(step);
          this.done(result || "Done · " + text, result ? null : step);
          return;
        }
        if (this.point && (await this.point(text))) {
          if (!turn.signal.aborted) this.done("Marked");
          return;
        }
        if (turn.signal.aborted) return;
        audio = null;
      }
      this.working = turn;
      const dialogue =
        !audio && conversation(text, this.history, this.preferences);
      const messages = dialogue || [
        {
          role: "system",
          content:
            (this.pixels ? pixelInstructions(instructions) : instructions) +
            "\n" +
            this.preferences,
        },
        ...this.history,
      ];
      const prompt = audio
        ? {
            type: "input_audio",
            input_audio: { format: "wav", data: audio.split(",")[1] },
          }
        : { type: "text", text };
      const seen = new Set();
      const recovery = new Recovery();
      if (text && !dialogue)
        this.unfinished = { text, did: [], at: Date.now() };
      for (let i = 0; i < 20; i++) {
        this.arm();
        if (!dialogue) {
          this.status("Looking…");
          const url = await this.frame();
          if (turn.signal.aborted) return;
          const size = this.pixels ? imageSize(url) : null;
          this.size = size;
          const hint = hintToPixels(
            this.observe && (await this.observe(url)),
            size,
          );
          if (turn.signal.aborted) return;
          const content = [
            i
              ? { type: "text", text: "Updated screen after your actions." }
              : prompt,
            ...(hint ? [{ type: "text", text: hint }] : []),
            ...(size ? [{ type: "text", text: sizeNote(size) }] : []),
            { type: "image_url", image_url: { url } },
          ];
          const closer = i ? await this.closer?.(size) : null;
          if (turn.signal.aborted) return;
          if (closer)
            content.push(
              { type: "text", text: closer.note },
              { type: "image_url", image_url: { url: closer.url } },
            );
          messages.push({ role: "user", content });
        }
        this.status("Thinking…");
        const requestSignal = AbortSignal.any([
          turn.signal,
          AbortSignal.timeout(90000),
        ]);
        const res = await this.patient(endpoint, {
          method: "POST",
          redirect: "error",
          signal: requestSignal,
          headers: {
            ...(this.key ? { Authorization: "Bearer " + this.key } : {}),
            "Content-Type": "application/json",
            ...this.constructor.headers,
          },
          body: JSON.stringify(this.payload(messages, dialogue)),
        }).catch((e) => {
          throw Error(this.failure(e));
        });
        if (!res.ok)
          throw Error(
            {
              401: "Check your " + label + " API key.",
              402: label + " needs more credits.",
              429: label + " rate limit reached. Try again shortly.",
            }[res.status] ||
              label + " returned " + res.status + ". Check model availability.",
          );
        const message = await this.read(
          res,
          requestSignal,
          (partial) => {
            if (!turn.signal.aborted) this.status(partial);
          },
          label,
        );
        if (turn.signal.aborted) return;
        if (!message) throw Error("No response from " + label + ".");
        if (!message.tool_calls?.length) {
          if (typeof message.content !== "string" || !message.content.trim())
            throw Error("No answer from this model.");
          this.history = [
            ...this.history,
            { role: "user", content: text || "Previous spoken request" },
            { role: "assistant", content: message.content },
          ].slice(-8);
          this.unfinished = null;
          let answer = message.content;
          if (!dialogue && desktopAsText(answer)) {
            const hint =
              "These steps came back as text and didn’t run. Choose a model that supports native tool calls.";
            answer += "\n\n" + (this.tr?.(hint) ?? hint);
          }
          this.done(answer);
          return;
        }
        if (
          dialogue ||
          message.tool_calls.some(
            (call) => !call?.id || call.function?.name !== tool.name,
          )
        )
          throw Error("Unsupported tool request.");
        const calls = message.tool_calls;
        const steps = [];
        for (const call of calls) {
          if (typeof call.id !== "string" || seen.has(call.id))
            throw Error("Paused · Duplicate tool request.");
          seen.add(call.id);
          let parsed;
          try {
            parsed = JSON.parse(call.function.arguments);
          } catch {
            throw Error("Invalid tool arguments from " + label + ".");
          }
          if (Array.isArray(parsed?.steps)) steps.push(...parsed.steps);
        }
        // One batch: the size limit and every check apply to all of it.
        let result;
        try {
          result = await this.act(validate(toGrid(steps, this.size)));
          recovery.worked(result);
          this.unfinished?.did.push(...steps.map((s) => s.action));
        } catch (error) {
          if (turn.signal.aborted) return;
          result = recovery.advice(error);
          if (!result) throw error;
        }
        if (turn.signal.aborted) return;
        // A guide explains once. Asking again would repeat the same advice,
        // because the person hasn't done anything yet.
        if (this.guide && (message.content?.trim() || i > 0))
          return this.done(
            message.content?.trim() ||
              (this.tr?.("Marked on your screen.") ?? "Marked on your screen."),
          );
        messages.at(-1).content.splice(1);
        messages.push(
          message,
          ...calls.map((call) => ({
            role: "tool",
            tool_call_id: call.id,
            content:
              result ||
              (this.guide
                ? "Marked. Now explain the steps in words, without the tool."
                : "Executed"),
          })),
        );
      }
      throw Error("Paused after 20 steps.");
    } catch (e) {
      if (turn.signal.aborted) return;
      this.fail(
        e?.name === "TimeoutError" || e instanceof IncompleteResponseError
          ? this.failure(e)
          : e.message,
      );
    } finally {
      if (this.working === turn) this.working = null;
    }
  }
  // A busy service often answers a moment later. Nothing has happened on the
  // desktop yet, so asking again is safe. Limits and other refusals stay final.
  async patient(url, init) {
    for (let attempt = 0; ; attempt++) {
      const res = await this.request(url, init);
      if (![500, 502, 503, 529].includes(res.status) || attempt === 2)
        return res;
      res.body?.cancel?.().catch(() => {});
      await wait((this.patience ?? 1200) * (attempt + 1), undefined, {
        signal: init.signal,
      });
    }
  }
  // A new request can arrive in the middle of another: “no, the blue one”.
  // Tell the model what it was doing, so a correction makes sense.
  recall() {
    const last = this.unfinished;
    this.unfinished = null;
    if (!last || Date.now() - last.at > 180000) return;
    this.history = [
      ...this.history,
      { role: "user", content: last.text },
      {
        role: "assistant",
        content:
          "(Interrupted before finishing. Steps already done: " +
          (last.did.join(", ") || "none") +
          ". The next message may correct or replace this request.)",
      },
    ].slice(-8);
  }
  get pixels() {
    return usesPixels(this.model);
  }
  // Services with another request format replace these two.
  payload(messages, dialogue) {
    const { name, description, parameters } = this.pixels ? pixelTool : tool;
    return {
      model: this.model,
      ...(this.constructor.stream ? { stream: true } : {}),
      messages,
      tools: dialogue
        ? undefined
        : [{ type: "function", function: { name, description, parameters } }],
      ...this.options?.(),
    };
  }
  read(...args) {
    return readMessage(...args);
  }
  failure(error) {
    const text = requestFailure(error);
    const values = { provider: this.constructor.label };
    return (
      this.tr?.(text, values) ?? text.replace("{provider}", values.provider)
    );
  }
  interrupt() {
    this.turn?.abort();
    this.working = null;
    this.speech.reset();
    this.cancel();
  }
  close() {
    this.closed = true;
    this.turn?.abort();
    this.speech.reset();
    this.history = [];
  }
  fail(message) {
    if (this.closed) return;
    this.close();
    this.error(message);
  }
}
module.exports = ChatCompletions;
