// GitHub: people and their public repositories, through api.github.com. Without a key it answers 60 questions an hour, and a
// house needs two, so everything is kept for an hour.
import { CityError } from '../lookups.mjs';
import { LENGTHS, listFrom } from './questions.mjs';
import { makePost, makeProfile } from './shape.mjs';

const KEEP = LENGTHS.HOUR;
const HEADERS = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };

export function createGitHub({ json, remember }) {
  async function question(path, missing) {
    return json(`https://api.github.com/${path}`, { who: 'GitHub', missing, headers: HEADERS }).catch((error) => {
      if (error.code !== 'private' && error.code !== 'busy') throw error; // GitHub says 403 when the hour's questions are used up
      throw new CityError(503, 'busy', 'GitHub answers only 60 questions an hour, and they are used up. Try again later.');
    });
  }

  async function profile(name) {
    if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(name)) throw new CityError(400, 'not_a_name', 'Names on GitHub have only letters, numbers and single hyphens.');
    return remember(`github ${name.toLowerCase()}`, KEEP, async () => {
      const person = await question(`users/${name}`, `Nobody on GitHub is called ${name}.`);
      const list = await question(`users/${name}/repos?type=owner&sort=pushed&per_page=30`, `Nobody on GitHub is called ${name}.`);
      const own = listFrom(list, 'GitHub').filter((r) => r && !r.private), made = own.filter((r) => !r.fork);
      const home = typeof person.blog === 'string' && person.blog.trim() ? person.blog.trim() : '';
      return makeProfile({
        id: `github:${person.id}`, source: 'github', name: person.name || person.login, handle: person.login, url: person.html_url, avatar: person.avatar_url, bio: person.bio ?? '',
        counts: { followers: person.followers, following: person.following, posts: person.public_repos },
        links: home ? [{ url: /^https?:\/\//i.test(home) ? home : `https://${home}`, text: '' }] : [],
        posts: (made.length ? made : own).slice(0, 8).map((r) => repository(r, person)),
      });
    });
  }
  return { name: 'GitHub', profile };
}

/** A repository, shaped like a post: its name is the link, its description the words, its last change the time. */
function repository(repo, person) {
  const name = String(repo.name ?? ''), description = typeof repo.description === 'string' ? repo.description.trim() : '';
  return makePost({
    id: repo.id, source: 'github', url: repo.html_url, author: { name: person.name || person.login, handle: person.login, url: person.html_url, avatar: person.avatar_url },
    text: description ? `${name}\n${description}` : name, title: name, time: repo.pushed_at, counts: { stars: repo.stargazers_count, forks: repo.forks_count },
    links: [{ url: repo.html_url, text: name, at: 0 }],
  });
}
