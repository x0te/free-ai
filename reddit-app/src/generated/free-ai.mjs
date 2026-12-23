// 자동 복사본. 원본은 scripts/lib/free-ai.mjs (node scripts/sync-reddit-app.mjs)
// "무료 AI" 글 판정. Reddit 앱(reddit-app/)도 같은 파일을 복사해 쓰므로 다른 모듈을 불러오지 않는다.
// 고친 뒤에는 node scripts/sync-reddit-app.mjs 를 실행한다.
const FREE = new RegExp([
  '\\bfree(?![- ]?(?:lanc|dom|bsd|style|ze|zing|range))\\b', '\\bfreebies?\\b', 'no credit card', '무료', '공짜', '免费', '免費', '白嫖', '薅羊毛', '无料', '無料', 'タダで',
  'бесплатн', 'безкоштовн', 'безплатн', 'besplatn', 'kostenlos', 'kostenfrei', 'gratuit', '\\bgratis\\b', 'grátis', 'miễn phí', 'ücretsiz', 'bedava', 'مجان', 'رایگان', 'مفت', 'חינם', 'בחינם',
  'ฟรี', 'darmow', '\\bzdarma\\b', '\\bzadarmo\\b', 'ingyen', '\\bilmai', 'δωρεάν', 'मुफ्त', 'मुफ़्त', 'फ्री', 'বিনামূল্যে', 'ফ্রি', 'இலவச', 'ఉచిత', '\\bpercuma\\b', '\\blibreng\\b', '\\bpulsuz\\b', '\\btegin\\b', 'тегін',
].join('|'), 'i');
const AI = new RegExp([
  '\\b(?:gen)?AI\\b', '\\bA\\.I\\.', '\\bIA\\b', '\\bKI\\b', '\\bLLMs?\\b', '(?<![а-яё])(?:ИИ|ШІ)(?![а-яёі])', 'нейросет', 'нейромереж', 'искусственн\\S* интеллект', 'штучн\\S* інтелект',
  'GPT', 'Claude', 'Gemini', 'Copilot', 'DeepSeek', 'Qwen', '\\bGrok\\b', '\\bKimi\\b', 'Midjourney', 'Stable Diffusion', '\\bSuno\\b', '\\bUdio\\b', '\\bKling\\b', '\\bVeo\\b', '\\bSora\\b', 'Seedance', 'Seedream', 'Dreamina', 'Hailuo', 'ElevenLabs', 'Perplexity', 'NotebookLM', 'Nano Banana', 'OpenRouter', 'Hugging ?Face', '\\bOllama\\b', '\\bCursor\\b',
  '人工智能', '人工智慧', '人工知能', '大模型', '生成式', '生图', '生圖', 'AIGC', '豆包', '可灵', '即梦', '通义', '인공지능', '생성형', '챗봇', '제미나이', '클로드', '챗지피티',
  'inteligencia artificial', 'inteligência artificial', 'intelligence artificielle', 'intelligenza artificiale', 'künstliche\\S* intelligenz', 'kunstmatige intelligentie', 'sztuczn\\S* inteligencj', 'umělá inteligence', 'mesterséges intelligencia', 'inteligență artificială', 'τεχνητή νοημοσύνη',
  'yapay zek[aâ]', 'süni intellekt', 'trí tuệ nhân tạo', 'kecerdasan buatan', 'ذكاء (?:ال)?اصطناعي', 'الذكاء الاصطناعي', 'هوش مصنوعی', 'בינה מלאכותית', 'ปัญญาประดิษฐ์', 'एआई', 'कृत्रिम बुद्धि', 'কৃত্রিম বুদ্ধি', 'এআই',
].join('|'), 'i');
export const isFreeAiPost = (p) => {
  const lead = p.text.slice(0, 300);
  return (AI.test(p.title) && FREE.test(p.title + ' ' + lead)) || (FREE.test(p.title) && AI.test(lead));
};
