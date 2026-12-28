// Written by `node tools/check-content.mjs --list`. Everything that has been written for the rooms of the town.
import common from "./common.json" with { type: 'json' };
import moments from "./moments.json" with { type: 'json' };
import lives_anselm from "./lives/anselm.json" with { type: 'json' };
import lives_femke from "./lives/femke.json" with { type: 'json' };
import lives_henrik from "./lives/henrik.json" with { type: 'json' };
import lives_ilse from "./lives/ilse.json" with { type: 'json' };
import lives_ines from "./lives/ines.json" with { type: 'json' };
import lives_liv from "./lives/liv.json" with { type: 'json' };
import lives_margo from "./lives/margo.json" with { type: 'json' };
import lives_owen from "./lives/owen.json" with { type: 'json' };
import lives_ruben from "./lives/ruben.json" with { type: 'json' };
import lives_sunil from "./lives/sunil.json" with { type: 'json' };
import lives_tobin from "./lives/tobin.json" with { type: 'json' };
import lives_vera from "./lives/vera.json" with { type: 'json' };
import webs_an_evening_with_liv from "./webs/an-evening-with-liv.json" with { type: 'json' };
import webs_an_evening_with_ruben from "./webs/an-evening-with-ruben.json" with { type: 'json' };
import webs_how_it_went from "./webs/how-it-went.json" with { type: 'json' };
import webs_one_star from "./webs/one-star.json" with { type: 'json' };
import webs_room_in_the_band from "./webs/room-in-the-band.json" with { type: 'json' };
import webs_something_to_tell from "./webs/something-to-tell.json" with { type: 'json' };
import webs_the_bakery from "./webs/the-bakery.json" with { type: 'json' };
import webs_the_call_at_ten from "./webs/the-call-at-ten.json" with { type: 'json' };
import webs_the_dog from "./webs/the-dog.json" with { type: 'json' };
import webs_the_first_call from "./webs/the-first-call.json" with { type: 'json' };
import webs_the_key_on_the_hook from "./webs/the-key-on-the-hook.json" with { type: 'json' };
import webs_the_last_bus from "./webs/the-last-bus.json" with { type: 'json' };
import webs_the_last_train from "./webs/the-last-train.json" with { type: 'json' };
import webs_the_letter from "./webs/the-letter.json" with { type: 'json' };
import webs_the_lobby from "./webs/the-lobby.json" with { type: 'json' };
import webs_the_old_piano from "./webs/the-old-piano.json" with { type: 'json' };
import webs_the_ticket from "./webs/the-ticket.json" with { type: 'json' };
import webs_the_work_itself from "./webs/the-work-itself.json" with { type: 'json' };
import webs_when_you_are_gone from "./webs/when-you-are-gone.json" with { type: 'json' };
import webs_who_left from "./webs/who-left.json" with { type: 'json' };
import manners_brisk from "./manners/brisk.json" with { type: 'json' };
import manners_careful from "./manners/careful.json" with { type: 'json' };
import manners_dry from "./manners/dry.json" with { type: 'json' };
import manners_loud from "./manners/loud.json" with { type: 'json' };
import manners_shy from "./manners/shy.json" with { type: 'json' };
import manners_warm from "./manners/warm.json" with { type: 'json' };
import rooms_a_first_date_with_ruben from "./rooms/a-first-date-with-ruben.json" with { type: 'json' };
import rooms_a_first_date from "./rooms/a-first-date.json" with { type: 'json' };
import rooms_a_new_team from "./rooms/a-new-team.json" with { type: 'json' };
import rooms_a_weekday_at_ines from "./rooms/a-weekday-at-ines.json" with { type: 'json' };
import rooms_more_money from "./rooms/more-money.json" with { type: 'json' };
import rooms_one_company from "./rooms/one-company.json" with { type: 'json' };
import rooms_something_to_tell from "./rooms/something-to-tell.json" with { type: 'json' };
import rooms_who_opens_on_saturday from "./rooms/who-opens-on-saturday.json" with { type: 'json' };
import said_asking_on from "./said/asking-on.json" with { type: 'json' };
import said_common from "./said/common.json" with { type: 'json' };
import said_ines from "./said/ines.json" with { type: 'json' };
import said_margo from "./said/margo.json" with { type: 'json' };
import said_people from "./said/people.json" with { type: 'json' };
import said_subjects from "./said/subjects.json" with { type: 'json' };
import said_sunil from "./said/sunil.json" with { type: 'json' };
import said_the_old_piano from "./said/the-old-piano.json" with { type: 'json' };
import said_tobin from "./said/tobin.json" with { type: 'json' };

export const library = Object.freeze({
  lives: { "anselm": lives_anselm, "femke": lives_femke, "henrik": lives_henrik, "ilse": lives_ilse, "ines": lives_ines, "liv": lives_liv, "margo": lives_margo, "owen": lives_owen, "ruben": lives_ruben, "sunil": lives_sunil, "tobin": lives_tobin, "vera": lives_vera },
  webs: { "an-evening-with-liv": webs_an_evening_with_liv, "an-evening-with-ruben": webs_an_evening_with_ruben, "how-it-went": webs_how_it_went, "one-star": webs_one_star, "room-in-the-band": webs_room_in_the_band, "something-to-tell": webs_something_to_tell, "the-bakery": webs_the_bakery, "the-call-at-ten": webs_the_call_at_ten, "the-dog": webs_the_dog, "the-first-call": webs_the_first_call, "the-key-on-the-hook": webs_the_key_on_the_hook, "the-last-bus": webs_the_last_bus, "the-last-train": webs_the_last_train, "the-letter": webs_the_letter, "the-lobby": webs_the_lobby, "the-old-piano": webs_the_old_piano, "the-ticket": webs_the_ticket, "the-work-itself": webs_the_work_itself, "when-you-are-gone": webs_when_you_are_gone, "who-left": webs_who_left },
  manners: { "brisk": manners_brisk, "careful": manners_careful, "dry": manners_dry, "loud": manners_loud, "shy": manners_shy, "warm": manners_warm },
  rooms: { "a-first-date-with-ruben": rooms_a_first_date_with_ruben, "a-first-date": rooms_a_first_date, "a-new-team": rooms_a_new_team, "a-weekday-at-ines": rooms_a_weekday_at_ines, "more-money": rooms_more_money, "one-company": rooms_one_company, "something-to-tell": rooms_something_to_tell, "who-opens-on-saturday": rooms_who_opens_on_saturday },
  said: { "asking-on": said_asking_on, "common": said_common, "ines": said_ines, "margo": said_margo, "people": said_people, "subjects": said_subjects, "sunil": said_sunil, "the-old-piano": said_the_old_piano, "tobin": said_tobin },
  common, moments: moments.moments,
});
