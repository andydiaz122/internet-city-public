// Words that point to nobody. Whoever takes a text to somebody else may keep these; every other word in it could be a name, a
// place, a firm or a detail by which one is recognised. The list was drawn from what the city's own people say and from what
// situations are usually about, and words of health, faith and origin were taken out by hand. A word that is missing here is
// taken for a detail: that costs a little colour, and the other way round would cost somebody their privacy.
export const ORDINARY = new Set(`
  worry worries able about above absolutely accept accepted according account across actually ad admit admits admitted advert advice affair afraid after afternoon again against agency ago agree agreed agreement ah ahead all allowed
  almost alone along aloud already also although always am among amount an and angry announce announcement another answer answered answers any anybody anyone anything anyway apart apartment apologise apologize apology
  application applied apply applying appointment appraisal approach are aren't argue argued argument around arrange arrangement arrive arrived as ashamed ask asked asks asleep assessment assistant at attack attend
  attending attention audience aunt autumn available avoid away awkward back bad badly bake bakery balcony bank banker bar base bathroom be beat because bedroom been before began begin beginning begun behave behaviour
  behind being believe below bench beside best best-man better between big bill bills bit blame blamed body book books boring born borrow borrowed boss bosses both bothers bottom bought boundary box branch brave break
  break-up breaking breaks bride bridesmaid brief briefly bring brings broke broken brother brought budget build builder building builds built bullied bully bullying burn bus business busy but button buy buyer buying buys
  by bye cafe calendar call called calls calm came can can't cancel cancelled candidate cannot card cards care cared career careful carried carries carry cars case cash catch causes celebrate certain certificate chair
  chairs chance change changed changes charge chat cheaper cheat cheated cheating check cheers chief child children choice choir choose city class clean cleaning clear clearly client clients clock close closed closes
  closing club coach coat coffee cold colleague colleagues collect come comes comfortable coming comment committee common company complain complained complaint complaints complicated computer concern concerned condition
  confess confession confident conflict confused contains contract contractor control conversation convince cook cool cope corner cost costs could couldn't count counter country counts couple course court cousin cover
  criticise criticism cross crowd cry cup curious customer customers cut cv dad daily data date dates dating daughter day days dead deadline deal dealing dear death debts decide decided decides decision declined deep
  defence defend definite definition degree delivery department depends deposit describe deserve desk did didn't die died different difficult dinner directly director disagree disagreement disappointed discuss discussion
  dismissal divorce do doctor documents dodge does doesn't doing don't done dont door doors doubt down draws dreading dream dress drink drinks drive drop dry due during duties duty each early earn ease easier easy eat
  eating edge effort eight either electrician else elsewhere embarrassed embarrassing employee employees employer empty encourage end end-of-year ends engaged enough entry-level equal error especially essay even evening
  evenings event ever every everybody everyone everything ex exactly exam examination examiner examining example examples exams excited excuse expect expected expensive experience explain explaining explains explanation
  extension extra eyes face face-to-face fact fail failed fair fall falls family far farm fast faster father fault favour favourite fear fee feedback feel feeling feelings feels feet felt few fiance field fight figure
  figures file fill final finally find finds fine finger finish finished fired firm firms first first-time five fix fixed flat flatmate floor folder follow follow-up followed following food foot for foreign forgive forgot
  form formal former forty forward found four fourth free freelance friend friendly friends friendship from front full full-time funny future gap gaps garden gave general get get-together gets getting gift girl give given
  gives giving glad go goal godfather godmother goes going gone good got grade grandfather grandmother grandparents grateful great greet grew groom ground group grow grown grown-up guess guest guests guilty habit had
  hadn't half hall hallway hand handed handing handle handover hands happen happened happens happily happy harass harassed harasses harassing harassment hard harder hardest has hasn't hate hated have haven't he he'd he'll
  he's head hear heard hears heart heating heavy held hello help helped helpful helping helps her here herself hidden high him himself hire hired hiring his hold holding holds holiday holidays home honest honestly hope
  hopefully host hotel hour hours house household housemate how however hr human humiliated hundred hurry hurt husband i'd i'll i'm i've idea ideal ideas if ignore ignored ignores impolite important improve in in-laws
  increase inform informed inherit inside insist insisted instead insulted insults insurance interest interested interrupt interrupted interrupts interview interviewer interviewers interviews into introduce introduced
  introduction invitation invite invited invoice involved is isn't issue issues it it's item its itself jealous job jobs join joined joke jokes judge just keep keeping keeps kept key keys kids kind kindly kiss kitchen knew
  knock know known knows laid landlady landlord large last late lately later laugh laughs law lawyer lay lead leader leading leans learn learned learning learnt lease least leave leaves leaving lecturer left lend lent less
  let let's lets letter letters letting licence lie lied lies life lift lifts light lights like liked likes limit limits line line-manager lines list listen listened listening listens lists little live lived loan local
  lock lonely long longer look looked looking looks lose loses loss lost lot lots loud love loved lovely lover lover's loves loving low lower luck lunch lying machine made main maintenance make makes making man manage
  management manager managers managing many mark market marriage married match mates matter may maybe me meal mean means meant measure measured measuring mechanic meet meeting meetings mention mentioned message microphone
  middle might mind mine minute minutes miss mistake mistakes model mom moment moments money month monthly months more morning most mother move moved moving much mum music must my myself name named names naturally nature
  near neck need needed needs neighbor neighbors neighbour neighbourhood neighbours nephew nervous neutral never new news next nice nicely niece night nights nine no nobody nod nods noise noisy none normal not nothing
  notice noticed now number nurse object obviously occurs of off offended offer offered offering offers office official officials often oh ok okay old older on once one ones only open opened opening opens opinion
  opportunity opposite or oral order organise other others otherwise ourselves out outside over overtime owe owed owing own owner pace page pages paid pain pair panel paper papers pardon parent parents park parking part
  part-time partner partners parts party pass past patience patient pause pay pay-rise paying payment payments pays peace pen people per performance perhaps permission person personal persuade phone pick picks piece pity
  place places plain plan planned planning plans plate play played player plays plead please pleased plumber point points polite politely poor position possible post postpone poured power practical practice practise
  practising praise praises prefer prepare prepared present presentation presenting presents press pressure pretend pretty previous price pride principal private probably problem problems professor program project projects
  promise promised promises promotion properly proposal propose proposes protect proud prove pub public punctual pushes put puts qualification qualifications quarrel question questions quick quiet quietly quit quite
  quitting rain raise raises range rather reach react reaction read reader reading ready real really reason reasonable reasons recently receptionist recruiter reference references refund refuse refused refusing regret
  reject rejected relationship relative relatives relax relaxed relief rely remains remember remind renew renewal rent rented renting repair repaired repairs repay repeat repeats replace replacement reply report reported
  reporting request resign resignation resigned resolve resources respect respond response responsible rest restaurant result results resume retired retirement return review rich ride right rights ring rings rise risk road
  role roof room roommate rough round row rubbish rude rule rumour run running runs sad safe said salary same sat save saving savings say saying says scared scene schedule school scream screen seat seating second seconds
  secret sector see seem seen sees self sell seller selling send senior sense sent sentence sentences separate separated separation serious seriously service set settle seven several shall shame share shared sharing sharp
  she she'd she'll she's shift shifts shop shopkeeper shops short shot should shouldn't shouted shouting shouts show shown shows shut shy side sides sign signed signs silence silent simple since sing single sister sit sits
  sitting situation six skill skills sleep sleepover slides slow slowly small smart smell smile snow so social soft sold solve some somebody somehow something sometimes somewhere son song songs sons soon sorry sort sound
  sounds soup speak speaking speaks speech spell spend spent spoke spot spring staff stage stages stairs stairwell stand standing stands start started starting starts startup state station stay stayed stays step steps
  stick still stood stop stopped stops store story stranger strangers street strength strengths stressful strict strike strong stubborn stuck student students studio study stuff stupid style subject successor such suggest
  suggestion suit sum summer supervise supervisor support supposed sure surprise surprised sweet table take taken takeover takes taking-over talent talk talking talks tall tap task tasks taste teach teacher teacher's
  teachers team teams tears tell telling tells ten tenancy tenant tenants tense test tests than thank thankful thanks that that's thats the their them themselves then there there's therefore these thesis they they'd
  they'll they're they've thick thin thing things think thinking thinks third thirty this those though thought thousand threat threatened three through tight till time times tired to today together toilet told tomorrow
  tone tonight too took tool tools top topic total touch tough towards town trade train trainee training travel treat treated tree trial tried trouble true trust trusted truth try trying turn turns twice twins two types
  uncle uncomfortable under understand understanding understood unfair unhappy unheard unit unkind unless unsure until up upon upset upsetting upstairs urgent us use used useful usual usually vacancy values very video view
  vision visit visitor voice volunteer wage wages wait waiter waiting waitress waits wake walk walked wall want wanted wants warm warning was wash wasn't waste watch water way we we'd we'll we're we've weakness weaknesses
  wear wedding week weekend weeks weight welcome well went were weren't what what's whatever whats when whenever where wherever whether which while who who's whoever whole whom whose why wide widowed wife wild will window
  wise wish with within without witness witnesses woman won won't wonder word words work work-related worked worker workers working workplace works workshop world worried worrying worse worth would wouldn't write writes
  writing written wrong wrote yeah year years yell yelled yelling yes yes-man yesterday yet you you'd you'll you're you've young your yours yourself
  accident add airport allow annoyed apple arm arms attic bag bags ball band bath beach bed beer bicycle bike bird birds birthday
  black blanket blue boil boiler boot boots border bored boxes bread breakfast breath bridge brown butter cake car carpet cat cats ceiling
  cellar ceremony certainly cheap cheese church cinema cleaner climb cloud coin coins continue contracts cried cups curtain curtains damp dance dancing dark
  deadlines debt denied deny described difference dirty dog dogs draw drawer dreams drew ear ears egg eggs email ended explained eye favor
  feared fell fence fields files film films fingers fish flight floors flower flowers forbid forbidden forest forgave fork forms fought freeze fridge
  fruit game games gate gifts glass glasses glove gloves grass green grey hair hardly hat heat hill hoped horse horses hospital hot
  hurts ice increased invitations jacket journey juice jump knee knife lake lamp laptop laughed leak leaks leg legs library lip loans lowered
  meat mend messages met milk mirror moon mould mountain mouse mouth museum narrow nearly nose note notes offices orange orders oven owes
  paint pan parties pencil pet pets photo photograph photos picture pictures pie pillow pink pipe pipes plane plates pocket pot prices pull
  purple purse push raised ran rarely red reduce reduced regretted reports returned river roads rules salad salt sang saved scarf schools sea
  season shadow shelf shirt shoe shoes shoulder shout sink skin skirt sky slept smiled smooth soap sock socks sofa spoon sport sports
  square stair stamp star stomach stories storm streets sugar suggested sun supper swim taxi tea tear teeth theatre throw ticket tickets tie
  toast tooth towel trains tram travelled trees trip trousers type typed village visited waited wallet walls weak wet whisper white wind windows
  wine winter woke wondered yellow
`.trim().split(/\s+/));
