// node_modules/@dasl/tile-loader/dist/lib/el.js
function el(n, attrs, kids, p) {
  const e = document.createElement(n);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (v == null)
      return;
    if (k === "style") {
      Object.entries(v).forEach(([prop, value]) => {
        const snake = prop.split("-").map((part, idx) => idx ? part.charAt(0).toUpperCase() + part.slice(1) : part).join("");
        e.style[snake] = value;
      });
      return;
    }
    e.setAttribute(k, String(v));
  });
  (kids || []).forEach((n2) => {
    if (typeof n2 === "string")
      e.append(txt(n2));
    else
      e.append(n2);
  });
  if (p)
    p.append(e);
  return e;
}
function txt(str) {
  return document.createTextNode(str);
}

// node_modules/@dasl/tile-loader/dist/lib/errors.js
var RETRYABLE = ["rate-limited", "upstream", "timeout", "network"];
var TileLoadError = class extends Error {
  code;
  /** Whether trying again later can help. */
  retryable;
  path;
  expected;
  actual;
  manifestCid;
  status;
  retryAfter;
  limit;
  amount;
  constructor(code, message, details = {}) {
    super(message);
    this.name = "TileLoadError";
    this.code = code;
    this.retryable = RETRYABLE.includes(code);
    Object.assign(this, details);
  }
};

// node_modules/@dasl/tile-lexicon/dist/policy.js
var tileSandbox = "allow-downloads allow-forms allow-modals allow-same-origin allow-scripts";
var delegatedFeatures = Object.freeze([
  "accelerometer",
  "autoplay",
  "camera",
  "clipboard-read",
  "clipboard-write",
  "display-capture",
  "encrypted-media",
  "fullscreen",
  "gamepad",
  "geolocation",
  "gyroscope",
  "magnetometer",
  "microphone",
  "midi",
  "picture-in-picture",
  "screen-wake-lock",
  "web-share",
  "xr-spatial-tracking"
]);
var refusableFeatures = Object.freeze([
  ...delegatedFeatures,
  "media-playback-while-not-visible",
  "sync-xhr",
  "unload",
  "storage-access",
  "aria-notify",
  "deferred-fetch-minimal",
  "private-state-token-issuance",
  "private-state-token-redemption",
  "ch-ua",
  "ch-ua-mobile",
  "ch-ua-platform",
  "ch-ua-high-entropy-values",
  "ch-save-data"
]);
var runtimePath = "/.well-known/web-tiles/";
var dockPath = `${runtimePath}dock/`;
var wipePath = `${runtimePath}wipe`;
var own = `'self' blob: data:`;
var tileCSP = [
  `default-src ${own}`,
  `script-src ${own} 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'`,
  `style-src ${own} 'unsafe-inline'`,
  `connect-src ${own}`,
  `frame-src ${own}`,
  `form-action 'self'`,
  `manifest-src 'none'`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `webrtc 'block'`,
  `sandbox ${tileSandbox}`
].join("; ");
var runtimeCSP = [
  `default-src 'self'`,
  `script-src 'self'`,
  `script-src-attr 'none'`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data:`,
  `connect-src 'none'`,
  `frame-src 'self'`,
  `worker-src 'self'`,
  `form-action 'none'`,
  `object-src 'none'`,
  `base-uri 'none'`,
  `manifest-src 'none'`,
  `webrtc 'block'`,
  `sandbox ${tileSandbox}`
].join("; ");
var deadCSP = `default-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; sandbox`;
var connectionAllowlist = "(response-origin)";
var tileOriginHeaders = {
  "origin-agent-cluster": "?1",
  "referrer-policy": "no-referrer",
  "permissions-policy": "interest-cohort=(), browsing-topics=()",
  "cross-origin-resource-policy": "cross-origin",
  "cross-origin-opener-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-dns-prefetch-control": "off",
  "connection-allowlist": connectionAllowlist,
  "tk": "N"
};
var runtimeHeaders = {
  ...tileOriginHeaders,
  "service-worker-allowed": "/",
  "content-security-policy": runtimeCSP
};
var wipeHeaders = {
  ...tileOriginHeaders,
  "content-security-policy": `default-src 'none'; form-action 'none'; base-uri 'none'; sandbox`,
  "clear-site-data": '"storage"',
  "cache-control": "no-store"
};
var deadHeaders = {
  ...tileOriginHeaders,
  "content-security-policy": deadCSP
};
var standIns = ["https://a.invalid", "http://b.invalid"];
function staysLocal(target) {
  try {
    return standIns.every((base) => new URL(target, base).origin === base);
  } catch {
    return false;
  }
}
function localLinks(link) {
  if (typeof link !== "string")
    return void 0;
  const kept = link.split(/,(?=\s*<)/).map((s) => s.trim()).filter((s) => {
    const target = s.match(/^<([^>]*)>/)?.[1];
    return !!target && staysLocal(target);
  });
  return kept.length ? kept.join(", ") : void 0;
}
function withoutReporting(csp) {
  if (typeof csp !== "string")
    return void 0;
  const kept = csp.split(",").map((policy) => policy.split(";").map((d) => d.trim()).filter((d) => d && !/^report-(?:uri|to)(?:\s|$)/i.test(d)).join("; ")).filter(Boolean);
  return kept.length ? kept.join(", ") : void 0;
}
var reportingHeaders = ["content-security-policy-report-only", "reporting-endpoints", "report-to", "nel"];
function tileResponseHeaders(headers = {}) {
  const { "speculation-rules": _rules, link, "content-security-policy": ownCSP, ...rest } = headers;
  const out = { "referrer-policy": "no-referrer", ...rest };
  const localLink = localLinks(link);
  if (localLink)
    out.link = localLink;
  const own2 = withoutReporting(ownCSP);
  out["content-security-policy"] = own2 ? `${own2}, ${tileCSP}` : tileCSP;
  out["x-content-type-options"] = "nosniff";
  out["x-dns-prefetch-control"] = "off";
  for (const name of reportingHeaders)
    delete out[name];
  return out;
}

// node_modules/@dasl/tile-lexicon/dist/size.js
var SIZE_FLOOR = 48;
var num = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : void 0;
function effectiveLimits(limits = {}) {
  const minWidth = Math.max(SIZE_FLOOR, num(limits.minWidth) ?? 0);
  const minHeight = Math.max(SIZE_FLOOR, num(limits.minHeight) ?? 0);
  const maxWidth = num(limits.maxWidth);
  const maxHeight = num(limits.maxHeight);
  return {
    minWidth,
    minHeight,
    ...maxWidth === void 0 ? {} : { maxWidth: Math.max(minWidth, maxWidth) },
    ...maxHeight === void 0 ? {} : { maxHeight: Math.max(minHeight, maxHeight) }
  };
}
function settle(want, tileMin, tileMax, min, max) {
  let v = want;
  if (tileMax !== void 0)
    v = Math.min(v, tileMax);
  if (tileMin !== void 0)
    v = Math.max(v, tileMin);
  if (max !== void 0)
    v = Math.min(v, max);
  return Math.round(Math.max(v, min));
}
function resolveSize({ want = {}, sizing, limits, fallback }) {
  const l = effectiveLimits(limits);
  const s = sizing ?? {};
  return {
    width: settle(num(want.width) ?? num(s.width) ?? fallback.width, num(s.minWidth), num(s.maxWidth), l.minWidth, l.maxWidth),
    height: settle(num(want.height) ?? num(s.height) ?? fallback.height, num(s.minHeight), num(s.maxHeight), l.minHeight, l.maxHeight)
  };
}

// node_modules/@dasl/tile-lexicon/dist/cid.js
var BASE32 = "abcdefghijklmnopqrstuvwxyz234567";
var HEAD = [1, 113, 18, 32];
var LABEL_LENGTH = 59;
function cidLabelDigest(label) {
  if (typeof label !== "string" || label.length !== LABEL_LENGTH || label[0] !== "b")
    return void 0;
  const bytes = new Uint8Array(HEAD.length + 32);
  let at = 0;
  let bits = 0;
  let value = 0;
  for (let i = 1; i < label.length; i++) {
    const digit = BASE32.indexOf(label[i]);
    if (digit < 0)
      return void 0;
    value = value << 5 | digit;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes[at++] = value >> bits & 255;
      value &= (1 << bits) - 1;
    }
  }
  if (at !== bytes.length || value !== 0)
    return void 0;
  if (HEAD.some((byte, i) => bytes[i] !== byte))
    return void 0;
  return bytes.slice(HEAD.length);
}
function isCidLabel(label) {
  return cidLabelDigest(label) !== void 0;
}

// node_modules/@dasl/tile-loader/dist/index.js
var TILES_PFX = "tiles-";
var SHUTTLE_PFX = "tiles-shuttle-";
var SND_SHUTTLE_LOAD = `${SHUTTLE_PFX}load`;
var RCV_SHUTTLE_READY = `${SHUTTLE_PFX}ready`;
var SND_SET_TITLE = `${SHUTTLE_PFX}set-title`;
var SND_SET_ICON = `${SHUTTLE_PFX}set-icon`;
var SND_SHUTTLE_CLOSE = `${SHUTTLE_PFX}close`;
var RCV_SHUTTLE_CLOSED = `${SHUTTLE_PFX}closed`;
var CLOSE_MS = 2500;
var WIPE_MS = 1e4;
var WIPE_AGAIN_MS = 3e3;
var WORKER_PFX = "tiles-worker-";
var SND_WORKER_LOAD = `${WORKER_PFX}load`;
var RCV_WORKER_READY = `${WORKER_PFX}ready`;
var RCV_WORKER_REQUEST = `${WORKER_PFX}request`;
var SND_WORKER_RESPONSE = `${WORKER_PFX}response`;
var TILES_WARNING = `${TILES_PFX}warn`;
var TILES_ERROR = `${SHUTTLE_PFX}error`;
var RCV_DOCK_STOPPED = "tiles-dock-stopped";
var RCV_DOCK_READY = "tiles-dock-ready";
var GENERATIONS = [3];
var PROTOCOL_UP = "tiles-protocol-up-";
var PROTOCOL_DOWN = "tiles-protocol-down-";
var LOG_MAX = 8;
var loggable = (v) => v === void 0 || v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? v : Object.prototype.toString.call(v);
var asList = (msg) => (Array.isArray(msg) ? msg.slice(0, LOG_MAX) : [msg]).map(loggable);
var START_DEADLINE_MS = 15e3;
var FRAME_SANDBOX = "allow-scripts allow-same-origin allow-forms";
var FRAME_REFUSE = ["sync-xhr"];
var REFUSABLE = refusableFeatures;
var MAX_TIMER_MS = 2 ** 31 - 1;
var OUT_MS = 1e3;
var STAGES = ["dock", "shuttle", "worker", "content"];
var BUDGET = {
  // A tile that tells its host of every frame it draws, or of the pointer as
  // it moves, sends 60 to 120 messages a second.
  messagesPerSecond: 200,
  messageBurst: 400,
  // More than a browser asks of one server at once over HTTP/1.1 (six), so
  // that a loader which fetches is not slowed much; few enough that what a
  // loader is at work on for one tile stays small. (An answer counts until
  // it is posted, not until the tile has it: what is on its way down, copied
  // at every hop, is as much as the tile asked for faster than it reads.)
  requestsInFlight: 16,
  requestsQueued: 2e3,
  logLines: 10
};
var HOLD_MS = 1e4;
var MAX_PATH = 8192;
var RUN = 16;
var OWN = /* @__PURE__ */ new Set([RCV_DOCK_READY, RCV_DOCK_STOPPED, RCV_SHUTTLE_READY, RCV_SHUTTLE_CLOSED, RCV_WORKER_READY]);
var OWN_BURST = 20;
var OWN_PER_SECOND = 2;
function budgetFrom(given) {
  const budget = { ...BUDGET };
  for (const name of Object.keys(BUDGET)) {
    const n = given?.[name];
    if (typeof n === "number" && n >= (name === "requestsInFlight" ? 1 : 0))
      budget[name] = n;
  }
  return budget;
}
var Allowance = class {
  #burst;
  #perSecond;
  #left;
  #at = performance.now();
  constructor(burst, perSecond) {
    this.#burst = this.#left = burst;
    this.#perSecond = perSecond;
  }
  // Takes one, if there is one to take.
  spend() {
    const now3 = performance.now();
    if (now3 > this.#at)
      this.#left = Math.min(this.#burst, this.#left + (now3 - this.#at) * this.#perSecond / 1e3);
    this.#at = now3;
    if (this.#left < 1)
      return false;
    this.#left--;
    return true;
  }
};
var TileMothership = class {
  #loaders = [];
  #conf;
  // Which tile a window speaks for: its dock's window. Weakly, so that the
  // mothership never keeps a tile alive. A frame in the document keeps its
  // window, and so its tile, reachable; once the frame is gone and let go of,
  // so is the entry, and the tile with everything it holds (its manifest, its
  // loader, for some loaders the tile's whole content) is the host's alone to
  // keep or drop. Nothing has to be called for that.
  #tiles = /* @__PURE__ */ new WeakMap();
  // What each tile has used of its budget: weakly too.
  #budget;
  #usage = /* @__PURE__ */ new WeakMap();
  constructor(conf = {}) {
    this.#conf = conf;
    this.#budget = budgetFrom(conf.budget);
    const named = this.#namedHost();
    if (named && conf.cidOrigins)
      throw new Error("A mothership runs tiles on a named origin (namedOrigin) or on the origins named by their CID (cidOrigins), not both.");
    if (named && isCidLabel(named.split(".")[0].toLowerCase()))
      throw new Error(`The origin named by a tile's CID is that tile's, and is not named: ${named}. Run tiles there with cidOrigins.`);
  }
  // What init() has listening, kept so that destroy() can take it away.
  #listener;
  /**
   * Starts listening to the tiles' docks. Once is enough, and once is all it
   * does: called again it changes nothing, where a second listener would
   * answer every request twice.
   */
  init() {
    if (this.#listener)
      return;
    this.#listener = async (ev) => {
      const { action } = ev.data || {};
      if (typeof action !== "string")
        return;
      const tile = this.tileForWindow(ev.source);
      if (!tile || ev.origin !== this.getLoadOrigin())
        return;
      const id = tile.runtimeId;
      const used = this.#used(tile);
      if (action !== RCV_WORKER_REQUEST && !this.#admit(used, action))
        return;
      if (action === TILES_WARNING) {
        this.#log(used, "warn", `[W:${id}]`, ...asList(ev.data.msg));
        if (ev.data.code === "unanswered")
          tile.failed("content");
        if (ev.data.code === "integrity")
          tile.failed("integrity");
      } else if (action === TILES_ERROR) {
        this.#log(used, "error", `[S:${id}]`, ...asList(ev.data.msg));
        const { code } = ev.data;
        if (code === "worker" || code === "unsupported")
          tile.failed(code);
      } else if (action === RCV_DOCK_STOPPED) {
        const reason = ev.data.payload?.reason === "blocked" ? "blocked" : "navigated";
        this.#log(used, "error", `[D:${id}] The tile's runtime tried to navigate (${reason}); the tile was stopped.`);
        tile.dispatchEvent(Object.assign(new Event("stopped"), { reason }));
        tile.awaits();
      } else if (action === RCV_SHUTTLE_CLOSED) {
        tile.runtimeClosed();
      } else if (action === RCV_DOCK_READY) {
        const generation = ev.data.payload?.generation;
        tile.dockSaid(ev.data.payload?.cid === true);
        if (!GENERATIONS.includes(generation))
          tile.failed("version", typeof generation === "number" ? { generation } : {});
        else if (tile.cidOrigin && !tile.bound)
          tile.failed("version");
        else
          tile.awaits("shuttle");
      } else if (action === RCV_SHUTTLE_READY) {
        const manifest = tile.cidOrigin;
        if (manifest && !tile.bound)
          return tile.failed("version");
        tile.awaits("worker");
        tile.post(SND_WORKER_LOAD, { id, ...manifest ? { manifest } : {} });
      } else if (action === RCV_WORKER_READY) {
        tile.dispatchEvent(new Event("load"));
        tile.awaits("content");
      } else if (action === RCV_WORKER_REQUEST) {
        const { type, payload } = ev.data;
        if (type === "resolve-path") {
          if (!payload || typeof payload !== "object")
            return;
          const { path, requestId } = payload;
          if (typeof path !== "string" || typeof requestId !== "number")
            return;
          this.#request(tile, used, path, requestId);
        }
      } else if (action.startsWith(PROTOCOL_UP)) {
        const rest = action.slice(PROTOCOL_UP.length);
        const dash = rest.indexOf("-");
        if (dash < 1)
          return;
        const protocol = rest.slice(0, dash);
        const kind = rest.slice(dash + 1);
        const { payload } = ev.data;
        const activated = ev.data.dock?.activated;
        const dock = typeof activated === "boolean" ? { dock: { activated } } : {};
        tile.dispatchEvent(Object.assign(new Event("protocol"), { protocol, kind, payload, ...dock }));
      }
    };
    window.addEventListener("message", this.#listener);
  }
  /**
   * Stops listening: what init() did, undone. The page's listener is what
   * keeps a mothership, with its loaders and all they hold, for as long as
   * the page lives; without it they are the host's to keep or drop. Tiles
   * that are still running get no more answers, so close them first.
   * init() starts it again.
   */
  destroy() {
    if (!this.#listener)
      return;
    window.removeEventListener("message", this.#listener);
    this.#listener = void 0;
  }
  // What a tile has used of its budget. A tile that is rendered again starts
  // again, and its budget with it.
  #used(tile) {
    let used = this.#usage.get(tile);
    if (!used || used.id !== tile.runtimeId) {
      const { messageBurst, messagesPerSecond } = this.#budget;
      used = {
        id: tile.runtimeId,
        said: new Allowance(messageBurst, messagesPerSecond),
        own: /* @__PURE__ */ new Map(),
        over: false,
        inFlight: 0,
        waiting: [],
        run: 0,
        paused: false,
        logged: 0
      };
      this.#usage.set(tile, used);
    }
    return used;
  }
  // Whether a message is within what its tile may send. One that is not is
  // dropped, and the first time that is said.
  #admit(used, action) {
    let allowance = used.said;
    if (OWN.has(action)) {
      allowance = used.own.get(action) ?? new Allowance(OWN_BURST, OWN_PER_SECOND);
      used.own.set(action, allowance);
    }
    if (allowance.spend())
      return true;
    this.#over(used, "sends more messages");
    return false;
  }
  #over(used, how) {
    if (used.over)
      return;
    used.over = true;
    this.#log(used, "warn", `[M:${used.id}] This tile ${how} than its budget allows: what is over is dropped.`);
  }
  // What a tile has logged is logged a few times and then no more. A tile's
  // runtime can be made to say anything, as often as the tile likes, and so
  // can its requests be made to fail.
  #log(used, level, ...args) {
    const { logLines } = this.#budget;
    if (used.logged >= logLines)
      return;
    used.logged++;
    console[level](...args);
    if (used.logged >= logLines)
      console.warn(`[M:${used.id}] Nothing more of this tile is logged.`);
  }
  // A tile's requests for its resources are resolved a few at a time, in the
  // order they came, and the rest wait: resolving is the loader's work (a
  // fetch, for some), and every answer is copied at each hop on its way to
  // the tile. So that what is in flight is what the page chose, not what the
  // tile asked for.
  #request(tile, used, path, requestId) {
    const { requestsInFlight, requestsQueued } = this.#budget;
    if (path.length > MAX_PATH)
      return this.#turnDown(tile, used, requestId, 404);
    if (used.inFlight < requestsInFlight)
      return void this.#resolve(tile, used, path, requestId);
    if (used.waiting.length < requestsQueued)
      return void used.waiting.push({ path, requestId });
    this.#over(used, "asks for more of its resources at once");
    this.#turnDown(tile, used, requestId, 503);
  }
  // A request that is not resolved is answered all the same, so that a worker
  // does not wait for nothing: for as long as its tile has messages to
  // spend, as each answer is one more that the tile has us send.
  #turnDown(tile, used, requestId, status) {
    if (!used.said.spend())
      return;
    tile.post(SND_WORKER_RESPONSE, { requestId, response: { status, headers: this.hardenResponse({ "content-type": "text/plain" }), body: void 0 } });
  }
  // The next of the requests that wait, while there is room for them: a few
  // (RUN), and then the page's thread is given back before any more. Those
  // of a frame the tile has left are for a worker that is gone.
  #next(tile, used) {
    if (tile.runtimeId !== used.id)
      used.waiting.length = 0;
    while (used.waiting.length && used.inFlight < this.#budget.requestsInFlight) {
      if (used.run >= RUN)
        return this.#pause(tile, used);
      used.run++;
      const { path, requestId } = used.waiting.shift();
      void this.#resolve(tile, used, path, requestId);
    }
  }
  // Lets the page get on with whatever else it has to do, then goes on with
  // the requests that wait: in a task of its own, by a message to ourselves.
  // (Not by a timer: a browser holds those back in a page that is not in
  // view, and a tile that loads there would get its resources a few a second.)
  #pause(tile, used) {
    if (used.paused)
      return;
    used.paused = true;
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      used.paused = false;
      used.run = 0;
      this.#next(tile, used);
    };
    port2.postMessage(null);
  }
  async #resolve(tile, used, path, requestId) {
    used.inFlight++;
    let held = true;
    const release = () => {
      if (!held)
        return;
      held = false;
      used.inFlight--;
      this.#next(tile, used);
    };
    const hold = setTimeout(release, HOLD_MS);
    hold.unref?.();
    try {
      let response;
      let served = false;
      try {
        const res = await tile.resolvePath(path);
        response = res.ok ? { status: res.status, headers: this.hardenResponse(res.headers), body: res.body } : { status: res.status, headers: this.hardenResponse({ "content-type": "text/plain" }), body: void 0 };
        served = res.ok;
      } catch (err) {
        this.#log(used, "error", `Could not resolve ${path}:`, err);
        response = { status: 502, headers: this.hardenResponse({ "content-type": "text/plain" }), body: void 0 };
      }
      tile.post(SND_WORKER_RESPONSE, { requestId, response });
      if (path === "/" && tile.runtimeId === used.id) {
        if (served)
          tile.awaits();
        else
          tile.failed("content");
      }
    } finally {
      clearTimeout(hold);
      release();
    }
  }
  /**
   * The headers a tile document ships with: the resource's own, plus the
   * policy from @dasl/tile-lexicon. A host that wants more on every response
   * overrides this and calls super; nothing should ever return less.
   */
  hardenResponse(headers) {
    return tileResponseHeaders(headers);
  }
  /** The tile whose dock `source` is the window of, if it is one of ours. */
  tileForWindow(source) {
    return source ? this.#tiles.get(source) : void 0;
  }
  /** @internal A tile's frame has this window: messages from it are that tile's. */
  dock(win, tile) {
    this.#tiles.set(win, tile);
  }
  /** @internal The window no longer speaks for a tile. */
  undock(win) {
    this.#tiles.delete(win);
  }
  /**
   * @internal What a tile's runtime is told to start with. The manifest's
   * `sizing` goes along: the shuttle measures the content of a tile that
   * declares `fit` (see @dasl/tile-loader/size). So does whether its origin
   * is its own, made for this load: one that is can be thrown away with it.
   */
  loadPayload(tile) {
    const sizing = tile.manifest?.sizing;
    return {
      id: tile.runtimeId,
      webrtcGuard: this.#conf.webrtcGuard ?? "exhaust",
      ephemeral: tile.ephemeral,
      ...sizing ? { sizing } : {}
    };
  }
  /** @internal How long a tile gets to start, in milliseconds; 0 for no deadline. */
  get startDeadline() {
    const ms = this.#conf.startDeadline;
    if (typeof ms !== "number" || Number.isNaN(ms) || ms < 0)
      return START_DEADLINE_MS;
    return Number.isFinite(ms) ? Math.min(ms, MAX_TIMER_MS) : 0;
  }
  /**
   * Whether tiles get an origin of their own for every load (no
   * `namedOrigin`). With `cidOrigins`, those that have a CID to be named by
   * do not: see `tile.ephemeral`.
   */
  get ephemeral() {
    return !this.#namedHost();
  }
  /**
   * @internal The host of the origin named by a tile's CID: when tiles run
   * there (`cidOrigins`), the tile has a CID to be named by, and the loading
   * server's tile origins are under its own host (`load.<base>`).
   */
  cidHost(tile) {
    const cid = tile.manifestBytes?.cid;
    if (this.#conf.cidOrigins !== true || !isCidLabel(cid))
      return void 0;
    const { host } = new URL(this.getLoadOrigin());
    return host.startsWith(LOAD_LABEL) ? `${cid}.${host.slice(LOAD_LABEL.length)}` : void 0;
  }
  // The named origin's host, if the configuration names one.
  #namedHost() {
    const named = this.#conf.namedOrigin ?? this.#conf.tileHost;
    if (!named)
      return void 0;
    return /^https?:\/\//.test(named) ? new URL(named).host : named;
  }
  // The host of a tile origin for one load, as the loading server makes them:
  // twenty random letters under its base host, which is its own host without
  // the `load.` it starts with (and with its port). A loading server that is
  // somewhere else does not say where its tile origins are: it is then left
  // to pick the origin itself, in a redirect, as it always could.
  #freshHost() {
    const { host } = new URL(this.getLoadOrigin());
    return host.startsWith(LOAD_LABEL) ? `${randomLabel()}.${host.slice(LOAD_LABEL.length)}` : void 0;
  }
  /**
   * @internal The tile origin a frame's address names, when the address is
   * the dock's on our loading server and names one (getLoadSource() does).
   */
  originNamedIn(src) {
    if (typeof src !== "string" || !src)
      return void 0;
    let url;
    try {
      url = new URL(src);
    } catch {
      return void 0;
    }
    if (url.origin !== this.getLoadOrigin() || url.pathname !== dockPath)
      return void 0;
    const [host, ...more] = url.searchParams.getAll("tile");
    if (!host || more.length || !/^[a-z0-9.-]+(?::\d+)?$/.test(host))
      return void 0;
    return `${url.protocol}//${host}`;
  }
  /**
   * @internal Has a tile origin wiped, from a frame of our own making: what
   * closing a tile comes down to once its frame is out of the document.
   *
   * The wipe answers a page of the origin it empties and no one else, and
   * this page is not one. So a frame is made, out of sight, that loads the
   * dock for that origin again; the dock frames the runtime there, a shuttle
   * that never had a tile in it, and is told to close and wipe, in the words
   * a tile's own frame is told. That shuttle lets the worker go and has the
   * loading server wipe the origin, and the answer comes back up. Nothing in
   * that frame was ever within the tile's reach, so its answer is not the
   * tile's to give; and the shuttle only gets to run once the tile's own
   * pages, which share its origin, are done with whatever they do on their
   * way out, so it does not come too soon.
   *
   * `credentialless` is for a tile that ran in a credentialless frame: the
   * browser keeps what such a frame stores apart, and only another one
   * reaches it.
   *
   * Resolves to whether the origin was wiped: true when the runtime says so,
   * false when it says not, or says nothing for WIPE_MS.
   */
  wipeOrigin(origin, credentialless = false) {
    const loadOrigin = this.getLoadOrigin();
    const url = new URL(dockPath, loadOrigin);
    url.searchParams.set("tile", new URL(origin).host);
    return new Promise((resolve) => {
      const ifr = el("iframe", {
        src: url.href,
        // The dock and the runtime need no more than this to wipe.
        sandbox: "allow-scripts allow-same-origin",
        // The attribute is there or it is not; it has no value.
        credentialless: credentialless ? "" : void 0,
        hidden: "",
        style: { display: "none" }
      });
      const done = (wiped) => {
        clearTimeout(timer);
        window.removeEventListener("message", onMessage);
        ifr.remove();
        resolve(wiped);
      };
      const onMessage = (ev) => {
        if (!ev.source || ev.source !== ifr.contentWindow || ev.origin !== loadOrigin)
          return;
        if (ev.data?.action === RCV_SHUTTLE_CLOSED)
          done(ev.data.payload?.wiped !== false);
      };
      const timer = setTimeout(() => done(false), WIPE_MS);
      window.addEventListener("message", onMessage);
      ifr.addEventListener("load", () => {
        ifr.contentWindow?.postMessage({ action: SND_SHUTTLE_CLOSE, payload: { wipe: true } }, loadOrigin);
      }, { once: true });
      (document.body ?? document.documentElement).append(ifr);
    });
  }
  // Adds a loader that will handle matching requests to load a tile.
  // - `loader` is an object that knows how to load a tile for a specific scheme
  //    (and types)
  addLoader(loader) {
    this.#loaders.push(loader);
  }
  // Remove using same reference.
  removeLoader(loader) {
    this.#loaders = this.#loaders.filter((ldr) => ldr !== loader);
  }
  /** The origin of the loading server: where the dock is, and so who we talk to. */
  getLoadOrigin() {
    const domain = this.#conf.loadDomain || "load.webtil.es";
    return new URL(/^https?:\/\//.test(domain) ? domain : `https://${domain}`).origin;
  }
  /**
   * What a tile's frame loads: the dock, on the loading server, for a tile
   * origin that the address names. Unless the configuration names one
   * (`namedOrigin`), that is a fresh origin at every call, made here as the
   * loading server would make it, so an address is for one frame. Named
   * here, the origin is one the page knows, which is what lets it be wiped
   * once the frame its tile ran in is gone (see Tile.close()); and it saves
   * the redirect in which the loading server would have picked it. With
   * `cidOrigins`, for a `tile` that has a CID to be named by, it is the
   * origin that CID names.
   */
  getLoadSource(tile) {
    const url = new URL(dockPath, this.getLoadOrigin());
    const named = this.#namedHost() ?? (tile && this.cidHost(tile)) ?? this.#freshHost();
    if (named)
      url.searchParams.set("tile", named);
    return url.href;
  }
  /**
   * Loads a tile: the first loader that has one for `url` gives it, and it
   * is `false` when none does.
   *
   * `options` say which tile is expected (see TileLoadOptions), and a tile
   * that is not that one is not returned. With options, even none of them
   * (`{}`), a tile that could not be loaded is a rejection, with the
   * TileLoadError that says why. With the URL alone, which is all there was
   * to call this with before, it is `false` as it is for a URL no loader
   * knows, and the error is logged: a host that only looks for a tile keeps
   * working.
   */
  async loadTile(url, options) {
    try {
      for (const ldr of this.#loaders) {
        const tile = await ldr.load(url, this, options);
        if (!tile)
          continue;
        const { cid, manifestCid } = options ?? {};
        const expected = cid !== void 0 || manifestCid !== void 0;
        if (expected && !(cid !== void 0 && tile.cid === cid) && !(manifestCid !== void 0 && tile.manifestCid === manifestCid)) {
          throw new TileLoadError("record-changed", `The tile at ${url} is not the one expected, or has no CID to tell by.`, {
            expected: cid ?? manifestCid,
            actual: cid !== void 0 ? tile.cid : tile.manifestCid,
            manifestCid: tile.manifestCid
          });
        }
        return tile;
      }
    } catch (err) {
      if (options || !(err instanceof TileLoadError))
        throw err;
      console.error(`Could not load ${url}:`, err);
    }
    return false;
  }
};
var LOAD_LABEL = "load.";
var LETTERS = "abcdefghijklmnopqrstuvwxyz";
function randomLabel() {
  let label = "";
  while (label.length < 20) {
    for (const byte of crypto.getRandomValues(new Uint8Array(32))) {
      if (byte < 234 && label.length < 20)
        label += LETTERS[byte % 26];
    }
  }
  return label;
}
function releaseWhenLoaded(url) {
  if (typeof Image !== "function")
    return;
  const img = new Image();
  const release = () => URL.revokeObjectURL(url);
  img.addEventListener("load", release, { once: true });
  img.addEventListener("error", release, { once: true });
  img.src = url;
}
var Tile = class extends EventTarget {
  #mothership;
  #url;
  #manifest;
  #pathLoader;
  // The address a frame of the host's own making loads for this run (getLoadSource()).
  #source;
  // What the close under way will resolve to, and the frame it is closing.
  #closed;
  #closingFrame;
  // The frame the tile runs in, and the id its runtime knows it by. The frame
  // is held weakly: it is the host's, in the host's document.
  #runtimeId;
  #frame;
  #window;
  #onFrameLoad;
  #started = false;
  #closing;
  #runtimeDone;
  #identity;
  constructor(mothership, url, manifest, pathLoader, identity = {}) {
    super();
    this.#mothership = mothership;
    this.#url = url;
    this.#manifest = manifest;
    this.#pathLoader = pathLoader;
    this.#identity = identity;
    this.addEventListener("load", () => {
      if (this.#manifest?.name) {
        const title = this.#manifest?.name;
        this.post(SND_SET_TITLE, { title });
        const ev = new Event("title-change");
        ev.title = title;
        this.dispatchEvent(ev);
      }
      const icon = this.#manifest?.icons?.[0]?.src;
      if (icon) {
        this.post(SND_SET_ICON, { path: icon });
      }
    });
  }
  get url() {
    return this.#url;
  }
  get manifest() {
    return this.#manifest;
  }
  /**
   * The CID of the record or file this tile was made from, computed by its
   * loader from the bytes it was given: what a host keeps to know the tile
   * again (see TileLoadOptions). Undefined where a loader has none to give.
   */
  get cid() {
    return this.#identity.cid;
  }
  /** The CID of the tile's manifest alone: its content, whatever record carries it. */
  get manifestCid() {
    return this.#identity.manifestCid;
  }
  /** Whether the tile was checked against a CID its host expected. */
  get pinned() {
    return this.#identity.pinned === true;
  }
  /** @internal The bytes of its manifest, and their CID, where its loader has them. */
  get manifestBytes() {
    return this.#identity.manifestBytes;
  }
  /**
   * Whether the origin this tile runs on is made for one load and wiped when
   * it is closed. It is unless its mothership names an origin for its tiles
   * (`namedOrigin`), or runs them on the origin named by their CID
   * (`cidOrigins`) and this tile has a CID to be named by: such an origin is
   * kept, for the tile to find what it stored there again.
   */
  get ephemeral() {
    return this.#mothership.ephemeral && !this.#mothership.cidHost(this);
  }
  /**
   * @internal The bytes of the manifest that names this tile's origin, when
   * it runs on the origin named by its CID: what that origin's runtime is
   * handed, to check it against its name.
   */
  get cidOrigin() {
    return this.#mothership.cidHost(this) ? this.#identity.manifestBytes?.bytes : void 0;
  }
  // Whether the dock of the frame the tile is in now said that its runtime
  // holds an origin named by a CID to its tile.
  #bound = false;
  /** @internal What the dock said of itself: whether its runtime holds an origin named by a CID to its tile. */
  dockSaid(bound) {
    this.#bound = bound;
  }
  /** @internal Whether it said so. */
  get bound() {
    return this.#bound;
  }
  async resolvePath(path) {
    const u = new URL(`fake:${path}`);
    return this.#pathLoader.resolvePath(u.pathname);
  }
  /**
   * A card for the tile: what its manifest says of it, and its pictures,
   * which runs the tile when it is clicked. `options.contentHeight` presets
   * the height of the tile's frame, and `options.frame` is what the host
   * asks of that frame, as with `renderContent()`: it is checked now, and
   * the card is refused if the frame could not be made as asked.
   */
  async renderCard(options) {
    this.#frameAttributes(options?.frame);
    const card = el("div", { style: {
      border: "1px solid lightgrey",
      "border-radius": "3px",
      cursor: "pointer"
    } });
    card.addEventListener("click", async () => {
      const tileRenderer = await this.renderContent(options?.contentHeight || this.#manifest?.sizing?.height || Math.max(card.offsetHeight, 300), options?.frame);
      card.replaceWith(tileRenderer);
    });
    if (this.#manifest?.screenshots?.[0]?.src) {
      const res = await this.resolvePath(this.#manifest.screenshots[0].src);
      if (res.ok) {
        const blob = new Blob([res.body], { type: res.headers?.["content-type"] });
        const url = URL.createObjectURL(blob);
        el("div", { style: {
          "background-image": `url(${url})`,
          "background-size": "cover",
          "background-position": "50%",
          "aspect-ratio": "16/9"
        } }, [], card);
        releaseWhenLoaded(url);
      }
    }
    const title = el("div", { style: {
      padding: "0.5rem 1rem",
      display: "flex",
      "align-items": "center"
    } }, [], card);
    if (this.#manifest?.icons?.[0]?.src) {
      const res = await this.resolvePath(this.#manifest.icons[0].src);
      if (res.ok) {
        const blob = new Blob([res.body], { type: res.headers?.["content-type"] });
        const url = URL.createObjectURL(blob);
        const img = el("img", { src: url, width: "48", height: "48", alt: "icon", style: { "padding-right": "0.5rem" } }, [], title);
        const release = () => URL.revokeObjectURL(url);
        img.addEventListener("load", release, { once: true });
        img.addEventListener("error", release, { once: true });
      }
    }
    el("span", { style: { "font-weight": "bold" } }, [this.#manifest.name || "Untitled Tile"], title);
    if (this.#manifest.description) {
      el("p", { style: { "margin": "0.5rem 1rem 1rem 1rem" } }, [this.#manifest.description], card);
    }
    return card;
  }
  /**
   * What a frame of the host's own making loads to run this tile (the frame
   * is then handed to `attachIframe()`): the dock, for an origin made for
   * this one run of the tile. It is the same address every time it is asked
   * for, so that it can sit in a template that is rendered again and again,
   * until the tile is closed: after that it is another run, on another
   * origin.
   */
  getLoadSource() {
    this.#source ??= this.#mothership.getLoadSource(this);
    return this.#source;
  }
  /**
   * Sends a tiles-protocol message down to the rendered tile. Messages the
   * tile sends up arrive as `protocol` events on this object. What a protocol
   * means is up to the caller (see `@dasl/tile-loader/data` for tp-data).
   */
  sendProtocol(protocol, kind, payload) {
    if (!this.#runtimeId)
      throw new Error("The tile is not rendered yet.");
    this.post(`${PROTOCOL_DOWN}${protocol}-${kind}`, payload);
  }
  /** The id this tile's runtime knows it by, once it is rendered. */
  get runtimeId() {
    return this.#runtimeId;
  }
  /**
   * @internal Posts to the tile's runtime, by way of its dock: to the dock
   * and no one else. Should the frame ever be anywhere but on the loading
   * server, what we say (the tile's documents, the host's data) does not go
   * with it. A tile whose frame is gone says nothing.
   */
  post(action, payload) {
    this.#track();
    const win = this.#frame?.deref()?.contentWindow;
    win?.postMessage({ id: this.#runtimeId, action, payload }, this.#mothership.getLoadOrigin());
  }
  // The frame's window is how the tile's messages are known for its own. It
  // is there once the frame is in a document, and it is a new one if the
  // frame is taken out and put back, so it is taken down at each load, and
  // whenever something is posted to it: the dock answers the first thing it
  // is told, which can come before its frame's load event (what the host
  // sends the tile meanwhile, its size say), with its word on what its
  // runtime holds (see RCV_DOCK_READY), and that must not go unheard.
  #track() {
    const win = this.#frame?.deref()?.contentWindow;
    if (!win || win === this.#window)
      return;
    if (this.#window)
      this.#mothership.undock(this.#window);
    this.#window = win;
    this.#mothership.dock(win, this);
  }
  // --- Starting
  // What the host hears of a tile that does not start. A start is a frame
  // the tile is attached to, and each time that frame loads (which is when
  // the runtime in it is told to load the tile: see start()). The runtime in
  // it comes up in steps the mothership hears of, and `#waiting` is the one
  // that has not happened yet (see TileErrorEvent); it is nothing before
  // there is a frame, and nothing again once the root document is on its
  // way. A start that fails is reported once: by the runtime, when it knows
  // what stopped it; when the root document is not to be had; or by the
  // deadline, which reports and does nothing else.
  #waiting;
  #reported = false;
  #rootFailed = false;
  #deadline;
  // A start, and the time it is given.
  #watch() {
    this.#waiting = STAGES[0];
    this.#reported = this.#rootFailed = false;
    this.#clock();
  }
  // Sets the deadline, for the frame the tile is in now. `out`: that frame
  // was not in the document when it was last looked at (see #late).
  #clock(out = false) {
    clearTimeout(this.#deadline);
    const ms = this.#mothership.startDeadline;
    if (!ms)
      return;
    const weak = new WeakRef(this);
    const id = this.#runtimeId;
    this.#deadline = setTimeout(() => {
      const tile = weak.deref();
      if (tile)
        tile.#late(id, out);
    }, out ? Math.max(ms, OUT_MS) : ms);
    this.#deadline.unref?.();
  }
  // The deadline has passed: for the frame the tile was in when it was set,
  // which it may have left since. A frame that is not in the document loads
  // nothing, and a host may make one well before it shows it. That time is
  // not held against the tile, and it must not use the deadline up either,
  // or a frame put in the page late would never be watched. So a frame that
  // is out is looked at again later, and one that is found back in is given
  // its time from there: what is reported is a whole deadline spent in the
  // document.
  #late(id, wasOut) {
    const ifr = this.#frame?.deref();
    if (id !== this.#runtimeId || !ifr)
      return;
    const out = !ifr.isConnected;
    if (out || wasOut)
      return this.#clock(out);
    this.failed("timeout", { stage: this.#waiting });
  }
  /**
   * @internal What this start is waiting for now: a later step than before,
   * or nothing more, because the tile is up or because it was stopped.
   */
  awaits(stage) {
    if (!this.#waiting)
      return;
    if (stage && STAGES.indexOf(stage) <= STAGES.indexOf(this.#waiting))
      return;
    this.#waiting = stage;
    if (!stage)
      clearTimeout(this.#deadline);
    else if (stage === "content" && this.#rootFailed)
      this.failed("content");
  }
  /**
   * @internal A start, and the time it is given, from now: for a tile that
   * had more to do before its runtime could be told to load (one from AT
   * fetches all of itself first), and was waiting for nothing meanwhile
   * (`awaits()`). What that took is not the runtime being late.
   */
  watch() {
    this.#watch();
  }
  /**
   * @internal This start of the tile has failed, or is late: the host is
   * told, once, with what there is to say of it (`stage`, `generation`). Not
   * of a frame it has taken out of the document: nothing is expected of that
   * one.
   */
  failed(reason, detail = {}) {
    if (!this.#waiting || this.#reported || !this.#frame?.deref()?.isConnected)
      return;
    if (reason === "content" && this.#waiting !== "content") {
      this.#rootFailed = true;
      return;
    }
    this.#reported = true;
    clearTimeout(this.#deadline);
    this.dispatchEvent(Object.assign(new Event("error"), { reason, ...detail }));
  }
  /** @internal Tells the runtime in the frame to load the tile. */
  start() {
    this.#started = true;
    this.#watch();
    this.post(SND_SHUTTLE_LOAD, this.#mothership.loadPayload(this));
  }
  /** @internal The runtime says it has cleaned up. */
  runtimeClosed() {
    this.#runtimeDone?.();
  }
  /**
   * Runs the tile in `ifr`, a frame of the host's making that loads
   * `getLoadSource()`. A tile runs in one frame: one it was in before is let
   * go of (though not removed: that frame is the host's).
   */
  attachIframe(ifr) {
    this.#letGo();
    this.#runtimeId = crypto.randomUUID();
    this.#frame = new WeakRef(ifr);
    this.#track();
    this.#onFrameLoad = () => {
      this.#track();
      clearTimeout(this.#deadline);
      this.start();
    };
    ifr.addEventListener("load", this.#onFrameLoad);
    this.#watch();
    queueMicrotask(() => {
      if (this.#frame?.deref() === ifr && this.#waiting && !ifr.isConnected)
        this.#clock(true);
    });
  }
  // Forgets the frame the tile was in, without touching the frame.
  #letGo() {
    const ifr = this.#frame?.deref();
    if (ifr && this.#onFrameLoad)
      ifr.removeEventListener?.("load", this.#onFrameLoad);
    if (this.#window)
      this.#mothership.undock(this.#window);
    this.#frame = this.#window = this.#onFrameLoad = this.#runtimeId = void 0;
    this.#started = false;
    this.#bound = false;
  }
  /**
   * Closes the tile: its frame is removed from the document, the tile
   * forgets it, and the origin it ran on is wiped. Resolves when that is
   * done, to whether the origin was wiped. The tile can be rendered again
   * afterwards.
   *
   * Removing the frame yourself and dropping the tile is enough for the
   * page's memory: the mothership keeps nothing alive. What that cannot
   * reach is what the tile left in the browser. Every tile runs on an origin
   * made for that one load, and its worker's registration, and anything the
   * tile stored, would stay there for good. `close()` has that origin wiped
   * (not a named origin, `namedOrigin`, nor the origin named by the tile's
   * CID, `cidOrigins`: both are kept on purpose, see `tile.ephemeral`).
   *
   * It does not matter what became of the frame first, nor what the tile
   * did. The frame's address names the origin (getLoadSource() does, and so
   * every frame renderContent() makes), and that is all it takes: the frame
   * is removed, if the host has not removed it already, and the origin is
   * wiped from a frame of the loader's own (TileMothership.wipeOrigin). So
   * `close()` can be called before the frame is taken out of the document,
   * or after. A few seconds later the origin is wiped a second time, the
   * same way, without anyone waiting for it: a worker of the tile's can
   * outlive its pages for a moment, and write.
   *
   * Only a frame whose address does not name the origin, which a host that
   * builds the address itself can make, has to be asked while it is there:
   * the runtime in it is told to close, as it always was, and given
   * CLOSE_MS to answer. Out of the document, there is no one to ask.
   *
   * What it resolves to: true when the origin was wiped, and when the tile
   * never started (there was nothing to wipe); false for a named origin and
   * for the origin named by the tile's CID, which are kept, and when the
   * wipe could not be done or was not confirmed, which is also logged as a
   * warning.
   */
  close() {
    const ifr = this.#frame?.deref();
    if (this.#closed && (!ifr || ifr === this.#closingFrame))
      return this.#closed;
    const outcome = { wiped: false };
    const closing = this.#close(outcome).finally(() => {
      if (this.#closing === closing)
        this.#closing = this.#closed = this.#closingFrame = void 0;
    });
    this.#closing = closing;
    this.#closingFrame = ifr;
    this.#closed = closing.then(() => outcome.wiped);
    return this.#closed;
  }
  async #close(outcome) {
    this.awaits();
    const ifr = this.#frame?.deref();
    const started = this.#started;
    const wipe = this.ephemeral && started;
    const origin = wipe ? this.#mothership.originNamedIn(ifr?.src) : void 0;
    const credentialless = ifr?.credentialless === true;
    {
      if (ifr?.isConnected && ifr.contentWindow && started && !origin) {
        const win = ifr.contentWindow;
        const loadOrigin = this.#mothership.getLoadOrigin();
        let answered = false;
        let wipedThere = true;
        const onAnswer = (ev) => {
          if (ev.source === win && ev.origin === loadOrigin && ev.data?.action === RCV_SHUTTLE_CLOSED)
            wipedThere = ev.data.payload?.wiped !== false;
        };
        window.addEventListener("message", onAnswer);
        await new Promise((resolve) => {
          this.#runtimeDone = () => {
            answered = true;
            setTimeout(resolve);
          };
          setTimeout(resolve, CLOSE_MS);
          this.post(SND_SHUTTLE_CLOSE, { wipe: this.ephemeral });
        });
        window.removeEventListener("message", onAnswer);
        this.#runtimeDone = void 0;
        outcome.wiped = wipe && answered && wipedThere;
      }
      if (this.#frame?.deref() === ifr) {
        this.#letGo();
        this.#source = void 0;
      }
      ifr?.remove?.();
      if (origin) {
        outcome.wiped = await this.#mothership.wipeOrigin(origin, credentialless);
        setTimeout(() => {
          void this.#mothership.wipeOrigin(origin, credentialless);
        }, WIPE_AGAIN_MS);
      } else if (!started)
        outcome.wiped = this.ephemeral;
      if (wipe && !outcome.wiped) {
        console.warn(origin ? `[tiles] A closed tile's origin was not wiped, as far as can be told: its loading server said so, or did not answer in time (${origin}).` : "[tiles] A closed tile's origin was not wiped: its frame was out of the document, or did not answer, or said that it could not, and its address does not name the origin. Load tile.getLoadSource() in a frame of your own, or close the tile before removing the frame.");
      }
      this.dispatchEvent(new Event("close"));
    }
  }
  /**
   * The frame that runs the tile, for the host to put in its document.
   *
   * The frame is sandboxed. The runtime in it has a sandbox of its own
   * (`tileSandbox` in @dasl/tile-lexicon), and a frame's sandbox only ever
   * takes away: a tile gets what both grant. It needs scripts and its own
   * origin to run at all (its worker cannot be registered without them), and
   * forms to submit to itself. The runtime grants dialogs (`allow-modals`:
   * alert, confirm, prompt, print) and downloads (`allow-downloads`) besides;
   * a tile in someone else's page has no call for either, so the frame
   * leaves them out.
   *
   * `options.sandbox` is the frame's sandbox attribute in full, for a host
   * that wants it otherwise: wider where its user runs one tile on purpose,
   * narrower (no forms) if it likes. `allow-scripts` and `allow-same-origin`
   * have to be in it, and nothing can be that the runtime does not grant,
   * since it would be there for nothing. Either mistake throws.
   *
   * `options.credentialless` makes the frame credentialless. A tile's origin
   * is a subdomain of the loading server's site, and cookies go by site: in
   * a plain frame a tile reads the cookies the site keeps for its whole
   * domain, and sets some there. In a credentialless frame Chromium gives
   * everything inside cookies and storage of its own, empty to begin with
   * and gone with the page, and keeps its password manager out. Other
   * browsers ignore the attribute. When nothing is said, the frame is
   * credentialless if the tile's origin was made for this one load
   * (`tile.ephemeral`): nothing is lost by its storage going with the page.
   * A named origin, or the origin named by the tile's CID, is there for a
   * tile to find its storage again, which such a frame loses with every
   * page, so its frame is a plain one. `true` or
   * `false` for a host that wants it otherwise, either way, and anything
   * else throws.
   *
   * `options.tabindex` is the frame's tabindex: `-1` has the Tab key pass
   * over the tile. Whoever has the focus in a tile types into the tile,
   * every key, Tab and Escape with the rest, and the host hears none of
   * them: a tile can keep the keyboard it is given, and each key counts as
   * its user having acted in it. A page with more on it than tiles may want
   * no one to end up there by tabbing down it, and then gives its user a
   * way in of its own. The focus guard (`guardFocus` in
   * @dasl/tile-loader/guard) does both for a frame it guards, whatever this
   * says: it takes the frame out of the tab order and puts a stop of its own
   * in its place, unless its host tells it otherwise. This is about the Tab
   * key and no more: a tile's script can still take the focus itself. A
   * whole number from -32767 to 32767, or it throws; the frame has no
   * tabindex, and is in the tab order as any frame is, when nothing is said.
   *
   * `options.refuse` names features to take from the tile, among REFUSABLE:
   * those a browser gives every frame unasked (picture-in-picture, the
   * gamepad, synchronous requests, the client hints and more), and those the
   * runtime hands on to a tile when its host's frame allows them. Each is
   * written into the frame's `allow` attribute as `'none'`, which binds
   * everything inside the frame, the runtime and every frame the tile makes.
   * It only ever takes away, and only where the browser knows the name:
   * Chrome knows them all, Firefox and Safari far fewer, and pass over the
   * others. A name the loader does not know throws, since it would take
   * nothing away anywhere. When nothing is said, the frame refuses
   * synchronous requests (`sync-xhr`), which hold up the tile and its
   * runtime and never bring a tile its own files. A host's list is the list
   * in full, as `options.sandbox` is the attribute: it replaces that one, so
   * a host that refuses more names `sync-xhr` in it to keep that refused,
   * and `[]` refuses nothing and leaves the frame with no `allow` attribute.
   */
  renderContent(height = 300, options) {
    const ifr = el("iframe", {
      src: this.#mothership.getLoadSource(this),
      ...this.#frameAttributes(options),
      style: {
        display: "block",
        width: "100%",
        height: `${height}px`,
        border: "none"
      }
    });
    this.attachIframe(ifr);
    return ifr;
  }
  // The attributes of the frame renderContent() makes, from what its host
  // asked, each checked: one that cannot be honoured throws (see
  // renderContent()).
  #frameAttributes(options) {
    const needed = ["allow-scripts", "allow-same-origin"];
    const granted = tileSandbox.split(" ");
    const asked = options?.sandbox ?? FRAME_SANDBOX;
    if (typeof asked !== "string")
      throw new Error(`A tile's frame takes its sandbox as the text of the attribute: ${FRAME_SANDBOX} when nothing is said.`);
    const sandbox = asked.toLowerCase().split(/\s+/).filter(Boolean);
    const refused = sandbox.filter((token) => !granted.includes(token));
    if (refused.length)
      throw new Error(`A tile's frame cannot be given ${refused.join(", ")}: the runtime grants ${granted.join(", ")} and nothing else.`);
    if (!needed.every((token) => sandbox.includes(token)))
      throw new Error(`A tile's frame needs ${needed.join(" and ")}: no tile runs without them.`);
    const credentialless = options?.credentialless ?? this.ephemeral;
    if (typeof credentialless !== "boolean")
      throw new Error(`A tile's frame is credentialless or it is not: the option takes true or false.`);
    const tabindex = options?.tabindex ?? void 0;
    if (tabindex !== void 0 && (!Number.isInteger(tabindex) || Math.abs(tabindex) > 32767))
      throw new Error(`A tile's frame takes a whole number for its tabindex, from -32767 to 32767: -1 has the Tab key pass over the tile, 0 lets it in.`);
    const listed = options?.refuse ?? FRAME_REFUSE;
    const refuse = Array.isArray(listed) ? Array.from(listed) : listed;
    if (!Array.isArray(refuse) || refuse.some((name) => typeof name !== "string"))
      throw new Error(`A tile's frame takes a list of the names of features to refuse the tile: ${JSON.stringify(FRAME_REFUSE)} when nothing is said, [] to refuse nothing.`);
    const unknown = refuse.filter((name) => !REFUSABLE.includes(name));
    if (unknown.length)
      throw new Error(`A tile's frame cannot refuse ${unknown.map((name) => JSON.stringify(name)).join(", ")}: the names it knows are those of REFUSABLE, ${REFUSABLE.join(", ")}.`);
    const allow = [...new Set(refuse)].map((name) => `${name} 'none'`).join("; ");
    return {
      sandbox: sandbox.join(" "),
      // The attribute is there or it is not; it has no value.
      credentialless: credentialless ? "" : void 0,
      tabindex,
      allow: allow || void 0
    };
  }
};

// node_modules/@atcute/uint8array/dist/sha256.js
var rotr = (x, n) => {
  return x >>> n | x << 32 - n;
};
var fraction = (x) => {
  return (x - Math.floor(x)) * 4294967296 | 0;
};
var [K, IV] = /* @__PURE__ */ (() => {
  const k = new Int32Array(64);
  const iv = new Int32Array(8);
  for (let n = 0, p = 2; n < 64; p++) {
    let prime = true;
    for (let d = 2; d * d <= p; d++) {
      if (p % d === 0) {
        prime = false;
        break;
      }
    }
    if (prime) {
      if (n < 8) {
        iv[n] = fraction(Math.sqrt(p));
      }
      k[n++] = fraction(Math.cbrt(p));
    }
  }
  return [k, iv];
})();
var H = new Int32Array(8);
var W = new Int32Array(16);
var TAIL = new Uint8Array(128);
var compress = (buf, offset) => {
  let a = H[0];
  let b = H[1];
  let c = H[2];
  let d = H[3];
  let e = H[4];
  let f = H[5];
  let g = H[6];
  let h = H[7];
  for (let i = 0; i < 64; i++) {
    let w;
    if (i < 16) {
      const p = offset + (i << 2);
      w = buf[p] << 24 | buf[p + 1] << 16 | buf[p + 2] << 8 | buf[p + 3];
    } else {
      const x = W[i - 15 & 15];
      const y = W[i - 2 & 15];
      const s0 = rotr(x, 7) ^ rotr(x, 18) ^ x >>> 3;
      const s1 = rotr(y, 17) ^ rotr(y, 19) ^ y >>> 10;
      w = s1 + W[i - 7 & 15] + s0 + W[i & 15] | 0;
    }
    W[i & 15] = w;
    const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const t1 = h + S1 + (g ^ e & (f ^ g)) + K[i] + w | 0;
    const t2 = S0 + (a & b | c & (a | b)) | 0;
    h = g;
    g = f;
    f = e;
    e = d + t1 | 0;
    d = c;
    c = b;
    b = a;
    a = t1 + t2 | 0;
  }
  H[0] += a;
  H[1] += b;
  H[2] += c;
  H[3] += d;
  H[4] += e;
  H[5] += f;
  H[6] += g;
  H[7] += h;
};
var toSha256Sync = (data) => {
  const len = data.length;
  const full = len & ~63;
  H.set(IV);
  for (let offset = 0; offset < full; offset += 64) {
    compress(data, offset);
  }
  const rem = len - full;
  const size = rem < 56 ? 64 : 128;
  for (let i = 0; i < rem; i++) {
    TAIL[i] = data[full + i];
  }
  TAIL[rem] = 128;
  for (let i = rem + 1; i < size; i++) {
    TAIL[i] = 0;
  }
  TAIL[size - 5] = len / 536870912;
  TAIL[size - 4] = len >>> 21;
  TAIL[size - 3] = len >>> 13;
  TAIL[size - 2] = len >>> 5;
  TAIL[size - 1] = len << 3;
  compress(TAIL, 0);
  if (size === 128) {
    compress(TAIL, 64);
  }
  const digest = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    const word = H[i];
    const p = i << 2;
    digest[p] = word >>> 24;
    digest[p + 1] = word >>> 16;
    digest[p + 2] = word >>> 8;
    digest[p + 3] = word;
  }
  return digest;
};

// node_modules/@atcute/uint8array/dist/index.js
var textEncoder = new TextEncoder();
var textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
var subtle = crypto.subtle;
var alloc = (size) => {
  return new Uint8Array(size);
};
var allocUnsafe = alloc;
var _fromCharCode = String.fromCharCode;
var SHORT_STRING_MAX = 32;
var _shortString = (from, offset, length) => {
  const codes = new Array(length);
  for (let idx = 0; idx < length; idx++) {
    const code = from[offset + idx];
    if (code & 128) {
      return null;
    }
    codes[idx] = code;
  }
  return _fromCharCode.apply(null, codes);
};
var decodeUtf8From = (from, offset = 0, length = from.length - offset) => {
  if (length <= SHORT_STRING_MAX) {
    const result = _shortString(from, offset, length);
    if (result !== null) {
      return result;
    }
  }
  if (offset === 0 && length === from.length) {
    return textDecoder.decode(from);
  }
  return textDecoder.decode(from.subarray(offset, offset + length));
};

// node_modules/@atcute/multibase/dist/utils.js
var createRfc4648Encode = (alphabet, bitsPerChar, pad) => {
  return (bytes) => {
    const mask = (1 << bitsPerChar) - 1;
    let str = "";
    let bits = 0;
    let buffer = 0;
    for (let i = 0; i < bytes.length; ++i) {
      buffer = buffer << 8 | bytes[i];
      bits += 8;
      while (bits > bitsPerChar) {
        bits -= bitsPerChar;
        str += alphabet[mask & buffer >> bits];
      }
    }
    if (bits !== 0) {
      str += alphabet[mask & buffer << bitsPerChar - bits];
    }
    if (pad) {
      while ((str.length * bitsPerChar & 7) !== 0) {
        str += "=";
      }
    }
    return str;
  };
};

// node_modules/@atcute/multibase/dist/bases/base64-web-native.js
var toBase64 = (bytes) => {
  return bytes.toBase64({ alphabet: "base64", omitPadding: true });
};

// node_modules/@atcute/multibase/dist/bases/base64-web-polyfill.js
var BASE64_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var toBase642 = /* @__PURE__ */ createRfc4648Encode(BASE64_CHARSET, 6, false);

// node_modules/@atcute/multibase/dist/bases/base64-web.js
var HAS_NATIVE_SUPPORT = "fromBase64" in Uint8Array;
var toBase643 = !HAS_NATIVE_SUPPORT ? toBase642 : toBase64;

// node_modules/@atcute/multibase/dist/bases/base32-encode.js
var ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
var _cc = /* @__PURE__ */ (() => {
  const t = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    t[i] = ALPHABET.charCodeAt(i);
  }
  return t;
})();
var _fromCharCode2 = String.fromCharCode;
var toBase32 = (bytes) => {
  const len = bytes.length;
  const full = len / 5 | 0;
  const rem = len - full * 5;
  const cc = _cc;
  let str = "";
  let ip = 0;
  const pairs = full / 2 | 0;
  for (let g = 0; g < pairs; g++) {
    const a0 = bytes[ip], a1 = bytes[ip + 1], a2 = bytes[ip + 2], a3 = bytes[ip + 3], a4 = bytes[ip + 4];
    const b0 = bytes[ip + 5], b1 = bytes[ip + 6], b2 = bytes[ip + 7], b3 = bytes[ip + 8], b4 = bytes[ip + 9];
    str += _fromCharCode2(cc[a0 >>> 3], cc[(a0 << 2 | a1 >>> 6) & 31], cc[a1 >>> 1 & 31], cc[(a1 << 4 | a2 >>> 4) & 31], cc[(a2 << 1 | a3 >>> 7) & 31], cc[a3 >>> 2 & 31], cc[(a3 << 3 | a4 >>> 5) & 31], cc[a4 & 31], cc[b0 >>> 3], cc[(b0 << 2 | b1 >>> 6) & 31], cc[b1 >>> 1 & 31], cc[(b1 << 4 | b2 >>> 4) & 31], cc[(b2 << 1 | b3 >>> 7) & 31], cc[b3 >>> 2 & 31], cc[(b3 << 3 | b4 >>> 5) & 31], cc[b4 & 31]);
    ip += 10;
  }
  if (full & 1) {
    const b0 = bytes[ip], b1 = bytes[ip + 1], b2 = bytes[ip + 2], b3 = bytes[ip + 3], b4 = bytes[ip + 4];
    str += _fromCharCode2(cc[b0 >>> 3], cc[(b0 << 2 | b1 >>> 6) & 31], cc[b1 >>> 1 & 31], cc[(b1 << 4 | b2 >>> 4) & 31], cc[(b2 << 1 | b3 >>> 7) & 31], cc[b3 >>> 2 & 31], cc[(b3 << 3 | b4 >>> 5) & 31], cc[b4 & 31]);
    ip += 5;
  }
  if (rem > 0) {
    let buffer = 0;
    let bits = 0;
    for (let i = ip; i < len; i++) {
      buffer = buffer << 8 | bytes[i];
      bits += 8;
    }
    while (bits >= 5) {
      bits -= 5;
      str += _fromCharCode2(cc[buffer >>> bits & 31]);
    }
    if (bits > 0) {
      str += _fromCharCode2(cc[buffer << 5 - bits & 31]);
    }
  }
  return str;
};

// node_modules/@atcute/multibase/dist/bases/base32.js
var ALPHABET2 = "abcdefghijklmnopqrstuvwxyz234567";
var _decodeLut = /* @__PURE__ */ (() => {
  const t = new Uint8Array(128).fill(255);
  for (let i = 0; i < 32; i++) {
    t[ALPHABET2.charCodeAt(i)] = i;
  }
  return t;
})();
var fromBase32 = (str) => {
  const end = str.length;
  const bytes = allocUnsafe(end * 5 / 8 | 0);
  let written = 0;
  let i = 0;
  const fullGroups = end - end % 8;
  for (; i < fullGroups; i += 8) {
    const k0 = str.charCodeAt(i);
    const k1 = str.charCodeAt(i + 1);
    const k2 = str.charCodeAt(i + 2);
    const k3 = str.charCodeAt(i + 3);
    const k4 = str.charCodeAt(i + 4);
    const k5 = str.charCodeAt(i + 5);
    const k6 = str.charCodeAt(i + 6);
    const k7 = str.charCodeAt(i + 7);
    if ((k0 | k1 | k2 | k3 | k4 | k5 | k6 | k7) & ~127) {
      throw new SyntaxError(`invalid base string`);
    }
    const c0 = _decodeLut[k0];
    const c1 = _decodeLut[k1];
    const c2 = _decodeLut[k2];
    const c3 = _decodeLut[k3];
    const c4 = _decodeLut[k4];
    const c5 = _decodeLut[k5];
    const c6 = _decodeLut[k6];
    const c7 = _decodeLut[k7];
    if ((c0 | c1 | c2 | c3 | c4 | c5 | c6 | c7) & 224) {
      throw new SyntaxError(`invalid base string`);
    }
    bytes[written] = c0 << 3 | c1 >>> 2;
    bytes[written + 1] = (c1 << 6 | c2 << 1 | c3 >>> 4) & 255;
    bytes[written + 2] = (c3 << 4 | c4 >>> 1) & 255;
    bytes[written + 3] = (c4 << 7 | c5 << 2 | c6 >>> 3) & 255;
    bytes[written + 4] = (c6 << 5 | c7) & 255;
    written += 5;
  }
  if (i < end) {
    let bits = 0;
    let buffer = 0;
    for (; i < end; ++i) {
      const code = str.charCodeAt(i);
      const value = code < 128 ? _decodeLut[code] : 255;
      if (value & 224) {
        throw new SyntaxError(`invalid base string`);
      }
      buffer = buffer << 5 | value;
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes[written++] = 255 & buffer >> bits;
      }
    }
    if (bits >= 5 || (255 & buffer << 8 - bits) !== 0) {
      throw new SyntaxError(`unexpected end of data`);
    }
  }
  return bytes;
};

// node_modules/@atcute/cid/dist/codec.js
var CID_VERSION = 1;
var HASH_SHA256 = 18;
var CODEC_RAW = 85;
var CODEC_DCBOR = 113;
var fromDigest = (codec, digest) => {
  if (digest.length !== 32) {
    throw new RangeError(`invalid digest length`);
  }
  const bytes = allocUnsafe(4 + 32);
  bytes[0] = CID_VERSION;
  bytes[1] = codec;
  bytes[2] = HASH_SHA256;
  bytes[3] = 32;
  bytes.set(digest, 4);
  return {
    version: CID_VERSION,
    codec,
    digest: {
      codec: HASH_SHA256,
      contents: bytes.subarray(4, 36)
    },
    bytes
  };
};
var decodeFirst = (bytes) => {
  if (bytes.length < 36) {
    throw new RangeError(`cid too short`);
  }
  const version = bytes[0];
  const codec = bytes[1];
  const digestType = bytes[2];
  const digestSize = bytes[3];
  if (version !== CID_VERSION) {
    throw new RangeError(`incorrect cid version (got v${version})`);
  }
  if (codec !== CODEC_DCBOR && codec !== CODEC_RAW) {
    throw new RangeError(`incorrect cid codec (got 0x${codec.toString(16)})`);
  }
  if (digestType !== HASH_SHA256) {
    throw new RangeError(`incorrect cid digest codec (got 0x${digestType.toString(16)})`);
  }
  if (digestSize !== 32) {
    throw new RangeError(`incorrect cid digest size (got ${digestSize})`);
  }
  const cid = {
    version: CID_VERSION,
    codec,
    digest: {
      codec: digestType,
      contents: bytes.subarray(4, 36)
    },
    bytes: bytes.subarray(0, 36)
  };
  return [cid, bytes.subarray(36)];
};
var decode = (bytes) => {
  const [cid, remainder] = decodeFirst(bytes);
  if (remainder.length !== 0) {
    throw new RangeError(`cid bytes includes remainder`);
  }
  return cid;
};
var fromString = (input) => {
  if (input.length !== 59 || input[0] !== "b") {
    throw new SyntaxError(`not a valid cid string`);
  }
  const bytes = fromBase32(input.slice(1));
  return decode(bytes);
};
var toString = (cid) => {
  return `b${toBase32(cid.bytes)}`;
};
var fromBinary = (input) => {
  if (input.length !== 37 || input[0] !== 0) {
    throw new SyntaxError(`invalid binary cid`);
  }
  return decode(input.subarray(1));
};

// node_modules/@atcute/cid/dist/cid-link.js
var CID_LINK_SYMBOL = /* @__PURE__ */ Symbol.for("@atcute/cid-link-wrapper");
var CidLinkWrapper = class {
  /** @internal */
  [CID_LINK_SYMBOL] = true;
  bytes;
  constructor(bytes) {
    this.bytes = bytes;
  }
  get $link() {
    const link = `b${toBase32(this.bytes)}`;
    Object.defineProperty(this, "$link", {
      value: link,
      enumerable: true
    });
    return link;
  }
  toJSON() {
    return { $link: this.$link };
  }
};
var toCidLink = (cid) => {
  return new CidLinkWrapper(cid.bytes);
};

// node_modules/@atcute/cbor/dist/bytes.js
var BYTES_SYMBOL = /* @__PURE__ */ Symbol.for("@atcute/bytes-wrapper");
var BytesWrapper = class {
  /** @internal */
  [BYTES_SYMBOL] = true;
  buf;
  constructor(buf) {
    this.buf = buf;
  }
  get $bytes() {
    return toBase643(this.buf);
  }
  toJSON() {
    return { $bytes: this.$bytes };
  }
};
var toBytes = (buf) => {
  return new BytesWrapper(buf);
};

// node_modules/@atcute/cbor/dist/decode.js
var MAX_RETAINED_BUFFER_RATIO = 8;
var requireBytes = (state, needed) => {
  if (needed > state.b.length - state.p) {
    throw new RangeError(`unexpected end of input`);
  }
};
var readArgument = (state, info) => {
  if (info < 24) {
    return info;
  }
  let arg;
  switch (info) {
    case 24: {
      requireBytes(state, 1);
      arg = readUint8(state);
      if (arg < 24) {
        throw new TypeError(`non-canonical argument encoding`);
      }
      break;
    }
    case 25: {
      requireBytes(state, 2);
      arg = readUint16(state);
      if (arg < 256) {
        throw new TypeError(`non-canonical argument encoding`);
      }
      break;
    }
    case 26: {
      requireBytes(state, 4);
      arg = readUint32(state);
      if (arg < 65536) {
        throw new TypeError(`non-canonical argument encoding`);
      }
      break;
    }
    case 27: {
      requireBytes(state, 8);
      arg = readUint53(state);
      if (arg < 4294967296) {
        throw new TypeError(`non-canonical argument encoding`);
      }
      break;
    }
    default: {
      throw new Error(`invalid argument encoding; got ${info}`);
    }
  }
  return arg;
};
var readFloat64 = (state) => {
  requireBytes(state, 8);
  const view = state.v ??= new DataView(state.b.buffer, state.b.byteOffset, state.b.byteLength);
  const value = view.getFloat64(state.p);
  if (!Number.isFinite(value)) {
    throw new RangeError(`NaN and Infinity values not supported`);
  }
  state.p += 8;
  return value;
};
var readUint8 = (state) => {
  return state.b[state.p++];
};
var readUint16 = (state) => {
  let pos = state.p;
  const buf = state.b;
  const value = buf[pos++] << 8 | buf[pos++];
  state.p = pos;
  return value;
};
var readUint32 = (state) => {
  let pos = state.p;
  const buf = state.b;
  const value = (buf[pos++] << 24 | buf[pos++] << 16 | buf[pos++] << 8 | buf[pos++]) >>> 0;
  state.p = pos;
  return value;
};
var readUint53 = (state) => {
  const hi = readUint32(state);
  const lo = readUint32(state);
  if (hi > 2097151) {
    throw new RangeError(`can't decode integers beyond safe integer range`);
  }
  return hi * 2 ** 32 + lo;
};
var readString = (state, length) => {
  requireBytes(state, length);
  const string = decodeUtf8From(state.b, state.p, length);
  state.p += length;
  return string;
};
var readBytes = (state, length) => {
  requireBytes(state, length);
  const slice = state.b.subarray(state.p, state.p += length);
  return toBytes(length * MAX_RETAINED_BUFFER_RATIO <= slice.buffer.byteLength ? new Uint8Array(slice) : slice);
};
var readCid = (state, length) => {
  requireBytes(state, length);
  const buf = state.b;
  const pos = state.p;
  if (length !== 37 || buf[pos] !== 0 || buf[pos + 1] !== CID_VERSION || buf[pos + 2] !== CODEC_DCBOR && buf[pos + 2] !== CODEC_RAW || buf[pos + 3] !== HASH_SHA256 || buf[pos + 4] !== 32) {
    const cid = fromBinary(new Uint8Array(buf.subarray(pos, state.p += length)));
    return new CidLinkWrapper(cid.bytes);
  }
  const bytes = new Uint8Array(36);
  for (let i = 0; i < 36; i++) {
    bytes[i] = buf[pos + 1 + i];
  }
  state.p = pos + length;
  return new CidLinkWrapper(bytes);
};
var decodeStringKey = (state) => {
  requireBytes(state, 1);
  const prelude = readUint8(state);
  const type = prelude >> 5;
  if (type !== 3) {
    throw new TypeError(`expected map to only have string keys; got type ${type}`);
  }
  const info = prelude & 31;
  const length = info < 24 ? info : readArgument(state, info);
  state.ks = state.p;
  state.kl = length;
  return readString(state, length);
};
var decodeFirst2 = (buf) => {
  const len = buf.length;
  const state = {
    b: buf,
    v: null,
    p: 0,
    ks: 0,
    kl: 0
  };
  let stack = null;
  let value;
  jump: while (state.p < len) {
    const prelude = readUint8(state);
    const type = prelude >> 5;
    const info = prelude & 31;
    const arg = type === 7 ? 0 : info < 24 ? info : readArgument(state, info);
    switch (type) {
      case 0: {
        value = arg;
        break;
      }
      case 1: {
        value = -1 - arg;
        if (value < Number.MIN_SAFE_INTEGER) {
          throw new RangeError(`can't decode integers beyond safe integer range`);
        }
        break;
      }
      case 2: {
        value = readBytes(state, arg);
        break;
      }
      case 3: {
        value = readString(state, arg);
        break;
      }
      case 4: {
        if (arg > 0) {
          requireBytes(state, arg);
          stack = { t: 1, c: value = new Array(arg), k: null, r: arg, n: stack };
          continue jump;
        }
        value = [];
        break;
      }
      case 5: {
        value = {};
        if (arg > 0) {
          const first = decodeStringKey(state);
          stack = { t: 0, c: value, k: first, ks: state.ks, kl: state.kl, r: arg, n: stack };
          continue jump;
        }
        break;
      }
      case 6: {
        switch (arg) {
          case 42: {
            requireBytes(state, 1);
            const prelude2 = readUint8(state);
            const type2 = prelude2 >> 5;
            const info2 = prelude2 & 31;
            if (type2 !== 2) {
              throw new TypeError(`expected cid-link to be type 2 (bytes); got type ${type2}`);
            }
            const len2 = readArgument(state, info2);
            value = readCid(state, len2);
            break;
          }
          default: {
            throw new TypeError(`unsupported tag; got ${arg}`);
          }
        }
        break;
      }
      case 7: {
        switch (info) {
          case 20:
          case 21: {
            value = info === 21;
            break;
          }
          case 22: {
            value = null;
            break;
          }
          case 27: {
            value = readFloat64(state);
            break;
          }
          default: {
            throw new Error(`invalid simple value; got ${info}`);
          }
        }
        break;
      }
      default: {
        throw new TypeError(`invalid type; got ${type}`);
      }
    }
    while (stack !== null) {
      switch (stack.t) {
        case 0: {
          const obj = stack.c;
          const key = stack.k;
          if (key === "__proto__") {
            Object.defineProperty(obj, key, { enumerable: true, configurable: true, writable: true });
          }
          obj[key] = value;
          break;
        }
        case 1: {
          const arr = stack.c;
          const index = arr.length - stack.r;
          arr[index] = value;
          break;
        }
      }
      if (--stack.r) {
        if (!stack.t) {
          const prevStart = stack.ks;
          const prevLength = stack.kl;
          stack.k = decodeStringKey(state);
          const curStart = state.ks;
          const curLength = state.kl;
          let cmp = curLength - prevLength;
          if (cmp === 0) {
            const buf2 = state.b;
            for (let i = 0; i < curLength; i++) {
              cmp = buf2[curStart + i] - buf2[prevStart + i];
              if (cmp !== 0) {
                break;
              }
            }
          }
          if (cmp <= 0) {
            throw new TypeError(`map keys are not in canonical order or contain duplicates`);
          }
          stack.ks = curStart;
          stack.kl = curLength;
        }
        continue jump;
      }
      value = stack.c;
      stack = stack.n;
    }
    return [value, buf.subarray(state.p)];
  }
  throw new RangeError(`unexpected end of input`);
};
var decode2 = (buf) => {
  const [value, remainder] = decodeFirst2(buf);
  if (remainder.length !== 0) {
    throw new Error(`decoded value contains remainder`);
  }
  return value;
};

// node_modules/@atcute/varint/dist/index.js
var MSB = 128;
var REST = 127;
var MSBALL = ~REST;
var INT = 2 ** 31;
var N1 = 2 ** 7;
var N2 = 2 ** 14;
var N3 = 2 ** 21;
var N4 = 2 ** 28;
var N5 = 2 ** 35;
var N6 = 2 ** 42;
var N7 = 2 ** 49;
var N8 = 2 ** 56;
var N9 = 2 ** 63;
var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
var _min = Math.min;
var decode3 = (buf, offset = 0, length = buf.length) => {
  const end = _min(offset + length, buf.length);
  let counter = offset;
  if (counter >= end) {
    throw new RangeError("could not decode varint");
  }
  let b = buf[counter++];
  let res = b & REST;
  if (b < MSB) {
    return { value: res, nextOffset: counter };
  }
  if (counter >= end) {
    throw new RangeError("could not decode varint");
  }
  b = buf[counter++];
  res |= (b & REST) << 7;
  if (b < MSB) {
    return { value: res, nextOffset: counter };
  }
  if (counter >= end) {
    throw new RangeError("could not decode varint");
  }
  b = buf[counter++];
  res |= (b & REST) << 14;
  if (b < MSB) {
    return { value: res, nextOffset: counter };
  }
  if (counter >= end) {
    throw new RangeError("could not decode varint");
  }
  b = buf[counter++];
  res |= (b & REST) << 21;
  if (b < MSB) {
    return { value: res, nextOffset: counter };
  }
  if (counter >= end) {
    throw new RangeError("could not decode varint");
  }
  b = buf[counter++];
  res += (b & REST) * N4;
  if (b < MSB) {
    return { value: res, nextOffset: counter };
  }
  let shift = 35;
  do {
    if (counter >= end) {
      throw new RangeError("could not decode varint");
    }
    b = buf[counter++];
    res += (b & REST) * 2 ** shift;
    if (res > MAX_SAFE_INTEGER) {
      throw new RangeError("could not decode varint");
    }
    shift += 7;
  } while (b >= MSB);
  return { value: res, nextOffset: counter };
};

// node_modules/@atcute/car/dist/types.js
var isCarV1Header = (value) => {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const { version, roots } = value;
  return version === 1 && Array.isArray(roots) && roots.every((root) => root instanceof CidLinkWrapper);
};

// node_modules/@atcute/car/dist/errors.js
var CarBlockMismatchError = class extends Error {
  /** expected CID */
  cid;
  /** CID computed from the block's bytes */
  actual;
  constructor(cid, actual) {
    super(`car block does not match its cid; expected=${cid}; actual=${actual}`);
    this.cid = cid;
    this.actual = actual;
  }
};

// node_modules/@atcute/car/dist/verify.js
var verifyBlock = (cid, bytes) => {
  const expected = cid.digest.contents;
  const actual = toSha256Sync(bytes);
  for (let i = 0; i < 32; i++) {
    if (actual[i] !== expected[i]) {
      const codec = cid.codec;
      throw new CarBlockMismatchError(toString(cid), toString(fromDigest(codec, actual)));
    }
  }
};

// node_modules/@atcute/car/dist/reader.js
var fromUint8Array = (buffer, options) => {
  const verifyBlocks = options?.verifyBlocks ?? true;
  const { header, nextOffset: headerOffset } = readHeader(buffer, 0);
  return {
    header,
    roots: header.data.roots,
    [Symbol.iterator]() {
      let pos = headerOffset;
      return {
        next() {
          if (pos >= buffer.length) {
            return {
              done: true,
              value: void 0
            };
          }
          const entryStart = pos;
          const { value: entryLength, nextOffset: lengthOffset } = decode3(buffer, pos, 8);
          pos = lengthOffset;
          if (entryLength < 36) {
            throw new RangeError(`invalid car block; length=${entryLength}`);
          }
          const cidStart = pos;
          const { cid, nextOffset: cidOffset } = readCid2(buffer, pos);
          pos = cidOffset;
          const bytesStart = pos;
          const bytesSize = entryLength - 36;
          if (bytesStart + bytesSize > buffer.length) {
            throw new RangeError("unexpected end of data");
          }
          const bytesEnd = bytesStart + bytesSize;
          const bytes = buffer.subarray(bytesStart, bytesEnd);
          pos = bytesEnd;
          if (verifyBlocks) {
            verifyBlock(cid, bytes);
          }
          const cidEnd = bytesStart;
          const entryEnd = bytesEnd;
          return {
            done: false,
            value: {
              cid,
              bytes,
              entryStart,
              entryEnd,
              cidStart,
              cidEnd,
              bytesStart,
              bytesEnd
            }
          };
        },
        [Symbol.iterator]() {
          return this;
        }
      };
    }
  };
};
var readHeader = (source, offset) => {
  const headerStart = offset;
  const { value: length, nextOffset: lengthOffset } = decode3(source, offset, 8);
  if (length === 0) {
    throw new RangeError(`invalid car header; length=0`);
  }
  const dataStart = lengthOffset;
  const dataEnd = dataStart + length;
  if (dataEnd > source.length) {
    throw new RangeError("unexpected end of data");
  }
  const data = decode2(source.subarray(dataStart, dataEnd));
  if (!isCarV1Header(data)) {
    throw new TypeError(`expected a car v1 archive`);
  }
  const headerEnd = dataEnd;
  return {
    header: { data, headerStart, headerEnd, dataStart, dataEnd },
    nextOffset: dataEnd
  };
};
var readCid2 = (source, offset) => {
  const cidEnd = offset + 36;
  if (cidEnd > source.length) {
    throw new RangeError("unexpected end of data");
  }
  const bytes = source.subarray(offset, cidEnd);
  const version = bytes[0];
  const codec = bytes[1];
  const digestType = bytes[2];
  const digestSize = bytes[3];
  if (version !== CID_VERSION) {
    throw new RangeError(`incorrect cid version (got v${version})`);
  }
  if (codec !== CODEC_DCBOR && codec !== CODEC_RAW) {
    throw new RangeError(`incorrect cid codec (got 0x${codec.toString(16)})`);
  }
  if (digestType !== HASH_SHA256) {
    throw new RangeError(`incorrect cid digest type (got 0x${digestType.toString(16)})`);
  }
  if (digestSize !== 32) {
    throw new RangeError(`incorrect cid digest size (got ${digestSize})`);
  }
  return {
    cid: {
      version,
      codec,
      digest: {
        codec: digestType,
        contents: bytes.subarray(4, 36)
      },
      bytes
    },
    nextOffset: cidEnd
  };
};

// node_modules/@dasl/tile-loader/dist/lib/fetching.js
function careful(given, anonymous = true) {
  if (given)
    return (input, init) => given(input, { ...init, redirect: "error" });
  if (!anonymous)
    return (input, init) => globalThis.fetch(input, { ...init, redirect: "error" });
  return (input, init) => globalThis.fetch(input, { ...init, redirect: "error", credentials: "omit", referrerPolicy: "no-referrer" });
}
function refusal(res, what) {
  const { status } = res;
  if (status === 429) {
    const after = Number(res.headers?.get("retry-after"));
    const reset = Number(res.headers?.get("ratelimit-reset"));
    let retryAfter;
    if (Number.isFinite(after) && after > 0)
      retryAfter = Math.ceil(after);
    else if (Number.isFinite(reset) && reset > 0)
      retryAfter = Math.max(1, Math.ceil(reset > 1e9 ? reset - Date.now() / 1e3 : reset));
    return new TileLoadError("rate-limited", `${what}: the server is limiting requests (429)`, { status, retryAfter });
  }
  if (status >= 500)
    return new TileLoadError("upstream", `${what}: the server failed (${status})`, { status });
  if (status >= 300 && status < 400)
    return new TileLoadError("network", `${what}: the answer is a redirect (${status}), and none is followed`, { status });
  return new TileLoadError("not-found", `${what}: not found${status ? ` (${status})` : ""}`, { status });
}
async function read(res, maxBytes, what) {
  const tooLarge = () => new TileLoadError("too-large", `${what}: more than the ${maxBytes} bytes allowed`, { limit: maxBytes });
  const announced = Number(res.headers?.get("content-length"));
  if (Number.isFinite(announced) && announced > maxBytes + 1024 + maxBytes / 64) {
    res.body?.cancel().catch(() => {
    });
    throw tooLarge();
  }
  const reader = res.body?.getReader?.();
  if (!reader) {
    const all2 = new Uint8Array(await res.arrayBuffer());
    if (all2.byteLength > maxBytes)
      throw tooLarge();
    return all2;
  }
  const chunks = [];
  let length = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done)
      break;
    length += value.byteLength;
    if (length > maxBytes) {
      reader.cancel().catch(() => {
      });
      throw tooLarge();
    }
    chunks.push(value);
  }
  const [only] = chunks;
  if (chunks.length === 1 && only.byteOffset === 0 && only.byteLength === only.buffer.byteLength)
    return only;
  const all = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}
async function get(fetch2, url, { maxBytes, ms, what, headers }) {
  const stop = new AbortController();
  let late;
  const timeout = new Promise((_, reject) => {
    late = setTimeout(() => {
      reject(new TileLoadError("timeout", `${what}: no answer within ${ms} ms`));
      stop.abort();
    }, Math.min(ms, 2 ** 31 - 1));
  });
  const answer = (async () => {
    const res = await fetch2(url, { signal: stop.signal, ...headers ? { headers } : {} });
    if (!res.ok) {
      res.body?.cancel().catch(() => {
      });
      throw refusal(res, what);
    }
    return read(res, maxBytes, what);
  })();
  answer.catch(() => {
  });
  try {
    return await Promise.race([answer, timeout]);
  } catch (err) {
    if (err instanceof TileLoadError)
      throw err;
    throw new TileLoadError("network", `${what}: the request failed (${err?.message ?? err})`);
  } finally {
    clearTimeout(late);
  }
}

// node_modules/@dasl/tile-loader/dist/lib/limits.js
var DEFAULT_LIMITS = {
  didDocumentBytes: 64 * 1024,
  recordBytes: 1024 * 1024,
  resourceBytes: 10 * 1024 * 1024,
  resources: 256,
  tileBytes: 25 * 1024 * 1024,
  cardBytes: 2 * 1024 * 1024,
  archiveBytes: 32 * 1024 * 1024,
  concurrency: 6,
  requestMs: 2e4,
  prepareMs: 6e4,
  retries: 1,
  retryMs: 300
};
function limitsOf(given = {}) {
  const limits = { ...DEFAULT_LIMITS };
  for (const key of Object.keys(limits)) {
    const value = given[key];
    if (typeof value === "number" && value >= 0 && (key !== "retries" || Number.isFinite(value)))
      limits[key] = value;
  }
  return limits;
}

// node_modules/@dasl/tile-loader/dist/content-scheme.js
var ContentSchemeTileLoader = class {
  #schemes;
  #fetch;
  #limits;
  constructor(schemes = ["http", "file"], options = {}) {
    this.#schemes = new Set(schemes);
    this.#fetch = careful(options.fetch, false);
    this.#limits = limitsOf(options.limits);
  }
  /**
   * The tile in the file at `url`: false for a URL that is not ours or a file
   * that is not there (another loader may know it), and for a file that is
   * not a tile. The file is fetched within a size (`archiveBytes`) and a
   * time (`prepareMs`), and no redirect is followed. What goes wrong beyond
   * its not being there is a rejection with a TileLoadError that says what:
   * `too-large`, `timeout`, `rate-limited`, `upstream`, `network`.
   * `options` say which tile is expected, for the loaders that can tell.
   */
  async load(url, mothership, options) {
    let u;
    try {
      u = new URL(url);
    } catch {
      return false;
    }
    if (u.protocol === "https:" || u.protocol === "http:") {
      if (!this.#schemes.has("http"))
        return false;
      let data;
      try {
        data = await get(this.#fetch, url, { maxBytes: this.#limits.archiveBytes, ms: this.#limits.prepareMs, what: url });
      } catch (err) {
        if (err instanceof TileLoadError && err.code === "not-found")
          return false;
        throw err;
      }
      const whole = data.byteOffset === 0 && data.byteLength === data.buffer.byteLength ? data.buffer : data.slice().buffer;
      return await this.processContent(whole, u.protocol, url, mothership, options);
    }
    if (u.protocol === "file:") {
      if (!this.#schemes.has("file"))
        return false;
    }
    return void 0;
  }
};

// node_modules/@dasl/tile-loader/dist/lib/masl.js
var NOT_FOUND = { ok: false, status: 404, statusText: "Not found" };
var maslHeaders = [
  "content-disposition",
  "content-encoding",
  "content-language",
  "content-security-policy",
  "content-type",
  "link",
  "permissions-policy",
  "referrer-policy",
  "service-worker-allowed",
  "sourcemap",
  "speculation-rules",
  "supports-loading-mode",
  "x-content-type-options"
];
function maslResponse(masl, body) {
  if (!body)
    return NOT_FOUND;
  const headers = {};
  maslHeaders.forEach((k) => {
    if (typeof masl[k] !== "undefined")
      headers[k] = masl[k];
  });
  if (typeof body === "string")
    body = new TextEncoder().encode(body);
  return { ok: true, status: 200, statusText: "Ok", headers, body };
}

// node_modules/@dasl/tile-loader/dist/lib/drisl.js
var utf8 = new TextEncoder();

// node_modules/@dasl/tile-loader/dist/lib/cid.js
var SHA256 = 18;
var DRISL = 113;
function parseCid(cid) {
  if (typeof cid !== "string")
    return void 0;
  try {
    return fromString(cid);
  } catch {
    return void 0;
  }
}
async function sha256(bytes) {
  const subtle2 = globalThis.crypto?.subtle;
  if (!subtle2)
    throw new TileLoadError("integrity", "A tile's content cannot be checked in this page: it has no WebCrypto, which takes a secure context");
  return new Uint8Array(await subtle2.digest("SHA-256", bytes));
}
function cidString(codec, digest) {
  const bytes = new Uint8Array(4 + digest.length);
  bytes.set([1, codec, SHA256, digest.length]);
  bytes.set(digest, 4);
  return toString({ version: 1, codec, digest: { codec: SHA256, contents: bytes.subarray(4) }, bytes });
}
async function cidOf(codec, bytes) {
  return cidString(codec, await sha256(bytes));
}
async function checkBytes(cid, bytes) {
  const want = parseCid(cid);
  if (!want)
    return { ok: false };
  const digest = await sha256(bytes);
  const named = want.digest.contents;
  let same = digest.length === named.length;
  for (let i = 0; same && i < digest.length; i++)
    same = digest[i] === named[i];
  return { ok: same, actual: same ? cid : cidString(want.codec, digest) };
}

// node_modules/@dasl/tile-loader/dist/car.js
var BREATH_MS = 8;
var CARTileLoader = class extends ContentSchemeTileLoader {
  constructor(schemes, options) {
    super(schemes, options);
  }
  // NOTE: ignoring scheme for now, this is pure HTTP
  /**
   * The tile in a .tile file's bytes, or false for what is not one.
   *
   * Every block is checked against the CID it is listed under, here and with
   * the browser's own SHA-256, a block at a time with the page given a turn
   * in between: a file that is not what its CIDs say is refused (a
   * TileLoadError, `integrity`), whatever version of the CAR library is
   * installed and whether or not that one checks.
   *
   * The blocks are named by the header, which is the manifest, and nothing in
   * the file names the header. So the tile's `cid` is the header's: the CID
   * of its bytes as they are in the file. With `options.cid`, a file whose
   * header is another is refused (`record-changed`, with the `actual` CID):
   * the same blocks under another name or other paths are another tile. A
   * file that has the header and lacks a block the header lists is refused
   * as well (`record-invalid`, with the `path`); when no tile is expected
   * such a file loads, and the path is not found. A .tile has no manifest
   * CID apart from that, so `options.manifestCid` alone is never met.
   */
  async processContent(carData, scheme, url, mothership, options = {}) {
    const bytes = new Uint8Array(carData);
    let car;
    try {
      car = fromUint8Array(bytes, { verifyBlocks: false });
    } catch (e) {
      return false;
    }
    const { data, dataStart, dataEnd } = car.header;
    const manifest = data;
    if (!manifest.resources || typeof manifest.resources !== "object")
      return false;
    const header = bytes.slice(dataStart, dataEnd);
    const cid = await cidOf(DRISL, header);
    const expected = options.cid !== void 0 || options.manifestCid !== void 0;
    if (expected && options.cid !== cid) {
      throw new TileLoadError("record-changed", `The tile at ${url} is not the one expected: the file has changed.`, { expected: options.cid ?? options.manifestCid, actual: cid });
    }
    delete manifest.version;
    delete manifest.roots;
    try {
      Object.keys(manifest.resources).forEach((k) => {
        manifest.resources[k].src = toCidLink(manifest.resources[k].src).toJSON();
      });
    } catch (e) {
      return false;
    }
    const offsets = {};
    let since = performance.now();
    try {
      for (const entry of car) {
        const { bytesStart, bytesEnd } = entry;
        const name = toString(entry.cid);
        const { ok, actual } = await checkBytes(name, entry.bytes);
        if (!ok)
          throw new TileLoadError("integrity", `A block of ${url} is not what its CID names`, { expected: name, actual });
        offsets[name] = [bytesStart, bytesEnd];
        if (performance.now() - since > BREATH_MS) {
          await new Promise((resolve) => setTimeout(resolve));
          since = performance.now();
        }
      }
    } catch (err) {
      if (err instanceof TileLoadError)
        throw err;
      throw new TileLoadError("record-invalid", `${url} is not a whole .tile file: ${err.message}`);
    }
    if (expected) {
      const missing = Object.keys(manifest.resources).find((path) => !offsets[manifest.resources[path].src.$link]);
      if (missing !== void 0)
        throw new TileLoadError("record-invalid", `${url} is not a whole .tile file: it has no block for ${JSON.stringify(missing.slice(0, 80))}`, { path: missing });
    }
    const loader = new CARPathLoader(manifest, carData, offsets);
    return new Tile(mothership, url, manifest, loader, { cid, manifestBytes: { cid, bytes: header }, pinned: expected });
  }
};
var CARPathLoader = class {
  #manifest;
  #carData;
  #offsets;
  constructor(manifest, carData, offsets) {
    this.#manifest = manifest;
    this.#carData = carData;
    this.#offsets = offsets;
  }
  async resolvePath(path) {
    const entry = this.#manifest?.resources?.[path];
    if (!entry?.src)
      return NOT_FOUND;
    const src = entry.src;
    const cid = "$link" in src ? src.$link : src.ref.$link;
    const offsets = this.#offsets[cid];
    if (!offsets)
      return NOT_FOUND;
    const [start, end] = offsets;
    return maslResponse(entry, this.#carData.slice(start, end));
  }
};

// node_modules/@dasl/tile-loader/dist/lib/defaults.js
function withDefaults(defaults, given = {}) {
  const all = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const value = given[key];
    if (value !== void 0)
      all[key] = value;
  }
  return all;
}

// node_modules/@dasl/tile-loader/dist/lib/pointer.js
var now = () => performance.now();
var watches = /* @__PURE__ */ new WeakMap();
var isFrame = (el2) => el2?.localName === "iframe" || el2?.localName === "frame";
var targetOf = (e) => e.composedPath?.()[0] ?? e.target;
function watchPointer(doc) {
  const known = watches.get(doc);
  if (known)
    return known;
  const win = doc.defaultView;
  const state = { kind: "unknown", type: "", x: 0, y: 0, at: 0, moved: false };
  let frame;
  const listeners = /* @__PURE__ */ new Set();
  let queued = false;
  const tell = () => {
    if (queued)
      return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      for (const ref of [...listeners]) {
        const fn = ref.deref();
        if (fn)
          fn();
        else
          listeners.delete(ref);
      }
    });
  };
  const on = (ev) => {
    if (!ev.isTrusted)
      return;
    const e = ev;
    const type = e.pointerType || "mouse";
    const target = targetOf(e);
    if (e.type === "pointerover" && type !== "touch" && state.kind === "frame" && !isFrame(target))
      return;
    const here = e.clientX === state.x && e.clientY === state.y;
    const again = here && state.kind === "frame" && frame?.deref() === target;
    if (!isFrame(target) || type === "touch")
      state.moved = true;
    else if (!again)
      state.moved = state.kind === "away" || (state.kind === "host" || state.kind === "frame") && !here;
    state.type = type;
    state.at = now();
    state.x = e.clientX;
    state.y = e.clientY;
    if (type === "touch") {
      state.kind = e.type === "pointerup" || e.type === "pointercancel" ? "none" : "host";
      frame = void 0;
    } else if (isFrame(target)) {
      state.kind = "frame";
      frame = new WeakRef(target);
    } else {
      state.kind = "host";
      frame = void 0;
    }
    tell();
  };
  for (const type of ["pointerover", "pointermove", "pointerdown", "pointerup", "pointercancel"]) {
    doc.addEventListener(type, on, { capture: true, passive: true });
  }
  doc.documentElement.addEventListener("pointerleave", (ev) => {
    const e = ev;
    if (!e.isTrusted || e.pointerType === "touch")
      return;
    if (e.clientX > 1 && e.clientY > 1 && e.clientX < win.innerWidth - 1 && e.clientY < win.innerHeight - 1)
      return;
    state.kind = "away";
    state.moved = true;
    frame = void 0;
    state.at = now();
    tell();
  });
  const watch = {
    state,
    get frame() {
      return frame?.deref();
    },
    get hovers() {
      if (state.type)
        return state.type !== "touch";
      return win.matchMedia?.("(hover: hover)").matches ?? true;
    },
    get fingers() {
      return (win.navigator?.maxTouchPoints ?? 0) > 0;
    },
    inside(el2) {
      return state.kind === "frame" && frame?.deref() === el2 || state.type !== "touch" && el2.matches(":hover");
    },
    onChange(fn) {
      const ref = new WeakRef(fn);
      listeners.add(ref);
      return () => {
        listeners.delete(ref);
      };
    }
  };
  watches.set(doc, watch);
  return watch;
}
var SHIELD_CLASS = "tile-shield";
var SHIELD_TINT = "rgba(127,127,127,0.03)";
var SWALLOWED = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu"];
function layerOf(el2, doc) {
  for (let node = el2 ?? null; node; node = node.parentNode ?? node.host ?? null) {
    if (node.nodeType !== 1)
      continue;
    const e = node;
    if (e === doc.fullscreenElement || e.localName === "dialog" && e.open)
      return e;
    try {
      if (e.hasAttribute("popover") && e.matches(":popover-open"))
        return e;
    } catch {
    }
  }
  return doc.body;
}
function shield(doc, rect, options) {
  const win = doc.defaultView;
  const { ms, dwellMs, sticky = false, maxMs = ms } = options;
  const el2 = doc.createElement("div");
  el2.className = SHIELD_CLASS;
  el2.setAttribute("aria-hidden", "true");
  el2.style.cssText = `position:fixed;z-index:2147483647;margin:0;padding:0;border:0;background:${SHIELD_TINT};`;
  const born = now();
  let armed = born;
  let absorbed = 0;
  let over = false;
  let overSince = 0;
  let gone = false;
  const place = () => {
    const r = rect();
    if (!r || r.width <= 0 || r.height <= 0) {
      el2.style.display = "none";
      return;
    }
    el2.style.display = "block";
    el2.style.left = `${r.left}px`;
    el2.style.top = `${r.top}px`;
    el2.style.width = `${r.width}px`;
    el2.style.height = `${r.height}px`;
  };
  const swallow = (ev) => {
    const e = ev;
    e.stopPropagation();
    if (e.type !== "pointerdown" || e.pointerType !== "touch")
      e.preventDefault();
    if (e.type === "pointerdown" || e.type === "click") {
      armed = now();
      overSince = armed;
      if (e.type === "pointerdown") {
        absorbed++;
        options.onAbsorb?.();
      }
    }
  };
  for (const type of SWALLOWED)
    el2.addEventListener(type, swallow);
  el2.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") {
      over = true;
      overSince = now();
    }
  });
  el2.addEventListener("pointerleave", () => {
    over = false;
  });
  const observer = options.follow && typeof ResizeObserver === "function" ? new ResizeObserver(place) : void 0;
  const remove = () => {
    if (gone)
      return;
    gone = true;
    el2.remove();
    observer?.disconnect();
    win.removeEventListener("scroll", place, true);
    win.removeEventListener("resize", place);
  };
  const tick = () => {
    if (gone)
      return;
    const t = now();
    const waited = sticky && !absorbed ? t - born >= maxMs : t - armed >= ms;
    if (waited && (!over || t - overSince >= dwellMs))
      return remove();
    place();
    win.setTimeout(tick, 50);
  };
  win.addEventListener("scroll", place, true);
  win.addEventListener("resize", place);
  if (options.follow)
    observer?.observe(options.follow);
  place();
  layerOf(options.follow, doc).append(el2);
  win.setTimeout(tick, 50);
  return { get gone() {
    return gone;
  }, remove };
}

// node_modules/@dasl/tile-loader/dist/size.js
var SIZE_PROTOCOL = "size";
var DEFAULT_SIZE = { width: 300, height: 300 };
var SETTLE_MS = 100;
var HOST_APPLIES_MS = 250;
var SIZE_GATE = Object.freeze({
  margin: 24,
  intervalMs: 250,
  burst: 8,
  refillMs: 3e3,
  shieldMs: 700,
  dwellMs: 900,
  stickyMs: 4e3,
  retryMs: 1e3,
  decideMs: 150
});
var positive = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : void 0;
var now2 = () => performance.now();
function tileSize(tile, frame, options = {}) {
  const hostApplies = typeof options.apply === "function" ? options.apply : void 0;
  const apply = options.apply !== false && !hostApplies;
  const tileWidth = options.width === "tile";
  const sizing = tile.manifest?.sizing;
  let limits = options.limits ?? {};
  const wish = {};
  let granted = {};
  let current = { ...DEFAULT_SIZE };
  let told = "";
  let reported = "";
  let timer;
  let lastApplied = 0;
  let stopped = false;
  const waiting = [];
  const moved = [];
  const box = () => {
    const r = frame.getBoundingClientRect?.();
    return r && r.width > 0 && r.height > 0 ? { width: Math.round(r.width), height: Math.round(r.height) } : void 0;
  };
  const settle2 = (want = wish) => resolveSize({
    want: tileWidth ? want : { height: want.height },
    sizing: tileWidth ? sizing : { ...sizing, width: void 0, minWidth: void 0, maxWidth: void 0 },
    limits,
    fallback: box() ?? current
  });
  const same = (a, b) => Math.round(a.height) === Math.round(b.height) && (!tileWidth || Math.round(a.width) === Math.round(b.width));
  const grant = (id) => {
    if (stopped)
      return;
    const size = box() ?? current;
    current = size;
    const dims = `${size.width}x${size.height}`;
    const changed = dims !== reported;
    reported = dims;
    const key = `${size.width}x${size.height}/${JSON.stringify(effectiveLimits(limits))}`;
    if (changed)
      options.onSize?.(size);
    if (!id && key === told)
      return;
    told = key;
    try {
      tile.sendProtocol(SIZE_PROTOCOL, "grant", { ...id ? { id } : {}, ...size, limits: effectiveLimits(limits) });
    } catch {
    }
  };
  const answer = (ids) => {
    if (ids.length)
      ids.forEach((id) => grant(id));
    else
      grant();
  };
  const take = (ids) => ids.filter((id) => {
    const i = moved.indexOf(id);
    if (i >= 0)
      moved.splice(i, 1);
    return i >= 0;
  });
  const put = (size) => {
    current = size;
    if (hostApplies) {
      try {
        hostApplies(size);
      } catch (err) {
        console.error("Could not apply a tile's size:", err);
      }
      return;
    }
    if (!apply)
      return;
    frame.style.height = `${size.height}px`;
    if (tileWidth)
      frame.style.width = `${size.width}px`;
  };
  const made = (ids) => {
    if (apply)
      return answer(ids);
    moved.push(...ids);
    setTimeout(() => answer(take(ids)), HOST_APPLIES_MS);
  };
  const doc = frame.ownerDocument;
  const win = doc?.defaultView;
  const gate = options.apply !== false && win ? withDefaults(SIZE_GATE, options.gate) : void 0;
  const pointer = gate ? watchPointer(doc) : void 0;
  let pending;
  const asked = [];
  let deciding = false;
  let queued = false;
  let considering;
  let retry;
  let retryAt = 0;
  let tokens = gate?.burst ?? 0;
  let refilled = now2();
  let lastMove = -Infinity;
  const shields = /* @__PURE__ */ new Set();
  const rect = () => frame.getBoundingClientRect();
  const inZone = (edge, g) => {
    const p = pointer.state;
    const c = options.column?.getBoundingClientRect?.();
    const [left, right] = c ? [c.left, c.right] : [-Infinity, Infinity];
    const other = pointer.frame;
    if (p.kind === "frame" && other && other !== frame) {
      const r = other.getBoundingClientRect();
      return r.bottom >= edge - g.margin && r.right >= left && r.left <= right;
    }
    return p.y >= edge - g.margin && p.x >= left && p.x <= right;
  };
  const cover = (g, area, sticky = false) => {
    const s = shield(doc, area, { ms: g.shieldMs, dwellMs: g.dwellMs, maxMs: g.stickyMs, sticky, follow: frame });
    shields.add(s);
    for (const old of shields)
      if (old.gone)
        shields.delete(old);
  };
  const later = (ms) => {
    if (stopped)
      return;
    const at = now2() + ms;
    if (retry && retryAt <= at)
      return;
    if (retry)
      clearTimeout(retry);
    retryAt = at;
    retry = setTimeout(() => {
      retry = void 0;
      consider();
    }, ms);
  };
  const decided = () => {
    if (!deciding)
      return;
    deciding = false;
    if (queued) {
      queued = false;
      move();
    }
  };
  const hold = () => {
    answer(asked.splice(0));
    decided();
  };
  function attempt() {
    const g = gate;
    if (stopped || !pending || !g)
      return;
    const from = box() ?? current;
    const to = pending.size;
    const t = now2();
    if (same(from, to)) {
      granted = pending.want;
      pending = void 0;
      current = from;
      made(asked.splice(0));
      return decided();
    }
    const earned = Math.floor((t - refilled) / g.refillMs);
    if (earned > 0) {
      tokens = Math.min(g.burst, tokens + earned);
      refilled += earned * g.refillMs;
    }
    if (t - lastMove < g.intervalMs)
      return later(g.intervalMs - (t - lastMove));
    if (tokens < 1) {
      hold();
      return later(g.refillMs - (t - refilled) + 5);
    }
    const gains = to.height > from.height || tileWidth && to.width > from.width;
    const loses = to.height < from.height || tileWidth && to.width < from.width;
    const low = tileWidth && to.width !== from.width ? 0 : Math.min(from.height, to.height);
    const p = pointer.state;
    let guard;
    let sticky = false;
    if (!pointer.hovers || p.kind === "none") {
      guard = "below";
      sticky = true;
    } else if (p.kind === "unknown")
      guard = "below";
    else if (p.kind !== "away" && (pointer.inside(frame) ? loses : inZone(rect().top + low, g))) {
      hold();
      if (frame.isConnected)
        later(g.retryMs);
      return;
    } else if (pointer.fingers)
      guard = "below";
    else if (gains)
      guard = "strip";
    tokens--;
    lastMove = t;
    granted = pending.want;
    pending = void 0;
    put(to);
    if (guard === "strip") {
      cover(g, () => {
        const b = rect();
        return { left: b.left, top: b.top + low, width: b.width, height: b.height - low };
      });
    } else if (guard === "below") {
      cover(g, () => {
        const y = Math.max(0, rect().top + low);
        return { left: 0, top: y, width: win.innerWidth, height: win.innerHeight - y };
      });
      if (sticky && loses) {
        cover(g, () => {
          const b = rect();
          return low ? { left: b.left, top: b.top + to.height, width: b.width, height: from.height - to.height } : { left: 0, top: b.top, width: win.innerWidth, height: Math.max(from.height, to.height) };
        }, true);
      }
    }
    made(asked.splice(0));
    decided();
  }
  const consider = () => {
    if (considering || stopped || !pending || !gate || !win)
      return;
    const mine = considering = {};
    const run = () => {
      if (considering !== mine)
        return;
      considering = void 0;
      attempt();
    };
    if (typeof win.requestAnimationFrame === "function")
      win.requestAnimationFrame(() => win.requestAnimationFrame(run));
    setTimeout(run, gate.decideMs);
  };
  const onPointer = () => {
    if (pending)
      consider();
  };
  const offPointer = pointer?.onChange(onPointer);
  const enforce = () => {
    if (!gate || stopped)
      return;
    const size = settle2(granted);
    if (pending)
      pending.size = settle2(pending.want);
    if (same(size, box() ?? current))
      return;
    put(size);
    made([]);
  };
  const move = () => {
    const go = () => {
      timer = void 0;
      lastApplied = Date.now();
      const ids = waiting.splice(0);
      if (!gate) {
        put(settle2());
        return made(ids);
      }
      pending = { size: settle2(), want: { ...wish } };
      asked.push(...ids);
      deciding = true;
      considering = void 0;
      if (retry)
        clearTimeout(retry);
      retry = void 0;
      consider();
    };
    if (timer || stopped)
      return;
    if (deciding) {
      queued = true;
      return;
    }
    const since = Date.now() - lastApplied;
    if (since >= SETTLE_MS)
      go();
    else
      timer = setTimeout(go, SETTLE_MS - since);
  };
  const onProtocol = (ev) => {
    const { protocol, kind, payload } = ev;
    if (protocol !== SIZE_PROTOCOL)
      return;
    if (kind === "ready") {
      told = "";
      return grant();
    }
    if (kind !== "request")
      return;
    const p = payload && typeof payload === "object" ? payload : {};
    const want = {};
    if (positive(p.width))
      want.width = p.width;
    if (positive(p.height))
      want.height = p.height;
    Object.assign(wish, want);
    if (typeof p.id === "string" && p.id)
      waiting.push(p.id);
    options.onRequest?.(want, settle2());
    move();
  };
  tile.addEventListener("protocol", onProtocol);
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => answer(moved.splice(0))) : void 0;
  observer?.observe(frame);
  put(settle2());
  reported = `${current.width}x${current.height}`;
  lastApplied = 0;
  return {
    get size() {
      return box() ?? current;
    },
    get limits() {
      return effectiveLimits(limits);
    },
    setLimits(next) {
      limits = next ?? {};
      enforce();
      move();
    },
    request(want) {
      Object.assign(wish, want);
      Object.assign(granted, want);
      if (pending)
        Object.assign(pending.want, want);
      const resolved = settle2();
      enforce();
      move();
      return resolved;
    },
    stop() {
      stopped = true;
      tile.removeEventListener("protocol", onProtocol);
      observer?.disconnect();
      offPointer?.();
      if (timer)
        clearTimeout(timer);
      if (retry)
        clearTimeout(retry);
      shields.forEach((s) => s.remove());
    }
  };
}

// node_modules/@dasl/tile-loader/dist/data.js
var DATA_PROTOCOL = "data";
function tileData(tile) {
  const on = (kind, handler) => {
    const listener = (ev) => {
      const { protocol, kind: got, payload } = ev;
      if (protocol === DATA_PROTOCOL && got === kind)
        handler(payload);
    };
    tile.addEventListener("protocol", listener);
    return () => tile.removeEventListener("protocol", listener);
  };
  return {
    send: (payload) => tile.sendProtocol(DATA_PROTOCOL, "payload", payload),
    onData: (handler) => on("payload", handler),
    onReady: (handler) => on("ready", () => handler())
  };
}

// host/host.js
var params = new URLSearchParams(location.search);
var tl = new TileMothership({ loadDomain: params.get("load") || "http://load.localhost:4321" });
tl.init();
tl.addLoader(new CARTileLoader());
var feed = params.get("feed") || "mock";
function mockWeather(place) {
  const hour = 36e5, now3 = Date.now(), start = Math.ceil(now3 / hour) * hour;
  const base = Math.round(22 - Math.abs(place.latitude - 30) * 0.45);
  const codes = [3, 3, 61, 61, 80, 2, 1, 0];
  return {
    current: { temperature: base, feelsLike: base - 3, code: 3, wind: 21, humidity: 81 },
    hourly: codes.map((code, i) => ({ time: new Date(start + i * hour).toISOString(), temperature: base - Math.round(i / 2), code })),
    daily: [[61, 80], [3, 25], [2, 10], [71, 60], [0, 0]].map(([code, wet], i) => ({ date: new Date(now3 + i * 24 * hour).toISOString().slice(0, 10), min: base - 4 + i % 2, max: base + 1 + i % 3, code, precipitation: wet / 12, precipitationProbability: i % 2 ? null : wet }))
  };
}
window.hostAnswer = (name, msg, data) => {
  if (!msg || msg.kind !== "request" || feed === "off") return;
  if (feed === "deny") return data.send({ v: 0, kind: "response", id: msg.id, ok: false, error: "denied" });
  if (msg.resource !== "weather.forecast" || !msg.params || !msg.params.place) return data.send({ v: 0, kind: "response", id: msg.id, ok: false, error: "unsupported" });
  if (feed === "live") {
    fetch((params.get("weather") || "http://127.0.0.1:8300") + "/forecast?name=" + encodeURIComponent(String(msg.params.place.name))).then((r) => r.json()).then((a) => data.send(a && a.ok ? { v: 0, kind: "response", id: msg.id, ok: true, data: a.data, source: a.source, fetchedAt: a.fetchedAt } : { v: 0, kind: "response", id: msg.id, ok: false, error: a && a.error || "unavailable" })).catch(() => data.send({ v: 0, kind: "response", id: msg.id, ok: false, error: "unavailable" }));
    return;
  }
  data.send({ v: 0, kind: "response", id: msg.id, ok: true, data: mockWeather(msg.params.place), source: "the test host (made-up numbers)", fetchedAt: (/* @__PURE__ */ new Date()).toISOString() });
};
var log = (...a) => {
  const p = document.createElement("p");
  p.textContent = a.join(" ");
  document.getElementById("log").append(p);
};
window.hostState = { tiles: {}, data: [] };
for (const name of (params.get("tiles") || "daily-nonogram,sun-and-moon").split(",")) {
  const slot = document.createElement("section");
  slot.className = "slot";
  document.getElementById("tiles").append(slot);
  try {
    const tile = await tl.loadTile(new URL("/out/" + name + ".tile", location.href).href);
    const frame = tile.renderContent();
    slot.append(frame);
    tileSize(tile, frame, { limits: { maxHeight: 1e3 } });
    const data = tileData(tile);
    data.onReady(() => {
      log(name, "asked for data");
      window.hostState.data.push({ name, ready: true });
      if (window.hostFeed) data.send(window.hostFeed(name));
    });
    data.onData((payload) => {
      log(name, "sent", JSON.stringify(payload));
      window.hostState.data.push({ name, payload });
      if (window.hostAnswer) window.hostAnswer(name, payload, data);
    });
    window.hostState.tiles[name] = { manifest: tile.manifest, frame, data };
    log(name, "loaded:", tile.manifest.name);
  } catch (err) {
    log(name, "FAILED", err && err.message);
    window.hostState.tiles[name] = { error: String(err) };
  }
}
window.hostState.done = true;
