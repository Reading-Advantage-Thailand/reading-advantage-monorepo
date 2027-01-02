import { protos, v1beta1 } from "@google-cloud/text-to-speech";

export interface SynthesizeSpeechInput {
  ssml: string;
  voice: string;
  languageCode?: string;
}

export interface SpeechTimepoint {
  markName: string;
  timeSeconds: number;
}

export interface SynthesizeSpeechResult {
  audioContent: Uint8Array;
  timepoints: SpeechTimepoint[];
}

/**
 * Synthesizes speech with Application Default Credentials.
 * @param input The SSML text, voice name, and optional language code.
 * @returns The MP3 audio bytes and SSML mark timepoints.
 */
export async function synthesizeSpeech(
  input: SynthesizeSpeechInput,
): Promise<SynthesizeSpeechResult> {
  const client = new v1beta1.TextToSpeechClient();
  const [response] = await client.synthesizeSpeech({
    input: { ssml: input.ssml },
    voice: {
      languageCode: input.languageCode ?? "en-US",
      name: input.voice,
    },
    audioConfig: { audioEncoding: "MP3" },
    enableTimePointing: [
      protos.google.cloud.texttospeech.v1beta1.SynthesizeSpeechRequest
        .TimepointType.SSML_MARK,
    ],
  });
  const content = response.audioContent;
  const audioContent =
    typeof content === "string"
      ? Buffer.from(content, "base64")
      : content instanceof Uint8Array
        ? content
        : new Uint8Array();
  return {
    audioContent,
    timepoints: (response.timepoints ?? []).map((timepoint) => ({
      markName: timepoint.markName ?? "",
      timeSeconds: timepoint.timeSeconds ?? 0,
    })),
  };
}
