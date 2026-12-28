// Other names for the goals of the file, written by hand and keyed by the goal's id. An id that is not here still works with its own names.
//   also  means exactly this goal: may lead to a sure answer
//   ask   touches the goal, but is narrower, wider or something else: only "Did you mean"
//   free  words that change nothing when the goal is named beside them
//   weak  names in the goal's own list that also mean something else: treated like ask
const PLACES = 'cafe; coffee shop; coffeeshop; restaurant; bakery; shop; store; bar; pub; bookshop; bookstore; food truck; gym; salon; hair salon; beauty salon; nail salon; barbershop; barber shop; flower shop; florist; pet shop; corner shop; gift shop; clothing store; clothes shop; ice cream shop; bike shop; record shop; record store; tattoo studio; tattoo shop; chip shop; chippy; pizzeria; pizza place; bed and breakfast; laundromat; car wash; daycare; brewery; bistro; diner; tea room; toy shop; butchers; garage; dance studio; yoga studio; guest house; small business; business; small company; own company; own firm';
const SPORTS = ['football', 'soccer', 'basketball', 'baseball', 'hockey', 'tennis', 'golf', 'rugby', 'cricket', 'volleyball'];
const DAILY = 'exercise; workout; work out; go gym; gym; run; go run; jog; walk; go walk; meditate; read; journal; write; stretch; yoga; do yoga; floss; drink water; make bed; practice; practise; pray; study; push ups; pushups; steps; eat vegetables; train; swim';
const EVERY = ['every day', 'daily', 'every morning', 'every night', 'each day', 'each morning', 'every evening', 'everyday'];
const FIRMS = ['mckinsey', 'bain', 'bcg', 'boston consulting group', 'mbb'];

const split = (text) => text.split(';').map((t) => t.trim()).filter(Boolean);
const pairs = (first, second, join = (a, b) => `${a} ${b}`) => first.flatMap((a) => second.map((b) => join(a, b)));

const HAND = {
  physician: {
    also: 'dr; gp; general practitioner; family doctor; pediatrician; paediatrician; cardiologist; neurologist; dermatologist; psychiatrist; anesthesiologist; anaesthetist; anaesthesiologist; oncologist; radiologist; gynecologist; gynaecologist; obgyn; urologist; pathologist; neurosurgeon; brain surgeon; heart surgeon; plastic surgeon; orthopedic surgeon; trauma surgeon; er doctor; emergency doctor; emergency room doctor; cancer doctor; hospital doctor; junior doctor; childrens doctor; doctor of medicine',
    ask: 'med school; medical school; medicine; medical student; physician assistant; doctors assistant; medic; paramedic; chiropractor; osteopath; mcat; residency; healthcare; chief of surgery; surgery; medical',
    free: 'med medical medicine school hospital clinic save lives uk nhs consultant small children kids',
  },
  'registered-nurse': {
    also: 'icu nurse; er nurse; school nurse; pediatric nurse; paediatric nurse; childrens nurse; psychiatric nurse; mental health nurse; staff nurse; trauma nurse; hospital nurse; travel nurse; surgical nurse; oncology nurse; cancer nurse',
    ask: 'nursing; nursing school; nurse practitioner; midwife; nursing assistant; lpn; cna; nurse anesthetist; crna; nclex; caregiver; healthcare assistant; emt; head nurse',
    free: 'nursing school hospital degree ward patients clinic nhs childrens',
  },
  dentist: { also: 'own dental practice; dental practice; childrens dentist; pediatric dentist', ask: 'orthodontist; dental school; dental hygienist; dental nurse; dental assistant; dental; teeth; oral surgeon', free: 'dental school practice clinic have' },
  veterinarian: { also: 'veterinary surgeon; veterinary doctor; horse vet; equine vet; zoo vet; small animal vet; animal surgeon; vet for animals; vet for horses; vet for dogs', ask: 'vet school; vet tech; vet nurse; vet assistant; veterinary; zookeeper; zoo; animals; animal; animal shelter; dog trainer; wildlife', free: 'school practice clinic animals veterinary' },
  pharmacist: { also: 'dispensing chemist; community pharmacist; hospital pharmacist; clinical pharmacist; doctor of pharmacy; pharm d', ask: 'pharmacy; pharmacy school; pharmacy technician; pharmacy tech; chemist; pharmacology; drugstore', free: 'pharmacy school hospital' },
  'clinical-psychologist': { also: 'psyd; child psychologist; licensed psychologist; doctorate in clinical psychology', ask: 'therapist; psychotherapist; counselor; counsellor; psychology; psychoanalyst; life coach; mental health; shrink; forensic psychologist; sports psychologist; neuropsychologist', free: 'psychology practice doctorate degree psyd' },
  lawyer: {
    also: 'advocate; attorney at law; trial lawyer; defense lawyer; defence lawyer; criminal lawyer; criminal defense lawyer; criminal defense attorney; defense attorney; public defender; immigration lawyer; immigration attorney; corporate lawyer; divorce lawyer; family lawyer; civil rights lawyer; human rights lawyer; environmental lawyer; entertainment lawyer; tax lawyer; prosecutor; litigator; practice law; practise law',
    ask: 'law; law school; bar exam; pass the bar; the bar; law firm; judge; paralegal; legal; legal secretary; patent attorney; patent lawyer; notary; district attorney; supreme court; lsat; magistrate; court; law degree',
    free: 'law school firm court degree',
  },
  'certified-public-accountant': { also: 'cpa exam; cpa license; cpa licence; licensed accountant; certified accountant', ask: 'accountant; accounting; bookkeeper; chartered accountant; auditor; big 4; deloitte; kpmg; pwc; ernst young; tax advisor; tax accountant; tax preparer; acca; cfa; cfo', free: 'pass accounting exam license licence' },
  actuary: { also: 'actuarial exams; actuarial exam; actuarial career; insurance actuary; qualified actuary', ask: 'actuarial; actuarial science; insurance; underwriter; risk analyst', free: 'pass exams insurance fsa asa fellow', weak: 'FSA; ASA; ACAS; FCAS' },
  architect: { also: 'licensed architect; registered architect; own architecture firm; own architecture practice; building architect', ask: 'architecture; architecture school; landscape architect; software architect; solutions architect; naval architect; interior designer; interior design; urban planner; draftsman; design house; design buildings', free: 'architecture school firm practice design buildings build houses have' },
  'professional-engineer': { also: 'pe license; pe licence; pe exam; pass the pe exam; registered engineer; licensed civil engineer', ask: 'engineer; engineering; mechanical engineer; electrical engineer; chemical engineer; structural engineer; aerospace engineer; industrial engineer; chartered engineer; environmental engineer; biomedical engineer; nuclear engineer; robotics engineer; build bridges; bridges', free: 'pass civil engineering build bridges roads', weak: 'PE' },
  'airline-pilot': {
    also: 'commercial pilot; commercial airline pilot; airline captain; airline first officer; jet pilot airline; fly for an airline; fly for airline; fly airliners; fly passenger planes; fly commercial planes; fly commercial jets; fly commercial; cargo pilot; boeing pilot; airbus pilot; pilot for delta; pilot for united; pilot for lufthansa; captain at an airline',
    ask: 'fly; flying; plane; planes; airplane; airplanes; aeroplane; aeroplanes; jet; jets; flying lessons; private pilot; pilot license; pilot licence; pilots license; pilots licence; fighter pilot; helicopter; helicopters; helicopter pilot; drone pilot; aviation; flight school; airline; bush pilot; cockpit; learn to fly',
    free: 'commercial airline airlines big jets planes passenger flight school delta united lufthansa fly', weak: 'captain; first officer',
  },
  'public-school-teacher': {
    also: `schoolteacher; elementary teacher; elementary school teacher; primary school teacher; primary teacher; secondary school teacher; secondary teacher; high school teacher; middle school teacher; grade school teacher; kindergarten teacher; special education teacher; special ed teacher; gym teacher; pe teacher; ${['math', 'maths', 'science', 'english', 'history', 'physics', 'chemistry', 'biology', 'spanish', 'french', 'german', 'geography', 'art'].flatMap((s) => [`${s} teacher`, `teach ${s} high school`, `teach ${s} middle school`, `teach ${s} school`]).join('; ')}; teach high school; teach middle school; teach elementary school; teach primary school; teach public school; teach at a school; teach kindergarten; teach first grade; teach second grade; teach third grade; teach fourth grade; teach fifth grade; teaching job; teaching career`,
    ask: 'teach; teaching; teaching assistant; education; principal; head teacher; headteacher; tutor; music teacher; yoga teacher; driving teacher; driving instructor; teach english abroad; teach english; preschool teacher; substitute teacher; college teacher; work with kids; work with children; dance teacher; drama teacher; tefl',
    free: 'school public primary secondary elementary high kids children teach',
  },
  electrician: { also: 'licensed electrician; master electrician; electricians license; electrician license; electrician licence; sparky; union electrician; qualified electrician', ask: 'electrical; electrician apprentice; apprentice electrician; electrical apprenticeship; lineman; electronics; electricity; electrical contractor; trade; apprenticeship', free: 'license licence union' },
  'air-traffic-controller': { also: 'air traffic control; atc; faa controller; control tower; airport tower; tower controller; air controller; work in the control tower; work in air traffic control', ask: 'air traffic; airport; flight dispatcher; radar; faa; tower; guide planes; direct planes; talk to pilots', free: 'faa airport tower planes hired by job', weak: 'controller' },
  'police-officer': {
    also: 'police constable; constable; join the police; join police; join the police force; police force; nypd officer; nypd cop; lapd officer; lapd cop; join the nypd; join the lapd; state trooper; patrol officer; beat cop; bobby; police woman; police man; law enforcement officer',
    ask: 'police; detective; sheriff; fbi; cia; swat; law enforcement; police dispatcher; prison guard; correctional officer; security guard; deputy; investigator; private investigator; crime scene investigator; border patrol; secret service; customs officer; nypd; lapd; military police; police academy; join the police academy',
    free: 'police force nypd lapd street catch criminals bad guys fight crime',
  },
  'professor-science': {
    also: `${['physics', 'chemistry', 'biology', 'math', 'maths', 'mathematics', 'computer science', 'engineering', 'neuroscience', 'astronomy', 'geology', 'biochemistry', 'science'].flatMap((s) => [`${s} professor`, `tenure ${s}`, `tenured ${s}`]).join('; ')}; run research lab; own research lab; own lab university; principal investigator`,
    ask: 'professor; tenure; tenured; tenure track; university professor; college professor; phd; doctorate; postdoc; scientist; science; physicist; biologist; chemist; mathematician; researcher; research; lecturer; academic; academia; nobel prize; nobel; astronomer; astrophysicist; marine biologist; teach university; teach college; neuroscientist; economics professor',
    free: 'university college tenure track tenured job research lab phd run', weak: 'professor; tenure-track professor; university researcher; academic scientist',
  },
  'professor-humanities': {
    also: `${['history', 'english', 'literature', 'philosophy', 'classics', 'art history', 'theology', 'linguistics', 'humanities', 'religious studies'].flatMap((s) => [`${s} professor`, `tenure ${s}`, `tenured ${s}`]).join('; ')}`,
    ask: 'professor; tenure; tenured; tenure track; university professor; college professor; phd history; phd philosophy; phd english; phd literature; phd humanities; phd; doctorate; doctorate history; doctorate philosophy; historian; history; philosopher; philosophy; humanities; archaeologist; linguist; literature; lecturer; academic; academia; art historian; teach university; teach college; anthropologist; curator',
    free: 'university college tenure track tenured job phd teach',
  },
  'software-engineer': {
    also: `software dev; swe; sde; ${['full stack', 'fullstack', 'frontend', 'front end', 'backend', 'back end', 'web', 'website', 'java', 'python', 'javascript', 'ios', 'android', 'mobile', 'mobile app', 'professional'].flatMap((s) => [`${s} developer`, `${s} dev`]).join('; ')}; software engineering job; programming job; coding job; dev job; developer job; computer programmer; code for a living; coding for a living; software programmer`,
    ask: 'code; coding; learn to code; programming; learn programming; python; javascript; java; computer science; computer scientist; developer; google; facebook; faang; big tech; tech; tech job; app; apps; cto; hacker; website; bootcamp; devops; cybersecurity; microsoft; apple; engineer; silicon valley; product manager; ux designer; it job',
    free: 'job google faang big tech company code coding computer science remote',
  },
  'quant-data-scientist': {
    also: 'data science job; data science career; quant hedge fund; quant researcher; quant analyst; ml researcher; machine learning engineer; ml engineer; machine learning scientist; ai researcher; ml scientist',
    ask: 'data; data science; data analyst; data engineer; analytics; machine learning; ai; ai research; artificial intelligence; hedge fund; statistics; quant trader; trading firm; jane street; citadel; two sigma; openai; deepmind; ai engineer; big data; wall street; deep learning',
    free: 'data science hedge fund wall street job tech company',
  },
  'vc-founder': {
    also: 'start startup; start start up; found startup; found start up; launch startup; launch start up; build startup; create startup; own startup; start tech company; found tech company; build tech company; start own startup; tech entrepreneur; startup entrepreneur; raise venture capital; raise vc money; raise vc funding; get vc funding; venture capital for startup; y combinator startup; y combinator; sell startup; billion dollar startup; billion dollar company; unicorn startup; startup ceo',
    ask: 'startup; start up; entrepreneur; venture capitalist; venture capital; vc; invent; invention; inventor; ceo; company; investors; angel investor; accelerator; ipo; tech company; unicorn; funding',
    free: 'tech successful venture capital startup build raise money for company sell unicorn',
  },
  'small-business-owner': {
    also: [...pairs(['open', 'own', 'run', 'start', 'set up', 'have own', 'launch', 'found'], split(PLACES)).filter((n) => !/^found (?!small)/.test(n)), 'business owner', 'shop owner', 'cafe owner', 'restaurant owner', 'own boss', 'work for myself', 'start own company', 'self employed'].join('; '),
    ask: `${PLACES}; etsy; dropshipping; ebay; freelance; freelancer; landlord; hotel; franchise; brand; clothing brand; side hustle; sell; ecommerce; entrepreneur; company; online store; online shop; airbnb; farm; business`,
    free: 'have own small little quit job leave town village small successful with friend friends wife husband sister brother',
  },
  novelist: {
    also: 'fiction writer; fantasy writer; crime writer; horror writer; romance writer; science fiction writer; sci fi writer; fantasy author; crime author; horror author; romance author; sci fi author; bestselling author; best selling author; publish novel; publish a novel; sell novel; novel published; published novelist; published writer; professional writer; full time writer; novel writer; book author; write fiction; write fantasy novels; publish novels; write novels for a living',
    ask: 'write; writing; poet; poetry; screenwriter; screenplay; scriptwriter; script; tv writer; television writer; bestseller; best seller; publish; publisher; publish a book; book published; book deal; write a novel; novel; songwriter; songs; editor; copywriter; technical writer; playwright; literary agent; ghostwriter; short story; short stories; childrens book; cookbook; comic; comics; murder mystery; book',
    free: 'novels books fiction for living write fantasy horror romance famous',
  },
  musician: {
    also: 'pop star; popstar; rockstar; rapper; opera singer; jazz singer; pop singer; country singer; singer songwriter; guitarist; pianist; concert pianist; drummer; jazz drummer; bassist; cellist; concert violinist; flautist; trumpeter; saxophonist; jazz musician; classical musician; session musician; play orchestra; symphony orchestra; record deal; live from music; living from music; living with music; music career; play in a band; play band; play guitar band; play drums band; play bass band; lead singer; recording artist; sing professionally; sing for a living; play music for a living',
    ask: 'music; guitar; piano; violin; drums; cello; bass; sing; singing; song; songs; dj; grammy; album; composer; conductor; orchestra; music teacher; band; ukulele; saxophone; flute; trumpet; choir; opera; songwriter; spotify; concert; eurovision; start band; join band',
    free: 'music make living from play famous world touring', weak: 'band',
  },
  actor: {
    also: 'film star; hollywood actor; hollywood actress; hollywood star; broadway actor; broadway actress; broadway star; act on broadway; act broadway; tv actor; television actor; theatre actor; theater actor; theatre actress; acting career; act for a living; act in movies; act movie; act film; star in a movie; star movie; star film; star movies; act on stage; act theatre; act theater; act on tv; role in a movie; movie role; film role; stage actress',
    ask: 'act; acting; voice actor; voice over; stand up comedian; comedian; comedy; stuntman; stunt; model; oscar; oscars; emmy; drama school; broadway; theatre; theater; hollywood; tv; television; netflix; drama; stage; movie; movies',
    free: 'movie film hollywood role theatre theater stage famous tv',
  },
  'film-director': {
    also: 'direct movies; direct movie; direct film; direct feature film; direct feature; documentary filmmaker; documentary director; film maker; movie maker; indie filmmaker; independent filmmaker; hollywood director; make movies; make films; make documentaries; make feature films; direct documentaries',
    ask: 'director; film; films; movie; movies; short film; make a movie; make a film; documentary; cinematographer; cameraman; camera operator; film school; film critic; film producer; movie producer; cinema; screenwriter; creative director; theatre director; direct; film editor; hollywood; animator; animation',
    free: 'movie movies film films hollywood documentary documentaries',
  },
  'pro-athlete': {
    also: `pro athlete; professional sportsman; footballer; pro footballer; professional footballer; nhl player; mlb player; mls player; wnba player; play nba; play nfl; play mlb; play nhl; play wnba; play premier league; premier league footballer; drafted nba; drafted nfl; drafted by nba; drafted by nfl; major leagues; play major leagues; play major league; nfl quarterback; professional boxer; pro boxer; ufc fighter; cricketer; professional golfer; pro golfer; professional cyclist; ${SPORTS.flatMap((s) => [`professional ${s} player`, `pro ${s} player`, `professional ${s}`, `pro ${s}`, `${s} player`, `${s} pro`]).join('; ')}`,
    ask: `athlete; olympics; olympic; gold medal; olympian; sports; sport; ${SPORTS.join('; ')}; swimmer; gymnast; boxer; wimbledon; world cup; super bowl; coach; personal trainer; athletic scholarship; esports; race car driver; formula 1; jockey; wrestler; nba; nfl; runner; pro`,
    free: 'play make nba nfl league drafted major sports',
  },
  'chess-grandmaster': { also: 'gm chess; gm title; grandmaster title; chess gm; grandmaster chess; grand master chess; professional chess player; pro chess player; chess pro; play chess professionally', ask: 'chess; chess player; world chess champion; chess champion; elo; fide; international master; grand master', free: 'chess title', weak: 'GM' },
  'video-creator': {
    also: 'youtube star; youtube creator; famous youtuber; youtube famous; twitch streamer; full time twitch; full time youtube; tiktok star; tiktok famous; tik tok famous; tik toker; tiktok creator; instagram influencer; instagram famous; social media influencer; social media star; live off youtube; living youtube; living on youtube; living from youtube; living twitch; make money on youtube; subscribers youtube; # subscribers; # k subscribers; # million subscribers; million subscribers; vlogger; travel vlogger; video blogger; gaming youtuber',
    ask: 'youtube; youtube channel; podcast; podcaster; viral; twitch; tiktok; instagram; followers; subscribers; stream; blogger; video editor; photographer; videos; video; social media; vlog; onlyfans; channel',
    free: 'youtube channel make living twitch tiktok instagram videos k million',
  },
  journalist: {
    also: 'investigative journalist; investigative reporter; foreign correspondent; war correspondent; war reporter; sports journalist; sports reporter; news reporter; tv reporter; political journalist; music journalist; freelance journalist; newspaper reporter; work for a newspaper; work for newspaper; work newspaper; write for a newspaper; write for newspaper; write for the new york times; write for new york times; new york times journalist; bbc journalist; bbc reporter; news presenter; newsreader; tv news anchor; journalism career; broadcast journalist',
    ask: 'journalism; news; newspaper; new york times; bbc; cnn; magazine; blog; blogger; columnist; press; weather presenter; tv presenter; radio host; radio presenter; presenter; media; photojournalist; commentator; anchor; copywriter',
    free: 'news newspaper tv write for bbc cnn',
  },
  'game-developer': {
    also: 'game dev; video game developer; video game designer; videogame developer; games developer; games designer; game maker; make games; design video games; design games; develop games; develop video games; indie game dev; indie game developer; indie dev; make indie games; make indie game; make own game; make own video game; make video game; create video games; create video game; program games; code games; making games; work in the games industry; work in the game industry',
    ask: 'game; games; gamer; pro gamer; video games; video game; game tester; esports; board game; board games; nintendo; unity; roblox; minecraft; game studio; game design; gaming',
    free: 'video indie own games nintendo work for living',
  },
  'member-of-congress': {
    also: 'run for congress; elected congress; elected to congress; seat in congress; win seat congress; serve in congress; us senator; united states senator; elected senate; run for senate; run for the senate; seat senate; seat in the senate; house of representatives; seat house of representatives; seat in the house of representatives; us representative; us congressman; congressperson; congress member; member of the senate',
    ask: 'congress; senate; politics; elected; election; run for office; office; president; president of the united states; governor; mayor; city council; vice president; white house; state senator; ambassador; diplomat; political career; politician',
    free: 'win seat elected us united states american first', weak: 'representative; politician; senator',
  },
  'member-of-parliament': {
    also: 'labour mp; tory mp; conservative mp; green mp; lib dem mp; backbench mp; elected parliament; elected to parliament; seat in parliament; win seat parliament; stand for parliament; run for parliament; sit in parliament; seat house of commons; elected house of commons; member of the house of commons; parliamentarian',
    ask: 'parliament; prime minister; politics; councillor; local councillor; house of lords; downing street; westminster; minister; elected; election; bundestag; european parliament; mep; political career; politician',
    free: 'win seat elected uk british stand', weak: 'politician',
  },
  astronaut: {
    also: 'go into space; travel to space; travel into space; travel space; fly to space; fly into space; fly space; outer space; go to the moon; walk on the moon; fly to the moon; land on the moon; go to the space station; international space station; fly to the international space station; live on the space station; esa astronaut; spacewalk; spaceman; spacewoman; fly the space shuttle; see earth from space; orbit the earth',
    ask: 'space; nasa; mars; moon; rocket; rocket scientist; spacex; space tourist; astronomer; space engineer; space station; aerospace; go to mars; walk on mars; first person on mars',
    free: 'space nasa esa first',
  },
  'management-consultant': {
    also: `${FIRMS.flatMap((f) => [`${f} consultant`, `work ${f}`, `job ${f}`, `offer ${f}`, `offer from ${f}`, `get into ${f}`, `into ${f}`, `hired by ${f}`]).join('; ')}; strategy consulting; management consulting; strategy consulting job`,
    ask: 'consultant; consulting; accenture; business consultant; it consultant; consultancy; investment banker; financial advisor; mba; bain; bcg; consulting firm; private equity; investment banking; goldman sachs; wall street',
    free: 'land job offer top firm', weak: 'consultant',
  },
  'marathon-sub4': {
    also: 'marathon under 4 hours; marathon less than 4 hours; marathon less 4 hours; marathon below 4 hours; marathon sub 4; sub 4 marathon; sub 4 hour marathon; marathon faster than 4 hours; break 4 hours marathon; marathon 4 hours; 42 km under 4 hours; 42 km less than 4 hours; 26 2 miles under 4 hours; marathon below 4 00; marathon under 4 00; marathon sub 4 hours',
    ask: 'marathon; half marathon; ultramarathon; ultra marathon; ironman; triathlon; 5 k; 10 k; run; running; jog; race; qualify for boston; marathon runner',
    free: 'run finish complete time first berlin london paris boston chicago tokyo new york 42 km 26 2 miles hour hours',
    weak: 'marathon; run a marathon',
  },
  'speak-japanese': {
    also: 'fluent japanese; fluent in japanese; japanese fluently; speak fluent japanese; master japanese; understand japanese; read japanese; study japanese; know japanese; converse in japanese; conversation in japanese; jlpt n 1; jlpt; pass the jlpt',
    ask: 'japanese; language; languages; fluent; bilingual; polyglot; spanish; french; german; italian; chinese; mandarin; cantonese; korean; arabic; russian; portuguese; hindi; dutch; swedish; turkish; polish; greek; latin; english; sign language; translator; interpreter; duolingo; japan; kanji; anime; manga; irish; welsh; hebrew; vietnamese; thai; norwegian; danish; finnish; ukrainian',
    free: 'learn speak fluent fluently read write hold pass conversation basic language', weak: 'learn a language; speak chinese; speak spanish; become fluent',
  },
  'form-habit': {
    also: [...pairs(split(DAILY), EVERY), 'build habit', 'build daily habit', 'build good habits', 'new habit', 'good habits', 'start habit', 'keep habit', 'stick to habit', 'make a habit', 'daily routine', 'morning routine', 'stick to routine', 'stick to a morning routine', 'drink enough water', '# steps a day', '# steps day', 'eat vegetables every day'].join('; '),
    ask: 'habit; habits; routine; every day; daily; every morning; gym; exercise; workout; work out; discipline; disciplined; wake up early; wake up; get up early; read more; read books; meditation; meditate; yoga; water; sleep; screen time; procrastinating; productive; organized; organised; in shape; shape; journal; consistent; steps; floss; less phone; stop scrolling',
    free: 'build new good stick minutes before bed more # hour half',
  },
  'lose-weight': {
    also: 'lose # kilos; lose # pounds; lose # stone; lose stone; lose kilos; lose pounds; lose fat; lose body fat; lose belly fat; lose belly; weight loss; lose baby weight; slim down; get slimmer; shed # pounds; shed pounds; shed weight; drop # pounds; drop # kilos; drop weight; drop # dress sizes; drop dress sizes; healthy weight; reach a healthy weight; weigh less; rid of belly; fit old jeans; fit into old jeans; fit into jeans',
    ask: 'weight; thin; skinny; slim; fat; belly; calories; bmi; overweight; fit; get fit; eat healthy; eat healthier; eat better; six pack; abs; muscle; gain weight; kilos; pounds; jeans; summer body; beach body; keto; fasting; diet; go on a diet; lose wait',
    free: '# summer before by june july january christmas wedding belly fat healthy weight body year months month', weak: 'diet',
  },
  'save-money': {
    also: 'save up; save more; save more money; save # dollars; save # euros; save # pounds; save # k; save # thousand; save # ; save deposit; save for a deposit; save for deposit; save for a car; save for car; save for a trip; save for trip; save for a holiday; save for holiday; save for down payment; save for a down payment; save for a home; save for a flat; save for an apartment; save for a wedding; build up savings; put money aside; set money aside; put money away; emergency savings; rainy day fund; # months of expenses; # months expenses; # months savings; save every month',
    ask: 'money; savings; budget; spend less; stop spending; spending; retire; retirement; pension; buy a house; buy a home; house; home; deposit; frugal; afford; bills; salary; raise; earn more; fund',
    free: 'money up every month bank for deposit flat house apartment home # dollars euros pounds more',
  },
  'quit-smoking': {
    also: 'quit cigarettes; stop cigarettes; give up smoking; quit tobacco; give up tobacco; non smoker; nonsmoker; smoke free; never smoke again; not smoke anymore; not smoke any more; kick smoking; kick cigarettes; quit cigs; give up cigs; give up fags; no more cigarettes; no more smoking; get off cigarettes; off cigarettes',
    ask: 'smoking; smoke; smoke less; cigarette; cigarettes; cigar; vape; vaping; quit vaping; nicotine; tobacco; weed; smoker; cigs',
    free: 'good for forever cigarettes smoking habit completely finally',
  },
  'finish-online-course': {
    also: 'finish online class; complete online class; finish coursera course; complete coursera course; finish edx course; complete edx course; finish udemy course; complete udemy course; complete course online; finish course online; finish mooc; complete mooc; coursera certificate; online certificate; online certification; complete online course; pass online course; finish cs 50; complete cs 50; complete course coursera; complete course edx; complete course udemy',
    ask: 'online; course; courses; certificate; certification; degree; online degree; bachelor; masters; mba; finish college; college; graduate; ged; diploma; udemy; coursera; edx; khan academy; bootcamp; study; university; class; exam; finish school; high school; learn; harvard; stanford; mit; scholarship',
    free: 'free finish complete online coursera edx udemy signed up started', weak: 'online course',
  },
  'write-book-draft': {
    also: 'write my book; write own book; finish writing book; finish writing novel; finish book draft; finish first draft; first draft; first draft book; first draft novel; complete novel draft; complete first draft; novel draft; book draft; write novel # days; write novel month; write # words; write # words november; write autobiography; write life story; book written; finish novel; write novel november',
    ask: 'book; novel; draft; memoir; autobiography; manuscript; write; writing; write a novel; words; childrens book; cookbook; dissertation; thesis; murder mystery; publish a book; bestseller; short story; write memoir; write memoirs',
    free: 'finish first draft book novel november month words write own whole',
  },
};

/** Words that are right as they stand, although a goal's name is one or two letters away. */
export const REAL = new Set('waiter waitress baker banker layer farmer former dancer docker factor tractor porter sailor tailor purse curse horse pivot pilots writers write writes writing painter printer trainer trader leader reader rider runner racer player prayer singer finger ginger single signer designer resigner major mayor manor tutor motor author another other mother father brother coach couch count court courts cook cooks book books look band bank bond brand grand stand space spice speak spear spare smoke smoking joking stroke strike weight eight height weigh night light right fight house horse mouse course coarse source nurse nurses nursery marathon money monkey honey model medal metal mental dental rental gentle pentest senior sensor censor center centre dentist dentists tourist terrorist artist florist chemist optimist scientist sciences science silence police policy polite politics office officer offices offer coffee toffee movie movies moving move cover lover driver diver river giver teacher preacher teaches reach peach beach bench bitch pitcher butcher actors actor acting action auction fiction faction director directors doctor doctors lawyers lawyer dancers cancer cancers career carer career founder pounder flounder rounder hunter counter consultants consultant accountant accounting account congress progress express program programs programme programmer journal journals journey journeys japan japanese learn earn yearn clean lean lender gender render sender vendor tender fender builder building guilder guild boulder holder golden garden gardener warden editor auditor creditor director plumber number lumber member remember december chef chess cheese chest chase cheap start star stars stair store story storm stone stage state steak smart apart party part parent patent patient potent payment print point paint plant plane planes planet plans place palace player playing praying saying staying paying engine engineer ranger manager danger anger hanger singer stronger longer hotel hostel motel novel navel travel gravel level model lose loose close nose rose hose loss boss moss toss quit quiet quite quilt quick guide guild gulf golf wolf self shelf salon saloon talon colon colony company accompany comedy remedy comet comic comics topic topical tropical logical locksmith goldsmith blacksmith skater water waters later rater hater eater theater theatre heater cheater sweater weather leather feather breather piper paper caper taper tiger timer miner minor mirror junior union onion opinion million billion trillion ballet bullet wallet mallet valet barista minister sister master mister matter batter better letter litter bitter butter mattress actress address waitress empress racer rancher archer marcher butler hustler wrestler bowler bowling boxing boxer baxter astronomer astrology astrologer psychic physics physical physicist physicists musical musicals music magic magician musician logician politician optician beautician technician electronic electronics election elected electric electrical mechanic mechanical chemical clinical critical cynical medical radical surgeon sturgeon surgery sergeant servant merchant marchant pharmacy farm farms arm army'.split(' '));

const cache = new Map();
/** What is known by hand about a goal, or null. @returns {{also:string[], ask:string[], free:string[], weak:string[]}|null} */
export function knownAbout(id) {
  if (!Object.hasOwn(HAND, id)) return null;
  if (!cache.has(id)) { const { also = '', ask = '', free = '', weak = '' } = HAND[id]; cache.set(id, Object.freeze({ also: split(also), ask: split(ask), free: free.split(' ').filter(Boolean), weak: split(weak) })); }
  return cache.get(id);
}
