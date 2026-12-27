/* TachiNick feature configuration (safe to edit; contains NO secrets, keys or private credentials).
   apiBase: the Cloudflare Worker that hosts the API ("" = same origin). Must be an absolute https URL without a path.
   translator, writer and hashtags are live-only: they never show demo output, whatever mode says.
   bgremove mode: 'auto' asks GET <apiBase>/api/status and uses the API when live, otherwise the labelled local colour tool.
   Every live request carries the signed-in user's Firebase ID token (Authorization: Bearer ...). Keys live ONLY in Cloudflare Worker secrets. */
window.TN_FEATURE_CONFIG={
  settings:{apiBase:'https://tachinick-api.begumsohida446.workers.dev',statusEndpoint:'/api/status',statusTtlMs:60000},
  features:{
    translator:{mode:'api',endpoint:'/api/ai/translate'},
    writer:{mode:'api',endpoint:'/api/ai/write'},
    hashtags:{mode:'api',endpoint:'/api/ai/hashtags'},
    bgremove:{mode:'auto',endpoint:'/api/image/remove-background'}
  }
};
