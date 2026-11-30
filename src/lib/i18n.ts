import type { Language } from '../types/chat.ts';

export interface UiCopy {
  brandName: string;
  brandSub: string;
  tagline: string;
  clearChat: string;
  downloadZip: string;
  welcomeTitle: string;
  welcomeBody: string;
  voiceHeroTitle: string;
  voiceHeroListening: string;
  voiceHeroHint: string;
  starterHeading: string;
  starters: Array<{
    category: string;
    prompt: string;
  }>;
  inputPlaceholder: string;
  send: string;
  micStart: string;
  micStop: string;
  micListening: string;
  micUnsupported: string;
  micDenied: string;
  micNoSpeech: string;
  micErrorGeneric: string;
  speak: string;
  replay: string;
  stopSpeaking: string;
  voiceReplyOn: string;
  voiceReplyOff: string;
  voiceDeep: string;
  voiceWarm: string;
  speechUnsupported: string;
  copy: string;
  copied: string;
  loadingText: string;
  officialSourcesLabel: string;
  missingKeyTitle: string;
  missingKeyBody: string;
  retry: string;
  disclaimer: string;
  quickPortalsLabel: string;
  youLabel: string;
  assistantLabel: string;
}

export const UI_COPY: Record<Language, UiCopy> = {
  en: {
    brandName: 'JanSathi AI',
    brandSub: 'जनसाथी AI',
    tagline: 'Your AI Guide to Government Schemes',
    clearChat: 'Clear Chat',
    downloadZip: 'Source ZIP',
    welcomeTitle: 'Namaste! How can I help you today?',
    welcomeBody:
      'Ask me about student scholarships, PM-KISAN, farmer welfare schemes, required documents, or how to apply on official portals. Speak or type in English or Hindi.',
    voiceHeroTitle: 'Tap to Speak Your Question',
    voiceHeroListening: 'Listening... Speak Now',
    voiceHeroHint: 'Your question sends automatically when you finish, and JanSathi speaks back.',
    starterHeading: 'Try asking about',
    starters: [
      {
        category: 'Student Scholarship',
        prompt: 'What government scholarships are available for college students?',
      },
      {
        category: 'Farmer Scheme',
        prompt: 'What is PM-KISAN and who can apply for it?',
      },
      {
        category: 'Scholarship Documents',
        prompt: 'What documents are needed for the National Scholarship Portal?',
      },
      {
        category: 'Farmer Support',
        prompt: 'How can farmers check their PM-KISAN payment status?',
      },
    ],
    inputPlaceholder: 'Ask about a scholarship or farmer scheme in English or Hindi...',
    send: 'Send',
    micStart: 'Speak question',
    micStop: 'Stop listening',
    micListening: 'Listening in Indian English... Speak your question; it will send automatically when you finish.',
    micUnsupported: 'Voice input is not supported in this browser. Please type your question below.',
    micDenied: 'Microphone permission was denied. Please allow microphone access in your browser settings or type your question.',
    micNoSpeech: 'No voice was detected. Please tap the microphone and speak clearly.',
    micErrorGeneric: 'Could not capture voice input. Please try again or type your question.',
    speak: 'Listen',
    replay: 'Replay',
    stopSpeaking: 'Stop',
    voiceReplyOn: 'Voice Reply',
    voiceReplyOff: 'Muted',
    voiceDeep: 'Deep Voice',
    voiceWarm: 'Warm Voice',
    speechUnsupported: 'Voice playback is not supported in this browser.',
    copy: 'Copy',
    copied: 'Copied',
    loadingText: 'JanSathi is checking verified scheme details...',
    officialSourcesLabel: 'Verified Links & Sources',
    missingKeyTitle: 'Gemini API Key Required',
    missingKeyBody:
      'JanSathi AI needs a valid GEMINI_API_KEY configured on the server. Add GEMINI_API_KEY in your .env file (local setup) or in the AI Studio Settings > Secrets panel, then reload.',
    retry: 'Try Again',
    disclaimer:
      'AI-powered public scheme guidance. Please avoid sharing Aadhaar numbers, bank details, or OTPs. Confirm final eligibility and dates on official .gov.in portals.',
    quickPortalsLabel: 'Official Portals',
    youLabel: 'You',
    assistantLabel: 'JanSathi AI',
  },
  hi: {
    brandName: 'जनसाथी AI',
    brandSub: 'JanSathi AI',
    tagline: 'सरकारी योजनाओं का आपका AI मार्गदर्शक',
    clearChat: 'बातचीत साफ़ करें',
    downloadZip: 'Source ZIP',
    welcomeTitle: 'नमस्ते! आज मैं आपकी क्या मदद कर सकता हूँ?',
    welcomeBody:
      'आप मुझसे छात्रवृत्ति (स्कॉलरशिप), पीएम-किसान, किसानों की सरकारी योजनाओं, जरूरी दस्तावेज़ों या आवेदन करने के तरीके के बारे में पूछ सकते हैं। हिंदी या अंग्रेज़ी में बोलकर या लिखकर पूछें।',
    voiceHeroTitle: 'बोलकर अपना सवाल पूछें',
    voiceHeroListening: 'सुन रहा हूँ... अब बोलिए',
    voiceHeroHint: 'बोलना पूरा होते ही सवाल अपने आप भेज दिया जाएगा और जनसाथी जवाब सुनाएगा।',
    starterHeading: 'इन विषयों से शुरुआत करें',
    starters: [
      {
        category: 'छात्रवृत्ति',
        prompt: 'कॉलेज के विद्यार्थियों के लिए कौन-कौन सी सरकारी स्कॉलरशिप मिलती हैं?',
      },
      {
        category: 'किसान योजना',
        prompt: 'पीएम-किसान योजना क्या है और इसके लिए कौन आवेदन कर सकता है?',
      },
      {
        category: 'जरूरी दस्तावेज़',
        prompt: 'सरकारी स्कॉलरशिप के लिए कौन-कौन से दस्तावेज़ चाहिए होते हैं?',
      },
      {
        category: 'किसान सहायता',
        prompt: 'किसान भाई पीएम-किसान का पैसा और स्टेटस कैसे चेक कर सकते हैं?',
      },
    ],
    inputPlaceholder: 'हिंदी या अंग्रेज़ी में अपना सवाल लिखें या माइक दबाकर बोलें...',
    send: 'भेजें',
    micStart: 'बोलकर पूछें',
    micStop: 'बोलना रोकें',
    micListening: 'हिंदी में सुन रहा हूँ... अपना सवाल बोलिए, पूरा होते ही अपने आप भेज दिया जाएगा।',
    micUnsupported: 'इस ब्राउज़र में बोलकर लिखने (Voice Input) की सुविधा उपलब्ध नहीं है। कृपया टाइप करके पूछें।',
    micDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र सेटिंग्स में माइक की अनुमति दें या टाइप करके पूछें।',
    micNoSpeech: 'कोई आवाज़ सुनाई नहीं दी। कृपया फिर से माइक दबाकर साफ बोलें।',
    micErrorGeneric: 'आवाज़ समझने में समस्या आई। कृपया फिर से कोशिश करें या टाइप करें।',
    speak: 'सुनें',
    replay: 'फिर सुनें',
    stopSpeaking: 'रोकें',
    voiceReplyOn: 'आवाज़ चालू',
    voiceReplyOff: 'म्यूट',
    voiceDeep: 'गंभीर आवाज़',
    voiceWarm: 'सौम्य आवाज़',
    speechUnsupported: 'इस ब्राउज़र में आवाज़ में सुनने (Text-to-Speech) की सुविधा उपलब्ध नहीं है।',
    copy: 'कॉपी करें',
    copied: 'कॉपी हो गया',
    loadingText: 'जनसाथी सही जानकारी ढूँढ रहा है...',
    officialSourcesLabel: 'आधिकारिक लिंक और स्रोत',
    missingKeyTitle: 'Gemini API Key सेट नहीं है',
    missingKeyBody:
      'जनसाथी AI चलाने के लिए सर्वर पर GEMINI_API_KEY ज़रूरी है। कृपया लोकल चलाने के लिए .env फ़ाइल में या AI Studio के Settings > Secrets पैनल में GEMINI_API_KEY जोड़ें।',
    retry: 'फिर से कोशिश करें',
    disclaimer:
      'सरकारी योजनाओं की जानकारी के लिए AI सहायक। कृपया आधार नंबर, बैंक विवरण या OTP साझा न करें। अंतिम पात्रता और तारीखें आधिकारिक .gov.in पोर्टल पर अवश्य जांचें।',
    quickPortalsLabel: 'आधिकारिक पोर्टल',
    youLabel: 'आप',
    assistantLabel: 'जनसाथी AI',
  },
};
