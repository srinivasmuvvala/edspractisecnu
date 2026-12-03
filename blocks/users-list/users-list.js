const USERS_API = '/users';
const LOCAL_USERS_API = 'http://127.0.0.1:7676/users';
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];

/**
 * Picks the users endpoint for the current environment.
 * Locally the edge function runs on `aio aem edge-functions serve`;
 * everywhere else the CDN routes `/users` to the edge function.
 * @param {string} hostname The current page hostname
 * @returns {string} The users API URL
 */
function getUsersApiUrl(hostname) {
  return LOCAL_HOSTNAMES.includes(hostname) ? LOCAL_USERS_API : USERS_API;
}

/**
 * Decodes HTML entities (the API returns values such as `O&#x27;Connell`)
 * into plain text, without executing or inserting any markup.
 * @param {*} value The raw API value
 * @returns {string} The decoded text
 */
function decodeEntities(value) {
  const html = String(value ?? '');
  return new DOMParser().parseFromString(html, 'text/html').documentElement.textContent;
}

/**
 * Reads a user property as clean text.
 * @param {Object} user A user returned by the API
 * @param {string} key The property name
 * @returns {string} The decoded text, or an empty string when missing
 */
function field(user, key) {
  return decodeEntities(user[key]).trim();
}

/**
 * Creates an element with a class and optional text content.
 * @param {string} tag The tag name
 * @param {string} className The class name
 * @param {string} [text] The text content
 * @returns {HTMLElement} The element
 */
function createElement(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

/**
 * Joins the address related properties into one line.
 * @param {Object} user A user returned by the API
 * @returns {string} The formatted address
 */
function formatAddress(user) {
  return ['address', 'state', 'zip', 'country']
    .map((key) => field(user, key))
    .filter(Boolean)
    .join(', ');
}

/**
 * Builds the avatar image, only for secure image URLs.
 * @param {Object} user A user returned by the API
 * @returns {HTMLImageElement|null} The image, or null when there is no usable photo
 */
function buildPhoto(user) {
  const photo = field(user, 'photo');
  if (!photo.startsWith('https://')) return null;

  const img = createElement('img', 'users-list-photo');
  img.src = photo;
  img.alt = field(user, 'name');
  img.loading = 'lazy';
  img.width = 96;
  img.height = 96;
  return img;
}

/**
 * Builds the email line as a mailto link.
 * @param {string} email The email address
 * @returns {HTMLElement} The email line
 */
function buildEmail(email) {
  const line = createElement('p', 'users-list-email');
  const link = document.createElement('a');
  link.href = `mailto:${email}`;
  link.textContent = email;
  line.append(link);
  return line;
}

/**
 * Builds the text content of a user card.
 * @param {Object} user A user returned by the API
 * @returns {HTMLElement} The card body
 */
function buildBody(user) {
  const body = createElement('div', 'users-list-body');
  const email = field(user, 'email');
  const username = field(user, 'username');
  const address = formatAddress(user);

  body.append(createElement('h3', 'users-list-name', field(user, 'name')));
  body.append(createElement('p', 'users-list-company', field(user, 'company')));
  if (username) body.append(createElement('p', 'users-list-username', `@${username}`));
  if (email) body.append(buildEmail(email));
  body.append(createElement('p', 'users-list-phone', field(user, 'phone')));
  body.append(createElement('p', 'users-list-address', address));
  return body;
}

/**
 * Builds the card for one user.
 * @param {Object} user A user returned by the API
 * @returns {HTMLLIElement} The card
 */
function buildCard(user) {
  const card = createElement('li', 'users-list-card');
  const photo = buildPhoto(user);
  if (photo) card.append(photo);
  card.append(buildBody(user));
  return card;
}

/**
 * Fetches and validates the users from the edge function.
 * @param {string} url The users API URL
 * @returns {Promise<Object[]>} The users
 */
async function fetchUsers(url) {
  const resp = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!resp.ok) throw new Error(`Users API responded with ${resp.status}`);

  const users = await resp.json();
  if (!Array.isArray(users)) throw new Error('Users API returned an unexpected payload');
  return users.filter((user) => user && typeof user === 'object');
}

/**
 * Loads and decorates the users list block.
 * @param {Element} block The users-list block element
 */
export default async function decorate(block) {
  block.replaceChildren();

  try {
    const users = await fetchUsers(getUsersApiUrl(window.location.hostname));
    if (!users.length) {
      block.append(createElement('p', 'users-list-message', 'No users found.'));
      return;
    }

    const list = createElement('ul', 'users-list-items');
    list.append(...users.map(buildCard));
    block.append(list);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('failed to load users', error);
    block.append(createElement('p', 'users-list-message', 'Unable to load users right now.'));
  }
}
