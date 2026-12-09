// ─────────────────────────────────────────────────────────────
// THE ONLY FILE YOU EDIT FOR THE GRADING PAGE.
// Put each video and poster in /public/grade/ and write the path WITHOUT a leading slash:  "grade/clip-1.mp4"
//
// aspect : "16/9" (landscape) or "9/16" (portrait)
// lift / gamma / gain : { x, y, v:[master, red, green, blue] }   x,y = where the dot sits on the wheel (-1 to 1, y down)
// offset              : { x, y, v:[red, green, blue] }
// sliders : override only what you changed (see DEFAULT_SLIDERS)
// steps   : how you graded it. target = the control to light up when hovered:
//           lift gamma gain offset temp tint contrast pivot detail boost shadows highlights sat hue mix
// ─────────────────────────────────────────────────────────────
export const DEFAULT_SLIDERS = {
  temp: 0, tint: 0, contrast: 1, pivot: 0.435, detail: 0,
  boost: 0, shadows: 0, highlights: 0, sat: 50, hue: 50, mix: 100,
};
const flat = { x: 0, y: 0, v: [0, 0, 0, 0] };
const gainFlat = { x: 0, y: 0, v: [1, 1, 1, 1] };
const offFlat = { x: 0, y: 0, v: [25, 25, 25] };

export const PROJECT = "Biruk Solomon / Gradings";

export const CLIPS = [
  {
    id: "clip-1", title: "Golden Hour", client: "Short film", look: "Warm cinematic",
    video: "grade/clip-1.mp4", poster: "grade/clip-1.jpg", aspect: "16/9", res: "1920x1080",
    lift: { x: 0.1, y: 0.28, v: [0, -0.02, 0.01, 0.05] },
    gamma: { x: -0.05, y: -0.1, v: [0.04, 0.05, 0.02, -0.01] },
    gain: { x: -0.12, y: -0.22, v: [1.04, 1.08, 1.02, 0.93] },
    offset: offFlat,
    sliders: { temp: 420, tint: 6, contrast: 1.12, sat: 56, shadows: -8 },
    steps: [
      { label: "Balance", text: "Neutralised the log footage and set white and black points.", target: "contrast" },
      { label: "Warmth", text: "Pushed temperature warm to catch the late sun.", target: "temp" },
      { label: "Shadows", text: "A little teal in the lift to separate skin from the background.", target: "lift" },
      { label: "Highlights", text: "Warm gain, rolled off so the sky never clips.", target: "gain" },
    ],
  },
  {
    id: "clip-2", title: "City Nights", client: "Music video", look: "Teal and orange",
    video: "grade/clip-2.mp4", poster: "grade/clip-2.jpg", aspect: "16/9", res: "1920x1080",
    lift: { x: -0.2, y: 0.18, v: [-0.01, -0.04, 0.02, 0.07] },
    gamma: { x: 0.06, y: -0.04, v: [0.02, 0.02, 0, -0.02] },
    gain: { x: 0.15, y: -0.14, v: [1, 1.06, 1, 0.92] },
    offset: offFlat,
    sliders: { temp: -150, tint: -4, contrast: 1.2, pivot: 0.4, boost: 12, sat: 58 },
    steps: [
      { label: "Contrast", text: "Deeper blacks with the pivot moved down for punchy neon.", target: "contrast" },
      { label: "Split tone", text: "Teal shadows against warm highlights.", target: "lift" },
      { label: "Color boost", text: "Lifted the muted colors without touching skin.", target: "boost" },
    ],
  },
  {
    id: "clip-3", title: "Brand Story", client: "Commercial", look: "Clean and bright",
    video: "grade/clip-3.mp4", poster: "grade/clip-3.jpg", aspect: "16/9", res: "1920x1080",
    lift: flat, gamma: { x: 0, y: 0.04, v: [0.06, 0.06, 0.06, 0.06] }, gain: { x: 0.03, y: 0, v: [1.06, 1.06, 1.05, 1.05] },
    offset: offFlat,
    sliders: { contrast: 1.05, highlights: 6, shadows: 10, sat: 52 },
    steps: [
      { label: "Exposure", text: "Opened up the midtones for a fresh, airy feel.", target: "gamma" },
      { label: "Shadows", text: "Lifted shadows so the product detail stays visible.", target: "shadows" },
      { label: "Saturation", text: "Kept color natural, just a touch richer.", target: "sat" },
    ],
  },
  {
    id: "clip-4", title: "Street Vlog", client: "Social", look: "Soft and faded",
    video: "grade/clip-4.mp4", poster: "grade/clip-4.jpg", aspect: "9/16", res: "1080x1920",
    lift: { x: 0.05, y: 0.12, v: [0.03, 0.02, 0.02, 0.03] }, gamma: flat, gain: { x: -0.05, y: -0.08, v: [0.98, 1, 0.99, 0.96] },
    offset: offFlat,
    sliders: { temp: 180, contrast: 0.92, pivot: 0.46, sat: 44, mix: 90 },
    steps: [
      { label: "Fade", text: "Raised the blacks for a soft film look.", target: "lift" },
      { label: "Contrast", text: "Lower contrast, pivot moved up to keep it gentle.", target: "contrast" },
      { label: "Saturation", text: "Pulled color back slightly for a calm mood.", target: "sat" },
    ],
  },
  {
    id: "clip-5", title: "Product Reel", client: "Promo", look: "High contrast",
    video: "grade/clip-5.mp4", poster: "grade/clip-5.jpg", aspect: "9/16", res: "1080x1920",
    lift: { x: 0, y: 0.06, v: [-0.04, -0.03, -0.03, -0.02] }, gamma: { x: 0, y: -0.06, v: [-0.02, -0.02, -0.02, -0.02] }, gain: gainFlat,
    offset: { x: 0.04, y: 0.04, v: [25.4, 25, 24.8] },
    sliders: { contrast: 1.3, pivot: 0.44, detail: 20, boost: 8, sat: 60 },
    steps: [
      { label: "Crush", text: "Pulled the lift down for rich, deep blacks.", target: "lift" },
      { label: "Detail", text: "Mid/detail added for crisp edges on the product.", target: "detail" },
      { label: "Pop", text: "Color boost and saturation so the brand colors stand out.", target: "boost" },
    ],
  },
];
