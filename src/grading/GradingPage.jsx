import { useEffect, useRef, useState } from "react";
import { CLIPS, DEFAULT_SLIDERS, PROJECT } from "./clips";
import { asset } from "../lib/media";
import { FOCUS } from "../components/work/ui";

const TABS = ["Media", "Cut", "Edit", "Color", "Fairlight", "Deliver"];
const GRAT = [128, 256, 384, 512, 640, 768, 896];
const DIGITS = { temp: 1, contrast: 3, pivot: 3 };
const TOP = [["temp", "Temp"], ["tint", "Tint"], ["contrast", "Contrast"], ["pivot", "Pivot"], ["detail", "Mid/Detail"]];
const BOTTOM = [["boost", "Color Boost"], ["shadows", "Shadows"], ["highlights", "Highlights"], ["sat", "Saturation"], ["hue", "Hue"], ["mix", "Lum Mix"]];
const WHEELS = [["lift", "Lift"], ["gamma", "Gamma"], ["gain", "Gain"], ["offset", "Offset"]];
const HUES = "conic-gradient(from 0deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad = (n) => String(n).padStart(2, "0");
const timecode = (t) => `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(Math.floor(t) % 60)}:${pad(Math.floor((t % 1) * 24))}`;
const fmt = (k, n) => Number(n).toFixed(DIGITS[k] ?? 2);
function Box({ children, hotKey, hot, className = "" }) {
  const on = hot === hotKey;
  return (
    <div className={`transition duration-200 ${hot && !on ? "opacity-30" : ""} ${on ? "[filter:drop-shadow(0_0_8px_rgba(245,183,0,0.55))]" : ""} ${className}`}>
      {children}
    </div>
  );
}

function Field({ k, label, value, hot }) {
  return (
    <Box hotKey={k} hot={hot} className="text-center">
      <p className="text-[10px] uppercase tracking-wider text-bone/55">{label}</p>
      <p className={`mt-1 border border-bone/10 bg-black/50 px-1 py-0.5 font-mono text-xs tabular-nums text-bone/90 ${hot === k ? "!border-gold !text-gold" : ""}`}>{fmt(k, value)}</p>
    </Box>
  );
}

function Wheel({ id, name, data, hot }) {
  const on = hot === id;
  return (
    <Box hotKey={id} hot={hot} className="text-center">
      <p className={`mb-2 text-xs font-semibold ${on ? "text-gold" : "text-bone/80"}`}>{name}</p>
      <div className="relative mx-auto aspect-square w-full max-w-[104px]" aria-hidden="true">
        <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle,#0d0d0d 0 60%,transparent 61%),${HUES}`, opacity: on ? 1 : 0.85 }} />
        <div className="absolute inset-[18%] rounded-full border border-bone/10" />
        <div className="absolute left-1/2 top-[18%] h-[64%] w-px bg-bone/15" />
        <div className="absolute left-[18%] top-1/2 h-px w-[64%] bg-bone/15" />
        <div className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black bg-bone ${on ? "!bg-gold" : ""}`} style={{ left: `${50 + data.x * 30}%`, top: `${50 + data.y * 30}%` }} />
      </div>
      <div className="mt-3 flex justify-center gap-1">
        {data.v.map((n, i) => (
          <span key={i} className="min-w-[30px] border border-bone/10 bg-black/50 px-0.5 py-0.5 font-mono text-[10px] tabular-nums text-bone/85">{Number(n).toFixed(2)}</span>
        ))}
      </div>
      <div className="mx-auto mt-2 h-3 w-full max-w-[104px] rounded-full bg-black/60 [background-image:repeating-linear-gradient(90deg,rgba(244,241,232,0.25)_0_1px,transparent_1px_4px)]" aria-hidden="true" />
    </Box>
  );
}

function Ruler({ vertical, total }) {
  const marks = Array.from({ length: 11 }, (_, i) => i);
  return (
    <div className={`pointer-events-none relative select-none font-mono text-[9px] tabular-nums text-bone/45 ${vertical ? "w-7 border-r" : "h-5 border-b"} border-bone/10`} aria-hidden="true">
      <div className="absolute inset-0" style={{ backgroundImage: `repeating-linear-gradient(${vertical ? "180deg" : "90deg"},rgba(244,241,232,0.3) 0 1px,transparent 1px 10%)` }} />
      {marks.map((i) => (
        <span key={i} className={`absolute ${vertical ? "right-1" : "top-1"}`} style={vertical ? { top: `${i * 10}%` } : { left: `${i * 10}%` }}>
          {i === 0 || i === 10 ? "" : Math.round((total * i) / 10)}
        </span>
      ))}
    </div>
  );
}

function Graticule({ labels }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {GRAT.map((v) => (
        <div key={v} className="absolute inset-x-0 h-px bg-gold/35" style={{ top: `${100 - (v / 1023) * 100}%` }}>
          {labels && <span className="absolute -top-1.5 left-1 font-mono text-[9px] tabular-nums text-gold/70">{v}</span>}
        </div>
      ))}
    </div>
  );
}

// Plots the REAL playing frame: a tiny copy of the video is read and drawn as a waveform and an RGB parade.
function Scopes({ videoRef, live }) {
  const wf = useRef(null);
  const pr = useRef(null);
  useEffect(() => {
    const v = videoRef.current;
    const a = wf.current;
    const b = pr.current;
    if (!live || !v || !a || !b) return undefined;
    const small = document.createElement("canvas");
    small.width = 128;
    small.height = 72;
    const sx = small.getContext("2d", { willReadFrequently: true });
    const A = a.getContext("2d");
    const B = b.getContext("2d");
    const colors = ["rgba(255,70,70,0.2)", "rgba(70,255,90,0.2)", "rgba(80,130,255,0.22)"];
    let raf = 0;
    let last = 0;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 33 || v.readyState < 2) return;
      last = now;
      let d;
      try {
        sx.drawImage(v, 0, 0, 128, 72);
        d = sx.getImageData(0, 0, 128, 72).data;
      } catch {
        cancelAnimationFrame(raf);
        return;
      }
      A.clearRect(0, 0, 256, 128);
      B.clearRect(0, 0, 256, 128);
      A.globalCompositeOperation = "lighter";
      B.globalCompositeOperation = "lighter";
      A.fillStyle = "rgba(244,241,232,0.1)";
      for (let y = 0; y < 72; y += 2) {
        for (let x = 0; x < 128; x++) {
          const i = (y * 128 + x) * 4;
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          A.fillRect(x * 2, 127 - (l / 255) * 127, 2, 1);
          for (let c = 0; c < 3; c++) {
            B.fillStyle = colors[c];
            B.fillRect(c * 86 + x * 0.66, 127 - (d[i + c] / 255) * 127, 1, 1);
          }
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      A.clearRect(0, 0, 256, 128);
      B.clearRect(0, 0, 256, 128);
    };
  }, [live, videoRef]);

  const box = "relative aspect-[2/1] w-full border border-bone/10 bg-black/60";
  return (
    <div className="grid gap-4">
      {[["Waveform", wf, true], ["RGB Parade", pr, false]].map(([name, ref, labels]) => (
        <div key={name}>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-bone/55">{name}</p>
          <div className={box}>
            <Graticule labels={labels} />
            <canvas ref={ref} width={256} height={128} className="absolute inset-0 h-full w-full" aria-hidden="true" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Clip({ clip, index, onTime }) {
  const sliders = { ...DEFAULT_SLIDERS, ...clip.sliders };
  const vref = useRef(null);
  const root = useRef(null);
  const frame = useRef(null);
  const pointer = useRef("mouse");
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tabOn, setTabOn] = useState(true);
  const [live, setLive] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hot, setHot] = useState(null);
  const [still] = useState(reduced);
  const [started, setStarted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const portrait = clip.aspect === "9/16";
  const [w, h] = clip.res.split("x").map(Number);
  const want = near && visible && tabOn && (!still || started);

  useEffect(() => {
    const o1 = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "300px" });
    // Watch the video frame itself. The whole section is taller than a phone screen, so it could never be "half visible".
    const o2 = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    o1.observe(root.current);
    o2.observe(frame.current);
    const vis = () => setTabOn(!document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => {
      o1.disconnect();
      o2.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  useEffect(() => {
    const v = vref.current;
    if (!v || !near) return;
    if (want) {
      v.defaultMuted = true; // iOS needs the muted attribute on the tag, not only the property
      v.play()?.catch(() => setBlocked(true)); // e.g. iPhone Low Power Mode: wait for a tap
    } else v.pause();
  }, [want, near]);

  const pick = (t) => setHot(t);
  const tapPlay = () => {
    setStarted(true);
    setBlocked(false);
    vref.current?.play()?.catch(() => {});
  };
  return (
    <section ref={root} id={clip.id} aria-labelledby={`${clip.id}-h`} className={`scroll-mt-20 border-t border-bone/10 px-[4vw] py-10 transition duration-700 motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none sm:py-14 ${near ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}>
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-mono text-xs tabular-nums text-gold">CLIP {pad(index + 1)}</span>
          <h2 id={`${clip.id}-h`} className="font-display text-3xl uppercase leading-none sm:text-4xl">{clip.title}</h2>
          <p className="text-xs uppercase tracking-[0.18em] text-bone/55">{clip.client} · {clip.look}</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className={`grid grid-cols-[auto_minmax(0,1fr)] border border-bone/10 bg-[#0c0c0c] ${portrait ? "mx-auto max-w-[360px] lg:max-w-[420px]" : ""}`}>
              <div className="h-5 w-7 border-b border-r border-bone/10" aria-hidden="true" />
              <Ruler total={w} />
              <Ruler vertical total={h} />
              <div ref={frame} className="relative bg-black" style={{ aspectRatio: clip.aspect }}>
                <video
                  ref={vref}
                  className="absolute inset-0 h-full w-full object-cover"
                  src={near ? asset(clip.video) : undefined}
                  poster={asset(clip.poster) || undefined}
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={`${clip.title}, ${clip.look} color grade`}
                  onPlay={() => setLive(true)}
                  onPause={() => setLive(false)}
                  onError={() => setFailed(true)}
                  onTimeUpdate={(e) => visible && onTime(e.currentTarget.currentTime)}
                />
                {failed && (
                  <div className="absolute inset-0 grid place-items-center bg-[#0d0d0d] p-6 text-center text-sm text-bone/60">Add public/{clip.video}</div>
                )}
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <div className="absolute inset-[3.5%] border border-dashed border-bone/15" />
                  <div className="absolute inset-[5%] border border-dashed border-bone/10" />
                  <div className="absolute inset-y-0 left-1/3 w-px bg-bone/10" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-bone/10" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-bone/10" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-bone/10" />
                  <div className="absolute left-2 top-2 h-3 w-3 border-l border-t border-gold/80" />
                  <div className="absolute right-2 top-2 h-3 w-3 border-r border-t border-gold/80" />
                  <div className="absolute bottom-2 left-2 h-3 w-3 border-b border-l border-gold/80" />
                  <div className="absolute bottom-2 right-2 h-3 w-3 border-b border-r border-gold/80" />
                  <p className="absolute bottom-3 left-5 font-mono text-[10px] uppercase tabular-nums tracking-wider text-bone/70 [text-shadow:0_1px_2px_#000]">Rec.709 · 24 fps · {w}×{h}</p>
                </div>
                {((still && !started) || blocked) && (
                  <button type="button" onClick={tapPlay} className={`absolute inset-0 grid place-items-center bg-black/40 text-sm font-semibold text-bone ${FOCUS}`}>
                    <span className="bg-gold px-5 py-3 text-black">Play clip</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-pressed={!muted}
                  aria-label={muted ? "Turn sound on" : "Turn sound off"}
                  className={`absolute bottom-2 right-2 bg-black/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-bone transition hover:text-gold ${FOCUS}`}
                >
                  {muted ? "Sound off" : "Sound on"}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Scopes videoRef={vref} live={live} />
          </div>

          <div className="border border-bone/10 bg-[#0c0c0c] p-4 sm:p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between border-b border-bone/10 pb-3">
              <p className="text-xs font-semibold text-bone">Primaries - Color Wheels</p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-bone/45" aria-hidden="true">Read only</p>
            </div>
            <div className="grid grid-cols-5 gap-2 sm:gap-3">
              {TOP.map(([k, l]) => <Field key={k} k={k} label={l} value={sliders[k]} hot={hot} />)}
            </div>
            <div className="my-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
              {WHEELS.map(([k, l]) => <Wheel key={k} id={k} name={l} data={clip[k]} hot={hot} />)}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
              {BOTTOM.map(([k, l]) => <Field key={k} k={k} label={l} value={sliders[k]} hot={hot} />)}
            </div>
          </div>

          <div className="lg:col-span-5">
            <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-bone/55">How it was graded</h3>
            <ol className="grid gap-2" onPointerDown={(e) => { pointer.current = e.pointerType; }}>
              {clip.steps.map((s, i) => {
                const on = hot === s.target;
                return (
                  <li key={s.label}>
                    <button
                      type="button"
                      onPointerEnter={(e) => e.pointerType === "mouse" && pick(s.target)}
                      onPointerLeave={(e) => e.pointerType === "mouse" && pick(null)}
                      onFocus={() => pick(s.target)}
                      onBlur={() => pick(null)}
                      onClick={() => pointer.current === "touch" && setHot((h) => (h === s.target ? null : s.target))}
                      className={`relative block w-full border-l-2 px-4 py-3 text-left transition duration-200 ${on ? "border-gold bg-gold/10" : "border-bone/15 hover:border-gold/60"} ${FOCUS}`}
                    >
                      <span className="flex items-baseline gap-3">
                        <span className="font-mono text-xs tabular-nums text-gold">{pad(i + 1)}</span>
                        <span className={`text-sm font-semibold uppercase tracking-wider transition duration-200 ${on ? "text-gold" : "text-bone/85"}`}>{s.label}</span>
                      </span>
                      <span className={`mt-1 block pl-8 text-sm leading-relaxed transition duration-200 ${on ? "text-bone" : "text-bone/60"}`}>{s.text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function GradingPage() {
  const [t, setT] = useState(0);
  return (
    <div className="min-h-screen bg-ink font-sans text-bone">
      <header className="sticky top-0 z-20 border-b border-bone/10 bg-ink/90 px-[4vw] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <p className="font-display text-lg tracking-[0.14em]">BROOK<span className="text-gold">Y</span> <span className="text-bone/40">/</span> COLOR</p>
            <p className="hidden truncate text-xs text-bone/50 xl:block">{PROJECT}</p>
          </div>
          <nav className="hidden items-center gap-1 md:flex" aria-hidden="true">
            {TABS.map((n) => (
              <span key={n} className={`border-b-2 px-3 py-4 text-xs ${n === "Color" ? "border-gold text-gold" : "border-transparent text-bone/45"}`}>{n}</span>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <p className="font-mono text-sm tabular-nums text-gold" aria-hidden="true">{timecode(t)}</p>
            <a href={import.meta.env.BASE_URL} className={`border border-bone/20 px-3 py-1.5 text-xs font-semibold transition hover:border-gold hover:text-gold ${FOCUS}`}>Back to site</a>
          </div>
        </div>
      </header>

      <main>
        <div className="px-[4vw] pb-8 pt-12 sm:pt-16">
          <div className="mx-auto max-w-7xl">
            <h1 className="font-display text-[length:clamp(40px,6vw,88px)] uppercase leading-[0.95]">
              Color <span className="text-transparent [-webkit-text-stroke:1.5px_#F4F1E8]">gradings.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone/65 sm:text-base">
              Five clips, each with the live scopes and the wheel settings behind the look. Hover a step to see what it changed.
            </p>
          </div>
        </div>
        {CLIPS.map((c, i) => <Clip key={c.id} clip={c} index={i} onTime={setT} />)}
      </main>

      <footer className="border-t border-bone/10 px-[4vw] py-8 text-xs text-bone/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <p>&copy; {new Date().getFullYear()} Biruk Solomon</p>
          <a href={import.meta.env.BASE_URL} className={`transition hover:text-gold ${FOCUS}`}>Back to site</a>
        </div>
      </footer>
    </div>
  );
}