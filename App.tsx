import React, { useState, useRef, useCallback } from 'react';
import { generateStoryFromImage, generateSpeechFromText } from './services/geminiService';
import { UploadIcon, SparklesIcon, SpeakerIcon, LoadingSpinnerIcon } from './components/Icons';

// Helper to extract base64 data and mime type from data URL
const parseDataUrl = (dataUrl: string) => {
  const match = dataUrl.match(/^data:(.+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid data URL');
  }
  return { mimeType: match[1], base64Data: match[2] };
};


const App: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [story, setStory] = useState<string>('');
  const [isLoadingStory, setIsLoadingStory] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) { // 4MB limit
        setError('Image size should be less than 4MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setStory('');
        setError('');
      };
      reader.onerror = () => {
        setError('Failed to read the image file.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerateStory = useCallback(async () => {
    if (!image) return;
    setIsLoadingStory(true);
    setError('');
    setStory('');
    try {
      const { mimeType, base64Data } = parseDataUrl(image);
      const generatedStory = await generateStoryFromImage(base64Data, mimeType);
      setStory(generatedStory);
    } catch (e) {
      console.error(e);
      setError('Failed to generate story. Please try again.');
    } finally {
      setIsLoadingStory(false);
    }
  }, [image]);

  const handleReadAloud = useCallback(async () => {
    if (!story) return;
    setIsLoadingAudio(true);
    setError('');
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const audioContext = audioContextRef.current;

      const base64Audio = await generateSpeechFromText(story);
      const audioData = decode(base64Audio);
      const audioBuffer = await decodeAudioData(audioData, audioContext, 24000, 1);
      
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.start();

    } catch (e) {
      console.error(e);
      setError('Failed to generate audio. Please try again.');
    } finally {
      setIsLoadingAudio(false);
    }
  }, [story]);

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
            AI Story Weaver
          </h1>
          <p className="text-gray-400 mt-2 text-lg">From a picture, a story is born.</p>
        </header>

        <main className="bg-gray-800/50 backdrop-blur-sm rounded-2xl shadow-2xl shadow-purple-500/10 p-6 sm:p-8 border border-gray-700">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            
            {/* Left Column: Image Upload & Preview */}
            <div className="flex flex-col items-center space-y-4">
              <h2 className="text-xl font-semibold text-gray-300 self-start">1. Upload an Image</h2>
              <div 
                className="w-full h-80 border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center text-gray-500 hover:border-purple-500 hover:text-purple-400 transition-all duration-300 cursor-pointer bg-gray-900/50"
                onClick={triggerFileInput}
              >
                {image ? (
                  <img src={image} alt="Upload preview" className="w-full h-full object-cover rounded-md" />
                ) : (
                  <div className="text-center">
                    <UploadIcon className="w-12 h-12 mx-auto" />
                    <p>Click to upload or drag & drop</p>
                    <p className="text-sm">(Max 4MB)</p>
                  </div>
                )}
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleImageUpload} 
                className="hidden"
                accept="image/png, image/jpeg, image/webp" 
              />
              <button
                onClick={handleGenerateStory}
                disabled={!image || isLoadingStory}
                className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100 shadow-lg shadow-purple-500/30"
              >
                {isLoadingStory ? (
                  <>
                    <LoadingSpinnerIcon className="w-5 h-5" />
                    Weaving your story...
                  </>
                ) : (
                  <>
                    <SparklesIcon className="w-5 h-5" />
                    Generate Opening Paragraph
                  </>
                )}
              </button>
            </div>

            {/* Right Column: Story Display */}
            <div className="flex flex-col space-y-4 min-h-[26rem]">
               <h2 className="text-xl font-semibold text-gray-300">2. Read the Opening</h2>
               <div className="flex-grow bg-gray-900/70 rounded-lg p-4 border border-gray-700 min-h-[20rem] prose prose-invert prose-p:text-gray-300 prose-p:leading-relaxed">
                  {isLoadingStory && (
                    <div className="flex items-center justify-center h-full text-gray-400">
                      <p>The AI is gazing into the image, seeking inspiration...</p>
                    </div>
                  )}
                  {story ? (
                    <p>{story}</p>
                  ) : (
                    !isLoadingStory && <p className="text-gray-500">Your story will appear here...</p>
                  )}
               </div>
               <button
                  onClick={handleReadAloud}
                  disabled={!story || isLoadingAudio || isLoadingStory}
                  className="w-full flex items-center justify-center gap-2 bg-pink-600 hover:bg-pink-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100 shadow-lg shadow-pink-500/30"
               >
                 {isLoadingAudio ? (
                    <>
                      <LoadingSpinnerIcon className="w-5 h-5" />
                      Warming up the voice...
                    </>
                 ) : (
                    <>
                      <SpeakerIcon className="w-5 h-5" />
                      Read Aloud
                    </>
                 )}
               </button>
            </div>
          </div>

          {error && (
            <div className="mt-6 text-center text-red-400 bg-red-900/50 p-3 rounded-lg border border-red-700">
              <p><strong>Oops!</strong> {error}</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};


// Audio Decoding Helpers
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


export default App;
