// Says a short Bangla answer with the person's own Google key, only when they
// chose that in Settings. This computer has no Bangla voice, so the answer would
// stay silent. Only the answer text goes: never the screen, never English, and
// one try per answer.
const model = "gemini-3.8-flash-tts";
const url = "https://generativelanguage.googleapis.com/v1beta/interactions";
// A man's voice, as Ishara always speaks with one.
const voice = "Charon";
const timeout = 10000;
const limit = 600;
const bangla = /[\u0985-\u09B9]/;
const latin = /[A-Za-z]/;

const askable = (text) =>
  typeof text === "string" &&
  text.length > 0 &&
  text.length <= limit &&
  bangla.test(text) &&
  !latin.test(text);
// The answer comes as a WAV file. Raw 24 kHz sound gets a header.
function wrap(pcm) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(24000, 24);
  head.writeUInt32LE(48000, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}
function soundIn(data) {
  const parts = [
    ...(data?.steps || []).flatMap((step) => step?.content || []),
    ...(data?.candidates?.[0]?.content?.parts || []).map(
      (part) => part?.inlineData,
    ),
  ];
  const found = parts.find(
    (part) => typeof part?.data === "string" && part.data.length > 0,
  );
  return found?.data;
}
async function bengaliVoice(text, { enabled, key, request = fetch, signal }) {
  if (enabled !== true || !key || !askable(text)) return "";
  try {
    const res = await request(url, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        model,
        input: [{ type: "user_input", content: [{ type: "text", text }] }],
        response_format: {
          type: "audio",
          mime_type: "audio/wav",
          sample_rate: 24000,
        },
        generation_config: { speech_config: [{ voice }] },
        stream: false,
      }),
      signal: AbortSignal.any([
        AbortSignal.timeout(timeout),
        ...(signal ? [signal] : []),
      ]),
    });
    if (!res.ok) {
      res.body?.cancel?.().catch(() => {});
      return "";
    }
    const data = soundIn(await res.json());
    if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return "";
    const bytes = Buffer.from(data, "base64");
    return (
      bytes.subarray(0, 4).toString() === "RIFF" ? bytes : wrap(bytes)
    ).toString("base64");
  } catch {
    return "";
  }
}
module.exports = { bengaliVoice, askable, model, voice };
