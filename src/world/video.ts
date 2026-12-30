/** Plays any camera of the catalogue inside an element, and cleans up after itself. */
import { HOSTS, type Cam } from './lib/lives';

export interface Player {
  stop(): void;
  pause(on: boolean): void;
}
interface Opts {
  big?: boolean;
  fail?: () => void;
  ready?: () => void;
  calm?: boolean;
  title: string;
}
const YT = 'https://www.youtube-nocookie.com',
  STAR = 'https://cdn.star.nesdis.noaa.gov/',
  SDO = 'https://sdo.gsfc.nasa.gov/assets/img/latest/';

export function play(box: HTMLElement, cam: Cam, o: Opts): Player {
  let dead = false,
    off: (() => void)[] = [],
    hold: (on: boolean) => void = () => {};
  box.replaceChildren();
  box.classList.remove('on');
  const done = () => {
      if (!dead) {
        box.classList.add('on');
        o.ready?.();
      }
    },
    fail = () => {
      if (!dead) o.fail?.();
    };
  const every = (ms: number, f: () => void) => {
    const t = setInterval(() => {
      if (!document.hidden) f();
    }, ms);
    off.push(() => clearInterval(t));
  };
  const video = (src?: string) => {
    const v = document.createElement('video');
    v.muted = v.playsInline = v.loop = true;
    v.autoplay = !o.calm;
    v.controls = !!o.big;
    v.disablePictureInPicture = !o.big;
    v.setAttribute('aria-label', o.title);
    v.addEventListener('loadeddata', done, { once: true });
    if (src) {
      v.addEventListener('error', fail);
      v.src = src;
    }
    box.append(v);
    v.play?.().catch(() => {});
    hold = (p) => {
      p ? v.pause() : void v.play().catch(() => {});
    };
    off.push(() => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
    return v;
  };
  // Stills are replaced with a cross-fade, never a blank.
  const still = (url: () => string | Promise<string>, ms: number) => {
    let bad = 0;
    const next = async () => {
      const i = new Image();
      i.alt = o.title;
      i.decoding = 'async';
      i.className = 'still';
      try {
        i.src = await url();
        await i.decode();
      } catch {
        if (++bad > 1 || !box.childElementCount) fail();
        return;
      }
      if (dead) return;
      bad = 0;
      box.append(i);
      done();
      setTimeout(() => {
        while (box.childElementCount > 1) box.firstElementChild!.remove();
      }, 1200);
    };
    next();
    every(ms, next);
  };
  const stamp = (min: number) => Math.floor(Date.now() / (min * 6e4));

  if (cam.k === 'tv' || cam.k === 'cam') {
    const f = document.createElement('iframe'),
      q = `autoplay=${o.calm ? 0 : 1}&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    f.src = `${YT}/embed/${cam.k === 'tv' ? `live_stream?channel=${cam.ref}&` : `${cam.ref}?`}${q}`;
    f.title = o.title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    // The player announces refusals and ended streams through postMessage.
    const hear = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || e.origin !== YT || typeof e.data !== 'string') return;
      try {
        const m = JSON.parse(e.data);
        if (m.event === 'onError') fail();
        if ((m.info?.playerState ?? m.info) === 1) {
          show();
          setTimeout(() => box.querySelector('.poster, em')?.remove(), 700);
        }
      } catch {
        /* not ours */
      }
    };
    // The live thumbnail stays in front until the picture moves (or the visitor has to press play themselves).
    const show = () => {
      f.classList.add('go');
      done();
    };
    if (cam.k === 'cam') {
      const t = new Image();
      t.alt = '';
      t.className = 'poster';
      t.addEventListener('load', () => {
        if (!dead) box.classList.add('on');
      });
      t.src = `https://i.ytimg.com/vi/${cam.ref}/hqdefault_live.jpg?${stamp(5)}`;
      box.append(t);
    } else {
      const t = document.createElement('em');
      t.textContent = o.title;
      box.append(t);
    }
    addEventListener('message', hear);
    let ready = false;
    f.addEventListener('load', () => {
      ready = true;
      f.contentWindow?.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT);
      setTimeout(show, 7000);
    });
    off.push(() => removeEventListener('message', hear));
    box.append(f);
    hold = (p) =>
      ready &&
      f.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: p ? 'pauseVideo' : 'playVideo', args: [] }),
        YT,
      );
  } else if (cam.k === 'L') {
    // When operators take a camera over, London sends a plain grey card instead of the road: skip it.
    const v = video();
    v.crossOrigin = 'anonymous';
    v.addEventListener('error', fail);
    const look = () => {
      if (v.currentTime < 0.4) return;
      v.removeEventListener('timeupdate', look);
      const c = document.createElement('canvas'),
        x = c.getContext('2d', { willReadFrequently: true })!;
      c.width = 16;
      c.height = 9;
      try {
        x.drawImage(v, 0, 0, 16, 9);
        const d = x.getImageData(0, 0, 16, 9).data,
          edge = Array.from({ length: 16 }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
        if (
          edge.every(
            (q) => q[0] > 80 && q[0] < 190 && Math.max(...q) - Math.min(...q) < 10 && Math.abs(q[0] - edge[0][0]) < 6,
          )
        )
          fail();
      } catch {
        /* pixels not readable: keep the picture */
      }
    };
    v.addEventListener('timeupdate', look);
    v.src = `${HOSTS.L}${cam.ref}?${stamp(5)}`;
    v.play().catch(() => {});
    v.poster = `${HOSTS.L}${cam.ref.replace('.mp4', '.jpg')}?${stamp(5)}`;
    every(3e5, () => {
      v.src = `${HOSTS.L}${cam.ref}?${stamp(5)}`;
      v.play().catch(() => {});
    });
  } else if (cam.k === 'C') {
    const v = video(),
      url = HOSTS.C + cam.ref;
    v.loop = false;
    if (v.canPlayType('application/vnd.apple.mpegurl') && !('MediaSource' in window)) {
      v.addEventListener('error', fail);
      v.src = url;
    } else
      import('hls.js/light').then(({ default: Hls }) => {
        if (dead) return;
        if (!Hls.isSupported()) {
          v.addEventListener('error', fail);
          v.src = url;
          return;
        }
        const h = new Hls({
          enableWorker: false,
          maxBufferLength: 20,
          backBufferLength: 5,
          manifestLoadingMaxRetry: 1,
          startFragPrefetch: true,
        });
        let tries = 0;
        h.on(Hls.Events.ERROR, (_e, d) => {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR && tries++ < 2) h.recoverMediaError();
          else fail();
        });
        h.on(Hls.Events.MANIFEST_PARSED, () => {
          if (!o.calm) v.play().catch(() => {});
        });
        h.loadSource(url);
        h.attachMedia(v);
        off.push(() => h.destroy());
      }, fail);
  } else if (cam.k === 'F') still(() => `${HOSTS.F}${cam.ref}?${stamp(5)}`, 3e5);
  else if (cam.k === 'S')
    still(async () => {
      const j = await (await fetch('https://api.data.gov.sg/v1/transport/traffic-images')).json(),
        c = j.items[0].cameras.find((q: { camera_id: string }) => q.camera_id === cam.ref);
      if (!c) throw 0;
      return c.image;
    }, 6e4);
  else if (cam.k === 'sun') {
    if (o.big) video(`${SDO}mpeg/latest_1024_${cam.ref}.mp4`);
    else still(() => `${SDO}latest_512_${cam.ref}.jpg?${stamp(15)}`, 9e5);
  } else {
    // Full-disc frames, one every ten minutes, over the last three hours.
    const size = o.big ? 678 : 339,
      side = Math.min(size, Math.round(Math.max(box.clientWidth, 80) * Math.min(devicePixelRatio, 2))),
      cv = document.createElement('canvas'),
      x = cv.getContext('2d')!;
    cv.width = cv.height = side;
    x.imageSmoothingQuality = 'high';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', o.title);
    cv.className = 'disc';
    box.append(cv);
    let frames: HTMLImageElement[] = [],
      n = 0,
      still = !!o.calm;
    hold = (p) => {
      still = p;
    };
    const load = async () => {
      const end = Math.floor((Date.now() - 24e5) / 6e5) * 6e5,
        two = (v: number, w = 2) => String(v).padStart(w, '0');
      const got = await Promise.all(
        Array.from({ length: 18 }, async (_, i) => {
          const d = new Date(end - (17 - i) * 6e5),
            day = Math.floor((+d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5),
            im = new Image();
          im.crossOrigin = 'anonymous';
          im.src = `${STAR}${cam.ref}/ABI/FD/GEOCOLOR/${d.getUTCFullYear()}${two(day, 3)}${two(d.getUTCHours())}${two(d.getUTCMinutes())}_${cam.ref}-ABI-FD-GEOCOLOR-${size}x${size}.jpg`;
          try {
            await im.decode();
            return im;
          } catch {
            return null;
          }
        }),
      );
      const ok = got.filter(Boolean) as HTMLImageElement[];
      if (dead) return;
      if (ok.length < 3) return fail();
      frames = ok;
      x.drawImage(ok.at(-1)!, 0, 0, side, side);
      done();
    };
    load();
    every(12e5, load);
    every(110, () => {
      if (!frames.length || still) return;
      n = (n + 1) % (frames.length + 8);
      x.drawImage(frames[Math.min(n, frames.length - 1)], 0, 0, side, side);
    });
  }
  return {
    stop() {
      dead = true;
      off.forEach((f) => f());
      off = [];
      box.replaceChildren();
      box.classList.remove('on');
    },
    pause: (on) => hold(on),
  };
}
