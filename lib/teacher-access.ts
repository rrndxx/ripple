export function teacherStorageKey(roomCode: string) {
  return `cause_effect_teacher_${roomCode.toUpperCase()}`;
}

export function generateTeacherToken() {
  const random = new Uint8Array(12);
  crypto.getRandomValues(random);
  return Array.from(random, (value) => value.toString(16).padStart(2, "0")).join("");
}

export function saveTeacherToken(roomCode: string, token: string) {
  localStorage.setItem(teacherStorageKey(roomCode), token);
}

export function resolveTeacherAccess(roomCode: string) {
  const storedToken = localStorage.getItem(teacherStorageKey(roomCode));
  const url = new URL(window.location.href);
  const urlToken = url.searchParams.get("t");

  if (storedToken && urlToken === storedToken) {
    return { authorized: true, token: storedToken };
  }

  if (!storedToken && urlToken) {
    saveTeacherToken(roomCode, urlToken);
    return { authorized: true, token: urlToken };
  }

  if (storedToken && !urlToken) {
    url.searchParams.set("t", storedToken);
    window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
    return { authorized: true, token: storedToken };
  }

  return { authorized: false, token: null };
}
