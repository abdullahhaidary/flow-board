export type ActionSuccess<T> = Readonly<{ ok: true; data: T }>;
export type ActionFailure = Readonly<{
  ok: false;
  error: string;
  fieldErrors?: Readonly<Record<string, readonly string[]>>;
}>;
export type ActionResult<T> = ActionSuccess<T> | ActionFailure;

export function success<T>(data: T): ActionSuccess<T> {
  return { ok: true, data };
}

export function failure(
  error: string,
  fieldErrors?: Record<string, string[]>,
): ActionFailure {
  return { ok: false, error, fieldErrors };
}
