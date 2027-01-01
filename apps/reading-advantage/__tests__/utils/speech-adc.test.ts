/** @jest-environment node */
var mockSynthesizeSpeech: jest.Mock;
var mockClientCtor: jest.Mock;

jest.mock("@google-cloud/text-to-speech", () => {
  mockSynthesizeSpeech = jest.fn();
  mockClientCtor = jest.fn(() => ({
    synthesizeSpeech: mockSynthesizeSpeech,
  }));
  return {
    v1beta1: { TextToSpeechClient: mockClientCtor },
    protos: {
      google: {
        cloud: {
          texttospeech: {
            v1beta1: {
              SynthesizeSpeechRequest: {
                TimepointType: { SSML_MARK: 1 },
              },
            },
          },
        },
      },
    },
  };
});

import { synthesizeSpeech } from "@/utils/speech";

describe("Reading speech adapter uses Application Default Credentials", () => {
  beforeEach(() => {
    mockSynthesizeSpeech.mockReset();
    mockClientCtor.mockClear();
  });

  it("synthesizes with the ADC client and SSML timepoints", async () => {
    const audioBytes = new Uint8Array([1, 2, 3]);
    mockSynthesizeSpeech.mockResolvedValue([
      {
        audioContent: audioBytes,
        timepoints: [{ markName: "sentence1", timeSeconds: 0.5 }],
      },
    ]);
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("fetch must not be called"));

    const result = await synthesizeSpeech({
      ssml: "<speak><mark name='sentence1'/>Hello.</speak>",
      voice: "en-US-Neural2-A",
    });

    expect(mockClientCtor).toHaveBeenCalledTimes(1);
    const options = (mockClientCtor.mock.calls[0][0] ?? {}) as Record<
      string,
      unknown
    >;
    expect(options).not.toHaveProperty("key");
    expect(options).not.toHaveProperty("keyFilename");
    expect(options).not.toHaveProperty("credentials");
    expect(mockSynthesizeSpeech).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { ssml: "<speak><mark name='sentence1'/>Hello.</speak>" },
        voice: expect.objectContaining({
          name: "en-US-Neural2-A",
          languageCode: "en-US",
        }),
        audioConfig: expect.objectContaining({ audioEncoding: "MP3" }),
        enableTimePointing: [1],
      }),
    );
    expect(result.audioContent).toEqual(audioBytes);
    expect(result.timepoints).toEqual([
      { markName: "sentence1", timeSeconds: 0.5 },
    ]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
