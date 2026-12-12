/** Read-aloud helpers shared by the site chat and Rifaq.ai (browser speech synthesis). */

/**
 * The most natural installed voice for a language: premium/enhanced/neural/Google voices first,
 * then well-known good system voices, then the exact region (en-IN on an Indian browser, en-GB in
 * the UK…), then on-device voices.
 */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined {
  const region = (typeof navigator !== "undefined" ? navigator.language : "").toLowerCase();
  const want = lang.toLowerCase().slice(0, 2);
  const score = (v: SpeechSynthesisVoice) => {
    const name = v.name.toLowerCase();
    let n = 0;
    if (/premium|enhanced|natural|neural|wavenet|studio|siri/.test(name)) n += 8;
    if (/google|microsoft .* online/.test(name)) n += 4;
    // The clearer stock voices on Apple, Windows and Android.
    if (/samantha|daniel|karen|moira|tessa|ava|allison|serena|aria|jenny|zira|lekha|veena/.test(name)) n += 3;
    if (v.lang.toLowerCase().replace("_", "-") === region) n += 2;
    if (v.localService) n += 1;
    // Novelty and whisper voices on macOS and iOS sound like a toy.
    if (/bad news|bells|boing|bubbles|cellos|wobble|zarvox|whisper|trinoids|organ|jester|superstar|albert|bahh|grandma|grandpa|junior|ralph|fred|kathy|eddy|flo\b|reed|rocko|sandy|shelley/.test(name)) n -= 20;
    return n;
  };
  return voices
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(want))
    .sort((a, b) => score(b) - score(a))[0];
}

let pending: ReturnType<typeof setTimeout> | undefined;

/**
 * Stops whatever is being read, then calls `say` once the voices are loaded and the engine has had
 * a moment to settle. Speaking straight after cancel() (or right after the microphone lets go of
 * the audio output) makes Chrome and Safari swallow the first word or two of the reply.
 */
export function speakFresh(say: (voices: SpeechSynthesisVoice[]) => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  clearTimeout(pending);
  speechSynthesis.cancel();
  const go = () => {
    clearTimeout(pending);
    pending = setTimeout(() => {
      speechSynthesis.resume(); // Chrome can be left paused after a cancel
      say(speechSynthesis.getVoices());
    }, 280);
  };
  if (speechSynthesis.getVoices().length) return go();
  // Voices load asynchronously the first time; don't wait for ever if the event never comes.
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    go();
  };
  speechSynthesis.addEventListener("voiceschanged", once, { once: true });
  setTimeout(once, 1200);
}

/** Stops reading and drops a reply that was about to start. */
export function stopSpeaking() {
  clearTimeout(pending);
  if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
}
