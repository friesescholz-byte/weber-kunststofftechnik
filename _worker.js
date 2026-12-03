import { onRequestPost as contactPost } from './functions/api/contact.js';
import { onRequestPost as loginPost } from './functions/api/login.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact' && request.method === 'POST') {
      return contactPost({ request, env });
    }

    if (url.pathname === '/api/login' && request.method === 'POST') {
      return loginPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
