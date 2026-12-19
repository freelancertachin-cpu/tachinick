/* TachiNick feature configuration (safe to edit; contains NO secrets).
   mode: 'demo' = local demo provider only
         'api'  = call the backend endpoint; falls back to demo if the backend is unreachable/not configured
         'auto' = ask GET /api/status which features are live; use API only when the backend reports true
   API keys live ONLY in the backend environment (see docs/api/README.md). */
window.TN_FEATURE_CONFIG={
  settings:{statusEndpoint:'/api/status',statusTtlMs:60000},
  features:{
    translator:{mode:'demo'},
    writer:{mode:'demo'},
    hashtags:{mode:'demo'},
    bgremove:{mode:'demo'}
  }
};
