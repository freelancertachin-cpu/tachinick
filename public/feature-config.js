/* TachiNick feature configuration (safe to edit; contains NO secrets, keys or private credentials).
   All features here are live-only: an API error is shown as an error, never replaced by local or demo output.
   A signed-in user's requests carry their Firebase ID token (Authorization: Bearer ...). Image translation also works
   without an account (the server rate-limits guests); every other AI feature needs sign-in. Keys live ONLY on the server.

   RENDER_API_URL: leave '' to keep using the Cloudflare Worker. After the Render service is deployed and verified, put its
   real https address here, without a path (it looks like https://YOUR-SERVICE.onrender.com). */
(()=>{
const RENDER_API_URL='https://tachinick-api.onrender.com';
const WORKER_API_URL='https://tachinick-api.begumsohida446.workers.dev';
/* a free Render service sleeps when idle and needs about a minute to wake, so wait longer for it */
const wait=RENDER_API_URL?{timeoutMs:90000}:{};
window.TN_FEATURE_CONFIG={
  settings:{apiBase:RENDER_API_URL||WORKER_API_URL},
  features:{
    translator:{endpoint:'/api/ai/translate',...wait},
    writer:{endpoint:'/api/ai/write',...wait},
    hashtags:{endpoint:'/api/ai/hashtags',...wait},
    bgremove:{endpoint:'/api/image/remove-background',...wait},
    application:{endpoint:'/api/ai/application',...wait},
    imagetext:{endpoint:'/api/ai/translate-image',...wait},
    website:{endpoint:'/api/ai/translate-website',...wait}
  }
};
})();
