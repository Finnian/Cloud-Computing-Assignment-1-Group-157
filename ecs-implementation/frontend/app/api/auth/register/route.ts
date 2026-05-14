export async function POST(req: Request) {
  const flaskUrl = process.env.FLASK_URL ?? 'http://127.0.0.1:5000';
  const body = await req.json();
  const res = await fetch(`${flaskUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return Response.json(data, { status: res.status });
}