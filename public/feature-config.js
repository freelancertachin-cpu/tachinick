/* TachiNick feature configuration (safe to edit; contains NO secrets, keys or private credentials).
   apiBase: the Cloudflare Worker that hosts the API ("" = same origin). Must be an absolute https URL without a path.
   All features here are live-only: an API error is shown as an error, never replaced by local or demo output.
   Every live request carries the signed-in user's Firebase ID token (Authorization: Bearer ...). Keys live ONLY in Cloudflare Worker secrets. */
window.TN_FEATURE_CONFIG={
  settings:{apiBase:'https://tachinick-api.begumsohida446.workers.dev'},
  features:{
    translator:{endpoint:'/api/ai/translate'},
    writer:{endpoint:'/api/ai/write'},
    hashtags:{endpoint:'/api/ai/hashtags'},
    bgremove:{endpoint:'/api/image/remove-background'},
    application:{endpoint:'/api/ai/application'}
  }
};
