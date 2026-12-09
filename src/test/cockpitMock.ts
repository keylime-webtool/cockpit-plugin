type Listener = (...args: unknown[]) => void;

let mockResponse = '{}';
let routeResponses: Record<string, string> = {};
let failingPaths: Set<string> = new Set();
const eventListeners: Record<string, Listener[]> = {};
const storage = new Map<string, string>();

let lastGetPath = '';
let lastPostPath = '';
let lastPostBody: string | undefined;
let lastRequestOptions: Record<string, unknown> = {};
let createdChannels: Array<ReturnType<typeof createMockChannel>> = [];

function createMockChannel(options?: Record<string, unknown>) {
  const channelListeners: Record<string, Listener[]> = {};
  return {
    __options: options,
    __emit(event: string, ...args: unknown[]) {
      (channelListeners[event] ?? []).forEach(fn => fn(...args));
    },
    send: () => {},
    close: () => {},
    addEventListener: (event: string, fn: Listener) => {
      if (!channelListeners[event]) channelListeners[event] = [];
      channelListeners[event].push(fn);
    },
    removeEventListener: (event: string, fn: Listener) => {
      const list = channelListeners[event];
      if (list) channelListeners[event] = list.filter(f => f !== fn);
    },
  };
}

function resolveResponse(path: string): string {
  if (path in routeResponses) return routeResponses[path];
  const withoutQuery = path.split('?')[0];
  return routeResponses[withoutQuery] ?? mockResponse;
}

function respond(path: string): Promise<string> {
  const withoutQuery = path.split('?')[0];
  if (failingPaths.has(withoutQuery) || failingPaths.has(path)) {
    return Promise.reject(new Error(`mock request failure: ${path}`));
  }
  return Promise.resolve(resolveResponse(path));
}

const cockpit = {
  __setMockResponse(json: string) {
    mockResponse = json;
  },

  __setMockRoute(path: string, json: string) {
    routeResponses[path] = json;
  },

  /** Makes any request to this path reject (query strings ignored). */
  __setMockFailure(path: string) {
    failingPaths.add(path);
  },

  __resetMock() {
    mockResponse = '{}';
    routeResponses = {};
    failingPaths = new Set();
    Object.keys(eventListeners).forEach(k => delete eventListeners[k]);
    storage.clear();
    lastGetPath = '';
    lastPostPath = '';
    lastPostBody = undefined;
    lastRequestOptions = {};
    createdChannels = [];
  },

  __getLastGetPath: () => lastGetPath,
  __getLastPostPath: () => lastPostPath,
  __getLastPostBody: () => lastPostBody,
  __getLastRequestOptions: () => lastRequestOptions,
  __getChannels: () => createdChannels,

  __emitEvent(event: string, ...args: unknown[]) {
    (eventListeners[event] ?? []).forEach(fn => fn(...args));
  },

  http: () => ({
    get: (path: string) => {
      lastGetPath = path;
      return respond(path);
    },
    post: (path: string, body?: string) => {
      lastPostPath = path;
      lastPostBody = body;
      return respond(path);
    },
    request: (options: Record<string, unknown>) => {
      lastRequestOptions = options;
      return respond(String(options.path ?? ''));
    },
    close: () => {},
  }),

  location: {
    go: () => {},
    replace: () => {},
    path: [] as string[],
    options: {} as Record<string, string | string[]>,
    href: '',
  },

  user: () =>
    Promise.resolve({
      name: 'test',
      full_name: 'Test User',
      id: 1000,
      gid: 1000,
      groups: [] as string[],
      home: '/home/test',
      shell: '/bin/bash',
    }),

  transport: {
    wait: () => Promise.resolve(undefined),
    close: () => {},
    options: {},
  },

  channel: (options?: Record<string, unknown>) => {
    const channel = createMockChannel(options);
    createdChannels.push(channel);
    return channel;
  },

  spawn: () => ({
    then: () => Promise.resolve(''),
    stream: () => ({ then: () => Promise.resolve('') }),
    close: () => {},
  }),

  addEventListener: (event: string, fn: Listener) => {
    if (!eventListeners[event]) eventListeners[event] = [];
    eventListeners[event].push(fn);
  },

  removeEventListener: (event: string, fn: Listener) => {
    const list = eventListeners[event];
    if (list) eventListeners[event] = list.filter(f => f !== fn);
  },

  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
    clear: () => storage.clear(),
  },
};

export default cockpit;
