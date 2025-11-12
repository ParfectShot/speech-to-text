import { Component, createSignal, onCleanup, Show } from 'solid-js';

const App: Component = () => {
  const [text, setText] = createSignal('');
  const [isListening, setIsListening] = createSignal(false);
  const [interimText, setInterimText] = createSignal('');
  const [isSupported, setIsSupported] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  let recognition: SpeechRecognition | null = null;

  // Check for browser support
  const checkSupport = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      setIsSupported(true);
      return SpeechRecognition;
    }
    setIsSupported(false);
    return null;
  };

  // Initialize speech recognition
  const initializeRecognition = () => {
    const SpeechRecognitionClass = checkSupport();
    
    if (!SpeechRecognitionClass) {
      setError('Your browser does not support speech recognition. Please use Chrome, Edge, or Safari.');
      return null;
    }

    const recognitionInstance = new SpeechRecognitionClass();
    
    // Configure recognition
    recognitionInstance.continuous = true; // Continue listening even after pause
    recognitionInstance.interimResults = true; // Get interim results for real-time feedback
    recognitionInstance.lang = 'en-US';

    // Define phrases to boost for better recognition accuracy
    // These are relevant to disability-related answers
    const phrases: SpeechRecognitionPhrase[] = [
      { phrase: 'mild joint pain', boost: 5.0 },
      { phrase: 'joint pain', boost: 4.0 },
      { phrase: 'standing for a long time', boost: 5.0 },
      { phrase: 'standing', boost: 3.0 },
      { phrase: 'chances to sit', boost: 5.0 },
      { phrase: 'sit during the day', boost: 4.0 },
      { phrase: 'disability', boost: 3.0 },
      { phrase: 'difficulty', boost: 3.0 },
      { phrase: 'hard', boost: 2.0 },
      { phrase: 'help', boost: 2.0 },
      { phrase: 'accommodation', boost: 3.0 },
      { phrase: 'mobility', boost: 3.0 },
      { phrase: 'pain', boost: 3.0 },
      { phrase: 'chronic', boost: 2.0 },
    ];

    // Set phrases for contextual biasing (if supported)
    if ('phrases' in recognitionInstance) {
      (recognitionInstance as SpeechRecognition).phrases = phrases;
    }

    // Handle recognition results
    recognitionInstance.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = '';
      let finalTranscript = '';

      // Process all results since last resultIndex
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }

      // Update final text
      if (finalTranscript) {
        setText((prev) => prev + finalTranscript);
      }

      // Update interim text for real-time feedback
      setInterimText(interimTranscript);
    };

    // Handle errors
    recognitionInstance.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error('Speech recognition error:', event.error);
      
      if (event.error === 'no-speech') {
        // This is normal when user pauses, don't show error
        return;
      }
      
      if (event.error === 'aborted') {
        // User stopped manually, don't show error
        setIsListening(false);
        return;
      }

      setError(`Recognition error: ${event.error}`);
      setIsListening(false);
    };

    // Handle end event
    recognitionInstance.onend = () => {
      setIsListening(false);
      setInterimText('');
    };

    return recognitionInstance;
  };

  // Start listening
  const startListening = () => {
    setError(null);
    
    if (!recognition) {
      recognition = initializeRecognition();
      if (!recognition) return;
    }

    try {
      recognition.start();
      setIsListening(true);
      setInterimText('');
    } catch (err) {
      // Recognition might already be running or ended - try to reinitialize
      if (err instanceof Error && err.message.includes('already started')) {
        setIsListening(true);
      } else {
        // Recognition might have ended, reinitialize and try again
        recognition = initializeRecognition();
        if (recognition) {
          try {
            recognition.start();
            setIsListening(true);
            setInterimText('');
          } catch (retryErr) {
            setError('Failed to start speech recognition');
            console.error(retryErr);
          }
        } else {
          setError('Failed to start speech recognition');
        }
      }
    }
  };

  // Stop listening
  const stopListening = () => {
    if (recognition && isListening()) {
      try {
        recognition.stop();
        setIsListening(false);
        setInterimText('');
      } catch (err) {
        console.error('Error stopping recognition:', err);
      }
    }
  };

  // Clear text
  const clearText = () => {
    setText('');
    setInterimText('');
    setError(null);
  };

  // Cleanup on unmount
  onCleanup(() => {
    if (recognition) {
      try {
        recognition.stop();
        recognition.abort();
      } catch (err) {
        // Ignore cleanup errors
      }
    }
  });

  // Check support on mount
  checkSupport();

  return (
    <div class="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div class="max-w-3xl w-full bg-white rounded-2xl shadow-xl p-8 md:p-12">
        <div class="mb-8">
          <h1 class="text-3xl md:text-4xl font-bold text-gray-800 mb-2">
            Onboarding Question
          </h1>
          <p class="text-gray-600 text-sm md:text-base">
            Use your voice to answer the question below
          </p>
        </div>

        <div class="mb-6">
          <label class="block text-lg font-semibold text-gray-700 mb-3">
            Question:
          </label>
          <div class="bg-gray-50 border-l-4 border-indigo-500 p-4 rounded-r-lg">
            <p class="text-gray-800 text-base md:text-lg">
              Explain your disability.
            </p>
          </div>
        </div>

        <div class="mb-6">
          <label class="block text-lg font-semibold text-gray-700 mb-3">
            Your Answer:
          </label>
          <div class="relative">
            <textarea
              value={text() + interimText()}
              readonly
              rows="8"
              class="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 resize-none text-gray-800 text-base md:text-lg leading-relaxed"
              placeholder="Click the microphone button to start speaking..."
            />
            <Show when={isListening()}>
              <div class="absolute top-3 right-3 flex items-center gap-2">
                <div class="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                <span class="text-sm text-gray-600 font-medium">Listening...</span>
              </div>
            </Show>
          </div>
          <Show when={interimText()}>
            <p class="mt-2 text-sm text-gray-500 italic">
              (Speaking: {interimText()})
            </p>
          </Show>
        </div>

        <Show when={error()}>
          <div class="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p class="text-red-700 text-sm">{error()}</p>
          </div>
        </Show>

        <Show when={!isSupported()}>
          <div class="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p class="text-yellow-700 text-sm">
              Speech recognition is not supported in your browser. Please use Chrome, Edge, or Safari for the best experience.
            </p>
          </div>
        </Show>

        <div class="flex flex-wrap gap-4 justify-center">
          <button
            onClick={startListening}
            disabled={!isSupported() || isListening()}
            class="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-200 shadow-md hover:shadow-lg disabled:shadow-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z"
                clip-rule="evenodd"
              />
            </svg>
            Start Speaking
          </button>

          <button
            onClick={stopListening}
            disabled={!isSupported() || !isListening()}
            class="flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-200 shadow-md hover:shadow-lg disabled:shadow-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 012 0v4a1 1 0 11-2 0V7zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V7a1 1 0 00-1-1z"
                clip-rule="evenodd"
              />
            </svg>
            Stop
          </button>

          <button
            onClick={clearText}
            disabled={!text() && !interimText()}
            class="flex items-center gap-2 px-6 py-3 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-200 shadow-md hover:shadow-lg disabled:shadow-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                clip-rule="evenodd"
              />
            </svg>
            Clear
          </button>
        </div>

        <div class="mt-8 pt-6 border-t border-gray-200">
          <p class="text-sm text-gray-500 text-center">
            💡 Tip: You can pause while speaking. Click "Stop" when you're done, or click "Start Speaking" again to continue adding to your answer.
          </p>
        </div>
      </div>
    </div>
  );
};

export default App;
