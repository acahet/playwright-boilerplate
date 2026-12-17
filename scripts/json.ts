// These checks also run before npm ci, so keep JSON parsing independent of third-party packages.
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function parseObject(text: string) {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new TypeError('Expected a JSON object');
  return value;
}
export function isStringMap(value: unknown): value is Record<string, string> {
  return isObject(value) && Object.values(value).every((item) => typeof item === 'string');
}
