// BTC Signal Lab — pure math core. No fake numbers: every function returns
// null / honest empty when inputs are missing.
(function (root) {
  'use strict';
  function isNum(x){return typeof x==='number'&&isFinite(x);}
  function clamp(x,a,b){return Math.min(b,Math.max(a,x));}
  // Abramowitz-Stegun normal CDF
  function normCdf(x){
    var t=1/(1+0.2316419*Math.abs(x));
    var d=0.3989422804014327*Math.exp(-x*x/2);
    var p=d*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
    return x>0?1-p:p;
  }
  function logReturns(closes){
    var out=[];for(var i=1;i<closes.length;i++){if(closes[i]>0&&closes[i-1]>0)out.push(Math.log(closes[i]/closes[i-1]));}return out;
  }
  function stdev(xs){
    if(!xs||xs.length<2)return null;
    var m=xs.reduce(function(a,b){return a+b;},0)/xs.length;
    var v=xs.reduce(function(a,b){return a+(b-m)*(b-m);},0)/(xs.length-1);
    return Math.sqrt(v);
  }
  function mean(xs){return xs&&xs.length?xs.reduce(function(a,b){return a+b;},0)/xs.length:null;}
  // Supported horizons. Kraken OHLC interval is in minutes; 1440 = daily.
  // Windows are counts of returns from candles of that same interval, so
  // longer horizons use longer lookbacks instead of reusing 1m noise.
  var TIMEFRAMES=[
    {minutes:1,label:'1m',name:'1 min',krakenInterval:1,volWindow:60,driftWindow:60},
    {minutes:5,label:'5m',name:'5 min',krakenInterval:5,volWindow:72,driftWindow:48},
    {minutes:15,label:'15m',name:'15 min',krakenInterval:15,volWindow:96,driftWindow:48},
    {minutes:60,label:'1h',name:'1 hour',krakenInterval:60,volWindow:168,driftWindow:72},
    {minutes:240,label:'4h',name:'4 hours',krakenInterval:240,volWindow:180,driftWindow:42},
    {minutes:1440,label:'24h',name:'24 hours',krakenInterval:1440,volWindow:180,driftWindow:30}
  ];
  function timeframeConfig(minutes){
    for(var i=0;i<TIMEFRAMES.length;i++)if(TIMEFRAMES[i].minutes===minutes)return TIMEFRAMES[i];
    return null;
  }
  // Realized vol per minute from 1m closes (last n returns)
  function realizedVolPerMin(closes,n){
    return realizedVolPerMinFromCandles(closes,1,n);
  }
  // Candle returns span candleMinutes each. Vol scales with sqrt(time),
  // so per-minute vol = stdev(candle returns) / sqrt(candleMinutes).
  function realizedVolPerMinFromCandles(closes,candleMinutes,n){
    if(!isNum(candleMinutes)||candleMinutes<=0)return null;
    var r=logReturns(closes||[]);if(n)r=r.slice(-n);
    return r.length>=5?stdev(r)/Math.sqrt(candleMinutes):null;
  }
  // Drift per minute, shrunk hard: short-horizon drift is mostly noise.
  function driftPerMin(closes,n){
    return driftPerMinFromCandles(closes,1,n);
  }
  // Drift is linear in time: per-minute drift = shrunk candle drift /
  // candleMinutes. Shrinkage/cap are computed in candle units first.
  function driftPerMinFromCandles(closes,candleMinutes,n){
    if(!isNum(candleMinutes)||candleMinutes<=0)return 0;
    var r=logReturns(closes||[]);if(n)r=r.slice(-n);
    if(r.length<5)return 0;
    var m=mean(r),sd=stdev(r)||0;
    // shrink by signal-to-noise; cap at 0.25 sigma per candle
    var shrink=clamp(Math.abs(m)/(sd/Math.sqrt(r.length)+1e-12)/3,0,1)*0.3;
    return clamp(m*shrink,-0.25*sd,0.25*sd)/candleMinutes;
  }
  function horizonSigma(sigmaPerMin,minutes){
    if(!isNum(sigmaPerMin)||sigmaPerMin<=0||!isNum(minutes)||minutes<=0)return null;
    return sigmaPerMin*Math.sqrt(minutes);
  }
  function expectedMove(price,sigmaPerMin,minutes){
    var s=horizonSigma(sigmaPerMin,minutes);
    return (isNum(price)&&price>0&&s!==null)?price*s:null;
  }
  // Lognormal P(S_T > K). sigma = vol per minute, T = minutes.
  function probAbove(S,K,sigmaPerMin,minutes,muPerMin){
    if(!isNum(S)||!isNum(K)||!isNum(sigmaPerMin)||!isNum(minutes)||S<=0||K<=0||sigmaPerMin<=0||minutes<=0)return null;
    var mu=isNum(muPerMin)?muPerMin:0;
    var vol=sigmaPerMin*Math.sqrt(minutes);
    var d=(Math.log(S/K)+(mu-0.5*sigmaPerMin*sigmaPerMin)*minutes)/vol;
    return clamp(normCdf(d),0.001,0.999);
  }
  function sigmaDistance(S,K,sigmaPerMin,minutes){
    if(!isNum(S)||!isNum(K)||!isNum(sigmaPerMin)||sigmaPerMin<=0||minutes<=0)return null;
    return Math.log(K/S)/(sigmaPerMin*Math.sqrt(minutes));
  }
  function ema(xs,period){
    if(!xs||xs.length<period)return null;
    var k=2/(period+1),e=mean(xs.slice(0,period));
    for(var i=period;i<xs.length;i++)e=xs[i]*k+e*(1-k);
    return e;
  }
  function rsi(closes,period){
    period=period||14;if(!closes||closes.length<=period)return null;
    var g=0,l=0;
    for(var i=closes.length-period;i<closes.length;i++){var d=closes[i]-closes[i-1];if(d>0)g+=d;else l-=d;}
    if(l===0)return 100;var rs=(g/period)/(l/period);return 100-100/(1+rs);
  }
  function macdHist(closes){
    if(!closes||closes.length<35)return null;
    function emaSeries(xs,p){var k=2/(p+1),e=xs[0],out=[e];for(var i=1;i<xs.length;i++){e=xs[i]*k+e*(1-k);out.push(e);}return out;}
    var fast=emaSeries(closes,12),slow=emaSeries(closes,26),line=[];
    for(var i=0;i<closes.length;i++)line.push(fast[i]-slow[i]);
    var sig=emaSeries(line.slice(25),9);
    return line[line.length-1]-sig[sig.length-1];
  }
  function vwap(candles){ // candles: {h,l,c,v}
    if(!candles||!candles.length)return null;
    var pv=0,v=0;candles.forEach(function(c){var tp=(c.h+c.l+c.c)/3;pv+=tp*c.v;v+=c.v;});
    return v>0?pv/v:null;
  }
  function volumeSpike(candles){
    if(!candles||candles.length<21)return null;
    var vols=candles.map(function(c){return c.v;});
    var base=mean(vols.slice(-21,-1));if(!base)return null;
    return vols[vols.length-1]/base;
  }
  // Sentiment: simple lexicon, headline-level. Returns -1..1 or null.
  var POS=['surge','rally','soar','jump','gain','bullish','record high','approval','approve','adopt','buy','inflow','breakout','upgrade','partnership','launch','growth','beat','strong'];
  var NEG=['crash','plunge','drop','fall','bearish','hack','ban','lawsuit','selloff','sell-off','outflow','fraud','collapse','warning','risk','decline','weak','miss','probe','seizure','liquidation'];
  function sentimentScore(text){
    if(!text)return null;var t=' '+String(text).toLowerCase()+' ',s=0,hits=0;
    POS.forEach(function(w){if(t.indexOf(w)>=0){s++;hits++;}});
    NEG.forEach(function(w){if(t.indexOf(w)>=0){s--;hits++;}});
    return hits?clamp(s/Math.max(2,hits),-1,1):0;
  }
  // Logit-space small adjustment, capped. votes: [{dir:-1..1, weight}]
  function applyVotes(p,votes,capPts){
    if(!isNum(p))return null;capPts=isNum(capPts)?capPts:0.03;
    var adj=0;(votes||[]).forEach(function(v){if(isNum(v.dir))adj+=v.dir*(isNum(v.weight)?v.weight:0.005);});
    adj=clamp(adj,-capPts,capPts);
    return clamp(p+adj,0.001,0.999);
  }
  function edgePts(modelP,breakEvenP){return (isNum(modelP)&&isNum(breakEvenP))?(modelP-breakEvenP)*100:null;}
  // Quarter Kelly, capped 2% bankroll and dollar cap. price = cost per $1 payout (0..1)
  function kellyStake(modelP,price,bankroll,dollarCap){
    if(!isNum(modelP)||!isNum(price)||price<=0||price>=1||!isNum(bankroll)||bankroll<=0)return 0;
    var b=(1-price)/price,q=1-modelP;
    var f=(b*modelP-q)/b;if(f<=0)return 0;
    var stake=bankroll*Math.min(f*0.25,0.02);
    if(isNum(dollarCap))stake=Math.min(stake,dollarCap);
    return Math.round(stake*100)/100;
  }
  function brier(picks){ // [{p, hit:0/1}]
    var g=(picks||[]).filter(function(x){return isNum(x.p)&&(x.hit===0||x.hit===1);});
    if(!g.length)return null;
    return mean(g.map(function(x){return (x.p-x.hit)*(x.p-x.hit);}));
  }
  function logLoss(picks){
    var g=(picks||[]).filter(function(x){return isNum(x.p)&&(x.hit===0||x.hit===1);});
    if(!g.length)return null;
    return -mean(g.map(function(x){var p=clamp(x.p,0.001,0.999);return x.hit?Math.log(p):Math.log(1-p);}));
  }
  function calibrationBuckets(picks){
    var buckets=[];
    for(var lo=0;lo<100;lo+=10)buckets.push({lo:lo,hi:lo+10,n:0,hits:0,pSum:0});
    (picks||[]).forEach(function(x){
      if(!isNum(x.p)||!(x.hit===0||x.hit===1))return;
      var i=Math.min(9,Math.floor(x.p*10));buckets[i].n++;buckets[i].hits+=x.hit;buckets[i].pSum+=x.p;
    });
    return buckets.map(function(b){return{lo:b.lo,hi:b.hi,n:b.n,model:b.n?b.pSum/b.n:null,actual:b.n?b.hits/b.n:null};});
  }
  // Auto-shrinkage: cool hot buckets toward actual (same spirit as lab v62)
  function autoShrink(p,buckets){
    if(!isNum(p)||!buckets)return p;
    var b=buckets[Math.min(9,Math.floor(p*10))];
    if(!b||b.n<8||b.actual===null)return p;
    var gap=b.actual-b.model; // negative = model hot
    var w=b.n/(b.n+30),adj=gap*w*(gap<0?1.25:1);
    adj=clamp(adj,-0.12,0.06);
    return clamp(p+adj,0.001,0.999);
  }
  function signalStats(picks){
    var map={};
    (picks||[]).forEach(function(x){
      if(!(x.hit===0||x.hit===1))return;
      (x.signals||[]).forEach(function(s){
        if(!map[s])map[s]={signal:s,n:0,hits:0};
        map[s].n++;map[s].hits+=x.hit;
      });
    });
    return Object.keys(map).map(function(k){var m=map[k];m.rate=m.n?m.hits/m.n:null;
      m.killed=m.n>=20&&m.rate<0.45;return m;}).sort(function(a,b){return b.n-a.n;});
  }
  // Hit rate + Brier for every supported horizon, including 4h and 24h.
  // Picks store tf in minutes (1/5/15/60/240/1440); unknown tf is ignored.
  function timeframeStats(picks){
    return TIMEFRAMES.map(function(tf){
      var g=(picks||[]).filter(function(x){return x.tf===tf.minutes&&(x.hit===0||x.hit===1);});
      var hits=g.reduce(function(a,x){return a+x.hit;},0);
      return{minutes:tf.minutes,label:tf.label,name:tf.name,n:g.length,hits:hits,
        rate:g.length?hits/g.length:null,brier:g.length?brier(g):null,
        logLoss:g.length?logLoss(g):null};
    });
  }
  function walkForward(picks){
    var g=(picks||[]).filter(function(x){return isNum(x.p)&&(x.hit===0||x.hit===1)&&isNum(x.ts);})
      .sort(function(a,b){return a.ts-b.ts;});
    if(g.length<20)return null;
    var half=Math.floor(g.length/2);
    return{firstHalfBrier:brier(g.slice(0,half)),secondHalfBrier:brier(g.slice(half)),
      firstHalfHit:mean(g.slice(0,half).map(function(x){return x.hit;})),
      secondHalfHit:mean(g.slice(half).map(function(x){return x.hit;})),n:g.length};
  }
  // Payout per $1 staked (e.g. 0.90 = win 90c profit... total return 1.90 handled by caller flag)
  function breakEvenFromPayout(profitPerDollar){return (isNum(profitPerDollar)&&profitPerDollar>0)?1/(1+profitPerDollar):null;}
  function edgeBuckets(picks){
    var defs=[{label:'SKIP <4',lo:-1e9,hi:4},{label:'4–8 pts',lo:4,hi:8},{label:'8+ pts',lo:8,hi:1e9}];
    return defs.map(function(d){
      var g=(picks||[]).filter(function(x){return isNum(x.edge)&&x.edge>=d.lo&&x.edge<d.hi&&(x.hit===0||x.hit===1);});
      var hits=g.reduce(function(a,x){return a+x.hit;},0);
      return{label:d.label,n:g.length,hits:hits,rate:g.length?hits/g.length:null,brier:g.length?brier(g):null};
    });
  }
  // Real-money gate: 100+ graded, Brier < 0.25, edge>=4 subset also beats coin flip.
  function realMoneyGate(picks){
    var g=(picks||[]).filter(function(x){return isNum(x.p)&&(x.hit===0||x.hit===1);});
    var b=brier(g),eb=edgeBuckets(g),strong=eb[1].n+eb[2].n;
    var strongBrier=null;
    var sg=g.filter(function(x){return isNum(x.edge)&&x.edge>=4;});
    if(sg.length)strongBrier=brier(sg);
    var reasons=[];
    if(g.length<100)reasons.push(g.length+'/100 graded');
    if(b===null||b>=0.25)reasons.push('Brier '+(b===null?'—':b.toFixed(3))+' must beat 0.250');
    if(strong<30)reasons.push(strong+'/30 edge≥4 graded');
    if(strongBrier===null||strongBrier>=0.25)reasons.push('edge≥4 Brier must beat 0.250');
    return{open:reasons.length===0,n:g.length,brier:b,strongN:strong,strongBrier:strongBrier,reasons:reasons};
  }
  function mergeLogs(a,b){
    var seen={},out=[];
    (a||[]).concat(b||[]).forEach(function(x){
      var k=[x.ts,x.tf,x.side,x.target].join('|');
      if(seen[k])return;seen[k]=1;out.push(x);
    });
    return out.sort(function(x,y){return (x.ts||0)-(y.ts||0);});
  }
  var api={clamp:clamp,normCdf:normCdf,logReturns:logReturns,stdev:stdev,mean:mean,
    TIMEFRAMES:TIMEFRAMES,timeframeConfig:timeframeConfig,
    realizedVolPerMin:realizedVolPerMin,realizedVolPerMinFromCandles:realizedVolPerMinFromCandles,
    driftPerMin:driftPerMin,driftPerMinFromCandles:driftPerMinFromCandles,
    horizonSigma:horizonSigma,expectedMove:expectedMove,probAbove:probAbove,
    sigmaDistance:sigmaDistance,ema:ema,rsi:rsi,macdHist:macdHist,vwap:vwap,
    volumeSpike:volumeSpike,sentimentScore:sentimentScore,applyVotes:applyVotes,
    edgePts:edgePts,kellyStake:kellyStake,brier:brier,logLoss:logLoss,
    calibrationBuckets:calibrationBuckets,autoShrink:autoShrink,signalStats:signalStats,
    timeframeStats:timeframeStats,walkForward:walkForward,
    breakEvenFromPayout:breakEvenFromPayout,edgeBuckets:edgeBuckets,
    realMoneyGate:realMoneyGate,mergeLogs:mergeLogs};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.BtcMath=api;
})(typeof window!=='undefined'?window:globalThis);
