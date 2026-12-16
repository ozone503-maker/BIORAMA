// Rama service config. ONE URL switches the shell between the real service and the in-browser demo.
// endpoint: "/api/rama" -> the site's server-side proxy to the Rama service (Vercel project biorama-rama).
// endpoint: null        -> in-browser demo engine (no network).
window.BIORAMA_RAMA = { endpoint: '/api/rama', demoBowl: true };
// Dev override for local testing only: ?rama=http://localhost:8787  or  ?rama=offline
(function(){var q=new URLSearchParams(location.search).get('rama');if(q==='offline')window.BIORAMA_RAMA.endpoint=null;else if(q&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(q))window.BIORAMA_RAMA.endpoint=q})();
