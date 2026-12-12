import { useMemo } from 'react';
import { HOMEPAGE_BACKGROUNDS } from '../../utils/homepageBackgrounds';

function rand(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function DiwaliDiyas() {
  const diyas = Array.from({ length: 16 }, (_, i) => ({ left: 2 + i * 6.2, delay: rand(i + 1) * 2, dur: 1.8 + rand(i + 10) * 1.2, size: 0.8 + rand(i + 22) * 0.6 }));
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-amber-950/25 via-orange-900/10 to-yellow-900/20 dark:from-amber-950/60 dark:via-orange-950/35 dark:to-slate-950" />
      {diyas.map((d, i) => (
        <div key={i} className="absolute bottom-6 sm:bottom-8" style={{ left: `${d.left}%`, transform: `scale(${d.size})`, animation: `diyaFloat ${d.dur}s ease-in-out ${d.delay}s infinite alternate` }}>
          <div className="relative flex flex-col items-center">
            <div className="w-3 h-5 rounded-full bg-gradient-to-t from-orange-500 via-yellow-300 to-yellow-100" style={{ boxShadow: '0 -10px 22px 8px rgba(251,191,36,0.75), 0 -2px 6px 2px rgba(255,255,255,0.8)', animation: `flameFlicker ${0.8 + rand(i) * 0.5}s ease-in-out ${d.delay}s infinite alternate` }} />
            <div className="w-8 h-3 bg-gradient-to-b from-amber-600 to-amber-800 rounded-b-full rounded-t-sm -mt-0.5" />
            <div className="w-10 h-1.5 bg-amber-900/70 rounded-full -mt-0.5" />
          </div>
        </div>
      ))}
      {Array.from({ length: 40 }, (_, i) => (
        <span key={i} className="absolute rounded-full bg-yellow-200/80" style={{ width: 2 + rand(i + 30) * 4, height: 2 + rand(i + 30) * 4, left: `${rand(i + 40) * 100}%`, top: `${rand(i + 50) * 100}%`, animation: `sparkle ${2 + rand(i) * 2.5}s ease-in-out ${rand(i + 5) * 4}s infinite` }} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <div key={`l${i}`} className="absolute rounded-full bg-amber-400/10 blur-2xl" style={{ width: 120 + rand(i+70)*120, height: 120 + rand(i+70)*120, left: `${rand(i+80)*100}%`, top: `${rand(i+90)*100}%`, animation: `glowPulse ${5+rand(i)*2}s ease-in-out ${rand(i)*2}s infinite alternate` }} />
      ))}
      <style>{`@keyframes flameFlicker{0%{transform:scaleX(1) scaleY(1) rotate(-2deg);opacity:.9}100%{transform:scaleX(.85) scaleY(1.15) rotate(2deg);opacity:1}}@keyframes diyaFloat{0%{transform:translateY(0)}100%{transform:translateY(-8px)}}@keyframes sparkle{0%,100%{opacity:0;transform:scale(.5)}50%{opacity:1;transform:scale(1.2)}}@keyframes glowPulse{0%{opacity:.15;transform:scale(1)}100%{opacity:.35;transform:scale(1.2)}}`}</style>
    </div>
  );
}

function DiwaliFireworks() {
  const bursts = Array.from({ length: 14 }, (_, i) => ({ left: 5 + rand(i) * 90, top: 8 + rand(i + 9) * 75, delay: rand(i + 20) * 4, color: ['#f59e0b','#f43f5e','#22d3ee','#a78bfa','#4ade80','#fb7185','#fde047','#60a5fa'][i % 8] }));
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/30 via-indigo-950/20 to-slate-900/30 dark:from-slate-950/70 dark:via-indigo-950/50 dark:to-slate-950" />
      {bursts.map((b, i) => (
        <div key={i} className="absolute" style={{ left: `${b.left}%`, top: `${b.top}%` }}>
          {Array.from({ length: 12 }, (_, p) => {
            const angle = (p / 12) * Math.PI * 2;
            const dist = 26 + rand(i * 20 + p) * 26;
            return <span key={p} className="absolute rounded-full" style={{ width: 4, height: 4, background: b.color, boxShadow: `0 0 8px ${b.color}`, animation: `fwBurst 2.6s ease-out ${b.delay}s infinite`, '--tx': `${Math.cos(angle) * dist}px`, '--ty': `${Math.sin(angle) * dist}px` }} />;
          })}
          <span className="absolute rounded-full" style={{ width: 6, height: 6, left: -3, top: -3, background: b.color, boxShadow: `0 0 16px 6px ${b.color}`, animation: `fwCore 2.6s ease-out ${b.delay}s infinite` }} />
        </div>
      ))}
      {Array.from({ length: 30 }, (_, i) => (<span key={i} className="absolute rounded-full bg-yellow-100/60" style={{ width: 2, height: 2, left: `${rand(i+100)*100}%`, top: `${rand(i+120)*100}%`, animation: `sparkle ${2+rand(i)*3}s ease-in-out ${rand(i)*3}s infinite` }} />))}
      <style>{`@keyframes fwBurst{0%{transform:translate(0,0) scale(1);opacity:0}10%{opacity:1}100%{transform:translate(var(--tx),var(--ty)) scale(.2);opacity:0}}@keyframes fwCore{0%,100%{transform:scale(0);opacity:0}10%{transform:scale(1);opacity:1}60%{transform:scale(.4);opacity:0}}@keyframes sparkle{0%,100%{opacity:0}50%{opacity:.9}}`}</style>
    </div>
  );
}

function HoliColors() {
  const blobs = [
    { c: '#f43f5e', l: 5, t: 15, s: 180 }, { c: '#f59e0b', l: 75, t: 10, s: 200 }, { c: '#22c55e', l: 25, t: 60, s: 170 },
    { c: '#3b82f6', l: 85, t: 65, s: 160 }, { c: '#a855f7', l: 50, t: 35, s: 220 }, { c: '#ec4899', l: 10, t: 75, s: 150 },
    { c: '#06b6d4', l: 60, t: 75, s: 160 }, { c: '#84cc16', l: 40, t: 10, s: 140 },
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-pink-100/40 via-yellow-50/30 to-sky-100/40 dark:from-slate-950/60 dark:via-fuchsia-950/20 dark:to-slate-950" />
      {blobs.map((b, i) => (
        <span key={i} className="absolute rounded-full mix-blend-multiply dark:mix-blend-screen" style={{ width: b.s, height: b.s, left: `${b.l}%`, top: `${b.t}%`, background: b.c, opacity: 0.28, filter: 'blur(12px)', animation: `holiBlob ${5 + i * 0.7}s ease-in-out ${i * 0.3}s infinite alternate` }} />
      ))}
      {Array.from({ length: 45 }, (_, i) => (
        <span key={i} className="absolute rounded-full" style={{ width: 6 + rand(i) * 12, height: 6 + rand(i) * 12, left: `${rand(i + 2) * 100}%`, top: `-10%`, background: blobs[i % blobs.length].c, opacity: 0.7, animation: `holiFall ${3 + rand(i + 7) * 4}s linear ${rand(i + 3) * 5}s infinite` }} />
      ))}
      <style>{`@keyframes holiBlob{0%{transform:translate(0,0) scale(1)}100%{transform:translate(35px,-25px) scale(1.25)}}@keyframes holiFall{0%{transform:translateY(0) rotate(0deg);opacity:.8}100%{transform:translateY(110vh) rotate(260deg);opacity:0}}`}</style>
    </div>
  );
}

function IndependenceTricolor() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-orange-100/50 via-white/40 to-green-100/50 dark:from-orange-950/30 dark:via-slate-950/40 dark:to-green-950/30" />
      <div className="absolute -top-10 -left-10 w-80 h-80 rounded-full bg-orange-400/20 blur-3xl" style={{ animation: 'triFloat 8s ease-in-out infinite alternate' }} />
      <div className="absolute top-1/3 -right-10 w-80 h-80 rounded-full bg-green-500/20 blur-3xl" style={{ animation: 'triFloat 9s ease-in-out 1s infinite alternate-reverse' }} />
      <div className="absolute bottom-10 left-1/4 w-72 h-72 rounded-full bg-orange-300/10 blur-3xl" style={{ animation: 'triFloat 10s ease-in-out 2s infinite alternate' }} />
      <div className="absolute top-10 right-1/4 w-72 h-72 rounded-full bg-green-400/10 blur-3xl" style={{ animation: 'triFloat 10s ease-in-out 1.5s infinite alternate-reverse' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.08] dark:opacity-[0.12]" style={{ animation: 'chakraSpin 18s linear infinite' }}>
        <svg width="320" height="320" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#1e40af" strokeWidth="2"/><circle cx="50" cy="50" r="6" fill="#1e40af"/>{Array.from({length:24},(_,i)=>(<line key={i} x1="50" y1="50" x2="50" y2="6" stroke="#1e40af" strokeWidth="1.2" transform={`rotate(${i*15} 50 50)`}/>))}</svg>
      </div>
      {Array.from({length:36},(_,i)=>(<span key={i} className="absolute rounded-sm" style={{width:18+rand(i)*24,height:4,left:`${rand(i+2)*100}%`,top:`${rand(i+3)*100}%`,background:['#f97316','#ffffff','#16a34a'][i%3],opacity:0.4,animation:`confetti ${4+rand(i)*4}s linear ${rand(i)*4}s infinite`}} />))}
      <style>{`@keyframes chakraSpin{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}@keyframes triFloat{0%{transform:translateY(0)}100%{transform:translateY(35px)}}@keyframes confetti{0%{transform:translateY(-20px) rotate(0deg);opacity:0}10%{opacity:.55}100%{transform:translateY(110vh) rotate(360deg);opacity:0}}`}</style>
    </div>
  );
}

function RepublicDay() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-orange-100/40 via-white/30 to-green-100/40 dark:from-orange-950/30 dark:via-slate-950/50 dark:to-green-950/30" />
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="absolute rounded-full border border-sky-500/20 dark:border-sky-400/15" style={{ width: 120 + i * 110, height: 120 + i * 110, left: '50%', top: '55%', transform: 'translate(-50%,-50%)', animation: `pulseRing ${3 + i * 0.4}s ease-in-out ${i * 0.3}s infinite` }} />
      ))}
      <div className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 opacity-15 dark:opacity-20" style={{ animation: 'chakraSpin2 20s linear infinite' }}>
        <svg width="220" height="220" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#1d4ed8" strokeWidth="2.5"/>{Array.from({length:24},(_,i)=>(<circle key={i} cx="50" cy="8" r="2" fill="#1d4ed8" transform={`rotate(${i*15} 50 50)`}/>))}{Array.from({length:24},(_,i)=>(<line key={i} x1="50" y1="50" x2="50" y2="10" stroke="#1d4ed8" strokeWidth="1" transform={`rotate(${i*15} 50 50)`}/>))}</svg>
      </div>
      {Array.from({length:24},(_,i)=>(<span key={i} className="absolute rounded-sm" style={{width:16+rand(i)*20,height:4,left:`${rand(i+10)*100}%`,top:`${rand(i+20)*100}%`,background:['#f97316','#e2e8f0','#16a34a'][i%3],opacity:0.35,animation:`confetti ${5+rand(i)*4}s linear ${rand(i)*4}s infinite`}} />))}
      <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-orange-500 via-white to-green-600 opacity-60" />
      <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-orange-500 via-white to-green-600 opacity-60" />
      <style>{`@keyframes pulseRing{0%,100%{transform:translate(-50%,-50%) scale(1);opacity:.35}50%{transform:translate(-50%,-50%) scale(1.06);opacity:.8}}@keyframes chakraSpin2{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}@keyframes confetti{0%{transform:translateY(-20px) rotate(0deg);opacity:0}10%{opacity:.5}100%{transform:translateY(110vh) rotate(360deg);opacity:0}}`}</style>
    </div>
  );
}

function Rakhi() {
  const threads = Array.from({ length: 14 }, (_, i) => ({ left: 2 + i * 7.2, delay: rand(i + 4) * 2, h: 80 + rand(i+30)*90 }));
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-rose-50/50 via-amber-50/30 to-orange-50/40 dark:from-rose-950/30 dark:via-slate-950/50 dark:to-amber-950/20" />
      {threads.map((t, i) => (
        <div key={i} className="absolute top-0" style={{ left: `${t.left}%`, transformOrigin: 'top center', animation: `swing ${2.5 + rand(i) * 1.5}s ease-in-out ${t.delay}s infinite alternate` }}>
          <div className="w-px mx-auto bg-gradient-to-b from-amber-400 to-rose-400 opacity-50" style={{ height: t.h }} />
          <div className="w-10 h-10 -mt-1 rounded-full border-4 border-amber-400 bg-gradient-to-br from-rose-400 to-orange-500 shadow-lg" style={{ boxShadow: '0 0 14px rgba(251,113,133,0.45)' }}>
            <div className="w-full h-full rounded-full border-2 border-yellow-200/70 flex items-center justify-center text-[10px] text-yellow-100 font-bold">✦</div>
          </div>
        </div>
      ))}
      {Array.from({ length: 20 }, (_, i) => (<span key={i} className="absolute text-rose-300/40 dark:text-rose-300/20" style={{ left: `${rand(i+10)*100}%`, top: `${10+rand(i+20)*85}%`, fontSize: 14+rand(i)*12, animation: `floatUp ${5+rand(i)*3}s ease-in-out ${rand(i)*3}s infinite` }}>❤</span>))}
      <style>{`@keyframes swing{0%{transform:rotate(-7deg)}100%{transform:rotate(7deg)}}@keyframes floatUp{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-18px);opacity:.5}}`}</style>
    </div>
  );
}

function NavratriGarba() {
  const colors = ['#e11d48','#f59e0b','#16a34a','#2563eb','#9333ea','#ea580c','#06b6d4'];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-fuchsia-100/30 via-amber-50/20 to-orange-100/30 dark:from-fuchsia-950/30 dark:via-slate-950/50 dark:to-orange-950/20" />
      {Array.from({ length: 22 }, (_, i) => (
        <div key={i} className="absolute bottom-6 sm:bottom-10" style={{ left: `${1 + i * 4.6}%`, animation: `dandiya ${1.1 + rand(i) * 0.7}s ease-in-out ${rand(i) * 1.2}s infinite alternate` }}>
          <div className="w-2 h-20 sm:h-28 rounded-full" style={{ background: `linear-gradient(to bottom, ${colors[i%colors.length]}, ${colors[(i+2)%colors.length]})`, transform: `rotate(${ -20 + (i%2)*40 }deg)`, boxShadow: `0 0 10px ${colors[i%colors.length]}55` }} />
        </div>
      ))}
      {Array.from({ length: 36 }, (_, i) => (<span key={i} className="absolute rounded-full" style={{ width: 5+rand(i)*4, height: 5+rand(i)*4, left: `${rand(i+30)*100}%`, top: `${rand(i+40)*100}%`, background: colors[i%colors.length], opacity: 0.55, animation: `sparkle ${2+rand(i)*2}s ease-in-out ${rand(i)*2}s infinite` }} />))}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-fuchsia-200/20 to-transparent dark:from-fuchsia-900/15" />
      <style>{`@keyframes dandiya{0%{transform:rotate(-14deg) translateY(0)}100%{transform:rotate(14deg) translateY(-10px)}}@keyframes sparkle{0%,100%{opacity:0;transform:scale(.5)}50%{opacity:.9;transform:scale(1.3)}}`}</style>
    </div>
  );
}

function DurgaPuja() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-red-100/40 via-amber-50/30 to-orange-100/30 dark:from-red-950/35 dark:via-amber-950/15 dark:to-slate-950/60" />
      <div className="absolute left-1/2 top-16 -translate-x-1/2 w-80 h-80 rounded-full bg-red-500/10 blur-3xl" style={{ animation: 'pujaGlow 4s ease-in-out infinite alternate' }} />
      <div className="absolute left-[10%] top-1/3 w-52 h-52 rounded-full bg-amber-400/10 blur-3xl" style={{ animation: 'pujaGlow 5s ease-in-out 1s infinite alternate' }} />
      <div className="absolute right-[10%] top-1/4 w-52 h-52 rounded-full bg-orange-400/10 blur-3xl" style={{ animation: 'pujaGlow 5.5s ease-in-out 0.5s infinite alternate' }} />
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="absolute" style={{ left: '50%', top: '42%', transform: `translate(-50%,-50%) rotate(${i * 30}deg) translateY(-110px)` }}>
          <div className="w-3 h-3 rounded-full bg-amber-400" style={{ boxShadow: '0 0 14px 5px rgba(251,191,36,0.75)', animation: `sparkle ${1.5 + rand(i)*1}s ease-in-out ${rand(i)*1}s infinite` }} />
        </div>
      ))}
      <div className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 text-red-500/15 dark:text-red-400/10" style={{ fontSize: 200, lineHeight: 1 }}>🔱</div>
      {Array.from({ length: 30 }, (_, i) => (<span key={i} className="absolute text-amber-400/50" style={{ left: `${rand(i+60)*100}%`, top: `${rand(i+70)*100}%`, fontSize: 8+rand(i)*10, animation: `floatUp ${4+rand(i)*3}s ease-in-out ${rand(i)*2}s infinite` }}>✦</span>))}
      <style>{`@keyframes pujaGlow{0%{transform:translateX(-50%) scale(1);opacity:.5}100%{transform:translateX(-50%) scale(1.25);opacity:.9}}@keyframes floatUp{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-18px);opacity:.7}}@keyframes sparkle{0%,100%{opacity:.2;transform:scale(.6)}50%{opacity:1;transform:scale(1.4)}}`}</style>
    </div>
  );
}

function GaneshChaturthi() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-orange-100/40 via-yellow-50/30 to-rose-100/30 dark:from-orange-950/30 dark:via-slate-950/50 dark:to-rose-950/20" />
      {Array.from({ length: 16 }, (_, i) => (
        <div key={i} className="absolute" style={{ left: `${rand(i+10)*100}%`, top: `${5 + rand(i+20)*80}%`, animation: `floatUp ${4 + rand(i) * 3}s ease-in-out ${rand(i) * 2}s infinite` }}>
          <div className="rounded-full bg-gradient-to-br from-orange-300 to-amber-500 opacity-25 dark:opacity-20" style={{ width: 20+rand(i)*30, height: 20+rand(i)*30 }} />
        </div>
      ))}
      {Array.from({ length: 28 }, (_, i) => (<span key={i} className="absolute" style={{ left: `${rand(i+80)*100}%`, top: `${5+rand(i+90)*90}%`, fontSize: 16+rand(i)*16, opacity: 0.28, animation: `petal ${5+rand(i)*3}s ease-in-out ${rand(i)*3}s infinite` }}>{['🌸','🌼','🪷','🍬','🌺'][i%5]}</span>))}
      <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-orange-200/30 to-transparent dark:from-orange-950/30" />
      <style>{`@keyframes floatUp{0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}}@keyframes petal{0%,100%{transform:translateY(0) rotate(0deg);opacity:.15}50%{transform:translateY(-14px) rotate(20deg);opacity:.4}}`}</style>
    </div>
  );
}

function Janmashtami() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-100/40 via-sky-50/20 to-yellow-50/30 dark:from-indigo-950/45 dark:via-slate-950/60 dark:to-blue-950/30" />
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="absolute" style={{ left: `${4 + i * 9.5}%`, top: `${8 + (i%3)*22}%`, animation: `feather ${3 + i*0.3}s ease-in-out ${i*0.25}s infinite alternate` }}>
          <svg width="28" height="60" viewBox="0 0 28 60"><ellipse cx="14" cy="20" rx="10" ry="18" fill="#22c55e" opacity="0.35"/><ellipse cx="14" cy="18" rx="5" ry="9" fill="#3b82f6" opacity="0.55"/><ellipse cx="14" cy="17" rx="2.5" ry="4" fill="#1e3a8a" opacity="0.75"/></svg>
        </div>
      ))}
      {Array.from({ length: 30 }, (_, i) => (<span key={i} className="absolute text-yellow-300/60" style={{ left: `${rand(i+100)*100}%`, top: `${rand(i+110)*100}%`, fontSize: 6+rand(i)*10, animation: `sparkle ${2+rand(i)*2}s ease-in-out ${rand(i)*2}s infinite` }}>✦</span>))}
      <div className="absolute bottom-10 right-10 text-6xl opacity-15 dark:opacity-20" style={{ animation: 'floatUp 4s ease-in-out infinite' }}>🪈</div>
      <div className="absolute top-10 left-8 text-5xl opacity-10 dark:opacity-15" style={{ animation: 'floatUp 5s ease-in-out 1s infinite' }}>🪶</div>
      <style>{`@keyframes feather{0%{transform:rotate(-8deg) translateY(0)}100%{transform:rotate(8deg) translateY(-12px)}}@keyframes sparkle{0%,100%{opacity:.1;transform:scale(.5)}50%{opacity:.8;transform:scale(1.3)}}@keyframes floatUp{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}`}</style>
    </div>
  );
}

function EidCrescent() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-emerald-100/35 via-teal-50/25 to-slate-100/35 dark:from-emerald-950/45 dark:via-slate-950/60 dark:to-teal-950/35" />
      <div className="absolute top-10 right-[10%] opacity-35 dark:opacity-45" style={{ animation: 'floatUp 5s ease-in-out infinite' }}>
        <svg width="110" height="110" viewBox="0 0 100 100"><defs><mask id="cres2"><rect width="100" height="100" fill="white"/><circle cx="62" cy="40" r="28" fill="black"/></mask></defs><circle cx="45" cy="50" r="32" fill="#fbbf24" mask="url(#cres2)"/></svg>
      </div>
      <div className="absolute top-20 left-[8%] opacity-20 dark:opacity-30" style={{ animation: 'floatUp 6s ease-in-out 1s infinite' }}>
        <svg width="60" height="60" viewBox="0 0 100 100"><defs><mask id="cres3"><rect width="100" height="100" fill="white"/><circle cx="62" cy="40" r="28" fill="black"/></mask></defs><circle cx="45" cy="50" r="32" fill="#fde68a" mask="url(#cres3)"/></svg>
      </div>
      {Array.from({ length: 40 }, (_, i) => (<span key={i} className="absolute text-amber-300/70 dark:text-amber-200/50" style={{ left: `${rand(i+120)*100}%`, top: `${rand(i+130)*100}%`, fontSize: 5+rand(i)*10, animation: `twinkle ${1.8+rand(i)*2}s ease-in-out ${rand(i)*2}s infinite` }}>✦</span>))}
      <div className="absolute bottom-0 left-0 right-0 h-24 opacity-10 dark:opacity-15" style={{ background: 'repeating-linear-gradient(90deg, #059669 0 20px, transparent 20px 40px)' }} />
      <style>{`@keyframes twinkle{0%,100%{opacity:.15;transform:scale(.7)}50%{opacity:1;transform:scale(1.25)}}@keyframes floatUp{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}`}</style>
    </div>
  );
}

function ChristmasSparkle() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-red-50/30 via-green-50/20 to-slate-100/30 dark:from-red-950/25 dark:via-green-950/25 dark:to-slate-950/60" />
      {Array.from({ length: 50 }, (_, i) => (<span key={i} className="absolute rounded-full" style={{ width: 4+rand(i)*6, height: 4+rand(i)*6, left: `${rand(i+140)*100}%`, top: `-5%`, background: ['#ef4444','#22c55e','#fbbf24','#60a5fa','#f9fafb'][i%5], animation: `snow ${4+rand(i+1)*5}s linear ${rand(i)*5}s infinite` }} />))}
      {Array.from({ length: 20 }, (_, i) => (<span key={i} className="absolute" style={{ left: `${2+i*5}%`, top: `${8+(i%4)*18}%`, width: 8, height: 8, borderRadius: 999, background: ['#fbbf24','#ef4444','#22c55e','#60a5fa'][i%4], boxShadow: `0 0 12px ${['#fbbf24','#ef4444','#22c55e','#60a5fa'][i%4]}`, animation: `twinkle ${1+rand(i)*1.5}s ease-in-out ${rand(i)*2}s infinite` }} />))}
      <style>{`@keyframes snow{0%{transform:translateY(0) translateX(0);opacity:.85}100%{transform:translateY(110vh) translateX(25px);opacity:.1}}@keyframes twinkle{0%,100%{opacity:.2;transform:scale(.6)}50%{opacity:1;transform:scale(1.5)}}`}</style>
    </div>
  );
}

function PongalHarvest() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-amber-100/45 via-yellow-50/35 to-lime-100/35 dark:from-amber-950/35 dark:via-yellow-950/15 dark:to-lime-950/25" />
      <div className="absolute -top-10 right-10 w-48 h-48 rounded-full bg-amber-300/35 blur-2xl" style={{ animation: 'sunPulse 5s ease-in-out infinite' }} />
      <div className="absolute top-20 left-10 w-40 h-40 rounded-full bg-yellow-200/25 blur-2xl" style={{ animation: 'sunPulse 6s ease-in-out 1s infinite' }} />
      {Array.from({ length: 22 }, (_, i) => (
        <div key={i} className="absolute bottom-0" style={{ left: `${-2 + i * 4.8}%`, transformOrigin: 'bottom center', animation: `sway ${2.4 + rand(i)*1.4}s ease-in-out ${rand(i)*1.5}s infinite alternate` }}>
          <div className="w-1 h-24 sm:h-36 bg-gradient-to-t from-lime-700/45 to-yellow-500/55 rounded-full mx-auto" />
          <div className="w-3 h-6 bg-yellow-400/55 rounded-full -mt-28 sm:-mt-40 mx-auto" />
          <div className="w-2 h-4 bg-yellow-300/50 rounded-full -mt-32 sm:-mt-44 ml-2" />
        </div>
      ))}
      <style>{`@keyframes sway{0%{transform:rotate(-5deg)}100%{transform:rotate(5deg)}}@keyframes sunPulse{0%,100%{transform:scale(1);opacity:.5}50%{transform:scale(1.2);opacity:.85}}`}</style>
    </div>
  );
}

function OnamPookalam() {
  const rings = ['#f97316','#facc15','#fb7185','#a78bfa','#4ade80','#38bdf8','#f472b6'];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-emerald-50/30 via-yellow-50/20 to-orange-50/30 dark:from-emerald-950/25 dark:via-slate-950/50 dark:to-orange-950/20" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-25 dark:opacity-30" style={{ animation: 'pookalamSpin 50s linear infinite' }}>
        {rings.map((c, i) => (
          <div key={i} className="absolute rounded-full border-8" style={{ width: 90 + i * 70, height: 90 + i * 70, borderColor: c, left: '50%', top: '50%', transform: 'translate(-50%,-50%)', borderStyle: i % 2 === 0 ? 'solid' : 'dotted' }} />
        ))}
      </div>
      {Array.from({ length: 30 }, (_, i) => (<span key={i} className="absolute" style={{ left: `${rand(i+160)*100}%`, top: `${rand(i+170)*100}%`, fontSize: 14+rand(i)*14, opacity: 0.3, animation: `floatUp ${4+rand(i)*3}s ease-in-out ${rand(i)*2}s infinite` }}>{['🌼','🌸','🏵️','🌺','🌻'][i%5]}</span>))}
      <style>{`@keyframes pookalamSpin{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}@keyframes floatUp{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}`}</style>
    </div>
  );
}

function MakarSankranti() {
  const kites = [
    { c: '#ef4444', l: 8, t: 15, d: 0 }, { c: '#3b82f6', l: 75, t: 10, d: 1 }, { c: '#f59e0b', l: 42, t: 28, d: 0.5 },
    { c: '#22c55e', l: 20, t: 45, d: 1.5 }, { c: '#a855f7', l: 85, t: 42, d: 2 }, { c: '#ec4899', l: 58, t: 8, d: 0.8 },
    { c: '#06b6d4', l: 30, t: 12, d: 1.2 }, { c: '#f97316', l: 65, t: 50, d: 1.8 }, { c: '#84cc16', l: 5, t: 55, d: 0.3 }, { c: '#e11d48', l: 92, t: 18, d: 2.2 },
  ];
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-sky-100/55 via-amber-50/25 to-orange-50/35 dark:from-sky-950/45 dark:via-slate-950/60 dark:to-amber-950/25" />
      {kites.map((k, i) => {
        const dx = 30 + rand(i + 300) * 55;
        const dy = 25 + rand(i + 320) * 45;
        const rot = 6 + rand(i + 340) * 10;
        const dur = 4.5 + rand(i + 360) * 3.5;
        const delay = rand(i + 380) * 2.5;
        return (
          <div
            key={i}
            className="absolute"
            style={{
              left: `${k.l}%`,
              top: `${k.t}%`,
              animation: `kiteFly ${dur}s ease-in-out ${delay}s infinite`,
              '--dx': `${dx}px`,
              '--dy': `${-dy}px`,
              '--dx2': `${-dx * 0.45}px`,
              '--dy2': `${-dy * 0.6}px`,
              '--dx3': `${dx * 0.25}px`,
              '--dy3': `${-dy * 0.3}px`,
              '--r1': `${-rot}deg`,
              '--r2': `${rot}deg`,
              '--r3': `${-(rot * 0.5)}deg`,
            }}
          >
            <div style={{ width: 26 + rand(i) * 10, height: 26 + rand(i) * 10, background: k.c, transform: 'rotate(45deg)', borderRadius: 4, boxShadow: `0 4px 12px ${k.c}66` }} />
            <div className="absolute left-1/2 top-[28px] w-px h-20 bg-slate-400/40" style={{ transform: 'translateX(-50%)' }} />
          </div>
        );
      })}
      {Array.from({ length: 16 }, (_, i) => (<div key={i} className="absolute h-px bg-slate-400/20" style={{ left: `${rand(i + 200) * 90}%`, top: `${35 + rand(i + 210) * 60}%`, width: 60 + rand(i) * 120, transform: `rotate(${-25 + rand(i) * 50}deg)` }} />))}
      <style>{`
        @keyframes kiteFly {
          0%   { transform: translate(0px, 0px) rotate(var(--r1)); }
          20%  { transform: translate(var(--dx2), var(--dy)) rotate(var(--r2)); }
          45%  { transform: translate(var(--dx), var(--dy2)) rotate(var(--r3)); }
          70%  { transform: translate(var(--dx3), var(--dy3)) rotate(var(--r2)); }
          100% { transform: translate(0px, 0px) rotate(var(--r1)); }
        }
      `}</style>
    </div>
  );
}

const BG_MAP = {
  diwali_diyas: DiwaliDiyas,
  diwali_fireworks: DiwaliFireworks,
  holi_colors: HoliColors,
  independence_tricolor: IndependenceTricolor,
  republic_day: RepublicDay,
  rakhi: Rakhi,
  navratri_garba: NavratriGarba,
  durga_puja: DurgaPuja,
  ganesh_chaturthi: GaneshChaturthi,
  janmashtami: Janmashtami,
  eid_crescent: EidCrescent,
  christmas_sparkle: ChristmasSparkle,
  pongal_harvest: PongalHarvest,
  onam_pookalam: OnamPookalam,
  makar_sankranti: MakarSankranti,
};

export default function DynamicHomepageBackground({ backgroundKey, variant = 'block', className = '' }) {
  const Comp = BG_MAP[backgroundKey];
  const meta = useMemo(() => HOMEPAGE_BACKGROUNDS.find((b) => b.key === backgroundKey), [backgroundKey]);
  if (!Comp) return null;

  if (variant === 'full') {
    return (
      <div className={`fixed inset-0 overflow-hidden pointer-events-none z-0 ${className}`} aria-hidden="true">
        <div className="absolute inset-0 bg-white dark:bg-slate-950" />
        <Comp />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-56 sm:h-72 md:h-80 rounded-2xl md:rounded-3xl border border-slate-200/70 dark:border-slate-800 overflow-hidden mt-2 ${className}`}>
      <Comp />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-white/70 via-white/10 to-transparent dark:from-slate-950/60 dark:via-slate-950/0">
        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
          <span className="mr-1.5">{meta?.emoji}</span>
          {meta?.label || 'Festive Background'}
        </p>
      </div>
    </div>
  );
}

export { HOMEPAGE_BACKGROUNDS };
