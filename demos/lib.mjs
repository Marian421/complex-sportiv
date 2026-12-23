// Tiny helpers shared by the demos: a browser-like client with cookies.
export const API = process.env.API || "http://localhost:3000/api";

export const client = () => {
  let cookie = "";
  return async (method, path, body, headers = {}) => {
    const res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", cookie, ...headers },
      body: body && JSON.stringify(body),
    });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      // not JSON: keep the text
    }
    return { status: res.status, data, headers: res.headers };
  };
};

export const login = async (name) => {
  const call = client();
  const res = await call("POST", "/auth/login", {
    email: `${name}@example.com`,
    password: "demo1234",
  });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return call;
};

export const inDays = (days) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
