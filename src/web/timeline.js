// The Timeline: real posts that stand on the street of the same name, newest first, back to the very first one in 2006.
// Each was checked with X's own oEmbed interface on 2026-12-23: it exists, it is by this account, and `date` is the day X prints
// (in universal time, so an evening in Los Angeles is already the next day). `node src/web/demo/checkTimeline.mjs` checks again.
// Only the subject is ours; the words of a post come from X when somebody walks up to it.
const post = (date, account, id, author, subject) => Object.freeze({ year: Number(date.slice(0, 4)), date, url: `https://x.com/${account}/status/${id}`, author, subject });

export const TIMELINE = Object.freeze([
  post('2026-12-21', 'anmoltukrel', '2135147978532737435', 'Anmol Tukrel', 'Manhattan by bicycle'),
  post('2026-04-11', 'NASA', '2042756933686337713', 'NASA', 'Round the Moon'),
  post('2025-04-13', 'TheMasters', '1911559890406977557', 'The Masters', 'McIlroy\u2019s grand slam'),
  post('2024-10-13', 'SpaceX', '1845442658397049011', 'SpaceX', 'Catching a rocket'),
  post('2023-10-26', 'thebeatles', '1717530657277001791', 'The Beatles', 'One last song'),
  post('2022-12-18', 'Argentina', '1604536616906674179', 'Selecci\u00f3n Argentina', 'World Cup won'),
  post('2022-11-30', 'OpenAI', '1598014522098208769', 'OpenAI', 'ChatGPT\u2019s first day'),
  post('2022-10-28', 'elonmusk', '1585841080431321088', 'Elon Musk', 'Twitter changes hands'),
  post('2021-08-01', 'ChrisChavez', '1421814826272055299', 'Chris Chavez', 'Joy in Tokyo'),
  post('2020-03-25', 'GettyMuseum', '1242845952974544896', 'Getty', 'Masterpieces at home'),
  post('2019-04-10', 'MIT_CSAIL', '1116020858282180609', 'MIT CSAIL', 'Picturing black holes'),
  post('2018-05-15', 'CloeCouture', '996218489831473152', 'Cloe Feldman', 'A disputed word'),
  post('2017-04-06', 'carterjwm', '849813577770778624', 'Carter Wilkerson', 'Quest for nuggets'),
  post('2016-05-02', 'LCFC', '727240110920577024', 'Leicester City', 'The unlikely champions'),
  post('2015-07-14', 'NASA', '620936275336368128', 'NASA', 'Pluto up close'),
  post('2014-06-06', 'CIA', '474971393852182528', 'CIA', 'Spies join Twitter'),
  post('2014-03-03', 'TheEllenShow', '440322224407314432', 'The Ellen Show', 'The Oscars selfie'),
  post('2013-05-12', 'Cmdr_Hadfield', '333688046744645632', 'Chris Hadfield', 'Singing in orbit'),
  post('2012-11-07', 'BarackObama', '266031293945503744', 'Barack Obama', 'Reelection night hug'),
  post('2012-08-06', 'MarsCuriosity', '232348380431544320', 'Curiosity Rover', 'Landing on Mars'),
  post('2011-03-28', 'BronxZoosCobra', '52442510861152256', 'Bronx Zoo\u2019s Cobra', 'The escaped cobra'),
  post('2010-01-22', 'Astro_TJ', '8062317551', 'TJ Creamer', 'Tweeting from space'),
  post('2009-01-15', 'jkrums', '1121915133', 'Janis Krums', 'The Hudson landing'),
  post('2008-06-20', 'MarsPhoenix', '839088619', 'MarsPhoenix', 'Ice on Mars'),
  post('2007-03-07', 'narendra', '5911334', 'narendra', 'Before the retweet'),
  post('2006-03-21', 'jack', '20', 'jack', 'The first tweet'),
]);
