/*
 * Why: validation and resolution must apply identical semantics (SPEC-32, SPEC-38), or a
 * config could pass validation and then run at another level.
 *
 * How: one pure evaluate() yields both the resolved map and the defects. Option values are
 * validated by a small interpreter of exactly the 13 keywords the catalog uses (no ajv at
 * run time). registry.ts judges the catalog's own defaults with the same interpreter; only
 * types are imported from there, so there is no runtime cycle.
 *
 * Contract:
 * - V-1 (resolution): axis level = `levels[axis]`, else the preset table (internal-docs:
 *   html standard, a11y relaxed, seo relaxed, css standard, js standard, files strict,
 *   site standard; public-docs: the same with a11y and seo standard; relaxed, strict: all
 *   of that level). core/* report `standard`, never null. Rule level: `"off"` -> null; a
 *   level name; a valid `level` of an object; else the axis level. Level null also when
 *   the catalog default of that level is null. Options = defaults of the level overlaid
 *   with the valid options of the object: object values merge key by key, arrays and
 *   scalars replace. An invalid part is skipped so the rest still resolves against the
 *   axis fallback, but an invalid value or `level` never enables level-dependent checks.
 *   Callers use `resolved` only when there are no defects.
 * - V-2 (defects): each is configInvalid with a message starting with the key path.
 *   `rules["id"]`: unknown ID; class L (also `"off"`); value not `"off"`, a level name or
 *   a plain object; invalid `level`; a level name or any object (also `{}`) while the
 *   resolved level's default is null. `rules["id"].opt`: not in optionSchema; not in the
 *   defaults of the level; fails the fragment; a `pattern`/`extraPatterns` entry that
 *   does not compile. `lang`: html/lang resolves to strict and `lang` is null.
 *   `approvals[i].rule`: not a registered class C rule. Order: rule keys by code point,
 *   `lang`, approvals by index.
 * - V-4 (no defect hides another):
 *   - an unknown ID or a class L key gives one defect for the key and its value is not
 *     judged, because no value would be right; other keys are still judged;
 *   - the options of a class C or O object are always checked against optionSchema,
 *     whatever the state of `level` or of the axis default;
 *   - checks that depend on the level (off at this level, option not used at this level,
 *     `lang`) run only for a known level: a valid one or the axis level of an entry that
 *     names none. An invalid value or `level` resolves to no level, so nothing is claimed
 *     about one;
 *   - an option that is not used at the level is still checked for its type, so it can
 *     give two defects on the same path;
 *   - an object-valued option is judged key by key, as it is overlaid: `.max.html` and
 *     `.max.nope` are two defects. Any other option is one value and gives one defect.
 * - V-3 (purity): no I/O, no mutation, only own keys of `config.rules` are read (so
 *   `constructor` and `__proto__` are unknown IDs); equal inputs give equal results; no
 *   throw for any successfully loaded config.
 */

import type { Axis, Diagnostic, EffectiveConfig, Level, Options, Preset, ResolvedRule } from '../types.ts';
import { compareCodePoints, configInvalid } from '../config/diagnostics.ts';
import type { Loaded, Registry, RegistryEntry } from './registry.ts';

export type Evaluation = {
  resolved: ReadonlyMap<string, ResolvedRule>;
  defects: Diagnostic[];
};

const LEVELS: Level[] = ['relaxed', 'standard', 'strict'];
const PRESETS: Record<Preset, Record<Axis, Level>> = {
  'internal-docs': { html: 'standard', a11y: 'relaxed', seo: 'relaxed', css: 'standard', js: 'standard', files: 'strict', site: 'standard' },
  'public-docs': { html: 'standard', a11y: 'standard', seo: 'standard', css: 'standard', js: 'standard', files: 'strict', site: 'standard' },
  relaxed: { html: 'relaxed', a11y: 'relaxed', seo: 'relaxed', css: 'relaxed', js: 'relaxed', files: 'relaxed', site: 'relaxed' },
  strict: { html: 'strict', a11y: 'strict', seo: 'strict', css: 'strict', js: 'strict', files: 'strict', site: 'strict' },
};

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function level(value: unknown): value is Level {
  return typeof value === 'string' && LEVELS.includes(value as Level);
}

function validLevelSetting(value: unknown): boolean {
  return value === 'off' || level(value) ||
    (object(value) && (!Object.hasOwn(value, 'level') || level(value.level)));
}

function axisLevel(config: EffectiveConfig, entry: RegistryEntry): Level {
  const axis = entry.def.axis;
  return axis === null ? 'standard' : (config.levels[axis] ?? PRESETS[config.preset][axis]);
}

function validType(value: unknown, type: unknown): boolean {
  switch (type) {
    case undefined: return true;
    case 'string': return typeof value === 'string';
    case 'integer': return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'array': return Array.isArray(value);
    case 'object': return object(value);
    default: return false;
  }
}

/**
 * Pre: `schema` passed registry.ts G-5, so it holds only the 13 supported keywords.
 * Post: the draft 2020-12 verdict, equal to the shipped Schema's. minLength and pattern
 * constrain only strings, minimum and maximum only numbers, minItems, uniqueItems and items
 * only arrays, properties and additionalProperties only objects; they do not apply to a
 * value of another type, which `type`, `enum` or `anyOf` may still reject. Lengths count
 * code points.
 */
export function validSchema(value: unknown, schema: Record<string, unknown>): boolean {
  if (!validType(value, schema.type)) return false;
  if (Array.isArray(schema.enum) && !schema.enum.some((choice) => choice === value)) return false;
  if (Array.isArray(schema.anyOf) && !schema.anyOf.some((part) => validSchema(value, part as Record<string, unknown>))) return false;
  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && [...value].length < schema.minLength) return false;
    if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern, 'u').test(value)) return false;
  }
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) return false;
    if (typeof schema.maximum === 'number' && value > schema.maximum) return false;
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === 'number' && value.length < schema.minItems) return false;
    if (schema.uniqueItems === true) {
      const encoded = value.map((item) => JSON.stringify(item));
      if (new Set(encoded).size !== encoded.length) return false;
    }
    if (object(schema.items)) {
      for (const item of value) if (!validSchema(item, schema.items)) return false;
    }
  }
  if (object(value)) {
    const properties = object(schema.properties) ? schema.properties : {};
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) if (!Object.hasOwn(properties, key)) return false;
    }
    for (const [key, child] of Object.entries(properties)) {
      if (Object.hasOwn(value, key) && object(child) && !validSchema(value[key], child)) return false;
    }
  }
  return true;
}

/**
 * Post: false only when a `/.../` value of `pattern` or a string in `extraPatterns` does not
 * compile. A wrong type is left to validSchema. Never throws.
 */
export function validPatternOption(name: string, value: unknown): boolean {
  try {
    if (name === 'pattern' && typeof value === 'string' && value.startsWith('/')) compilePattern(value);
    if (name === 'extraPatterns' && Array.isArray(value)) {
      for (const pattern of value) if (typeof pattern === 'string') new RegExp(pattern, 'u');
    }
    return true;
  } catch {
    return false;
  }
}

function baseResolved(config: EffectiveConfig, entry: RegistryEntry): ResolvedRule {
  const selected = axisLevel(config, entry);
  const defaults = entry.def.defaults[selected];
  return {
    def: entry.def,
    level: defaults === null ? null : selected,
    options: defaults === null ? {} : structuredClone(defaults),
  };
}

function mergeOption(current: unknown, override: unknown): unknown {
  if (object(current) && object(override)) return { ...structuredClone(current), ...structuredClone(override) };
  return structuredClone(override);
}

function configuredResolved(
  config: EffectiveConfig,
  entry: RegistryEntry,
  value: unknown,
  defects: Diagnostic[],
): ResolvedRule {
  const path = `rules[${JSON.stringify(entry.def.id)}]`;
  let selected = axisLevel(config, entry);
  let specified = true;
  let levelKnown = true;
  let optionsValue: Record<string, unknown> | undefined;

  if (value === 'off') {
    return { def: entry.def, level: null, options: {} };
  } else if (level(value)) {
    selected = value;
  } else if (object(value)) {
    optionsValue = value;
    if (Object.hasOwn(value, 'level')) {
      if (level(value.level)) selected = value.level;
      else {
        levelKnown = false;
        defects.push(configInvalid(`${path}: level must be relaxed, standard or strict`));
      }
    }
  } else {
    specified = false;
    levelKnown = false;
    defects.push(configInvalid(`${path}: expected "off", a level name or an options object`));
  }

  const defaults = entry.def.defaults[selected];
  if (specified && levelKnown && defaults === null) {
    defects.push(configInvalid(`${path}: the selected level is not enabled by the catalog`));
  }

  const resolved: Options = defaults === null ? {} : structuredClone(defaults);
  if (optionsValue !== undefined) {
    const schema = entry.def.optionSchema as Record<string, unknown>;
    const properties = object(schema.properties) ? schema.properties : {};
    for (const name of Object.keys(optionsValue)) {
      if (name === 'level') continue;
      const optionPath = `${path}.${name}`;
      const option = optionsValue[name];
      if (!Object.hasOwn(properties, name) || !object(properties[name])) {
        defects.push(configInvalid(`${optionPath}: unknown option`));
        continue;
      }

      const optionSchema = properties[name] as Record<string, unknown>;
      let reported = false;
      if (object(option) && object(optionSchema.properties)) {
        const nestedProperties = optionSchema.properties;
        for (const nestedName of Object.keys(option)) {
          const nestedSchema = nestedProperties[nestedName];
          const known = Object.hasOwn(nestedProperties, nestedName);
          if ((!known && optionSchema.additionalProperties === false) ||
            (known && (!object(nestedSchema) || !validSchema(option[nestedName], nestedSchema)))) {
            defects.push(configInvalid(`${optionPath}.${nestedName}: value does not match the catalog option schema`));
            reported = true;
          }
        }
      }
      if ((!validSchema(option, optionSchema) || !validPatternOption(name, option)) && !reported) {
        defects.push(configInvalid(`${optionPath}: value does not match the catalog option schema`));
        reported = true;
      }

      const used = defaults !== null && Object.hasOwn(defaults, name);
      if (levelKnown && defaults !== null && !used) {
        defects.push(configInvalid(`${optionPath}: option is not used at the selected level`));
      } else if (defaults !== null && !reported && (!levelKnown || used)) {
        resolved[name] = mergeOption(resolved[name], option);
      }
    }
  }
  return { def: entry.def, level: defaults === null ? null : selected, options: resolved };
}

/** Post: V-1 (one `resolved` entry per registry ID), V-2 and V-4; failure guarantee V-3. */
export function evaluate(registry: Registry, config: EffectiveConfig): Evaluation {
  const resolved = new Map<string, ResolvedRule>();
  for (const [id, entry] of registry) resolved.set(id, baseResolved(config, entry));

  const defects: Diagnostic[] = [];
  for (const id of Object.keys(config.rules).sort(compareCodePoints)) {
    const entry = registry.get(id);
    const path = `rules[${JSON.stringify(id)}]`;
    if (entry === undefined) {
      defects.push(configInvalid(`${path}: unknown rule ID`));
      continue;
    }
    if (entry.def.stop === 'L') {
      defects.push(configInvalid(`${path}: a class L rule cannot be configured`));
      continue;
    }
    resolved.set(id, configuredResolved(config, entry, config.rules[id], defects));
  }

  const langLevelKnown = !Object.hasOwn(config.rules, 'html/lang') || validLevelSetting(config.rules['html/lang']);
  if (langLevelKnown && resolved.get('html/lang')?.level === 'strict' && config.lang === null) {
    defects.push(configInvalid('lang: required when html/lang resolves to strict'));
  }
  for (let index = 0; index < config.approvals.length; index += 1) {
    const rule = config.approvals[index]?.rule;
    if (rule === undefined || registry.get(rule)?.def.stop !== 'C') {
      defects.push(configInvalid(`approvals[${index}].rule: expected a registered class C rule`));
    }
  }
  return { resolved, defects };
}

/** Post: evaluate().defects; with a `fault`, exactly `[fault]` (outcomeOf: `error`). */
export function validate(loaded: Loaded, config: EffectiveConfig): Diagnostic[] {
  return 'fault' in loaded ? [loaded.fault] : evaluate(loaded.registry, config).defects;
}

/**
 * Pre: validate(loaded, config) returned `[]`.
 * Post: evaluate().resolved. Failure: throws when `loaded` is a fault (precondition).
 */
export function resolve(loaded: Loaded, config: EffectiveConfig): ReadonlyMap<string, ResolvedRule> {
  if ('fault' in loaded) throw new Error(loaded.fault.message);
  return evaluate(loaded.registry, config).resolved;
}

/**
 * Post: `kebab`/`bem` -> the catalog expressions; `/src/` -> `src` compiled alone with flag
 * `u`, then anchored as `^(?:src)$` (whole-string match only). Allow lists are not
 * patterns: detectors compare them literally.
 * Failure: throws for a value that does not compile; evaluate() turns it into a defect.
 */
export function compilePattern(value: string): RegExp {
  if (value === 'kebab') return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  if (value === 'bem') {
    return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
  }
  if (value.length < 3 || !value.startsWith('/') || !value.endsWith('/')) {
    throw new Error(`invalid pattern: ${value}`);
  }
  const source = value.slice(1, -1);
  new RegExp(source, 'u');
  return new RegExp(`^(?:${source})$`, 'u');
}
