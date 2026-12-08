// Sample data for demo mode, so the app can be tried before connecting Google.
const S = {
  lens: 'radial-gradient(circle at 86% 14%,rgba(255,150,120,.6),transparent 45%),radial-gradient(circle at 50% 50%,#3b2d66 0 12%,#120e18 13% 30%,#4a4058 31% 33%,#09070e 34% 72%)',
  softbox: 'radial-gradient(ellipse 18% 30% at 32% 40%,#fff4e6 0 60%,transparent 61%),radial-gradient(circle at 33% 40%,rgba(255,196,150,.85),transparent 42%),linear-gradient(135deg,#3d1e2c,#110b13)',
  motel: 'radial-gradient(circle at 74% 56%,#ffe8c6 0 4%,transparent 5%),linear-gradient(180deg,#2c2366 0%,#8f4c8c 36%,#ff9b7b 55%,#ffc897 61%,#1e1c3c 61%,#0f1027 100%)',
  slider: 'linear-gradient(-14deg,transparent 46%,#cfdcde 46% 48%,transparent 48%),radial-gradient(circle at 70% 28%,rgba(120,232,200,.38),transparent 50%),linear-gradient(160deg,#17343c,#091316)',
  wheel: 'radial-gradient(circle at 50% 50%,rgba(255,255,255,.95) 0,rgba(255,255,255,0) 14%,transparent 30%,#0b0812 31%),conic-gradient(#ff5a6e,#ffb36b,#ffe680,#7be0a8,#6fb7ff,#b18cff,#ff5a6e)',
  bulbs: 'radial-gradient(circle at 18% 30%,#ffd28a 0 2.5%,transparent 7%),radial-gradient(circle at 40% 38%,#ffd28a 0 2.5%,transparent 7%),radial-gradient(circle at 62% 39%,#ffd28a 0 2.5%,transparent 7%),radial-gradient(circle at 84% 31%,#ffd28a 0 2.5%,transparent 7%),radial-gradient(circle at 50% 30%,rgba(255,200,130,.3),transparent 60%),linear-gradient(180deg,#231629,#0b0810)',
  winter: 'linear-gradient(180deg,#8fb3e6 0%,#f3c7d1 48%,#eef2f8 50%,#cdd6e5 100%)',
  rain: 'radial-gradient(circle at 72% 70%,rgba(255,190,120,.65),transparent 28%),repeating-linear-gradient(105deg,rgba(170,200,255,.18) 0 1px,transparent 1px 7px),linear-gradient(180deg,#0f1a2e,#060a12)',
  field: 'radial-gradient(circle at 30% 44%,#fff4d8 0 5%,rgba(255,240,200,.55) 8%,transparent 24%),linear-gradient(180deg,#ffae7a 0%,#ffd49c 48%,#c98a3a 49%,#6f421b 100%)',
};

const CH = [
  { id: 'UCdemo_lens', title: 'Lens & Latch', handle: '@lensandlatch', subs: 412000, bio: 'Small crews, one lens, lots of patience.' },
  { id: 'UCdemo_frame', title: 'Frame Rate', handle: '@framerate', subs: 1280000, bio: 'Lighting, cameras and the craft behind the image.' },
  { id: 'UCdemo_north', title: 'Northwoods Film', handle: '@northwoodsfilm', subs: 86000, bio: 'Quiet places, long takes, Lake Superior weather.' },
  { id: 'UCdemo_garage', title: 'Garage Grip', handle: '@garagegrip', subs: 52000, bio: 'Building camera gear out of whatever is lying around.' },
  { id: 'UCdemo_dusk', title: 'Dusk Archive', handle: '@duskarchive', subs: 230000, bio: 'Color, night and the hour after sunset.' },
  { id: 'UCdemo_quiet', title: 'Quiet Hours', handle: '@quiethours', subs: 640000, bio: 'Rain, fire and nothing else.' },
];
const H = 3600e3;
const V = [
  ['dm01', 'I filmed a whole short on one lens', 0, 6, 1122, 'lens', 184000],
  ['dm02', 'Why this lighting setup keeps winning', 1, 9, 547, 'softbox', 96000],
  ['dm03', 'Abandoned motel by the lake, after dark', 2, 11, 1275, 'motel', 48000],
  ['dm04', 'Building a slider from scrap parts', 3, 14, 750, 'slider', 41000],
  ['dm05', 'Color grading night exteriors', 4, 30, 1623, 'wheel', 58000],
  ['dm06', 'The complete guide to practical lights', 1, 52, 2480, 'bulbs', 210000],
  ['dm07', 'A winter drive across the county', 2, 76, 2028, 'winter', 22000],
  ['dm08', 'Ten minutes of pure rain', 5, 98, 600, 'rain', 1900000],
  ['dm09', 'One trick for steadier handheld', 0, 120, 252, 'field', 77000],
  ['dm10', 'Lens cleaning, done right', 3, 150, 390, 'lens', 52000],
  ['dm11', 'Slider hack in three minutes', 3, 200, 185, 'slider', 33000],
  ['dm12', 'Golden hour, one take', 2, 260, 845, 'field', 61000],
].map(([id, title, c, hAgo, d, scene, views]) => ({
  id, title, channelId: CH[c].id, channelTitle: CH[c].title, publishedAt: new Date(Date.now() - hAgo * H).toISOString(),
  duration: d, views, scene: S[scene], live: '', short: false, thumb: '', thumbHi: '',
}));

const DESC = `Shot over two evenings on the shore with a tiny crew and one lens.

0:00 Arrival
1:42 Finding the motel
4:10 The focus pull
9:30 Neon and nothing else
15:05 Packing up

Thanks for watching. Be kind in the comments.`;

export const demo = {
  feed: () => ({
    at: Date.now(), videos: V,
    channels: CH.map(c => ({ ...c, thumb: '', latest: Math.max(...V.filter(v => v.channelId === c.id).map(v => Date.parse(v.publishedAt))) })),
  }),
  trending: () => [...V].sort((a, b) => b.views - a.views).slice(0, 8),
  video: id => ({ ...(V.find(v => v.id === id) || V[0]), description: DESC, likes: 3100, comments: 312 }),
  channel: id => { const c = CH.find(x => x.id === id) || CH[0]; return { ...c, thumb: '', banner: '', videos: V.filter(v => v.channelId === c.id).length * 18, description: c.bio }; },
  uploads: id => V.filter(v => v.channelId === id).concat(V.filter(v => v.channelId !== id)).slice(0, 8),
  me: () => ({ id: 'UCdemo_me', title: 'Nathan', handle: '@NathanMallek', thumb: '' }),
  playlists: () => [
    { id: 'PLdemo1', title: 'Film references', count: 12, thumb: '', scene: S.motel },
    { id: 'PLdemo2', title: 'Night drives', count: 8, thumb: '', scene: S.winter },
    { id: 'PLdemo3', title: 'Gear wishlist', count: 21, thumb: '', scene: S.softbox },
  ],
  playlist: () => V.slice(2, 9),
  liked: () => V.slice(0, 6),
  search: q => {
    const t = q.toLowerCase();
    const videos = V.filter(v => v.title.toLowerCase().includes(t) || v.channelTitle.toLowerCase().includes(t));
    const channels = CH.filter(c => c.title.toLowerCase().includes(t)).map(c => ({ ...c, thumb: '' }));
    return { videos: videos.length ? videos : V.slice(0, 5), channels: channels.length ? channels : [{ ...CH[0], thumb: '' }] };
  },
  comments: () => ({
    total: 312,
    items: [
      { author: 'Mara K', text: 'The way the light falls off on the water at 6:40 is unreal.', likes: 1200, replies: 14, at: new Date(Date.now() - 2 * H).toISOString() },
      { author: 'jonah.films', text: 'Saving this for the next time I tell myself I need more gear.', likes: 842, replies: 3, at: new Date(Date.now() - 5 * H).toISOString() },
      { author: 'Priya Shoots', text: 'That slow push in on the sign at 9:30. So patient.', likes: 410, replies: 0, at: new Date(Date.now() - 9 * H).toISOString() },
      { author: 'Old Pine Media', text: 'Which lens and what aperture for the night scenes?', likes: 96, replies: 2, at: new Date(Date.now() - 20 * H).toISOString() },
    ],
  }),
};
