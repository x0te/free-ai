# 영어권·유럽 커뮤니티와 사이트

2026-12-23 에 확인한 622곳. 주소와 수집 방식은 [data/sources/west.json](../../data/sources/west.json) 에 있고, 형식 설명은 `data/sources/README.md` 에 있다. 이미 `base.json` 에 있는 곳은 여기 다시 적지 않았다.

## 한눈에 보기

| 나라 | 자동 수집 | 검색으로만 | Reddit |
|---|---|---|---|
| 🇺🇸 미국 | 87 | 18 | 78 |
| 🇬🇧 영국 | 14 | 6 | 3 |
| 🇨🇦 캐나다 | 5 | 3 | 1 |
| 🇦🇺 호주 | 11 | 1 | 1 |
| 🇳🇿 뉴질랜드 | 8 | 2 | 1 |
| 🇮🇪 아일랜드 | 7 | 2 | 1 |
| 🇩🇪 독일 | 26 | 7 | 5 |
| 🇦🇹 오스트리아 | 9 | 3 | 2 |
| 🇨🇭 스위스 | 10 | 5 | 3 |
| 🇫🇷 프랑스 | 31 | 5 | 6 |
| 🇧🇪 벨기에 | 4 | 4 | 1 |
| 🇳🇱 네덜란드 | 14 | 4 | 2 |
| 🇪🇸 스페인 | 18 | 5 | 4 |
| 🇮🇹 이탈리아 | 18 | 4 | 4 |
| 🇵🇹 포르투갈 | 10 | 1 | 2 |
| 🇵🇱 폴란드 | 19 | 2 | 1 |
| 🇨🇿 체코 | 12 | 6 | 1 |
| 🇸🇪 스웨덴 | 10 | 3 | 2 |
| 🇳🇴 노르웨이 | 5 | 4 | 2 |
| 🇩🇰 덴마크 | 12 | 2 | 1 |
| 🇫🇮 핀란드 | 9 | 3 | 2 |
| 🇮🇸 아이슬란드 | 2 | 4 | 2 |
| 🇷🇴 루마니아 | 11 | 4 | 3 |
| 🇭🇺 헝가리 | 15 | 2 | 3 |
| 🇬🇷 그리스 | 10 | 6 | 1 |
| 🇸🇰 슬로바키아 | 0 | 0 | 1 |
| 🌐 여러 나라 | 6 | 0 | 0 |
| **합계** | **383** | **106** | **133** |

## 확인한 방법

- **자동 수집**: 우리 봇 이름으로 robots.txt 를 확인한 뒤 로그인 없이 피드나 공개 API 를 열어, 최근 60일 안의 글이 있는 곳만 넣었다. robots.txt 는 기계로 확인했고 사이트마다 약관을 따로 읽지는 않았다.
- **검색으로만**: 첫 화면을 직접 열었거나, 직접 접속이 막히면 검색 결과에 그 사이트 글이 나오는 것을 확인했다. GitHub Actions 에서만 막혀 옮긴 곳도 있다. 막힌 이유는 `note` 에 있다.
- **Reddit**: robots.txt 가 전부 금지해 열지 않았다. 공개 통계 사이트(GummySearch, subredditstats)에 페이지가 있는 이름만 넣었다. 회원 수는 예전 수치이고, 지금 글이 활발한지는 확인하지 않았다. 읽는 방법은 `data/sources/README.md` 에 있다.
- **Mastodon**: 나라별 서버는 `local=true` 로 그 서버 이용자 글만 받는다. 이 값을 빼면 어느 서버든 같은 세계 글이 나온다. 글에 제목이 없어 RSS 대신 공개 API 를 쓴다.

## 볼 때 주의할 것

- 할인 커뮤니티의 무료 크레딧은 카드 등록, 학생 인증, 그 나라 거주가 조건인 경우가 많다. 세 가지 중 하나라도 있으면 싣지 않는다.
- 끝난 행사 글이 그대로 남아 있다. 예: Packet.ai 무료 API 는 Pepper.pl 글에는 무료지만 공식 페이지에는 2026-12-16 에 끝났다고 적혀 있다.
- 문서와 실제가 다를 수 있다. 예: OVHcloud AI Endpoints 는 문서에 "키 없이 분당 2회"라고 적혀 있지만, 2026-12-23 에 불러 보니 두 번째 요청부터 약 8.7일 뒤에 다시 시도하라며 막혔다. 그래서 싣지 않았다.

## 🇺🇸 미국

무료 정보가 가장 빠른 곳이다. TestingCatalog(출시 전 기능·한도 변경), Google AI Developers Forum 과 OpenAI Developer Community(이용자가 겪는 한도 변화), Medium `#free-ai-tools`, Hacker News Show HN(새 도구)을 먼저 본다. Slickdeals 의 행사는 미국 거주·학생 인증이 필요한 것이 많다.

검색어: `free AI`, `free credits`, `no credit card`

- **이용자 글 (자동)**: [Hugging Face Forums](https://discuss.huggingface.co/) · [OpenAI Developer Community](https://community.openai.com/) · [Google AI Developers Forum](https://discuss.ai.google.dev/) · [Cursor Community Forum](https://forum.cursor.com/) · [n8n Community](https://community.n8n.io/) · [KVR Audio Forum](https://www.kvraudio.com/forum/) · [Blender Artists](https://blenderartists.org/) · [GenAI Stack Exchange](https://genai.stackexchange.com/) · [Medium #generative-ai](https://medium.com/tag/generative-ai) · [Medium #ai-tools](https://medium.com/tag/ai-tools) · [Tildes](https://tildes.net/) · [MetaFilter](https://www.metafilter.com/) · [ResetEra](https://www.resetera.com/) · [Lemmy.World Technology](https://lemmy.world/c/technology) · [sh.itjust.works LocalLLaMA](https://sh.itjust.works/c/localllama) · [Lemmy.World ChatGPT](https://lemmy.world/c/chatgpt) · [Programming.dev AI](https://programming.dev/c/auai) · [DEV #aitools](https://dev.to/t/aitools) · [Medium #free-ai-tools](https://medium.com/tag/free-ai-tools) · [Medium #ai-video-generator](https://medium.com/tag/ai-video-generator) · [Medium #ai-music](https://medium.com/tag/ai-music) · [Make Community](https://community.make.com/) · [Level1Techs](https://forum.level1techs.com/) · [Vercel Community](https://community.vercel.com/) · [Bubble Forum](https://forum.bubble.io/) · [sigmoid.social #AI](https://sigmoid.social/tags/AI) · [fosstodon.org #AI](https://fosstodon.org/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [LessWrong](https://www.lesswrong.com/) · [Slashdot](https://slashdot.org/) · [AlternativeTo](https://alternativeto.net/) · [Aixploria (EN)](https://www.aixploria.com/en/) · [BetaList](https://betalist.com/) · [Giveaway of the Day](https://www.giveawayoftheday.com/) · [TechCrunch AI](https://techcrunch.com/category/artificial-intelligence/) · [The Verge AI](https://www.theverge.com/ai-artificial-intelligence) · [Ars Technica AI](https://arstechnica.com/ai/) · [MarkTechPost](https://www.marktechpost.com/) · [9to5Google](https://9to5google.com/) · [Android Authority](https://www.androidauthority.com/) · [BleepingComputer](https://www.bleepingcomputer.com/) · [MakeUseOf](https://www.makeuseof.com/) · [How-To Geek](https://www.howtogeek.com/) · [ZDNET AI](https://www.zdnet.com/topic/artificial-intelligence/) · [Decrypt](https://decrypt.co/) · [Simon Willison](https://simonwillison.net/) · [TestingCatalog](https://www.testingcatalog.com/) · [KDnuggets](https://www.kdnuggets.com/) · [No Film School](https://nofilmschool.com/) · [CineD](https://www.cined.com/) · [gHacks](https://www.ghacks.net/) · [Engadget](https://www.engadget.com/) · [Hugging Face Blog](https://huggingface.co/blog) · [Google AI Blog](https://blog.google/technology/ai/) · [OpenAI News](https://openai.com/news/) · [GitHub Blog AI](https://github.blog/ai-and-ml/) · [GitHub Changelog](https://github.blog/changelog/) · [Ben's Bites](https://www.bensbites.com/) · [The Rundown AI](https://www.therundown.ai/) · [TLDR AI](https://tldr.tech/ai) · [The Neuron](https://www.theneurondaily.com/) · [Latent Space](https://www.latent.space/) · [Last Week in AI](https://lastweekin.ai/) · [Interconnects](https://www.interconnects.ai/) · [One Useful Thing](https://www.oneusefulthing.org/) · [Creative Bloq](https://www.creativebloq.com/ai) · [Gizmodo](https://gizmodo.com.au/) · [ComfyUI Blog](https://blog.comfy.org/) · [Ollama Blog](https://ollama.com/blog) · [MacRumors](https://www.macrumors.com/) · [FreeCodeCamp](https://www.freecodecamp.org/news/) · [Tom's Guide](https://www.tomsguide.com/ai) · [PCWorld](https://www.pcworld.com/) · [Neowin](https://www.neowin.net/) · [Windows Central](https://www.windowscentral.com/) · [Lifehacker](https://lifehacker.com/) · [Unite.AI](https://www.unite.ai/) · [Google Developers Blog](https://developers.googleblog.com/) · [Google Labs](https://blog.google/technology/google-labs/) · [Replicate Blog](https://replicate.com/blog) · [Synthtopia](https://www.synthtopia.com/) · [CDM Create Digital Music](https://cdm.link/) · [Bedroom Producers Blog](https://bedroomproducersblog.com/) · [Digital Trends](https://www.digitaltrends.com/) · [AI Supremacy](https://www.ai-supremacy.com/) · [Mindstream](https://www.mindstream.news/) · [Creators' AI](https://thecreatorsai.com/) · [Hacker News Show HN (AI)](https://news.ycombinator.com/show)
- **Reddit**: r/ChatGPTPromptGenius · r/AI_Tools_Land · r/AIToolsPromptWorkflow · r/GenAI4all · r/aivideos · r/artificial · r/PromptEngineering · r/ChatGPTPro · r/GoogleGeminiAI · r/Anthropic · r/ClaudeCode · r/MistralAI · r/LocalLLM · r/ollama · r/LLMDevs · r/VeoAI · r/VEO3 · r/notebooklm · r/SoraAi · r/ideogramai · r/dalle2 · r/leonardoai · r/weirddalle · r/starryai · r/deepdream · r/sdforall · r/perchance · r/AI_Music · r/TextToSpeech · r/AudioAI · r/speechtech · r/riffusion · r/lovable · r/boltnewbuilders · r/v0_ · r/replit · r/GithubCopilot · r/windsurf · r/Codeium · r/codex · r/opencode · r/Trae_ai · r/kilocode · r/kiroIDE · r/CLine · r/Base44 · r/microsaas · r/AItoolsCatalog · r/AIPromptProgramming · r/sora · r/civitai · r/AdobeFirefly · r/NightCafe · r/nocode · r/coolgithubprojects · r/indiehackers · r/webdev · r/selfhosted · r/opensource · r/blender · r/aiHub · r/aigamedev · r/SillyTavernAI · r/MediaSynthesis · r/AIGeneratedArt · r/capcut · r/machinelearningnews · r/learnmachinelearning · r/HuggingFace · r/chrome_extensions · r/iosapps · r/androidapps · r/software · r/apphookup · r/content_marketing · r/Entrepreneur · r/NewTubers · r/VideoEditing
- **검색으로만**:
  - [Import AI](https://importai.substack.com/) — 뉴스레터. 확인 때 최근 글 20개 중 제목에 AI 20개. GitHub Actions 에서는 막힘 (HTTP 403)
  - [Slickdeals](https://slickdeals.net/) — 이용자 할인 정보. 직접 접속은 403, 검색에는 나옴
  - [Indie Hackers](https://www.indiehackers.com/) — 1인 개발자가 새 도구를 소개. 직접 접속은 403, 검색에는 나옴
  - [Toolify](https://www.toolify.ai/free-ai-tools) — 무료 AI 도구 분류 페이지가 따로 있음. 직접 접속은 403
  - [Futurepedia](https://www.futurepedia.io/) — AI 도구 모음. 피드 없음
  - [Future Tools](https://www.futuretools.io/) — AI 도구 모음과 뉴스. 피드 없음
  - [OpenTools](https://opentools.ai/resources/free-ai-tools) — 무료 AI 도구와 한도 정리 페이지. 피드 없음
  - [Uneed](https://www.uneed.best/) — 매일 새 제품 소개. 피드 없음
  - [Fazier](https://fazier.com/) — 매일 새 제품 소개. 피드 없음
  - [MicroLaunch](https://microlaunch.net/) — 새 제품 소개. 피드 없음
  - [TinyLaunch](https://www.tinylaunch.com/) — 새 제품 소개. 피드 없음
  - [SaaSHub](https://www.saashub.com/) — 서비스 비교·대안 찾기. 피드 없음
  - [Civitai Articles](https://civitai.com/articles) — 이미지·영상 모델 이용자 글. 피드 없음
  - [AppSumo](https://appsumo.com/) — 무료 배포·평생 이용권 행사. 피드 없음
  - [Hashnode #ai](https://hashnode.com/n/ai) — 개발자 블로그 모음. 피드 주소가 없어짐
  - [Superhuman AI](https://www.superhuman.ai/) — AI 도구 뉴스레터. 피드 없음
  - [The Batch](https://www.deeplearning.ai/the-batch/) — AI 주간 뉴스레터. 피드 없음
  - [AI Tools Directory](https://aitoolsdirectory.com/) — AI 도구 모음. 피드는 열리지만 날짜 없이 전체 목록(794개)이 와서 새 소식을 가릴 수 없음

## 🇬🇧 영국

HotUKDeals 의 AI 도구 태그가 가장 알차다. 기한이 있는 크레딧 행사가 빨리 올라오고 종료 표시도 붙는다. UNiDAYS 같은 영국 학생 인증 행사는 싣지 않는다.

검색어: `free AI`, `AI freebie`, `free credits`

- **이용자 글 (자동)**: [feddit.uk local](https://feddit.uk/) · [mastodonapp.uk #AI](https://mastodonapp.uk/tags/AI) · [mastodon.scot #AI](https://mastodon.scot/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [TechRadar](https://www.techradar.com/computing/artificial-intelligence) · [T3](https://www.t3.com/) · [MusicRadar](https://www.musicradar.com/) · [MusicTech](https://musictech.com/) · [BBC Technology](https://www.bbc.co.uk/news/technology) · [Guardian AI](https://www.theguardian.com/technology/artificialintelligenceai) · [ITPro](https://www.itpro.com/) · [Digital Camera World](https://www.digitalcameraworld.com/) · [Stuff.tv](https://www.stuff.tv/) · [Pocket-lint](https://www.pocket-lint.com/) · [Exponential View](https://www.exponentialview.co/)
- **Reddit**: r/beermoneyuk · r/freebiesUK · r/ukdeals
- **검색으로만**:
  - [HotUKDeals AI Tools](https://www.hotukdeals.com/tag/ai-tools) — 영국 최대 할인 커뮤니티의 AI 도구 태그. 직접 접속은 403, 검색에는 아주 잘 나옴
  - [MoneySavingExpert Forum](https://forums.moneysavingexpert.com/) — 절약 정보 게시판. robots.txt 가 피드를 금지
  - [LatestFreeStuff](https://www.latestfreestuff.co.uk/) — 무료 배포 모음. 직접 접속은 403, 검색에는 나옴
  - [LatestDeals Freebies](https://www.latestdeals.co.uk/freebies) — 무료 배포 게시판. 직접 접속은 403, 검색에는 나옴
  - [Magic Freebies](https://www.magicfreebiesuk.co.uk/) — 무료 배포 모음. 피드 없음
  - [UK Business Forums](https://www.ukbusinessforums.co.uk/) — 소상공인 게시판. 무료 AI API 글이 있음. 직접 접속은 403

## 🇨🇦 캐나다

AI 전용 커뮤니티는 작다. 할인 게시판 RedFlagDeals 와 MobileSyrup 기사를 보고, 퀘벡 쪽은 프랑스어 검색어를 쓴다.

검색어: `free AI`, `free credits`, `IA gratuite`, `IA gratuit`, `AI freebie`

- **이용자 글 (자동)**: [RedFlagDeals](https://forums.redflagdeals.com/) · [lemmy.ca (전체)](https://lemmy.ca/c/canada)
- **기사·뉴스레터·도구 소개 (자동)**: [MobileSyrup](https://mobilesyrup.com/) · [BetaKit](https://betakit.com/) · [iPhone in Canada](https://www.iphoneincanada.ca/)
- **Reddit**: r/canadadeals
- **검색으로만**:
  - [Francoischarron.com](https://francoischarron.com/) — 퀘벡 IT 정보 사이트. 피드 없음
  - [Radio-Canada Techno](https://ici.radio-canada.ca/techno) — 퀘벡 공영방송 기술 면. 피드 없음
  - [Canadian Free Stuff](https://www.canadianfreestuff.com/) — 무료 배포 모음. robots.txt 가 피드를 금지

## 🇦🇺 호주

OzBargain 의 AI·ChatGPT 태그 피드가 좋다. 무료 크레딧과 무료 이용권 글만 모여 있다. 최대 IT 게시판 Whirlpool 은 수집을 금지해 검색으로만 본다.

검색어: `free AI`, `AI freebie`

- **이용자 글 (자동)**: [OzBargain](https://www.ozbargain.com.au/) · [OzBargain Freebies](https://www.ozbargain.com.au/freebies) · [OzBargain tag AI](https://www.ozbargain.com.au/tag/artificial-intelligence) · [OzBargain ChatGPT](https://www.ozbargain.com.au/tag/chatgpt) · [aus.social #AI](https://aus.social/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [iTnews](https://www.itnews.com.au/) · [EFTM](https://eftm.com/) · [Startup Daily](https://www.startupdaily.net/) · [SmartCompany](https://www.smartcompany.com.au/) · [CyberShack](https://cybershack.com.au/) · [Techguide](https://www.techguide.com.au/)
- **Reddit**: r/OzBargain
- **검색으로만**:
  - [Whirlpool Forums](https://forums.whirlpool.net.au/) — 호주 최대 IT 게시판. robots.txt 가 금지, 검색에는 나옴

## 🇳🇿 뉴질랜드

OzBargain 의 자매 사이트 Cheapies 를 본다. IT 게시판 Geekzone 은 검색으로만 볼 수 있다.

검색어: `free AI`, `AI freebie`

- **이용자 글 (자동)**: [Cheapies NZ](https://www.cheapies.nz/) · [Cheapies Freebies](https://www.cheapies.nz/freebies) · [lemmy.nz local](https://lemmy.nz/) · [Cheapies software](https://www.cheapies.nz/cat/computing) · [mastodon.nz #AI](https://mastodon.nz/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [TechDay NZ](https://techday.co.nz/) · [AI Forum New Zealand](https://aiforum.org.nz/) · [NZ Entrepreneur](https://nzentrepreneur.co.nz/)
- **Reddit**: r/newzealand
- **검색으로만**:
  - [Geekzone Forums](https://www.geekzone.co.nz/forums.asp?forumid=196) — 뉴질랜드 최대 IT 게시판. 직접 접속은 403, 검색에는 나옴
  - [Reseller News](https://www.reseller.co.nz/) — IT 업계 뉴스. robots.txt 가 피드를 금지

## 🇮🇪 아일랜드

Silicon Republic·TechCentral.ie 기사 위주다. Boards.ie 는 검색으로만 볼 수 있다.

검색어: `free AI`, `free AI tool`

- **이용자 글 (자동)**: [mastodon.ie #AI](https://mastodon.ie/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [Silicon Republic](https://www.siliconrepublic.com/) · [Irish Tech News](https://irishtechnews.ie/) · [TechCentral.ie](https://www.techcentral.ie/) · [Goosed.ie](https://goosed.ie/) · [RTE Technology](https://www.rte.ie/news/technology/) · [Business Plus](https://businessplus.ie/)
- **Reddit**: r/ireland
- **검색으로만**:
  - [Boards.ie](https://www.boards.ie/) — 아일랜드 최대 게시판. 직접 접속은 403, 검색에는 나옴
  - [The Irish Times Technology](https://www.irishtimes.com/technology/) — 기술 면. 피드 없음

## 🇩🇪 독일

GoogleWatchBlog(Google 무료 한도), Caschys Blog, slashCAM(영상 AI)이 실용적이다. gutefrage 에는 "로그인 없이 쓰는 무료 KI" 질문이 많다. 행사는 기존 목록의 mydealz 를 함께 본다.

검색어: `KI kostenlos`, `gratis KI`, `KI ohne Anmeldung`

- **이용자 글 (자동)**: [ComputerBase Forum](https://www.computerbase.de/forum/) · [Hardwareluxx Forum](https://www.hardwareluxx.de/community/) · [Administrator.de](https://administrator.de/) · [tutorials.de](https://www.tutorials.de/) · [feddit.org de_EDV](https://feddit.org/c/de_edv) · [feddit.org (전체)](https://feddit.org/c/technologie) · [mastodon.social #KI](https://mastodon.social/tags/KI)
- **기사·뉴스레터·도구 소개 (자동)**: [MacTechNews](https://www.mactechnews.de/) · [recording.de](https://recording.de/) · [Golem KI](https://www.golem.de/specials/ki/) · [Golem](https://www.golem.de/) · [t3n KI](https://t3n.de/tag/kuenstliche-intelligenz/) · [Caschys Blog](https://stadt-bremerhaven.de/) · [Netzwelt](https://www.netzwelt.de/) · [WinFuture](https://winfuture.de/) · [MonsterDealz](https://www.monsterdealz.de/) · [BASIC thinking](https://www.basicthinking.de/blog/) · [GoogleWatchBlog](https://www.googlewatchblog.de/) · [heise KI](https://www.heise.de/thema/Kuenstliche-Intelligenz) · [Digital Production](https://digitalproduction.com/) · [mobiFlip](https://www.mobiflip.de/) · [Dr. Web](https://www.drweb.de/) · [PC-WELT](https://www.pcwelt.de/) · [Amazona.de](https://www.amazona.de/) · [ifun.de](https://www.ifun.de/) · [slashCAM](https://www.slashcam.de/)
- **Reddit**: r/de_EDV · r/KI_Welt · r/informatik · r/ChatGPT_DE · r/Selbststaendig
- **검색으로만**:
  - [gutefrage KI](https://www.gutefrage.net/tag/kuenstliche-intelligenz/1) — 질문·답변. "로그인 없이 쓰는 무료 KI" 질문이 많음. 직접 접속은 403
  - [The Decoder](https://the-decoder.de/) — 독일어 AI 전문 매체. robots.txt 가 피드를 금지, 검색에는 나옴
  - [MIXED](https://mixed.de/) — VR·AI 매체. robots.txt 가 피드를 금지
  - [schieb.de](https://www.schieb.de/) — IT 활용 블로그. robots.txt 가 피드를 금지
  - [all-ai.de](https://www.all-ai.de/) — AI 뉴스와 도구 소개. 피드 없음
  - [CHIP](https://www.chip.de/) — 소프트웨어·무료 도구 안내. 피드 없음
  - [slashCAM Forum](https://forum.slashcam.de/) — 영상 제작자 게시판. 피드 없음

## 🇦🇹 오스트리아

독일어 검색어를 그대로 쓴다. futurezone 의 무료 KI 비교 기사와 할인 커뮤니티 Preisjäger 가 볼 만하다.

검색어: `KI kostenlos`, `gratis KI`

- **이용자 글 (자동)**: [graz.social #KI](https://graz.social/tags/KI) · [wien.rocks #KI](https://wien.rocks/tags/KI)
- **기사·뉴스레터·도구 소개 (자동)**: [DER STANDARD Web](https://www.derstandard.at/web) · [Trending Topics](https://www.trendingtopics.eu/) · [brutkasten](https://brutkasten.com/) · [ORF help](https://help.orf.at/) · [Leadersnet](https://www.leadersnet.at/) · [Computerwelt](https://itwelt.at/) · [Die Presse Tech](https://www.diepresse.com/tech)
- **Reddit**: r/Austria · r/wien
- **검색으로만**:
  - [Preisjäger](https://www.preisjaeger.at/) — 오스트리아 할인 커뮤니티. 직접 접속은 403, 검색에는 나옴
  - [futurezone](https://futurezone.at/) — 기술 매체. 무료 KI 비교 기사가 많음. 직접 접속은 403
  - [overclockers.at](https://www.overclockers.at/) — IT 게시판. 피드는 403

## 🇨🇭 스위스

PCtipp 에 무료 KI 비교 기사가 많다. 프랑스어권은 ICTjournal·RTS 를 본다. 공개 모델 Apertus 소식이 여기서 먼저 나온다.

검색어: `KI kostenlos`, `gratis KI`, `IA gratuite`, `IA gratuit`

- **이용자 글 (자동)**: [tooting.ch #KI](https://tooting.ch/tags/KI) · [tooting.ch #IA](https://tooting.ch/tags/IA) · [swiss.social #KI](https://swiss.social/tags/KI)
- **기사·뉴스레터·도구 소개 (자동)**: [Preispirat](https://www.preispirat.ch/) · [Clickomania](https://blog.clickomania.ch/) · [Swiss IT Magazine](https://www.itmagazine.ch/) · [MacPrime](https://www.macprime.ch/) · [Digitec Magazin](https://www.digitec.ch/de/magazine) · [RTS Sciences-Tech](https://www.rts.ch/info/sciences-tech/) · [Le Temps](https://www.letemps.ch/cyber)
- **Reddit**: r/Switzerland · r/askswitzerland · r/schweiz
- **검색으로만**:
  - [PCtipp](https://www.pctipp.ch/) — 무료 KI 비교 기사가 많음. robots.txt 가 피드를 금지
  - [Digitec Community](https://www.digitec.ch/de/community) — 쇼핑몰 이용자 게시판. 피드 없음
  - [Netzwoche](https://www.netzwoche.ch/) — IT 업계 뉴스. 피드 없음
  - [Inside IT](https://www.inside-it.ch/) — IT 업계 뉴스. 피드 없음
  - [ICTjournal](https://www.ictjournal.ch/) — 프랑스어권 IT 뉴스. 피드 없음

## 🇫🇷 프랑스

Blog du Modérateur 가 도구별 무료 한도·상업 이용·워터마크를 표로 비교한다. LinuxFr 의 IA 태그와 Developpez 는 수집된다. HardWare.fr 와 jeuxvideo.com 은 검색으로 본다.

검색어: `IA gratuite`, `IA gratuit`, `IA sans inscription`

- **이용자 글 (자동)**: [LinuxFr IA](https://linuxfr.org/tags/intelligence_artificielle/public) · [LinuxFr liens](https://linuxfr.org/liens) · [Zeste de Savoir](https://zestedesavoir.com/) · [jlai.lu Technologie](https://jlai.lu/c/technologie) · [jlai.lu local](https://jlai.lu/) · [Sebsauvage](https://sebsauvage.net/links/) · [piaille.fr #IA](https://piaille.fr/tags/IA) · [mamot.fr #IA](https://mamot.fr/tags/IA) · [mastodon.social #IAgenerative](https://mastodon.social/tags/IAgenerative)
- **기사·뉴스레터·도구 소개 (자동)**: [LinuxFr](https://linuxfr.org/) · [Developpez.com Intelligence Artificielle](https://intelligence-artificielle.developpez.com/) · [CommentCaMarche](https://forums.commentcamarche.net/) · [AudioFanzine](https://fr.audiofanzine.com/) · [Next](https://next.ink/) · [Numerama](https://www.numerama.com/) · [Frandroid](https://www.frandroid.com/) · [Clubic](https://www.clubic.com/) · [01net](https://www.01net.com/) · [Les Numériques](https://www.lesnumeriques.com/) · [ActuIA](https://www.actuia.com/) · [Presse-citron](https://www.presse-citron.net/) · [Journal du Geek](https://www.journaldugeek.com/) · [Abondance](https://www.abondance.com/) · [IT-Connect](https://www.it-connect.fr/) · [Aixploria FR](https://www.aixploria.com/) · [Tom's Guide FR](https://www.tomsguide.fr/) · [Tom's Hardware FR](https://www.tomshardware.fr/) · [Le Journal du Net](https://www.journaldunet.com/) · [Phonandroid](https://www.phonandroid.com/) · [Human Coders News](https://news.humancoders.com/) · [Framablog](https://framablog.org/)
- **Reddit**: r/actutech · r/ChatGPT_FR · r/developpeurs · r/programmation · r/AskFrance · r/france
- **검색으로만**:
  - [HardWare.fr Forum IA](https://forum.hardware.fr/) — AI 게시판이 따로 있음. 직접 접속은 403, 검색에는 나옴
  - [jeuxvideo.com Forums](https://www.jeuxvideo.com/forums.htm) — 최대 게시판. 무료 IA 질문이 많음. 직접 접속은 403
  - [Blog du Modérateur](https://www.blogdumoderateur.com/) — 무료 IA 도구 한도 비교 기사가 많음. robots.txt 가 피드를 금지
  - [LeBigData](https://www.lebigdata.fr/) — AI 매체. 직접 접속은 403, 검색에는 나옴
  - [Les Outils Tice](https://outilstice.com/) — 교사용 무료 도구 소개. 피드는 403

## 🇧🇪 벨기에

네덜란드어와 프랑스어 검색어를 둘 다 쓴다. 이용자 게시판은 작아서 프랑스·네덜란드 쪽을 함께 본다.

검색어: `gratis AI`, `free AI`, `free credits`, `IA gratuite`

- **이용자 글 (자동)**: [mastodon-belgium.be #AI](https://mastodon-belgium.be/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [ITdaily](https://itdaily.be/) · [Clickx](https://www.clickx.be/) · [Techzine Europe](https://www.techzine.eu/)
- **Reddit**: r/belgium
- **검색으로만**:
  - [BeyondGaming](https://www.beyondgaming.be/) — 이용자 글. 확인 때 최근 글 20개 중 제목에 AI 0개. GitHub Actions 에서는 막힘 (HTTP 403)
  - [Gratis.be](https://www.gratis.be/) — 기사. 확인 때 최근 글 15개 중 제목에 AI 0개. GitHub Actions 에서는 막힘 (HTTP 403)
  - [TechPulse](https://techpulse.be/) — 기술 매체. 직접 접속은 403, 검색에는 나옴
  - [Bloovi](https://www.bloovi.be/) — 창업·마케팅 매체. 피드 없음

## 🇳🇱 네덜란드

Pepper NL 에 "AI tegoed(크레딧)" 글이 자주 올라온다. 카드가 필요한 행사가 섞여 있으니 조건을 확인한다. Tweakers 는 기사와 게시판이 모두 수집된다.

검색어: `gratis AI`, `AI gratis tegoed`

- **이용자 글 (자동)**: [Gathering of Tweakers](https://gathering.tweakers.net/) · [feddit.nl](https://feddit.nl/) · [mastodon.nl #AI](https://mastodon.nl/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [Security.NL](https://www.security.nl/) · [Android Planet](https://www.androidplanet.nl/) · [Dutchcowboys](https://www.dutchcowboys.nl/) · [Numrush](https://numrush.nl/) · [AG Connect](https://www.agconnect.nl/) · [Techzine](https://www.techzine.nl/) · [The Next Web](https://thenextweb.com/) · [iCulture](https://www.iculture.nl/) · [DroidApp](https://www.droidapp.nl/) · [Androidworld](https://androidworld.nl/) · [Tweakers](https://tweakers.net/nieuws/)
- **Reddit**: r/thenetherlands · r/Nederlands
- **검색으로만**:
  - [Pepper NL](https://nl.pepper.com/) — 네덜란드 할인 커뮤니티. AI tegoed 글이 자주 올라옴. 직접 접속은 403
  - [Frankwatching](https://www.frankwatching.com/) — 마케팅·AI 도구 블로그. 직접 접속은 403, 검색에는 나옴
  - [Gratis.nl](https://www.gratis.nl/) — 무료 배포 모음. 피드 없음
  - [Bright](https://www.bright.nl/) — 기술 매체. 피드 없음

## 🇪🇸 스페인

ForoCoches 에 무료 IA 영상·이미지 글이 많지만 VPN·임시 메일로 한도를 피하는 글은 싣지 않는다. WWWhat's new 는 새 도구 소개가 많다. 행사는 기존 목록의 Chollometro 를 함께 본다.

검색어: `IA gratis`, `IA gratis ilimitado`, `créditos gratis IA`

- **이용자 글 (자동)**: [Menéame](https://www.meneame.net/m/tecnología) · [masto.es #IA](https://masto.es/tags/IA) · [mastodon.social #InteligenciaArtificial](https://mastodon.social/tags/InteligenciaArtificial)
- **기사·뉴스레터·도구 소개 (자동)**: [ElOtroLado](https://www.elotrolado.net/) · [WWWhat's new](https://wwwhatsnew.com/) · [Hipertextual](https://hipertextual.com/) · [ADSLZone](https://www.adslzone.net/) · [Microsiervos](https://www.microsiervos.com/) · [Computer Hoy](https://computerhoy.20minutos.es/) · [El Chapuzas Informático](https://elchapuzasinformatico.com/) · [Softzone](https://www.softzone.es/) · [HardZone](https://hardzone.es/) · [Linux Adictos](https://www.linuxadictos.com/) · [Gràffica](https://graffica.info/) · [El Androide Libre](https://www.elespanol.com/elandroidelibre/) · [Applesfera](https://www.applesfera.com/) · [Marketing4eCommerce](https://marketing4ecommerce.net/) · [Educación 3.0](https://www.educaciontrespuntocero.com/)
- **Reddit**: r/InteligenciArtificial · r/programacion · r/es · r/askspain
- **검색으로만**:
  - [ForoCoches](https://forocoches.com/) — 스페인 최대 게시판. 무료 IA 영상·이미지 글이 많음. 직접 접속은 403
  - [Mediavida](https://www.mediavida.com/foro/) — 게임·개발 게시판. 직접 접속은 403, 검색에는 나옴
  - [Burbuja.info](https://www.burbuja.info/) — 종합 게시판. 직접 접속은 403, 검색에는 나옴
  - [HTCMania](https://www.htcmania.com/) — 휴대폰·앱 게시판. 직접 접속은 403, 검색에는 나옴
  - [MuyComputer](https://www.muycomputer.com/) — 기술 매체. robots.txt 가 피드를 금지, 검색에는 나옴

## 🇮🇹 이탈리아

Navigaweb·Aranzulla·Maestro Roberto 가 무료 도구를 자주 소개한다. 행사는 Pepper.it 을 검색으로 본다.

검색어: `IA gratis`, `intelligenza artificiale gratis`

- **이용자 글 (자동)**: [feddit.it local](https://feddit.it/) · [mastodon.uno #IA](https://mastodon.uno/tags/IA) · [mastodon.social #intelligenzaartificiale](https://mastodon.social/tags/intelligenzaartificiale)
- **기사·뉴스레터·도구 소개 (자동)**: [Hardware Upgrade](https://www.hwupgrade.it/forum/) · [Tom's Hardware Italia](https://www.tomshw.it/) · [HTML.it](https://www.html.it/) · [HDblog](https://www.hdblog.it/) · [Punto Informatico](https://www.punto-informatico.it/) · [AI4Business](https://www.ai4business.it/) · [Aranzulla](https://www.aranzulla.it/) · [Navigaweb](https://www.navigaweb.net/) · [SmartWorld](https://www.smartworld.it/) · [TuttoAndroid](https://www.tuttoandroid.net/) · [IlSoftware](https://www.ilsoftware.it/) · [Digitalic](https://www.digitalic.it/) · [Maestro Roberto (에듀테크 도구)](https://www.robertosconocchini.it/) · [Il Post Tecnologia](https://www.ilpost.it/tecnologia/) · [Libero Tecnologia](https://tecnologia.libero.it/)
- **Reddit**: r/ItalyInformatica · r/IA_Italia · r/italy · r/ItaliaStartups
- **검색으로만**:
  - [Pepper.it](https://www.pepper.it/) — 이탈리아 할인 커뮤니티. 직접 접속은 403, 검색에는 나옴
  - [Scontify](https://www.scontify.net/) — 할인 모음. robots.txt 가 피드를 금지
  - [TurboLab.it](https://turbolab.it/) — IT 커뮤니티. 검색에는 나오지만 robots.txt 를 읽지 못해 수집하지 않음
  - [DDay.it](https://www.dday.it/) — 기술 매체. 피드는 열리지만 글 주소 자리에 그림 주소가 먼저 나와 수집에 맞지 않음

## 🇵🇹 포르투갈

Pplware·4gnews·TugaTech 기사 위주다. 브라질 글이 함께 걸리므로 유럽 포르투갈어로 검색할 때는 사이트 이름을 붙인다.

검색어: `IA grátis`, `IA gratuita`

- **기사·뉴스레터·도구 소개 (자동)**: [TugaTech](https://tugatech.com.pt/) · [Pplware](https://pplware.sapo.pt/) · [4gnews](https://4gnews.pt/) · [Leak](https://www.leak.pt/) · [SAPO Tek](https://tek.sapo.pt/) · [Mais Tecnologia](https://www.maistecnologia.com/) · [Shifter](https://shifter.pt/) · [Wintech](https://wintech.pt/) · [TecheNet](https://www.techenet.com/) · [Future Behind](https://www.futurebehind.com/)
- **Reddit**: r/portugal · r/devpt
- **검색으로만**:
  - [ZWAME](https://forum.zwame.pt/) — 이용자 글. 확인 때 최근 글 20개 중 제목에 AI 3개. 첫 화면은 자동 접속이 막히지만 집 회선에서는 피드가 열림. GitHub Actions 에서는 막힘 (HTTP 403)

## 🇵🇱 폴란드

Pepper.pl 이 이 지역에서 가장 빠르다. 무료 AI API 와 한도 변경 글에 "카드 불필요" 여부까지 적는다. 이번 조사에서 Google Vids 25개 행사도 여기서 찾았다. 이미 끝난 행사가 남아 있으니 공식 페이지로 확인한다.

검색어: `darmowe AI`, `AI za darmo`

- **이용자 글 (자동)**: [szmer.info](https://szmer.info/) · [Forum Benchmark.pl](https://forum.benchmark.pl/) · [101010.pl #AI](https://101010.pl/tags/AI) · [mastodon.social #SztucznaInteligencja](https://mastodon.social/tags/SztucznaInteligencja)
- **기사·뉴스레터·도구 소개 (자동)**: [PurePC](https://www.purepc.pl/) · [dobreprogramy](https://www.dobreprogramy.pl/) · [Łowcy Gier](https://lowcygier.pl/) · [Spider's Web](https://spidersweb.pl/) · [AntyWeb](https://antyweb.pl/) · [Niebezpiecznik](https://niebezpiecznik.pl/) · [Tabletowo](https://www.tabletowo.pl/) · [Instalki.pl](https://www.instalki.pl/) · [Android.com.pl](https://android.com.pl/) · [Benchmark.pl](https://www.benchmark.pl/) · [Grafmag](https://grafmag.pl/) · [iMagazine](https://imagazine.pl/) · [CHIP.pl](https://www.chip.pl/) · [Telepolis](https://www.telepolis.pl/) · [Komputer Świat](https://www.komputerswiat.pl/)
- **Reddit**: r/Polska
- **검색으로만**:
  - [Pepper.pl](https://www.pepper.pl/grupa/aplikacje-za-darmo) — 폴란드 할인 커뮤니티의 무료 앱 그룹. 무료 AI API·한도 변경 글이 매우 빠름. 직접 접속은 403
  - [Elektroda](https://www.elektroda.pl/rtvforum/forum524.html) — 전자·IT 게시판의 AI 게시판. robots.txt 를 읽지 못해 수집하지 않음

## 🇨🇿 체코

Živě.cz·Lupa.cz·Root.cz 가 수집된다. Letem světem Applem 의 도구 소개는 광고성 글이 섞여 있다.

검색어: `AI zdarma`, `umělá inteligence zdarma`

- **이용자 글 (자동)**: [mastodonczech.cz #AI](https://mastodonczech.cz/tags/AI) · [mastodon.social #umelainteligence](https://mastodon.social/tags/umelainteligence)
- **기사·뉴스레터·도구 소개 (자동)**: [Root.cz](https://www.root.cz/) · [Root.cz zprávičky](https://www.root.cz/zpravicky/) · [Živě.cz](https://www.zive.cz/) · [Lupa.cz](https://www.lupa.cz/) · [CzechCrunch](https://cc.cz/) · [Svět Androida](https://www.svetandroida.cz/) · [Cnews](https://www.cnews.cz/) · [Diit](https://diit.cz/) · [Smartmania](https://smartmania.cz/) · [Mobilenet](https://mobilenet.cz/)
- **Reddit**: r/czech
- **검색으로만**:
  - [AbcLinuxu](https://www.abclinuxu.cz/) — 소식·기사. 확인 때 최근 글 10개 중 제목에 AI 0개. 첫 화면은 자동 접속이 막히지만 집 회선에서는 피드가 열림. GitHub Actions 에서는 막힘 (HTTP 403)
  - [Webtrh](https://webtrh.cz/) — 웹 제작자·프리랜서 게시판. 피드 없음
  - [itnetwork.cz](https://www.itnetwork.cz/) — 개발 학습 커뮤니티. AI 도구 강좌가 있음. 피드 없음
  - [AI Crunch](https://aicrunch.cz/) — 체코어 AI 뉴스. 피드 없음
  - [Letem světem Applem](https://www.letemsvetemapplem.eu/) — 무료 AI 도구 소개 글이 많음(광고성 글 섞임). robots.txt 가 피드를 금지
  - [PCTuning](https://pctuning.cz/) — 하드웨어 매체·커뮤니티. 피드 없음

## 🇸🇪 스웨덴

SweClockers 와 Flashback 이 수집된다. Computer Sweden 은 검색으로 본다.

검색어: `gratis AI`, `AI gratis verktyg`

- **이용자 글 (자동)**: [Flashback](https://www.flashback.org/) · [SweClockers Forum](https://www.sweclockers.com/forum) · [mastodonsweden.se #AI](https://mastodonsweden.se/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [SweClockers](https://www.sweclockers.com/) · [Swedroid](https://swedroid.se/) · [Feber](https://feber.se/) · [PC för Alla](https://www.pcforalla.se/) · [M3](https://www.m3.se/) · [Breakit](https://www.breakit.se/) · [Teknikveckan](https://teknikveckan.se/)
- **Reddit**: r/sweden · r/Privatekonomi
- **검색으로만**:
  - [Computer Sweden](https://computersweden.se/) — IT 매체. robots.txt 가 피드를 금지, 검색에는 나옴
  - [Adealsweden](https://www.adealsweden.com/) — 할인 모음. 피드 없음
  - [Ny Teknik](https://www.nyteknik.se/) — 기술 매체. 피드 없음

## 🇳🇴 노르웨이

AI 를 KI 라고도 AI 라고도 쓰므로 둘 다 검색한다. Digi.no·Tek.no 가 수집되고, 게시판 Diskusjon.no 는 검색으로 본다.

검색어: `gratis KI`, `gratis AI`

- **이용자 글 (자동)**: [snabelen.no #KI](https://snabelen.no/tags/KI)
- **기사·뉴스레터·도구 소개 (자동)**: [Tek.no](https://www.tek.no/) · [ITavisen](https://itavisen.no/) · [Digi.no](https://www.digi.no/) · [Teknisk Ukeblad](https://www.tu.no/)
- **Reddit**: r/norge · r/norway
- **검색으로만**:
  - [Diskusjon.no](https://www.diskusjon.no/) — 노르웨이 최대 IT 게시판. 직접 접속은 403, 검색에는 나옴
  - [kode24](https://www.kode24.no/) — 개발자 매체. 피드 없음, 검색에는 나옴
  - [NRKbeta](https://nrkbeta.no/) — 공영방송 기술 블로그. robots.txt 가 피드를 금지
  - [Shifter](https://www.shifter.no/) — 스타트업 매체. 피드 없음

## 🇩🇰 덴마크

Datatid TechLife 와 Version2 에 AI 글이 많다. feddit.dk 는 이용자 글이다.

검색어: `gratis AI`, `AI gratis værktøj`

- **이용자 글 (자동)**: [feddit.dk](https://feddit.dk/) · [helvede.net #AI](https://helvede.net/tags/AI) · [expressional.social #AI](https://expressional.social/tags/AI)
- **기사·뉴스레터·도구 소개 (자동)**: [Computerworld DK](https://www.computerworld.dk/) · [Version2](https://www.version2.dk/) · [recordere](https://www.recordere.dk/) · [MereMobil](https://meremobil.dk/) · [Datatid TechLife](https://www.datatid.dk/) · [Komputer for alle](https://komputer.dk/) · [DR Viden](https://www.dr.dk/nyheder/viden) · [TechSavvy](https://techsavvy.media/) · [Newz.dk](https://newz.dk/)
- **Reddit**: r/Denmark
- **검색으로만**:
  - [Amino](https://www.amino.dk/) — 창업자 게시판. robots.txt 가 피드를 금지
  - [HardwareOnline](https://hwt.dk/) — 하드웨어 게시판. 피드 없음

## 🇫🇮 핀란드

io-tech 게시판이 가장 크고 AI 글타래가 있다. "tekoäly" 로 검색한다.

검색어: `ilmainen tekoäly`, `tekoäly ilmaiseksi`

- **이용자 글 (자동)**: [io-tech Forum](https://bbs.io-tech.fi/) · [mementomori.social #tekoäly](https://mementomori.social/tags/teko%C3%A4ly) · [mastodon.social #tekoäly](https://mastodon.social/tags/teko%C3%A4ly)
- **기사·뉴스레터·도구 소개 (자동)**: [AfterDawn](https://fin.afterdawn.com/) · [io-tech](https://www.io-tech.fi/) · [Mobiili.fi](https://mobiili.fi/) · [Yle Teknologia](https://yle.fi/t/18-19274/fi) · [Tekniikan Maailma](https://tekniikanmaailma.fi/) · [Muropaketti](https://muropaketti.com/)
- **Reddit**: r/Finland · r/Suomi
- **검색으로만**:
  - [Suomi24](https://keskustelu.suomi24.fi/) — 핀란드 최대 게시판. 피드 없음
  - [Ohjelmointiputka](https://www.ohjelmointiputka.net/) — 개발 커뮤니티. 피드 없음
  - [Mikrobitti](https://www.mikrobitti.fi/) — IT 매체. 피드가 다른 화면으로 바뀜, 검색에는 나옴

## 🇮🇸 아이슬란드

인구가 적어 AI 커뮤니티도 작다. IT 게시판 Vaktin 이 유일하게 무료 AI API 글이 확인된 곳이다. 나머지는 종합 언론이다.

검색어: `ókeypis gervigreind`, `gervigreind`

- **기사·뉴스레터·도구 소개 (자동)**: [Vísir](https://www.visir.is/) · [mbl.is](https://www.mbl.is/)
- **Reddit**: r/Iceland · r/borgartunsbrask
- **검색으로만**:
  - [Viðskiptablaðið](https://vb.is/) — 기사. 확인 때 최근 글 150개 중 제목에 AI 10개. 첫 화면은 자동 접속이 막히지만 집 회선에서는 피드가 열림. GitHub Actions 에서는 막힘 (HTTP 403)
  - [Vaktin spjallid.is](https://spjall.vaktin.is/) — 아이슬란드 IT 게시판. 무료 AI API 글이 있음. 직접 접속은 403, 검색에는 나옴
  - [Miðeind](https://mideind.is/) — 아이슬란드어 AI 회사. 피드 없음
  - [Ský](https://www.sky.is/) — 아이슬란드 IT 협회. 피드 없음

## 🇷🇴 루마니아

Zona IT·Playtech·Start-up.ro 가 수집된다. Softpedia 게시판은 검색으로 본다.

검색어: `AI gratuit`, `inteligență artificială gratis`

- **이용자 글 (자동)**: [mastodon.social #inteligentaartificiala](https://mastodon.social/tags/inteligentaartificiala)
- **기사·뉴스레터·도구 소개 (자동)**: [Lab501](https://lab501.ro/) · [Go4IT](https://www.go4it.ro/) · [Start-up.ro](https://start-up.ro/) · [Playtech](https://playtech.ro/) · [Zona IT](https://zonait.ro/) · [Arena IT](https://arenait.ro/) · [HotNews](https://hotnews.ro/c/science/tehnologie) · [Gadget.ro](https://www.gadget.ro/) · [Techcafe](https://www.techcafe.ro/) · [GSMLand](https://www.gsmland.ro/)
- **Reddit**: r/programare · r/Romania · r/CasualRO
- **검색으로만**:
  - [Softpedia Forum](https://forum.softpedia.com/) — 루마니아 최대 IT 게시판. 직접 접속은 403, 검색에는 나옴
  - [iDevice.ro](https://www.idevice.ro/) — 기술 매체. 직접 접속은 403, 검색에는 나옴
  - [Mobilissimo](https://www.mobilissimo.ro/) — 기술 매체. 직접 접속은 403, 검색에는 나옴
  - [I LIKE IT (ProTV)](https://yoda.ro/) — 방송사 기술 면. 피드 없음

## 🇭🇺 헝가리

PROHARDVER! 계열(IT café·Mobilarena·LOGOUT)과 HUP 가 수집된다. iPon 기사는 무료 한도 변경을 빨리 다룬다.

검색어: `ingyenes AI`, `ingyenes mesterséges intelligencia`

- **이용자 글 (자동)**: [LOGOUT](https://logout.hu/) · [mastodon.social #mestersegesintelligencia](https://mastodon.social/tags/mestersegesintelligencia)
- **기사·뉴스레터·도구 소개 (자동)**: [HUP](https://hup.hu/) · [Prohardver](https://prohardver.hu/) · [IT café](https://itcafe.hu/) · [Mobilarena](https://mobilarena.hu/) · [HWSW](https://www.hwsw.hu/) · [GS Plus (옛 PC World HU)](https://pcworld.hu/) · [Telex Tech](https://telex.hu/techtud) · [Rakéta](https://raketa.hu/) · [Bitport](https://bitport.hu/) · [Android Portál](https://androidportal.hu/) · [24.hu](https://24.hu/tech/) · [HVG Tech](https://hvg.hu/tudomany) · [Index Tech](https://index.hu/techtud/)
- **Reddit**: r/askhungary · r/hungary · r/programmingHungary
- **검색으로만**:
  - [Gyakori kérdések](https://www.gyakorikerdesek.hu/) — 질문·답변. 무료 이미지 AI 질문이 있음. 피드 없음
  - [iPon Magazin](https://ipon.hu/magazin) — 쇼핑몰 기술 매체. 무료 한도 변경 기사가 빠름. 직접 접속은 403

## 🇬🇷 그리스

Insomnia.gr 가 가장 크지만 검색으로만 볼 수 있다. Techgear·Unboxholics·TheLab.gr 가 수집된다.

검색어: `δωρεάν AI`, `δωρεάν τεχνητή νοημοσύνη`

- **기사·뉴스레터·도구 소개 (자동)**: [TheLab.gr](https://www.thelab.gr/) · [myphone.gr](https://www.myphone.gr/) · [Techgear](https://www.techgear.gr/) · [Unboxholics](https://unboxholics.com/) · [PCsteps](https://www.pcsteps.gr/) · [SecNews](https://www.secnews.gr/) · [Techmaniacs](https://techmaniacs.gr/) · [CNN Greece Tech](https://www.cnn.gr/tech) · [Techit.gr](https://www.techit.gr/) · [Startupper](https://startupper.gr/)
- **Reddit**: r/greece
- **검색으로만**:
  - [Digital Life](https://www.digitallife.gr/) — 기사. 확인 때 최근 글 25개 중 제목에 AI 3개. GitHub Actions 에서는 막힘 (HTTP 403)
  - [Insomnia.gr](https://www.insomnia.gr/) — 그리스 최대 IT 커뮤니티. 직접 접속은 403, 검색에는 아주 잘 나옴
  - [ADSLgr](https://www.adslgr.com/) — 통신·IT 게시판. 직접 접속은 403, 검색에는 나옴
  - [iGuRu](https://iguru.gr/) — 보안·무료 도구 블로그. robots.txt 가 피드를 금지, 검색에는 나옴
  - [Techblog.gr](https://techblog.gr/) — 기술 매체. robots.txt 가 피드를 금지, 검색에는 나옴
  - [OSarena](https://osarena.net/) — 리눅스·오픈소스 커뮤니티. 피드 없음

## 🇸🇰 슬로바키아

체코 조사 중에 확인한 서브레딧만 있다. 체코어 출처를 함께 본다.

검색어: `AI zdarma`, `umělá inteligence zdarma`

- **Reddit**: r/Slovakia

## 🌐 여러 나라

GitHub 의 무료 API 목록이 가장 정확하다. 카드 필요 여부와 한도가 적혀 있고, 바뀔 때마다 커밋이 남는다.

검색어: `free AI`, `free credits`

- **이용자 글 (자동)**: [mastodon.social #FreeAI](https://mastodon.social/tags/FreeAI)
- **기사·뉴스레터·도구 소개 (자동)**: [GitHub mnfst/awesome-free-llm-apis](https://github.com/mnfst/awesome-free-llm-apis) · [GitHub ripienaar/free-for-dev](https://github.com/ripienaar/free-for-dev) · [GitHub amardeeplakshkar/awesome-free-llm-apis](https://github.com/amardeeplakshkar/awesome-free-llm-apis) · [GitHub aipics/free-ai-quotas](https://github.com/aipics/free-ai-quotas) · [GitHub ai-collection/ai-collection](https://github.com/ai-collection/ai-collection)
