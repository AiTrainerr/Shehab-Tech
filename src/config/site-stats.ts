/**
 * Centralized, verified site statistics for Shehab Tech.
 * Only documented and approved numbers are defined here.
 */
export const SITE_STATS = {
  expertsCount: '2,000+',
  languagesCount: '100+',
  deliveredProjectsCount: '100+',
  qualityStagesCount: '5 مراحل',
  audioSampleRates: '16kHz / 44.1kHz',
  audioFormats: 'WAV / M4A / WebM',
} as const;

export const PROJECT_DOMAINS = [
  {
    id: 'voice-collection',
    titleAr: 'جمع التسجيلات الصوتية',
    titleEn: 'Voice Recording Collection',
    descAr: 'تسجيل مقاطع صوتية بلهجات عربية متعددة وفق شروط بيئية وصوتية دقيقة.',
    descEn: 'High-fidelity audio recording across regional Arabic dialects under controlled acoustics.',
    specs: '16kHz / 44.1kHz · WAV',
    category: 'Audio',
  },
  {
    id: 'audio-transcription',
    titleAr: 'تفريغ وتدقيق النصوص',
    titleEn: 'Speech-to-Text Transcription',
    descAr: 'تفريغ مقاطع صوتية ومطابقة الكلام المنطوق مع النصوص وتدقيق علامات الترقيم.',
    descEn: 'Verbatim transcription, time-stamping, and punctuation alignment for Arabic speech.',
    specs: 'Multi-dialect · Timestamped',
    category: 'Transcription',
  },
  {
    id: 'data-annotation',
    titleAr: 'وسم وتصنيف البيانات',
    titleEn: 'Text & Audio Annotation',
    descAr: 'تصنيف المشاعر، واستخراج الكيانات وتوسيم البيانات اللغوية لتدريب نماذج الذكاء الاصطناعي.',
    descEn: 'Intent classification, entity tagging, and linguistic labeling for LLMs.',
    specs: 'Quality Verified · Multi-stage QC',
    category: 'Annotation',
  },
] as const;
