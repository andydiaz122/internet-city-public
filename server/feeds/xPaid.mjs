// X's paid interface, api.x.com/2. Used only when the owner has put a key into X_BEARER_TOKEN, and only for profiles, because every
// question may cost money: answers and refusals alike are kept for 15 minutes, and no more than five posts are asked for.
import { CityError } from '../lookups.mjs';
import { decodeEntities } from '../entities.mjs';
import { LENGTHS, inWords } from './questions.mjs';
import { makePost, makeProfile } from './shape.mjs';
import { frameOf, personUrl } from './x.mjs';

const KEEP = 15 * LENGTHS.MINUTE;
const API = 'https://api.x.com/2/';
const PERSON = 'user.fields=description,entities,profile_image_url,profile_banner_url,protected,public_metrics,url';
const POSTS = 'max_results=5&exclude=replies,retweets&tweet.fields=attachments,created_at,entities,lang,note_tweet,possibly_sensitive,public_metrics'
  + '&expansions=attachments.media_keys&media.fields=alt_text,height,preview_image_url,type,url,width';

export function createPaidX({ ask, remember, token }) {
  async function question(path) {
    // No redirects: they would carry the key along to wherever they lead.
    try { return await ask(API + path, { redirects: 0, headers: { authorization: `Bearer ${token}` } }); } catch (error) {
      if (error.status === 401) throw new CityError(502, 'key', 'X did not accept the key this city was given.');
      if (error.status === 402 || error.status === 403) throw new CityError(502, 'key', 'The key this city was given does not allow this question.');
      throw inWords(error, { who: 'X' });
    }
  }

  async function profile(name) {
    return remember(`x paid ${name.toLowerCase()}`, KEEP, async () => {
      const { data: person } = await question(`users/by/username/${name}?${PERSON}`);
      // For names it does not know X answers "fine", but without a person.
      if (!person?.id || !/^\d{1,19}$/.test(person.id)) throw new CityError(404, 'not_found', `Nobody on X is called @${name}, or the account is not shown.`);
      let posts = [], note = null;
      if (person.protected) note = 'This account shows its posts only to people it has let in.';
      else {
        try { posts = readPosts(await question(`users/${person.id}/tweets?${POSTS}`), person); } catch (error) {
          if (!(error instanceof CityError)) throw error;
          note = `The latest posts are missing: ${error.message}`;
        }
      }
      const bio = withLinks(person.description, person.entities?.description?.urls), { public_metrics: n = {} } = person;
      const own = person.entities?.url?.urls?.[0];
      return makeProfile({
        id: `x:${person.id}`, source: 'x', name: person.name, handle: person.username, url: personUrl(person.username),
        avatar: person.profile_image_url?.replace(/_normal(\.\w+)$/, '_400x400$1'), banner: person.profile_banner_url, bio: bio.text,
        counts: { followers: n.followers_count, following: n.following_count, posts: n.tweet_count },
        links: [...bio.links, ...(own ? [{ url: own.expanded_url, text: own.display_url }] : [])], posts, note,
      });
    }, { keepFailure: KEEP });
  }
  return { profile };
}

function readPosts({ data = [], includes = {} }, person) {
  const media = new Map((includes.media ?? []).map((m) => [m.media_key, m]));
  return data.filter((post) => !post.possibly_sensitive).map((post) => {
    const long = post.note_tweet, { text, links } = withLinks(long?.text ?? post.text, (long ?? post).entities?.urls), { public_metrics: n = {} } = post;
    const images = (post.attachments?.media_keys ?? []).map((key) => media.get(key)).filter(Boolean)
      .map((m) => ({ url: m.type === 'photo' ? m.url : m.preview_image_url, alt: m.alt_text, width: m.width, height: m.height, film: m.type !== 'photo' }));
    return makePost({
      id: post.id, source: 'x', url: `${personUrl(person.username)}/status/${post.id}`, text, links, images, time: post.created_at, lang: post.lang, embed: frameOf(post.id),
      author: { name: person.name, handle: person.username, url: personUrl(person.username), avatar: person.profile_image_url?.replace(/_normal(\.\w+)$/, '_400x400$1') },
      counts: { likes: n.like_count, reposts: n.retweet_count, replies: n.reply_count },
    });
  });
}

/** Puts the real address where X wrote t.co. A picture's address is left out, because the picture itself is there. */
function withLinks(raw = '', urls = []) {
  let text = '', from = 0;
  const links = [];
  for (const { url, expanded_url: target, display_url: label, media_key: picture } of urls) {
    const at = raw.indexOf(url, from);
    if (!url || at < 0) continue;
    text += decodeEntities(raw.slice(from, at));
    from = at + url.length;
    if (picture) { text = text.trimEnd(); continue; }
    links.push({ url: target, text: label, at: text.length });
    text += label;
  }
  return { text: (text + decodeEntities(raw.slice(from))).trimEnd(), links };
}
