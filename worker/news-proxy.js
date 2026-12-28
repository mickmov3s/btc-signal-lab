// Optional Cloudflare Worker: RSS proxy so headlines load without CORS blocks.
// Deploy free, then point the site's news fetch at https://<your-worker>/rss?feed=cointelegraph
// No keys, no paid APIs. Allowlist only — never an open proxy.
const FEEDS={
  cointelegraph:'https://cointelegraph.com/rss',
  coindesk:'https://www.coindesk.com/arc/outboundfeeds/rss/',
  decrypt:'https://decrypt.co/feed'
};
export default{async fetch(req){
  const u=new URL(req.url),feed=FEEDS[u.searchParams.get('feed')];
  if(!feed)return new Response('unknown feed',{status:400});
  const r=await fetch(feed,{headers:{'user-agent':'btc-signal-lab/1.0'}});
  return new Response(await r.text(),{headers:{
    'content-type':'application/xml','access-control-allow-origin':'*',
    'cache-control':'public, max-age=300'}});
}};
