const REGISTRATION_API = '/registration/login-page';
const LOCAL_REGISTRATION_API = 'http://127.0.0.1:7678/registration/login-page';
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];

const REG_EMAIL = 'srinivas.muvvala@gmail.com';
const REG_FIRST_NAME = 'Srinivas';

/**
 * Picks the registration endpoint for the current environment.
 * Locally the edge function runs on port 7678; everywhere else the CDN routes the path.
 * @param {string} hostname The current page hostname
 * @returns {string} The registration API URL
 */
function getRegistrationApiUrl(hostname) {
  return LOCAL_HOSTNAMES.includes(hostname) ? LOCAL_REGISTRATION_API : REGISTRATION_API;
}

/**
 * Adds the registration query parameters to an API URL.
 * @param {string} baseUrl The registration API URL
 * @param {string} origin The page origin, used to resolve relative URLs
 * @returns {string} The full request URL
 */
function buildRequestUrl(baseUrl, origin) {
  const url = new URL(baseUrl, origin);
  url.searchParams.set('regEmail', REG_EMAIL);
  url.searchParams.set('regFirstName', REG_FIRST_NAME);
  return url.toString();
}

/**
 * Creates the h2 that shows the response text. textContent is used, so the
 * response is never parsed as HTML.
 * @param {string} text The text to show
 * @returns {HTMLHeadingElement} The heading
 */
function createHeading(text) {
  const heading = document.createElement('h2');
  heading.textContent = text;
  return heading;
}

/**
 * Loads the registration response and prints it in an h2.
 * The edge function only accepts POST on this route.
 * @param {Element} block The registration-login block element
 */
export default async function decorate(block) {
  const baseUrl = getRegistrationApiUrl(window.location.hostname);
  const url = buildRequestUrl(baseUrl, window.location.origin);

  try {
    const resp = await fetch(url, { method: 'POST' });
    const text = await resp.text();
    block.replaceChildren(createHeading(text));
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('failed to call registration login-page', error);
    block.replaceChildren(createHeading('Unable to reach the registration service.'));
  }
}
