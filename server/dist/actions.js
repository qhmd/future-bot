// @bun
// ../node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// ../node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// ../node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// ../node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// ../node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// ../node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// ../node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// ../node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// ../node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values) {
      payload.value = {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          unrecognized = unrecognized ?? [];
          unrecognized.push(key);
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized
        });
      }
    } else {
      payload.value = {};
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[keyResult.value] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[keyResult.value] = result.value;
        }
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazy(inst._zod, "pattern", () => inst._zod.innerType?._zod?.pattern);
  defineLazy(inst._zod, "propValues", () => inst._zod.innerType?._zod?.propValues);
  defineLazy(inst._zod, "optin", () => inst._zod.innerType?._zod?.optin ?? undefined);
  defineLazy(inst._zod, "optout", () => inst._zod.innerType?._zod?.optout ?? undefined);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// ../node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// ../node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _null2(Class, params) {
  return new Class({
    type: "null",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// ../node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// ../node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var nullProcessor = (_schema, ctx, json, _params) => {
  if (ctx.target === "openapi-3.0") {
    json.type = "string";
    json.nullable = true;
    json.enum = [null];
  } else {
    json.type = "null";
  }
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const keyBag = keyType._zod.bag;
  const patterns = keyBag?.patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      json.patternProperties[pattern.source] = valueSchema;
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = process(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
    }
    json.additionalProperties = process(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  if (keyValues) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues;
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
// ../node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// ../node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// ../node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// ../node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
// ../node_modules/@hatch/space-sdk/dist/server-contract.js
var PRIVILEGED_CONTRACT_BRAND = "@hatch/space-sdk/privileged-contract/v1";
function definePrivilegedContracts(specs) {
  const contracts = {};
  for (const [name, spec] of Object.entries(specs)) {
    contracts[name] = {
      __brand: PRIVILEGED_CONTRACT_BRAND,
      name,
      request: spec.request,
      response: spec.response,
      ...spec.capabilities !== undefined ? { capabilities: spec.capabilities } : {},
      ...spec.timeoutMs !== undefined ? { timeoutMs: spec.timeoutMs } : {}
    };
  }
  return contracts;
}
var ACTION_BRAND = "@hatch/space-sdk/action/v1";
var LEGACY_ACTION_BRAND = Symbol.for("@hatch/space-sdk/action");
function createDefineAction() {
  return function defineAction(spec) {
    return {
      __brand: ACTION_BRAND,
      request: spec.request,
      response: spec.response,
      ...spec.description !== undefined ? { description: spec.description } : {},
      ...spec.privileged !== undefined ? { privileged: spec.privileged } : {},
      handler: spec.handler
    };
  };
}
// ../node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// ../node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// ../node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// ../node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// ../node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// ../node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// ../node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

// ../node_modules/drizzle-orm/version.js
var version2 = "0.45.2";

// ../node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version2);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// ../node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// ../node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}

// ../node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../node_modules/drizzle-orm/utils.js
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// ../node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}
function isNull(value) {
  return sql`${value} is null`;
}

// ../node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
function desc(column) {
  return sql`${column} desc`;
}

// ../node_modules/@hatch/space-sdk/dist/saved_product_lists.js
var SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE = "saved_product_lists_owner_only";
var SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND = "@hatch/space-sdk/SavedProductListsUnavailableError/v1";

class SavedProductListsUnavailableError extends Error {
  __brand = SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  code = SAVED_PRODUCT_LISTS_OWNER_ONLY_CODE;
  constructor(message = "Live saved products are available only to the Space owner", options) {
    super(message, options);
    this.name = "SavedProductListsUnavailableError";
  }
  static is(value) {
    if (value instanceof SavedProductListsUnavailableError)
      return true;
    return typeof value === "object" && value !== null && value.__brand === SAVED_PRODUCT_LISTS_UNAVAILABLE_BRAND;
  }
}
var CHECKED_FIELDS = ["name", "price", "sale_price", "currency"];
function sameSave(a, b) {
  return a.product.citation_id !== undefined && a.product.citation_id === b.product.citation_id && a.product.url === b.product.url && a.savedAt !== null && a.savedAt === b.savedAt;
}
function mergeSavedProductListsCache(previous, next) {
  if (!previous)
    return next;
  return {
    lists: next.lists.map((list) => {
      const earlier = previous.lists.find((candidate) => candidate.list === list.list);
      if (!earlier)
        return list;
      return {
        ...list,
        items: list.items.map((item) => {
          if (item.product.type !== "catalog" || item.price !== "saved" && item.price !== "refreshing") {
            return item;
          }
          const checked = earlier.items.find((candidate) => (candidate.price === "current" || candidate.price === "cached") && sameSave(candidate, item));
          if (!checked)
            return item;
          const product = { ...item.product };
          for (const field of CHECKED_FIELDS) {
            if (checked.product[field] === undefined)
              delete product[field];
            else
              product[field] = checked.product[field];
          }
          return { ...item, product, price: "cached" };
        })
      };
    })
  };
}

// ../node_modules/@hatch/space-sdk/dist/saved_products_action.js
var MAX_LISTS = 20;
var MAX_LIST_NAME_BYTES = 256;
var CACHE_TABLE = "hatch_saved_products";
var IMAGE_KEY = /^saved-products\/[0-9a-f]{64}\.img$/;
var IMAGE_CONTENT_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
var MAX_COMMIT_ATTEMPTS = 5;
var displayMessage = string2().refine((message) => message.trim().length > 0);
var savedProductsMessagesSchema = object({
  currentPrice: displayMessage,
  lastCheckedPrice: displayMessage,
  savedPrice: displayMessage,
  snapshotNotice: displayMessage,
  unavailableNotice: displayMessage,
  ownerSharedCopyNotice: displayMessage
});
var ENGLISH_MESSAGES = {
  currentPrice: "Current price",
  lastCheckedPrice: "Last checked price",
  savedPrice: "Saved price",
  snapshotNotice: "These are the saved products from the owner's last visit; prices may have changed since.",
  unavailableNotice: "Saved products aren't available in this copy.",
  ownerSharedCopyNotice: "This is your shared copy. Open the original Space in Muse to see live saved products."
};
var SAVED_PRODUCTS_REQUEST_SCHEMA = object({}).strict();
var PRODUCT_SCHEMA = object({
  type: _enum(["catalog", "marketplace", "browser"]),
  url: string2(),
  name: string2(),
  image_url: string2().nullable().optional(),
  citation_id: string2().optional(),
  product_id: string2().optional(),
  provider: string2().optional(),
  retailer_name: string2().optional(),
  brand: string2().optional(),
  price: string2().optional(),
  sale_price: string2().optional(),
  currency: string2().optional()
}).catchall(json());
var SAVED_PRODUCTS_RESPONSE_SCHEMA = object({
  lists: array(object({
    list: string2(),
    missing: boolean2(),
    items: array(object({
      product: PRODUCT_SCHEMA,
      image: string2().nullable(),
      priceLabel: string2().nullable()
    }))
  })),
  snapshotAt: string2().nullable(),
  notice: string2().nullable()
});
function savedProductsActionFor() {
  const defineAction = createDefineAction();
  return function savedProductsAction(options) {
    const configured = options?.messages;
    const messages = configured === "en" ? ENGLISH_MESSAGES : authoredMessages(configured);
    const selection = selectionOf(options);
    return defineAction({
      request: SAVED_PRODUCTS_REQUEST_SCHEMA,
      response: SAVED_PRODUCTS_RESPONSE_SCHEMA,
      description: "Returns the owner's saved product lists for this page: live for the owner, and the owner's last saved copy for anyone else.",
      handler: (ctx) => readSavedProducts(ctx, selection, messages)
    });
  };
}
function authoredMessages(configured) {
  const result = savedProductsMessagesSchema.safeParse(configured);
  if (!result.success) {
    throw new TypeError(`savedProductsAction requires messages: "en" for an English Space or all six display messages in the Space's language`);
  }
  return result.data;
}
function selectionOf(options) {
  if (options.lists === undefined)
    return { key: "declared", lists: [] };
  const lists = [...options.lists];
  if (lists.length === 0 || lists.length > MAX_LISTS) {
    throw new TypeError("savedProductsAction takes 1 to 20 list names");
  }
  const encoder = new TextEncoder;
  for (const name of lists) {
    if (typeof name !== "string" || name.length === 0 || encoder.encode(name).length > MAX_LIST_NAME_BYTES) {
      throw new TypeError("savedProductsAction takes list names of 1 to 256 UTF-8 bytes");
    }
  }
  if (new Set(lists).size !== lists.length) {
    throw new TypeError("savedProductsAction takes unique list names");
  }
  return { key: `lists:${JSON.stringify(lists)}`, lists };
}
async function readSavedProducts(ctx, selection, messages) {
  const startedMs = Date.now();
  let live;
  try {
    live = await ctx.tool.saved_product_lists(selection.lists);
  } catch (error) {
    if (!SavedProductListsUnavailableError.is(error))
      throw error;
    return savedCopy(ctx, selection, messages);
  }
  const lists = await commitLiveRead(ctx, selection, live, startedMs);
  return {
    lists: await publicLists(ctx, lists, { live: true, messages }),
    snapshotAt: null,
    notice: null
  };
}
async function savedCopy(ctx, selection, messages) {
  const ownerCopy = ctx.viewer?.source === "cloudflare" && ctx.viewer.isOwner === true;
  const unavailable = { lists: [], snapshotAt: null, notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.unavailableNotice };
  const declared = ctx.savedProductLists;
  const names = selection.lists.length === 0 ? declared : selection.lists;
  if (declared === undefined || names === undefined || names.some((name) => !declared.includes(name))) {
    return unavailable;
  }
  const db = ctx.db();
  const row = await cacheTableExists(db) ? await readRow(db, selection) : null;
  if (row === null)
    return unavailable;
  const saved = new Map(row.lists.lists.map((list) => [list.list, list]));
  const lists = names.flatMap((name) => saved.get(name) ?? []);
  if (lists.length === 0)
    return unavailable;
  return {
    lists: await publicLists(ctx, { lists }, { live: false, messages }),
    snapshotAt: row.readAt,
    notice: ownerCopy ? messages.ownerSharedCopyNotice : messages.snapshotNotice
  };
}
async function commitLiveRead(ctx, selection, live, startedMs) {
  const db = ctx.db();
  await db.run(sql`CREATE TABLE IF NOT EXISTS hatch_saved_products (
      selection TEXT PRIMARY KEY NOT NULL,
      revision INTEGER NOT NULL,
      started_ms INTEGER NOT NULL,
      read_at TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      lists TEXT NOT NULL
    )`);
  const readAt = new Date().toISOString();
  const fresh = withoutPhotoUrls(live);
  for (let attempt = 0;attempt < MAX_COMMIT_ATTEMPTS; attempt += 1) {
    const row = await readRow(db, selection);
    if (row !== null && row.startedMs > startedMs)
      return row.lists;
    const merged = mergeSavedProductListsCache(row?.lists, fresh);
    const fingerprint = await fingerprintOf(merged);
    const body = JSON.stringify(merged);
    const committed = row === null ? await db.all(sql`INSERT INTO hatch_saved_products (selection, revision, started_ms, read_at, fingerprint, lists)
              VALUES (${selection.key}, 1, ${startedMs}, ${readAt}, ${fingerprint}, ${body})
              ON CONFLICT(selection) DO NOTHING RETURNING revision`) : await db.all(sql`UPDATE hatch_saved_products
              SET revision = revision + 1, started_ms = ${startedMs}, read_at = ${readAt},
                fingerprint = ${fingerprint}, lists = ${body}
              WHERE selection = ${selection.key} AND revision = ${row.revision} RETURNING revision`);
    if (committed.length === 0)
      continue;
    if (row?.fingerprint !== fingerprint)
      ctx.invalidateQueries();
    return merged;
  }
  throw new Error("the saved products cache kept changing during this read; try again");
}
async function cacheTableExists(db) {
  const rows = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${CACHE_TABLE}`);
  return rows.length > 0;
}
var STORED_ITEM = object({
  product: PRODUCT_SCHEMA,
  image: _null3(),
  imageKey: string2().regex(IMAGE_KEY).nullable(),
  imageVersion: string2().min(1).nullable(),
  savedAt: string2().nullable(),
  price: _enum(["current", "saved", "refreshing", "cached"])
});
var STORED_LISTS = object({
  lists: array(object({ list: string2(), missing: boolean2(), items: array(STORED_ITEM) }))
});
var STORED_ROW = object({
  revision: number2().int(),
  started_ms: number2().int(),
  read_at: string2(),
  fingerprint: string2(),
  lists: string2()
});
async function readRow(db, selection) {
  const rows = await db.all(sql`SELECT revision, started_ms, read_at, fingerprint, lists FROM hatch_saved_products
      WHERE selection = ${selection.key}`);
  if (rows.length === 0)
    return null;
  const row = STORED_ROW.safeParse(rows[0]);
  let lists;
  try {
    lists = row.success ? JSON.parse(row.data.lists) : undefined;
  } catch {
    lists = undefined;
  }
  const parsed = STORED_LISTS.safeParse(lists);
  if (!row.success || !parsed.success) {
    throw new Error("the saved products cache in this Space's database is unreadable");
  }
  return {
    revision: row.data.revision,
    startedMs: row.data.started_ms,
    readAt: row.data.read_at,
    fingerprint: row.data.fingerprint,
    lists: parsed.data
  };
}
function withoutPhotoUrls(lists) {
  return {
    lists: lists.lists.map((list) => ({
      ...list,
      items: list.items.map((item) => ({ ...item, image: null }))
    }))
  };
}
async function fingerprintOf(lists) {
  const shown = lists.lists.map((list) => ({
    list: list.list,
    missing: list.missing,
    items: list.items.map((item) => {
      const { image_url: _expiring, ...product } = item.product;
      return {
        product,
        imageKey: item.imageKey,
        imageVersion: item.imageVersion,
        savedAt: item.savedAt,
        price: item.price === "current" || item.price === "cached" ? "checked" : "saved"
      };
    })
  }));
  const bytes = new TextEncoder().encode(canonicalJson(shown));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function canonicalJson(value) {
  if (Array.isArray(value))
    return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, field]) => field !== undefined).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
async function publicLists(ctx, lists, { live, messages }) {
  const photos = new Map;
  const photo = (item) => {
    const { imageKey: key, imageVersion: version } = item;
    if (key === null || version === null)
      return Promise.resolve(null);
    const cacheKey = `${key}
${version}`;
    let url = photos.get(cacheKey);
    if (url === undefined) {
      url = live ? versionedUrl(ctx, key, version) : storedPhotoUrl(ctx, key);
      photos.set(cacheKey, url);
    }
    return url;
  };
  return Promise.all(lists.lists.map(async (list) => ({
    list: list.list,
    missing: list.missing,
    items: await Promise.all(list.items.map(async (item) => ({
      product: item.product,
      image: await photo(item),
      priceLabel: priceLabel(item, live, messages)
    })))
  })));
}
async function storedPhotoUrl(ctx, key) {
  const stored = await ctx.blobs.head(key);
  if (stored === null || stored.key !== key || !IMAGE_CONTENT_TYPES.has(stored.contentType) || stored.size <= 0 || stored.etag.length === 0) {
    return null;
  }
  return versionedUrl(ctx, key, stored.etag);
}
async function versionedUrl(ctx, key, version) {
  const url = await ctx.blobs.getUrl(key);
  const hash = url.indexOf("#");
  const [base, fragment] = hash === -1 ? [url, ""] : [url.slice(0, hash), url.slice(hash)];
  return `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${fragment}`;
}
function priceLabel(item, live, messages) {
  const { price, sale_price: sale } = item.product;
  if (!price && !sale)
    return null;
  switch (item.price) {
    case "current":
      return live ? messages.currentPrice : messages.lastCheckedPrice;
    case "cached":
      return messages.lastCheckedPrice;
    case "saved":
    case "refreshing":
      return messages.savedPrice;
  }
}

// ../node_modules/@hatch/space-sdk/dist/index.js
var defineAction = createDefineAction();
var savedProductsAction = savedProductsActionFor();

// .generated/privileged.contract.ts
var privileged = definePrivilegedContracts({
  fetchKlineCsv: {
    request: object({ url: string2() }),
    response: object({ csv: string2() }),
    timeoutMs: 60000
  }
});

// ../node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// ../node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// ../node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// ../node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// ../node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer2(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// ../node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// ../node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer: integer2,
    numeric,
    real,
    text
  };
}

// ../node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// src/schema.ts
var backtestRuns = sqliteTable("backtest_runs", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runAt: integer2("run_at", { mode: "timestamp_ms" }).notNull(),
  source: text("source").notNull(),
  candleCount: integer2("candle_count").notNull(),
  firstDate: text("first_date").notNull(),
  lastDate: text("last_date").notNull(),
  combosTested: integer2("combos_tested").notNull(),
  settingsJson: text("settings_json").notNull(),
  searchJson: text("search_json").notNull().default("{}"),
  benchmarkJson: text("benchmark_json").notNull(),
  winnerCurveJson: text("winner_curve_json").notNull(),
  benchmarkCurveJson: text("benchmark_curve_json").notNull()
});
var crossValidationResults = sqliteTable("cross_validation_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runAt: integer2("run_at", { mode: "timestamp_ms" }).notNull(),
  sourceCoin: text("source_coin").notNull(),
  timeframe: text("timeframe").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitJson: text("exit_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull(),
  coin: text("coin").notNull(),
  source: text("source").notNull().default(""),
  candleCount: integer2("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer2("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  yearsPositive: integer2("years_positive").notNull().default(0),
  yearsWithData: integer2("years_with_data").notNull().default(0),
  yearsListJson: text("years_list_json").notNull().default("[]"),
  passed: integer2("passed").notNull().default(0),
  error: text("error")
});
var familyResults = sqliteTable("family_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runAt: integer2("run_at", { mode: "timestamp_ms" }).notNull(),
  family: text("family").notNull(),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  source: text("source").notNull().default(""),
  fundingSource: text("funding_source").notNull().default(""),
  candleCount: integer2("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  configKey: text("config_key").notNull(),
  label: text("label").notNull().default(""),
  short: text("short").notNull().default(""),
  paramsJson: text("params_json").notNull().default("{}"),
  statsJson: text("stats_json").notNull().default("{}"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer2("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default("")
});
var portfolioResults = sqliteTable("portfolio_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runAt: integer2("run_at", { mode: "timestamp_ms" }).notNull(),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  source: text("source").notNull().default(""),
  fundingSource: text("funding_source").notNull().default(""),
  candleCount: integer2("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  trendSourceCoin: text("trend_source_coin").notNull().default(""),
  trendSourceTimeframe: text("trend_source_timeframe").notNull().default(""),
  basisError: text("basis_error"),
  presetKey: text("preset_key").notNull(),
  presetLabel: text("preset_label").notNull().default(""),
  weightsJson: text("weights_json").notNull().default("{}"),
  legsJson: text("legs_json").notNull().default("[]"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer2("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  yearsPositive: integer2("years_positive").notNull().default(0),
  yearsWithData: integer2("years_with_data").notNull().default(0),
  curveJson: text("curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default("")
});
var selectiveResults = sqliteTable("selective_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runAt: integer2("run_at", { mode: "timestamp_ms" }).notNull(),
  coin: text("coin").notNull(),
  maxPerDay: integer2("max_per_day").notNull().default(3),
  configsTested: integer2("configs_tested").notNull().default(0),
  source: text("source").notNull().default(""),
  dailySource: text("daily_source").notNull().default(""),
  candleCount: integer2("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitJson: text("exit_json").notNull().default("{}"),
  statsJson: text("stats_json").notNull().default("{}"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer2("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default("")
});
var dryrunRuns = sqliteTable("dryrun_runs", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("running"),
  sourceKind: text("source_kind").notNull(),
  sourceKey: text("source_key").notNull().default(""),
  sourceLabel: text("source_label").notNull().default(""),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  configJson: text("config_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull().default("{}"),
  initialCapital: real("initial_capital").notNull().default(1000),
  positionSizePct: real("position_size_pct").notNull().default(100),
  compounding: integer2("compounding").notNull().default(1),
  balance: real("balance").notNull().default(1000),
  lastCandleT: integer2("last_candle_t").notNull().default(0),
  lastPrice: real("last_price").notNull().default(0),
  nextEvalAt: integer2("next_eval_at").notNull().default(0),
  evalCount: integer2("eval_count").notNull().default(0),
  positionJson: text("position_json").notNull().default(""),
  tradesJson: text("trades_json").notNull().default("[]"),
  evaluationsJson: text("evaluations_json").notNull().default("[]"),
  equityCurveJson: text("equity_curve_json").notNull().default("[]"),
  stateJson: text("state_json").notNull().default("{}"),
  backtestApr: real("backtest_apr").notNull().default(0),
  backtestTotal: real("backtest_total").notNull().default(0),
  backtestTrades: integer2("backtest_trades").notNull().default(0)
});
var wideRuns = sqliteTable("wide_runs", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  createdAt: integer2("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer2("updated_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("running"),
  stage: text("stage").notNull().default("main"),
  stageMode: text("stage_mode").notNull().default(""),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  settingsJson: text("settings_json").notNull().default("{}"),
  source: text("source").notNull().default(""),
  candleCount: integer2("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  combosPlanned: integer2("combos_planned").notNull().default(0),
  combosExecuted: integer2("combos_executed").notNull().default(0),
  combosStageA: integer2("combos_stage_a").notNull().default(0),
  combosStageB: integer2("combos_stage_b").notNull().default(0),
  cursorEntry: integer2("cursor_entry").notNull().default(0),
  cursorCandidate: integer2("cursor_candidate").notNull().default(0),
  calibrationJson: text("calibration_json").notNull().default(""),
  countsJson: text("counts_json").notNull().default("{}"),
  benchmarkJson: text("benchmark_json").notNull().default(""),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default(""),
  error: text("error")
});
var wideResults = sqliteTable("wide_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runId: integer2("run_id").notNull(),
  stage: text("stage").notNull().default("final"),
  category: integer2("category").notNull().default(1),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitKey: text("exit_key").notNull().default("flip"),
  exitJson: text("exit_json").notNull().default("{}"),
  exitFamily: text("exit_family").notNull().default(""),
  moduleCount: integer2("module_count").notNull(),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret2023").notNull().default(0),
  ret2024: real("ret2024").notNull().default(0),
  ret2025: real("ret2025").notNull().default(0),
  ret2026: real("ret2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer2("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0)
});
var backtestCache = sqliteTable("backtest_cache", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  cacheKey: text("cache_key").notNull().unique(),
  mode: text("mode").notNull(),
  coin: text("coin").notNull().default(""),
  timeframe: text("timeframe").notNull().default(""),
  configKey: text("config_key"),
  configJson: text("config_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull().default("{}"),
  fingerprint: text("fingerprint").notNull().default(""),
  resultJson: text("result_json").notNull().default(""),
  computedAt: integer2("computed_at", { mode: "timestamp_ms" }).notNull(),
  engineVersion: text("engine_version").notNull().default(""),
  hitCount: integer2("hit_count").notNull().default(0),
  lastHitAt: integer2("last_hit_at", { mode: "timestamp_ms" })
});
var strategyResults = sqliteTable("strategy_results", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  runId: integer2("run_id").notNull(),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitKey: text("exit_key").notNull().default("flip"),
  exitJson: text("exit_json").notNull().default("{}"),
  moduleCount: integer2("module_count").notNull(),
  totalReturn: real("total_return").notNull(),
  apr: real("apr").notNull(),
  ret2023: real("ret_2023").notNull(),
  ret2024: real("ret_2024").notNull(),
  ret2025: real("ret_2025").notNull(),
  ret2026: real("ret_2026").notNull(),
  maxDrawdown: real("max_drawdown").notNull(),
  winRate: real("win_rate").notNull(),
  trades: integer2("trades").notNull(),
  sharpe: real("sharpe").notNull(),
  finalEquity: real("final_equity").notNull()
});

// src/actions.ts
var DAY_MS = 86400000;
var START_MS = Date.UTC(2023, 0, 1);
var COINS = {
  SOL: { id: "SOL", label: "SOL", fullName: "Solana", binanceSymbol: "SOLUSDT", coinbaseProduct: "SOL-USD", coinbaseListed: true, yahooTicker: "SOL-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  ETH: { id: "ETH", label: "ETH", fullName: "Ethereum", binanceSymbol: "ETHUSDT", coinbaseProduct: "ETH-USD", coinbaseListed: true, yahooTicker: "ETH-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  BTC: { id: "BTC", label: "BTC", fullName: "Bitcoin", binanceSymbol: "BTCUSDT", coinbaseProduct: "BTC-USD", coinbaseListed: true, yahooTicker: "BTC-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  DOGE: { id: "DOGE", label: "DOGE", fullName: "Dogecoin", binanceSymbol: "DOGEUSDT", coinbaseProduct: "DOGE-USD", coinbaseListed: true, yahooTicker: "DOGE-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  XRP: { id: "XRP", label: "XRP", fullName: "XRP", binanceSymbol: "XRPUSDT", coinbaseProduct: "XRP-USD", coinbaseListed: true, yahooTicker: "XRP-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  PEPE: { id: "PEPE", label: "PEPE", fullName: "Pepe", binanceSymbol: "PEPEUSDT", coinbaseProduct: "PEPE-USD", coinbaseListed: true, yahooTicker: "PEPE-USD", launchDate: "2023-05-01", startMs: Date.UTC(2023, 4, 1) },
  SUI: { id: "SUI", label: "SUI", fullName: "Sui", binanceSymbol: "SUIUSDT", coinbaseProduct: "SUI-USD", coinbaseListed: true, yahooTicker: "SUI-USD", launchDate: "2023-05-01", startMs: Date.UTC(2023, 4, 1) },
  NEAR: { id: "NEAR", label: "NEAR", fullName: "NEAR Protocol", binanceSymbol: "NEARUSDT", coinbaseProduct: "NEAR-USD", coinbaseListed: true, yahooTicker: "NEAR-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  TRX: { id: "TRX", label: "TRX", fullName: "TRON", binanceSymbol: "TRXUSDT", coinbaseProduct: "TRX-USD", coinbaseListed: false, yahooTicker: "TRX-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  XAUUSD: { id: "XAUUSD", label: "XAUUSD", fullName: "Emas (XAUUSD)", binanceSymbol: "PAXGUSDT", coinbaseProduct: "PAXG-USD", coinbaseListed: true, yahooTicker: "GC=F", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  HYPE: { id: "HYPE", label: "HYPE", fullName: "Hyperliquid", binanceSymbol: "HYPEUSDT", coinbaseProduct: "HYPE-USD", coinbaseListed: true, hyperliquid: true, yahooTicker: "HYPE-USD", launchDate: "2024-12-01", startMs: Date.UTC(2024, 11, 1) }
};
var COIN_IDS = Object.keys(COINS);
function coinOf(id) {
  if (id && id in COINS)
    return COINS[id];
  return COINS.SOL;
}
var TIMEFRAME_META = {
  "15m": { granularitySec: 900, candlesPerDay: 96, windowDays: 120 },
  "1h": { granularitySec: 3600, candlesPerDay: 24, windowDays: 365 },
  "1d": { granularitySec: 86400, candlesPerDay: 1, windowDays: null }
};
async function fetchCoinbaseRange(tf, startMs, endMs, coin = COINS.SOL) {
  const meta = TIMEFRAME_META[tf];
  const byTime = new Map;
  let cursor = startMs;
  while (cursor < endMs) {
    const end = Math.min(cursor + 299 * meta.granularitySec * 1000, endMs);
    const url = `https://api.exchange.coinbase.com/products/${coin.coinbaseProduct}/candles` + `?granularity=${meta.granularitySec}&start=${new Date(cursor).toISOString()}&end=${new Date(end).toISOString()}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "FutureSolBot/1.0" }
    });
    if (!res.ok)
      throw new Error(`Coinbase HTTP ${res.status}`);
    const rows = await res.json();
    if (!Array.isArray(rows))
      throw new Error("Coinbase: unexpected payload");
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < 6)
        continue;
      const [tSec, low, high, open, close, vol] = r;
      if (typeof tSec !== "number" || typeof close !== "number" || close <= 0)
        continue;
      byTime.set(tSec * 1000, {
        t: tSec * 1000,
        o: open ?? close,
        h: high ?? close,
        l: low ?? close,
        c: close,
        v: vol ?? 0
      });
    }
    cursor = end;
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}
async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;; ) {
      const idx = next;
      next += 1;
      if (idx >= items.length)
        return;
      const item = items[idx];
      if (item === undefined)
        continue;
      out[idx] = await fn(item);
    }
  });
  await Promise.all(workers);
  return out;
}
function parseKlineCsv(text, byTime) {
  for (const line of text.split(`
`)) {
    if (!line)
      continue;
    const p = line.split(",");
    let t = Number(p[0]);
    if (!Number.isFinite(t) || t <= 0)
      continue;
    if (t > 10000000000000)
      t = Math.floor(t / 1000);
    const o = Number(p[1]);
    const h = Number(p[2]);
    const l = Number(p[3]);
    const c = Number(p[4]);
    const v = Number(p[5]);
    if (!(c > 0))
      continue;
    byTime.set(t, { t, o: o || c, h: h || c, l: l || c, c, v: v || 0 });
  }
}
async function fetchBinanceVision(tf, fetchCsv, coin = COINS.SOL) {
  const base = "https://data.binance.vision/data/spot";
  const sym = coin.binanceSymbol;
  const byTime = new Map;
  const now = new Date;
  const fetchZipInto = async (url) => {
    const csv = await fetchCsv(url);
    if (csv)
      parseKlineCsv(csv, byTime);
  };
  const months = [];
  const startDate = new Date(coin.startMs);
  const monthCur = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
  const currentMonthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  while (monthCur.getTime() < currentMonthStart) {
    months.push(`${monthCur.getUTCFullYear()}-${String(monthCur.getUTCMonth() + 1).padStart(2, "0")}`);
    monthCur.setUTCMonth(monthCur.getUTCMonth() + 1);
  }
  await mapPool(months, 6, (ym) => fetchZipInto(`${base}/monthly/klines/${sym}/${tf}/${sym}-${tf}-${ym}.zip`));
  const days = [];
  const dayCur = new Date(currentMonthStart);
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  while (dayCur.getTime() < todayStart) {
    days.push(dayCur.toISOString().slice(0, 10));
    dayCur.setUTCDate(dayCur.getUTCDate() + 1);
  }
  await mapPool(days, 6, (d) => fetchZipInto(`${base}/daily/klines/${sym}/${tf}/${sym}-${tf}-${d}.zip`));
  let candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  if (coin.coinbaseListed) {
    const tailFrom = candles.at(-1)?.t ?? coin.startMs;
    try {
      const tail = await fetchCoinbaseRange(tf, tailFrom, Date.now(), coin);
      for (const c of tail)
        byTime.set(c.t, c);
      candles = [...byTime.values()].sort((a, b) => a.t - b.t);
    } catch {}
  }
  return candles;
}
async function fetchHyperliquid(tf) {
  const res = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: {
        coin: "HYPE",
        interval: tf,
        startTime: COINS.HYPE.startMs,
        endTime: Date.now()
      }
    })
  });
  if (!res.ok)
    throw new Error(`Hyperliquid HTTP ${res.status}`);
  const data = await res.json();
  const byTime = new Map;
  for (const k of data) {
    const c = Number(k.c);
    if (!(k.t > 0) || !(c > 0))
      continue;
    byTime.set(k.t, {
      t: k.t,
      o: Number(k.o) || c,
      h: Number(k.h) || c,
      l: Number(k.l) || c,
      c,
      v: Number(k.v) || 0
    });
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}
async function fetchKuCoinHype(tf) {
  const meta = TIMEFRAME_META[tf];
  const type = tf === "15m" ? "15min" : "1hour";
  const windowSec = 1400 * meta.granularitySec;
  const startSec = Math.floor(COINS.HYPE.startMs / 1000);
  const endSec = Math.floor(Date.now() / 1000);
  const windows = [];
  for (let s = startSec;s < endSec; s += windowSec) {
    windows.push([s, Math.min(s + windowSec, endSec)]);
  }
  const byTime = new Map;
  const fetchWindow = async ([s, e]) => {
    const url = `https://api.kucoin.com/api/v1/market/candles?type=${type}&symbol=HYPE-USDT&startAt=${s}&endAt=${e}`;
    for (let attempt = 0;attempt < 2; attempt++) {
      const res = await fetch(url);
      if (!res.ok)
        throw new Error(`KuCoin HTTP ${res.status}`);
      const data = await res.json();
      const rows = data.data ?? [];
      for (const r of rows) {
        const tSec = Number(r[0]);
        const o = Number(r[1]);
        const c = Number(r[2]);
        const h = Number(r[3]);
        const l = Number(r[4]);
        const v = Number(r[5]);
        if (!(tSec > 0) || !(c > 0))
          continue;
        const t = tSec * 1000;
        byTime.set(t, {
          t,
          o: o || c,
          h: h || c,
          l: l || c,
          c,
          v: v || 0
        });
      }
      if (rows.length > 0 || e > endSec - meta.granularitySec)
        return;
    }
  };
  await mapPool(windows, 4, fetchWindow);
  let candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  const tailFrom = candles.at(-1)?.t ?? COINS.HYPE.startMs;
  try {
    const tail = await fetchCoinbaseRange(tf, tailFrom, Date.now(), COINS.HYPE);
    for (const c of tail)
      byTime.set(c.t, c);
    candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  } catch {}
  return candles;
}
async function fetchBinanceFuturesXauUsdt(tf) {
  const meta = TIMEFRAME_META[tf];
  const stepMs = meta.granularitySec * 1000;
  const startMs = Date.UTC(2025, 11, 1);
  const nowMs = Date.now();
  const span = 1500 * stepMs;
  const windows = [];
  for (let s = startMs;s < nowMs; s += span)
    windows.push(s);
  const byTime = new Map;
  await mapPool(windows, 4, async (s) => {
    const endMs = Math.min(nowMs, s + span - 1);
    const url = `https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${tf}&startTime=${s}&endTime=${endMs}&limit=1500`;
    const res = await fetch(url, { headers: { "User-Agent": "FutureSolBot/1.0" } });
    if (!res.ok)
      throw new Error(`Binance Futures HTTP ${res.status}`);
    const rows = await res.json();
    if (!Array.isArray(rows))
      return;
    for (const r of rows) {
      const t = Number(r[0]);
      const o = Number(r[1]);
      const h = Number(r[2]);
      const l = Number(r[3]);
      const c = Number(r[4]);
      const v = Number(r[5]);
      if (Number.isFinite(t) && Number.isFinite(o) && Number.isFinite(h) && Number.isFinite(l) && Number.isFinite(c) && c > 0) {
        byTime.set(t, { t, o, h, l, c, v: Number.isFinite(v) ? v : 0 });
      }
    }
  });
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}
async function mergeGoldXauUsdt(tf, paxgCandles) {
  try {
    const xau = await fetchBinanceFuturesXauUsdt(tf);
    if (xau.length === 0)
      return { candles: paxgCandles, hasFutures: false };
    const byTime = new Map;
    for (const c of paxgCandles)
      byTime.set(c.t, c);
    for (const c of xau)
      byTime.set(c.t, c);
    return {
      candles: [...byTime.values()].sort((a, b) => a.t - b.t),
      hasFutures: true
    };
  } catch {
    return { candles: paxgCandles, hasFutures: false };
  }
}
async function fetchYahoo(tf, coin = COINS.SOL) {
  const meta = TIMEFRAME_META[tf];
  const interval = tf === "1d" ? "1d" : tf;
  const startMs = meta.windowDays === null ? coin.startMs : Math.max(coin.startMs, Date.now() - Math.min(meta.windowDays, tf === "15m" ? 59 : 729) * DAY_MS);
  const p1 = Math.floor(startMs / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${coin.yahooTicker}?period1=${p1}&period2=${p2}&interval=${interval}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok)
    throw new Error(`Yahoo HTTP ${res.status}`);
  const data = await res.json();
  const result = data.chart?.result?.[0];
  const ts = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0] ?? {};
  const out = [];
  for (let i = 0;i < ts.length; i++) {
    const tSec = ts[i];
    const close = q.close?.[i];
    if (typeof tSec !== "number" || typeof close !== "number" || close <= 0)
      continue;
    out.push({
      t: tSec * 1000,
      o: q.open?.[i] ?? close,
      h: q.high?.[i] ?? close,
      l: q.low?.[i] ?? close,
      c: close,
      v: q.volume?.[i] ?? 0
    });
  }
  return out.sort((a, b) => a.t - b.t);
}
async function fetchCandles(tf, fetchCsv, coin = COINS.SOL) {
  const label = tf === "15m" ? "15 menit" : tf === "1h" ? "per jam" : "harian";
  const sinceLabel = coin.id === "HYPE" ? "arsip Sep 2026\u2013sekarang" : coin.id === "PEPE" || coin.id === "SUI" ? "arsip Mei 2023\u2013sekarang" : "arsip 2023\u2013sekarang";
  const tailSuffix = coin.coinbaseListed ? ` + Coinbase Exchange \xB7 ${coin.coinbaseProduct} (ekor terbaru)` : "";
  const isLateLaunch = coin.startMs > START_MS;
  const dailyFloor = isLateLaunch ? Math.min(900, Math.floor((Date.now() - coin.startMs) / DAY_MS * 0.8)) : 1000;
  const minCandles = tf === "15m" ? 5000 : tf === "1h" ? 2000 : dailyFloor;
  if (coin.hyperliquid) {
    if (tf === "1d") {
      try {
        const candles = await fetchHyperliquid(tf);
        if (candles.length >= dailyFloor)
          return {
            candles,
            source: `Hyperliquid \xB7 HYPE ${label} (sejak listing Des 2024)`
          };
      } catch {}
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= 300)
        return {
          candles,
          source: `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
        };
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    }
    if (tf === "1h") {
      try {
        const candles = await fetchKuCoinHype(tf);
        if (candles.length >= minCandles)
          return {
            candles,
            source: `KuCoin \xB7 HYPE-USDT ${label} (sejak listing Des 2024)${tailSuffix}`
          };
      } catch {}
      try {
        const candles = await fetchHyperliquid(tf);
        if (candles.length >= minCandles)
          return {
            candles,
            source: `Hyperliquid \xB7 HYPE ${label} (\xB15.000 candle terakhir)`
          };
      } catch {}
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= 1000)
        return {
          candles,
          source: `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
        };
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    }
    try {
      const candles = await fetchKuCoinHype(tf);
      if (candles.length >= minCandles)
        return {
          candles,
          source: `KuCoin \xB7 HYPE-USDT ${label} (sejak listing Des 2024)${tailSuffix}`
        };
    } catch {}
  }
  if (tf !== "1d") {
    try {
      const paxg = await fetchBinanceVision(tf, fetchCsv, coin);
      if (paxg.length >= minCandles) {
        if (coin.id === "XAUUSD") {
          const merged = await mergeGoldXauUsdt(tf, paxg);
          return {
            candles: merged.candles,
            source: merged.hasFutures ? `PAXGUSDT (2023\u2013Nov 2025) + Binance Futures XAUUSDT (Des 2025\u2013) ${label}` : `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
          };
        }
        return {
          candles: paxg,
          source: `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
        };
      }
      throw new Error(`Binance Vision returned only ${paxg.length} candles`);
    } catch {
      const candles = await fetchYahoo(tf, coin);
      if (candles.length < Math.min(minCandles, 1000))
        throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
      return {
        candles,
        source: `Yahoo Finance \xB7 ${coin.yahooTicker} ${label}`
      };
    }
  }
  if (coin.id === "XAUUSD" || !coin.coinbaseListed) {
    const floor = coin.id === "XAUUSD" ? 900 : minCandles;
    try {
      const paxg = await fetchBinanceVision(tf, fetchCsv, coin);
      if (paxg.length >= floor) {
        if (coin.id === "XAUUSD") {
          const merged = await mergeGoldXauUsdt(tf, paxg);
          return {
            candles: merged.candles,
            source: merged.hasFutures ? `PAXGUSDT (2023\u2013Nov 2025) + Binance Futures XAUUSDT (Des 2025\u2013) ${label}` : `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
          };
        }
        return {
          candles: paxg,
          source: `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
        };
      }
    } catch {}
    const candles = await fetchYahoo(tf, coin);
    if (candles.length < floor)
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    return {
      candles,
      source: coin.id === "XAUUSD" ? `Yahoo Finance \xB7 GC=F (futures emas COMEX) ${label}` : `Yahoo Finance \xB7 ${coin.yahooTicker} ${label}`
    };
  }
  try {
    const candles = await fetchCoinbaseRange(tf, coin.startMs, Date.now(), coin);
    if (candles.length >= minCandles)
      return {
        candles,
        source: `Coinbase Exchange \xB7 ${coin.coinbaseProduct} ${label}`
      };
    throw new Error(`Coinbase returned only ${candles.length} candles`);
  } catch {
    try {
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= minCandles)
        return {
          candles,
          source: `Binance Vision \xB7 ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`
        };
    } catch {}
    const candles = await fetchYahoo(tf, coin);
    if (candles.length < Math.min(minCandles, 1000))
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    return { candles, source: `Yahoo Finance \xB7 ${coin.yahooTicker} ${label}` };
  }
}
function smaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0;i < values.length; i++) {
    sum += values[i] ?? 0;
    if (i >= period)
      sum -= values[i - period] ?? 0;
    if (i >= period - 1)
      out[i] = sum / period;
  }
  return out;
}
function emaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let ema = null;
  for (let i = 0;i < values.length; i++) {
    const v = values[i] ?? 0;
    ema = ema === null ? v : v * k + ema * (1 - k);
    if (i >= period - 1)
      out[i] = ema;
  }
  return out;
}
function rsiSeries(closes, period = 14) {
  const out = new Array(closes.length).fill(null);
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1;i < closes.length; i++) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    const gain = Math.max(diff, 0);
    const loss = Math.max(-diff, 0);
    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i === period)
        out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
  }
  return out;
}
function macdSeries(closes, fastP = 12, slowP = 26, sigP = 9) {
  const fast = emaSeries(closes, fastP);
  const slow = emaSeries(closes, slowP);
  const macdRaw = new Array(closes.length).fill(0);
  const macd = new Array(closes.length).fill(null);
  for (let i = 0;i < closes.length; i++) {
    const f = fast[i];
    const s = slow[i];
    if (f !== null && f !== undefined && s !== null && s !== undefined) {
      macd[i] = f - s;
      macdRaw[i] = f - s;
    }
  }
  const signalRaw = emaSeries(macdRaw, sigP);
  const signal = new Array(closes.length).fill(null);
  const readyFrom = slowP + sigP - 2;
  for (let i = 0;i < closes.length; i++) {
    if (macd[i] !== null && i >= readyFrom)
      signal[i] = signalRaw[i] ?? null;
  }
  return { macd, signal };
}
function trueRanges(candles) {
  return candles.map((cd, i) => {
    if (i === 0)
      return cd.h - cd.l;
    const prev = candles[i - 1]?.c ?? cd.c;
    return Math.max(cd.h - cd.l, Math.abs(cd.h - prev), Math.abs(cd.l - prev));
  });
}
function atrSeries(candles, period = 14) {
  const trs = trueRanges(candles);
  const out = new Array(candles.length).fill(null);
  let atr = null;
  for (let i = 0;i < candles.length; i++) {
    const tr = trs[i] ?? 0;
    if (i < period) {
      atr = atr === null ? tr : atr + (tr - atr) / (i + 1);
      if (i === period - 1)
        out[i] = atr;
    } else if (atr !== null) {
      atr = (atr * (period - 1) + tr) / period;
      out[i] = atr;
    }
  }
  return out;
}
function adxSeries(candles, period = 14) {
  const n = candles.length;
  const adx = new Array(n).fill(null);
  const plusDi = new Array(n).fill(null);
  const minusDi = new Array(n).fill(null);
  const trs = trueRanges(candles);
  let smTr = 0;
  let smPlus = 0;
  let smMinus = 0;
  const dx = new Array(n).fill(null);
  for (let i = 1;i < n; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];
    if (!cur || !prev)
      continue;
    const upMove = cur.h - prev.h;
    const downMove = prev.l - cur.l;
    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDm = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = trs[i] ?? 0;
    if (i <= period) {
      smTr += tr;
      smPlus += plusDm;
      smMinus += minusDm;
    } else {
      smTr = smTr - smTr / period + tr;
      smPlus = smPlus - smPlus / period + plusDm;
      smMinus = smMinus - smMinus / period + minusDm;
    }
    if (i >= period && smTr > 0) {
      const p = smPlus / smTr * 100;
      const m = smMinus / smTr * 100;
      plusDi[i] = p;
      minusDi[i] = m;
      const denom = p + m;
      dx[i] = denom === 0 ? 0 : Math.abs(p - m) / denom * 100;
    }
  }
  let adxVal = null;
  let count = 0;
  let sum = 0;
  for (let i = 0;i < n; i++) {
    const d = dx[i];
    if (d === null || d === undefined)
      continue;
    if (adxVal === null) {
      sum += d;
      count++;
      if (count === period) {
        adxVal = sum / period;
        adx[i] = adxVal;
      }
    } else {
      adxVal = (adxVal * (period - 1) + d) / period;
      adx[i] = adxVal;
    }
  }
  return { adx, plusDi, minusDi };
}
function supertrendSeries(candles, period = 10, mult = 3) {
  const atr = atrSeries(candles, period);
  const n = candles.length;
  const out = new Array(n).fill(null);
  let finalUpper = null;
  let finalLower = null;
  let trendUp = null;
  for (let i = 0;i < n; i++) {
    const cd = candles[i];
    const a = atr[i];
    if (!cd || a === null || a === undefined)
      continue;
    const hl2 = (cd.h + cd.l) / 2;
    const basicUpper = hl2 + mult * a;
    const basicLower = hl2 - mult * a;
    const prevClose = i > 0 ? candles[i - 1]?.c ?? cd.c : cd.c;
    finalUpper = finalUpper === null || basicUpper < finalUpper || prevClose > finalUpper ? basicUpper : finalUpper;
    finalLower = finalLower === null || basicLower > finalLower || prevClose < finalLower ? basicLower : finalLower;
    if (trendUp === null) {
      trendUp = cd.c >= finalLower;
    } else if (trendUp && cd.c < finalLower) {
      trendUp = false;
    } else if (!trendUp && cd.c > finalUpper) {
      trendUp = true;
    }
    out[i] = trendUp ? 1 : -1;
  }
  return out;
}
var MODULE_IDS = [
  "ema",
  "rsi",
  "macd",
  "bollinger",
  "stochastic",
  "adx",
  "atr",
  "volume",
  "supertrend"
];
var VARIANT_CATALOG = {
  ema: [
    { id: "std", params: "20/50 \xB7 tren 200" },
    { id: "fast", params: "10/30 \xB7 tren 100" },
    { id: "slow", params: "30/100 \xB7 tren 200" }
  ],
  rsi: [
    { id: "std", params: "14 \xB7 35/65" },
    { id: "strict", params: "14 \xB7 30/70" },
    { id: "fast", params: "7 \xB7 30/70" }
  ],
  macd: [
    { id: "std", params: "12/26/9" },
    { id: "fast", params: "8/21/5" },
    { id: "slow", params: "19/39/9" }
  ],
  bollinger: [
    { id: "std", params: "20 \xB7 2,0\u03C3" },
    { id: "tight", params: "20 \xB7 1,5\u03C3" },
    { id: "wide", params: "20 \xB7 2,5\u03C3" }
  ],
  stochastic: [
    { id: "std", params: "14/3 \xB7 30/70" },
    { id: "fast", params: "9/3 \xB7 20/80" },
    { id: "slow", params: "21/5 \xB7 30/70" }
  ],
  adx: [
    { id: "std", params: "14 \xB7 ADX>25" },
    { id: "sensitive", params: "14 \xB7 ADX>20" },
    { id: "strict", params: "14 \xB7 ADX>30" }
  ],
  atr: [
    { id: "std", params: "14 \xB7 1,0\xD7ATR" },
    { id: "wide", params: "14 \xB7 1,5\xD7ATR" },
    { id: "fast", params: "10 \xB7 1,0\xD7ATR" }
  ],
  volume: [
    { id: "std", params: ">1,2\xD7 rata-rata 20" },
    { id: "loose", params: ">1,1\xD7 rata-rata 20" },
    { id: "strict", params: ">1,5\xD7 rata-rata 20" }
  ],
  supertrend: [
    { id: "std", params: "10 \xB7 3,0\xD7" },
    { id: "fast", params: "7 \xB7 2,0\xD7" },
    { id: "slow", params: "14 \xB7 3,5\xD7" }
  ]
};
var SIGNAL_EXITS = [
  {
    key: "flip",
    mode: "flip",
    indicator: null,
    tpPct: null,
    slPct: null,
    label: "Keluar & balik arah mengikuti sinyal gabungan",
    short: "Ikuti sinyal"
  },
  {
    key: "flat",
    mode: "flat",
    indicator: null,
    tpPct: null,
    slPct: null,
    label: "Keluar ke posisi datar saat sinyal berbalik (tanpa balik arah langsung)",
    short: "Keluar ke datar"
  },
  {
    key: "ind-supertrend",
    mode: "indicator",
    indicator: "supertrend",
    tpPct: null,
    slPct: null,
    label: "Keluar saat Supertrend standar berbalik arah",
    short: "Exit Supertrend"
  },
  {
    key: "ind-ema",
    mode: "indicator",
    indicator: "ema",
    tpPct: null,
    slPct: null,
    label: "Keluar saat tren EMA standar berbalik",
    short: "Exit EMA"
  },
  {
    key: "ind-macd",
    mode: "indicator",
    indicator: "macd",
    tpPct: null,
    slPct: null,
    label: "Keluar saat MACD standar berbalik",
    short: "Exit MACD"
  },
  {
    key: "ind-rsi",
    mode: "indicator",
    indicator: "rsi",
    tpPct: null,
    slPct: null,
    label: "Keluar saat RSI standar memberi sinyal berlawanan",
    short: "Exit RSI"
  },
  {
    key: "ind-bollinger",
    mode: "indicator",
    indicator: "bollinger",
    tpPct: null,
    slPct: null,
    label: "Keluar saat Bollinger standar menyentuh pita berlawanan (target mean-reversion tercapai)",
    short: "Exit Bollinger"
  }
];
var TP_SL_EXITS = {
  "15m": [
    {
      key: "tp1sl05",
      mode: "flip",
      indicator: null,
      tpPct: 1,
      slPct: 0.5,
      label: "Ikuti sinyal + TP +1% \xB7 SL \u22120,5% (harga)",
      short: "TP1/SL0,5"
    },
    {
      key: "tp2sl1",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Ikuti sinyal + TP +2% \xB7 SL \u22121% (harga)",
      short: "TP2/SL1"
    },
    {
      key: "tp3sl15",
      mode: "flip",
      indicator: null,
      tpPct: 3,
      slPct: 1.5,
      label: "Ikuti sinyal + TP +3% \xB7 SL \u22121,5% (harga)",
      short: "TP3/SL1,5"
    },
    {
      key: "tp2sl05",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 0.5,
      label: "Ikuti sinyal + TP +2% \xB7 SL \u22120,5% (harga)",
      short: "TP2/SL0,5"
    },
    {
      key: "tp15sl1",
      mode: "flip",
      indicator: null,
      tpPct: 1.5,
      slPct: 1,
      label: "Ikuti sinyal + TP +1,5% \xB7 SL \u22121% (harga)",
      short: "TP1,5/SL1"
    },
    {
      key: "tp1sl1",
      mode: "flip",
      indicator: null,
      tpPct: 1,
      slPct: 1,
      label: "Ikuti sinyal + TP +1% \xB7 SL \u22121% (harga)",
      short: "TP1/SL1"
    },
    {
      key: "tp2sl1-flat",
      mode: "flat",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Keluar ke datar + TP +2% \xB7 SL \u22121% (harga)",
      short: "TP2/SL1 + datar"
    },
    {
      key: "tp2sl1-st",
      mode: "indicator",
      indicator: "supertrend",
      tpPct: 2,
      slPct: 1,
      label: "Exit Supertrend + TP +2% \xB7 SL \u22121% (harga)",
      short: "TP2/SL1 + Exit ST"
    }
  ],
  "1h": [
    {
      key: "tp2sl1",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Ikuti sinyal + TP +2% \xB7 SL \u22121% (harga)",
      short: "TP2/SL1"
    },
    {
      key: "tp4sl2",
      mode: "flip",
      indicator: null,
      tpPct: 4,
      slPct: 2,
      label: "Ikuti sinyal + TP +4% \xB7 SL \u22122% (harga)",
      short: "TP4/SL2"
    },
    {
      key: "tp6sl3",
      mode: "flip",
      indicator: null,
      tpPct: 6,
      slPct: 3,
      label: "Ikuti sinyal + TP +6% \xB7 SL \u22123% (harga)",
      short: "TP6/SL3"
    },
    {
      key: "tp4sl1",
      mode: "flip",
      indicator: null,
      tpPct: 4,
      slPct: 1,
      label: "Ikuti sinyal + TP +4% \xB7 SL \u22121% (harga)",
      short: "TP4/SL1"
    },
    {
      key: "tp3sl2",
      mode: "flip",
      indicator: null,
      tpPct: 3,
      slPct: 2,
      label: "Ikuti sinyal + TP +3% \xB7 SL \u22122% (harga)",
      short: "TP3/SL2"
    },
    {
      key: "tp2sl2",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 2,
      label: "Ikuti sinyal + TP +2% \xB7 SL \u22122% (harga)",
      short: "TP2/SL2"
    },
    {
      key: "tp4sl2-flat",
      mode: "flat",
      indicator: null,
      tpPct: 4,
      slPct: 2,
      label: "Keluar ke datar + TP +4% \xB7 SL \u22122% (harga)",
      short: "TP4/SL2 + datar"
    },
    {
      key: "tp4sl2-st",
      mode: "indicator",
      indicator: "supertrend",
      tpPct: 4,
      slPct: 2,
      label: "Exit Supertrend + TP +4% \xB7 SL \u22122% (harga)",
      short: "TP4/SL2 + Exit ST"
    }
  ],
  "1d": [
    {
      key: "tp10sl5",
      mode: "flip",
      indicator: null,
      tpPct: 10,
      slPct: 5,
      label: "Ikuti sinyal + TP +10% \xB7 SL \u22125% (harga)",
      short: "TP10/SL5"
    },
    {
      key: "tp20sl10",
      mode: "flip",
      indicator: null,
      tpPct: 20,
      slPct: 10,
      label: "Ikuti sinyal + TP +20% \xB7 SL \u221210% (harga)",
      short: "TP20/SL10"
    },
    {
      key: "tp30sl15",
      mode: "flip",
      indicator: null,
      tpPct: 30,
      slPct: 15,
      label: "Ikuti sinyal + TP +30% \xB7 SL \u221215% (harga)",
      short: "TP30/SL15"
    },
    {
      key: "tp20sl5",
      mode: "flip",
      indicator: null,
      tpPct: 20,
      slPct: 5,
      label: "Ikuti sinyal + TP +20% \xB7 SL \u22125% (harga)",
      short: "TP20/SL5"
    },
    {
      key: "tp10sl10",
      mode: "flip",
      indicator: null,
      tpPct: 10,
      slPct: 10,
      label: "Ikuti sinyal + TP +10% \xB7 SL \u221210% (harga)",
      short: "TP10/SL10"
    },
    {
      key: "tp15sl7",
      mode: "flip",
      indicator: null,
      tpPct: 15,
      slPct: 7,
      label: "Ikuti sinyal + TP +15% \xB7 SL \u22127% (harga)",
      short: "TP15/SL7"
    },
    {
      key: "tp20sl10-flat",
      mode: "flat",
      indicator: null,
      tpPct: 20,
      slPct: 10,
      label: "Keluar ke datar + TP +20% \xB7 SL \u221210% (harga)",
      short: "TP20/SL10 + datar"
    },
    {
      key: "tp20sl10-st",
      mode: "indicator",
      indicator: "supertrend",
      tpPct: 20,
      slPct: 10,
      label: "Exit Supertrend + TP +20% \xB7 SL \u221210% (harga)",
      short: "TP20/SL10 + Exit ST"
    }
  ]
};
function exitCatalogFor(tf) {
  return [...SIGNAL_EXITS, ...TP_SL_EXITS[tf]];
}
var EXIT_CATALOG = exitCatalogFor("1d");
var FLIP_EXIT = SIGNAL_EXITS[0];
var WIDE_EXIT_CATALOG = (() => {
  const out = [];
  const tpSlPairs = [
    [10, 5],
    [15, 5],
    [15, 10],
    [20, 10],
    [20, 15],
    [25, 10],
    [25, 15],
    [30, 15],
    [30, 20],
    [50, 20]
  ];
  for (const [tp, sl] of tpSlPairs) {
    out.push({
      key: `tp${tp}sl${sl}`,
      mode: "flip",
      indicator: null,
      tpPct: tp,
      slPct: sl,
      label: `Ikuti sinyal + TP +${tp}% \xB7 SL \u2212${sl}% (harga)`,
      short: `TP${tp}/SL${sl}`,
      family: "A"
    });
  }
  out.push({ ...FLIP_EXIT, family: "B" });
  const ownExits = [
    {
      key: "own-rsi",
      ind: "rsi",
      label: "Keluar saat RSI konfigurasi sendiri berbalik arah",
      short: "Exit RSI sendiri"
    },
    {
      key: "own-macd",
      ind: "macd",
      label: "Keluar saat MACD konfigurasi sendiri berbalik arah",
      short: "Exit MACD sendiri"
    },
    {
      key: "own-supertrend",
      ind: "supertrend",
      label: "Keluar saat Supertrend konfigurasi sendiri berbalik arah",
      short: "Exit Supertrend sendiri"
    },
    {
      key: "own-ema",
      ind: "ema",
      label: "Keluar saat harga memotong EMA lambat konfigurasi sendiri",
      short: "Exit potong EMA"
    },
    {
      key: "own-bollinger",
      ind: "bollinger",
      label: "Keluar saat harga memotong garis tengah Bollinger konfigurasi sendiri",
      short: "Exit potong Bollinger"
    }
  ];
  for (const o of ownExits) {
    out.push({
      key: o.key,
      mode: "indicator",
      indicator: o.ind,
      tpPct: null,
      slPct: null,
      label: o.label,
      short: o.short,
      family: "C",
      ownVariant: true
    });
  }
  for (const act of [15, 25, 40]) {
    for (const dist of [10, 15, 20]) {
      out.push({
        key: `trail${act}x${dist}`,
        mode: "flip",
        indicator: null,
        tpPct: null,
        slPct: null,
        label: `Trailing stop: aktif di +${act}%, jarak ${dist}% dari puncak`,
        short: `Trailing ${act}/${dist}`,
        family: "D",
        trailActPct: act,
        trailDistPct: dist
      });
    }
  }
  for (const days of [7, 14, 30]) {
    out.push({
      key: `hold${days}d`,
      mode: "flip",
      indicator: null,
      tpPct: null,
      slPct: null,
      label: `Batas waktu: posisi ditutup setelah ${days} hari`,
      short: `Maks ${days} hari`,
      family: "E",
      maxHoldDays: days
    });
  }
  for (const mult of [1.5, 2, 3]) {
    out.push({
      key: `atrstop${Math.round(mult * 10)}`,
      mode: "flip",
      indicator: null,
      tpPct: null,
      slPct: null,
      label: `Stop ATR: ${fmtSpecNum(mult)}\xD7 ATR periode konfigurasi dari harga masuk`,
      short: `Stop ATR ${fmtSpecNum(mult)}\xD7`,
      family: "F",
      atrStopMult: mult
    });
  }
  return out;
})();
function wideExitsForEntry(modules) {
  const set = new Set(modules);
  return WIDE_EXIT_CATALOG.filter((e) => {
    if (e.family === "C")
      return e.indicator !== null && set.has(e.indicator);
    if (e.family === "F")
      return set.has("atr");
    return true;
  });
}
function emaSignal(closes, fast, slow, trend) {
  const n = closes.length;
  const ef = emaSeries(closes, fast);
  const es = emaSeries(closes, slow);
  const et = emaSeries(closes, trend);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const a = ef[i];
    const b = es[i];
    const t = et[i];
    const close = closes[i] ?? 0;
    if (a == null || b == null || t == null)
      continue;
    if (a > b && close > t)
      s[i] = 1;
    else if (a < b && close < t)
      s[i] = -1;
  }
  return s;
}
function rsiSignal(closes, period, lo, hi) {
  const n = closes.length;
  const rsi = rsiSeries(closes, period);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const r = rsi[i];
    if (r == null)
      continue;
    if (r < lo)
      s[i] = 1;
    else if (r > hi)
      s[i] = -1;
  }
  return s;
}
function macdSignal(closes, fast, slow, sig) {
  const n = closes.length;
  const { macd, signal } = macdSeries(closes, fast, slow, sig);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const m = macd[i];
    const g = signal[i];
    if (m == null || g == null)
      continue;
    s[i] = m > g ? 1 : m < g ? -1 : 0;
  }
  return s;
}
function bollingerSignal(closes, period, mult) {
  const n = closes.length;
  const s = new Int8Array(n);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0;i < n; i++) {
    const close = closes[i] ?? 0;
    sum += close;
    sumSq += close * close;
    if (i >= period) {
      const leaving = closes[i - period] ?? 0;
      sum -= leaving;
      sumSq -= leaving * leaving;
    }
    if (i < period - 1)
      continue;
    const mean = sum / period;
    const variance = Math.max(sumSq / period - mean * mean, 0);
    const sd = Math.sqrt(variance);
    if (close <= mean - mult * sd)
      s[i] = 1;
    else if (close >= mean + mult * sd)
      s[i] = -1;
  }
  return s;
}
function stochasticSignal(candles, closes, kPeriod, dPeriod, lo, hi) {
  const n = closes.length;
  const kArr = new Array(n).fill(null);
  for (let i = kPeriod - 1;i < n; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1;j <= i; j++) {
      const cd = candles[j];
      if (!cd)
        continue;
      hh = Math.max(hh, cd.h);
      ll = Math.min(ll, cd.l);
    }
    const close = closes[i] ?? 0;
    kArr[i] = hh === ll ? 50 : (close - ll) / (hh - ll) * 100;
  }
  const kVals = kArr.map((v) => v ?? 50);
  const dArr = smaSeries(kVals, dPeriod);
  const s = new Int8Array(n);
  for (let i = 1;i < n; i++) {
    const k = kArr[i];
    const kp = kArr[i - 1];
    const d = dArr[i];
    const dp = dArr[i - 1];
    if (k == null || kp == null || d == null || dp == null)
      continue;
    if (kp <= dp && k > d && k < lo)
      s[i] = 1;
    else if (kp >= dp && k < d && k > hi)
      s[i] = -1;
  }
  return s;
}
function adxSignal(candles, period, threshold) {
  const n = candles.length;
  const { adx, plusDi, minusDi } = adxSeries(candles, period);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const a = adx[i];
    const p = plusDi[i];
    const m = minusDi[i];
    if (a == null || p == null || m == null || a <= threshold)
      continue;
    s[i] = p > m ? 1 : p < m ? -1 : 0;
  }
  return s;
}
function atrSignal(candles, closes, period, mult) {
  const n = candles.length;
  const atr = atrSeries(candles, period);
  const mid = smaSeries(closes, 20);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const a = atr[i];
    const m = mid[i];
    const close = closes[i] ?? 0;
    if (a == null || m == null)
      continue;
    if (close > m + mult * a)
      s[i] = 1;
    else if (close < m - mult * a)
      s[i] = -1;
  }
  return s;
}
function volumeSignal(closes, volumes, mult, period = 20) {
  const n = closes.length;
  const vSma = smaSeries(volumes, period);
  const s = new Int8Array(n);
  for (let i = 1;i < n; i++) {
    const vs = vSma[i];
    const vol = volumes[i] ?? 0;
    if (vs == null || vs <= 0)
      continue;
    const up = (closes[i] ?? 0) > (closes[i - 1] ?? 0);
    const down = (closes[i] ?? 0) < (closes[i - 1] ?? 0);
    if (vol > mult * vs && up)
      s[i] = 1;
    else if (vol > mult * vs && down)
      s[i] = -1;
  }
  return s;
}
function supertrendSignal(candles, period, mult) {
  const n = candles.length;
  const st = supertrendSeries(candles, period, mult);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const v = st[i];
    if (v == null)
      continue;
    s[i] = v > 0 ? 1 : -1;
  }
  return s;
}
function buildVariantSignals(candles) {
  const closes = candles.map((c) => c.c);
  const volumes = candles.map((c) => c.v);
  const signals = new Map;
  const put = (mod, variant, s) => signals.set(`${mod}:${variant}`, s);
  put("ema", "std", emaSignal(closes, 20, 50, 200));
  put("ema", "fast", emaSignal(closes, 10, 30, 100));
  put("ema", "slow", emaSignal(closes, 30, 100, 200));
  put("rsi", "std", rsiSignal(closes, 14, 35, 65));
  put("rsi", "strict", rsiSignal(closes, 14, 30, 70));
  put("rsi", "fast", rsiSignal(closes, 7, 30, 70));
  put("macd", "std", macdSignal(closes, 12, 26, 9));
  put("macd", "fast", macdSignal(closes, 8, 21, 5));
  put("macd", "slow", macdSignal(closes, 19, 39, 9));
  put("bollinger", "std", bollingerSignal(closes, 20, 2));
  put("bollinger", "tight", bollingerSignal(closes, 20, 1.5));
  put("bollinger", "wide", bollingerSignal(closes, 20, 2.5));
  put("stochastic", "std", stochasticSignal(candles, closes, 14, 3, 30, 70));
  put("stochastic", "fast", stochasticSignal(candles, closes, 9, 3, 20, 80));
  put("stochastic", "slow", stochasticSignal(candles, closes, 21, 5, 30, 70));
  put("adx", "std", adxSignal(candles, 14, 25));
  put("adx", "sensitive", adxSignal(candles, 14, 20));
  put("adx", "strict", adxSignal(candles, 14, 30));
  put("atr", "std", atrSignal(candles, closes, 14, 1));
  put("atr", "wide", atrSignal(candles, closes, 14, 1.5));
  put("atr", "fast", atrSignal(candles, closes, 10, 1));
  put("volume", "std", volumeSignal(closes, volumes, 1.2));
  put("volume", "loose", volumeSignal(closes, volumes, 1.1));
  put("volume", "strict", volumeSignal(closes, volumes, 1.5));
  put("supertrend", "std", supertrendSignal(candles, 10, 3));
  put("supertrend", "fast", supertrendSignal(candles, 7, 2));
  put("supertrend", "slow", supertrendSignal(candles, 14, 3.5));
  return signals;
}
var LEGACY_SPECS = {
  ema: {
    std: { kind: "ema", fast: 20, slow: 50, trend: 200 },
    fast: { kind: "ema", fast: 10, slow: 30, trend: 100 },
    slow: { kind: "ema", fast: 30, slow: 100, trend: 200 }
  },
  rsi: {
    std: { kind: "rsi", period: 14, lo: 35, hi: 65 },
    strict: { kind: "rsi", period: 14, lo: 30, hi: 70 },
    fast: { kind: "rsi", period: 7, lo: 30, hi: 70 }
  },
  macd: {
    std: { kind: "macd", fast: 12, slow: 26, signal: 9 },
    fast: { kind: "macd", fast: 8, slow: 21, signal: 5 },
    slow: { kind: "macd", fast: 19, slow: 39, signal: 9 }
  },
  bollinger: {
    std: { kind: "bollinger", period: 20, mult: 2, mode: "reversi" },
    tight: { kind: "bollinger", period: 20, mult: 1.5, mode: "reversi" },
    wide: { kind: "bollinger", period: 20, mult: 2.5, mode: "reversi" }
  },
  stochastic: {
    std: { kind: "stochastic", k: 14, d: 3, lo: 30, hi: 70 },
    fast: { kind: "stochastic", k: 9, d: 3, lo: 20, hi: 80 },
    slow: { kind: "stochastic", k: 21, d: 5, lo: 30, hi: 70 }
  },
  adx: {
    std: { kind: "adx", period: 14, threshold: 25 },
    sensitive: { kind: "adx", period: 14, threshold: 20 },
    strict: { kind: "adx", period: 14, threshold: 30 }
  },
  atr: {
    std: { kind: "atr", period: 14, mult: 1 },
    wide: { kind: "atr", period: 14, mult: 1.5 },
    fast: { kind: "atr", period: 10, mult: 1 }
  },
  volume: {
    std: { kind: "volume", period: 20, mult: 1.2 },
    loose: { kind: "volume", period: 20, mult: 1.1 },
    strict: { kind: "volume", period: 20, mult: 1.5 }
  },
  supertrend: {
    std: { kind: "supertrend", period: 10, mult: 3 },
    fast: { kind: "supertrend", period: 7, mult: 2 },
    slow: { kind: "supertrend", period: 14, mult: 3.5 }
  }
};
function specKey(spec) {
  return JSON.stringify(spec);
}
function fmtSpecNum(v) {
  return String(v).replace(".", ",");
}
var GRID_VARIANTS = (() => {
  const out = {};
  const ema = [];
  for (const fast of [5, 9, 12, 20]) {
    for (const slow of [26, 50, 100, 200]) {
      ema.push({
        id: `f${fast}s${slow}`,
        params: `${fast}/${slow}`,
        spec: { kind: "ema", fast, slow, trend: 0 }
      });
    }
  }
  out.ema = ema;
  const rsi = [];
  for (const period of [7, 10, 14, 21]) {
    for (const [lo, hi] of [
      [20, 80],
      [25, 75],
      [30, 70],
      [35, 65]
    ]) {
      rsi.push({
        id: `p${period}t${lo}`,
        params: `${period} \xB7 ${lo}/${hi}`,
        spec: { kind: "rsi", period, lo, hi }
      });
    }
  }
  out.rsi = rsi;
  const macd = [];
  for (const fast of [5, 8, 12]) {
    for (const slow of [21, 26, 35]) {
      for (const signal of [5, 9]) {
        macd.push({
          id: `f${fast}s${slow}g${signal}`,
          params: `${fast}/${slow}/${signal}`,
          spec: { kind: "macd", fast, slow, signal }
        });
      }
    }
  }
  out.macd = macd;
  const bollinger = [];
  for (const period of [10, 20, 30]) {
    for (const mult of [1.5, 2, 2.5]) {
      for (const mode of ["reversi", "breakout"]) {
        bollinger.push({
          id: `p${period}d${Math.round(mult * 10)}${mode === "reversi" ? "r" : "b"}`,
          params: `${period} \xB7 ${fmtSpecNum(mult)}\u03C3 \xB7 ${mode}`,
          spec: { kind: "bollinger", period, mult, mode }
        });
      }
    }
  }
  out.bollinger = bollinger;
  const stochastic = [];
  for (const k of [5, 9, 14, 21]) {
    for (const d of [3, 5]) {
      for (const [lo, hi] of [
        [20, 80],
        [25, 75]
      ]) {
        stochastic.push({
          id: `k${k}d${d}t${lo}`,
          params: `${k}/${d} \xB7 ${lo}/${hi}`,
          spec: { kind: "stochastic", k, d, lo, hi }
        });
      }
    }
  }
  out.stochastic = stochastic;
  const adx = [];
  for (const period of [10, 14, 20]) {
    for (const threshold of [20, 25, 30]) {
      adx.push({
        id: `p${period}t${threshold}`,
        params: `${period} \xB7 ADX>${threshold}`,
        spec: { kind: "adx", period, threshold }
      });
    }
  }
  out.adx = adx;
  const atr = [];
  for (const period of [10, 14, 20]) {
    for (const mult of [1.5, 2, 3]) {
      atr.push({
        id: `p${period}m${Math.round(mult * 10)}`,
        params: `${period} \xB7 ${fmtSpecNum(mult)}\xD7ATR`,
        spec: { kind: "atr", period, mult }
      });
    }
  }
  out.atr = atr;
  const volume = [];
  for (const period of [10, 20, 30]) {
    for (const mult of [1.5, 2, 3]) {
      volume.push({
        id: `p${period}m${Math.round(mult * 10)}`,
        params: `>${fmtSpecNum(mult)}\xD7 rata-rata ${period}`,
        spec: { kind: "volume", period, mult }
      });
    }
  }
  out.volume = volume;
  const supertrend = [];
  for (const period of [7, 10, 14]) {
    for (const mult of [2, 3, 4]) {
      supertrend.push({
        id: `p${period}m${mult}`,
        params: `${period} \xB7 ${mult}\xD7`,
        spec: { kind: "supertrend", period, mult }
      });
    }
  }
  out.supertrend = supertrend;
  return out;
})();
var CORE_VARIANT_IDS = {
  ema: ["f12s50", "f20s200"],
  rsi: ["p14t30", "p7t25"],
  macd: ["f12s26g9", "f5s35g5"],
  bollinger: ["p20d20r", "p20d25b"],
  stochastic: ["k14d3t20", "k9d3t25"],
  adx: ["p14t25", "p20t20"],
  atr: ["p14m20", "p10m30"],
  volume: ["p20m20", "p10m15"],
  supertrend: ["p10m3", "p7m2"]
};
function resolveVariantSpec(mod, variantId) {
  const legacy = LEGACY_SPECS[mod][variantId];
  if (legacy)
    return legacy;
  const grid = GRID_VARIANTS[mod].find((v) => v.id === variantId);
  return grid ? grid.spec : null;
}
function variantIdsForSize(mod, size) {
  if (size <= 4)
    return GRID_VARIANTS[mod].map((v) => v.id);
  const seen = new Map;
  for (const id of [...CORE_VARIANT_IDS[mod], "std"]) {
    const spec = resolveVariantSpec(mod, id);
    if (spec)
      seen.set(specKey(spec), id);
  }
  return [...seen.values()];
}
function emaCrossSignal(closes, fast, slow) {
  const n = closes.length;
  const ef = emaSeries(closes, fast);
  const es = emaSeries(closes, slow);
  const s = new Int8Array(n);
  for (let i = 0;i < n; i++) {
    const a = ef[i];
    const b = es[i];
    if (a == null || b == null)
      continue;
    s[i] = a > b ? 1 : a < b ? -1 : 0;
  }
  return s;
}
function buildSpecSignal(spec, candles, closes, volumes) {
  switch (spec.kind) {
    case "ema":
      return spec.trend > 0 ? emaSignal(closes, spec.fast, spec.slow, spec.trend) : emaCrossSignal(closes, spec.fast, spec.slow);
    case "rsi":
      return rsiSignal(closes, spec.period, spec.lo, spec.hi);
    case "macd":
      return macdSignal(closes, spec.fast, spec.slow, spec.signal);
    case "bollinger": {
      const base = bollingerSignal(closes, spec.period, spec.mult);
      if (spec.mode === "reversi")
        return base;
      const inv = new Int8Array(base.length);
      for (let i = 0;i < base.length; i++)
        inv[i] = -(base[i] ?? 0);
      return inv;
    }
    case "stochastic":
      return stochasticSignal(candles, closes, spec.k, spec.d, spec.lo, spec.hi);
    case "adx":
      return adxSignal(candles, spec.period, spec.threshold);
    case "atr":
      return atrSignal(candles, closes, spec.period, spec.mult);
    case "volume":
      return volumeSignal(closes, volumes, spec.mult, spec.period);
    case "supertrend":
      return supertrendSignal(candles, spec.period, spec.mult);
  }
}
function makeSignalResolver(candles, prebuilt) {
  const closes = candles.map((c) => c.c);
  const volumes = candles.map((c) => c.v);
  const cache = new Map(prebuilt);
  const crossCache = new Map;
  const atrCache = new Map;
  const sigOf = (mod, variantId) => {
    const key = `${mod}:${variantId}`;
    const hit = cache.get(key);
    if (hit)
      return hit;
    const spec = resolveVariantSpec(mod, variantId);
    if (!spec)
      throw new Error(`Sinyal hilang: ${mod}:${variantId}`);
    const s = buildSpecSignal(spec, candles, closes, volumes);
    cache.set(key, s);
    return s;
  };
  const crossSigOf = (kind, param) => {
    const key = `${kind}:${param}`;
    const hit = crossCache.get(key);
    if (hit)
      return hit;
    const series = kind === "ema" ? emaSeries(closes, param) : smaSeries(closes, param);
    const s = new Int8Array(candles.length);
    for (let i = 0;i < candles.length; i++) {
      const v = series[i];
      const c = closes[i] ?? 0;
      if (v == null)
        continue;
      s[i] = c > v ? 1 : c < v ? -1 : 0;
    }
    crossCache.set(key, s);
    return s;
  };
  const atrOf = (period) => {
    const hit = atrCache.get(period);
    if (hit)
      return hit;
    const raw = atrSeries(candles, period);
    const out = new Float64Array(candles.length);
    for (let i = 0;i < candles.length; i++)
      out[i] = raw[i] ?? 0;
    atrCache.set(period, out);
    return out;
  };
  return { sigOf, crossSigOf, atrOf };
}
function resolveExitInputs(resolver, entry, exitCfg) {
  let exitSig = null;
  if (exitCfg.mode === "indicator" && exitCfg.indicator) {
    const ind = exitCfg.indicator;
    if (exitCfg.ownVariant) {
      const spec = resolveVariantSpec(ind, entry.variants[ind] ?? "std");
      if (spec?.kind === "ema") {
        exitSig = resolver.crossSigOf("ema", spec.slow);
      } else if (spec?.kind === "bollinger") {
        exitSig = resolver.crossSigOf("boll", spec.period);
      } else {
        exitSig = resolver.sigOf(ind, entry.variants[ind] ?? "std");
      }
    } else {
      exitSig = resolver.sigOf(ind, "std");
    }
  }
  let atrSeries = null;
  if (exitCfg.atrStopMult != null) {
    let period = 14;
    if (entry.modules.includes("atr")) {
      const spec = resolveVariantSpec("atr", entry.variants["atr"] ?? "std");
      if (spec?.kind === "atr")
        period = spec.period;
    }
    atrSeries = resolver.atrOf(period);
  }
  return { exitSig, atrSeries };
}
function entryKeyOf(modules, variants) {
  return modules.map((m) => `${m}:${variants[m] ?? "std"}`).join("+");
}
function yearReturn(curve, candles, year) {
  let startEq = null;
  let endEq = null;
  for (let i = 0;i < candles.length; i++) {
    const cd = candles[i];
    if (!cd)
      continue;
    const y = new Date(cd.t).getUTCFullYear();
    if (y < year)
      startEq = curve[i] ?? 1;
    if (y === year)
      endEq = curve[i] ?? 1;
    if (y > year)
      break;
  }
  if (endEq === null)
    return 0;
  const base = startEq ?? 1;
  if (base <= 0)
    return 0;
  return endEq / base - 1;
}
function buildCandleCtx(candles) {
  const n = candles.length;
  const close = new Float64Array(n);
  const high = new Float64Array(n);
  const low = new Float64Array(n);
  const priceRet = new Float64Array(n);
  const yearOf = new Int16Array(n);
  for (let i = 0;i < n; i++) {
    const cd = candles[i];
    if (!cd)
      continue;
    close[i] = cd.c;
    high[i] = cd.h;
    low[i] = cd.l;
    priceRet[i] = i > 0 ? cd.c / (candles[i - 1]?.c ?? cd.c) - 1 : 0;
    yearOf[i] = new Date(cd.t).getUTCFullYear();
  }
  const first = candles[0];
  const last = candles[n - 1];
  const yearsSpan = first && last ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01) : 1;
  return { n, close, high, low, priceRet, yearOf, yearsSpan };
}
function runCombo(cx, vote, exitCfg, exitSignal, settings, keepCurve, candles, keepTrades = false, atrSeries = null) {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const fundLev = fundingRate * lev;
  const feeLev = feeRate * lev;
  const hasTpSl = exitCfg.tpPct !== null || exitCfg.slPct !== null;
  const mode = exitCfg.mode;
  const trailAct = exitCfg.trailActPct ?? null;
  const trailDist = exitCfg.trailDistPct ?? null;
  const maxHoldCandles = exitCfg.maxHoldDays != null ? Math.max(1, Math.round(exitCfg.maxHoldDays * candlesPerDay)) : null;
  const atrStopMult = exitCfg.atrStopMult ?? null;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1;
  let entryPrice = 0;
  let entryIdx = -1;
  let trailPeakPx = 0;
  let atrStopPx = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map;
  const tradeList = [];
  let openTrade = null;
  const trackPeak = () => {
    if (equity > peak)
      peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
  };
  const closeTrade = (reason, exitIdx, exitPrice, stillOpen = false) => {
    if (entryEquity >= 0) {
      trades += 1;
      if (equity > entryEquity)
        wins += 1;
      if (keepTrades && openTrade) {
        tradeList.push({
          entryTime: openTrade.entryTime,
          exitTime: candles[exitIdx]?.t ?? openTrade.entryTime,
          side: openTrade.side,
          entryPrice,
          exitPrice,
          pnlPct: openTrade.entryEquity > 0 ? equity / openTrade.entryEquity - 1 : 0,
          cumPct: equity - 1,
          exitReason: reason,
          open: stillOpen
        });
      }
      entryEquity = -1;
      entryPrice = 0;
      entryIdx = -1;
      trailPeakPx = 0;
      atrStopPx = 0;
      openTrade = null;
    }
  };
  for (let i = 0;i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      if (pos !== 0 && entryEquity >= 0 && (hasTpSl || trailAct !== null || atrStopMult !== null)) {
        const prevClose = cx.close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const tpPrice = exitCfg.tpPct === null ? null : isLong ? entryPrice * (1 + exitCfg.tpPct / 100) : entryPrice * (1 - exitCfg.tpPct / 100);
          const slPrice = exitCfg.slPct === null ? null : isLong ? entryPrice * (1 - exitCfg.slPct / 100) : entryPrice * (1 + exitCfg.slPct / 100);
          const hitTp = tpPrice !== null && (isLong ? (cx.high[i] ?? 0) >= tpPrice : (cx.low[i] ?? 0) <= tpPrice);
          const hitSl = slPrice !== null && (isLong ? (cx.low[i] ?? 0) <= slPrice : (cx.high[i] ?? 0) >= slPrice);
          const hitAtr = atrStopPx > 0 && (isLong ? (cx.low[i] ?? 0) <= atrStopPx : (cx.high[i] ?? 0) >= atrStopPx);
          let trailStopPx = null;
          if (trailAct !== null && trailDist !== null) {
            if (isLong) {
              const hi = cx.high[i] ?? 0;
              if (hi > trailPeakPx)
                trailPeakPx = hi;
              if (entryPrice > 0 && trailPeakPx >= entryPrice * (1 + trailAct / 100)) {
                const stop = trailPeakPx * (1 - trailDist / 100);
                if ((cx.low[i] ?? 0) <= stop)
                  trailStopPx = stop;
              }
            } else {
              const lo = cx.low[i] ?? 0;
              if (trailPeakPx === 0 || lo < trailPeakPx)
                trailPeakPx = lo;
              if (entryPrice > 0 && trailPeakPx <= entryPrice * (1 - trailAct / 100)) {
                const stop = trailPeakPx * (1 + trailDist / 100);
                if ((cx.high[i] ?? 0) >= stop)
                  trailStopPx = stop;
              }
            }
          }
          if (hitSl || hitAtr || hitTp || trailStopPx !== null) {
            let exitPrice;
            let reason;
            if (hitSl) {
              exitPrice = slPrice;
              reason = "sl";
            } else if (hitAtr) {
              exitPrice = atrStopPx;
              reason = "atrstop";
            } else if (hitTp) {
              exitPrice = tpPrice;
              reason = "tp";
            } else {
              exitPrice = trailStopPx;
              reason = "trailing";
            }
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98)
              change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev;
            closeTrade(reason, i, exitPrice);
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (cx.priceRet[i] ?? 0) - fundLev;
        if (change < -0.98)
          change = -0.98;
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    trackPeak();
    const voteTarget = vote[i] ?? 0;
    let target;
    if (mode === "flat") {
      target = pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSignal ? exitSignal[i] ?? 0 : 0;
      if (pos !== 0 && (pos > 0 && es < 0 || pos < 0 && es > 0)) {
        target = 0;
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos;
      }
    } else {
      target = voteTarget;
    }
    let maxHoldFired = false;
    if (maxHoldCandles !== null && pos !== 0 && entryIdx >= 0 && i - entryIdx >= maxHoldCandles) {
      target = 0;
      maxHoldFired = true;
    }
    if (i < n - 1 && target !== pos) {
      const units = Math.abs(target - pos);
      equity *= 1 - feeLev * units;
      if (pos !== 0) {
        closeTrade(maxHoldFired ? "maxhold" : mode === "flat" ? "flat" : mode === "indicator" ? "indicator" : "signal", i, cx.close[i] ?? 0);
      }
      if (target !== 0) {
        entryEquity = equity;
        entryPrice = cx.close[i] ?? 0;
        entryIdx = i;
        trailPeakPx = entryPrice;
        if (atrStopMult !== null && atrSeries) {
          const a = atrSeries[i] ?? 0;
          atrStopPx = a > 0 ? target > 0 ? entryPrice - atrStopMult * a : entryPrice + atrStopMult * a : 0;
        }
        openTrade = {
          entryTime: candles[i]?.t ?? 0,
          side: target > 0 ? "long" : "short",
          entryEquity: equity
        };
      }
      pos = target;
      trackPeak();
    }
    if (eqCurve)
      eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
  }
  if (pos !== 0)
    closeTrade("end", n - 1, cx.close[n - 1] ?? 0, true);
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0)
      sharpe = retMean / sd * Math.sqrt(365 * candlesPerDay);
  }
  const yearRet = (year) => {
    const end = yearEndEq.get(year);
    if (end === undefined)
      return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0)
      return 0;
    return end / base - 1;
  };
  let curve = [];
  if (keepCurve && eqCurve) {
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0;i < n; i += step) {
      const cd = candles[i];
      if (cd)
        curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd)
      curve.push({ t: lastCd.t, v: equity });
  }
  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList
  };
}
function buildDailyGate(daily, intraday) {
  const closes = daily.map((c) => c.c);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const { adx } = adxSeries(daily, 14);
  const regime = new Int8Array(daily.length);
  for (let j = 0;j < daily.length; j++) {
    const e20 = ema20[j];
    const e50 = ema50[j];
    const a = adx[j];
    const close = closes[j] ?? 0;
    if (e20 == null || e50 == null || a == null || a <= 20)
      continue;
    if (close > e50 && e20 > e50)
      regime[j] = 1;
    else if (close < e50 && e20 < e50)
      regime[j] = -1;
  }
  const gate = new Int8Array(intraday.length);
  let j = -1;
  for (let i = 0;i < intraday.length; i++) {
    const cd = intraday[i];
    if (!cd)
      continue;
    const day = Math.floor(cd.t / DAY_MS);
    while (j + 1 < daily.length) {
      const next = daily[j + 1];
      if (!next || Math.floor(next.t / DAY_MS) >= day)
        break;
      j += 1;
    }
    gate[i] = j >= 0 ? regime[j] ?? 0 : 0;
  }
  return gate;
}
function runComboSelective(cx, vote, exitCfg, exitSignal, settings, keepCurve, candles, gate, maxPerDay, keepTrades = false) {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const fundLev = fundingRate * lev;
  const feeLev = feeRate * lev;
  const hasTpSl = exitCfg.tpPct !== null || exitCfg.slPct !== null;
  const mode = exitCfg.mode;
  const dayKey = new Int32Array(n);
  for (let i = 0;i < n; i++) {
    dayKey[i] = Math.floor((candles[i]?.t ?? 0) / DAY_MS);
  }
  const entriesByDay = new Map;
  const capHitDays = new Set;
  let totalEntries = 0;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1;
  let entryPrice = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map;
  const tradeList = [];
  let openTrade = null;
  const trackPeak = () => {
    if (equity > peak)
      peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
  };
  const closeTrade = (reason, exitIdx, exitPrice, stillOpen = false) => {
    if (entryEquity >= 0) {
      trades += 1;
      if (equity > entryEquity)
        wins += 1;
      if (keepTrades && openTrade) {
        tradeList.push({
          entryTime: openTrade.entryTime,
          exitTime: candles[exitIdx]?.t ?? openTrade.entryTime,
          side: openTrade.side,
          entryPrice,
          exitPrice,
          pnlPct: openTrade.entryEquity > 0 ? equity / openTrade.entryEquity - 1 : 0,
          cumPct: equity - 1,
          exitReason: reason,
          open: stillOpen
        });
      }
      entryEquity = -1;
      entryPrice = 0;
      openTrade = null;
    }
  };
  for (let i = 0;i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      if (pos !== 0 && entryEquity >= 0 && hasTpSl) {
        const prevClose = cx.close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const tpPrice = exitCfg.tpPct === null ? null : isLong ? entryPrice * (1 + exitCfg.tpPct / 100) : entryPrice * (1 - exitCfg.tpPct / 100);
          const slPrice = exitCfg.slPct === null ? null : isLong ? entryPrice * (1 - exitCfg.slPct / 100) : entryPrice * (1 + exitCfg.slPct / 100);
          const hitTp = tpPrice !== null && (isLong ? (cx.high[i] ?? 0) >= tpPrice : (cx.low[i] ?? 0) <= tpPrice);
          const hitSl = slPrice !== null && (isLong ? (cx.low[i] ?? 0) <= slPrice : (cx.high[i] ?? 0) >= slPrice);
          if (hitTp || hitSl) {
            const exitPrice = hitSl ? slPrice : tpPrice;
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98)
              change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev;
            closeTrade(hitSl ? "sl" : "tp", i, exitPrice);
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (cx.priceRet[i] ?? 0) - fundLev;
        if (change < -0.98)
          change = -0.98;
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    trackPeak();
    const voteTarget = vote[i] ?? 0;
    let target;
    if (mode === "flat") {
      target = pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSignal ? exitSignal[i] ?? 0 : 0;
      if (pos !== 0 && (pos > 0 && es < 0 || pos < 0 && es > 0)) {
        target = 0;
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos;
      }
    } else {
      target = voteTarget;
    }
    const g = gate[i] ?? 0;
    if (g === 0)
      target = 0;
    else if (target !== 0 && target !== g)
      target = 0;
    if (i < n - 1 && target !== pos) {
      if (target !== 0) {
        const day = dayKey[i + 1] ?? dayKey[i] ?? 0;
        const used = entriesByDay.get(day) ?? 0;
        if (used >= maxPerDay) {
          capHitDays.add(day);
          target = 0;
        } else {
          entriesByDay.set(day, used + 1);
          totalEntries += 1;
        }
      }
      if (target !== pos) {
        const units = Math.abs(target - pos);
        equity *= 1 - feeLev * units;
        if (pos !== 0) {
          closeTrade(mode === "flat" ? "flat" : mode === "indicator" ? "indicator" : "signal", i, cx.close[i] ?? 0);
        }
        if (target !== 0) {
          entryEquity = equity;
          entryPrice = cx.close[i] ?? 0;
          openTrade = {
            entryTime: candles[i]?.t ?? 0,
            side: target > 0 ? "long" : "short",
            entryEquity: equity
          };
        }
        pos = target;
        trackPeak();
      }
    }
    if (eqCurve)
      eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
  }
  if (pos !== 0)
    closeTrade("end", n - 1, cx.close[n - 1] ?? 0, true);
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0)
      sharpe = retMean / sd * Math.sqrt(365 * candlesPerDay);
  }
  const yearRet = (year) => {
    const end = yearEndEq.get(year);
    if (end === undefined)
      return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0)
      return 0;
    return end / base - 1;
  };
  let curve = [];
  if (keepCurve && eqCurve) {
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0;i < n; i += step) {
      const cd = candles[i];
      if (cd)
        curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd)
      curve.push({ t: lastCd.t, v: equity });
  }
  const allDays = new Set;
  const openDays = new Set;
  for (let i = 0;i < n; i++) {
    const d = dayKey[i] ?? 0;
    allDays.add(d);
    if ((gate[i] ?? 0) !== 0)
      openDays.add(d);
  }
  let maxEntriesInDay = 0;
  for (const v of entriesByDay.values())
    if (v > maxEntriesInDay)
      maxEntriesInDay = v;
  const totalDays = allDays.size;
  const tradingDays = entriesByDay.size;
  const stats = {
    totalDays,
    tradingDays,
    flatDays: Math.max(totalDays - tradingDays, 0),
    gateBlockedDays: totalDays - openDays.size,
    totalEntries,
    avgEntriesPerDay: totalDays > 0 ? totalEntries / totalDays : 0,
    maxEntriesInDay,
    capHitDays: capHitDays.size
  };
  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList,
    stats
  };
}
function runBenchmark(candles) {
  const n = candles.length;
  const firstClose = candles[0]?.c ?? 1;
  const curveArr = candles.map((cd) => cd.c / firstClose);
  let peak = 1;
  let maxDd = 0;
  for (const v of curveArr) {
    if (v > peak)
      peak = v;
    if (peak > 0)
      maxDd = Math.min(maxDd, v / peak - 1);
  }
  const finalEquity = curveArr[n - 1] ?? 1;
  const first = candles[0];
  const last = candles[n - 1];
  const years = first && last ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01) : 1;
  const step = Math.max(1, Math.floor(n / 400));
  const curve = [];
  for (let i = 0;i < n; i += step) {
    const cd = candles[i];
    if (cd)
      curve.push({ t: cd.t, v: curveArr[i] ?? 1 });
  }
  if (last)
    curve.push({ t: last.t, v: finalEquity });
  return {
    totalReturn: finalEquity - 1,
    apr: finalEquity > 0 ? Math.pow(finalEquity, 1 / years) - 1 : -1,
    ret2023: yearReturn(curveArr, candles, 2023),
    ret2024: yearReturn(curveArr, candles, 2024),
    ret2025: yearReturn(curveArr, candles, 2025),
    ret2026: yearReturn(curveArr, candles, 2026),
    maxDrawdown: maxDd,
    curve
  };
}
function fmtPctId(v) {
  return String(Math.round(v * 100) / 100).replace(".", ",");
}
function gridConfig(spacingPct, rangePct) {
  const maxLots = Math.max(2, Math.round(rangePct / spacingPct));
  const range = Math.round(maxLots * spacingPct * 10) / 10;
  return {
    key: `grid-${spacingPct}-${rangePct}`,
    spacingPct,
    rangePct: range,
    maxLots,
    label: `Grid jarak ${fmtPctId(spacingPct)}% \xB7 rentang \xB1${fmtPctId(range)}% (${maxLots} tingkat)`,
    short: `Grid ${fmtPctId(spacingPct)}%/\xB1${fmtPctId(range)}%`
  };
}
var GRID_CATALOG = [
  gridConfig(0.5, 10),
  gridConfig(0.5, 20),
  gridConfig(1, 10),
  gridConfig(1, 20),
  gridConfig(1, 30),
  gridConfig(2, 20),
  gridConfig(2, 40),
  gridConfig(3, 30),
  gridConfig(5, 50),
  gridConfig(5, 100),
  gridConfig(10, 50),
  gridConfig(10, 100)
];
function basisConfig(thresholdPct, maxHoldHours) {
  const days = maxHoldHours / 24;
  const holdLabel = days >= 1 ? `${days} hari` : `${maxHoldHours} jam`;
  return {
    key: `basis-${thresholdPct}-${maxHoldHours}`,
    thresholdPct,
    maxHoldHours,
    label: thresholdPct === 0 ? `Basis selalu short selama funding positif \xB7 tahan maks ${holdLabel}` : `Basis funding \u2265 ${fmtPctId(thresholdPct)}%/8 jam \xB7 tahan maks ${holdLabel}`,
    short: thresholdPct === 0 ? `Basis selalu \xB7 ${holdLabel}` : `Basis \u2265${fmtPctId(thresholdPct)}% \xB7 ${holdLabel}`
  };
}
var BASIS_CATALOG = [
  basisConfig(0, 72),
  basisConfig(0, 168),
  basisConfig(0, 720),
  basisConfig(0.03, 72),
  basisConfig(0.03, 168),
  basisConfig(0.03, 720),
  basisConfig(0.05, 72),
  basisConfig(0.05, 168),
  basisConfig(0.05, 720),
  basisConfig(0.1, 72),
  basisConfig(0.1, 168),
  basisConfig(0.1, 720)
];
function familyMetrics(cx, candles, settings, equity, maxDd, wins, trades, retMean, retM2, retCount, eqCurve, yearEndEq, stats, tradeList = []) {
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0)
      sharpe = retMean / sd * Math.sqrt(365 * candlesPerDay);
  }
  const yearRet = (year) => {
    const end = yearEndEq.get(year);
    if (end === undefined)
      return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0)
      return 0;
    return end / base - 1;
  };
  let curve = [];
  if (eqCurve) {
    const n = cx.n;
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0;i < n; i += step) {
      const cd = candles[i];
      if (cd)
        curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd)
      curve.push({ t: lastCd.t, v: equity });
  }
  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList,
    stats
  };
}
function runGrid(cx, candles, cfg, settings, keepCurve, keepTrades = false) {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const logStep = Math.log(1 + cfg.spacingPct / 100);
  const stats = {
    fills: 0,
    buys: 0,
    sells: 0,
    reanchors: 0,
    openLots: 0
  };
  let anchor = cx.close[0] ?? 0;
  let cash = 1;
  let quotePerLot = lev / cfg.maxLots;
  const lotsByLevel = new Map;
  const tradeList = [];
  let totalLots = 0;
  let totalQty = 0;
  let curLevel = 0;
  let equity = 1;
  let peak = 1;
  let maxDd = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map;
  if (eqCurve)
    eqCurve[0] = 1;
  const levelOf = (price) => anchor > 0 && price > 0 ? Math.round(Math.log(price / anchor) / logStep) : 0;
  const priceAt = (level) => anchor * Math.exp(level * logStep);
  let ruined = false;
  for (let i = 1;i < n; i++) {
    const price = cx.close[i] ?? 0;
    const prevEq = equity;
    const freshTrades = [];
    if (price > 0 && anchor > 0) {
      if (totalQty > 0 && fundingRate > 0) {
        cash -= totalQty * price * fundingRate;
      }
      const target = levelOf(price);
      while (curLevel < target) {
        const m = curLevel + 1;
        const lot = lotsByLevel.get(m - 1);
        if (lot) {
          const netIn = lot.qty * priceAt(m) * (1 - feeRate);
          cash += netIn;
          totalQty -= lot.qty;
          totalLots -= 1;
          lotsByLevel.delete(m - 1);
          trades += 1;
          if (netIn > lot.cost)
            wins += 1;
          if (keepTrades) {
            freshTrades.push({
              entryTime: lot.buyT,
              exitTime: candles[i]?.t ?? lot.buyT,
              side: "lot",
              entryPrice: priceAt(m - 1),
              exitPrice: priceAt(m),
              pnlPct: lot.cost > 0 ? netIn / lot.cost - 1 : 0,
              cumPct: 0,
              exitReason: "grid",
              open: false
            });
          }
          stats.fills = (stats.fills ?? 0) + 1;
          stats.sells = (stats.sells ?? 0) + 1;
        }
        curLevel = m;
      }
      while (curLevel > target) {
        const m = curLevel - 1;
        const buyPrice = priceAt(m);
        const cost = quotePerLot * (1 + feeRate);
        if (!lotsByLevel.has(m) && totalLots < cfg.maxLots && buyPrice > 0 && cash >= cost) {
          cash -= cost;
          const qty = quotePerLot / buyPrice;
          lotsByLevel.set(m, { qty, cost, buyT: candles[i]?.t ?? 0 });
          totalQty += qty;
          totalLots += 1;
          stats.fills = (stats.fills ?? 0) + 1;
          stats.buys = (stats.buys ?? 0) + 1;
        }
        curLevel = m;
      }
      equity = cash + totalQty * price;
      if (keepTrades) {
        for (const t of freshTrades) {
          t.cumPct = equity - 1;
          tradeList.push(t);
        }
      }
      if (target > cfg.maxLots && totalLots === 0 && equity > 0) {
        anchor = price;
        curLevel = 0;
        quotePerLot = equity * lev / cfg.maxLots;
        stats.reanchors = (stats.reanchors ?? 0) + 1;
      }
      if (equity <= 0) {
        equity = 0;
        ruined = true;
      }
    }
    if (equity > peak)
      peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
    const r = prevEq > 0 ? equity / prevEq - 1 : 0;
    retCount += 1;
    const delta = r - retMean;
    retMean += delta / retCount;
    retM2 += delta * (r - retMean);
    if (eqCurve)
      eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
    if (ruined) {
      for (let j = i + 1;j < n; j++) {
        if (eqCurve)
          eqCurve[j] = 0;
        const yj = cx.yearOf[j] ?? 0;
        if (j === n - 1 || (cx.yearOf[j + 1] ?? 0) !== yj)
          yearEndEq.set(yj, 0);
      }
      break;
    }
  }
  stats.openLots = totalLots;
  return familyMetrics(cx, candles, settings, equity, maxDd, wins, trades, retMean, retM2, retCount, eqCurve, yearEndEq, stats, tradeList);
}
async function fetchFundingRates(fetchCsv, coin) {
  const base = "https://data.binance.vision/data/futures/um";
  const sym = coin.binanceSymbol;
  const byTime = new Map;
  const parse = (text) => {
    for (const line of text.split(`
`)) {
      if (!line)
        continue;
      const p = line.split(",");
      const t = Number(p[0]);
      const rate = Number(p[2]);
      if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(rate))
        continue;
      byTime.set(t, rate);
    }
  };
  const now = new Date;
  const months = [];
  const startDate = new Date(coin.startMs);
  const monthCur = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
  const currentMonthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  while (monthCur.getTime() < currentMonthStart) {
    months.push(`${monthCur.getUTCFullYear()}-${String(monthCur.getUTCMonth() + 1).padStart(2, "0")}`);
    monthCur.setUTCMonth(monthCur.getUTCMonth() + 1);
  }
  await mapPool(months, 6, async (ym) => {
    const csv = await fetchCsv(`${base}/monthly/fundingRate/${sym}/${sym}-fundingRate-${ym}.zip`);
    if (csv)
      parse(csv);
  });
  const days = [];
  const dayCur = new Date(currentMonthStart);
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  while (dayCur.getTime() < todayStart) {
    days.push(dayCur.toISOString().slice(0, 10));
    dayCur.setUTCDate(dayCur.getUTCDate() + 1);
  }
  await mapPool(days, 6, async (d) => {
    const csv = await fetchCsv(`${base}/daily/fundingRate/${sym}/${sym}-fundingRate-${d}.zip`);
    if (csv)
      parse(csv);
  });
  return [...byTime.entries()].map(([t, rate]) => ({ t, rate })).sort((a, b) => a.t - b.t);
}
function runBasis(cx, candles, funding, cfg, settings, keepCurve, keepTrades = false) {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const candleMs = DAY_MS / candlesPerDay;
  const lev = settings.leverage;
  const threshold = cfg.thresholdPct / 100;
  const exitThreshold = threshold / 2;
  const maxHoldCandles = Math.max(1, Math.round(cfg.maxHoldHours * 3600000 / candleMs));
  const windowCandles = Math.max(1, Math.round(DAY_MS / candleMs));
  const fundAt = new Float64Array(n);
  {
    let p = 0;
    for (let i = 0;i < n; i++) {
      const start = i === 0 ? (candles[0]?.t ?? 0) - candleMs : candles[i - 1]?.t ?? 0;
      const end = candles[i]?.t ?? 0;
      let sum = 0;
      while (p < funding.length && (funding[p]?.t ?? Infinity) <= end) {
        const f = funding[p];
        if (f && f.t > start)
          sum += f.rate;
        p += 1;
      }
      fundAt[i] = sum;
    }
  }
  const prefix = new Float64Array(n + 1);
  for (let i = 0;i < n; i++)
    prefix[i + 1] = (prefix[i] ?? 0) + (fundAt[i] ?? 0);
  const trailingAvg8h = (i) => {
    const from = Math.max(0, i - windowCandles + 1);
    return ((prefix[i + 1] ?? 0) - (prefix[from] ?? 0)) / 3;
  };
  let equity = 1;
  let inPos = false;
  let heldCandles = 0;
  let entryEquity = -1;
  const tradeList = [];
  let openPos = null;
  let wins = 0;
  let trades = 0;
  let peak = 1;
  let maxDd = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  let fundingCollected = 0;
  let candlesInPos = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map;
  for (let i = 0;i < n; i++) {
    const prevEq = equity;
    if (i > 0 && inPos) {
      const f = (fundAt[i] ?? 0) * lev;
      fundingCollected += f;
      equity *= 1 + f;
      if (equity < 0.01)
        equity = 0.01;
      heldCandles += 1;
      candlesInPos += 1;
    }
    if (i < n - 1) {
      const avg = trailingAvg8h(i);
      if (!inPos && avg >= threshold && avg > 0) {
        equity *= 1 - 2 * feeRate * lev;
        inPos = true;
        heldCandles = 0;
        entryEquity = equity;
        openPos = {
          entryTime: candles[i]?.t ?? 0,
          entryPrice: cx.close[i] ?? 0
        };
      } else if (inPos && (avg < exitThreshold || heldCandles >= maxHoldCandles)) {
        equity *= 1 - 2 * feeRate * lev;
        inPos = false;
        trades += 1;
        if (entryEquity >= 0 && equity > entryEquity)
          wins += 1;
        if (keepTrades && openPos && entryEquity >= 0) {
          tradeList.push({
            entryTime: openPos.entryTime,
            exitTime: candles[i]?.t ?? openPos.entryTime,
            side: "basis",
            entryPrice: openPos.entryPrice,
            exitPrice: cx.close[i] ?? 0,
            pnlPct: entryEquity > 0 ? equity / entryEquity - 1 : 0,
            cumPct: equity - 1,
            exitReason: heldCandles >= maxHoldCandles ? "maxhold" : "funding",
            open: false
          });
        }
        entryEquity = -1;
        openPos = null;
      }
    }
    if (i > 0) {
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    if (equity > peak)
      peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
    if (eqCurve)
      eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
  }
  if (inPos) {
    trades += 1;
    if (entryEquity >= 0 && equity > entryEquity)
      wins += 1;
    if (keepTrades && openPos) {
      const lastCd = candles[n - 1];
      tradeList.push({
        entryTime: openPos.entryTime,
        exitTime: lastCd?.t ?? openPos.entryTime,
        side: "basis",
        entryPrice: openPos.entryPrice,
        exitPrice: lastCd?.c ?? 0,
        pnlPct: entryEquity > 0 ? equity / entryEquity - 1 : 0,
        cumPct: equity - 1,
        exitReason: "end",
        open: true
      });
    }
  }
  return familyMetrics(cx, candles, settings, equity, maxDd, wins, trades, retMean, retM2, retCount, eqCurve, yearEndEq, {
    fundingCollected,
    positionTimePct: n > 0 ? candlesInPos / n : 0
  }, tradeList);
}
var PORTFOLIO_PRESETS = [
  {
    key: "seimbang",
    label: "Seimbang \u2014 modal dibagi rata ke tiga mesin",
    weights: { basis: 1 / 3, grid: 1 / 3, trend: 1 / 3 }
  },
  {
    key: "basis-berat",
    label: "Basis berat \u2014 penghasilan funding jadi jangkar (50%)",
    weights: { basis: 0.5, grid: 0.25, trend: 0.25 }
  },
  {
    key: "grid-berat",
    label: "Grid berat \u2014 panen osilasi jadi jangkar (50%)",
    weights: { basis: 0.25, grid: 0.5, trend: 0.25 }
  },
  {
    key: "tren-berat",
    label: "Tren berat \u2014 mesin arah jadi jangkar (50%)",
    weights: { basis: 0.25, grid: 0.25, trend: 0.5 }
  }
];
function combineLegSeries(cx, candles, settings, parts, totalTrades) {
  const n = cx.n;
  const combined = new Float64Array(n);
  let peak = 1;
  let maxDd = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const yearEndEq = new Map;
  for (let i = 0;i < n; i++) {
    let v = 0;
    for (const p of parts)
      v += p.weight * (p.series[i] ?? 0);
    combined[i] = v;
    if (v > peak)
      peak = v;
    if (peak > 0) {
      const dd = v / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
    if (i > 0) {
      const prev = combined[i - 1] ?? 0;
      const r = prev > 0 ? v / prev - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, v);
  }
  return familyMetrics(cx, candles, settings, combined[n - 1] ?? 1, maxDd, 0, totalTrades, retMean, retM2, retCount, combined, yearEndEq, {});
}
function stdVariants() {
  const rec = {};
  for (const m of MODULE_IDS)
    rec[m] = "std";
  return rec;
}
function makeEntry(modules, variants) {
  return { modules, variants, entryKey: entryKeyOf(modules, variants) };
}
function makeEvaluator(cx, variantSignals, candles, settings, resolver) {
  const evaluated = new Map;
  const sigOf = (mod, variant) => {
    const s = variantSignals.get(`${mod}:${variant}`);
    if (!s)
      throw new Error(`Sinyal hilang: ${mod}:${variant}`);
    return s;
  };
  const voteCache = new Map;
  const voteOf = (entry) => {
    const hit = voteCache.get(entry.entryKey);
    if (hit)
      return hit;
    const sigs = entry.modules.map((m) => sigOf(m, entry.variants[m] ?? "std"));
    const vote = new Int8Array(cx.n);
    for (let i = 0;i < cx.n; i++) {
      let sum = 0;
      for (const sg of sigs)
        sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    voteCache.set(entry.entryKey, vote);
    return vote;
  };
  const evalVote = (key, vote, exitCfg, entry) => {
    const fullKey = `${key}|${exitCfg.key}`;
    const cached = evaluated.get(fullKey);
    if (cached)
      return cached;
    let exitSig = null;
    let atrSeries = null;
    if (resolver) {
      const inputs = resolveExitInputs(resolver, entry, exitCfg);
      exitSig = inputs.exitSig;
      atrSeries = inputs.atrSeries;
    } else if (exitCfg.mode === "indicator" && exitCfg.indicator) {
      exitSig = sigOf(exitCfg.indicator, "std");
    }
    const m = runCombo(cx, vote, exitCfg, exitSig, settings, false, candles, false, atrSeries);
    const full = {
      comboKey: fullKey,
      modules: entry.modules,
      variants: entry.variants,
      exit: exitCfg,
      ...m
    };
    evaluated.set(fullKey, full);
    return full;
  };
  const evalEntry = (entry, exitCfg) => evalVote(entry.entryKey, voteOf(entry), exitCfg, entry);
  return { sigOf, voteOf, evaluated, evalEntry, evalVote };
}
function allSubsetsOf(mods) {
  const out = [];
  const total = 1 << mods.length;
  for (let mask = 1;mask < total; mask++) {
    const sub = [];
    for (let b = 0;b < mods.length; b++) {
      if (mask & 1 << b) {
        const id = mods[b];
        if (id)
          sub.push(id);
      }
    }
    out.push(sub);
  }
  return out;
}
function variantAssignments(mods) {
  let assignments = [{}];
  for (const m of mods) {
    const next = [];
    for (const a of assignments) {
      for (const v of VARIANT_CATALOG[m]) {
        next.push({ ...a, [m]: v.id });
      }
    }
    assignments = next;
  }
  return assignments;
}
function stageAEntries() {
  const out = [];
  for (const mods of allSubsetsOf(MODULE_IDS)) {
    if (mods.length <= 2) {
      for (const a of variantAssignments(mods)) {
        out.push(makeEntry(mods, { ...stdVariants(), ...a }));
      }
    } else {
      out.push(makeEntry(mods, stdVariants()));
    }
  }
  return out;
}
function runStagedSearch(ev, exitCatalog) {
  let stageA = 0;
  {
    const before = ev.evaluated.size;
    for (const entry of stageAEntries())
      ev.evalEntry(entry, FLIP_EXIT);
    stageA = ev.evaluated.size - before;
  }
  const stageBTop = 30;
  const stageCTop = 20;
  let stageB = 0;
  {
    const bestPerSet = new Map;
    for (const c of ev.evaluated.values()) {
      const setKey = c.modules.join("+");
      const cur = bestPerSet.get(setKey);
      if (!cur || c.apr > cur.apr)
        bestPerSet.set(setKey, c);
    }
    const topSets = [...bestPerSet.values()].sort((a, b) => b.apr - a.apr).slice(0, stageBTop);
    for (const seed of topSets) {
      const mods = seed.modules;
      const before = ev.evaluated.size;
      const fullCross = Math.pow(3, mods.length);
      if (fullCross <= 243) {
        for (const a of variantAssignments(mods)) {
          ev.evalEntry(makeEntry(mods, { ...stdVariants(), ...a }), FLIP_EXIT);
        }
      } else {
        let current = { ...seed.variants };
        let currentBest = ev.evalEntry(makeEntry(mods, { ...stdVariants(), ...current }), FLIP_EXIT);
        for (let pass = 0;pass < 3; pass++) {
          let improved = false;
          for (const m of mods) {
            for (const v of VARIANT_CATALOG[m]) {
              if (v.id === (current[m] ?? "std"))
                continue;
              const trial = { ...current, [m]: v.id };
              const res = ev.evalEntry(makeEntry(mods, { ...stdVariants(), ...trial }), FLIP_EXIT);
              if (res.apr > currentBest.apr) {
                current = trial;
                currentBest = res;
                improved = true;
              }
            }
          }
          if (!improved)
            break;
        }
      }
      stageB += ev.evaluated.size - before;
    }
  }
  let stageC = 0;
  {
    const bestEntries = [...ev.evaluated.values()].sort((a, b) => b.apr - a.apr).slice(0, stageCTop);
    for (const seed of bestEntries) {
      const before = ev.evaluated.size;
      const entry = makeEntry(seed.modules, seed.variants);
      for (const exitCfg of exitCatalog) {
        if (exitCfg.key === FLIP_EXIT.key)
          continue;
        ev.evalEntry(entry, exitCfg);
      }
      stageC += ev.evaluated.size - before;
    }
  }
  return { stageA, stageB, stageC };
}
var VARIANT_IDS_BY_SIZE = (() => {
  const out = {};
  for (let size = 1;size <= 9; size++) {
    const rec = {};
    for (const m of MODULE_IDS)
      rec[m] = variantIdsForSize(m, size);
    out[size] = rec;
  }
  return out;
})();
function combinationsOf(mods, k) {
  const out = [];
  const idx = [];
  const walk = (start) => {
    if (idx.length === k) {
      out.push(idx.map((i) => mods[i]));
      return;
    }
    for (let i = start;i < mods.length; i++) {
      idx.push(i);
      walk(i + 1);
      idx.pop();
    }
  };
  walk(0);
  return out;
}
var GEN_META = (() => {
  const sizes = [{ subsets: [], entries: 0 }];
  let totalEntries = 0;
  for (let size = 1;size <= 9; size++) {
    const subsets = combinationsOf(MODULE_IDS, size).map((modules) => {
      const radices = modules.map((m) => VARIANT_IDS_BY_SIZE[size][m].length);
      const tupleCount = radices.reduce((a, b) => a * b, 1);
      return {
        modules,
        radices,
        tupleCount,
        exits: wideExitsForEntry(modules)
      };
    });
    const entries = subsets.reduce((a, s) => a + s.tupleCount, 0);
    sizes.push({ subsets, entries });
    totalEntries += entries;
  }
  return { sizes, totalEntries };
})();
function categoryOfSize(size) {
  return size >= 5 ? 5 : size;
}
function widePlanCounts() {
  const perCategory = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0
  };
  let totalPairs = 0;
  for (let size = 1;size <= 9; size++) {
    const cat = String(categoryOfSize(size));
    const sizeMeta = GEN_META.sizes[size];
    if (!sizeMeta)
      continue;
    for (const sub of sizeMeta.subsets) {
      const pairs = sub.tupleCount * sub.exits.length;
      perCategory[cat] = (perCategory[cat] ?? 0) + pairs;
      totalPairs += pairs;
    }
  }
  return { perCategory, totalPairs, totalEntries: GEN_META.totalEntries };
}
function wideStateAt(index) {
  let rem = index;
  for (let size = 1;size <= 9; size++) {
    const sizeMeta = GEN_META.sizes[size];
    if (!sizeMeta)
      continue;
    if (rem >= sizeMeta.entries) {
      rem -= sizeMeta.entries;
      continue;
    }
    for (let s = 0;s < sizeMeta.subsets.length; s++) {
      const sub = sizeMeta.subsets[s];
      if (!sub)
        continue;
      if (rem >= sub.tupleCount) {
        rem -= sub.tupleCount;
        continue;
      }
      const digits = new Array(sub.radices.length).fill(0);
      for (let j = sub.radices.length - 1;j >= 0; j--) {
        const radix = sub.radices[j] ?? 1;
        digits[j] = rem % radix;
        rem = Math.floor(rem / radix);
      }
      return { size, subsetIdx: s, digits, index, done: false };
    }
  }
  return { size: 9, subsetIdx: 0, digits: [], index, done: true };
}
function wideEntryFromState(st) {
  const sizeMeta = GEN_META.sizes[st.size];
  const sub = sizeMeta?.subsets[st.subsetIdx];
  if (!sub)
    throw new Error("Generator wide: subset hilang.");
  const ids = VARIANT_IDS_BY_SIZE[st.size];
  const variants = {};
  sub.modules.forEach((m, j) => {
    const list = ids[m];
    variants[m] = list[st.digits[j] ?? 0] ?? list[0] ?? "std";
  });
  return {
    index: st.index,
    size: st.size,
    modules: sub.modules,
    variants,
    exits: sub.exits
  };
}
function wideStateAdvance(st) {
  st.index += 1;
  const sizeMeta = GEN_META.sizes[st.size];
  const sub = sizeMeta?.subsets[st.subsetIdx];
  if (!sub) {
    st.done = true;
    return;
  }
  for (let j = st.digits.length - 1;j >= 0; j--) {
    st.digits[j] = (st.digits[j] ?? 0) + 1;
    if ((st.digits[j] ?? 0) < (sub.radices[j] ?? 1))
      return;
    st.digits[j] = 0;
  }
  st.subsetIdx += 1;
  if (sizeMeta && st.subsetIdx < sizeMeta.subsets.length) {
    const next = sizeMeta.subsets[st.subsetIdx];
    st.digits = new Array(next?.radices.length ?? 0).fill(0);
    return;
  }
  st.size += 1;
  st.subsetIdx = 0;
  if (st.size > 9) {
    st.done = true;
    return;
  }
  const nextMeta = GEN_META.sizes[st.size];
  const first = nextMeta?.subsets[0];
  st.digits = new Array(first?.radices.length ?? 0).fill(0);
}
function buildWideCtx(candles, end, candlesPerDay) {
  const n = Math.min(end, candles.length);
  const close = new Float64Array(n);
  const high = new Float64Array(n);
  const low = new Float64Array(n);
  const priceRet = new Float64Array(n);
  const isYearEnd = new Uint8Array(n);
  const yearIdx = new Int8Array(n).fill(-1);
  for (let i = 0;i < n; i++) {
    const cd = candles[i];
    if (!cd)
      continue;
    close[i] = cd.c;
    high[i] = cd.h;
    low[i] = cd.l;
    priceRet[i] = i > 0 ? cd.c / (candles[i - 1]?.c ?? cd.c) - 1 : 0;
    const y = new Date(cd.t).getUTCFullYear();
    yearIdx[i] = y >= 2023 && y <= 2026 ? y - 2023 : -1;
    const next = candles[i + 1];
    if (i === n - 1 || !next || new Date(next.t).getUTCFullYear() !== y) {
      isYearEnd[i] = 1;
    }
  }
  const first = candles[0];
  const last = candles[n - 1];
  const yearsSpan = first && last ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01) : 1;
  return {
    n,
    close,
    high,
    low,
    priceRet,
    isYearEnd,
    yearIdx,
    yearsSpan,
    candlesPerDay
  };
}
function runWideSim(cx, vote, exitCfg, exitSig, atrSeries, feeLev, fundLev, lev) {
  const n = cx.n;
  const close = cx.close;
  const high = cx.high;
  const low = cx.low;
  const priceRet = cx.priceRet;
  const tpPct = exitCfg.tpPct;
  const slPct = exitCfg.slPct;
  const hasTpSl = tpPct !== null || slPct !== null;
  const mode = exitCfg.mode;
  const trailAct = exitCfg.trailActPct ?? null;
  const trailDist = exitCfg.trailDistPct ?? null;
  const maxHoldCandles = exitCfg.maxHoldDays != null ? Math.max(1, Math.round(exitCfg.maxHoldDays * cx.candlesPerDay)) : null;
  const atrStopMult = exitCfg.atrStopMult ?? null;
  const hasIntraday = hasTpSl || trailAct !== null || atrStopMult !== null;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1;
  let entryPrice = 0;
  let entryIdx = -1;
  let trailPeakPx = 0;
  let atrStopPx = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const yearEndEq = new Float64Array(4);
  const yearSet = new Uint8Array(4);
  for (let i = 0;i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      if (pos !== 0 && entryEquity >= 0 && hasIntraday) {
        const prevClose = close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const hi = high[i] ?? 0;
          const lo = low[i] ?? 0;
          let exitPrice = 0;
          if (slPct !== null) {
            const slPx = isLong ? entryPrice * (1 - slPct / 100) : entryPrice * (1 + slPct / 100);
            if (isLong ? lo <= slPx : hi >= slPx)
              exitPrice = slPx;
          }
          if (exitPrice === 0 && atrStopPx > 0) {
            if (isLong ? lo <= atrStopPx : hi >= atrStopPx)
              exitPrice = atrStopPx;
          }
          if (exitPrice === 0 && tpPct !== null) {
            const tpPx = isLong ? entryPrice * (1 + tpPct / 100) : entryPrice * (1 - tpPct / 100);
            if (isLong ? hi >= tpPx : lo <= tpPx)
              exitPrice = tpPx;
          }
          if (exitPrice === 0 && trailAct !== null && trailDist !== null) {
            if (isLong) {
              if (hi > trailPeakPx)
                trailPeakPx = hi;
              if (entryPrice > 0 && trailPeakPx >= entryPrice * (1 + trailAct / 100)) {
                const stop = trailPeakPx * (1 - trailDist / 100);
                if (lo <= stop)
                  exitPrice = stop;
              }
            } else {
              if (trailPeakPx === 0 || lo < trailPeakPx)
                trailPeakPx = lo;
              if (entryPrice > 0 && trailPeakPx <= entryPrice * (1 - trailAct / 100)) {
                const stop = trailPeakPx * (1 + trailDist / 100);
                if (hi >= stop)
                  exitPrice = stop;
              }
            }
          }
          if (exitPrice !== 0) {
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98)
              change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev;
            trades += 1;
            if (equity > entryEquity)
              wins += 1;
            entryEquity = -1;
            entryPrice = 0;
            entryIdx = -1;
            trailPeakPx = 0;
            atrStopPx = 0;
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (priceRet[i] ?? 0) - fundLev;
        if (change < -0.98)
          change = -0.98;
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    if (equity > peak)
      peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd)
        maxDd = dd;
    }
    const voteTarget = vote[i] ?? 0;
    let target;
    if (mode === "flat") {
      target = pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSig ? exitSig[i] ?? 0 : 0;
      if (pos !== 0 && (pos > 0 && es < 0 || pos < 0 && es > 0)) {
        target = 0;
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos;
      }
    } else {
      target = voteTarget;
    }
    if (maxHoldCandles !== null && pos !== 0 && entryIdx >= 0 && i - entryIdx >= maxHoldCandles) {
      target = 0;
    }
    if (i < n - 1 && target !== pos) {
      const units = Math.abs(target - pos);
      equity *= 1 - feeLev * units;
      if (pos !== 0) {
        trades += 1;
        if (equity > entryEquity)
          wins += 1;
        entryEquity = -1;
        entryPrice = 0;
        entryIdx = -1;
        trailPeakPx = 0;
        atrStopPx = 0;
      }
      if (target !== 0) {
        entryEquity = equity;
        entryPrice = close[i] ?? 0;
        entryIdx = i;
        trailPeakPx = entryPrice;
        if (atrStopMult !== null && atrSeries) {
          const a = atrSeries[i] ?? 0;
          atrStopPx = a > 0 ? target > 0 ? entryPrice - atrStopMult * a : entryPrice + atrStopMult * a : 0;
        }
      }
      pos = target;
      if (equity > peak)
        peak = equity;
      if (peak > 0) {
        const dd = equity / peak - 1;
        if (dd < maxDd)
          maxDd = dd;
      }
    }
    if (cx.isYearEnd[i] === 1) {
      const yi = cx.yearIdx[i] ?? -1;
      if (yi >= 0) {
        yearEndEq[yi] = equity;
        yearSet[yi] = 1;
      }
    }
  }
  if (pos !== 0 && entryEquity >= 0) {
    trades += 1;
    if (equity > entryEquity)
      wins += 1;
  }
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0)
      sharpe = retMean / sd * Math.sqrt(365 * cx.candlesPerDay);
  }
  const yearRet = (yi) => {
    if (yearSet[yi] !== 1)
      return 0;
    const end = yearEndEq[yi] ?? 1;
    const base = yi > 0 && yearSet[yi - 1] === 1 ? yearEndEq[yi - 1] ?? 1 : 1;
    if (base <= 0)
      return 0;
    return end / base - 1;
  };
  return {
    totalReturn,
    apr,
    ret2023: yearRet(0),
    ret2024: yearRet(1),
    ret2025: yearRet(2),
    ret2026: yearRet(3),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity
  };
}
function pruneWideCandidates(cands, cap, familyCap) {
  const sorted = [...cands].sort((a, b) => b.metrics.apr - a.metrics.apr || (a.comboKey < b.comboKey ? -1 : 1));
  if (!familyCap)
    return sorted.slice(0, cap);
  const limit = Math.max(1, Math.floor(cap * 0.4));
  const famCount = new Map;
  const accepted = [];
  for (const c of sorted) {
    if (accepted.length >= cap)
      break;
    const f = famCount.get(c.family) ?? 0;
    if (f >= limit)
      continue;
    famCount.set(c.family, f + 1);
    accepted.push(c);
  }
  for (let guard = 0;guard < 64; guard++) {
    const total = accepted.length;
    if (total <= 5)
      break;
    const maxShare = Math.floor(total * 0.4);
    let worstFam = "";
    let worstCount = 0;
    const counts = new Map;
    for (const c of accepted)
      counts.set(c.family, (counts.get(c.family) ?? 0) + 1);
    for (const [f, n] of counts) {
      if (n > worstCount) {
        worstCount = n;
        worstFam = f;
      }
    }
    if (worstCount <= maxShare)
      break;
    for (let i = accepted.length - 1;i >= 0; i--) {
      if (accepted[i]?.family === worstFam) {
        accepted.splice(i, 1);
        break;
      }
    }
  }
  return accepted;
}
var settingsShape = object({
  feePct: number2(),
  fundingPctPerDay: number2(),
  leverage: number2(),
  timeframe: string2().optional(),
  coin: string2().optional()
});
var metricsShape = object({
  totalReturn: number2(),
  apr: number2(),
  ret2023: number2(),
  ret2024: number2(),
  ret2025: number2(),
  ret2026: number2(),
  maxDrawdown: number2()
});
var exitShape = object({
  key: string2(),
  mode: string2(),
  indicator: string2().nullable(),
  tpPct: number2().nullable(),
  slPct: number2().nullable(),
  label: string2(),
  short: string2(),
  family: string2().nullable().optional(),
  ownVariant: boolean2().optional(),
  trailActPct: number2().nullable().optional(),
  trailDistPct: number2().nullable().optional(),
  maxHoldDays: number2().nullable().optional(),
  atrStopMult: number2().nullable().optional()
});
var searchShape = object({
  totalConfigs: number2(),
  stageA: number2(),
  stageB: number2(),
  stageC: number2(),
  variantSignals: number2(),
  exitConfigs: number2(),
  timeframe: string2().optional(),
  candlesPerDay: number2().optional(),
  coin: string2().optional()
});
var resultRowShape = metricsShape.extend({
  comboKey: string2(),
  modules: array(string2()),
  variants: record(string2(), string2()),
  exit: exitShape,
  moduleCount: number2(),
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2()
});
var curveShape = array(object({ t: number2(), v: number2() }));
var crossRowShape = metricsShape.extend({
  coin: string2(),
  source: string2(),
  candleCount: number2(),
  firstDate: string2(),
  lastDate: string2(),
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2(),
  benchmarkTotal: number2(),
  yearsPositive: number2(),
  yearsWithData: number2(),
  yearsList: array(number2()),
  passed: boolean2(),
  error: string2().nullable()
});
var crossValidationShape = object({
  runAt: string2(),
  sourceCoin: string2(),
  timeframe: string2(),
  modules: array(string2()),
  variants: record(string2(), string2()),
  exit: exitShape,
  settings: settingsShape,
  rows: array(crossRowShape)
});
var familyRowShape = metricsShape.extend({
  configKey: string2(),
  label: string2(),
  short: string2(),
  params: record(string2(), union([number2(), string2()])),
  stats: record(string2(), number2()),
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2(),
  benchmarkTotal: number2()
});
var familyRunShape = object({
  source: string2(),
  fundingSource: string2(),
  candleCount: number2(),
  firstDate: string2(),
  lastDate: string2(),
  benchmarkTotal: number2(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  results: array(familyRowShape)
});
var familiesShape = object({
  runAt: string2(),
  coin: string2(),
  timeframe: string2(),
  settings: settingsShape,
  grid: familyRunShape.nullable(),
  basis: familyRunShape.nullable(),
  basisError: string2().nullable()
});
var portfolioLegShape = metricsShape.extend({
  leg: string2(),
  configKey: string2(),
  label: string2(),
  short: string2(),
  params: record(string2(), union([number2(), string2()])),
  modules: array(string2()),
  variants: record(string2(), string2()),
  exit: exitShape.nullable(),
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2(),
  curve: curveShape
});
var portfolioRowShape = metricsShape.extend({
  presetKey: string2(),
  presetLabel: string2(),
  weights: record(string2(), number2()),
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2(),
  benchmarkTotal: number2(),
  yearsPositive: number2(),
  yearsWithData: number2(),
  curve: curveShape,
  benchmarkCurve: curveShape
});
var portfolioShape = object({
  runAt: string2(),
  coin: string2(),
  timeframe: string2(),
  settings: settingsShape,
  source: string2(),
  fundingSource: string2(),
  candleCount: number2(),
  firstDate: string2(),
  lastDate: string2(),
  benchmarkTotal: number2(),
  trendSourceCoin: string2(),
  trendSourceTimeframe: string2(),
  basisError: string2().nullable(),
  legs: array(portfolioLegShape),
  rows: array(portfolioRowShape)
});
var selectiveStatsShape = object({
  totalDays: number2(),
  tradingDays: number2(),
  flatDays: number2(),
  gateBlockedDays: number2(),
  totalEntries: number2(),
  avgEntriesPerDay: number2(),
  maxEntriesInDay: number2(),
  capHitDays: number2()
});
var selectiveRowShape = metricsShape.extend({
  comboKey: string2(),
  modules: array(string2()),
  variants: record(string2(), string2()),
  exit: exitShape,
  stats: selectiveStatsShape,
  winRate: number2(),
  trades: number2(),
  sharpe: number2(),
  finalEquity: number2(),
  benchmarkTotal: number2()
});
var selectiveShape = object({
  runAt: string2(),
  coin: string2(),
  maxPerDay: number2(),
  configsTested: number2(),
  source: string2(),
  dailySource: string2(),
  candleCount: number2(),
  firstDate: string2(),
  lastDate: string2(),
  settings: settingsShape,
  benchmarkTotal: number2(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  plainApr: number2(),
  plainTotalReturn: number2(),
  plainTrades: number2(),
  plainMaxDrawdown: number2(),
  results: array(selectiveRowShape)
});
var dryEvalShape = object({
  t: number2(),
  candleT: number2(),
  price: number2(),
  signal: number2(),
  action: string2(),
  reason: string2(),
  balance: number2()
});
var dryTradeShape = object({
  entryTime: number2(),
  exitTime: number2(),
  side: string2(),
  entryPrice: number2(),
  exitPrice: number2(),
  pnlPct: number2(),
  pnlUsd: number2(),
  exitReason: string2(),
  open: boolean2()
});
var dryRunShape = object({
  id: number2(),
  createdAt: string2(),
  updatedAt: string2(),
  status: string2(),
  sourceKind: string2(),
  sourceKey: string2(),
  sourceLabel: string2(),
  coin: string2(),
  timeframe: string2(),
  modules: array(string2()),
  variants: record(string2(), string2()),
  exit: exitShape.nullable(),
  configLabel: string2(),
  maxPerDay: number2().nullable(),
  initialCapital: number2(),
  positionSizePct: number2(),
  compounding: boolean2(),
  balance: number2(),
  totalReturn: number2(),
  lastPrice: number2(),
  nextEvalAt: number2(),
  evalCount: number2(),
  tradeCount: number2(),
  position: object({
    side: string2(),
    entryPrice: number2(),
    entryTime: number2(),
    unrealizedPct: number2()
  }).nullable(),
  trades: array(dryTradeShape),
  evaluations: array(dryEvalShape),
  equityCurve: curveShape,
  backtestApr: number2(),
  backtestTotal: number2(),
  backtestTrades: number2()
});
function drySideString(side) {
  if (typeof side === "number")
    return side > 0 ? "long" : "short";
  return side;
}
function drySideDirection(side) {
  if (typeof side === "number")
    return side > 0 ? 1 : side < 0 ? -1 : 0;
  return side === "long" ? 1 : side === "short" ? -1 : 0;
}
function parseStoredPosition(raw) {
  if (!raw)
    return null;
  try {
    const p = JSON.parse(raw);
    if (p && (typeof p.side === "number" || typeof p.side === "string")) {
      return p;
    }
    return null;
  } catch {
    return null;
  }
}
function serializeDryPosition(pos) {
  return JSON.stringify({
    side: pos.side > 0 ? "long" : "short",
    entryPrice: pos.entryPrice,
    entryTime: pos.entryTime,
    entryBalance: pos.entryBalance,
    peakPrice: pos.peakPrice,
    atrAtEntry: pos.atrAtEntry
  });
}
function parseDryPosition(raw) {
  const p = parseStoredPosition(raw);
  if (!p)
    return null;
  const dir = drySideDirection(p.side);
  if (dir === 0)
    return null;
  return {
    side: dir,
    entryPrice: p.entryPrice,
    entryTime: p.entryTime,
    entryBalance: p.entryBalance ?? 0,
    peakPrice: p.peakPrice,
    atrAtEntry: p.atrAtEntry
  };
}
var snapshotShape = object({
  run: object({
    id: number2(),
    runAt: string2(),
    source: string2(),
    candleCount: number2(),
    firstDate: string2(),
    lastDate: string2(),
    combosTested: number2(),
    settings: settingsShape,
    search: searchShape.nullable(),
    benchmark: metricsShape,
    winnerCurve: curveShape,
    benchmarkCurve: curveShape
  }).nullable(),
  results: array(resultRowShape),
  crossValidation: crossValidationShape.nullable(),
  families: familiesShape.nullable(),
  portfolio: portfolioShape.nullable(),
  selective: selectiveShape.nullable(),
  dryRuns: array(dryRunShape),
  cache: object({
    stats: object({
      total: number2(),
      byMode: record(string2(), number2())
    }),
    served: object({
      mode: string2(),
      fromCache: boolean2(),
      computedAt: string2(),
      candleCount: number2(),
      lastDate: string2()
    }).nullable()
  })
});
var wideRunShape = object({
  id: number2(),
  status: string2(),
  stage: string2(),
  stageMode: string2(),
  coin: string2(),
  timeframe: string2(),
  settings: settingsShape,
  source: string2(),
  candleCount: number2(),
  firstDate: string2(),
  lastDate: string2(),
  combosPlanned: number2(),
  combosExecuted: number2(),
  combosStageA: number2(),
  combosStageB: number2(),
  countsPlanned: record(string2(), number2()),
  countsExecuted: record(string2(), number2()),
  calibration: object({
    measuredPairs: number2(),
    pairsPerSec: number2(),
    projectedHours: number2(),
    stageMode: string2()
  }).nullable(),
  benchmark: metricsShape.nullable(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  createdAt: string2(),
  updatedAt: string2(),
  error: string2().nullable(),
  servedFromCache: boolean2()
});
var wideSnapshotShape = object({
  run: wideRunShape.nullable(),
  storedCounts: record(string2(), number2()),
  winners: array(resultRowShape),
  top: array(resultRowShape)
});
var wideCategoryShape = object({
  runId: number2().nullable(),
  status: string2(),
  stage: string2(),
  category: number2(),
  module: string2().nullable(),
  tested: number2(),
  storedTotal: number2(),
  rows: array(resultRowShape)
});
function wideResultRowOut(r) {
  return {
    comboKey: r.comboKey,
    modules: JSON.parse(r.modulesJson),
    variants: JSON.parse(r.variantsJson),
    exit: parseExitJson(r.exitJson),
    moduleCount: r.moduleCount,
    totalReturn: r.totalReturn,
    apr: r.apr,
    ret2023: r.ret2023,
    ret2024: r.ret2024,
    ret2025: r.ret2025,
    ret2026: r.ret2026,
    maxDrawdown: r.maxDrawdown,
    winRate: r.winRate,
    trades: r.trades,
    sharpe: r.sharpe,
    finalEquity: r.finalEquity
  };
}
function wideRunOut(row) {
  let counts = {};
  try {
    counts = JSON.parse(row.countsJson);
  } catch {
    counts = {};
  }
  let calibration = null;
  if (row.calibrationJson) {
    try {
      calibration = JSON.parse(row.calibrationJson);
    } catch {
      calibration = null;
    }
  }
  let benchmark = null;
  if (row.benchmarkJson) {
    try {
      benchmark = JSON.parse(row.benchmarkJson);
    } catch {
      benchmark = null;
    }
  }
  return {
    id: row.id,
    status: row.status,
    stage: row.stage,
    stageMode: row.stageMode,
    coin: row.coin,
    timeframe: row.timeframe,
    settings: JSON.parse(row.settingsJson),
    source: row.source,
    candleCount: row.candleCount,
    firstDate: row.firstDate,
    lastDate: row.lastDate,
    combosPlanned: row.combosPlanned,
    combosExecuted: row.combosExecuted,
    combosStageA: row.combosStageA,
    combosStageB: row.combosStageB,
    countsPlanned: counts.planned ?? {},
    countsExecuted: counts.executed ?? {},
    calibration,
    benchmark,
    winnerCurve: row.winnerCurveJson ? JSON.parse(row.winnerCurveJson) : [],
    benchmarkCurve: row.benchmarkCurveJson ? JSON.parse(row.benchmarkCurveJson) : [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    error: row.error ?? null,
    servedFromCache: false
  };
}
async function loadWideRunRow(ctx, coin, timeframe, onlyDone) {
  const db = ctx.db();
  const all = await db.select().from(wideRuns).orderBy(desc(wideRuns.id));
  const rows = onlyDone ? all.filter((r) => r.status === "done") : all;
  if (coin && timeframe) {
    return rows.find((r) => r.coin === coin && r.timeframe === timeframe) ?? null;
  }
  return rows[0] ?? null;
}
async function loadWideSnapshot(ctx, coin, timeframe, onlyDone) {
  const db = ctx.db();
  const run = await loadWideRunRow(ctx, coin, timeframe, onlyDone);
  if (!run)
    return { run: null, storedCounts: {}, winners: [], top: [] };
  const rows = await db.select().from(wideResults).where(eq(wideResults.runId, run.id)).orderBy(desc(wideResults.apr));
  const finalRows = rows.filter((r) => r.stage === "final");
  const storedCounts = {};
  const winners = [];
  const seenCat = new Set;
  for (const r of finalRows) {
    const cat = String(r.category);
    storedCounts[cat] = (storedCounts[cat] ?? 0) + 1;
    if (!seenCat.has(r.category)) {
      seenCat.add(r.category);
      winners.push(wideResultRowOut(r));
    }
  }
  winners.sort((a, b) => a.moduleCount - b.moduleCount);
  return {
    run: wideRunOut(run),
    storedCounts,
    winners,
    top: finalRows.slice(0, 10).map(wideResultRowOut)
  };
}
function exitToJson(e) {
  return {
    key: e.key,
    mode: e.mode,
    indicator: e.indicator,
    tpPct: e.tpPct,
    slPct: e.slPct,
    label: e.label,
    short: e.short,
    family: e.family ?? null,
    ownVariant: e.ownVariant ?? false,
    trailActPct: e.trailActPct ?? null,
    trailDistPct: e.trailDistPct ?? null,
    maxHoldDays: e.maxHoldDays ?? null,
    atrStopMult: e.atrStopMult ?? null
  };
}
function parseExitJson(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.key === "string" && parsed.key) {
      return {
        key: parsed.key,
        mode: parsed.mode ?? "flip",
        indicator: parsed.indicator ?? null,
        tpPct: parsed.tpPct ?? null,
        slPct: parsed.slPct ?? null,
        label: parsed.label ?? FLIP_EXIT.label,
        short: parsed.short ?? FLIP_EXIT.short,
        family: parsed.family ?? null,
        ownVariant: parsed.ownVariant ?? false,
        trailActPct: parsed.trailActPct ?? null,
        trailDistPct: parsed.trailDistPct ?? null,
        maxHoldDays: parsed.maxHoldDays ?? null,
        atrStopMult: parsed.atrStopMult ?? null
      };
    }
  } catch {}
  return exitToJson(FLIP_EXIT);
}
function parseSearchJson(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.totalConfigs === "number") {
      return {
        totalConfigs: parsed.totalConfigs,
        stageA: parsed.stageA ?? 0,
        stageB: parsed.stageB ?? 0,
        stageC: parsed.stageC ?? 0,
        variantSignals: parsed.variantSignals ?? 0,
        exitConfigs: parsed.exitConfigs ?? 0,
        timeframe: parsed.timeframe,
        candlesPerDay: parsed.candlesPerDay,
        coin: parsed.coin
      };
    }
  } catch {}
  return null;
}
async function loadCrossValidation(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(crossValidationResults).orderBy(asc(crossValidationResults.id));
  const head = rows[0];
  if (!head)
    return null;
  return {
    runAt: head.runAt.toISOString(),
    sourceCoin: head.sourceCoin,
    timeframe: head.timeframe,
    modules: JSON.parse(head.modulesJson),
    variants: JSON.parse(head.variantsJson),
    exit: parseExitJson(head.exitJson),
    settings: JSON.parse(head.settingsJson),
    rows: rows.map((r) => ({
      coin: r.coin,
      source: r.source,
      candleCount: r.candleCount,
      firstDate: r.firstDate,
      lastDate: r.lastDate,
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal,
      yearsPositive: r.yearsPositive,
      yearsWithData: r.yearsWithData,
      yearsList: JSON.parse(r.yearsListJson),
      passed: r.passed === 1,
      error: r.error ?? null
    }))
  };
}
async function loadFamilies(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(familyResults).orderBy(asc(familyResults.id));
  const head = rows[0];
  if (!head)
    return null;
  const buildRun = (family) => {
    const fam = rows.filter((r) => r.family === family);
    const first = fam[0];
    if (!first)
      return null;
    const winnerRow = fam.find((r) => r.winnerCurveJson !== "");
    return {
      source: first.source,
      fundingSource: first.fundingSource,
      candleCount: first.candleCount,
      firstDate: first.firstDate,
      lastDate: first.lastDate,
      benchmarkTotal: first.benchmarkTotal,
      winnerCurve: winnerRow ? JSON.parse(winnerRow.winnerCurveJson) : [],
      benchmarkCurve: winnerRow ? JSON.parse(winnerRow.benchmarkCurveJson) : [],
      results: fam.map((r) => ({
        configKey: r.configKey,
        label: r.label,
        short: r.short,
        params: JSON.parse(r.paramsJson),
        stats: JSON.parse(r.statsJson),
        totalReturn: r.totalReturn,
        apr: r.apr,
        ret2023: r.ret2023,
        ret2024: r.ret2024,
        ret2025: r.ret2025,
        ret2026: r.ret2026,
        maxDrawdown: r.maxDrawdown,
        winRate: r.winRate,
        trades: r.trades,
        sharpe: r.sharpe,
        finalEquity: r.finalEquity,
        benchmarkTotal: r.benchmarkTotal
      }))
    };
  };
  const basisRows = rows.filter((r) => r.family === "basis");
  const basisSentinel = basisRows.length === 1 && basisRows[0]?.configKey === "__error__" ? basisRows[0] : undefined;
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    timeframe: head.timeframe,
    settings: JSON.parse(head.settingsJson),
    grid: buildRun("grid"),
    basis: basisSentinel ? null : buildRun("basis"),
    basisError: basisSentinel ? basisSentinel.label : null
  };
}
async function loadPortfolio(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(portfolioResults).orderBy(asc(portfolioResults.id));
  const head = rows[0];
  if (!head)
    return null;
  const legsRow = rows.find((r) => r.legsJson !== "[]") ?? head;
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    timeframe: head.timeframe,
    settings: JSON.parse(head.settingsJson),
    source: head.source,
    fundingSource: head.fundingSource,
    candleCount: head.candleCount,
    firstDate: head.firstDate,
    lastDate: head.lastDate,
    benchmarkTotal: head.benchmarkTotal,
    trendSourceCoin: head.trendSourceCoin,
    trendSourceTimeframe: head.trendSourceTimeframe,
    basisError: head.basisError ?? null,
    legs: JSON.parse(legsRow.legsJson),
    rows: rows.map((r) => ({
      presetKey: r.presetKey,
      presetLabel: r.presetLabel,
      weights: JSON.parse(r.weightsJson),
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal,
      yearsPositive: r.yearsPositive,
      yearsWithData: r.yearsWithData,
      curve: r.curveJson ? JSON.parse(r.curveJson) : [],
      benchmarkCurve: r.benchmarkCurveJson ? JSON.parse(r.benchmarkCurveJson) : []
    }))
  };
}
async function loadSelective(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(selectiveResults).orderBy(desc(selectiveResults.apr));
  const head = rows[0];
  if (!head)
    return null;
  const winnerRow = rows.find((r) => r.winnerCurveJson !== "");
  const winnerStats = winnerRow ? JSON.parse(winnerRow.statsJson) : {};
  const toStats = (raw) => {
    const s = JSON.parse(raw);
    return {
      totalDays: s.totalDays ?? 0,
      tradingDays: s.tradingDays ?? 0,
      flatDays: s.flatDays ?? 0,
      gateBlockedDays: s.gateBlockedDays ?? 0,
      totalEntries: s.totalEntries ?? 0,
      avgEntriesPerDay: s.avgEntriesPerDay ?? 0,
      maxEntriesInDay: s.maxEntriesInDay ?? 0,
      capHitDays: s.capHitDays ?? 0
    };
  };
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    maxPerDay: head.maxPerDay,
    configsTested: head.configsTested,
    source: head.source,
    dailySource: head.dailySource,
    candleCount: head.candleCount,
    firstDate: head.firstDate,
    lastDate: head.lastDate,
    settings: JSON.parse(head.settingsJson),
    benchmarkTotal: head.benchmarkTotal,
    winnerCurve: winnerRow ? JSON.parse(winnerRow.winnerCurveJson) : [],
    benchmarkCurve: winnerRow ? JSON.parse(winnerRow.benchmarkCurveJson) : [],
    plainApr: winnerStats.plainApr ?? 0,
    plainTotalReturn: winnerStats.plainTotalReturn ?? 0,
    plainTrades: winnerStats.plainTrades ?? 0,
    plainMaxDrawdown: winnerStats.plainMaxDrawdown ?? 0,
    results: rows.map((r) => ({
      comboKey: r.comboKey,
      modules: JSON.parse(r.modulesJson),
      variants: JSON.parse(r.variantsJson),
      exit: parseExitJson(r.exitJson),
      stats: toStats(r.statsJson),
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal
    }))
  };
}
function parseDryConfig(raw) {
  try {
    const p = JSON.parse(raw);
    return {
      modules: p.modules ?? [],
      variants: p.variants ?? {},
      exit: p.exit ?? null,
      label: p.label ?? "",
      maxPerDay: p.maxPerDay ?? null,
      gridKey: p.gridKey,
      basisKey: p.basisKey
    };
  } catch {
    return { modules: [], variants: {}, exit: null, label: "", maxPerDay: null };
  }
}
async function loadDryRuns(ctx) {
  const db = ctx.db();
  const rows = await db.select().from(dryrunRuns).orderBy(desc(dryrunRuns.id));
  return rows.map((r) => {
    const cfg = parseDryConfig(r.configJson);
    const storedPos = parseStoredPosition(r.positionJson);
    const pos = storedPos ? {
      side: drySideString(storedPos.side),
      entryPrice: storedPos.entryPrice,
      entryTime: storedPos.entryTime
    } : null;
    const unrealizedPct = pos && pos.entryPrice > 0 && r.lastPrice > 0 ? pos.side === "long" ? r.lastPrice / pos.entryPrice - 1 : pos.side === "short" ? pos.entryPrice / r.lastPrice - 1 : 0 : 0;
    return {
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      status: r.status,
      sourceKind: r.sourceKind,
      sourceKey: r.sourceKey,
      sourceLabel: r.sourceLabel,
      coin: r.coin,
      timeframe: r.timeframe,
      modules: cfg.modules,
      variants: cfg.variants,
      exit: cfg.exit,
      configLabel: cfg.label,
      maxPerDay: cfg.maxPerDay,
      initialCapital: r.initialCapital,
      positionSizePct: r.positionSizePct,
      compounding: r.compounding === 1,
      balance: r.balance,
      totalReturn: r.initialCapital > 0 ? r.balance / r.initialCapital - 1 : 0,
      lastPrice: r.lastPrice,
      nextEvalAt: r.nextEvalAt,
      evalCount: r.evalCount,
      tradeCount: JSON.parse(r.tradesJson).length,
      position: pos ? {
        side: pos.side,
        entryPrice: pos.entryPrice,
        entryTime: pos.entryTime,
        unrealizedPct
      } : null,
      trades: JSON.parse(r.tradesJson),
      evaluations: JSON.parse(r.evaluationsJson),
      equityCurve: JSON.parse(r.equityCurveJson),
      backtestApr: r.backtestApr,
      backtestTotal: r.backtestTotal,
      backtestTrades: r.backtestTrades
    };
  });
}
async function saveDryRow(ctx, id, patch) {
  const db = ctx.db();
  await db.update(dryrunRuns).set({ ...patch, updatedAt: new Date }).where(eq(dryrunRuns.id, id));
}
async function evaluateDryRun(ctx, row, fetchCsv, initial) {
  const cfg = parseDryConfig(row.configJson);
  const settings = JSON.parse(row.settingsJson);
  const coin = coinOf(row.coin);
  const tf = row.timeframe;
  const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
  const now = Date.now();
  const { candles: allCandles } = await fetchCandles(tf, fetchCsv, coin);
  const candles = allCandles.filter((c) => c.t + intervalMs <= now);
  if (candles.length < 30) {
    throw new Error("Data candle segar tidak cukup untuk evaluasi dry run.");
  }
  const f = row.positionSizePct / 100;
  const compounding = row.compounding === 1;
  const feeLev = settings.feePct / 100 * settings.leverage;
  const fundLev = settings.fundingPctPerDay / 100 / TIMEFRAME_META[tf].candlesPerDay * settings.leverage;
  let balance = row.balance;
  let evalCount = row.evalCount;
  const trades = JSON.parse(row.tradesJson);
  const evaluations = JSON.parse(row.evaluationsJson);
  const curve = JSON.parse(row.equityCurveJson);
  const state = JSON.parse(row.stateJson || "{}");
  const entriesByDay = state.entriesByDay ?? {};
  const applyReturn = (net) => {
    const clamped = Math.max(net, -0.98);
    if (compounding)
      balance *= 1 + f * clamped;
    else
      balance += f * row.initialCapital * clamped;
    if (balance < 0)
      balance = 0;
  };
  const applyFee = (units) => {
    if (compounding)
      balance *= 1 - f * feeLev * units;
    else
      balance -= f * row.initialCapital * feeLev * units;
    if (balance < 0)
      balance = 0;
  };
  let lastCandleT = row.lastCandleT;
  let lastPrice = row.lastPrice;
  let positionJson = row.positionJson;
  if (row.sourceKind === "grid" || row.sourceKind === "basis") {
    const startT = state.startCandleT ?? candles[candles.length - 1]?.t ?? 0;
    const slice = candles.filter((c) => c.t >= startT);
    const last = candles[candles.length - 1];
    if (!initial && last && last.t <= row.lastCandleT) {
      return;
    }
    if (slice.length >= 1 && last) {
      const cx = buildCandleCtx(slice);
      let factor = 1;
      let famTrades = [];
      let openLots = 0;
      let inBasis = false;
      if (slice.length < 2) {} else if (row.sourceKind === "grid") {
        const gcfg = GRID_CATALOG.find((c) => c.key === cfg.gridKey);
        if (gcfg) {
          const m = runGrid(cx, slice, gcfg, settings, false, true);
          factor = m.finalEquity;
          famTrades = m.tradeList;
          openLots = Math.round(m.stats.openLots ?? 0);
        }
      } else {
        const bcfg = BASIS_CATALOG.find((c) => c.key === cfg.basisKey);
        if (bcfg) {
          const funding = await fetchFundingRates(fetchCsv, coin);
          const m = runBasis(cx, slice, funding, bcfg, settings, false, true);
          factor = m.finalEquity;
          famTrades = m.tradeList;
          inBasis = famTrades.some((t) => t.open);
        }
      }
      const alloc = row.initialCapital * f;
      const idle = row.initialCapital - alloc;
      balance = idle + alloc * factor;
      trades.length = 0;
      let prevCum = 0;
      for (const t of famTrades) {
        if (t.open)
          continue;
        const growth = prevCum > -1 ? (1 + t.cumPct) / (1 + prevCum) : 1;
        prevCum = t.cumPct;
        trades.push({
          entryTime: t.entryTime,
          exitTime: t.exitTime,
          side: t.side,
          entryPrice: t.entryPrice,
          exitPrice: t.exitPrice,
          pnlPct: growth - 1,
          pnlUsd: alloc * (growth - 1),
          exitReason: t.exitReason,
          open: false
        });
      }
      curve.length = 0;
      curve.push({ t: startT, v: row.initialCapital });
      if (last.t !== startT)
        curve.push({ t: last.t, v: balance });
      positionJson = row.sourceKind === "grid" ? openLots > 0 ? JSON.stringify({ side: "grid", entryPrice: last.c, entryTime: startT }) : "" : inBasis ? JSON.stringify({ side: "basis", entryPrice: last.c, entryTime: startT }) : "";
      evaluations.push({
        t: now,
        candleT: last.t,
        price: last.c,
        signal: 0,
        action: initial ? "Evaluasi awal dry run" : "Evaluasi terjadwal",
        reason: initial ? `Run dibuat dari candle tutup terakhir (${new Date(last.t).toISOString().slice(0, 16).replace("T", " ")} UTC). Mesin ${row.sourceKind} mulai memantau dari candle berikutnya \u2014 belum ada posisi.` : `Jendela forward sejak run dibuat dimainkan ulang dengan mesin ${row.sourceKind} yang sama seperti backtest: faktor ekuitas ${factor.toFixed(4)}, ${trades.length} trade/lot selesai${row.sourceKind === "grid" ? `, ${openLots} lot masih terbuka` : ""}.`,
        balance
      });
      evalCount += 1;
      lastCandleT = last.t;
      lastPrice = last.c;
    }
  } else {
    const variantSignals = buildVariantSignals(candles);
    const resolver = makeSignalResolver(candles, variantSignals);
    const sigOf = (mod, variant) => resolver.sigOf(mod, variant);
    const entry = makeEntry(cfg.modules, cfg.variants);
    const sigs = entry.modules.map((m) => sigOf(m, entry.variants[m] ?? "std"));
    const vote = new Int8Array(candles.length);
    for (let i = 0;i < candles.length; i++) {
      let sum = 0;
      for (const sg of sigs)
        sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    const exitCfg = cfg.exit ? exitConfigOf(cfg.exit) : FLIP_EXIT;
    const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
    const maxHoldCandles = exitCfg.maxHoldDays != null ? Math.max(1, Math.round(exitCfg.maxHoldDays * TIMEFRAME_META[tf].candlesPerDay)) : null;
    let gate = null;
    if (row.sourceKind === "selective") {
      const daily = await fetchCandles("1d", fetchCsv, coin);
      gate = buildDailyGate(daily.candles, candles);
    }
    let pos = parseDryPosition(positionJson);
    const startIdx = candles.findIndex((c) => c.t > lastCandleT);
    const newIdxs = [];
    if (initial) {
      const li = candles.length - 1;
      const lc = candles[li];
      if (lc) {
        evaluations.push({
          t: now,
          candleT: lc.t,
          price: lc.c,
          signal: vote[li] ?? 0,
          action: "Evaluasi awal dry run",
          reason: (vote[li] ?? 0) === 0 ? "Tidak ada sinyal pada candle tutup terakhir \u2014 tidak ada posisi dibuka. Posisi pertama hanya bisa dibuka pada candle berikutnya bila sinyal muncul." : `Sinyal ${(vote[li] ?? 0) > 0 ? "long" : "short"} pada candle tutup terakhir \u2014 dicatat saja; eksekusi simulasi menunggu candle berikutnya (tanpa look-ahead).`,
          balance
        });
        evalCount += 1;
        lastCandleT = lc.t;
        lastPrice = lc.c;
        curve.push({ t: lc.t, v: balance });
      }
    } else if (startIdx >= 0) {
      for (let i = startIdx;i < candles.length; i++)
        newIdxs.push(i);
      if (newIdxs.length > 1) {
        const firstNew = candles[newIdxs[0] ?? 0];
        evaluations.push({
          t: now,
          candleT: firstNew?.t ?? now,
          price: firstNew?.c ?? lastPrice,
          signal: 0,
          action: "Evaluasi terlewat ditandai",
          reason: `${newIdxs.length} candle tutup sejak evaluasi terakhir (jeda refresh/downtime) \u2014 semuanya dievaluasi sekarang secara berurutan, tidak diisi mundur diam-diam dan tidak ada yang dilewati.`,
          balance
        });
      }
      for (const i of newIdxs) {
        const c = candles[i];
        const prev = candles[i - 1];
        if (!c || !prev)
          continue;
        let action = "Tidak ada aksi";
        let reason = "Sinyal datar \u2014 tetap tanpa posisi.";
        let closedThisCandle = false;
        if (pos) {
          const isLong = pos.side > 0;
          let exitPrice = null;
          let exitReason = "";
          if (maxHoldCandles !== null) {
            const held = Math.round((c.t - pos.entryTime) / intervalMs);
            if (held >= maxHoldCandles) {
              exitPrice = prev.c;
              exitReason = "maxhold";
            }
          }
          if (exitPrice === null && (exitCfg.tpPct !== null || exitCfg.slPct !== null)) {
            const tpPrice = exitCfg.tpPct === null ? null : isLong ? pos.entryPrice * (1 + exitCfg.tpPct / 100) : pos.entryPrice * (1 - exitCfg.tpPct / 100);
            const slPrice = exitCfg.slPct === null ? null : isLong ? pos.entryPrice * (1 - exitCfg.slPct / 100) : pos.entryPrice * (1 + exitCfg.slPct / 100);
            const hitTp = tpPrice !== null && (isLong ? c.h >= tpPrice : c.l <= tpPrice);
            const hitSl = slPrice !== null && (isLong ? c.l <= slPrice : c.h >= slPrice);
            if (hitSl) {
              exitPrice = slPrice;
              exitReason = "sl";
            } else if (hitTp) {
              exitPrice = tpPrice;
              exitReason = "tp";
            }
          }
          if (exitPrice === null && exitCfg.atrStopMult != null && pos.atrAtEntry !== undefined && pos.atrAtEntry > 0) {
            const stopPx = isLong ? pos.entryPrice - exitCfg.atrStopMult * pos.atrAtEntry : pos.entryPrice + exitCfg.atrStopMult * pos.atrAtEntry;
            if (isLong ? c.l <= stopPx : c.h >= stopPx) {
              exitPrice = stopPx;
              exitReason = "atrstop";
            }
          }
          if (exitPrice === null && exitCfg.trailActPct != null && exitCfg.trailDistPct != null) {
            const peakPx = isLong ? Math.max(pos.peakPrice ?? pos.entryPrice, c.h) : Math.min(pos.peakPrice ?? pos.entryPrice, c.l);
            pos.peakPrice = peakPx;
            const armed = isLong ? peakPx >= pos.entryPrice * (1 + exitCfg.trailActPct / 100) : peakPx <= pos.entryPrice * (1 - exitCfg.trailActPct / 100);
            if (armed) {
              const stopPx = isLong ? peakPx * (1 - exitCfg.trailDistPct / 100) : peakPx * (1 + exitCfg.trailDistPct / 100);
              if (isLong ? c.l <= stopPx : c.h >= stopPx) {
                exitPrice = stopPx;
                exitReason = "trailing";
              }
            }
          }
          if (exitPrice !== null) {
            applyReturn(pos.side * settings.leverage * (exitPrice / prev.c - 1) - fundLev);
            applyFee(1);
            trades.push({
              entryTime: pos.entryTime,
              exitTime: c.t,
              side: isLong ? "long" : "short",
              entryPrice: pos.entryPrice,
              exitPrice,
              pnlPct: pos.entryBalance > 0 ? balance / pos.entryBalance - 1 : 0,
              pnlUsd: balance - pos.entryBalance,
              exitReason,
              open: false
            });
            action = exitReason === "sl" ? "Stop loss tersentuh" : exitReason === "tp" ? "Take profit tersentuh" : exitReason === "trailing" ? "Trailing stop tersentuh" : exitReason === "atrstop" ? "Stop ATR tersentuh" : "Batas waktu tercapai";
            reason = `Posisi ${isLong ? "long" : "short"} ditutup pada harga ${exitPrice.toFixed(4)} oleh aturan keluar ${exitReason} (termasuk fee sisi keluar).`;
            pos = null;
            closedThisCandle = true;
          } else {
            applyReturn(pos.side * settings.leverage * (c.c / prev.c - 1) - fundLev);
            reason = `Posisi ${isLong ? "long" : "short"} ditahan; harga bergerak ke ${c.c}.`;
            action = "Tahan posisi";
          }
        }
        if (!closedThisCandle) {
          const v = vote[i - 1] ?? 0;
          const es = exitSig ? exitSig[i - 1] ?? 0 : 0;
          let target;
          if (exitCfg.mode === "flat") {
            target = pos && v !== 0 && v !== pos.side ? 0 : v;
          } else if (exitCfg.mode === "indicator") {
            if (pos && (pos.side > 0 && es < 0 || pos.side < 0 && es > 0))
              target = 0;
            else if (!pos)
              target = v;
            else
              target = pos.side;
          } else {
            target = v;
          }
          let blocked = "";
          if (row.sourceKind === "selective" && target !== 0 && target !== (pos?.side ?? 0)) {
            const g = gate ? gate[i - 1] ?? 0 : 0;
            const dayKey = String(Math.floor(c.t / DAY_MS));
            const used = entriesByDay[dayKey] ?? 0;
            const cap = cfg.maxPerDay ?? 3;
            if (g === 0)
              blocked = "Gerbang rezim harian menutup hari ini (tren harian tidak jelas) \u2014 entri dibatalkan.";
            else if (g !== target)
              blocked = "Arah sinyal berlawanan dengan rezim harian \u2014 entri dibatalkan.";
            else if (used >= cap)
              blocked = `Batas ${cap} entri per hari sudah tercapai \u2014 entri dibatalkan.`;
            else
              entriesByDay[dayKey] = used + 1;
            if (blocked)
              target = pos?.side ?? 0;
          }
          if (target !== (pos?.side ?? 0)) {
            const units = Math.abs(target - (pos?.side ?? 0));
            if (pos) {
              applyFee(0);
              trades.push({
                entryTime: pos.entryTime,
                exitTime: c.t,
                side: pos.side > 0 ? "long" : "short",
                entryPrice: pos.entryPrice,
                exitPrice: prev.c,
                pnlPct: pos.entryBalance > 0 ? balance / pos.entryBalance - 1 : 0,
                pnlUsd: balance - pos.entryBalance,
                exitReason: exitCfg.mode === "flat" ? "flat" : exitCfg.mode === "indicator" ? "indicator" : "signal",
                open: false
              });
              pos = null;
            }
            applyFee(units);
            if (target !== 0) {
              pos = {
                side: target,
                entryPrice: prev.c,
                entryTime: c.t,
                entryBalance: balance,
                peakPrice: prev.c,
                atrAtEntry: atrSeries !== null ? atrSeries[i - 1] ?? 0 : undefined
              };
              action = target > 0 ? "Buka long (simulasi)" : "Buka short (simulasi)";
              reason = `Sinyal candle sebelumnya ${target > 0 ? "long" : "short"} dieksekusi pada harga buka candle ini (${prev.c} \u2192 eksekusi di penutupan sebelumnya sebagai proksi buka), fee sisi masuk dikenakan.`;
            } else {
              action = "Tutup posisi (simulasi)";
              reason = "Sinyal berbalik/datar atau aturan keluar terpenuhi \u2014 posisi ditutup, fee sisi keluar dikenakan.";
            }
          } else if (blocked) {
            action = "Entri diblokir gerbang/batas";
            reason = blocked;
          } else if (!pos && target === 0 && !closedThisCandle) {
            action = "Tidak ada aksi";
            reason = row.sourceKind === "selective" && gate && (gate[i - 1] ?? 0) === 0 ? "Gerbang rezim harian menutup hari ini dan tidak ada sinyal \u2014 hari datar, memang diharapkan pada mode selektif." : "Tidak ada sinyal pada candle sebelumnya \u2014 tetap tanpa posisi.";
          }
        }
        evaluations.push({
          t: now,
          candleT: c.t,
          price: c.c,
          signal: vote[i - 1] ?? 0,
          action,
          reason,
          balance
        });
        evalCount += 1;
        lastCandleT = c.t;
        lastPrice = c.c;
        curve.push({ t: c.t, v: balance });
        positionJson = pos ? serializeDryPosition(pos) : "";
      }
    }
  }
  const trimmedEvals = evaluations.slice(-120);
  const trimmedCurve = curve.slice(-500);
  await saveDryRow(ctx, row.id, {
    balance,
    evalCount,
    tradesJson: JSON.stringify(trades.slice(-200)),
    evaluationsJson: JSON.stringify(trimmedEvals),
    equityCurveJson: JSON.stringify(trimmedCurve),
    positionJson,
    lastCandleT,
    lastPrice,
    nextEvalAt: lastCandleT + 2 * intervalMs,
    stateJson: JSON.stringify({ ...state, entriesByDay })
  });
}
async function loadSnapshot(ctx, filterCoin, filterTf) {
  await ensureCacheBackfill(ctx);
  const db = ctx.db();
  let runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
  let run = runs[0];
  const runMatches = (r) => {
    if (!r || !filterCoin || !filterTf)
      return true;
    const s = JSON.parse(r.settingsJson);
    return (s.coin ?? "SOL") === filterCoin && (s.timeframe ?? "1d") === filterTf;
  };
  if (filterCoin && filterTf && !runMatches(run)) {
    const hit = await cacheLookupLatestByAsset(ctx, "search", filterCoin, filterTf);
    if (hit) {
      await restoreSearchSnapshot(ctx, hit.result);
      runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
      run = runs[0];
    } else {
      run = undefined;
    }
  }
  let families = await loadFamilies(ctx);
  if (filterCoin && filterTf && (!families || families.coin !== filterCoin || families.timeframe !== filterTf)) {
    const hit = await cacheLookupLatestByAsset(ctx, "families", filterCoin, filterTf);
    if (hit) {
      await restoreFamilyRows(ctx, hit.result);
      families = await loadFamilies(ctx);
    } else {
      families = null;
    }
  }
  let portfolio = await loadPortfolio(ctx);
  if (filterCoin && filterTf && (!portfolio || portfolio.coin !== filterCoin || portfolio.timeframe !== filterTf)) {
    const hit = await cacheLookupLatestByAsset(ctx, "portfolio", filterCoin, filterTf);
    if (hit) {
      await restorePortfolioRows(ctx, hit.result);
      portfolio = await loadPortfolio(ctx);
    } else {
      portfolio = null;
    }
  }
  let selective = await loadSelective(ctx);
  if (filterCoin && (!selective || selective.coin !== filterCoin)) {
    const hit = await cacheLookupLatestByAsset(ctx, "selective", filterCoin);
    if (hit) {
      await restoreSelectiveRows(ctx, hit.result);
      selective = await loadSelective(ctx);
    } else {
      selective = null;
    }
  }
  if (!run)
    return {
      run: null,
      results: [],
      crossValidation: null,
      families,
      portfolio,
      selective,
      dryRuns: await loadDryRuns(ctx),
      cache: { stats: await loadCacheStats(ctx), served: null }
    };
  const storedSettings = JSON.parse(run.settingsJson);
  const rows = await db.select().from(strategyResults).where(eq(strategyResults.runId, run.id)).orderBy(desc(strategyResults.apr));
  return {
    run: {
      id: run.id,
      runAt: run.runAt.toISOString(),
      source: run.source,
      candleCount: run.candleCount,
      firstDate: run.firstDate,
      lastDate: run.lastDate,
      combosTested: run.combosTested,
      settings: {
        ...storedSettings,
        timeframe: storedSettings.timeframe ?? "1d",
        coin: storedSettings.coin ?? "SOL"
      },
      search: parseSearchJson(run.searchJson),
      benchmark: JSON.parse(run.benchmarkJson),
      winnerCurve: JSON.parse(run.winnerCurveJson),
      benchmarkCurve: JSON.parse(run.benchmarkCurveJson)
    },
    results: rows.map((r) => ({
      comboKey: r.comboKey,
      modules: JSON.parse(r.modulesJson),
      variants: JSON.parse(r.variantsJson),
      exit: parseExitJson(r.exitJson),
      moduleCount: r.moduleCount,
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity
    })),
    crossValidation: filterCoin && filterTf ? null : await loadCrossValidation(ctx),
    families,
    portfolio,
    selective,
    dryRuns: await loadDryRuns(ctx),
    cache: { stats: await loadCacheStats(ctx), served: null }
  };
}
var tradeRecordShape = object({
  entryTime: number2(),
  exitTime: number2(),
  side: string2(),
  entryPrice: number2(),
  exitPrice: number2(),
  pnlPct: number2(),
  cumPct: number2(),
  exitReason: string2(),
  open: boolean2()
});
var tradesResponseShape = object({
  mode: string2(),
  key: string2(),
  coin: string2(),
  timeframe: string2(),
  trades: array(tradeRecordShape),
  totalTrades: number2(),
  wins: number2(),
  losses: number2(),
  winRate: number2(),
  storedTrades: number2(),
  storedWinRate: number2(),
  matchesStored: boolean2(),
  fromCache: boolean2()
});
function isoDayOf(t) {
  return new Date(t).toISOString().slice(0, 10);
}
function replayWindow(candles, firstDate, lastDate, count) {
  const byDate = candles.filter((c) => {
    const d = isoDayOf(c.t);
    return d >= firstDate && d <= lastDate;
  });
  const set = byDate.length >= 200 ? byDate : candles.filter((c) => isoDayOf(c.t) <= lastDate);
  return set.length > count ? set.slice(0, count) : set;
}
function exitConfigOf(x) {
  return {
    key: x.key,
    mode: x.mode,
    indicator: x.indicator ?? null,
    tpPct: x.tpPct,
    slPct: x.slPct,
    label: x.label,
    short: x.short,
    family: x.family ?? null,
    ownVariant: x.ownVariant ?? false,
    trailActPct: x.trailActPct ?? null,
    trailDistPct: x.trailDistPct ?? null,
    maxHoldDays: x.maxHoldDays ?? null,
    atrStopMult: x.atrStopMult ?? null
  };
}
function tradesResponseOf(mode, key, coin, timeframe, list, storedTrades, storedWinRate) {
  const wins = list.filter((t) => t.pnlPct > 0).length;
  const totalTrades = list.length;
  const winRate = totalTrades > 0 ? wins / totalTrades : 0;
  return {
    mode,
    key,
    coin,
    timeframe,
    trades: list,
    totalTrades,
    wins,
    losses: totalTrades - wins,
    winRate,
    storedTrades,
    storedWinRate,
    matchesStored: totalTrades === storedTrades && Math.abs(winRate - storedWinRate) < 0.001,
    fromCache: false
  };
}
var ENGINE_VERSION = "eng-2026-11-21.1";
function canonicalJson2(v) {
  if (v === null || v === undefined)
    return "null";
  if (typeof v === "number") {
    if (!Number.isFinite(v))
      return "null";
    return JSON.stringify(Number(v.toPrecision(12)));
  }
  if (typeof v === "string" || typeof v === "boolean")
    return JSON.stringify(v);
  if (Array.isArray(v))
    return `[${v.map(canonicalJson2).join(",")}]`;
  if (typeof v === "object") {
    const rec = v;
    const keys = Object.keys(rec).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson2(rec[k])}`).join(",")}}`;
  }
  return "null";
}
function sha256Hex(input) {
  const K = [
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ];
  let h0 = 1779033703, h1 = 3144134277, h2 = 1013904242, h3 = 2773480762;
  let h4 = 1359893119, h5 = 2600822924, h6 = 528734635, h7 = 1541459225;
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const totalLen = (bytes.length + 8 >> 6) + 1 << 6;
  const msg = new Uint8Array(totalLen);
  msg.set(bytes);
  msg[bytes.length] = 128;
  const dv = new DataView(msg.buffer);
  dv.setUint32(totalLen - 4, bitLen >>> 0);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 4294967296));
  const w = new Int32Array(64);
  const rotr = (x, n) => x >>> n | x << 32 - n;
  for (let block = 0;block < totalLen; block += 64) {
    for (let i = 0;i < 16; i++)
      w[i] = dv.getInt32(block + i * 4);
    for (let i = 16;i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0;i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = e & f ^ ~e & g;
      const t1 = h + S1 + ch + K[i] + w[i] | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = a & b ^ a & c ^ b & c;
      const t2 = S0 + maj | 0;
      h = g;
      g = f;
      f = e;
      e = d + t1 | 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 | 0;
    }
    h0 = h0 + a | 0;
    h1 = h1 + b | 0;
    h2 = h2 + c | 0;
    h3 = h3 + d | 0;
    h4 = h4 + e | 0;
    h5 = h5 + f | 0;
    h6 = h6 + g | 0;
    h7 = h7 + h | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
function fingerprintOf2(candles, source) {
  return {
    candleCount: candles.length,
    firstCandleT: candles[0]?.t ?? 0,
    lastCandleT: candles[candles.length - 1]?.t ?? 0,
    source
  };
}
function cacheKeyFor(parts) {
  return sha256Hex(canonicalJson2({ engineVersion: ENGINE_VERSION, ...parts }));
}
async function cacheLookup(ctx, key) {
  const db = ctx.db();
  const rows = await db.select().from(backtestCache).where(eq(backtestCache.cacheKey, key)).limit(1);
  const row = rows[0];
  if (!row)
    return null;
  try {
    await db.update(backtestCache).set({ hitCount: row.hitCount + 1, lastHitAt: new Date }).where(eq(backtestCache.id, row.id));
  } catch {}
  return {
    result: JSON.parse(row.resultJson),
    computedAt: row.computedAt
  };
}
async function cacheLookupLatestByAsset(ctx, mode, coin, timeframe) {
  const db = ctx.db();
  const conds = [
    eq(backtestCache.mode, mode),
    eq(backtestCache.coin, coin),
    isNull(backtestCache.configKey)
  ];
  if (timeframe)
    conds.push(eq(backtestCache.timeframe, timeframe));
  const rows = await db.select().from(backtestCache).where(and(...conds)).orderBy(desc(backtestCache.computedAt)).limit(1);
  const row = rows[0];
  if (!row)
    return null;
  return {
    result: JSON.parse(row.resultJson),
    computedAt: row.computedAt
  };
}
async function cacheStore(ctx, e, opts) {
  const db = ctx.db();
  await db.insert(backtestCache).values({
    cacheKey: e.key,
    mode: e.mode,
    coin: e.coin,
    timeframe: e.timeframe,
    configKey: e.configKey,
    configJson: JSON.stringify(e.config ?? {}),
    settingsJson: JSON.stringify(e.settings ?? {}),
    fingerprint: JSON.stringify(e.fingerprint ?? {}),
    resultJson: JSON.stringify(e.result),
    computedAt: e.computedAt,
    engineVersion: ENGINE_VERSION,
    hitCount: 0,
    lastHitAt: null
  }).onConflictDoNothing({ target: backtestCache.cacheKey });
  if (opts?.prune !== false)
    await pruneCacheGroup(ctx, e.mode, e.coin, e.timeframe);
}
async function pruneCacheGroup(ctx, mode, coin, timeframe) {
  const db = ctx.db();
  const rows = await db.select({
    fingerprint: backtestCache.fingerprint,
    computedAt: backtestCache.computedAt
  }).from(backtestCache).where(and(eq(backtestCache.mode, mode), eq(backtestCache.coin, coin), eq(backtestCache.timeframe, timeframe)));
  const newestByFp = new Map;
  for (const r of rows) {
    const t = r.computedAt.getTime();
    if (t > (newestByFp.get(r.fingerprint) ?? -1))
      newestByFp.set(r.fingerprint, t);
  }
  if (newestByFp.size <= 3)
    return;
  const keep = new Set([...newestByFp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([fp]) => fp));
  const stale = [...newestByFp.keys()].filter((fp) => !keep.has(fp));
  if (stale.length === 0)
    return;
  await db.delete(backtestCache).where(and(eq(backtestCache.mode, mode), eq(backtestCache.coin, coin), eq(backtestCache.timeframe, timeframe), inArray(backtestCache.fingerprint, stale)));
}
async function loadCacheStats(ctx) {
  const db = ctx.db();
  const rows = await db.select({
    mode: backtestCache.mode,
    n: sql`count(*)`
  }).from(backtestCache).groupBy(backtestCache.mode);
  const byMode = {};
  let total = 0;
  for (const r of rows) {
    byMode[r.mode] = r.n;
    total += r.n;
  }
  return { total, byMode };
}
var variantSignalMemo = new Map;
function memoVariantSignals(coinId, tf, candles) {
  const fp = `${candles.length}|${candles[0]?.t ?? 0}|${candles[candles.length - 1]?.t ?? 0}`;
  const key = `${coinId}|${tf}`;
  const hit = variantSignalMemo.get(key);
  if (hit && hit.fp === fp)
    return hit.signals;
  const signals = buildVariantSignals(candles);
  variantSignalMemo.set(key, { fp, signals });
  while (variantSignalMemo.size > 4) {
    const oldest = variantSignalMemo.keys().next().value;
    if (oldest === undefined)
      break;
    variantSignalMemo.delete(oldest);
  }
  return signals;
}
var wideResolverMemo = null;
function memoWideResolver(coinId, tf, candles) {
  const key = `${coinId}|${tf}|${candles.length}|${candles[0]?.t ?? 0}|${candles[candles.length - 1]?.t ?? 0}`;
  if (wideResolverMemo && wideResolverMemo.key === key)
    return wideResolverMemo.resolver;
  const resolver = makeSignalResolver(candles);
  wideResolverMemo = { key, resolver };
  return resolver;
}
async function restoreSearchSnapshot(ctx, payload) {
  const db = ctx.db();
  await db.delete(strategyResults);
  await db.delete(backtestRuns);
  await db.delete(crossValidationResults);
  await db.delete(portfolioResults);
  const inserted = await db.insert(backtestRuns).values({
    runAt: new Date(payload.run.runAt),
    source: payload.run.source,
    candleCount: payload.run.candleCount,
    firstDate: payload.run.firstDate,
    lastDate: payload.run.lastDate,
    combosTested: payload.run.combosTested,
    settingsJson: payload.run.settingsJson,
    searchJson: payload.run.searchJson,
    benchmarkJson: payload.run.benchmarkJson,
    winnerCurveJson: payload.run.winnerCurveJson,
    benchmarkCurveJson: payload.run.benchmarkCurveJson
  }).returning({ id: backtestRuns.id });
  const runRow = inserted[0];
  if (!runRow)
    throw new Error("Gagal memulihkan hasil pencarian tersimpan.");
  const statements = payload.results.map((r) => db.insert(strategyResults).values({ runId: runRow.id, ...r }));
  for (let i = 0;i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head)
      await db.batch([head, ...rest]);
  }
}
async function restoreSelectiveRows(ctx, payload) {
  const db = ctx.db();
  await db.delete(selectiveResults);
  const statements = payload.rows.map((r) => db.insert(selectiveResults).values({ ...r, runAt: new Date(payload.runAt) }));
  for (let i = 0;i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head)
      await db.batch([head, ...rest]);
  }
}
async function restoreFamilyRows(ctx, payload) {
  const db = ctx.db();
  await db.delete(familyResults);
  const statements = payload.rows.map((r) => db.insert(familyResults).values({ ...r, runAt: new Date(payload.runAt) }));
  for (let i = 0;i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head)
      await db.batch([head, ...rest]);
  }
}
async function restorePortfolioRows(ctx, payload) {
  const db = ctx.db();
  await db.delete(portfolioResults);
  const statements = payload.rows.map((r) => db.insert(portfolioResults).values({ ...r, runAt: new Date(payload.runAt) }));
  for (let i = 0;i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head)
      await db.batch([head, ...rest]);
  }
}
var cacheBackfillDone = false;
async function ensureCacheBackfill(ctx) {
  if (cacheBackfillDone)
    return;
  cacheBackfillDone = true;
  try {
    const db = ctx.db();
    const storedFp = (candleCount, firstDate, lastDate, source) => ({
      candleCount,
      firstCandleT: Date.parse(`${firstDate}T00:00:00Z`),
      lastCandleT: Date.parse(`${lastDate}T00:00:00Z`),
      source
    });
    const costsOf = (s) => ({
      feePct: s.feePct,
      fundingPctPerDay: s.fundingPctPerDay,
      leverage: s.leverage
    });
    const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
    const run = runs[0];
    if (run) {
      const s = JSON.parse(run.settingsJson);
      const costs = costsOf(s);
      const coin = s.coin ?? "SOL";
      const tf = s.timeframe ?? "1d";
      const fp = storedFp(run.candleCount, run.firstDate, run.lastDate, run.source);
      const resultRows = await db.select().from(strategyResults).where(eq(strategyResults.runId, run.id));
      const payload = {
        run: {
          runAt: run.runAt.toISOString(),
          source: run.source,
          candleCount: run.candleCount,
          firstDate: run.firstDate,
          lastDate: run.lastDate,
          combosTested: run.combosTested,
          settingsJson: run.settingsJson,
          searchJson: run.searchJson,
          benchmarkJson: run.benchmarkJson,
          winnerCurveJson: run.winnerCurveJson,
          benchmarkCurveJson: run.benchmarkCurveJson
        },
        results: resultRows.map((r) => ({
          comboKey: r.comboKey,
          modulesJson: r.modulesJson,
          variantsJson: r.variantsJson,
          exitKey: r.exitKey,
          exitJson: r.exitJson,
          moduleCount: r.moduleCount,
          totalReturn: r.totalReturn,
          apr: r.apr,
          ret2023: r.ret2023,
          ret2024: r.ret2024,
          ret2025: r.ret2025,
          ret2026: r.ret2026,
          maxDrawdown: r.maxDrawdown,
          winRate: r.winRate,
          trades: r.trades,
          sharpe: r.sharpe,
          finalEquity: r.finalEquity
        }))
      };
      await cacheStore(ctx, {
        key: cacheKeyFor({
          mode: "search",
          coin,
          timeframe: tf,
          config: null,
          settings: costs,
          fingerprint: fp
        }),
        mode: "search",
        coin,
        timeframe: tf,
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: payload,
        computedAt: run.runAt
      }, { prune: false });
    }
    const famRows = await db.select().from(familyResults).orderBy(asc(familyResults.id));
    const fHead = famRows[0];
    if (fHead) {
      const s = JSON.parse(fHead.settingsJson);
      const costs = costsOf(s);
      const gridRow = famRows.find((r) => r.family === "grid") ?? fHead;
      const basisRow = famRows.find((r) => r.family === "basis" && r.fundingSource !== "");
      const fp = {
        ...storedFp(gridRow.candleCount, gridRow.firstDate, gridRow.lastDate, gridRow.source),
        funding: basisRow ? { source: basisRow.fundingSource } : null
      };
      const payload = {
        runAt: fHead.runAt.toISOString(),
        rows: famRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        })
      };
      await cacheStore(ctx, {
        key: cacheKeyFor({
          mode: "families",
          coin: fHead.coin,
          timeframe: fHead.timeframe,
          config: null,
          settings: costs,
          fingerprint: fp
        }),
        mode: "families",
        coin: fHead.coin,
        timeframe: fHead.timeframe,
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: payload,
        computedAt: fHead.runAt
      }, { prune: false });
    }
    const selRows = await db.select().from(selectiveResults).orderBy(asc(selectiveResults.id));
    const sHead = selRows[0];
    if (sHead) {
      const s = JSON.parse(sHead.settingsJson);
      const costs = costsOf(s);
      const fp = {
        ...storedFp(sHead.candleCount, sHead.firstDate, sHead.lastDate, sHead.source),
        daily: {
          firstDate: sHead.firstDate,
          lastDate: sHead.lastDate,
          source: sHead.dailySource
        }
      };
      const payload = {
        runAt: sHead.runAt.toISOString(),
        rows: selRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        })
      };
      await cacheStore(ctx, {
        key: cacheKeyFor({
          mode: "selective",
          coin: sHead.coin,
          timeframe: "1h",
          config: null,
          settings: costs,
          extra: { maxPerDay: sHead.maxPerDay },
          fingerprint: fp
        }),
        mode: "selective",
        coin: sHead.coin,
        timeframe: "1h",
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: payload,
        computedAt: sHead.runAt
      }, { prune: false });
    }
    const cvRows = await db.select().from(crossValidationResults).orderBy(asc(crossValidationResults.id));
    const cHead = cvRows[0];
    if (cHead) {
      const s = JSON.parse(cHead.settingsJson);
      const costs = costsOf(s);
      const config = {
        modules: JSON.parse(cHead.modulesJson),
        variants: JSON.parse(cHead.variantsJson),
        exit: parseExitJson(cHead.exitJson)
      };
      for (const r of cvRows) {
        if (r.error)
          continue;
        const fp = storedFp(r.candleCount, r.firstDate, r.lastDate, r.source);
        const rowOut = {
          coin: r.coin,
          source: r.source,
          candleCount: r.candleCount,
          firstDate: r.firstDate,
          lastDate: r.lastDate,
          totalReturn: r.totalReturn,
          apr: r.apr,
          ret2023: r.ret2023,
          ret2024: r.ret2024,
          ret2025: r.ret2025,
          ret2026: r.ret2026,
          maxDrawdown: r.maxDrawdown,
          winRate: r.winRate,
          trades: r.trades,
          sharpe: r.sharpe,
          finalEquity: r.finalEquity,
          benchmarkTotal: r.benchmarkTotal,
          yearsPositive: r.yearsPositive,
          yearsWithData: r.yearsWithData,
          yearsList: JSON.parse(r.yearsListJson),
          passed: r.passed === 1,
          error: null
        };
        await cacheStore(ctx, {
          key: cacheKeyFor({
            mode: "crossvalidation",
            coin: r.coin,
            timeframe: cHead.timeframe,
            config,
            settings: costs,
            extra: {
              sourceCoin: cHead.sourceCoin,
              sourceTimeframe: cHead.timeframe
            },
            fingerprint: fp
          }),
          mode: "crossvalidation",
          coin: r.coin,
          timeframe: cHead.timeframe,
          configKey: null,
          config,
          settings: costs,
          fingerprint: fp,
          result: rowOut,
          computedAt: r.runAt
        }, { prune: false });
      }
    }
    const pRows = await db.select().from(portfolioResults).orderBy(asc(portfolioResults.id));
    const pHead = pRows[0];
    if (pHead) {
      const s = JSON.parse(pHead.settingsJson);
      const costs = costsOf(s);
      const legsRow = pRows.find((r) => r.legsJson !== "[]") ?? pHead;
      const legs = JSON.parse(legsRow.legsJson);
      const trendLeg = legs.find((l) => l.leg === "trend");
      const config = {
        trendComboKey: trendLeg?.configKey ?? "",
        trendSourceCoin: pHead.trendSourceCoin,
        trendSourceTimeframe: pHead.trendSourceTimeframe
      };
      const fp = {
        ...storedFp(pHead.candleCount, pHead.firstDate, pHead.lastDate, pHead.source),
        funding: pHead.fundingSource ? { source: pHead.fundingSource } : null
      };
      const payload = {
        runAt: pHead.runAt.toISOString(),
        rows: pRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        })
      };
      await cacheStore(ctx, {
        key: cacheKeyFor({
          mode: "portfolio",
          coin: pHead.coin,
          timeframe: pHead.timeframe,
          config,
          settings: costs,
          fingerprint: fp
        }),
        mode: "portfolio",
        coin: pHead.coin,
        timeframe: pHead.timeframe,
        configKey: null,
        config,
        settings: costs,
        fingerprint: fp,
        result: payload,
        computedAt: pHead.runAt
      }, { prune: false });
    }
  } catch {}
}
async function executeSearch(ctx, coin, tf, s, preloaded) {
  const settings = {
    feePct: s.feePct,
    fundingPctPerDay: s.fundingPctPerDay,
    leverage: s.leverage,
    timeframe: tf,
    coin: coin.id
  };
  const exitCatalog = exitCatalogFor(tf);
  const fetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url
    });
    return res.csv;
  };
  const { candles, source } = preloaded ?? await fetchCandles(tf, fetchCsv, coin);
  if (candles.length < 300) {
    throw new Error("Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.");
  }
  const variantSignals = memoVariantSignals(coin.id, tf, candles);
  const benchmark = runBenchmark(candles);
  const cx = buildCandleCtx(candles);
  const ev = makeEvaluator(cx, variantSignals, candles, settings);
  const evaluated = ev.evaluated;
  const { stageA, stageB, stageC } = runStagedSearch(ev, exitCatalog);
  const all = [...evaluated.values()].sort((a, b) => b.apr - a.apr);
  const winner = all[0];
  if (!winner)
    throw new Error("Tidak ada konfigurasi yang terhitung.");
  const stored = all.slice(0, 500);
  const winnerEntry = makeEntry(winner.modules, winner.variants);
  const winnerExitSig = winner.exit.mode === "indicator" && winner.exit.indicator ? ev.sigOf(winner.exit.indicator, "std") : null;
  const winnerFull = runCombo(cx, ev.voteOf(winnerEntry), winner.exit, winnerExitSig, settings, true, candles);
  const search = {
    totalConfigs: evaluated.size,
    stageA,
    stageB,
    stageC,
    variantSignals: variantSignals.size,
    exitConfigs: exitCatalog.length,
    timeframe: tf,
    candlesPerDay: TIMEFRAME_META[tf].candlesPerDay,
    coin: coin.id
  };
  const firstDate = new Date(candles[0]?.t ?? coin.startMs).toISOString().slice(0, 10);
  const lastDate = new Date(candles[candles.length - 1]?.t ?? Date.now()).toISOString().slice(0, 10);
  const benchmarkMetrics = {
    totalReturn: benchmark.totalReturn,
    apr: benchmark.apr,
    ret2023: benchmark.ret2023,
    ret2024: benchmark.ret2024,
    ret2025: benchmark.ret2025,
    ret2026: benchmark.ret2026,
    maxDrawdown: benchmark.maxDrawdown
  };
  const db = ctx.db();
  await db.delete(strategyResults);
  await db.delete(backtestRuns);
  await db.delete(crossValidationResults);
  await db.delete(portfolioResults);
  const inserted = await db.insert(backtestRuns).values({
    runAt: new Date,
    source,
    candleCount: candles.length,
    firstDate,
    lastDate,
    combosTested: evaluated.size,
    settingsJson: JSON.stringify(settings),
    searchJson: JSON.stringify(search),
    benchmarkJson: JSON.stringify(benchmarkMetrics),
    winnerCurveJson: JSON.stringify(winnerFull.curve),
    benchmarkCurveJson: JSON.stringify(benchmark.curve)
  }).returning({ id: backtestRuns.id });
  const runRow = inserted[0];
  if (!runRow)
    throw new Error("Gagal menyimpan hasil backtest.");
  const statements = stored.map((c) => db.insert(strategyResults).values({
    runId: runRow.id,
    comboKey: c.comboKey,
    modulesJson: JSON.stringify(c.modules),
    variantsJson: JSON.stringify(c.variants),
    exitKey: c.exit.key,
    exitJson: JSON.stringify(exitToJson(c.exit)),
    moduleCount: c.modules.length,
    totalReturn: c.totalReturn,
    apr: c.apr,
    ret2023: c.ret2023,
    ret2024: c.ret2024,
    ret2025: c.ret2025,
    ret2026: c.ret2026,
    maxDrawdown: c.maxDrawdown,
    winRate: c.winRate,
    trades: c.trades,
    sharpe: c.sharpe,
    finalEquity: c.finalEquity
  }));
  for (let i = 0;i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head)
      await db.batch([head, ...rest]);
  }
}
function parseWideCounts(raw) {
  try {
    const p = JSON.parse(raw);
    return { planned: p.planned ?? {}, executed: p.executed ?? {} };
  } catch {
    return { planned: {}, executed: {} };
  }
}
function buildWideVote(resolver, modules, variants, end) {
  const vote = new Int8Array(end);
  const first = modules[0];
  if (modules.length === 1 && first) {
    const s = resolver.sigOf(first, variants[first] ?? "std");
    vote.set(s.subarray(0, end));
    return vote;
  }
  const sigs = modules.map((m) => resolver.sigOf(m, variants[m] ?? "std"));
  for (let i = 0;i < end; i++) {
    let sum = 0;
    for (const sg of sigs)
      sum += sg[i] ?? 0;
    vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
  }
  return vote;
}
function stageAWindowEnd(candles) {
  for (let i = 0;i < candles.length; i++) {
    const cd = candles[i];
    if (cd && new Date(cd.t).getUTCFullYear() > 2024)
      return i;
  }
  return candles.length;
}
function wideCandidateValues(runId, stage, c) {
  return {
    runId,
    stage,
    category: c.category,
    comboKey: c.comboKey,
    modulesJson: JSON.stringify(c.modules),
    variantsJson: JSON.stringify(c.variants),
    exitKey: c.exit.key,
    exitJson: JSON.stringify(exitToJson(c.exit)),
    exitFamily: c.family,
    moduleCount: c.modules.length,
    totalReturn: c.metrics.totalReturn,
    apr: c.metrics.apr,
    ret2023: c.metrics.ret2023,
    ret2024: c.metrics.ret2024,
    ret2025: c.metrics.ret2025,
    ret2026: c.metrics.ret2026,
    maxDrawdown: c.metrics.maxDrawdown,
    winRate: c.metrics.winRate,
    trades: c.metrics.trades,
    sharpe: c.metrics.sharpe,
    finalEquity: c.metrics.finalEquity
  };
}
function wideRowToCandidate(r) {
  const exit = exitConfigOf(parseExitJson(r.exitJson));
  return {
    comboKey: r.comboKey,
    modules: JSON.parse(r.modulesJson),
    variants: JSON.parse(r.variantsJson),
    exit,
    category: r.category,
    family: r.exitFamily || (exit.family ?? ""),
    metrics: {
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity
    }
  };
}
async function mergeWideChunk(ctx, runId, stage, byCategory) {
  const db = ctx.db();
  for (const [category, chunkCands] of byCategory) {
    if (chunkCands.length === 0)
      continue;
    const stored = await db.select().from(wideResults).where(eq(wideResults.runId, runId));
    const byKey = new Map;
    for (const r of stored) {
      if (r.stage === stage && r.category === category) {
        byKey.set(r.comboKey, wideRowToCandidate(r));
      }
    }
    for (const c of chunkCands)
      byKey.set(c.comboKey, c);
    const merged = [...byKey.values()];
    let kept;
    if (stage === "a") {
      kept = pruneWideCandidates(merged, 5000, false);
    } else if (category === 1) {
      kept = [...merged].sort((a, b) => b.metrics.apr - a.metrics.apr);
    } else {
      kept = pruneWideCandidates(merged, 200, true);
    }
    await db.delete(wideResults).where(and(eq(wideResults.runId, runId), eq(wideResults.stage, stage), eq(wideResults.category, category)));
    const inserts = kept.map((c) => wideCandidateValues(runId, stage, c));
    for (let i = 0;i < inserts.length; i += 100) {
      const chunk = inserts.slice(i, i + 100);
      const [head, ...rest] = chunk;
      if (head) {
        await db.batch([
          db.insert(wideResults).values(head),
          ...rest.map((v) => db.insert(wideResults).values(v))
        ]);
      }
    }
  }
}
async function finalizeWideRun(ctx, runId, candles, resolver, settings) {
  const db = ctx.db();
  const rows = await db.select().from(wideResults).where(eq(wideResults.runId, runId));
  const finalRows = rows.filter((r) => r.stage === "final").sort((a, b) => b.apr - a.apr);
  const winner = finalRows[0];
  if (!winner) {
    await db.update(wideRuns).set({
      status: "error",
      error: "Tidak ada hasil final yang tersimpan untuk run ini.",
      updatedAt: new Date
    }).where(eq(wideRuns.id, runId));
    return;
  }
  const modules = JSON.parse(winner.modulesJson);
  const variants = JSON.parse(winner.variantsJson);
  const exitCfg = exitConfigOf(parseExitJson(winner.exitJson));
  const entry = { modules, variants };
  const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
  const vote = buildWideVote(resolver, modules, variants, candles.length);
  const cx = buildCandleCtx(candles);
  const full = runCombo(cx, vote, exitCfg, exitSig, settings, true, candles, false, atrSeries);
  const benchmark = runBenchmark(candles);
  await db.update(wideRuns).set({
    status: "done",
    stage: "done",
    winnerCurveJson: JSON.stringify(full.curve),
    benchmarkCurveJson: JSON.stringify(benchmark.curve),
    benchmarkJson: JSON.stringify({
      totalReturn: benchmark.totalReturn,
      apr: benchmark.apr,
      ret2023: benchmark.ret2023,
      ret2024: benchmark.ret2024,
      ret2025: benchmark.ret2025,
      ret2026: benchmark.ret2026,
      maxDrawdown: benchmark.maxDrawdown
    }),
    updatedAt: new Date
  }).where(eq(wideRuns.id, runId));
}
async function processWideChunk(ctx, run, budgetMs) {
  const db = ctx.db();
  const settings = JSON.parse(run.settingsJson);
  const coin = coinOf(run.coin);
  const tf = run.timeframe;
  const fetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url
    });
    return res.csv;
  };
  const { candles } = await fetchCandles(tf, fetchCsv, coin);
  if (candles.length < 300) {
    throw new Error("Data candle tidak cukup untuk pencarian luas pada timeframe ini.");
  }
  const resolver = memoWideResolver(coin.id, tf, candles);
  const candlesPerDay = TIMEFRAME_META[tf].candlesPerDay;
  const feeLev = settings.feePct / 100 * settings.leverage;
  const fundLev = settings.fundingPctPerDay / 100 / candlesPerDay * settings.leverage;
  const lev = settings.leverage;
  const startedAt = Date.now();
  const PAIR_CAP = 5000000;
  if (run.stage === "main") {
    const windowEnd = run.stageMode === "two" ? stageAWindowEnd(candles) : candles.length;
    const wctx = buildWideCtx(candles, windowEnd, candlesPerDay);
    const counts = parseWideCounts(run.countsJson);
    let executed = run.combosExecuted;
    let st = wideStateAt(run.cursorEntry);
    const byCategory = new Map;
    let pairs = 0;
    let sinceCheck = 0;
    while (!st.done) {
      const entry = wideEntryFromState(st);
      const vote = buildWideVote(resolver, entry.modules, entry.variants, windowEnd);
      const category = categoryOfSize(entry.size);
      const catKey = String(category);
      for (const exitCfg of entry.exits) {
        const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
        const m = runWideSim(wctx, vote, exitCfg, exitSig, atrSeries, feeLev, fundLev, lev);
        pairs += 1;
        executed += 1;
        counts.executed[catKey] = (counts.executed[catKey] ?? 0) + 1;
        const cand = {
          comboKey: `${entryKeyOf(entry.modules, entry.variants)}|${exitCfg.key}`,
          modules: entry.modules,
          variants: entry.variants,
          exit: exitCfg,
          category,
          family: exitCfg.family ?? "",
          metrics: m
        };
        const arr = byCategory.get(category);
        if (arr)
          arr.push(cand);
        else
          byCategory.set(category, [cand]);
      }
      wideStateAdvance(st);
      sinceCheck += 1;
      if (sinceCheck >= 256) {
        sinceCheck = 0;
        for (const [cat, arr] of byCategory) {
          if (arr.length > 4000) {
            byCategory.set(cat, pruneWideCandidates(arr, 2500, true));
          }
        }
        if (pairs >= PAIR_CAP || Date.now() - startedAt >= budgetMs)
          break;
      }
    }
    const stage = run.stageMode === "two" ? "a" : "final";
    await mergeWideChunk(ctx, run.id, stage, byCategory);
    const mainDone = st.done;
    await db.update(wideRuns).set({
      cursorEntry: st.index,
      combosExecuted: executed,
      combosStageA: run.stageMode === "two" ? executed : run.combosStageA,
      countsJson: JSON.stringify(counts),
      stage: mainDone && run.stageMode === "two" ? "B" : run.stage,
      updatedAt: new Date
    }).where(eq(wideRuns.id, run.id));
    if (mainDone && run.stageMode !== "two") {
      await finalizeWideRun(ctx, run.id, candles, resolver, settings);
    }
    return;
  }
  if (run.stage === "B") {
    const wctx = buildWideCtx(candles, candles.length, candlesPerDay);
    const all = await db.select().from(wideResults).where(eq(wideResults.runId, run.id)).orderBy(asc(wideResults.id));
    const candidates = all.filter((r) => r.stage === "a");
    let cursor = run.cursorCandidate;
    let stageB = run.combosStageB;
    const inserts = [];
    const evaluatedNow = [];
    while (cursor < candidates.length) {
      const row = candidates[cursor];
      if (!row)
        break;
      const cand = wideRowToCandidate(row);
      const modules = cand.modules;
      const vote = buildWideVote(resolver, modules, cand.variants, candles.length);
      const { exitSig, atrSeries } = resolveExitInputs(resolver, { modules, variants: cand.variants }, cand.exit);
      cand.metrics = runWideSim(wctx, vote, cand.exit, exitSig, atrSeries, feeLev, fundLev, lev);
      inserts.push(wideCandidateValues(run.id, "final", cand));
      evaluatedNow.push(cand);
      cursor += 1;
      stageB += 1;
      if (inserts.length >= 5000 || inserts.length >= 100 && Date.now() - startedAt >= budgetMs) {
        break;
      }
    }
    for (let i = 0;i < inserts.length; i += 100) {
      const chunk = inserts.slice(i, i + 100);
      const [head, ...rest] = chunk;
      if (head) {
        await db.batch([
          db.insert(wideResults).values(head),
          ...rest.map((v) => db.insert(wideResults).values(v))
        ]);
      }
    }
    await db.update(wideRuns).set({
      cursorCandidate: cursor,
      combosStageB: stageB,
      updatedAt: new Date
    }).where(eq(wideRuns.id, run.id));
    if (cursor >= candidates.length) {
      await db.delete(wideResults).where(eq(wideResults.runId, run.id));
      const finalRows = all.filter((r) => r.stage === "final").map(wideRowToCandidate);
      const byCat = new Map;
      for (const c of [...finalRows, ...evaluatedNow]) {
        const arr = byCat.get(c.category);
        if (arr)
          arr.push(c);
        else
          byCat.set(c.category, [c]);
      }
      const kept = [];
      for (const [category, arr] of byCat) {
        const pruned = category === 1 ? [...arr].sort((a, b) => b.metrics.apr - a.metrics.apr) : pruneWideCandidates(arr, 200, true);
        for (const c of pruned)
          kept.push(wideCandidateValues(run.id, "final", c));
      }
      for (let i = 0;i < kept.length; i += 100) {
        const chunk = kept.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head) {
          await db.batch([
            db.insert(wideResults).values(head),
            ...rest.map((v) => db.insert(wideResults).values(v))
          ]);
        }
      }
      await finalizeWideRun(ctx, run.id, candles, resolver, settings);
    }
    return;
  }
}
async function calibrateWide(candles, resolver, settings) {
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const wctx = buildWideCtx(candles, candles.length, candlesPerDay);
  const feeLev = settings.feePct / 100 * settings.leverage;
  const fundLev = settings.fundingPctPerDay / 100 / candlesPerDay * settings.leverage;
  const offsets = [0, 6450, 199006];
  let pairs = 0;
  const t0 = Date.now();
  for (const offset of offsets) {
    const target = offset === 0 ? 1000 : 500;
    let st = wideStateAt(offset);
    let doneHere = 0;
    while (!st.done && doneHere < target) {
      const entry = wideEntryFromState(st);
      const vote = buildWideVote(resolver, entry.modules, entry.variants, candles.length);
      for (const exitCfg of entry.exits) {
        const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
        runWideSim(wctx, vote, exitCfg, exitSig, atrSeries, feeLev, fundLev, settings.leverage);
        pairs += 1;
        doneHere += 1;
        if (doneHere >= target)
          break;
      }
      wideStateAdvance(st);
    }
  }
  const elapsedSec = Math.max((Date.now() - t0) / 1000, 0.001);
  const pairsPerSec = pairs / elapsedSec;
  const plan = widePlanCounts();
  const projectedHours = plan.totalPairs / pairsPerSec / 3600;
  return { measuredPairs: pairs, pairsPerSec, projectedHours };
}
var coinEnum = _enum([
  "SOL",
  "ETH",
  "BTC",
  "DOGE",
  "XRP",
  "PEPE",
  "SUI",
  "NEAR",
  "TRX",
  "XAUUSD",
  "HYPE"
]);
async function tradesCacheDescriptor(ctx, mode, key) {
  const db = ctx.db();
  if (mode === "wide") {
    const rows = await db.select().from(wideResults).where(eq(wideResults.stage, "final"));
    const row = rows.find((r) => r.comboKey === key);
    if (!row)
      return null;
    const runRows = await db.select().from(wideRuns).where(eq(wideRuns.id, row.runId));
    const run = runRows[0];
    if (!run)
      return null;
    const settings = JSON.parse(run.settingsJson);
    return {
      coin: settings.coin ?? run.coin,
      timeframe: settings.timeframe ?? run.timeframe,
      settings,
      fingerprint: {
        candleCount: run.candleCount,
        firstDate: run.firstDate,
        lastDate: run.lastDate,
        source: run.source
      }
    };
  }
  if (mode === "search") {
    const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
    const run = runs[0];
    if (!run)
      return null;
    const rows = await db.select().from(strategyResults).where(eq(strategyResults.runId, run.id));
    if (!rows.some((r) => r.comboKey === key))
      return null;
    const settings = JSON.parse(run.settingsJson);
    return {
      coin: settings.coin ?? "SOL",
      timeframe: settings.timeframe ?? "1d",
      settings,
      fingerprint: {
        candleCount: run.candleCount,
        firstDate: run.firstDate,
        lastDate: run.lastDate,
        source: run.source
      }
    };
  }
  if (mode === "selective") {
    const rows = await db.select().from(selectiveResults);
    const row = rows.find((r) => r.comboKey === key);
    if (!row)
      return null;
    const settings = JSON.parse(row.settingsJson);
    return {
      coin: row.coin,
      timeframe: "1h",
      settings: { ...settings, maxPerDay: row.maxPerDay },
      fingerprint: {
        candleCount: row.candleCount,
        firstDate: row.firstDate,
        lastDate: row.lastDate,
        source: row.source,
        dailySource: row.dailySource
      }
    };
  }
  const famRows = await db.select().from(familyResults).where(eq(familyResults.family, mode));
  const row = famRows.find((r) => r.configKey === key);
  if (!row)
    return null;
  const settings = JSON.parse(row.settingsJson);
  return {
    coin: row.coin,
    timeframe: row.timeframe,
    settings,
    fingerprint: {
      candleCount: row.candleCount,
      firstDate: row.firstDate,
      lastDate: row.lastDate,
      source: row.source,
      fundingSource: row.fundingSource
    }
  };
}
async function computeTradesReplay(ctx, args) {
  const db = ctx.db();
  const fetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url
    });
    return res.csv;
  };
  if (args.mode === "wide") {
    const rows = await db.select().from(wideResults).where(eq(wideResults.stage, "final"));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error("Konfigurasi ini tidak ditemukan di hasil pencarian luas tersimpan.");
    }
    const wideRunRows = await db.select().from(wideRuns).where(eq(wideRuns.id, row.runId));
    const wideRun = wideRunRows[0];
    if (!wideRun) {
      throw new Error("Run pencarian luas asal konfigurasi ini tidak ditemukan.");
    }
    const storedSettings = JSON.parse(wideRun.settingsJson);
    const settings = {
      ...storedSettings,
      timeframe: storedSettings.timeframe ?? "1d",
      coin: storedSettings.coin ?? "SOL"
    };
    const coin = coinOf(settings.coin);
    const tf = settings.timeframe;
    const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);
    const candles = replayWindow(fresh, wideRun.firstDate, wideRun.lastDate, wideRun.candleCount);
    if (candles.length < 100) {
      throw new Error("Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.");
    }
    const resolver = makeSignalResolver(candles);
    const cx = buildCandleCtx(candles);
    const modules = JSON.parse(row.modulesJson);
    const variants = JSON.parse(row.variantsJson);
    const entry = makeEntry(modules, variants);
    const vote = buildWideVote(resolver, modules, variants, candles.length);
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
    const m = runCombo(cx, vote, exitCfg, exitSig, settings, false, candles, true, atrSeries);
    return tradesResponseOf(args.mode, args.key, coin.id, tf, m.tradeList, row.trades, row.winRate);
  }
  if (args.mode === "search") {
    const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
    const run = runs[0];
    if (!run) {
      throw new Error("Belum ada hasil pencarian tersimpan \u2014 jalankan mode Pencarian dulu.");
    }
    const rows = await db.select().from(strategyResults).where(eq(strategyResults.runId, run.id));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error("Konfigurasi ini tidak ditemukan di snapshot pencarian tersimpan.");
    }
    const storedSettings = JSON.parse(run.settingsJson);
    const settings = {
      ...storedSettings,
      timeframe: storedSettings.timeframe ?? "1d",
      coin: storedSettings.coin ?? "SOL"
    };
    const coin = coinOf(settings.coin);
    const tf = settings.timeframe;
    const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);
    const candles = replayWindow(fresh, run.firstDate, run.lastDate, run.candleCount);
    if (candles.length < 100) {
      throw new Error("Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.");
    }
    const variantSignals = memoVariantSignals(coin.id, tf, candles);
    const cx = buildCandleCtx(candles);
    const ev = makeEvaluator(cx, variantSignals, candles, settings);
    const entry = makeEntry(JSON.parse(row.modulesJson), JSON.parse(row.variantsJson));
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const exitSig = exitCfg.mode === "indicator" && exitCfg.indicator ? ev.sigOf(exitCfg.indicator, "std") : null;
    const m = runCombo(cx, ev.voteOf(entry), exitCfg, exitSig, settings, false, candles, true);
    return tradesResponseOf(args.mode, args.key, coin.id, tf, m.tradeList, row.trades, row.winRate);
  }
  if (args.mode === "selective") {
    const rows = await db.select().from(selectiveResults).orderBy(asc(selectiveResults.id));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error("Konfigurasi ini tidak ditemukan di snapshot mode selektif tersimpan.");
    }
    const settings = JSON.parse(row.settingsJson);
    const coin = coinOf(row.coin);
    const hourly = await fetchCandles("1h", fetchCsv, coin);
    const candles = replayWindow(hourly.candles, row.firstDate, row.lastDate, row.candleCount);
    if (candles.length < 100) {
      throw new Error("Data candle 1 jam untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.");
    }
    const daily = await fetchCandles("1d", fetchCsv, coin);
    const dailyCandles = daily.candles.filter((c) => isoDayOf(c.t) <= row.lastDate);
    const gate = buildDailyGate(dailyCandles, candles);
    const variantSignals = memoVariantSignals(coin.id, "1h", candles);
    const cx = buildCandleCtx(candles);
    const sigOf = (mod, variant) => {
      const s = variantSignals.get(`${mod}:${variant}`);
      if (!s)
        throw new Error(`Sinyal hilang: ${mod}:${variant}`);
      return s;
    };
    const entry = makeEntry(JSON.parse(row.modulesJson), JSON.parse(row.variantsJson));
    const sigs = entry.modules.map((m) => sigOf(m, entry.variants[m] ?? "std"));
    const vote = new Int8Array(cx.n);
    for (let i = 0;i < cx.n; i++) {
      let sum = 0;
      for (const sg of sigs)
        sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const exitSig = exitCfg.mode === "indicator" && exitCfg.indicator ? sigOf(exitCfg.indicator, "std") : null;
    const m = runComboSelective(cx, vote, exitCfg, exitSig, settings, false, candles, gate, row.maxPerDay, true);
    return tradesResponseOf(args.mode, args.key, coin.id, "1h", m.tradeList, row.trades, row.winRate);
  }
  const famRows = await db.select().from(familyResults).where(eq(familyResults.family, args.mode));
  const row = famRows.find((r) => r.configKey === args.key);
  if (!row) {
    throw new Error("Konfigurasi ini tidak ditemukan di snapshot grid & basis tersimpan.");
  }
  const settings = JSON.parse(row.settingsJson);
  const coin = coinOf(row.coin);
  const tf = row.timeframe;
  const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);
  if (args.mode === "grid") {
    const cfg = GRID_CATALOG.find((c) => c.key === args.key);
    if (!cfg) {
      throw new Error("Konfigurasi grid ini tidak dikenal.");
    }
    const candles = replayWindow(fresh, row.firstDate, row.lastDate, row.candleCount);
    if (candles.length < 100) {
      throw new Error("Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.");
    }
    const cx = buildCandleCtx(candles);
    const m = runGrid(cx, candles, cfg, settings, false, true);
    return tradesResponseOf(args.mode, args.key, coin.id, tf, m.tradeList, row.trades, row.winRate);
  }
  const cfg = BASIS_CATALOG.find((c) => c.key === args.key);
  if (!cfg) {
    throw new Error("Konfigurasi basis ini tidak dikenal.");
  }
  const funding = await fetchFundingRates(fetchCsv, coin);
  if (funding.length < 200) {
    throw new Error("Arsip funding untuk aset ini tidak cukup untuk memainkan ulang konfigurasi basis.");
  }
  const firstFundingT = funding[0]?.t ?? 0;
  const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
  const subAll = fresh.filter((c) => c.t >= firstFundingT - candleMs);
  const sub = replayWindow(subAll, row.firstDate, row.lastDate, row.candleCount);
  if (sub.length < 100) {
    throw new Error("Jendela funding untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.");
  }
  const subCx = buildCandleCtx(sub);
  const m = runBasis(subCx, sub, funding, cfg, settings, false, true);
  return tradesResponseOf(args.mode, args.key, coin.id, tf, m.tradeList, row.trades, row.winRate);
}
var Actions = {
  getLatest: defineAction({
    description: "Returns the most recent strategy-search snapshot: run metadata, search stage counts, benchmark, equity curves, the best configurations' metrics (entry variants + exit rule), the latest cross-asset validation result when one has been run, the latest alternative-family (grid + funding/basis) results when run, the latest combined-portfolio test (basis + grid + trend legs blended under four allocation presets) when run, and the latest selective-mode result (daily regime gate + per-day entry cap) when run. Also returns cache statistics for the persistent backtest-result store (hasil tersimpan: total stored results per mode); on plain reads cache.served is null \u2014 run* responses fill it with whether that run's result came from the store, its original compute time, and the data it covers.",
    request: object({
      coin: coinEnum.optional(),
      timeframe: _enum(["15m", "1h", "1d"]).optional()
    }),
    response: snapshotShape,
    async handler(ctx, args) {
      return loadSnapshot(ctx, args.coin, args.timeframe);
    }
  }),
  getTop3: defineAction({
    description: "Returns the permanently stored Top 3 configurations per (asset, timeframe) for both standard Pencarian (from backtest_cache) and Pencarian Luas (from wide_runs + wide_results), automatically reflecting the latest run for each combination.",
    request: object({}),
    response: object({
      groups: array(object({
        source: _enum(["search", "wide"]),
        coin: coinEnum,
        timeframe: _enum(["15m", "1h", "1d"]),
        computedAt: string2(),
        firstDate: string2(),
        lastDate: string2(),
        benchmarkCurve: array(object({ t: number2(), v: number2() })),
        items: array(object({
          comboKey: string2(),
          modules: array(string2()),
          variants: record(string2(), string2()),
          exit: exitShape,
          totalReturn: number2(),
          apr: number2(),
          ret2023: number2(),
          ret2024: number2(),
          ret2025: number2(),
          ret2026: number2(),
          maxDrawdown: number2(),
          winRate: number2(),
          trades: number2(),
          sharpe: number2(),
          finalEquity: number2()
        }))
      }))
    }),
    async handler(ctx) {
      const db = ctx.db();
      const groups = [];
      const searchRows = await db.select().from(backtestCache).where(and(eq(backtestCache.mode, "search"), isNull(backtestCache.configKey))).orderBy(desc(backtestCache.computedAt));
      const seenSearch = new Set;
      for (const r of searchRows) {
        const key = `${r.coin}:${r.timeframe}`;
        if (seenSearch.has(key))
          continue;
        seenSearch.add(key);
        try {
          const payload = JSON.parse(r.resultJson);
          const top3 = [...payload.results ?? []].sort((a, b) => b.apr - a.apr).slice(0, 3).map((x) => ({
            comboKey: x.comboKey,
            modules: JSON.parse(x.modulesJson),
            variants: JSON.parse(x.variantsJson),
            exit: parseExitJson(x.exitJson),
            totalReturn: x.totalReturn,
            apr: x.apr,
            ret2023: x.ret2023,
            ret2024: x.ret2024,
            ret2025: x.ret2025,
            ret2026: x.ret2026,
            maxDrawdown: x.maxDrawdown,
            winRate: x.winRate,
            trades: x.trades,
            sharpe: x.sharpe,
            finalEquity: x.finalEquity
          }));
          if (top3.length > 0) {
            groups.push({
              source: "search",
              coin: r.coin,
              timeframe: r.timeframe,
              computedAt: r.computedAt.toISOString(),
              firstDate: payload.run.firstDate,
              lastDate: payload.run.lastDate,
              benchmarkCurve: JSON.parse(payload.run.benchmarkCurveJson),
              items: top3
            });
          }
        } catch {}
      }
      const wRuns = await db.select().from(wideRuns).where(eq(wideRuns.status, "done")).orderBy(desc(wideRuns.id));
      const seenWide = new Set;
      for (const wr of wRuns) {
        const key = `${wr.coin}:${wr.timeframe}`;
        if (seenWide.has(key))
          continue;
        seenWide.add(key);
        const wRows = await db.select().from(wideResults).where(and(eq(wideResults.runId, wr.id), eq(wideResults.stage, "final"))).orderBy(desc(wideResults.apr)).limit(3);
        if (wRows.length > 0) {
          groups.push({
            source: "wide",
            coin: wr.coin,
            timeframe: wr.timeframe,
            computedAt: (wr.updatedAt ?? wr.createdAt).toISOString(),
            firstDate: wr.firstDate,
            lastDate: wr.lastDate,
            benchmarkCurve: JSON.parse(wr.benchmarkCurveJson),
            items: wRows.map((x) => ({
              comboKey: x.comboKey,
              modules: JSON.parse(x.modulesJson),
              variants: JSON.parse(x.variantsJson),
              exit: parseExitJson(x.exitJson),
              totalReturn: x.totalReturn,
              apr: x.apr,
              ret2023: x.ret2023,
              ret2024: x.ret2024,
              ret2025: x.ret2025,
              ret2026: x.ret2026,
              maxDrawdown: x.maxDrawdown,
              winRate: x.winRate,
              trades: x.trades,
              sharpe: x.sharpe,
              finalEquity: x.finalEquity
            }))
          });
        }
      }
      return { groups };
    }
  }),
  runBacktest: defineAction({
    description: "Fetches fresh candles for the chosen asset (SOL, ETH, BTC, DOGE, XRP, PEPE, SUI, NEAR, TRX, XAUUSD \u2014 spot gold via tokenized-gold PAXGUSDT archives, Coinbase PAXG-USD tail, and Yahoo GC=F daily fallback; TRX has no Coinbase listing, so it is served archive-first from Binance Vision with a Yahoo TRX-USD fallback; HYPE launched only in December 2024, so its daily candles come from Hyperliquid's own API (full history since launch) and its 15m/1h candles from KuCoin spot HYPE-USDT, listed 2024-12-07, with a Coinbase HYPE-USD tail and Hyperliquid/Binance-Vision fallbacks; Yahoo has no HYPE ticker) and timeframe (15m scalping, 1h intraday, 1d swing \u2014 covering 2023\u2192today, or May 2023\u2192today for PEPE/SUI which listed then, or December 2024\u2192today for HYPE on every timeframe; intraday history from the Binance Vision archive plus a Coinbase tail where the asset is listed there) and runs the staged exhaustive search with identical scope on every timeframe: all indicator subsets, per-indicator parameter variants, and timeframe-appropriate indicator/percent exit rules; stores and returns the new snapshot. Hasil tersimpan: the result is registered under a deterministic key (engine version + asset/timeframe + cost settings + the fetched candles' fingerprint); repeating the identical request on identical data serves the stored snapshot without re-running the search (cache.served.fromCache), while new candles change the fingerprint and trigger a real recompute.",
    request: object({
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(0.5).default(0.02),
      leverage: number2().int().min(1).max(10).default(1),
      timeframe: _enum(["15m", "1h", "1d"]).default("15m"),
      coin: coinEnum.default("SOL")
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const coin = coinOf(args.coin);
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage
      };
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(args.timeframe, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error("Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.");
      }
      const fp = fingerprintOf2(candles, source);
      const headerKey = cacheKeyFor({
        mode: "search",
        coin: coin.id,
        timeframe: args.timeframe,
        config: null,
        settings: costs,
        fingerprint: fp
      });
      const hit = await cacheLookup(ctx, headerKey);
      if (hit) {
        await restoreSearchSnapshot(ctx, hit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "search",
          fromCache: true,
          computedAt: hit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: new Date(fp.lastCandleT).toISOString().slice(0, 10)
        };
        ctx.invalidateQueries();
        return snap;
      }
      await executeSearch(ctx, coin, args.timeframe, costs, {
        candles,
        source
      });
      const db = ctx.db();
      const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
      const runRow = runs[0];
      if (runRow) {
        const resultRows = await db.select().from(strategyResults).where(eq(strategyResults.runId, runRow.id));
        const payload = {
          run: {
            runAt: runRow.runAt.toISOString(),
            source: runRow.source,
            candleCount: runRow.candleCount,
            firstDate: runRow.firstDate,
            lastDate: runRow.lastDate,
            combosTested: runRow.combosTested,
            settingsJson: runRow.settingsJson,
            searchJson: runRow.searchJson,
            benchmarkJson: runRow.benchmarkJson,
            winnerCurveJson: runRow.winnerCurveJson,
            benchmarkCurveJson: runRow.benchmarkCurveJson
          },
          results: resultRows.map((r) => ({
            comboKey: r.comboKey,
            modulesJson: r.modulesJson,
            variantsJson: r.variantsJson,
            exitKey: r.exitKey,
            exitJson: r.exitJson,
            moduleCount: r.moduleCount,
            totalReturn: r.totalReturn,
            apr: r.apr,
            ret2023: r.ret2023,
            ret2024: r.ret2024,
            ret2025: r.ret2025,
            ret2026: r.ret2026,
            maxDrawdown: r.maxDrawdown,
            winRate: r.winRate,
            trades: r.trades,
            sharpe: r.sharpe,
            finalEquity: r.finalEquity
          }))
        };
        await cacheStore(ctx, {
          key: headerKey,
          mode: "search",
          coin: coin.id,
          timeframe: args.timeframe,
          configKey: null,
          config: null,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: runRow.runAt
        });
        for (const r of resultRows) {
          const cfg = {
            comboKey: r.comboKey,
            modules: JSON.parse(r.modulesJson),
            variants: JSON.parse(r.variantsJson),
            exit: parseExitJson(r.exitJson)
          };
          await cacheStore(ctx, {
            key: cacheKeyFor({
              mode: "search",
              coin: coin.id,
              timeframe: args.timeframe,
              config: cfg,
              settings: costs,
              fingerprint: fp
            }),
            mode: "search",
            coin: coin.id,
            timeframe: args.timeframe,
            configKey: r.comboKey,
            config: cfg,
            settings: costs,
            fingerprint: fp,
            result: {
              ...cfg,
              moduleCount: r.moduleCount,
              totalReturn: r.totalReturn,
              apr: r.apr,
              ret2023: r.ret2023,
              ret2024: r.ret2024,
              ret2025: r.ret2025,
              ret2026: r.ret2026,
              maxDrawdown: r.maxDrawdown,
              winRate: r.winRate,
              trades: r.trades,
              sharpe: r.sharpe,
              finalEquity: r.finalEquity
            },
            computedAt: runRow.runAt
          }, { prune: false });
        }
        await pruneCacheGroup(ctx, "search", coin.id, args.timeframe);
      }
      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "search",
        fromCache: false,
        computedAt: new Date().toISOString(),
        candleCount: fp.candleCount,
        lastDate: new Date(fp.lastCandleT).toISOString().slice(0, 10)
      };
      ctx.invalidateQueries();
      return snap;
    }
  }),
  runCrossValidation: defineAction({
    description: "Cross-asset validation: takes ONE configuration from the current search snapshot (the APR winner by default, or the stored configuration named by comboKey) and replays it exactly as-is \u2014 same indicator modules, parameter variants, and exit rule \u2014 on fresh candles of every asset in the catalog at the snapshot's timeframe, with the given fee/funding/leverage. Each asset is marked pass/fail: total return positive, per-year return positive in at least 3 of the years that asset actually has data for, and total return beating that asset's own Buy & Hold. Optionally, sourceCoin/sourceTimeframe first (re)run the staged search for that asset/timeframe so its winner becomes the configuration under test. Stores the per-asset rows and returns the full snapshot including the validation. Hasil tersimpan: each asset's replay is cached per (configuration, target asset, cost settings, that asset's candle fingerprint) \u2014 a repeat validation serves the assets already computed and only evaluates the rest. Historical backtest only \u2014 no paper or live trading.",
    request: object({
      comboKey: string2().max(300).optional(),
      sourceCoin: coinEnum.optional(),
      sourceTimeframe: _enum(["15m", "1h", "1d"]).optional(),
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(0.5).default(0.02),
      leverage: number2().int().min(1).max(10).default(1)
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage
      };
      let snap = await loadSnapshot(ctx);
      const curCoin = snap.run?.settings.coin ?? "SOL";
      const curTf = snap.run?.settings.timeframe ?? "1d";
      const needSearch = !snap.run || args.sourceCoin !== undefined && args.sourceCoin !== curCoin || args.sourceTimeframe !== undefined && args.sourceTimeframe !== curTf;
      if (needSearch) {
        const coin = args.sourceCoin ? coinOf(args.sourceCoin) : coinOf(curCoin);
        const tf = args.sourceTimeframe ?? curTf;
        await executeSearch(ctx, coin, tf, costs);
        snap = await loadSnapshot(ctx);
      }
      if (!snap.run || snap.results.length === 0) {
        throw new Error("Belum ada hasil pencarian untuk divalidasi. Jalankan pencarian dulu.");
      }
      const tf = snap.run.settings.timeframe ?? "1d";
      const sourceCoin = coinOf(snap.run.settings.coin);
      const picked = (args.comboKey ? snap.results.find((r) => r.comboKey === args.comboKey) : undefined) ?? [...snap.results].sort((a, b) => b.apr - a.apr)[0];
      if (!picked) {
        throw new Error("Konfigurasi yang akan diuji tidak ditemukan.");
      }
      const entry = makeEntry(picked.modules, picked.variants);
      const exitCfg = {
        key: picked.exit.key,
        mode: picked.exit.mode,
        indicator: picked.exit.indicator ?? null,
        tpPct: picked.exit.tpPct,
        slPct: picked.exit.slPct,
        label: picked.exit.label,
        short: picked.exit.short
      };
      const settings = { ...costs, timeframe: tf, coin: sourceCoin.id };
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const runAt = new Date;
      const hitMeta = new Map;
      const crossConfig = {
        modules: picked.modules,
        variants: picked.variants,
        exit: picked.exit
      };
      const evalCoin = async (target) => {
        const blank = {
          coin: target.id,
          source: "",
          candleCount: 0,
          firstDate: "",
          lastDate: "",
          totalReturn: 0,
          apr: 0,
          ret2023: 0,
          ret2024: 0,
          ret2025: 0,
          ret2026: 0,
          maxDrawdown: 0,
          winRate: 0,
          trades: 0,
          sharpe: 0,
          finalEquity: 0,
          benchmarkTotal: 0,
          yearsPositive: 0,
          yearsWithData: 0,
          yearsList: [],
          passed: false,
          error: null
        };
        try {
          const { candles, source } = await fetchCandles(tf, fetchCsv, target);
          if (candles.length < 300) {
            throw new Error("Data candle tidak cukup untuk aset ini pada timeframe ini.");
          }
          const fp = fingerprintOf2(candles, source);
          const assetKey = cacheKeyFor({
            mode: "crossvalidation",
            coin: target.id,
            timeframe: tf,
            config: crossConfig,
            settings: costs,
            extra: { sourceCoin: sourceCoin.id, sourceTimeframe: tf },
            fingerprint: fp
          });
          const hitRow = await cacheLookup(ctx, assetKey);
          if (hitRow) {
            hitMeta.set(target.id, hitRow.computedAt);
            return hitRow.result;
          }
          const variantSignals = memoVariantSignals(target.id, tf, candles);
          const cx = buildCandleCtx(candles);
          const ev = makeEvaluator(cx, variantSignals, candles, settings);
          const m = ev.evalEntry(entry, exitCfg);
          const bench = runBenchmark(candles);
          const yearSet = new Set;
          for (const y of cx.yearOf) {
            if (y >= 2023 && y <= 2026)
              yearSet.add(y);
          }
          const yearsList = [...yearSet].sort((a, b) => a - b);
          const rets = {
            2023: m.ret2023,
            2024: m.ret2024,
            2025: m.ret2025,
            2026: m.ret2026
          };
          const yearsPositive = yearsList.filter((y) => (rets[y] ?? 0) > 0).length;
          const passed = m.totalReturn > 0 && yearsPositive >= Math.min(3, yearsList.length) && m.totalReturn > bench.totalReturn;
          const out = {
            coin: target.id,
            source,
            candleCount: candles.length,
            firstDate: new Date(candles[0]?.t ?? target.startMs).toISOString().slice(0, 10),
            lastDate: new Date(candles[candles.length - 1]?.t ?? Date.now()).toISOString().slice(0, 10),
            totalReturn: m.totalReturn,
            apr: m.apr,
            ret2023: m.ret2023,
            ret2024: m.ret2024,
            ret2025: m.ret2025,
            ret2026: m.ret2026,
            maxDrawdown: m.maxDrawdown,
            winRate: m.winRate,
            trades: m.trades,
            sharpe: m.sharpe,
            finalEquity: m.finalEquity,
            benchmarkTotal: bench.totalReturn,
            yearsPositive,
            yearsWithData: yearsList.length,
            yearsList,
            passed,
            error: null
          };
          await cacheStore(ctx, {
            key: assetKey,
            mode: "crossvalidation",
            coin: target.id,
            timeframe: tf,
            configKey: null,
            config: crossConfig,
            settings: costs,
            fingerprint: fp,
            result: out,
            computedAt: new Date
          });
          return out;
        } catch (e) {
          return {
            ...blank,
            error: e instanceof Error ? e.message : "Data aset ini gagal diambil."
          };
        }
      };
      const rows = await mapPool(COIN_IDS.map((id) => COINS[id]), 3, evalCoin);
      const db = ctx.db();
      await db.delete(crossValidationResults);
      const statements = rows.map((r) => db.insert(crossValidationResults).values({
        runAt: hitMeta.get(r.coin) ?? runAt,
        sourceCoin: sourceCoin.id,
        timeframe: tf,
        modulesJson: JSON.stringify(picked.modules),
        variantsJson: JSON.stringify(picked.variants),
        exitJson: JSON.stringify(picked.exit),
        settingsJson: JSON.stringify(settings),
        coin: r.coin,
        source: r.source,
        candleCount: r.candleCount,
        firstDate: r.firstDate,
        lastDate: r.lastDate,
        totalReturn: r.totalReturn,
        apr: r.apr,
        ret2023: r.ret2023,
        ret2024: r.ret2024,
        ret2025: r.ret2025,
        ret2026: r.ret2026,
        maxDrawdown: r.maxDrawdown,
        winRate: r.winRate,
        trades: r.trades,
        sharpe: r.sharpe,
        finalEquity: r.finalEquity,
        benchmarkTotal: r.benchmarkTotal,
        yearsPositive: r.yearsPositive,
        yearsWithData: r.yearsWithData,
        yearsListJson: JSON.stringify(r.yearsList),
        passed: r.passed ? 1 : 0,
        error: r.error
      }));
      const [head, ...rest] = statements;
      if (head)
        await db.batch([head, ...rest]);
      snap = await loadSnapshot(ctx);
      const hitDates = rows.map((r) => hitMeta.get(r.coin)).filter((d) => d !== undefined);
      const sourceRow = rows.find((r) => r.coin === sourceCoin.id);
      snap.cache.served = {
        mode: "crossvalidation",
        fromCache: rows.length > 0 && hitDates.length === rows.length,
        computedAt: hitDates.length > 0 ? new Date(Math.min(...hitDates.map((d) => d.getTime()))).toISOString() : new Date().toISOString(),
        candleCount: sourceRow?.candleCount ?? 0,
        lastDate: sourceRow?.lastDate ?? ""
      };
      ctx.invalidateQueries();
      return snap;
    }
  }),
  runFamilies: defineAction({
    description: "Alternative strategy families (non-directional, unlike the indicator search): backtests the full grid-trading catalog (12 geometric long-grid configurations: spacing \xD7 range) and the full funding/basis catalog (12 cash-and-carry configurations: trailing-24h average funding threshold \xD7 max hold) for the chosen asset and timeframe on the same candle data and cost settings as the main search. The basis family settles REAL funding from the Binance Vision futures funding-rate archive (8-hourly) against a delta-neutral short-perp + spot-long model; it is evaluated only over the window the funding archive actually covers for that asset (e.g. HYPEUSDT funding starts May 2025, PAXGUSDT March 2026) and is reported as an explicit error when that coverage is missing or too short. Stores the per-configuration rows and returns the full snapshot including the families. Hasil tersimpan: the whole result is registered under a deterministic key (engine version + asset/timeframe + cost settings + candle AND funding-series fingerprints); an identical repeat on identical data serves the stored rows without re-running either family. Historical backtest only \u2014 no paper or live trading.",
    request: object({
      coin: coinEnum.default("SOL"),
      timeframe: _enum(["15m", "1h", "1d"]).default("1d"),
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(0.5).default(0.02),
      leverage: number2().int().min(1).max(10).default(1)
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const coin = coinOf(args.coin);
      const tf = args.timeframe;
      const settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: tf,
        coin: coin.id
      };
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(tf, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error("Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.");
      }
      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const runAt = new Date;
      const isoDate = (t) => new Date(t).toISOString().slice(0, 10);
      const fullFirst = isoDate(candles[0]?.t ?? coin.startMs);
      const fullLast = isoDate(candles[candles.length - 1]?.t ?? Date.now());
      let funding = [];
      let fundingFetchError = null;
      try {
        funding = await fetchFundingRates(fetchCsv, coin);
      } catch (e) {
        fundingFetchError = e instanceof Error ? e.message : "Data funding untuk aset ini gagal diambil.";
      }
      const fundingSourceStr = funding.length > 0 ? `Arsip funding rate Binance Futures \xB7 ${coin.binanceSymbol} per 8 jam ` + `(${isoDate(funding[0]?.t ?? 0)} \u2014 ${isoDate(funding[funding.length - 1]?.t ?? Date.now())})` : "";
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage
      };
      const fp = {
        ...fingerprintOf2(candles, source),
        funding: funding.length > 0 ? { source: fundingSourceStr } : null
      };
      const headerKey = cacheKeyFor({
        mode: "families",
        coin: coin.id,
        timeframe: tf,
        config: null,
        settings: costs,
        fingerprint: fp
      });
      const cacheHit = await cacheLookup(ctx, headerKey);
      if (cacheHit) {
        await restoreFamilyRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "families",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: fullLast
        };
        ctx.invalidateQueries();
        return snap;
      }
      const rows = [];
      {
        const evaluated = GRID_CATALOG.map((cfg) => ({
          cfg,
          m: runGrid(cx, candles, cfg, settings, false)
        }));
        const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
        if (winner) {
          const winnerFull = runGrid(cx, candles, winner.cfg, settings, true);
          for (const { cfg, m } of evaluated) {
            const isWinner = cfg.key === winner.cfg.key;
            rows.push({
              family: "grid",
              configKey: cfg.key,
              label: cfg.label,
              short: cfg.short,
              params: {
                spacingPct: cfg.spacingPct,
                rangePct: cfg.rangePct,
                maxLots: cfg.maxLots
              },
              stats: isWinner ? winnerFull.stats : m.stats,
              m: isWinner ? winnerFull : m,
              rowSource: source,
              rowFundingSource: "",
              rowCandleCount: candles.length,
              rowFirstDate: fullFirst,
              rowLastDate: fullLast,
              rowBenchmarkTotal: benchmark.totalReturn,
              winnerCurveJson: isWinner ? JSON.stringify(winnerFull.curve) : "",
              benchmarkCurveJson: isWinner ? JSON.stringify(benchmark.curve) : ""
            });
          }
        }
      }
      {
        let basisError = null;
        try {
          if (fundingFetchError)
            throw new Error(fundingFetchError);
          if (funding.length < 200) {
            throw new Error(`arsip funding ${coin.binanceSymbol} hanya berisi ${funding.length} titik data \u2014 tidak cukup untuk backtest basis`);
          }
          const firstFundingT = funding[0]?.t ?? 0;
          const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
          const sub = candles.filter((c) => c.t >= firstFundingT - candleMs);
          if (sub.length < 300) {
            throw new Error(`riwayat funding ${coin.binanceSymbol} baru mulai ${isoDate(firstFundingT)} \u2014 jendela yang bisa diuji kurang dari 300 candle`);
          }
          const subCx = buildCandleCtx(sub);
          const subBench = runBenchmark(sub);
          const fundingSource = fundingSourceStr;
          const evaluated = BASIS_CATALOG.map((cfg) => ({
            cfg,
            m: runBasis(subCx, sub, funding, cfg, settings, false)
          }));
          const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
          if (!winner)
            throw new Error("Tidak ada konfigurasi basis yang terhitung.");
          const winnerFull = runBasis(subCx, sub, funding, winner.cfg, settings, true);
          for (const { cfg, m } of evaluated) {
            const isWinner = cfg.key === winner.cfg.key;
            rows.push({
              family: "basis",
              configKey: cfg.key,
              label: cfg.label,
              short: cfg.short,
              params: {
                thresholdPct: cfg.thresholdPct,
                maxHoldHours: cfg.maxHoldHours
              },
              stats: isWinner ? winnerFull.stats : m.stats,
              m: isWinner ? winnerFull : m,
              rowSource: source,
              rowFundingSource: fundingSource,
              rowCandleCount: sub.length,
              rowFirstDate: isoDate(sub[0]?.t ?? coin.startMs),
              rowLastDate: isoDate(sub[sub.length - 1]?.t ?? Date.now()),
              rowBenchmarkTotal: subBench.totalReturn,
              winnerCurveJson: isWinner ? JSON.stringify(winnerFull.curve) : "",
              benchmarkCurveJson: isWinner ? JSON.stringify(subBench.curve) : ""
            });
          }
        } catch (e) {
          basisError = e instanceof Error ? e.message : "Data funding untuk aset ini gagal diambil.";
        }
        if (basisError) {
          rows.push({
            family: "basis",
            configKey: "__error__",
            label: basisError,
            short: "",
            params: {},
            stats: {},
            m: {
              totalReturn: 0,
              apr: 0,
              ret2023: 0,
              ret2024: 0,
              ret2025: 0,
              ret2026: 0,
              maxDrawdown: 0,
              winRate: 0,
              trades: 0,
              sharpe: 0,
              finalEquity: 0,
              curve: [],
              eqSeries: null,
              tradeList: [],
              stats: {}
            },
            rowSource: source,
            rowFundingSource: "",
            rowCandleCount: 0,
            rowFirstDate: "",
            rowLastDate: "",
            rowBenchmarkTotal: 0,
            winnerCurveJson: "",
            benchmarkCurveJson: ""
          });
        }
      }
      const rowValues = rows.map((r) => ({
        family: r.family,
        coin: coin.id,
        timeframe: tf,
        source: r.rowSource,
        fundingSource: r.rowFundingSource,
        candleCount: r.rowCandleCount,
        firstDate: r.rowFirstDate,
        lastDate: r.rowLastDate,
        settingsJson: JSON.stringify(settings),
        configKey: r.configKey,
        label: r.label,
        short: r.short,
        paramsJson: JSON.stringify(r.params),
        statsJson: JSON.stringify(r.stats),
        totalReturn: r.m.totalReturn,
        apr: r.m.apr,
        ret2023: r.m.ret2023,
        ret2024: r.m.ret2024,
        ret2025: r.m.ret2025,
        ret2026: r.m.ret2026,
        maxDrawdown: r.m.maxDrawdown,
        winRate: r.m.winRate,
        trades: r.m.trades,
        sharpe: r.m.sharpe,
        finalEquity: r.m.finalEquity,
        benchmarkTotal: r.rowBenchmarkTotal,
        winnerCurveJson: r.winnerCurveJson,
        benchmarkCurveJson: r.benchmarkCurveJson
      }));
      const db = ctx.db();
      await db.delete(familyResults);
      const statements = rowValues.map((v) => db.insert(familyResults).values({ ...v, runAt }));
      for (let i = 0;i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head)
          await db.batch([head, ...rest]);
      }
      await cacheStore(ctx, {
        key: headerKey,
        mode: "families",
        coin: coin.id,
        timeframe: tf,
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues
        },
        computedAt: runAt
      });
      for (const r of rows) {
        if (r.configKey === "__error__")
          continue;
        const cfg = {
          family: r.family,
          configKey: r.configKey,
          params: r.params
        };
        await cacheStore(ctx, {
          key: cacheKeyFor({
            mode: "families",
            coin: coin.id,
            timeframe: tf,
            config: cfg,
            settings: costs,
            fingerprint: fp
          }),
          mode: "families",
          coin: coin.id,
          timeframe: tf,
          configKey: r.configKey,
          config: cfg,
          settings: costs,
          fingerprint: fp,
          result: {
            ...cfg,
            label: r.label,
            short: r.short,
            stats: r.stats,
            totalReturn: r.m.totalReturn,
            apr: r.m.apr,
            ret2023: r.m.ret2023,
            ret2024: r.m.ret2024,
            ret2025: r.m.ret2025,
            ret2026: r.m.ret2026,
            maxDrawdown: r.m.maxDrawdown,
            winRate: r.m.winRate,
            trades: r.m.trades,
            sharpe: r.m.sharpe,
            finalEquity: r.m.finalEquity,
            benchmarkTotal: r.rowBenchmarkTotal
          },
          computedAt: runAt
        }, { prune: false });
      }
      await pruneCacheGroup(ctx, "families", coin.id, tf);
      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "families",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate: fullLast
      };
      ctx.invalidateQueries();
      return snap;
    }
  }),
  runPortfolio: defineAction({
    description: "Combined portfolio test: replays three winning legs on one asset/timeframe \u2014 the basis (funding harvest) winner and the grid winner of the alternative-family catalogs, plus the current search snapshot's winning trend configuration replayed as-is on this asset/timeframe \u2014 then blends their equity curves with static capital weights (split once, never rebalanced) under four allocation presets (equal thirds; basis-heavy 50%; grid-heavy 50%; trend-heavy 50%). The basis leg is picked on the funding archive's own window exactly like runFamilies, then re-run on the full candle grid (flat in cash before the funding archive starts); when the funding archive is missing or too short, the basis leg is omitted, the remaining legs' weights are renormalized, and the reason is stored as basisError. Stores one row per preset with the combined curve and per-year returns next to each leg's standalone metrics, and returns the full snapshot including the portfolio. Hasil tersimpan: the blend is registered under a deterministic key (engine version + asset/timeframe + cost settings + candle/funding fingerprints + the trend leg's configuration key); an identical repeat serves the stored presets, and a changed trend-leg winner changes the key and forces a real recompute. Historical backtest only \u2014 no paper or live trading.",
    request: object({
      coin: coinEnum.default("SOL"),
      timeframe: _enum(["15m", "1h", "1d"]).default("1d"),
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(0.5).default(0.02),
      leverage: number2().int().min(1).max(10).default(1)
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const coin = coinOf(args.coin);
      const tf = args.timeframe;
      const settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: tf,
        coin: coin.id
      };
      const db = ctx.db();
      const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
      const runRow = runs[0];
      if (!runRow) {
        throw new Error("Belum ada hasil pencarian strategi \u2014 jalankan pencarian dulu, karena kaki tren portofolio memakai konfigurasi pemenangnya.");
      }
      const winRows = await db.select().from(strategyResults).where(eq(strategyResults.runId, runRow.id)).orderBy(desc(strategyResults.apr)).limit(1);
      const winRow = winRows[0];
      if (!winRow) {
        throw new Error("Hasil pencarian tidak punya konfigurasi pemenang untuk kaki tren portofolio.");
      }
      const trendStoredSettings = JSON.parse(runRow.settingsJson);
      const trendSourceCoin = trendStoredSettings.coin ?? "SOL";
      const trendSourceTimeframe = trendStoredSettings.timeframe ?? "1d";
      const trendExit = parseExitJson(winRow.exitJson);
      const trendModules = JSON.parse(winRow.modulesJson);
      const trendVariants = JSON.parse(winRow.variantsJson);
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(tf, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error("Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.");
      }
      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const runAt = new Date;
      const isoDate = (t) => new Date(t).toISOString().slice(0, 10);
      const firstDate = isoDate(candles[0]?.t ?? coin.startMs);
      const lastDate = isoDate(candles[candles.length - 1]?.t ?? Date.now());
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage
      };
      let funding = [];
      let fundingFetchError = null;
      try {
        funding = await fetchFundingRates(fetchCsv, coin);
      } catch (e) {
        fundingFetchError = e instanceof Error ? e.message : "Data funding untuk aset ini gagal diambil.";
      }
      const fundingSourceStr = funding.length > 0 ? `Arsip funding rate Binance Futures \xB7 ${coin.binanceSymbol} per 8 jam ` + `(${isoDate(funding[0]?.t ?? 0)} \u2014 ${isoDate(funding[funding.length - 1]?.t ?? Date.now())})` : "";
      const fp = {
        ...fingerprintOf2(candles, source),
        funding: funding.length > 0 ? { source: fundingSourceStr } : null
      };
      const portfolioConfig = {
        trendComboKey: winRow.comboKey,
        trendSourceCoin,
        trendSourceTimeframe
      };
      const headerKey = cacheKeyFor({
        mode: "portfolio",
        coin: coin.id,
        timeframe: tf,
        config: portfolioConfig,
        settings: costs,
        fingerprint: fp
      });
      const cacheHit = await cacheLookup(ctx, headerKey);
      if (cacheHit) {
        await restorePortfolioRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "portfolio",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate
        };
        ctx.invalidateQueries();
        return snap;
      }
      const legFromFamily = (leg, cfg, m) => ({
        leg,
        configKey: cfg.key,
        label: cfg.label,
        short: cfg.short,
        params: leg === "grid" ? {
          spacingPct: cfg.spacingPct,
          rangePct: cfg.rangePct,
          maxLots: cfg.maxLots
        } : {
          thresholdPct: cfg.thresholdPct,
          maxHoldHours: cfg.maxHoldHours
        },
        modules: [],
        variants: {},
        exit: null,
        totalReturn: m.totalReturn,
        apr: m.apr,
        ret2023: m.ret2023,
        ret2024: m.ret2024,
        ret2025: m.ret2025,
        ret2026: m.ret2026,
        maxDrawdown: m.maxDrawdown,
        winRate: m.winRate,
        trades: m.trades,
        sharpe: m.sharpe,
        finalEquity: m.finalEquity,
        curve: m.curve,
        series: m.eqSeries ?? new Float64Array(cx.n).fill(1)
      });
      const gridEvaluated = GRID_CATALOG.map((cfg) => ({
        cfg,
        m: runGrid(cx, candles, cfg, settings, false)
      }));
      const gridWinner = [...gridEvaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
      if (!gridWinner)
        throw new Error("Tidak ada konfigurasi grid yang terhitung.");
      const gridFull = runGrid(cx, candles, gridWinner.cfg, settings, true);
      const gridLeg = legFromFamily("grid", gridWinner.cfg, gridFull);
      let basisLeg = null;
      let basisError = null;
      let fundingSource = "";
      try {
        if (fundingFetchError)
          throw new Error(fundingFetchError);
        if (funding.length < 200) {
          throw new Error(`arsip funding ${coin.binanceSymbol} hanya berisi ${funding.length} titik data \u2014 tidak cukup untuk backtest basis`);
        }
        const firstFundingT = funding[0]?.t ?? 0;
        const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
        const sub = candles.filter((c) => c.t >= firstFundingT - candleMs);
        if (sub.length < 300) {
          throw new Error(`riwayat funding ${coin.binanceSymbol} baru mulai ${isoDate(firstFundingT)} \u2014 jendela yang bisa diuji kurang dari 300 candle`);
        }
        const subCx = buildCandleCtx(sub);
        fundingSource = fundingSourceStr;
        const evaluated = BASIS_CATALOG.map((cfg) => ({
          cfg,
          m: runBasis(subCx, sub, funding, cfg, settings, false)
        }));
        const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
        if (!winner)
          throw new Error("Tidak ada konfigurasi basis yang terhitung.");
        const full = runBasis(cx, candles, funding, winner.cfg, settings, true);
        if (!full.eqSeries)
          throw new Error("Kurva basis tidak terhitung.");
        basisLeg = legFromFamily("basis", winner.cfg, full);
      } catch (e) {
        basisError = e instanceof Error ? e.message : "Data funding untuk aset ini gagal diambil.";
      }
      const variantSignals = memoVariantSignals(coin.id, tf, candles);
      const ev = makeEvaluator(cx, variantSignals, candles, settings);
      const trendEntry = makeEntry(trendModules, trendVariants);
      const trendExitCfg = {
        key: trendExit.key,
        mode: trendExit.mode,
        indicator: trendExit.indicator ?? null,
        tpPct: trendExit.tpPct,
        slPct: trendExit.slPct,
        label: trendExit.label,
        short: trendExit.short
      };
      const trendExitSig = trendExitCfg.mode === "indicator" && trendExitCfg.indicator ? ev.sigOf(trendExitCfg.indicator, "std") : null;
      const trendFull = runCombo(cx, ev.voteOf(trendEntry), trendExitCfg, trendExitSig, settings, true, candles);
      if (!trendFull.eqSeries)
        throw new Error("Kurva kaki tren tidak terhitung.");
      const trendLeg = {
        leg: "trend",
        configKey: winRow.comboKey,
        label: `${trendModules.map((m) => m.toUpperCase()).join(" + ")} \xB7 ${trendExit.label}`,
        short: "Tren (pemenang pencarian)",
        params: {},
        modules: trendModules,
        variants: trendVariants,
        exit: trendExit,
        totalReturn: trendFull.totalReturn,
        apr: trendFull.apr,
        ret2023: trendFull.ret2023,
        ret2024: trendFull.ret2024,
        ret2025: trendFull.ret2025,
        ret2026: trendFull.ret2026,
        maxDrawdown: trendFull.maxDrawdown,
        winRate: trendFull.winRate,
        trades: trendFull.trades,
        sharpe: trendFull.sharpe,
        finalEquity: trendFull.finalEquity,
        curve: trendFull.curve,
        series: trendFull.eqSeries
      };
      const legs = [
        ...basisLeg ? [basisLeg] : [],
        gridLeg,
        trendLeg
      ];
      const totalTrades = legs.reduce((s, l) => s + l.trades, 0);
      const yearSet = new Set;
      for (const y of cx.yearOf) {
        if (y >= 2023 && y <= 2026)
          yearSet.add(y);
      }
      const yearsList = [...yearSet].sort((a, b) => a - b);
      const legsJson = JSON.stringify(legs.map(({ series: _series, ...rest }) => rest));
      const presetRows = PORTFOLIO_PRESETS.map((preset) => {
        const avail = legs.map((l) => ({ leg: l, w: preset.weights[l.leg] })).filter((x) => x.w > 0);
        const wSum = avail.reduce((s, x) => s + x.w, 0) || 1;
        const weights = {};
        const parts = avail.map((x) => {
          const w = x.w / wSum;
          weights[x.leg.leg] = w;
          return { series: x.leg.series, weight: w };
        });
        const m = combineLegSeries(cx, candles, settings, parts, totalTrades);
        const rets = {
          2023: m.ret2023,
          2024: m.ret2024,
          2025: m.ret2025,
          2026: m.ret2026
        };
        return {
          presetKey: preset.key,
          presetLabel: preset.label,
          weights,
          m,
          yearsPositive: yearsList.filter((y) => (rets[y] ?? 0) > 0).length
        };
      });
      const rowValues = presetRows.map((r, idx) => ({
        coin: coin.id,
        timeframe: tf,
        source,
        fundingSource,
        candleCount: candles.length,
        firstDate,
        lastDate,
        settingsJson: JSON.stringify(settings),
        trendSourceCoin,
        trendSourceTimeframe,
        basisError,
        presetKey: r.presetKey,
        presetLabel: r.presetLabel,
        weightsJson: JSON.stringify(r.weights),
        legsJson: idx === 0 ? legsJson : "[]",
        totalReturn: r.m.totalReturn,
        apr: r.m.apr,
        ret2023: r.m.ret2023,
        ret2024: r.m.ret2024,
        ret2025: r.m.ret2025,
        ret2026: r.m.ret2026,
        maxDrawdown: r.m.maxDrawdown,
        winRate: r.m.winRate,
        trades: r.m.trades,
        sharpe: r.m.sharpe,
        finalEquity: r.m.finalEquity,
        benchmarkTotal: benchmark.totalReturn,
        yearsPositive: r.yearsPositive,
        yearsWithData: yearsList.length,
        curveJson: JSON.stringify(r.m.curve),
        benchmarkCurveJson: JSON.stringify(benchmark.curve)
      }));
      await db.delete(portfolioResults);
      const statements = rowValues.map((v) => db.insert(portfolioResults).values({ ...v, runAt }));
      for (let i = 0;i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head)
          await db.batch([head, ...rest]);
      }
      await cacheStore(ctx, {
        key: headerKey,
        mode: "portfolio",
        coin: coin.id,
        timeframe: tf,
        configKey: null,
        config: portfolioConfig,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues
        },
        computedAt: runAt
      });
      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "portfolio",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate
      };
      ctx.invalidateQueries();
      return snap;
    }
  }),
  getWideLatest: defineAction({
    description: "Returns the latest Pencarian Luas (wide search) run \u2014 status, stage, calibration measurement, planned vs executed configuration counts overall and per indicator-count category, the benchmark and winner curve once done \u2014 plus the best stored configuration per category and the top 10 overall. Pass coin+timeframe to read that asset/timeframe's run instead of the most recent one. Pass onlyDone to read the most recent FINISHED run instead (the UI uses this to keep a completed run's results \u2014 Dry Run creation and trade history \u2014 reachable while a newer run for another asset/timeframe is still running). The wide search never touches the main search snapshot.",
    request: object({
      coin: coinEnum.optional(),
      timeframe: _enum(["15m", "1h", "1d"]).optional(),
      onlyDone: boolean2().optional()
    }),
    response: wideSnapshotShape,
    async handler(ctx, args) {
      return loadWideSnapshot(ctx, args.coin, args.timeframe, args.onlyDone);
    }
  }),
  getWideCategory: defineAction({
    description: "Returns stored Pencarian Luas rows for ONE indicator-count category (1, 2, 3, 4, or 5 = sizes 5\u20139) of the latest wide run (or the run named by runId), sorted by APR desc. Category 1 stores every evaluated configuration, so pass module (e.g. 'rsi') to read one indicator's complete table \u2014 all its parameter variants \xD7 all applicable exit rules; without a module, category 1 returns its top 200 by APR. Other categories store at most 200 rows and are returned whole. Also returns how many configurations were tested in that category (the 'best of N tested' denominator).",
    request: object({
      category: number2().int().min(1).max(5),
      module: string2().min(1).max(20).optional(),
      runId: number2().int().positive().optional()
    }),
    response: wideCategoryShape,
    async handler(ctx, args) {
      const db = ctx.db();
      let run = null;
      if (args.runId !== undefined) {
        const rows = await db.select().from(wideRuns).where(eq(wideRuns.id, args.runId));
        run = rows[0] ?? null;
      } else {
        run = await loadWideRunRow(ctx);
      }
      if (!run) {
        return {
          runId: null,
          status: "none",
          stage: "",
          category: args.category,
          module: args.module ?? null,
          tested: 0,
          storedTotal: 0,
          rows: []
        };
      }
      const counts = parseWideCounts(run.countsJson);
      const all = await db.select().from(wideResults).where(eq(wideResults.runId, run.id)).orderBy(desc(wideResults.apr));
      const catRows = all.filter((r) => r.stage === "final" && r.category === args.category);
      let rows = catRows;
      if (args.module) {
        rows = catRows.filter((r) => JSON.parse(r.modulesJson).includes(args.module));
      } else if (args.category === 1) {
        rows = catRows.slice(0, 200);
      }
      return {
        runId: run.id,
        status: run.status,
        stage: run.stage,
        category: args.category,
        module: args.module ?? null,
        tested: counts.executed[String(args.category)] ?? 0,
        storedTotal: catRows.length,
        rows: rows.map(wideResultRowOut)
      };
    }
  }),
  startWideSearch: defineAction({
    description: "Starts (or resumes) a Pencarian Luas wide-search run for one asset/timeframe: full Cartesian parameter grid for indicator subsets of size 1\u20134 (120 parameter variants across the 9 modules), sizes 5\u20139 on a reduced 2-core + legacy-std variant list, and a 31-rule exit grid (10 percent TP/SL pairs, signal flip, 5 own-indicator reversal exits, 9 trailing stops, 3 time limits, 3 ATR stops \u2014 indicator/ATR exits only where their module is in the configuration). First measures the engine's real throughput on \u22652.000 sampled configurations (calibration) and lets that measurement choose single-stage (projected \u2264 3 h on the full window) vs two-stage (all pairs on 2023\u20132024, best \xB15.000 per category re-evaluated on the full window). Then processes the first bounded chunk (\xB145 s) and returns the run; advanceWideSearch continues it. An unfinished run for the same asset/timeframe/settings is resumed, never duplicated; a FINISHED run for the same asset/timeframe/settings whose stored candle fingerprint still matches freshly fetched data is served as-is (servedFromCache: true), never restarted from zero; a differently-configured run, or one whose data has since advanced, is replaced by a new run. Stored results are per indicator-count category (category 1 complete; others top 200 with a 40% per-exit-family cap). Historical backtest only.",
    request: object({
      coin: coinEnum.default("SOL"),
      timeframe: _enum(["15m", "1h", "1d"]).default("1d"),
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(1).default(0.02),
      leverage: number2().min(1).max(20).default(1),
      budgetMs: number2().int().min(1000).max(540000).optional()
    }),
    response: wideRunShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      const coin = coinOf(args.coin);
      const settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: args.timeframe,
        coin: coin.id
      };
      const settingsJson = JSON.stringify(settings);
      const existing = await loadWideRunRow(ctx, coin.id, args.timeframe);
      if (existing && existing.status === "running" && existing.settingsJson === settingsJson) {
        return wideRunOut(existing);
      }
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(args.timeframe, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error("Data candle tidak cukup untuk pencarian luas pada timeframe ini. Coba lagi sebentar.");
      }
      if (existing && existing.status === "done" && existing.settingsJson === settingsJson && existing.candleCount === candles.length && existing.source === source && existing.firstDate === new Date(candles[0]?.t ?? coin.startMs).toISOString().slice(0, 10) && existing.lastDate === new Date(candles[candles.length - 1]?.t ?? Date.now()).toISOString().slice(0, 10)) {
        return { ...wideRunOut(existing), servedFromCache: true };
      }
      const resolver = memoWideResolver(coin.id, args.timeframe, candles);
      const plan = widePlanCounts();
      const cal = await calibrateWide(candles, resolver, settings);
      const stageMode = cal.projectedHours <= 3 ? "single" : "two";
      if (existing) {
        await db.delete(wideResults).where(eq(wideResults.runId, existing.id));
        await db.delete(wideRuns).where(eq(wideRuns.id, existing.id));
      }
      const nowDate = new Date;
      const inserted = await db.insert(wideRuns).values({
        createdAt: nowDate,
        updatedAt: nowDate,
        status: "running",
        stage: "main",
        stageMode,
        coin: coin.id,
        timeframe: args.timeframe,
        settingsJson,
        source,
        candleCount: candles.length,
        firstDate: new Date(candles[0]?.t ?? coin.startMs).toISOString().slice(0, 10),
        lastDate: new Date(candles[candles.length - 1]?.t ?? Date.now()).toISOString().slice(0, 10),
        combosPlanned: plan.totalPairs,
        combosExecuted: 0,
        combosStageA: 0,
        combosStageB: 0,
        cursorEntry: 0,
        cursorCandidate: 0,
        calibrationJson: JSON.stringify({
          measuredPairs: cal.measuredPairs,
          pairsPerSec: Math.round(cal.pairsPerSec),
          projectedHours: Math.round(cal.projectedHours * 100) / 100,
          stageMode
        }),
        countsJson: JSON.stringify({
          planned: plan.perCategory,
          executed: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 }
        }),
        benchmarkJson: "",
        winnerCurveJson: "",
        benchmarkCurveJson: "",
        error: null
      }).returning();
      const runRow = inserted[0];
      if (!runRow)
        throw new Error("Run pencarian luas gagal dibuat.");
      try {
        await processWideChunk(ctx, runRow, args.budgetMs ?? 45000);
      } catch (e) {
        await db.update(wideRuns).set({
          status: "error",
          error: e instanceof Error ? e.message : "Chunk pencarian luas gagal.",
          updatedAt: new Date
        }).where(eq(wideRuns.id, runRow.id));
      }
      const fresh = await loadWideRunRow(ctx, coin.id, args.timeframe);
      if (!fresh)
        throw new Error("Run pencarian luas hilang setelah dibuat.");
      ctx.invalidateQueries();
      return wideRunOut(fresh);
    }
  }),
  advanceWideSearch: defineAction({
    description: "Advances a Pencarian Luas run by one bounded chunk (\xB145 s of evaluation, hard pair cap) and returns the run's status. With runId it advances that run; without, it advances the currently unfinished wide run (and simply returns the latest run when none is unfinished \u2014 the scheduled driver relies on this no-op behavior). A run is finished exactly when combos_executed == combos_planned (plus stage-B re-evaluations for two-stage runs). Chunk errors are recorded on the run (status 'error') instead of being thrown, so drivers can surface them.",
    request: object({
      runId: number2().int().positive().optional(),
      budgetMs: number2().int().min(1000).max(540000).optional()
    }),
    response: wideRunShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      let run = null;
      if (args.runId !== undefined) {
        const rows = await db.select().from(wideRuns).where(eq(wideRuns.id, args.runId));
        run = rows[0] ?? null;
      } else {
        const rows = await db.select().from(wideRuns).orderBy(desc(wideRuns.id));
        run = rows.find((r) => r.status === "running") ?? rows[0] ?? null;
      }
      if (!run) {
        throw new Error("Belum ada run pencarian luas \u2014 mulai dulu dari mode Pencarian Luas.");
      }
      if (run.status !== "running")
        return wideRunOut(run);
      try {
        await processWideChunk(ctx, run, args.budgetMs ?? 45000);
      } catch (e) {
        await db.update(wideRuns).set({
          status: "error",
          error: e instanceof Error ? e.message : "Chunk pencarian luas gagal.",
          updatedAt: new Date
        }).where(eq(wideRuns.id, run.id));
      }
      const fresh = await loadWideRunRow(ctx, run.coin, run.timeframe);
      if (!fresh)
        throw new Error("Run pencarian luas tidak ditemukan lagi.");
      ctx.invalidateQueries();
      return wideRunOut(fresh);
    }
  }),
  runSelective: defineAction({
    description: "Selective mode \u2014 the user's requested style: at most maxPerDay (1\u20133, default 3) position entries per UTC day, and zero entries on days without a suitable setup is normal. Fetches fresh 1h candles (entry timing) and daily candles (regime gate) for the chosen asset over the same full history as the main search. The daily gate uses the PREVIOUS day's close: a day is open for longs only when close and EMA20 are both above EMA50 with ADX(14) > 20 (mirrored for shorts); otherwise the strategy is forced flat that whole day, and a position may only be held in the gate's direction. Entries are searched with the stage-A scope (all indicator subsets, parameter variants for 1\u20132 module subsets) under the flip exit, then every 1h exit rule for the 10 best entries \u2014 every evaluation enforces the gate and the per-day entry cap (a flip counts as a new entry; at the cap the position goes/stays flat). Stores the top 20 configurations with per-day statistics (total days, days with entries, flat days, gate-blocked days, entries per day) and the winner's equity curve; the winner is also replayed without the gate and cap so the snapshot shows what the rules changed. Returns the full snapshot including the selective result. Hasil tersimpan: the result is registered under a deterministic key (engine version + asset + maxPerDay + cost settings + fingerprints of BOTH the 1h and daily series); an identical repeat on identical data serves the stored rows without re-running the search. Historical backtest only \u2014 no paper or live trading.",
    request: object({
      coin: coinEnum.default("SOL"),
      feePct: number2().min(0).max(1).default(0.05),
      fundingPctPerDay: number2().min(0).max(0.5).default(0.02),
      leverage: number2().int().min(1).max(10).default(1),
      maxPerDay: number2().int().min(1).max(3).default(3)
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const coin = coinOf(args.coin);
      const maxPerDay = args.maxPerDay;
      const settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: "1h",
        coin: coin.id
      };
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const hourly = await fetchCandles("1h", fetchCsv, coin);
      if (hourly.candles.length < 300) {
        throw new Error("Data candle 1 jam tidak cukup untuk mode selektif. Coba lagi sebentar.");
      }
      const daily = await fetchCandles("1d", fetchCsv, coin);
      if (daily.candles.length < 100) {
        throw new Error("Data candle harian tidak cukup untuk gerbang rezim mode selektif. Coba lagi sebentar.");
      }
      const candles = hourly.candles;
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage
      };
      const fp = {
        ...fingerprintOf2(candles, hourly.source),
        daily: {
          firstDate: isoDayOf(daily.candles[0]?.t ?? coin.startMs),
          lastDate: isoDayOf(daily.candles[daily.candles.length - 1]?.t ?? Date.now()),
          source: daily.source
        }
      };
      const headerKey = cacheKeyFor({
        mode: "selective",
        coin: coin.id,
        timeframe: "1h",
        config: null,
        settings: costs,
        extra: { maxPerDay },
        fingerprint: fp
      });
      const cacheHit = await cacheLookup(ctx, headerKey);
      if (cacheHit) {
        await restoreSelectiveRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "selective",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: isoDayOf(fp.lastCandleT)
        };
        ctx.invalidateQueries();
        return snap;
      }
      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const gate = buildDailyGate(daily.candles, candles);
      const variantSignals = memoVariantSignals(coin.id, "1h", candles);
      const sigOf = (mod, variant) => {
        const s = variantSignals.get(`${mod}:${variant}`);
        if (!s)
          throw new Error(`Sinyal hilang: ${mod}:${variant}`);
        return s;
      };
      const voteCache = new Map;
      const voteOf = (entry) => {
        const hit = voteCache.get(entry.entryKey);
        if (hit)
          return hit;
        const sigs = entry.modules.map((m) => sigOf(m, entry.variants[m] ?? "std"));
        const vote = new Int8Array(cx.n);
        for (let i = 0;i < cx.n; i++) {
          let sum = 0;
          for (const sg of sigs)
            sum += sg[i] ?? 0;
          vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
        }
        voteCache.set(entry.entryKey, vote);
        return vote;
      };
      const evaluated = new Map;
      const evalSel = (entry, exitCfg) => {
        const key = `${entry.entryKey}|${exitCfg.key}`;
        const cached = evaluated.get(key);
        if (cached)
          return cached;
        const exitSig = exitCfg.mode === "indicator" && exitCfg.indicator ? sigOf(exitCfg.indicator, "std") : null;
        const m = runComboSelective(cx, voteOf(entry), exitCfg, exitSig, settings, false, candles, gate, maxPerDay);
        const row = { entry, exit: exitCfg, m };
        evaluated.set(key, row);
        return row;
      };
      for (const entry of stageAEntries())
        evalSel(entry, FLIP_EXIT);
      const topEntries = [...evaluated.values()].sort((a, b) => b.m.apr - a.m.apr).slice(0, 10);
      const exitCatalog = exitCatalogFor("1h");
      for (const seed of topEntries) {
        for (const exitCfg of exitCatalog) {
          if (exitCfg.key === FLIP_EXIT.key)
            continue;
          evalSel(seed.entry, exitCfg);
        }
      }
      const all = [...evaluated.values()].sort((a, b) => b.m.apr - a.m.apr);
      const winner = all[0];
      if (!winner)
        throw new Error("Tidak ada konfigurasi selektif yang terhitung.");
      const stored = all.slice(0, 20);
      const winnerExitSig = winner.exit.mode === "indicator" && winner.exit.indicator ? sigOf(winner.exit.indicator, "std") : null;
      const winnerFull = runComboSelective(cx, voteOf(winner.entry), winner.exit, winnerExitSig, settings, true, candles, gate, maxPerDay);
      const winnerPlain = runCombo(cx, voteOf(winner.entry), winner.exit, winnerExitSig, settings, false, candles);
      const runAt = new Date;
      const isoDate = (t) => new Date(t).toISOString().slice(0, 10);
      const firstDate = isoDate(candles[0]?.t ?? coin.startMs);
      const lastDate = isoDate(candles[candles.length - 1]?.t ?? Date.now());
      const rowValues = stored.map((row) => {
        const isWinner = `${row.entry.entryKey}|${row.exit.key}` === `${winner.entry.entryKey}|${winner.exit.key}`;
        const m = isWinner ? winnerFull : row.m;
        const stats = { ...m.stats };
        if (isWinner) {
          stats.plainApr = winnerPlain.apr;
          stats.plainTotalReturn = winnerPlain.totalReturn;
          stats.plainTrades = winnerPlain.trades;
          stats.plainMaxDrawdown = winnerPlain.maxDrawdown;
        }
        return {
          coin: coin.id,
          maxPerDay,
          configsTested: evaluated.size,
          source: hourly.source,
          dailySource: daily.source,
          candleCount: candles.length,
          firstDate,
          lastDate,
          settingsJson: JSON.stringify(settings),
          comboKey: `${row.entry.entryKey}|${row.exit.key}`,
          modulesJson: JSON.stringify(row.entry.modules),
          variantsJson: JSON.stringify(row.entry.variants),
          exitJson: JSON.stringify(exitToJson(row.exit)),
          statsJson: JSON.stringify(stats),
          totalReturn: m.totalReturn,
          apr: m.apr,
          ret2023: m.ret2023,
          ret2024: m.ret2024,
          ret2025: m.ret2025,
          ret2026: m.ret2026,
          maxDrawdown: m.maxDrawdown,
          winRate: m.winRate,
          trades: m.trades,
          sharpe: m.sharpe,
          finalEquity: m.finalEquity,
          benchmarkTotal: benchmark.totalReturn,
          winnerCurveJson: isWinner ? JSON.stringify(winnerFull.curve) : "",
          benchmarkCurveJson: isWinner ? JSON.stringify(benchmark.curve) : ""
        };
      });
      const db = ctx.db();
      await db.delete(selectiveResults);
      const statements = rowValues.map((v) => db.insert(selectiveResults).values({ ...v, runAt }));
      for (let i = 0;i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head)
          await db.batch([head, ...rest]);
      }
      await cacheStore(ctx, {
        key: headerKey,
        mode: "selective",
        coin: coin.id,
        timeframe: "1h",
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues
        },
        computedAt: runAt
      });
      for (const v of rowValues) {
        const cfg = {
          comboKey: v.comboKey,
          modules: JSON.parse(v.modulesJson),
          variants: JSON.parse(v.variantsJson),
          exit: parseExitJson(v.exitJson)
        };
        await cacheStore(ctx, {
          key: cacheKeyFor({
            mode: "selective",
            coin: coin.id,
            timeframe: "1h",
            config: cfg,
            settings: costs,
            extra: { maxPerDay },
            fingerprint: fp
          }),
          mode: "selective",
          coin: coin.id,
          timeframe: "1h",
          configKey: v.comboKey,
          config: cfg,
          settings: costs,
          fingerprint: fp,
          result: {
            ...cfg,
            totalReturn: v.totalReturn,
            apr: v.apr,
            ret2023: v.ret2023,
            ret2024: v.ret2024,
            ret2025: v.ret2025,
            ret2026: v.ret2026,
            maxDrawdown: v.maxDrawdown,
            winRate: v.winRate,
            trades: v.trades,
            sharpe: v.sharpe,
            finalEquity: v.finalEquity,
            benchmarkTotal: v.benchmarkTotal
          },
          computedAt: runAt
        }, { prune: false });
      }
      await pruneCacheGroup(ctx, "selective", coin.id, "1h");
      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "selective",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate: isoDayOf(fp.lastCandleT)
      };
      ctx.invalidateQueries();
      return snap;
    }
  }),
  getTrades: defineAction({
    description: "Trade history for ONE stored backtest configuration: replays that exact configuration \u2014 same indicator modules, parameter variants, exit rule, asset, timeframe, and fee/funding/leverage as its original run, on the same candle window (the stored first/last dates and candle count) \u2014 with trade recording on, and returns every individual trade: entry/exit time and price, side, per-trade result %, cumulative result %, exit reason, and an open flag for a trade still open at the end of the data. Works for the main search (mode 'search', key = comboKey), selective mode (mode 'selective', key = comboKey), and the grid/basis families (modes 'grid'/'basis', key = configKey). Also returns the configuration's stored summary trade count and win rate plus a matchesStored flag, because the replay's counts are computed from the same win/loss accounting and must agree. The first replay's list is stored under the configuration's deterministic result key (hasil tersimpan); later opens of the same configuration on the same stored window are served from that store (fromCache: true) instead of replaying again. Historical backtest only \u2014 no paper or live trading.",
    request: object({
      mode: _enum(["search", "selective", "grid", "basis", "wide"]),
      key: string2().min(1).max(300),
      coin: coinEnum.optional(),
      timeframe: _enum(["15m", "1h", "1d"]).optional()
    }),
    response: tradesResponseShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      if (args.mode === "search" && args.coin && args.timeframe) {
        const db = ctx.db();
        const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
        const cur = runs[0];
        const curSettings = cur ? JSON.parse(cur.settingsJson) : null;
        if (!curSettings || (curSettings.coin ?? "SOL") !== args.coin || (curSettings.timeframe ?? "1d") !== args.timeframe) {
          const hit = await cacheLookupLatestByAsset(ctx, "search", args.coin, args.timeframe);
          if (hit)
            await restoreSearchSnapshot(ctx, hit.result);
        }
      }
      const descriptor = await tradesCacheDescriptor(ctx, args.mode, args.key);
      if (descriptor) {
        const key = cacheKeyFor({
          mode: "trades",
          coin: descriptor.coin,
          timeframe: descriptor.timeframe,
          config: { source: args.mode, key: args.key },
          settings: descriptor.settings,
          fingerprint: descriptor.fingerprint
        });
        const hit = await cacheLookup(ctx, key);
        if (hit)
          return { ...hit.result, fromCache: true };
        const fresh = await computeTradesReplay(ctx, args);
        if (fresh.trades.length <= 2000) {
          try {
            await cacheStore(ctx, {
              key,
              mode: "trades",
              coin: descriptor.coin,
              timeframe: descriptor.timeframe,
              configKey: args.key,
              config: { source: args.mode, key: args.key },
              settings: descriptor.settings,
              fingerprint: descriptor.fingerprint,
              result: fresh,
              computedAt: new Date
            });
          } catch {}
        }
        return fresh;
      }
      return computeTradesReplay(ctx, args);
    }
  }),
  startDryRun: defineAction({
    description: "Starts a forward PAPER (dry run) simulation of ONE stored configuration \u2014 from the search snapshot (sourceKind 'search', sourceKey = comboKey), selective mode ('selective', comboKey), the wide search / Pencarian Luas ('wide', comboKey), or the grid/basis families ('grid'/'basis', configKey). Creates a persistent virtual wallet (default $1.000) with a position-size % and compounding choice (the Demo money-management layer), runs the FIRST evaluation immediately on the last closed candle from the same candle sources as the backtest, and stores the run. The simulation uses the exact same signal/exit/fee/funding engine semantics as the backtest, evaluates only closed candles with next-candle execution (no look-ahead), and logs every evaluation. HARD separation from live: no exchange credentials, no order endpoints \u2014 virtual money only. At most 30 runs may be running at once, and a configuration that already has a running dry run is refused instead of duplicated.",
    request: object({
      sourceKind: _enum(["search", "selective", "grid", "basis", "wide"]),
      sourceKey: string2().min(1).max(300),
      coin: coinEnum.optional(),
      timeframe: _enum(["15m", "1h", "1d"]).optional(),
      initialCapital: number2().min(10).max(1e6).default(1000),
      positionSizePct: number2().min(1).max(100).default(100),
      compounding: boolean2().default(true)
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      if (args.sourceKind === "search" && args.coin && args.timeframe) {
        const curRuns = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
        const cur = curRuns[0];
        const curSettings = cur ? JSON.parse(cur.settingsJson) : null;
        if (!curSettings || (curSettings.coin ?? "SOL") !== args.coin || (curSettings.timeframe ?? "1d") !== args.timeframe) {
          const hit = await cacheLookupLatestByAsset(ctx, "search", args.coin, args.timeframe);
          if (hit)
            await restoreSearchSnapshot(ctx, hit.result);
        }
      }
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const existing = await db.select().from(dryrunRuns);
      const running = existing.filter((r) => r.status === "running");
      const duplicate = running.find((r) => r.sourceKind === args.sourceKind && r.sourceKey === args.sourceKey);
      if (duplicate) {
        throw new Error(`Konfigurasi ini sudah punya Dry Run yang berjalan (dibuat ${duplicate.createdAt.toLocaleDateString("id-ID")}) \u2014 tidak dibuat ganda. Lihat di mode Dry Run.`);
      }
      if (running.length >= 30) {
        throw new Error("Sudah ada 30 dry run yang berjalan \u2014 berhenti atau hapus satu dulu sebelum membuat yang baru.");
      }
      let coin = COINS.SOL;
      let tf = "1d";
      let settings = {
        feePct: 0.05,
        fundingPctPerDay: 0.02,
        leverage: 1,
        timeframe: "1d",
        coin: "SOL"
      };
      let cfg = { modules: [], variants: {}, exit: null, label: "", maxPerDay: null };
      let sourceLabel = "";
      let btApr = 0;
      let btTotal = 0;
      let btTrades = 0;
      if (args.sourceKind === "search") {
        const runs = await db.select().from(backtestRuns).orderBy(desc(backtestRuns.id)).limit(1);
        const run = runs[0];
        if (!run)
          throw new Error("Belum ada hasil pencarian tersimpan \u2014 jalankan mode Pencarian dulu.");
        const rows = await db.select().from(strategyResults).where(eq(strategyResults.runId, run.id));
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row)
          throw new Error("Konfigurasi pencarian ini tidak ditemukan di snapshot tersimpan.");
        const ss = JSON.parse(run.settingsJson);
        settings = { ...ss, timeframe: ss.timeframe ?? "1d", coin: ss.coin ?? "SOL" };
        coin = coinOf(settings.coin);
        tf = settings.timeframe;
        cfg = {
          modules: JSON.parse(row.modulesJson),
          variants: JSON.parse(row.variantsJson),
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: null
        };
        sourceLabel = `Pencarian ${coin.id} \xB7 ${tf}`;
        btApr = row.apr;
        btTotal = row.totalReturn;
        btTrades = row.trades;
      } else if (args.sourceKind === "selective") {
        const rows = await db.select().from(selectiveResults);
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row)
          throw new Error("Konfigurasi mode selektif ini tidak ditemukan di snapshot tersimpan.");
        settings = JSON.parse(row.settingsJson);
        coin = coinOf(row.coin);
        tf = "1h";
        settings = { ...settings, timeframe: "1h", coin: coin.id };
        cfg = {
          modules: JSON.parse(row.modulesJson),
          variants: JSON.parse(row.variantsJson),
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: row.maxPerDay
        };
        sourceLabel = `Mode Selektif ${coin.id} \xB7 maks ${row.maxPerDay}\xD7/hari`;
        btApr = row.apr;
        btTotal = row.totalReturn;
        btTrades = row.trades;
      } else if (args.sourceKind === "wide") {
        const rows = await db.select().from(wideResults).where(eq(wideResults.stage, "final"));
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row)
          throw new Error("Konfigurasi pencarian luas ini tidak ditemukan di hasil tersimpan.");
        const wideRunRows = await db.select().from(wideRuns).where(eq(wideRuns.id, row.runId));
        const wideRun = wideRunRows[0];
        if (!wideRun)
          throw new Error("Run pencarian luas asal konfigurasi ini tidak ditemukan.");
        const ss = JSON.parse(wideRun.settingsJson);
        settings = { ...ss, timeframe: ss.timeframe ?? "1d", coin: ss.coin ?? "SOL" };
        coin = coinOf(settings.coin);
        tf = settings.timeframe;
        cfg = {
          modules: JSON.parse(row.modulesJson),
          variants: JSON.parse(row.variantsJson),
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: null
        };
        sourceLabel = `Pencarian Luas ${coin.id} \xB7 ${tf}`;
        btApr = row.apr;
        btTotal = row.totalReturn;
        btTrades = row.trades;
      } else {
        const rows = await db.select().from(familyResults).where(eq(familyResults.family, args.sourceKind));
        const row = rows.find((r) => r.configKey === args.sourceKey);
        if (!row)
          throw new Error("Konfigurasi keluarga ini tidak ditemukan di snapshot tersimpan.");
        settings = JSON.parse(row.settingsJson);
        coin = coinOf(row.coin);
        tf = row.timeframe;
        settings = { ...settings, timeframe: tf, coin: coin.id };
        cfg = {
          modules: [],
          variants: {},
          exit: null,
          label: row.label,
          maxPerDay: null,
          gridKey: args.sourceKind === "grid" ? row.configKey : undefined,
          basisKey: args.sourceKind === "basis" ? row.configKey : undefined
        };
        sourceLabel = `${args.sourceKind === "grid" ? "Grid" : "Basis"} ${coin.id} \xB7 ${tf}`;
        btApr = row.apr;
        btTotal = row.totalReturn;
        btTrades = row.trades;
      }
      const nowDate = new Date;
      let startCandleT = 0;
      {
        const { candles } = await fetchCandles(tf, fetchCsv, coin);
        const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
        const closed = candles.filter((c) => c.t + intervalMs <= Date.now());
        startCandleT = closed[closed.length - 1]?.t ?? 0;
      }
      const inserted = await db.insert(dryrunRuns).values({
        createdAt: nowDate,
        updatedAt: nowDate,
        status: "running",
        sourceKind: args.sourceKind,
        sourceKey: args.sourceKey,
        sourceLabel,
        coin: coin.id,
        timeframe: tf,
        configJson: JSON.stringify(cfg),
        settingsJson: JSON.stringify(settings),
        initialCapital: args.initialCapital,
        positionSizePct: args.positionSizePct,
        compounding: args.compounding ? 1 : 0,
        balance: args.initialCapital,
        lastCandleT: 0,
        lastPrice: 0,
        nextEvalAt: 0,
        evalCount: 0,
        positionJson: "",
        tradesJson: "[]",
        evaluationsJson: "[]",
        equityCurveJson: "[]",
        stateJson: JSON.stringify({ entriesByDay: {}, startCandleT }),
        backtestApr: btApr,
        backtestTotal: btTotal,
        backtestTrades: btTrades
      }).returning();
      const row = inserted[0];
      if (!row)
        throw new Error("Dry run gagal dibuat.");
      await evaluateDryRun(ctx, row, fetchCsv, true);
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  }),
  refreshDryRun: defineAction({
    description: "Scheduled/manual refresh of dry runs: evaluates every running run (or one run when runId is given) against fresh closed candles from the same sources as the backtest, stepping through each new candle with the same engine semantics, appending audit-log evaluations, updating the virtual balance, open position, trades, and equity snapshots. Candles skipped by downtime are all evaluated in order and the catch-up is marked in the log. Virtual money only \u2014 no orders, no credentials.",
    request: object({ runId: number2().int().positive().optional() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const rows = await db.select().from(dryrunRuns);
      for (const row of rows) {
        if (row.status !== "running")
          continue;
        if (args.runId !== undefined && row.id !== args.runId)
          continue;
        try {
          await evaluateDryRun(ctx, row, fetchCsv, false);
        } catch {}
      }
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  }),
  stopDryRun: defineAction({
    description: "Stops one dry run: any open simulated position is closed at the last evaluated price with the exit fee charged and the trade recorded with reason 'dihentikan user', then the run is marked stopped. Virtual money only.",
    request: object({ runId: number2().int().positive() }),
    response: snapshotShape,
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(dryrunRuns).where(eq(dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row)
        throw new Error("Dry run tidak ditemukan.");
      if (row.status === "running" && row.positionJson) {
        const settings = JSON.parse(row.settingsJson);
        const f = row.positionSizePct / 100;
        const feeLev = settings.feePct / 100 * settings.leverage;
        let balance = row.balance;
        if (row.compounding === 1)
          balance *= 1 - f * feeLev;
        else
          balance -= f * row.initialCapital * feeLev;
        const pos = parseStoredPosition(row.positionJson);
        const dir = pos ? drySideDirection(pos.side) : 0;
        const trades = JSON.parse(row.tradesJson);
        if (pos && dir !== 0) {
          trades.push({
            entryTime: pos.entryTime,
            exitTime: Date.now(),
            side: dir > 0 ? "long" : "short",
            entryPrice: pos.entryPrice,
            exitPrice: row.lastPrice,
            pnlPct: pos.entryBalance && pos.entryBalance > 0 ? balance / pos.entryBalance - 1 : 0,
            pnlUsd: balance - (pos.entryBalance ?? balance),
            exitReason: "dihentikan user",
            open: false
          });
        }
        const evaluations = JSON.parse(row.evaluationsJson);
        evaluations.push({
          t: Date.now(),
          candleT: row.lastCandleT,
          price: row.lastPrice,
          signal: 0,
          action: "Run dihentikan user",
          reason: dir !== 0 ? "Posisi terbuka ditutup simulasi pada harga evaluasi terakhir, fee sisi keluar dikenakan." : "Run dihentikan tanpa posisi terbuka.",
          balance
        });
        await saveDryRow(ctx, row.id, {
          status: "stopped",
          balance,
          tradesJson: JSON.stringify(trades),
          evaluationsJson: JSON.stringify(evaluations.slice(-120)),
          positionJson: ""
        });
      } else {
        await saveDryRow(ctx, row.id, { status: "stopped" });
      }
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  }),
  resumeDryRun: defineAction({
    description: "Resumes a stopped dry run and immediately catches up its evaluations over the closed candles that arrived while it was stopped (marked as a catch-up in the audit log). Virtual money only.",
    request: object({ runId: number2().int().positive() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(dryrunRuns).where(eq(dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row)
        throw new Error("Dry run tidak ditemukan.");
      await saveDryRow(ctx, row.id, { status: "running" });
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const fresh = { ...row, status: "running" };
      try {
        await evaluateDryRun(ctx, fresh, fetchCsv, false);
      } catch {}
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  }),
  resetDryRun: defineAction({
    description: "Resets one dry run: the previous result summary (final balance, trade count, evaluation count, reset time) is archived into the run's state, the virtual wallet returns to its initial capital, trades/evaluations/equity are cleared, the run is marked running, and a fresh first evaluation runs on the last closed candle. Virtual money only.",
    request: object({ runId: number2().int().positive() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(dryrunRuns).where(eq(dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row)
        throw new Error("Dry run tidak ditemukan.");
      const state = JSON.parse(row.stateJson || "{}");
      const archived = [
        ...state.archived ?? [],
        {
          resetAt: Date.now(),
          finalBalance: row.balance,
          trades: JSON.parse(row.tradesJson).length,
          evalCount: row.evalCount
        }
      ];
      const fetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url
        });
        return res.csv;
      };
      const coin = coinOf(row.coin);
      const tf = row.timeframe;
      const { candles } = await fetchCandles(tf, fetchCsv, coin);
      const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
      const closed = candles.filter((c) => c.t + intervalMs <= Date.now());
      const startCandleT = closed[closed.length - 1]?.t ?? 0;
      await saveDryRow(ctx, row.id, {
        status: "running",
        balance: row.initialCapital,
        lastCandleT: 0,
        lastPrice: 0,
        evalCount: 0,
        positionJson: "",
        tradesJson: "[]",
        evaluationsJson: "[]",
        equityCurveJson: "[]",
        stateJson: JSON.stringify({ entriesByDay: {}, startCandleT, archived })
      });
      const freshRows = await db.select().from(dryrunRuns).where(eq(dryrunRuns.id, args.runId));
      const fresh = freshRows[0];
      if (fresh)
        await evaluateDryRun(ctx, fresh, fetchCsv, true);
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  }),
  deleteDryRun: defineAction({
    description: "Deletes one dry run and all of its stored virtual-wallet history. Virtual money only; no other data is touched.",
    request: object({ runId: number2().int().positive() }),
    response: snapshotShape,
    async handler(ctx, args) {
      const db = ctx.db();
      await db.delete(dryrunRuns).where(eq(dryrunRuns.id, args.runId));
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    }
  })
};
export {
  Actions,
  BASIS_CATALOG,
  COINS,
  COIN_IDS,
  EXIT_CATALOG,
  GRID_CATALOG,
  GRID_VARIANTS,
  MODULE_IDS,
  TIMEFRAME_META,
  VARIANT_CATALOG,
  WIDE_EXIT_CATALOG,
  coinOf,
  exitCatalogFor,
  resolveVariantSpec
};
