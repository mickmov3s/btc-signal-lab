const M=require('../docs/math.js');let pass=0,fail=0;
function ok(name,cond){if(cond){pass++}else{fail++;console.log('FAIL',name)}}
function near(a,b,t){return Math.abs(a-b)<=(t||0.01)}
ok('cdf0',near(M.normCdf(0),0.5,0.001));
ok('cdf1',near(M.normCdf(1),0.8413,0.001));
ok('prob at target ~50%',near(M.probAbove(100,100,0.001,5,0),0.5,0.01));
ok('prob far below target low',M.probAbove(100,110,0.001,1,0)<0.01);
ok('prob far above target high',M.probAbove(110,100,0.001,1,0)>0.99);
ok('prob null on bad input',M.probAbove(100,100,0,5,0)===null);
ok('more time = closer to 50',Math.abs(M.probAbove(100,101,0.002,60,0)-0.5)<Math.abs(M.probAbove(100,101,0.002,1,0)-0.5));
ok('sigma distance sign',M.sigmaDistance(100,101,0.002,1)>0&&M.sigmaDistance(101,100,0.002,1)<0);
ok('vol null short',M.realizedVolPerMin([1,2,3],60)===null);
ok('vol positive',M.realizedVolPerMin([100,101,99,102,98,103,97,104],60)>0);
ok('drift shrunk capped',Math.abs(M.driftPerMin([100,102,104,106,108,110,112,114],60))<0.01);
ok('rsi bounds',M.rsi([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],14)===100);
ok('ema',near(M.ema([1,2,3,4,5],3),4,0.5));
ok('sentiment pos',M.sentimentScore('Bitcoin surge to record high on ETF approval')>0);
ok('sentiment neg',M.sentimentScore('Crypto crash after hack and ban warning')<0);
ok('votes capped',near(M.applyVotes(0.5,[{dir:1,weight:1}],0.03),0.53,0.001));
ok('edge',near(M.edgePts(0.58,0.52),6,0.001));
ok('kelly zero no edge',M.kellyStake(0.5,0.52,100,5)===0);
ok('kelly capped 2%',M.kellyStake(0.9,0.52,100,5)<=2);
ok('kelly dollar cap',M.kellyStake(0.9,0.52,10000,5)===5);
ok('brier coinflip',near(M.brier([{p:0.5,hit:1},{p:0.5,hit:0}]),0.25,0.001));
ok('brier perfect',near(M.brier([{p:1,hit:1},{p:0,hit:0}]),0,0.001));
ok('logloss finite',isFinite(M.logLoss([{p:0.9,hit:0}])));
const picks=Array.from({length:10},(_,i)=>({p:0.75,hit:i<3?1:0,ts:i,signals:['EMA trend']}));
const bk=M.calibrationBuckets(picks);
ok('bucket actual 30%',near(bk[7].actual,0.3,0.001));
ok('auto-shrink cools hot',M.autoShrink(0.75,bk)<0.75);
ok('auto-shrink needs 8+',M.autoShrink(0.75,M.calibrationBuckets(picks.slice(0,5)))===0.75);
const ss=M.signalStats(Array.from({length:25},(_,i)=>({hit:i<5?1:0,signals:['RSI']})));
ok('kill switch losing signal',ss[0].killed===true);
ok('walk-forward needs 20',M.walkForward(picks)===null);
ok('walk-forward works',M.walkForward(Array.from({length:24},(_,i)=>({p:0.6,hit:i%2,ts:i})))!==null);
// --- Timeframes 5m/15m/1h/4h/24h (+1m kept) ---
ok('all six timeframes exist',M.TIMEFRAMES.map(t=>t.minutes).join(',')==='1,5,15,60,240,1440');
ok('kraken interval mapping',M.TIMEFRAMES.map(t=>t.krakenInterval).join(',')==='1,5,15,60,240,1440');
ok('timeframeConfig 4h',M.timeframeConfig(240).label==='4h'&&M.timeframeConfig(240).krakenInterval===240);
ok('timeframeConfig 24h',M.timeframeConfig(1440).label==='24h'&&M.timeframeConfig(1440).krakenInterval===1440);
ok('timeframeConfig unknown null',M.timeframeConfig(30)===null);
ok('longer horizon = longer vol lookback',M.timeframeConfig(1440).volWindow>M.timeframeConfig(1).volWindow);
// Vol conversion: 5m candle returns stdev / sqrt(5) = per-minute vol
const closes5=[100,101,99,102,98,103,97,104,100,105,99,106];
const rawSd=M.stdev(M.logReturns(closes5));
ok('vol from 5m candles scales sqrt-time',near(M.realizedVolPerMinFromCandles(closes5,5,60),rawSd/Math.sqrt(5),1e-12));
ok('vol from 1440m candles scales sqrt-time',near(M.realizedVolPerMinFromCandles(closes5,1440,60),rawSd/Math.sqrt(1440),1e-12));
ok('vol bad interval null',M.realizedVolPerMinFromCandles(closes5,0,60)===null);
ok('legacy vol = 1m candles',near(M.realizedVolPerMin(closes5,60),M.realizedVolPerMinFromCandles(closes5,1,60),1e-12));
// Drift conversion: linear in time
ok('drift from 60m candles = 1m drift / 60',
  near(M.driftPerMinFromCandles(closes5,60,60),M.driftPerMinFromCandles(closes5,1,60)/60,1e-12));
ok('drift bad interval zero',M.driftPerMinFromCandles(closes5,0,60)===0);
// Horizon sigma / expected move sqrt-time scaling
ok('horizon sigma 24h vs 1m',near(M.horizonSigma(0.001,1440)/M.horizonSigma(0.001,1),Math.sqrt(1440),1e-9));
ok('expected move 4h = 1h x2',near(M.expectedMove(100000,0.001,240),M.expectedMove(100000,0.001,60)*2,1e-6));
ok('expected move bad input null',M.expectedMove(100000,0,60)===null);
// Same distance is fewer sigma at longer horizon -> prob closer to 50%
ok('24h prob closer to 50 than 5m',
  Math.abs(M.probAbove(100,102,0.001,1440,0)-0.5)<Math.abs(M.probAbove(100,102,0.001,5,0)-0.5));
ok('sigma distance shrinks with horizon',
  Math.abs(M.sigmaDistance(100,102,0.001,1440))<Math.abs(M.sigmaDistance(100,102,0.001,15)));
// Paper log stats include 4h and 24h
const tfPicks=[
  {tf:5,p:0.6,hit:1},{tf:15,p:0.6,hit:0},{tf:60,p:0.7,hit:1},
  {tf:240,p:0.7,hit:1},{tf:240,p:0.7,hit:0},{tf:1440,p:0.8,hit:1},
  {tf:999,p:0.9,hit:1},{tf:240,p:0.7,hit:null}];
const tfs=M.timeframeStats(tfPicks);
ok('timeframeStats covers all horizons',tfs.length===6&&tfs[4].label==='4h'&&tfs[5].label==='24h');
ok('timeframeStats 4h hits/rate',tfs[4].n===2&&tfs[4].hits===1&&near(tfs[4].rate,0.5,1e-9));
ok('timeframeStats 24h graded',tfs[5].n===1&&tfs[5].hits===1&&tfs[5].brier!==null);
ok('timeframeStats empty honest null',tfs[0].n===0&&tfs[0].rate===null&&tfs[0].brier===null);
ok('calibration includes 4h/24h picks',M.calibrationBuckets(tfPicks.filter(x=>x.hit!==null&&x.tf!==999))[7].n===3
  &&M.calibrationBuckets(tfPicks.filter(x=>x.hit!==null&&x.tf!==999))[8].n===1);

// v2 gate/edge/merge/payout
const M2=require('../docs/math.js');
let assert=require('assert');
assert(Math.abs(M2.breakEvenFromPayout(0.9)-0.5263)<0.001);
assert.strictEqual(M2.realMoneyGate([]).open,false);
let many=[];for(let i=0;i<120;i++)many.push({p:0.7,hit:i%10<7?1:0,edge:10,ts:i,tf:60,side:'ABOVE',target:1});
assert.strictEqual(M2.realMoneyGate(many).open,true);
assert.strictEqual(M2.edgeBuckets(many)[2].n,120);
assert.strictEqual(M2.mergeLogs(many,many).length,120);
ok('v2 gate/edge/merge/payout',true);

console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
