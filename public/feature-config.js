/* TachiNick feature configuration (safe to edit; contains NO secrets, keys or private credentials).
   apiBase: the Cloudflare Worker that hosts the API ("" = same origin). Must be an absolute https URL without a path.
   mode: 'demo' = local demo provider only (no network)
         'api'  = call the Worker; falls back to the labelled demo when it is unreachable/not configured or the user is signed out
         'auto' = ask GET <apiBase>/api/status which features are live; use the API only for those, otherwise the labelled demo.
   Every live request carries the signed-in user's Firebase ID token (Authorization: Bearer ...). Keys live ONLY in Cloudflare Worker secrets. */
window.TN_FEATURE_CONFIG={
  settings:{apiBase:'https://tachinick-api.begumsohida446.workers.dev',statusEndpoint:'/api/status',statusTtlMs:60000},
  features:{
    translator:{mode:'auto',endpoint:'/api/ai/translate'},
    writer:{mode:'auto',endpoint:'/api/ai/write'},
    hashtags:{mode:'auto',endpoint:'/api/ai/hashtags'},
    bgremove:{mode:'auto',endpoint:'/api/image/remove-background'}
  }
};
